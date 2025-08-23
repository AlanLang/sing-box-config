use url::Url;

pub fn mask_subscription_url(url: &str) -> String {
    match Url::parse(url) {
        Ok(url_obj) => {
            let hostname = url_obj.host_str().unwrap_or("");
            let path = url_obj.path();
            
            // 如果有查询参数，对其进行脱敏处理
            if !url_obj.query().unwrap_or("").is_empty() {
                let mut masked_params = Vec::new();
                
                for (key, value) in url_obj.query_pairs() {
                    let masked_value = if value.len() > 6 {
                        // 显示前3个和后3个字符，中间用*代替
                        format!(
                            "{}{}{}",
                            &value[..3],
                            "*".repeat(std::cmp::min(8, value.len() - 6)),
                            &value[value.len() - 3..]
                        )
                    } else {
                        "*".repeat(value.len())
                    };
                    masked_params.push(format!("{}={}", key, masked_value));
                }
                
                format!(
                    "{}://{}{}?{}",
                    url_obj.scheme(),
                    hostname,
                    path,
                    masked_params.join("&")
                )
            } else {
                // 如果路径很长，也进行部分脱敏
                if path.len() > 20 {
                    let path_parts: Vec<&str> = path.split('/').collect();
                    let mut masked_parts: Vec<String> = path_parts.iter().map(|s| s.to_string()).collect();
                    
                    if let Some(last_part) = masked_parts.last_mut() {
                        if last_part.len() > 10 {
                            *last_part = format!(
                                "{}{}{}",
                                &last_part[..4],
                                "*".repeat(6),
                                &last_part[last_part.len() - 4..]
                            );
                        }
                    }
                    
                    format!(
                        "{}://{}{}",
                        url_obj.scheme(),
                        hostname,
                        masked_parts.join("/")
                    )
                } else {
                    url.to_string()
                }
            }
        }
        Err(_) => {
            // 如果URL解析失败，简单地对整个URL进行脱敏
            if url.len() > 30 {
                format!(
                    "{}{}{}",
                    &url[..15],
                    "*".repeat(10),
                    &url[url.len() - 8..]
                )
            } else {
                url.to_string()
            }
        }
    }
}