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

  pub async fn generate_config_with_filters(
    &self,
    template_id: &str,
    subscription_ids: &[String],
    filter_ids: &[String],
    rule_set_ids: &[String],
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

    // 5. 应用规则集
    if !rule_set_ids.is_empty() {
      let mut selected_rule_sets = Vec::new();
      let rule_sets_index = self.storage.get_rule_sets().await?;
      for rule_id in rule_set_ids {
        if let Some(rule_set) = rule_sets_index.rule_sets.iter().find(|r| &r.id == rule_id) {
          selected_rule_sets.push(rule_set.clone());
        }
      }
      self.apply_rule_sets(&mut final_config, &selected_rule_sets)?;
    }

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
          }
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
    keywords
      .iter()
      .any(|keyword| node_name_lower.contains(&keyword.to_lowercase()))
  }

  fn apply_rule_sets(&self, config: &mut Value, rule_sets: &[RuleSet]) -> Result<()> {
    if rule_sets.is_empty() {
      return Ok(());
    }

    let config_obj = config
      .as_object_mut()
      .context("Template config must be a JSON object")?;

    for rule_set in rule_sets {
      let tag = rule_set.name.clone();

      {
        let route_value = config_obj
          .entry("route".to_string())
          .or_insert_with(|| Value::Object(Map::new()));
        let route_obj = route_value
          .as_object_mut()
          .context("route must be an object when applying rule sets")?;

        {
          let route_rule_sets = route_obj
            .entry("rule_set".to_string())
            .or_insert_with(|| Value::Array(vec![]))
            .as_array_mut()
            .context("route.rule_set must be an array")?;

          if !route_rule_sets.iter().any(|entry| {
            entry
              .get("tag")
              .and_then(|v| v.as_str())
              .map(|existing| existing == tag.as_str())
              .unwrap_or(false)
          }) {
            route_rule_sets.push(serde_json::json!({
              "type": rule_set.rule_type.clone(),
              "tag": tag.clone(),
              "rules": rule_set.rules.clone(),
            }));
          }
        }

        {
          let route_rules = route_obj
            .entry("rules".to_string())
            .or_insert_with(|| Value::Array(vec![]))
            .as_array_mut()
            .context("route.rules must be an array")?;

          if !route_rules.iter().any(|entry| {
            entry
              .get("rule_set")
              .and_then(|v| v.as_array())
              .map(|arr| arr.iter().any(|val| val.as_str() == Some(tag.as_str())))
              .unwrap_or(false)
          }) {
            route_rules.push(serde_json::json!({
              "rule_set": [tag.clone()],
              "outbound": rule_set.target_outbound.clone(),
            }));
          }
        }
      }

      if rule_set.apply_to_dns {
        let dns_tag = rule_set.dns_tag.clone().with_context(|| {
          format!(
            "Rule set '{}' configured for DNS must specify dns_tag",
            rule_set.name
          )
        })?;

        let dns_value = config_obj
          .entry("dns".to_string())
          .or_insert_with(|| Value::Object(Map::new()));

        let dns_obj = dns_value
          .as_object_mut()
          .context("dns must be an object when applying dns rules")?;

        {
          let dns_rule_sets = dns_obj
            .entry("rule_set".to_string())
            .or_insert_with(|| Value::Array(vec![]))
            .as_array_mut()
            .context("dns.rule_set must be an array")?;

          if !dns_rule_sets.iter().any(|entry| {
            entry
              .get("tag")
              .and_then(|v| v.as_str())
              .map(|existing| existing == tag.as_str())
              .unwrap_or(false)
          }) {
            dns_rule_sets.push(serde_json::json!({
              "type": rule_set.rule_type.clone(),
              "tag": tag.clone(),
              "rules": rule_set.rules.clone(),
            }));
          }
        }

        {
          let dns_rules = dns_obj
            .entry("rules".to_string())
            .or_insert_with(|| Value::Array(vec![]))
            .as_array_mut()
            .context("dns.rules must be an array")?;

          if !dns_rules.iter().any(|entry| {
            entry
              .get("rule_set")
              .and_then(|v| v.as_array())
              .map(|arr| arr.iter().any(|val| val.as_str() == Some(tag.as_str())))
              .unwrap_or(false)
          }) {
            dns_rules.push(serde_json::json!({
              "rule_set": [tag.clone()],
              "server": dns_tag,
            }));
          }
        }
      }
    }

    Ok(())
  }
}
