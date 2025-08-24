use crate::models::*;
use crate::storage::Storage;
use anyhow::{Context, Result};
use serde_json::{Map, Value};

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
    self.generate_config_with_filters(template_id, subscription_ids, &[]).await
  }

  pub async fn generate_config_with_filters(
    &self,
    template_id: &str,
    subscription_ids: &[String],
    filter_ids: &[String],
  ) -> Result<Value> {
    // 1. 获取模板配置
    let template_config = self.storage.get_template_config(template_id).await?;
    let mut final_config = template_config.config.clone();

    // 2. 获取过滤器配置
    let mut filters = Vec::new();
    if !filter_ids.is_empty() {
      let filters_index = self.storage.get_filters().await?;
      for filter_id in filter_ids {
        if let Some(filter) = filters_index.filters.iter().find(|f| &f.id == filter_id) {
          filters.push(filter.clone());
        }
      }
    }

    // 3. 获取所有订阅的缓存数据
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
      return Err(anyhow::anyhow!(
        "No proxy nodes found in selected subscriptions"
      ));
    }

    // 4. 合并配置
    self.merge_nodes_into_config(&mut final_config, &subscription_groups, &filters)?;

    Ok(final_config)
  }

  fn merge_nodes_into_config(
    &self,
    config: &mut Value,
    subscription_groups: &[(String, Vec<ProxyNode>)],
    filters: &[Filter],
  ) -> Result<()> {
    let outbounds = config
      .get_mut("outbounds")
      .and_then(|v| v.as_array_mut())
      .context("Config must have 'outbounds' array")?;

    // 4. 找到主 Select selector 的索引
    let mut select_index = None;
    for (i, outbound) in outbounds.iter().enumerate() {
      if let Some(tag) = outbound.get("tag").and_then(|v| v.as_str()) {
        if tag == "Select" {
          select_index = Some(i);
          break;
        }
      }
    }

    let select_index = select_index.context("Template must have a 'Select' outbound")?;

    // 5. 创建所有新的outbound条目，但不立即添加到原数组
    let mut new_outbounds = Vec::new();
    let mut filter_group_names = Vec::new();
    let mut group_names = Vec::new();

    // 6. 为每个过滤器创建 selector/urltest 组（优先处理）
    for filter in filters {
      // 收集所有订阅中匹配过滤器的节点
      let mut filtered_nodes = Vec::new();
      
      for (_, nodes) in subscription_groups {
        for node in nodes {
          if self.node_matches_filter(node, filter) {
            filtered_nodes.push(node.clone());
          }
        }
      }
      
      if !filtered_nodes.is_empty() {
        // 创建过滤器组的 outbound 列表（节点标签）
        let filter_outbounds: Vec<Value> = filtered_nodes
          .iter()
          .map(|node| Value::String(node.name.clone()))
          .collect();
        
        // 根据过滤器类型创建不同的组
        let filter_group = match filter.group_type {
          FilterGroupType::Select => {
            serde_json::json!({
              "type": "selector",
              "tag": &filter.name,
              "outbounds": filter_outbounds,
              "interrupt_exist_connections": true
            })
          },
          FilterGroupType::UrlTest => {
            serde_json::json!({
              "type": "urltest",
              "tag": &filter.name,
              "outbounds": filter_outbounds,
              "url": "https://www.google.com/generate_204",
              "interval": "5m",
              "tolerance": 50
            })
          }
        };
        
        new_outbounds.push(filter_group);
        filter_group_names.push(filter.name.clone());
      }
    }

    // 7. 为每个订阅创建 selector 组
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

      new_outbounds.push(group_selector);
      group_names.push(group_name.clone());

      // 添加所有节点到新的outbounds列表
      for node in nodes {
        let mut node_config = Map::new();
        node_config.insert("type".to_string(), Value::String(node.node_type.clone()));
        node_config.insert("tag".to_string(), Value::String(node.name.clone()));

        // 添加节点的具体配置，保持原有顺序
        for (key, value) in &node.config {
          node_config.insert(key.clone(), value.clone());
        }

        new_outbounds.push(Value::Object(node_config));
      }
    }

    // 8. 更新主 Select 的 outbounds 列表
    if let Some(select_outbound) = outbounds.get_mut(select_index) {
      if let Some(select_outbounds) = select_outbound
        .get_mut("outbounds")
        .and_then(|v| v.as_array_mut())
      {
        // 首先添加过滤器组名（确保过滤器组永远排在最上面）
        for filter_group_name in &filter_group_names {
          select_outbounds.push(Value::String(filter_group_name.clone()));
        }
        // 然后添加订阅组名
        for group_name in &group_names {
          select_outbounds.push(Value::String(group_name.clone()));
        }
      }
    }

    // 9. 重新构建outbounds数组：过滤器组 + 原有内容 + 订阅组和节点
    let original_outbounds = outbounds.clone();
    outbounds.clear();
    
    // 首先添加过滤器组
    for (i, outbound) in new_outbounds.iter().enumerate() {
      if i < filter_group_names.len() {
        outbounds.push(outbound.clone());
      }
    }
    
    // 然后添加原有的outbounds
    outbounds.extend(original_outbounds);
    
    // 最后添加订阅组和节点
    for (i, outbound) in new_outbounds.iter().enumerate() {
      if i >= filter_group_names.len() {
        outbounds.push(outbound.clone());
      }
    }

    Ok(())
  }

  // 检查节点是否匹配过滤器
  fn node_matches_filter(&self, node: &ProxyNode, filter: &Filter) -> bool {
    let keywords: Vec<&str> = filter.filter_pattern.split('|').collect();
    let node_name_lower = node.name.to_lowercase();
    
    // 检查节点名称是否包含任意一个关键字（不区分大小写）
    keywords.iter().any(|keyword| {
      node_name_lower.contains(&keyword.to_lowercase())
    })
  }

  pub async fn generate_and_save_config(&self, config_id: &str) -> Result<String> {
    // 获取配置信息
    let configs_index = self.storage.get_configs().await?;
    let config = configs_index
      .configs
      .iter()
      .find(|c| c.id == config_id)
      .context("Config not found")?;

    // 生成配置
    let generated_config = self
      .generate_config(&config.template_id, &config.subscription_ids)
      .await?;

    // 保存生成的配置
    self
      .storage
      .save_generated_config(&config.download_token, &generated_config)
      .await?;

    Ok(config.download_token.clone())
  }
}
