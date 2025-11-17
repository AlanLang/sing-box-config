use crate::models::*;
use anyhow::{Context, Result};
use base64::{Engine as _, engine::general_purpose};
use chrono::Utc;
use indexmap::IndexMap;
use reqwest;
use serde_json::Value;

pub struct SubscriptionService {
  client: reqwest::Client,
}

impl SubscriptionService {
  pub fn new() -> Self {
    let client = reqwest::Client::builder()
      .user_agent("sing-box-config/1.0")
      .timeout(std::time::Duration::from_secs(30))
      .build()
      .expect("Failed to create HTTP client");

    Self { client }
  }

  pub async fn fetch_subscription(&self, url: &str) -> Result<String> {
    let response = self
      .client
      .get(url)
      .send()
      .await
      .context("Failed to fetch subscription")?;

    if !response.status().is_success() {
      return Err(anyhow::anyhow!("HTTP error: {}", response.status()));
    }

    let content = response
      .text()
      .await
      .context("Failed to read response body")?;

    Ok(content)
  }

  pub fn parse_subscription(
    &self,
    content: &str,
    subscription_name: &str,
  ) -> Result<Vec<ProxyNode>> {
    log::debug!(
      "Parsing subscription {} with content length: {}",
      subscription_name,
      content.len()
    );
    log::debug!(
      "Content preview: {}",
      &content[..std::cmp::min(200, content.len())]
    );

    // 1. 尝试解析为 JSON (sing-box 格式)
    if let Ok(json_config) = serde_json::from_str::<Value>(content) {
      log::debug!("Content appears to be JSON");
      return self.parse_singbox_config(&json_config, subscription_name);
    }

    // 2. 尝试解析为 Base64 编码的内容
    let trimmed_content = content.trim();

    // 尝试修复Base64填充问题
    let mut base64_content = trimmed_content.to_string();
    while base64_content.len() % 4 != 0 {
      base64_content.push('=');
    }

    match general_purpose::STANDARD.decode(&base64_content) {
      Ok(decoded_bytes) => match String::from_utf8(decoded_bytes) {
        Ok(decoded_str) => {
          log::debug!("Successfully decoded base64 content");
          log::debug!(
            "Decoded content preview: {}",
            &decoded_str[..std::cmp::min(200, decoded_str.len())]
          );
          return self.parse_proxy_links(&decoded_str, subscription_name);
        }
        Err(e) => {
          log::debug!("Failed to convert decoded bytes to UTF-8: {}", e);
        }
      },
      Err(e) => {
        log::debug!("Failed to decode as base64: {}", e);
      }
    }

    // 3. 直接尝试解析为代理链接
    log::debug!("Trying to parse as direct proxy links");
    self.parse_proxy_links(content, subscription_name)
  }

  fn parse_singbox_config(
    &self,
    config: &Value,
    subscription_name: &str,
  ) -> Result<Vec<ProxyNode>> {
    let mut nodes = Vec::new();

    if let Some(outbounds) = config.get("outbounds").and_then(|v| v.as_array()) {
      for outbound in outbounds {
        if let Some(node_type) = outbound.get("type").and_then(|v| v.as_str()) {
          // 跳过非代理类型的 outbound
          if matches!(
            node_type,
            "direct" | "block" | "dns" | "selector" | "urltest"
          ) {
            continue;
          }

          if let Some(tag) = outbound.get("tag").and_then(|v| v.as_str()) {
            let node_name = format!("{}-{}", subscription_name, tag);

            // 将 outbound 配置转换为 IndexMap
            let mut config_map = IndexMap::new();
            if let Value::Object(obj) = outbound {
              for (key, value) in obj {
                if key != "type" && key != "tag" {
                  config_map.insert(key.clone(), value.clone());
                }
              }
            }

            let node = ProxyNode {
              name: node_name,
              node_type: node_type.to_string(),
              config: config_map,
            };
            nodes.push(node);
          }
        }
      }
    }

    Ok(nodes)
  }

  fn parse_proxy_links(&self, content: &str, subscription_name: &str) -> Result<Vec<ProxyNode>> {
    let mut nodes = Vec::new();
    let mut index = 1;
    let lines: Vec<&str> = content.lines().collect();

    log::debug!(
      "Parsing {} lines from subscription {}",
      lines.len(),
      subscription_name
    );

    for line in lines {
      let line = line.trim();
      if line.is_empty() {
        continue;
      }

      // 跳过注释行和状态行
      if line.starts_with("REMARKS=") || line.starts_with("STATUS=") {
        log::debug!(
          "Skipping comment line: {}",
          &line[..std::cmp::min(50, line.len())]
        );
        continue;
      }

      log::debug!(
        "Processing line {}: {}",
        index,
        &line[..std::cmp::min(100, line.len())]
      );

      match self.parse_single_proxy_link(line, subscription_name, index) {
        Ok(node) => {
          nodes.push(node);
          index += 1;
        }
        Err(e) => {
          log::warn!("Failed to parse proxy link {}: {}", index, e);
        }
      }
    }

    if nodes.is_empty() {
      return Err(anyhow::anyhow!(
        "No valid proxy nodes found in subscription"
      ));
    }

    log::info!("Successfully parsed {} proxy nodes", nodes.len());
    Ok(nodes)
  }

  fn parse_single_proxy_link(
    &self,
    link: &str,
    subscription_name: &str,
    index: usize,
  ) -> Result<ProxyNode> {
    if link.starts_with("ss://") {
      self.parse_shadowsocks(link, subscription_name, index)
    } else if link.starts_with("vmess://") {
      self.parse_vmess(link, subscription_name, index)
    } else if link.starts_with("trojan://") {
      self.parse_trojan(link, subscription_name, index)
    } else {
      Err(anyhow::anyhow!("Unsupported proxy protocol"))
    }
  }

  fn parse_shadowsocks(
    &self,
    link: &str,
    subscription_name: &str,
    index: usize,
  ) -> Result<ProxyNode> {
    // ss://method:password@server:port#name 或 ss://base64@server:port/?params#name
    log::debug!(
      "Parsing shadowsocks link: {}",
      &link[..std::cmp::min(100, link.len())]
    );

    let url = url::Url::parse(link)?;

    let host = url.host_str().context("Missing host")?;
    let port = url.port().context("Missing port")?;

    // 解析 method:password 或 SS2022 格式
    let userinfo = url.username();
    log::debug!("Raw userinfo: {}", userinfo);

    // URL 解码 userinfo（如果需要）
    let userinfo_decoded = urlencoding::decode(userinfo)
      .map(|s| s.to_string())
      .unwrap_or_else(|_| userinfo.to_string());
    log::debug!("URL decoded userinfo: {}", userinfo_decoded);

    let (method, password) =
      if let Ok(decoded) = general_purpose::STANDARD.decode(&userinfo_decoded) {
        match String::from_utf8(decoded) {
          Ok(decoded_str) => {
            log::debug!("Decoded userinfo: {}", decoded_str);
            let parts: Vec<&str> = decoded_str.split(':').collect();

            if parts.len() == 2 {
              // 标准格式：method:password
              (parts[0].to_string(), parts[1].to_string())
            } else if parts.len() == 3 && parts[0].contains("2022") {
              // SS 2022 格式：method:identity:psk
              // 对于 SS 2022，密码格式为 identity:psk
              (parts[0].to_string(), format!("{}:{}", parts[1], parts[2]))
            } else {
              log::warn!(
                "Unexpected shadowsocks userinfo format: {} parts - {:?}",
                parts.len(),
                parts
              );
              return Err(anyhow::anyhow!("Invalid shadowsocks userinfo format"));
            }
          }
          Err(e) => {
            log::warn!("Failed to convert decoded bytes to UTF-8: {}", e);
            return Err(anyhow::anyhow!("Failed to decode shadowsocks userinfo"));
          }
        }
      } else {
        // 如果不是 base64，可能是直接的 method:password 格式
        let parts: Vec<&str> = userinfo.splitn(2, ':').collect();
        if parts.len() == 2 {
          (parts[0].to_string(), parts[1].to_string())
        } else {
          log::warn!("Failed to decode userinfo as base64: {}", userinfo);
          return Err(anyhow::anyhow!("Failed to decode shadowsocks userinfo"));
        }
      };

    let name = url
      .fragment()
      .map(|s| {
        urlencoding::decode(s)
          .unwrap_or_else(|_| s.into())
          .to_string()
      })
      .unwrap_or_else(|| format!("Node-{}", index));

    let node_name = format!("{}-{}", subscription_name, name);

    let mut config = IndexMap::new();
    config.insert("server".to_string(), Value::String(host.to_string()));
    config.insert("server_port".to_string(), Value::Number(port.into()));
    config.insert("method".to_string(), Value::String(method));
    config.insert("password".to_string(), Value::String(password));

    // 处理查询参数
    for (key, value) in url.query_pairs() {
      match key.as_ref() {
        "udp" => {
          if value == "1" || value.to_lowercase() == "true" {
            config.insert("udp_over_tcp".to_string(), Value::Bool(true));
          }
        }
        "tfo" => {
          if value == "1" || value.to_lowercase() == "true" {
            config.insert("tcp_fast_open".to_string(), Value::Bool(true));
          }
        }
        "group" => {
          // group 参数通常用于分组，这里可以忽略
        }
        _ => {
          log::debug!("Ignored shadowsocks parameter: {}={}", key, value);
        }
      }
    }

    Ok(ProxyNode {
      name: node_name,
      node_type: "shadowsocks".to_string(),
      config,
    })
  }

  fn parse_vmess(&self, link: &str, subscription_name: &str, index: usize) -> Result<ProxyNode> {
    // vmess://base64encoded_json
    let encoded = &link[8..]; // 去掉 "vmess://" 前缀
    let decoded = general_purpose::STANDARD.decode(encoded)?;
    let decoded_str = String::from_utf8(decoded)?;
    let vmess_config: Value = serde_json::from_str(&decoded_str)?;

    let server = vmess_config
      .get("add")
      .and_then(|v| v.as_str())
      .context("Missing server address")?;

    let port = vmess_config
      .get("port")
      .and_then(|v| v.as_u64())
      .context("Missing port")?;

    let uuid = vmess_config
      .get("id")
      .and_then(|v| v.as_str())
      .context("Missing UUID")?;

    let default_name = format!("Node-{}", index);
    let name = vmess_config
      .get("ps")
      .and_then(|v| v.as_str())
      .unwrap_or(&default_name);

    let node_name = format!("{}-{}", subscription_name, name);

    let mut config = IndexMap::new();
    config.insert("server".to_string(), Value::String(server.to_string()));
    config.insert("server_port".to_string(), Value::Number(port.into()));
    config.insert("uuid".to_string(), Value::String(uuid.to_string()));

    // 添加其他可选配置
    if let Some(security) = vmess_config.get("security").and_then(|v| v.as_str()) {
      config.insert("security".to_string(), Value::String(security.to_string()));
    }

    if let Some(network) = vmess_config.get("net").and_then(|v| v.as_str()) {
      config.insert("network".to_string(), Value::String(network.to_string()));
    }

    Ok(ProxyNode {
      name: node_name,
      node_type: "vmess".to_string(),
      config,
    })
  }

  fn parse_trojan(&self, link: &str, subscription_name: &str, index: usize) -> Result<ProxyNode> {
    // trojan://password@server:port?params#name
    let url = url::Url::parse(link).context(format!("Failed to parse URL: {}", link))?;

    let host = url.host_str().context("Missing host")?;
    let port = url.port().context("Missing port")?;
    let password = url.username();

    let name = url
      .fragment()
      .map(|s| {
        urlencoding::decode(s)
          .unwrap_or_else(|_| s.into())
          .to_string()
      })
      .unwrap_or_else(|| format!("Node-{}", index));

    let node_name = format!("{}-{}", subscription_name, name);

    let mut config = IndexMap::new();
    config.insert("server".to_string(), Value::String(host.to_string()));
    config.insert("server_port".to_string(), Value::Number(port.into()));
    config.insert("password".to_string(), Value::String(password.to_string()));

    // 处理TLS配置 - trojan默认使用TLS
    let mut tls_config = IndexMap::new();
    tls_config.insert("enabled".to_string(), Value::Bool(true));

    // 处理查询参数
    for (key, value) in url.query_pairs() {
      match key.as_ref() {
        "allowInsecure" => {
          let insecure = if let Ok(val) = value.parse::<bool>() {
            val
          } else if value == "1" {
            true
          } else {
            false
          };
          tls_config.insert("insecure".to_string(), Value::Bool(insecure));
        }
        "sni" => {
          tls_config.insert("server_name".to_string(), Value::String(value.to_string()));
        }
        "peer" => {
          // peer 参数通常也用作 server_name
          tls_config.insert("server_name".to_string(), Value::String(value.to_string()));
        }
        _ => {
          // 其他参数暂时忽略或记录为调试信息
          log::debug!("Ignored trojan parameter: {}={}", key, value);
        }
      }
    }

    // 将TLS配置添加到主配置中
    config.insert(
      "tls".to_string(),
      Value::Object(tls_config.into_iter().collect()),
    );

    log::debug!("Parsed trojan node: {} -> {:?}", link, config);

    Ok(ProxyNode {
      name: node_name,
      node_type: "trojan".to_string(),
      config,
    })
  }

  pub async fn refresh_subscription_cache(
    &self,
    subscription: &Subscription,
    storage: &crate::storage::Storage,
  ) -> Result<SubscriptionCache> {
    log::info!("Refreshing subscription: {}", subscription.name);

    let content = self.fetch_subscription(&subscription.url).await?;
    let nodes = self.parse_subscription(&content, &subscription.name)?;

    let cache = SubscriptionCache {
      subscription_id: subscription.id.clone(),
      subscription_name: subscription.name.clone(),
      nodes,
      cached_at: Utc::now(),
    };

    storage.save_subscription_cache(&cache).await?;

    // 更新订阅的最后更新时间
    let mut subs_index = storage.get_subscriptions().await?;
    if let Some(sub) = subs_index
      .subscriptions
      .iter_mut()
      .find(|s| s.id == subscription.id)
    {
      sub.last_updated = Some(cache.cached_at);
    }
    storage.save_subscriptions(&subs_index).await?;

    log::info!(
      "Successfully refreshed subscription: {}, {} nodes",
      subscription.name,
      cache.nodes.len()
    );

    Ok(cache)
  }
}
