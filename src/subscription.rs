use crate::models::*;
use anyhow::{Context, Result};
use base64::{Engine as _, engine::general_purpose};
use chrono::Utc;
use reqwest;
use serde_json::Value;
use std::collections::HashMap;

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
        let response = self.client
            .get(url)
            .send()
            .await
            .context("Failed to fetch subscription")?;

        if !response.status().is_success() {
            return Err(anyhow::anyhow!("HTTP error: {}", response.status()));
        }

        let content = response.text().await
            .context("Failed to read response body")?;

        Ok(content)
    }

    pub fn parse_subscription(&self, content: &str, subscription_name: &str) -> Result<Vec<ProxyNode>> {
        // 尝试不同的解析方式
        
        // 1. 尝试解析为 JSON (sing-box 格式)
        if let Ok(json_config) = serde_json::from_str::<Value>(content) {
            return self.parse_singbox_config(&json_config, subscription_name);
        }

        // 2. 尝试解析为 Base64 编码的内容
        if let Ok(decoded) = general_purpose::STANDARD.decode(content.trim()) {
            if let Ok(decoded_str) = String::from_utf8(decoded) {
                return self.parse_proxy_links(&decoded_str, subscription_name);
            }
        }

        // 3. 直接尝试解析为代理链接
        self.parse_proxy_links(content, subscription_name)
    }

    fn parse_singbox_config(&self, config: &Value, subscription_name: &str) -> Result<Vec<ProxyNode>> {
        let mut nodes = Vec::new();

        if let Some(outbounds) = config.get("outbounds").and_then(|v| v.as_array()) {
            for outbound in outbounds {
                if let Some(node_type) = outbound.get("type").and_then(|v| v.as_str()) {
                    // 跳过非代理类型的 outbound
                    if matches!(node_type, "direct" | "block" | "dns" | "selector" | "urltest") {
                        continue;
                    }

                    if let Some(tag) = outbound.get("tag").and_then(|v| v.as_str()) {
                        let node_name = format!("{}-{}", subscription_name, tag);
                        
                        // 将 outbound 配置转换为 HashMap
                        let mut config_map = HashMap::new();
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

        for line in content.lines() {
            let line = line.trim();
            if line.is_empty() {
                continue;
            }

            if let Ok(node) = self.parse_single_proxy_link(line, subscription_name, index) {
                nodes.push(node);
                index += 1;
            }
        }

        if nodes.is_empty() {
            return Err(anyhow::anyhow!("No valid proxy nodes found in subscription"));
        }

        Ok(nodes)
    }

    fn parse_single_proxy_link(&self, link: &str, subscription_name: &str, index: usize) -> Result<ProxyNode> {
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

    fn parse_shadowsocks(&self, link: &str, subscription_name: &str, index: usize) -> Result<ProxyNode> {
        // ss://method:password@server:port#name
        let url = url::Url::parse(link)?;
        
        let host = url.host_str().context("Missing host")?;
        let port = url.port().context("Missing port")?;
        
        // 解析 method:password
        let userinfo = url.username();
        let (method, password) = if let Ok(decoded) = general_purpose::STANDARD.decode(userinfo) {
            let decoded_str = String::from_utf8(decoded)?;
            let parts: Vec<&str> = decoded_str.splitn(2, ':').collect();
            if parts.len() == 2 {
                (parts[0].to_string(), parts[1].to_string())
            } else {
                return Err(anyhow::anyhow!("Invalid shadowsocks userinfo"));
            }
        } else {
            return Err(anyhow::anyhow!("Failed to decode shadowsocks userinfo"));
        };

        let name = url.fragment()
            .map(|s| urlencoding::decode(s).unwrap_or_else(|_| s.into()).to_string())
            .unwrap_or_else(|| format!("Node-{}", index));

        let node_name = format!("{}-{}", subscription_name, name);

        let mut config = HashMap::new();
        config.insert("server".to_string(), Value::String(host.to_string()));
        config.insert("server_port".to_string(), Value::Number(port.into()));
        config.insert("method".to_string(), Value::String(method));
        config.insert("password".to_string(), Value::String(password));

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

        let server = vmess_config.get("add")
            .and_then(|v| v.as_str())
            .context("Missing server address")?;
        
        let port = vmess_config.get("port")
            .and_then(|v| v.as_u64())
            .context("Missing port")?;

        let uuid = vmess_config.get("id")
            .and_then(|v| v.as_str())
            .context("Missing UUID")?;

        let default_name = format!("Node-{}", index);
        let name = vmess_config.get("ps")
            .and_then(|v| v.as_str())
            .unwrap_or(&default_name);

        let node_name = format!("{}-{}", subscription_name, name);

        let mut config = HashMap::new();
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
        // trojan://password@server:port#name
        let url = url::Url::parse(link)?;
        
        let host = url.host_str().context("Missing host")?;
        let port = url.port().context("Missing port")?;
        let password = url.username();
        
        let name = url.fragment()
            .map(|s| urlencoding::decode(s).unwrap_or_else(|_| s.into()).to_string())
            .unwrap_or_else(|| format!("Node-{}", index));

        let node_name = format!("{}-{}", subscription_name, name);

        let mut config = HashMap::new();
        config.insert("server".to_string(), Value::String(host.to_string()));
        config.insert("server_port".to_string(), Value::Number(port.into()));
        config.insert("password".to_string(), Value::String(password.to_string()));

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
        if let Some(sub) = subs_index.subscriptions.iter_mut().find(|s| s.id == subscription.id) {
            sub.last_updated = Some(cache.cached_at);
        }
        storage.save_subscriptions(&subs_index).await?;
        
        log::info!("Successfully refreshed subscription: {}, {} nodes", subscription.name, cache.nodes.len());
        
        Ok(cache)
    }
}