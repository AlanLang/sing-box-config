use chrono::{DateTime, Utc};
use indexmap::IndexMap;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Template {
  pub id: String,
  pub name: String,
  pub description: String,
  pub file: String,
  pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TemplateConfig {
  pub name: String,
  pub description: String,
  pub config: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TemplatesIndex {
  pub templates: Vec<Template>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Subscription {
  pub id: String,
  pub name: String,
  pub url: String,
  pub website: Option<String>,
  pub last_updated: Option<DateTime<Utc>>,
  pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SubscriptionsIndex {
  pub subscriptions: Vec<Subscription>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProxyNode {
  pub name: String,
  #[serde(rename = "type")]
  pub node_type: String,
  #[serde(flatten)]
  pub config: IndexMap<String, serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SubscriptionCache {
  pub subscription_id: String,
  pub subscription_name: String,
  pub nodes: Vec<ProxyNode>,
  pub cached_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GeneratedConfig {
  pub id: String,
  pub name: String,
  pub template_id: String,
  pub subscription_ids: Vec<String>,
  pub filter_ids: Option<Vec<String>>,
  pub rule_set_ids: Option<Vec<String>>,
  pub download_token: String,
  #[serde(default)]
  pub disabled: bool,
  pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConfigsIndex {
  pub configs: Vec<GeneratedConfig>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateTemplateRequest {
  pub name: String,
  pub description: String,
  pub config: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateSubscriptionRequest {
  pub name: String,
  pub url: String,
  pub website: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateSubscriptionRequest {
  pub name: String,
  pub url: String,
  pub website: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateConfigRequest {
  pub name: String,
  pub template_id: String,
  pub subscription_ids: Vec<String>,
  pub filter_ids: Option<Vec<String>>,
  pub rule_set_ids: Option<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Filter {
  pub id: String,
  pub name: String,
  pub filter_pattern: String,      // 过滤字段，用|分割，如 "日本|JP|jp"
  pub group_type: FilterGroupType, // select 或 urltest
  pub created_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum FilterGroupType {
  #[serde(rename = "select")]
  Select,
  #[serde(rename = "urltest")]
  UrlTest,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FiltersIndex {
  pub filters: Vec<Filter>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateFilterRequest {
  pub name: String,
  pub filter_pattern: String,
  pub group_type: FilterGroupType,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RuleSet {
  pub id: String,
  pub name: String,
  pub description: String,
  pub rule_type: String,
  pub rules: serde_json::Value,
  pub target_outbound: String,
  #[serde(default)]
  pub apply_to_dns: bool,
  pub dns_tag: Option<String>,
  pub created_at: DateTime<Utc>,
  pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RuleSetsIndex {
  pub rule_sets: Vec<RuleSet>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateRuleSetRequest {
  pub name: String,
  pub description: String,
  pub rule_type: String,
  pub rules: serde_json::Value,
  pub target_outbound: String,
  pub apply_to_dns: bool,
  pub dns_tag: Option<String>,
}
