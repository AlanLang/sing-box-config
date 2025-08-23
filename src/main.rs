mod api;
mod config_generator;
mod init_demo;
mod models;
mod storage;
mod subscription;
mod utils;

use api::{AppState, create_api_routes, download_config};
use axum::{
  Router,
  routing::{get, get_service},
};
use config_generator::ConfigGenerator;
use std::{net::SocketAddr, sync::Arc};
use storage::Storage;
use subscription::SubscriptionService;
use tower_http::services::{ServeDir, ServeFile};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
  // 设置日志级别
  if std::env::var("RUST_LOG").is_err() {
    unsafe {
      std::env::set_var("RUST_LOG", "info");
    }
  }
  env_logger::init();

  // 初始化存储
  let storage = Arc::new(Storage::new("./data".to_string()));
  storage.init().await?;
  log::info!("Storage initialized");

  // 初始化演示模板
  init_demo::init_demo_template(&storage).await?;

  // 初始化服务
  let subscription_service = Arc::new(SubscriptionService::new());
  let config_generator = Arc::new(ConfigGenerator::new(Storage::new("./data".to_string())));

  // 创建应用状态
  let app_state = AppState {
    storage: storage.clone(),
    subscription_service,
    config_generator,
  };

  // API 路由
  let api_routes = create_api_routes();

  // 构建静态文件服务（用于 serve ./web 目录）
  let serve_dir = ServeDir::new("./web").not_found_service(ServeFile::new("./web/index.html"));

  let app = Router::new()
    .nest("/api", api_routes)
    .route("/download/{token}", get(download_config))
    .fallback_service(get_service(serve_dir))
    .with_state(app_state);

  // 从环境变量读取端口，默认为 3005
  let port = std::env::var("PORT")
    .ok()
    .and_then(|p| p.parse::<u16>().ok())
    .unwrap_or(3005);
    
  let addr = SocketAddr::from(([0, 0, 0, 0], port));
  let listener = tokio::net::TcpListener::bind(addr).await?;
  log::info!("Server starting on port {}", port);
  log::info!("Listening on {}", addr);
  axum::serve(listener, app).await?;

  Ok(())
}
