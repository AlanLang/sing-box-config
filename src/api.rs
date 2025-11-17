use crate::config_generator::ConfigGenerator;
use crate::models::*;
use crate::storage::Storage;
use crate::subscription::SubscriptionService;
use axum::{
  Router,
  extract::{Path, State},
  http::StatusCode,
  response::Json,
  routing::{get, post, put},
};
use std::sync::Arc;

// 辅助函数，用于统一错误处理
fn handle_storage_error<T>(result: anyhow::Result<T>) -> Result<T, StatusCode> {
  result.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}

#[derive(Clone)]
pub struct AppState {
  pub storage: Arc<Storage>,
  pub subscription_service: Arc<SubscriptionService>,
  pub config_generator: Arc<ConfigGenerator>,
}

pub fn create_api_routes() -> Router<AppState> {
  Router::new()
    .route("/status", get(status))
    // Template routes
    .route("/templates", get(get_templates).post(create_template))
    .route("/templates/{id}/copy", post(copy_template))
    .route("/templates/{id}/usage", get(check_template_usage))
    .route(
      "/templates/{id}",
      get(get_template)
        .put(update_template)
        .delete(delete_template),
    )
    // Subscription routes
    .route(
      "/subscriptions",
      get(get_subscriptions).post(create_subscription),
    )
    .route(
      "/subscriptions/{id}",
      get(get_subscription)
        .put(update_subscription)
        .delete(delete_subscription),
    )
    .route("/subscriptions/{id}/refresh", post(refresh_subscription))
    // Config routes
    .route("/configs", get(get_configs).post(create_config))
    .route(
      "/configs/{id}",
      get(get_config).put(update_config).delete(delete_config),
    )
    .route("/configs/{id}/toggle", post(toggle_config_status))
    // Filter routes
    .route("/filters", get(get_filters).post(create_filter))
    .route("/filters/{id}", put(update_filter).delete(delete_filter))
    // Rule set routes
    .route("/rules", get(get_rule_sets).post(create_rule_set))
    .route("/rules/{id}", put(update_rule_set).delete(delete_rule_set))
}

async fn status() -> &'static str {
  "ok"
}

// Template handlers
async fn get_templates(State(state): State<AppState>) -> Result<Json<TemplatesIndex>, StatusCode> {
  let templates = handle_storage_error(state.storage.get_templates().await)?;
  Ok(Json(templates))
}

async fn create_template(
  State(state): State<AppState>,
  Json(req): Json<CreateTemplateRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  let id = handle_storage_error(state.storage.create_template(req).await)?;
  Ok(Json(serde_json::json!({"id": id})))
}

async fn get_template(
  State(state): State<AppState>,
  Path(id): Path<String>,
) -> Result<Json<TemplateConfig>, StatusCode> {
  match state.storage.get_template_config(&id).await {
    Ok(template) => Ok(Json(template)),
    Err(_) => Err(StatusCode::NOT_FOUND),
  }
}

async fn update_template(
  State(state): State<AppState>,
  Path(id): Path<String>,
  Json(req): Json<CreateTemplateRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  let template_config = TemplateConfig {
    name: req.name.clone(),
    description: req.description.clone(),
    config: req.config,
  };

  // 保存模板配置
  if let Err(_) = state
    .storage
    .save_template_config(&id, &template_config)
    .await
  {
    return Err(StatusCode::INTERNAL_SERVER_ERROR);
  }

  // 更新模板索引中的名称和描述
  let mut templates_index = match state.storage.get_templates().await {
    Ok(index) => index,
    Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
  };

  if let Some(template) = templates_index.templates.iter_mut().find(|t| t.id == id) {
    template.name = req.name;
    template.description = req.description;

    if let Err(_) = state.storage.save_templates(&templates_index).await {
      return Err(StatusCode::INTERNAL_SERVER_ERROR);
    }
  } else {
    return Err(StatusCode::NOT_FOUND);
  }

  Ok(Json(
    serde_json::json!({"message": "Template updated successfully"}),
  ))
}

async fn copy_template(
  State(state): State<AppState>,
  Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  match state.storage.copy_template(&id).await {
    Ok(new_id) => Ok(Json(serde_json::json!({"id": new_id}))),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

async fn check_template_usage(
  State(state): State<AppState>,
  Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  // 检查模板是否被配置使用
  let configs_index = match state.storage.get_configs().await {
    Ok(index) => index,
    Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
  };

  // 查找是否有配置在使用这个模板
  let using_configs: Vec<&GeneratedConfig> = configs_index
    .configs
    .iter()
    .filter(|config| config.template_id == id)
    .collect();

  let config_names: Vec<String> = using_configs
    .iter()
    .map(|config| config.name.clone())
    .collect();

  Ok(Json(serde_json::json!({
    "is_used": !using_configs.is_empty(),
    "using_configs": config_names
  })))
}

async fn delete_template(
  State(state): State<AppState>,
  Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  // 检查模板是否被配置使用
  let configs_index = match state.storage.get_configs().await {
    Ok(index) => index,
    Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
  };

  // 查找是否有配置在使用这个模板
  let using_configs: Vec<&GeneratedConfig> = configs_index
    .configs
    .iter()
    .filter(|config| config.template_id == id)
    .collect();

  if !using_configs.is_empty() {
    let config_names: Vec<String> = using_configs
      .iter()
      .map(|config| config.name.clone())
      .collect();

    return Ok(Json(serde_json::json!({
      "error": "template_in_use",
      "message": format!("模板正在被以下配置使用，无法删除: {}", config_names.join(", ")),
      "using_configs": config_names
    })));
  }

  // 获取模板索引
  let mut templates_index = match state.storage.get_templates().await {
    Ok(index) => index,
    Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
  };

  // 查找要删除的模板
  let template_pos = templates_index.templates.iter().position(|t| t.id == id);

  if let Some(pos) = template_pos {
    let template = &templates_index.templates[pos];

    // 删除模板配置文件
    let file_path = format!("./data/templates/{}", template.file);
    if let Err(_) = tokio::fs::remove_file(&file_path).await {
      // 如果文件不存在，继续删除索引记录
      log::warn!(
        "Template file {} not found, continuing with index removal",
        file_path
      );
    }

    // 从索引中移除模板
    templates_index.templates.remove(pos);

    // 保存更新后的索引
    if let Err(_) = state.storage.save_templates(&templates_index).await {
      return Err(StatusCode::INTERNAL_SERVER_ERROR);
    }

    Ok(Json(
      serde_json::json!({"message": "Template deleted successfully"}),
    ))
  } else {
    Err(StatusCode::NOT_FOUND)
  }
}

// Subscription handlers
async fn get_subscriptions(
  State(state): State<AppState>,
) -> Result<Json<SubscriptionsIndex>, StatusCode> {
  match state.storage.get_subscriptions().await {
    Ok(subscriptions) => Ok(Json(subscriptions)),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

async fn create_subscription(
  State(state): State<AppState>,
  Json(req): Json<CreateSubscriptionRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  match state.storage.create_subscription(req).await {
    Ok(id) => Ok(Json(serde_json::json!({"id": id}))),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

async fn get_subscription(
  State(state): State<AppState>,
  Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  let subscriptions = match state.storage.get_subscriptions().await {
    Ok(subs) => subs,
    Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
  };

  let subscription = match subscriptions.subscriptions.iter().find(|s| s.id == id) {
    Some(sub) => sub,
    None => return Err(StatusCode::NOT_FOUND),
  };

  let cache = match state.storage.get_subscription_cache(&id).await {
    Ok(cache) => cache,
    Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
  };

  let result = serde_json::json!({
      "subscription": subscription,
      "cache": cache,
  });

  Ok(Json(result))
}

async fn update_subscription(
  State(state): State<AppState>,
  Path(id): Path<String>,
  Json(req): Json<UpdateSubscriptionRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  match state.storage.update_subscription(&id, req).await {
    Ok(_) => Ok(Json(
      serde_json::json!({"message": "Subscription updated successfully"}),
    )),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

async fn refresh_subscription(
  State(state): State<AppState>,
  Path(id): Path<String>,
) -> Result<Json<SubscriptionCache>, StatusCode> {
  let subscriptions = match state.storage.get_subscriptions().await {
    Ok(subs) => subs,
    Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
  };

  let subscription = match subscriptions.subscriptions.iter().find(|s| s.id == id) {
    Some(sub) => sub,
    None => return Err(StatusCode::NOT_FOUND),
  };

  match state
    .subscription_service
    .refresh_subscription_cache(subscription, &state.storage)
    .await
  {
    Ok(cache) => Ok(Json(cache)),
    Err(e) => {
      log::error!(
        "Failed to refresh subscription {}: {:?}",
        subscription.name,
        e
      );
      Err(StatusCode::INTERNAL_SERVER_ERROR)
    }
  }
}

async fn delete_subscription(
  State(state): State<AppState>,
  Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  // 获取订阅索引
  let mut subscriptions_index = match state.storage.get_subscriptions().await {
    Ok(index) => index,
    Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
  };

  // 查找要删除的订阅
  let subscription_pos = subscriptions_index
    .subscriptions
    .iter()
    .position(|s| s.id == id);

  if let Some(pos) = subscription_pos {
    // 删除缓存文件
    let cache_file_path = format!("./data/subscriptions/cache/sub-{}.json", id);
    if let Err(_) = tokio::fs::remove_file(&cache_file_path).await {
      // 如果缓存文件不存在，继续删除索引记录
      log::warn!(
        "Subscription cache file {} not found, continuing with index removal",
        cache_file_path
      );
    }

    // 从索引中移除订阅
    subscriptions_index.subscriptions.remove(pos);

    // 保存更新后的索引
    if let Err(_) = state.storage.save_subscriptions(&subscriptions_index).await {
      return Err(StatusCode::INTERNAL_SERVER_ERROR);
    }

    Ok(Json(
      serde_json::json!({"message": "Subscription deleted successfully"}),
    ))
  } else {
    Err(StatusCode::NOT_FOUND)
  }
}

// Config handlers
async fn get_configs(State(state): State<AppState>) -> Result<Json<ConfigsIndex>, StatusCode> {
  match state.storage.get_configs().await {
    Ok(configs) => Ok(Json(configs)),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

async fn create_config(
  State(state): State<AppState>,
  Json(req): Json<CreateConfigRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  match state.storage.create_config(req).await {
    Ok(id) => Ok(Json(serde_json::json!({"id": id}))),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

async fn get_config(
  State(state): State<AppState>,
  Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  let configs = match state.storage.get_configs().await {
    Ok(configs) => configs,
    Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
  };

  let config = match configs.configs.iter().find(|c| c.id == id) {
    Some(config) => config,
    None => return Err(StatusCode::NOT_FOUND),
  };

  Ok(Json(serde_json::to_value(config).unwrap()))
}

async fn update_config(
  State(state): State<AppState>,
  Path(id): Path<String>,
  Json(req): Json<CreateConfigRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  // 获取配置索引
  let mut configs_index = match state.storage.get_configs().await {
    Ok(index) => index,
    Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
  };

  // 查找要更新的配置
  if let Some(config) = configs_index.configs.iter_mut().find(|c| c.id == id) {
    // 更新配置信息
    config.name = req.name;
    config.template_id = req.template_id;
    config.subscription_ids = req.subscription_ids;
    config.filter_ids = req.filter_ids;
    config.rule_set_ids = req.rule_set_ids;

    // 保存更新后的配置索引
    if let Err(_) = state.storage.save_configs(&configs_index).await {
      return Err(StatusCode::INTERNAL_SERVER_ERROR);
    }

    Ok(Json(
      serde_json::json!({"message": "Config updated successfully"}),
    ))
  } else {
    Err(StatusCode::NOT_FOUND)
  }
}

async fn delete_config(
  State(state): State<AppState>,
  Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  // 获取配置索引
  let mut configs_index = match state.storage.get_configs().await {
    Ok(index) => index,
    Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
  };

  // 查找要删除的配置
  let config_pos = configs_index.configs.iter().position(|c| c.id == id);

  if let Some(pos) = config_pos {
    // 从索引中移除配置
    configs_index.configs.remove(pos);

    // 保存更新后的索引
    if let Err(_) = state.storage.save_configs(&configs_index).await {
      return Err(StatusCode::INTERNAL_SERVER_ERROR);
    }

    Ok(Json(
      serde_json::json!({"message": "Config deleted successfully"}),
    ))
  } else {
    Err(StatusCode::NOT_FOUND)
  }
}

// Download handler - 直接生成配置而不保存
pub async fn download_config(
  State(state): State<AppState>,
  Path(token): Path<String>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  // 通过 download_token 找到对应的配置
  let configs = match state.storage.get_configs().await {
    Ok(configs) => configs,
    Err(_) => return Err(StatusCode::INTERNAL_SERVER_ERROR),
  };

  let config = match configs.configs.iter().find(|c| c.download_token == token) {
    Some(config) => config,
    None => return Err(StatusCode::NOT_FOUND),
  };

  // 检查配置是否已禁用
  if config.disabled {
    return Ok(Json(serde_json::json!({
      "error": "config_disabled",
      "message": "该配置已禁用，无法访问"
    })));
  }

  // 直接生成配置
  let filter_ids = config.filter_ids.as_deref().unwrap_or(&[]);
  let rule_set_ids = config.rule_set_ids.as_deref().unwrap_or(&[]);
  match state
    .config_generator
    .generate_config_with_filters(
      &config.template_id,
      &config.subscription_ids,
      filter_ids,
      rule_set_ids,
    )
    .await
  {
    Ok(generated_config) => Ok(Json(generated_config)),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

// Filter handlers
async fn get_filters(State(state): State<AppState>) -> Result<Json<FiltersIndex>, StatusCode> {
  match state.storage.get_filters().await {
    Ok(filters) => Ok(Json(filters)),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

async fn create_filter(
  State(state): State<AppState>,
  Json(req): Json<CreateFilterRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  match state.storage.create_filter(req).await {
    Ok(id) => Ok(Json(serde_json::json!({"id": id}))),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

async fn update_filter(
  State(state): State<AppState>,
  Path(id): Path<String>,
  Json(req): Json<CreateFilterRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  match state.storage.update_filter(&id, req).await {
    Ok(_) => Ok(Json(
      serde_json::json!({"message": "Filter updated successfully"}),
    )),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

async fn delete_filter(
  State(state): State<AppState>,
  Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  match state.storage.delete_filter(&id).await {
    Ok(_) => Ok(Json(
      serde_json::json!({"message": "Filter deleted successfully"}),
    )),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

// Rule set handlers
async fn get_rule_sets(State(state): State<AppState>) -> Result<Json<RuleSetsIndex>, StatusCode> {
  match state.storage.get_rule_sets().await {
    Ok(rule_sets) => Ok(Json(rule_sets)),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

async fn create_rule_set(
  State(state): State<AppState>,
  Json(req): Json<CreateRuleSetRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  match state.storage.create_rule_set(req).await {
    Ok(id) => Ok(Json(serde_json::json!({"id": id}))),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

async fn update_rule_set(
  State(state): State<AppState>,
  Path(id): Path<String>,
  Json(req): Json<CreateRuleSetRequest>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  match state.storage.update_rule_set(&id, req).await {
    Ok(_) => Ok(Json(
      serde_json::json!({"message": "Rule set updated successfully"}),
    )),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

async fn delete_rule_set(
  State(state): State<AppState>,
  Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  match state.storage.delete_rule_set(&id).await {
    Ok(_) => Ok(Json(
      serde_json::json!({"message": "Rule set deleted successfully"}),
    )),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}

// Config toggle handler
async fn toggle_config_status(
  State(state): State<AppState>,
  Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, StatusCode> {
  match state.storage.toggle_config_status(&id).await {
    Ok(_) => Ok(Json(
      serde_json::json!({"message": "Config status toggled successfully"}),
    )),
    Err(_) => Err(StatusCode::INTERNAL_SERVER_ERROR),
  }
}
