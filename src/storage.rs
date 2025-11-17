use crate::models::*;
use anyhow::{Context, Result};
use chrono::Utc;
use std::path::Path;
use tokio::fs;
use uuid::Uuid;

pub struct Storage {
  pub data_dir: String,
}

impl Storage {
  pub fn new(data_dir: String) -> Self {
    Self { data_dir }
  }

  pub async fn init(&self) -> Result<()> {
    let paths = [
      format!("{}/templates", self.data_dir),
      format!("{}/subscriptions", self.data_dir),
      format!("{}/subscriptions/cache", self.data_dir),
      format!("{}/configs", self.data_dir),
      format!("{}/configs/generated", self.data_dir),
      format!("{}/downloads", self.data_dir),
      format!("{}/filters", self.data_dir),
      format!("{}/rules", self.data_dir),
    ];

    for path in &paths {
      fs::create_dir_all(path).await?;
    }

    // 初始化索引文件
    self.ensure_templates_index().await?;
    self.ensure_subscriptions_index().await?;
    self.ensure_configs_index().await?;
    self.ensure_filters_index().await?;
    self.ensure_rule_sets_index().await?;

    Ok(())
  }

  // Template operations
  pub async fn ensure_templates_index(&self) -> Result<()> {
    let path = format!("{}/templates/templates.json", self.data_dir);
    if !Path::new(&path).exists() {
      let index = TemplatesIndex { templates: vec![] };
      let content = serde_json::to_string_pretty(&index)?;
      fs::write(&path, content).await?;
    }
    Ok(())
  }

  pub async fn get_templates(&self) -> Result<TemplatesIndex> {
    let path = format!("{}/templates/templates.json", self.data_dir);
    let content = fs::read_to_string(&path)
      .await
      .context("Failed to read templates index")?;
    let index: TemplatesIndex = serde_json::from_str(&content)?;
    Ok(index)
  }

  pub async fn save_templates(&self, index: &TemplatesIndex) -> Result<()> {
    let path = format!("{}/templates/templates.json", self.data_dir);
    let content = serde_json::to_string_pretty(index)?;
    fs::write(&path, content).await?;
    Ok(())
  }

  pub async fn get_template_config(&self, template_id: &str) -> Result<TemplateConfig> {
    let index = self.get_templates().await?;
    let template = index
      .templates
      .iter()
      .find(|t| t.id == template_id)
      .context("Template not found")?;

    let path = format!("{}/templates/{}", self.data_dir, template.file);
    let content = fs::read_to_string(&path)
      .await
      .context("Failed to read template config")?;
    let config: TemplateConfig = serde_json::from_str(&content)?;
    Ok(config)
  }

  pub async fn save_template_config(
    &self,
    template_id: &str,
    config: &TemplateConfig,
  ) -> Result<()> {
    let file_name = format!("{}.json", template_id);
    let path = format!("{}/templates/{}", self.data_dir, file_name);
    let content = serde_json::to_string_pretty(config)?;
    fs::write(&path, content).await?;
    Ok(())
  }

  pub async fn create_template(&self, req: CreateTemplateRequest) -> Result<String> {
    let id = Uuid::new_v4().to_string();
    let file_name = format!("{}.json", id);

    // Save template config
    let template_config = TemplateConfig {
      name: req.name.clone(),
      description: req.description.clone(),
      config: req.config,
    };
    self.save_template_config(&id, &template_config).await?;

    // Update index
    let mut index = self.get_templates().await?;
    let template = Template {
      id: id.clone(),
      name: req.name,
      description: req.description,
      file: file_name,
      created_at: Utc::now(),
    };
    index.templates.push(template);
    self.save_templates(&index).await?;

    Ok(id)
  }

  pub async fn copy_template(&self, template_id: &str) -> Result<String> {
    // 获取原模板的配置
    let original_config = self.get_template_config(template_id).await?;

    // 创建新的模板名称（原名称 + "-复制"）
    let new_name = format!("{}-复制", original_config.name);

    // 创建新模板
    let req = CreateTemplateRequest {
      name: new_name,
      description: original_config.description,
      config: original_config.config,
    };

    self.create_template(req).await
  }

  // Subscription operations
  pub async fn ensure_subscriptions_index(&self) -> Result<()> {
    let path = format!("{}/subscriptions/subscriptions.json", self.data_dir);
    if !Path::new(&path).exists() {
      let index = SubscriptionsIndex {
        subscriptions: vec![],
      };
      let content = serde_json::to_string_pretty(&index)?;
      fs::write(&path, content).await?;
    }
    Ok(())
  }

  pub async fn get_subscriptions(&self) -> Result<SubscriptionsIndex> {
    let path = format!("{}/subscriptions/subscriptions.json", self.data_dir);
    let content = fs::read_to_string(&path)
      .await
      .context("Failed to read subscriptions index")?;
    let index: SubscriptionsIndex = serde_json::from_str(&content)?;
    Ok(index)
  }

  pub async fn save_subscriptions(&self, index: &SubscriptionsIndex) -> Result<()> {
    let path = format!("{}/subscriptions/subscriptions.json", self.data_dir);
    let content = serde_json::to_string_pretty(index)?;
    fs::write(&path, content).await?;
    Ok(())
  }

  pub async fn create_subscription(&self, req: CreateSubscriptionRequest) -> Result<String> {
    let id = Uuid::new_v4().to_string();

    let mut index = self.get_subscriptions().await?;
    let subscription = Subscription {
      id: id.clone(),
      name: req.name,
      url: req.url,
      website: req.website,
      last_updated: None,
      created_at: Utc::now(),
    };
    index.subscriptions.push(subscription);
    self.save_subscriptions(&index).await?;

    Ok(id)
  }

  pub async fn update_subscription(&self, id: &str, req: UpdateSubscriptionRequest) -> Result<()> {
    let mut index = self.get_subscriptions().await?;

    if let Some(subscription) = index.subscriptions.iter_mut().find(|s| s.id == id) {
      subscription.name = req.name;
      subscription.url = req.url;
      subscription.website = req.website;
      // 如果URL改变了，清除最后更新时间，强制用户重新刷新
      subscription.last_updated = None;

      self.save_subscriptions(&index).await?;
      Ok(())
    } else {
      Err(anyhow::anyhow!("Subscription not found"))
    }
  }

  pub async fn get_subscription_cache(
    &self,
    subscription_id: &str,
  ) -> Result<Option<SubscriptionCache>> {
    let path = format!(
      "{}/subscriptions/cache/sub-{}.json",
      self.data_dir, subscription_id
    );
    if !Path::new(&path).exists() {
      return Ok(None);
    }

    let content = fs::read_to_string(&path)
      .await
      .context("Failed to read subscription cache")?;
    let cache: SubscriptionCache = serde_json::from_str(&content)?;
    Ok(Some(cache))
  }

  pub async fn save_subscription_cache(&self, cache: &SubscriptionCache) -> Result<()> {
    let path = format!(
      "{}/subscriptions/cache/sub-{}.json",
      self.data_dir, cache.subscription_id
    );
    let content = serde_json::to_string_pretty(cache)?;
    fs::write(&path, content).await?;
    Ok(())
  }

  // Config operations
  pub async fn ensure_configs_index(&self) -> Result<()> {
    let path = format!("{}/configs/configs.json", self.data_dir);
    if !Path::new(&path).exists() {
      let index = ConfigsIndex { configs: vec![] };
      let content = serde_json::to_string_pretty(&index)?;
      fs::write(&path, content).await?;
    }
    Ok(())
  }

  pub async fn get_configs(&self) -> Result<ConfigsIndex> {
    let path = format!("{}/configs/configs.json", self.data_dir);
    let content = fs::read_to_string(&path)
      .await
      .context("Failed to read configs index")?;
    let index: ConfigsIndex = serde_json::from_str(&content)?;
    Ok(index)
  }

  pub async fn save_configs(&self, index: &ConfigsIndex) -> Result<()> {
    let path = format!("{}/configs/configs.json", self.data_dir);
    let content = serde_json::to_string_pretty(index)?;
    fs::write(&path, content).await?;
    Ok(())
  }

  pub async fn create_config(&self, req: CreateConfigRequest) -> Result<String> {
    let id = Uuid::new_v4().to_string();
    let download_token = Uuid::new_v4().to_string();

    let mut index = self.get_configs().await?;
    let config = GeneratedConfig {
      id: id.clone(),
      name: req.name,
      template_id: req.template_id,
      subscription_ids: req.subscription_ids,
      filter_ids: req.filter_ids,
      rule_set_ids: req.rule_set_ids,
      download_token: download_token.clone(),
      disabled: false,
      created_at: Utc::now(),
    };
    index.configs.push(config);
    self.save_configs(&index).await?;

    Ok(id)
  }

  pub async fn toggle_config_status(&self, config_id: &str) -> Result<()> {
    let mut index = self.get_configs().await?;

    if let Some(config) = index.configs.iter_mut().find(|c| c.id == config_id) {
      config.disabled = !config.disabled;
      self.save_configs(&index).await?;
      Ok(())
    } else {
      Err(anyhow::anyhow!("Config not found"))
    }
  }

  // Filter operations
  pub async fn ensure_filters_index(&self) -> Result<()> {
    let path = format!("{}/filters/filters.json", self.data_dir);
    if !Path::new(&path).exists() {
      let index = FiltersIndex { filters: vec![] };
      let content = serde_json::to_string_pretty(&index)?;
      fs::write(&path, content).await?;
    }
    Ok(())
  }

  pub async fn get_filters(&self) -> Result<FiltersIndex> {
    let path = format!("{}/filters/filters.json", self.data_dir);
    let content = fs::read_to_string(&path)
      .await
      .context("Failed to read filters index")?;
    let index: FiltersIndex = serde_json::from_str(&content)?;
    Ok(index)
  }

  pub async fn save_filters(&self, filters: &FiltersIndex) -> Result<()> {
    let path = format!("{}/filters/filters.json", self.data_dir);
    let content = serde_json::to_string_pretty(filters)?;
    fs::write(&path, content).await?;
    Ok(())
  }

  pub async fn create_filter(&self, req: CreateFilterRequest) -> Result<String> {
    let id = Uuid::new_v4().to_string();
    let filter = Filter {
      id: id.clone(),
      name: req.name,
      filter_pattern: req.filter_pattern,
      group_type: req.group_type,
      created_at: Utc::now(),
    };

    let mut index = self.get_filters().await?;
    index.filters.push(filter);
    self.save_filters(&index).await?;

    Ok(id)
  }

  pub async fn update_filter(&self, id: &str, req: CreateFilterRequest) -> Result<()> {
    let mut index = self.get_filters().await?;

    if let Some(filter) = index.filters.iter_mut().find(|f| f.id == id) {
      filter.name = req.name;
      filter.filter_pattern = req.filter_pattern;
      filter.group_type = req.group_type;
      // 保持原有的 created_at 时间

      self.save_filters(&index).await?;
      Ok(())
    } else {
      Err(anyhow::anyhow!("Filter not found"))
    }
  }

  pub async fn delete_filter(&self, id: &str) -> Result<()> {
    let mut index = self.get_filters().await?;
    index.filters.retain(|f| f.id != id);
    self.save_filters(&index).await?;
    Ok(())
  }

  // Rule set operations
  pub async fn ensure_rule_sets_index(&self) -> Result<()> {
    let path = format!("{}/rules/rules.json", self.data_dir);
    if !Path::new(&path).exists() {
      let index = RuleSetsIndex { rule_sets: vec![] };
      let content = serde_json::to_string_pretty(&index)?;
      fs::write(&path, content).await?;
    }
    Ok(())
  }

  pub async fn get_rule_sets(&self) -> Result<RuleSetsIndex> {
    let path = format!("{}/rules/rules.json", self.data_dir);
    let content = fs::read_to_string(&path)
      .await
      .context("Failed to read rule sets index")?;
    let index: RuleSetsIndex = serde_json::from_str(&content)?;
    Ok(index)
  }

  pub async fn save_rule_sets(&self, rules: &RuleSetsIndex) -> Result<()> {
    let path = format!("{}/rules/rules.json", self.data_dir);
    let content = serde_json::to_string_pretty(rules)?;
    fs::write(&path, content).await?;
    Ok(())
  }

  pub async fn create_rule_set(&self, req: CreateRuleSetRequest) -> Result<String> {
    let id = Uuid::new_v4().to_string();
    let now = Utc::now();
    let mut index = self.get_rule_sets().await?;

    let rule_set = RuleSet {
      id: id.clone(),
      name: req.name,
      description: req.description,
      rule_type: req.rule_type,
      rules: req.rules,
      target_outbound: req.target_outbound,
      apply_to_dns: req.apply_to_dns,
      dns_tag: req.dns_tag,
      created_at: now,
      updated_at: now,
    };

    index.rule_sets.push(rule_set);
    self.save_rule_sets(&index).await?;
    Ok(id)
  }

  pub async fn update_rule_set(&self, id: &str, req: CreateRuleSetRequest) -> Result<()> {
    let mut index = self.get_rule_sets().await?;

    if let Some(rule_set) = index.rule_sets.iter_mut().find(|r| r.id == id) {
      rule_set.name = req.name;
      rule_set.description = req.description;
      rule_set.rule_type = req.rule_type;
      rule_set.rules = req.rules;
      rule_set.target_outbound = req.target_outbound;
      rule_set.apply_to_dns = req.apply_to_dns;
      rule_set.dns_tag = req.dns_tag;
      rule_set.updated_at = Utc::now();
      self.save_rule_sets(&index).await?;
      Ok(())
    } else {
      Err(anyhow::anyhow!("Rule set not found"))
    }
  }

  pub async fn delete_rule_set(&self, id: &str) -> Result<()> {
    let mut index = self.get_rule_sets().await?;
    index.rule_sets.retain(|r| r.id != id);
    self.save_rule_sets(&index).await?;
    Ok(())
  }
}
