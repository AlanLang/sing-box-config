// API Types
export interface Template {
  id: string;
  name: string;
  description: string;
  file: string;
  created_at: string;
}

export interface TemplateConfig {
  name: string;
  description: string;
  config: Record<string, unknown>;
}

export interface Subscription {
  id: string;
  name: string;
  url: string;
  website?: string;
  last_updated: string | null;
  created_at: string;
}

export interface GeneratedConfig {
  id: string;
  name: string;
  template_id: string;
  subscription_ids: string[];
  filter_ids?: string[];
  rule_set_ids?: string[];
  download_token: string;
  disabled: boolean;
  created_at: string;
}

export interface CreateTemplateRequest {
  name: string;
  description: string;
  config: Record<string, unknown>;
}

export interface CreateSubscriptionRequest {
  name: string;
  url: string;
  website?: string;
}

export interface UpdateSubscriptionRequest {
  name: string;
  url: string;
  website?: string;
}

export interface CreateConfigRequest {
  name: string;
  template_id: string;
  subscription_ids: string[];
  filter_ids?: string[];
  rule_set_ids?: string[];
}

export interface Filter {
  id: string;
  name: string;
  filter_pattern: string;
  group_type: "select" | "urltest";
  created_at: string;
}

export interface CreateFilterRequest {
  name: string;
  filter_pattern: string;
  group_type: "select" | "urltest";
}

export interface RuleSet {
  id: string;
  name: string;
  description: string;
  rule_type: string;
  rules: unknown;
  target_outbound: string;
  apply_to_dns: boolean;
  dns_tag?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateRuleSetRequest {
  name: string;
  description: string;
  rule_type: string;
  rules: unknown;
  target_outbound: string;
  apply_to_dns: boolean;
  dns_tag?: string | null;
}

// API Service
class ApiService {
  private baseUrl = "/api";

  private async request<T>(
    endpoint: string,
    options?: RequestInit,
  ): Promise<T> {
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      headers: {
        "Content-Type": "application/json",
        ...options?.headers,
      },
      ...options,
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  // Template APIs
  public async getTemplates(): Promise<{ templates: Template[] }> {
    return this.request("/templates");
  }

  public async getTemplate(id: string): Promise<TemplateConfig> {
    return this.request(`/templates/${id}`);
  }

  public async createTemplate(
    data: CreateTemplateRequest,
  ): Promise<{ id: string }> {
    return this.request("/templates", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  public async updateTemplate(
    id: string,
    data: CreateTemplateRequest,
  ): Promise<void> {
    return this.request(`/templates/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  public async copyTemplate(id: string): Promise<{ id: string }> {
    return this.request(`/templates/${id}/copy`, {
      method: "POST",
    });
  }

  public async checkTemplateUsage(
    id: string,
  ): Promise<{ is_used: boolean; using_configs: string[] }> {
    return this.request(`/templates/${id}/usage`);
  }

  public async deleteTemplate(id: string): Promise<void> {
    const response = await this.request<Record<string, unknown>>(
      `/templates/${id}`,
      {
        method: "DELETE",
      },
    );

    // 检查是否返回了错误信息（模板被使用）
    if (response && response.error === "template_in_use") {
      throw new Error(response.message as string);
    }

    return;
  }

  // Subscription APIs
  public async getSubscriptions(): Promise<{ subscriptions: Subscription[] }> {
    return this.request("/subscriptions");
  }

  public async createSubscription(
    data: CreateSubscriptionRequest,
  ): Promise<{ id: string }> {
    return this.request("/subscriptions", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  public async updateSubscription(
    id: string,
    data: UpdateSubscriptionRequest,
  ): Promise<void> {
    return this.request(`/subscriptions/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  public async refreshSubscription(
    id: string,
  ): Promise<Record<string, unknown>> {
    return this.request(`/subscriptions/${id}/refresh`, {
      method: "POST",
    });
  }

  public async deleteSubscription(id: string): Promise<void> {
    return this.request(`/subscriptions/${id}`, {
      method: "DELETE",
    });
  }

  // Config APIs
  public async getConfigs(): Promise<{ configs: GeneratedConfig[] }> {
    return this.request("/configs");
  }

  public async createConfig(
    data: CreateConfigRequest,
  ): Promise<{ id: string }> {
    return this.request("/configs", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  public async updateConfig(
    id: string,
    data: CreateConfigRequest,
  ): Promise<void> {
    return this.request(`/configs/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  public async deleteConfig(id: string): Promise<void> {
    return this.request(`/configs/${id}`, {
      method: "DELETE",
    });
  }

  public async toggleConfigStatus(id: string): Promise<void> {
    return this.request(`/configs/${id}/toggle`, {
      method: "POST",
    });
  }

  // Filter APIs
  public async getFilters(): Promise<{ filters: Filter[] }> {
    return this.request("/filters");
  }

  public async createFilter(
    data: CreateFilterRequest,
  ): Promise<{ id: string }> {
    return this.request("/filters", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  public async updateFilter(
    id: string,
    data: CreateFilterRequest,
  ): Promise<void> {
    return this.request(`/filters/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  public async deleteFilter(id: string): Promise<void> {
    return this.request(`/filters/${id}`, {
      method: "DELETE",
    });
  }

  // Rule set APIs
  public async getRuleSets(): Promise<{ rule_sets: RuleSet[] }> {
    return this.request("/rules");
  }

  public async createRuleSet(
    data: CreateRuleSetRequest,
  ): Promise<{ id: string }> {
    return this.request("/rules", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  public async updateRuleSet(
    id: string,
    data: CreateRuleSetRequest,
  ): Promise<void> {
    return this.request(`/rules/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  public async deleteRuleSet(id: string): Promise<void> {
    return this.request(`/rules/${id}`, {
      method: "DELETE",
    });
  }

  // Download
  public getDownloadUrl(token: string): string {
    return `/download/${token}`;
  }
}

export const api = new ApiService();
