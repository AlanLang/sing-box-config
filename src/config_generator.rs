use crate::models::*;
use crate::storage::Storage;
use anyhow::{Context, Result};
use serde_json::{Value, Map};

pub struct ConfigGenerator {
    storage: Storage,
}

impl ConfigGenerator {
    pub fn new(storage: Storage) -> Self {
        Self { storage }
    }

    pub async fn generate_config(
        &self,
        template_id: &str,
        subscription_ids: &[String],
    ) -> Result<Value> {
        // 1. 获取模板配置
        let template_config = self.storage.get_template_config(template_id).await?;
        let mut final_config = template_config.config.clone();

        // 2. 获取所有订阅的缓存数据
        let mut all_nodes = Vec::new();
        let mut subscription_groups = Vec::new();

        for sub_id in subscription_ids {
            if let Some(cache) = self.storage.get_subscription_cache(sub_id).await? {
                // 收集所有节点
                all_nodes.extend(cache.nodes.clone());
                
                // 创建订阅组名（使用订阅名称本身）
                let group_name = cache.subscription_name.clone();
                subscription_groups.push((group_name, cache.nodes));
            }
        }

        if all_nodes.is_empty() {
            return Err(anyhow::anyhow!("No proxy nodes found in selected subscriptions"));
        }

        // 3. 合并配置
        self.merge_nodes_into_config(&mut final_config, &subscription_groups)?;

        Ok(final_config)
    }

    fn merge_nodes_into_config(
        &self,
        config: &mut Value,
        subscription_groups: &[(String, Vec<ProxyNode>)],
    ) -> Result<()> {
        let outbounds = config.get_mut("outbounds")
            .and_then(|v| v.as_array_mut())
            .context("Config must have 'outbounds' array")?;

        // 4. 找到主 Select selector 并清空其 outbounds
        let mut select_index = None;
        for (i, outbound) in outbounds.iter().enumerate() {
            if let Some(tag) = outbound.get("tag").and_then(|v| v.as_str()) {
                if tag == "Select" {
                    select_index = Some(i);
                    break;
                }
            }
        }

        let select_index = select_index
            .context("Template must have a 'Select' outbound")?;

        // 5. 为每个订阅创建 selector 组
        let mut group_names = Vec::new();
        for (group_name, nodes) in subscription_groups {
            // 创建组的 outbound 列表（节点标签）
            let group_outbounds: Vec<Value> = nodes
                .iter()
                .map(|node| Value::String(node.name.clone()))
                .collect();

            // 创建订阅组的 selector
            let group_selector = serde_json::json!({
                "type": "selector",
                "tag": group_name,
                "outbounds": group_outbounds,
                "interrupt_exist_connections": true
            });

            outbounds.push(group_selector);
            group_names.push(group_name.clone());

            // 添加所有节点到 outbounds
            for node in nodes {
                let mut node_config = Map::new();
                node_config.insert("type".to_string(), Value::String(node.node_type.clone()));
                node_config.insert("tag".to_string(), Value::String(node.name.clone()));
                
                // 添加节点的具体配置
                for (key, value) in &node.config {
                    node_config.insert(key.clone(), value.clone());
                }

                outbounds.push(Value::Object(node_config));
            }
        }

        // 6. 添加新的组名到主 Select 的 outbounds 列表（不清除原有内容）
        if let Some(select_outbound) = outbounds.get_mut(select_index) {
            if let Some(select_outbounds) = select_outbound.get_mut("outbounds").and_then(|v| v.as_array_mut()) {
                // 直接添加新的组名，不清除原有的 selector 内容
                for group_name in group_names {
                    select_outbounds.push(Value::String(group_name));
                }
            }
        }

        Ok(())
    }

    pub async fn generate_and_save_config(
        &self,
        config_id: &str,
    ) -> Result<String> {
        // 获取配置信息
        let configs_index = self.storage.get_configs().await?;
        let config = configs_index.configs
            .iter()
            .find(|c| c.id == config_id)
            .context("Config not found")?;

        // 生成配置
        let generated_config = self.generate_config(
            &config.template_id,
            &config.subscription_ids,
        ).await?;

        // 保存生成的配置
        self.storage.save_generated_config(&config.download_token, &generated_config).await?;

        Ok(config.download_token.clone())
    }
}