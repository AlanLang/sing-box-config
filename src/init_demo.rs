use crate::models::*;
use crate::storage::Storage;
use anyhow::Result;

pub async fn init_demo_template(storage: &Storage) -> Result<()> {
    // 检查是否已经有demo模板
    let templates = storage.get_templates().await?;
    if templates.templates.iter().any(|t| t.id == "demo") {
        log::info!("Demo template already exists, skipping initialization");
        return Ok(());
    }

    // 读取现有的demo.json
    let demo_content = match tokio::fs::read_to_string("./templates/demo.json").await {
        Ok(content) => content,
        Err(_) => {
            log::warn!("Demo template file not found, skipping initialization");
            return Ok(());
        }
    };

    let demo_config: serde_json::Value = serde_json::from_str(&demo_content)?;

    // 创建模板配置
    let template_config = TemplateConfig {
        name: "演示模板".to_string(),
        description: "基于现有demo.json的模板配置，包含完整的sing-box配置结构".to_string(),
        config: demo_config,
    };

    // 保存模板配置
    storage.save_template_config("demo", &template_config).await?;

    // 更新模板索引
    let mut templates_index = storage.get_templates().await?;
    let template = Template {
        id: "demo".to_string(),
        name: "演示模板".to_string(),
        description: "基于现有demo.json的模板配置，包含完整的sing-box配置结构".to_string(),
        file: "demo.json".to_string(),
        created_at: chrono::Utc::now(),
    };
    templates_index.templates.push(template);
    storage.save_templates(&templates_index).await?;

    log::info!("Demo template initialized successfully");
    Ok(())
}