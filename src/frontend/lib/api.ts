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
  config: any;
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
  download_token: string;
  disabled: boolean;
  created_at: string;
}

export interface CreateTemplateRequest {
  name: string;
  description: string;
  config: any;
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
  async getTemplates(): Promise<{ templates: Template[] }> {
    return this.request("/templates");
  }

  async getTemplate(id: string): Promise<TemplateConfig> {
    return this.request(`/templates/${id}`);
  }

  async createTemplate(data: CreateTemplateRequest): Promise<{ id: string }> {
    return this.request("/templates", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateTemplate(id: string, data: CreateTemplateRequest): Promise<void> {
    return this.request(`/templates/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async copyTemplate(id: string): Promise<{ id: string }> {
    return this.request(`/templates/${id}/copy`, {
      method: "POST",
    });
  }

  async checkTemplateUsage(
    id: string,
  ): Promise<{ is_used: boolean; using_configs: string[] }> {
    return this.request(`/templates/${id}/usage`);
  }

  async deleteTemplate(id: string): Promise<void> {
    const response = await this.request<any>(`/templates/${id}`, {
      method: "DELETE",
    });

    // 检查是否返回了错误信息（模板被使用）
    if (response && response.error === "template_in_use") {
      throw new Error(response.message);
    }

    return response;
  }

  // Subscription APIs
  async getSubscriptions(): Promise<{ subscriptions: Subscription[] }> {
    return this.request("/subscriptions");
  }

  async createSubscription(
    data: CreateSubscriptionRequest,
  ): Promise<{ id: string }> {
    return this.request("/subscriptions", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateSubscription(
    id: string,
    data: UpdateSubscriptionRequest,
  ): Promise<void> {
    return this.request(`/subscriptions/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async refreshSubscription(id: string): Promise<any> {
    return this.request(`/subscriptions/${id}/refresh`, {
      method: "POST",
    });
  }

  async deleteSubscription(id: string): Promise<void> {
    return this.request(`/subscriptions/${id}`, {
      method: "DELETE",
    });
  }

  // Config APIs
  async getConfigs(): Promise<{ configs: GeneratedConfig[] }> {
    return this.request("/configs");
  }

  async createConfig(data: CreateConfigRequest): Promise<{ id: string }> {
    return this.request("/configs", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateConfig(id: string, data: CreateConfigRequest): Promise<void> {
    return this.request(`/configs/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async deleteConfig(id: string): Promise<void> {
    return this.request(`/configs/${id}`, {
      method: "DELETE",
    });
  }

  async toggleConfigStatus(id: string): Promise<void> {
    return this.request(`/configs/${id}/toggle`, {
      method: "POST",
    });
  }

  // Filter APIs
  async getFilters(): Promise<{ filters: Filter[] }> {
    return this.request("/filters");
  }

  async createFilter(data: CreateFilterRequest): Promise<{ id: string }> {
    return this.request("/filters", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  async updateFilter(id: string, data: CreateFilterRequest): Promise<void> {
    return this.request(`/filters/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  async deleteFilter(id: string): Promise<void> {
    return this.request(`/filters/${id}`, {
      method: "DELETE",
    });
  }

  // Download
  getDownloadUrl(token: string): string {
    return `/download/${token}`;
  }
}

export const api = new ApiService();
