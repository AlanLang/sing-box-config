import { useForm } from "@tanstack/react-form";
import {
  Ban,
  Calendar,
  Check,
  Copy,
  Download,
  Edit,
  FileText,
  Filter,
  Layers,
  Play,
  Rss,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  type Filter as FilterType,
  type GeneratedConfig,
  type RuleSet,
  type Subscription,
  type Template,
  api,
} from "../lib/api";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./ui/alert-dialog";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Input } from "./ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

export function ConfigGenerator() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [filters, setFilters] = useState<FilterType[]>([]);
  const [ruleSets, setRuleSets] = useState<RuleSet[]>([]);
  const [configs, setConfigs] = useState<GeneratedConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingConfig, setEditingConfig] = useState<GeneratedConfig | null>(
    null,
  );
  const [configDialogOpen, setConfigDialogOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteDialogConfig, setDeleteDialogConfig] =
    useState<GeneratedConfig | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [
        templatesRes,
        subscriptionsRes,
        filtersRes,
        ruleSetsRes,
        configsRes,
      ] = await Promise.all([
        api.getTemplates(),
        api.getSubscriptions(),
        api.getFilters(),
        api.getRuleSets(),
        api.getConfigs(),
      ]);
      setTemplates(templatesRes.templates);
      setSubscriptions(subscriptionsRes.subscriptions);
      setFilters(filtersRes.filters);
      setRuleSets(ruleSetsRes.rule_sets);
      setConfigs(configsRes.configs);
    } catch (err) {
      setError("加载数据失败");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const copyDownloadLink = async (configId: string, token: string) => {
    try {
      const downloadUrl = `${window.location.origin}${api.getDownloadUrl(token)}`;

      // 优先尝试现代的 clipboard API
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(downloadUrl);
      } else {
        // 兼容性方案：使用传统的 document.execCommand
        const textArea = document.createElement("textarea");
        textArea.value = downloadUrl;
        textArea.style.position = "fixed";
        textArea.style.opacity = "0";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();

        const successful = document.execCommand("copy");
        document.body.removeChild(textArea);

        if (!successful) {
          throw new Error("execCommand failed");
        }
      }

      setCopiedId(configId);

      // 2秒后清除复制状态
      setTimeout(() => {
        setCopiedId(null);
      }, 2000);
    } catch (err) {
      setError("复制链接失败，请手动复制下载地址");
      console.error("Failed to copy:", err);
    }
  };

  const openCreateDialog = () => {
    setEditingConfig(null);
    setConfigDialogOpen(true);
  };

  const openEditDialog = (config: GeneratedConfig) => {
    setEditingConfig(config);
    setConfigDialogOpen(true);
  };

  const closeDialog = () => {
    setConfigDialogOpen(false);
    setEditingConfig(null);
  };

  const handleDeleteConfig = (config: GeneratedConfig) => {
    setDeleteDialogConfig(config);
  };

  const handleToggleConfig = async (config: GeneratedConfig) => {
    try {
      await api.toggleConfigStatus(config.id);
      await loadData();
    } catch (err) {
      setError("切换配置状态失败");
      console.error(err);
    }
  };

  const confirmDeleteConfig = async () => {
    if (!deleteDialogConfig) return;

    try {
      await api.deleteConfig(deleteDialogConfig.id);
      await loadData();
    } catch (err) {
      setError("删除配置失败");
      console.error(err);
    } finally {
      setDeleteDialogConfig(null);
    }
  };

  const cancelDeleteConfig = () => {
    setDeleteDialogConfig(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg text-gray-600">加载中...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">配置生成</h2>
        <Button onClick={openCreateDialog}>+ 新建配置</Button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {/* 配置对话框 */}
      <Dialog open={configDialogOpen} onOpenChange={setConfigDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingConfig ? "编辑配置" : "创建配置"}</DialogTitle>
            <DialogDescription>
              {editingConfig
                ? "修改配置的设置信息"
                : "创建一个新的配置，选择模板、订阅和过滤器"}
            </DialogDescription>
          </DialogHeader>

          <ConfigForm
            editingConfig={editingConfig}
            templates={templates}
            subscriptions={subscriptions}
            filters={filters}
            ruleSets={ruleSets}
            onSuccess={() => {
              closeDialog();
              loadData();
            }}
            onCancel={closeDialog}
          />
        </DialogContent>
      </Dialog>

      {/* 配置列表 */}
      <div className="space-y-4">
        {configs.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            暂无配置，请创建第一个配置
          </div>
        ) : (
          configs
            .sort((a, b) => {
              if (a.disabled !== b.disabled) {
                return a.disabled ? 1 : -1;
              }
              return (
                new Date(b.created_at).getTime() -
                new Date(a.created_at).getTime()
              );
            })
            .map((config) => {
              const template = templates.find(
                (t) => t.id === config.template_id,
              );
              const selectedSubs = subscriptions.filter((s) =>
                config.subscription_ids.includes(s.id),
              );
              const selectedFilters = filters.filter((f) =>
                config.filter_ids?.includes(f.id),
              );
              const selectedRuleSets = ruleSets.filter((rule) =>
                config.rule_set_ids?.includes(rule.id),
              );

              return (
                <div
                  key={config.id}
                  className={`relative border rounded-xl p-6 overflow-hidden transition-all ${
                    config.disabled
                      ? "bg-gradient-to-br from-gray-50 to-gray-100 border-gray-300"
                      : "bg-gradient-to-br from-white to-gray-50 border-gray-200"
                  }`}
                >
                  {/* 背景装饰 */}
                  <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-50 to-transparent rounded-full -translate-y-16 translate-x-16 opacity-50"></div>

                  {/* 头部区域 */}
                  <div className="relative">
                    <div className="mb-4">
                      <h4
                        className={`text-lg font-semibold mb-1 ${
                          config.disabled ? "text-gray-500" : "text-gray-900"
                        }`}
                      >
                        {config.name}
                      </h4>
                      <div
                        className={`w-12 h-1 rounded-full ${
                          config.disabled
                            ? "bg-gray-400"
                            : "bg-gradient-to-r from-blue-500 to-purple-500"
                        }`}
                      ></div>
                    </div>

                    {/* 信息区域 */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                      {/* 模板信息 */}
                      <div
                        className={`flex items-center space-x-3 p-3 rounded-lg border ${
                          config.disabled
                            ? "bg-gray-100/60 border-gray-200"
                            : "bg-white/60 border-gray-100"
                        }`}
                      >
                        <div
                          className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${
                            config.disabled ? "bg-gray-200" : "bg-blue-100"
                          }`}
                        >
                          <FileText
                            size={14}
                            className={
                              config.disabled
                                ? "text-gray-500"
                                : "text-blue-600"
                            }
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                            模板
                          </p>
                          <p
                            className={`text-sm font-medium truncate ${
                              config.disabled
                                ? "text-gray-500"
                                : "text-gray-900"
                            }`}
                          >
                            {template?.name || "未知模板"}
                          </p>
                        </div>
                      </div>

                      {/* 订阅信息 */}
                      <div
                        className={`flex items-center space-x-3 p-3 rounded-lg border ${
                          config.disabled
                            ? "bg-gray-100/60 border-gray-200"
                            : "bg-white/60 border-gray-100"
                        }`}
                      >
                        <div
                          className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${
                            config.disabled ? "bg-gray-200" : "bg-green-100"
                          }`}
                        >
                          <Rss
                            size={14}
                            className={
                              config.disabled
                                ? "text-gray-500"
                                : "text-green-600"
                            }
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                            订阅
                          </p>
                          <p
                            className={`text-sm font-medium truncate ${
                              config.disabled
                                ? "text-gray-500"
                                : "text-gray-900"
                            }`}
                          >
                            {selectedSubs.length > 0
                              ? selectedSubs.map((s) => s.name).join(" / ")
                              : "无"}
                          </p>
                        </div>
                      </div>

                      {/* 过滤器信息 */}
                      <div
                        className={`flex items-center space-x-3 p-3 rounded-lg border ${
                          config.disabled
                            ? "bg-gray-100/60 border-gray-200"
                            : "bg-white/60 border-gray-100"
                        }`}
                      >
                        <div
                          className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${
                            config.disabled ? "bg-gray-200" : "bg-purple-100"
                          }`}
                        >
                          <Filter
                            size={14}
                            className={
                              config.disabled
                                ? "text-gray-500"
                                : "text-purple-600"
                            }
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                            过滤器
                          </p>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {selectedFilters.length > 0 ? (
                              selectedFilters.map((filter) => (
                                <span
                                  key={filter.id}
                                  className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded-full ${
                                    config.disabled
                                      ? "bg-gray-200 text-gray-600"
                                      : filter.group_type === "select"
                                        ? "bg-blue-100 text-blue-700"
                                        : "bg-green-100 text-green-700"
                                  }`}
                                >
                                  {filter.name}
                                  <span className="ml-1 text-xs opacity-75">
                                    ({filter.group_type.toUpperCase()})
                                  </span>
                                </span>
                              ))
                            ) : (
                              <span className="text-sm font-medium text-gray-500">
                                无过滤器
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      {/* 规则集信息 */}
                      <div
                        className={`flex items-center space-x-3 p-3 rounded-lg border ${
                          config.disabled
                            ? "bg-gray-100/60 border-gray-200"
                            : "bg-white/60 border-gray-100"
                        }`}
                      >
                        <div
                          className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${
                            config.disabled ? "bg-gray-200" : "bg-yellow-100"
                          }`}
                        >
                          <Layers
                            size={14}
                            className={
                              config.disabled
                                ? "text-gray-500"
                                : "text-yellow-600"
                            }
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                            规则集
                          </p>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {selectedRuleSets.length > 0 ? (
                              selectedRuleSets.map((rule) => (
                                <span
                                  key={rule.id}
                                  className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded-full ${
                                    config.disabled
                                      ? "bg-gray-200 text-gray-600"
                                      : "bg-yellow-100 text-yellow-700"
                                  }`}
                                >
                                  {rule.name}
                                </span>
                              ))
                            ) : (
                              <span
                                className={`text-sm ${
                                  config.disabled
                                    ? "text-gray-500"
                                    : "text-gray-900"
                                }`}
                              >
                                无
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 底部区域 */}
                    <div className="flex items-center justify-between">
                      <div
                        className={`flex items-center text-xs ${
                          config.disabled ? "text-gray-500" : "text-gray-400"
                        }`}
                      >
                        <Calendar size={12} className="mr-1.5" />
                        <span>
                          创建于{" "}
                          {new Date(config.created_at).toLocaleDateString(
                            "zh-CN",
                            {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            },
                          )}
                        </span>
                      </div>

                      {/* 操作按钮 */}
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() =>
                            copyDownloadLink(config.id, config.download_token)
                          }
                          className={`p-2.5 rounded-xl transition-all duration-200 flex items-center justify-center shadow-sm ${
                            config.disabled
                              ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                              : copiedId === config.id
                                ? "bg-green-500 text-white shadow-green-200"
                                : "bg-white text-gray-600 hover:bg-gray-50 hover:shadow-md border border-gray-200"
                          }`}
                          title={
                            config.disabled
                              ? "配置已禁用"
                              : copiedId === config.id
                                ? "已复制链接!"
                                : "复制下载链接"
                          }
                          disabled={config.disabled}
                        >
                          {copiedId === config.id ? (
                            <Check size={16} />
                          ) : (
                            <Copy size={16} />
                          )}
                        </button>

                        <a
                          href={
                            config.disabled
                              ? "#"
                              : api.getDownloadUrl(config.download_token)
                          }
                          target={config.disabled ? undefined : "_blank"}
                          rel={
                            config.disabled ? undefined : "noopener noreferrer"
                          }
                          className={`p-2.5 rounded-xl transition-all duration-200 flex items-center justify-center shadow-sm ${
                            config.disabled
                              ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                              : "bg-blue-500 text-white hover:bg-blue-600 hover:shadow-md"
                          }`}
                          title={config.disabled ? "配置已禁用" : "下载配置"}
                          onClick={
                            config.disabled
                              ? (e) => e.preventDefault()
                              : undefined
                          }
                        >
                          <Download size={16} />
                        </a>

                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleToggleConfig(config)}
                          className={`p-2.5 transition-all duration-200 ${
                            config.disabled
                              ? "bg-green-50 text-green-500 hover:bg-green-100"
                              : "bg-orange-50 text-orange-500 hover:bg-orange-100"
                          }`}
                          title={config.disabled ? "启用配置" : "禁用配置"}
                        >
                          {config.disabled ? (
                            <Play size={16} />
                          ) : (
                            <Ban size={16} />
                          )}
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(config)}
                          className={`p-2.5 transition-all duration-200 ${
                            config.disabled
                              ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                              : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                          }`}
                          title={config.disabled ? "配置已禁用" : "编辑配置"}
                          disabled={config.disabled}
                        >
                          <Edit size={16} />
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteConfig(config)}
                          className="p-2.5 bg-red-50 text-red-500 hover:bg-red-100"
                          title="删除配置"
                        >
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
        )}
      </div>

      {/* 删除确认对话框 */}
      <AlertDialog
        open={!!deleteDialogConfig}
        onOpenChange={() => setDeleteDialogConfig(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除配置</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除配置 "{deleteDialogConfig?.name}" 吗？此操作不可撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={cancelDeleteConfig}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteConfig}>
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

interface ConfigFormProps {
  editingConfig?: GeneratedConfig | null;
  templates: Template[];
  subscriptions: Subscription[];
  filters: FilterType[];
  ruleSets: RuleSet[];
  onSuccess: () => void;
  onCancel: () => void;
}

function ConfigForm({
  editingConfig,
  templates,
  subscriptions,
  filters,
  ruleSets,
  onSuccess,
  onCancel,
}: ConfigFormProps) {
  const form = useForm({
    defaultValues: {
      name: editingConfig?.name || "",
      template_id: editingConfig?.template_id || "",
      subscription_ids: editingConfig?.subscription_ids || [],
      filter_ids: editingConfig?.filter_ids || [],
      rule_set_ids: editingConfig?.rule_set_ids || [],
    },
    onSubmit: async ({ value }) => {
      try {
        if (editingConfig) {
          await api.updateConfig(editingConfig.id, value);
          toast.success("配置更新成功");
        } else {
          await api.createConfig(value);
          toast.success("配置创建成功");
        }
        onSuccess();
      } catch (err) {
        const errorMessage = editingConfig ? "更新配置失败" : "创建配置失败";
        toast.error(errorMessage);
        console.error(err);
      }
    },
  });

  // 当 editingConfig 改变时重置表单
  useEffect(() => {
    if (editingConfig) {
      form.reset({
        name: editingConfig.name,
        template_id: editingConfig.template_id,
        subscription_ids: editingConfig.subscription_ids,
        filter_ids: editingConfig.filter_ids || [],
        rule_set_ids: editingConfig.rule_set_ids || [],
      });
    } else {
      form.reset({
        name: "",
        template_id: "",
        subscription_ids: [],
        filter_ids: [],
        rule_set_ids: [],
      });
    }
  }, [editingConfig, form]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        form.handleSubmit();
      }}
      className="space-y-4"
    >
      <form.Field
        name="name"
        validators={{
          onChange: ({ value }) => {
            if (!value || !value.trim()) {
              return "请输入配置名称";
            }
          },
        }}
      >
        {(field) => (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              配置名称 *
            </label>
            <Input
              type="text"
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="例如: 我的配置"
              className={
                field.state.meta.errors.length > 0
                  ? "border-red-500 focus-visible:ring-red-500"
                  : ""
              }
            />
            {field.state.meta.errors.length > 0 && (
              <p className="text-red-500 text-xs mt-1">
                {field.state.meta.errors[0]}
              </p>
            )}
          </div>
        )}
      </form.Field>

      <form.Field
        name="template_id"
        validators={{
          onChange: ({ value }) => {
            if (!value) {
              return "请选择一个配置模板";
            }
          },
        }}
      >
        {(field) => (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              选择模板 *
            </label>
            <Select
              value={field.state.value || undefined}
              onValueChange={(value) => {
                if (value) {
                  field.handleChange(value);
                }
              }}
            >
              <SelectTrigger
                className={
                  field.state.meta.errors.length > 0
                    ? "border-red-500 focus:ring-red-500"
                    : ""
                }
              >
                <SelectValue placeholder="请选择模板" />
              </SelectTrigger>
              <SelectContent>
                {templates.map((template) => (
                  <SelectItem key={template.id} value={template.id}>
                    {template.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {field.state.meta.errors.length > 0 && (
              <p className="text-red-500 text-xs mt-1">
                {field.state.meta.errors[0]}
              </p>
            )}
          </div>
        )}
      </form.Field>

      <form.Field
        name="subscription_ids"
        validators={{
          onChange: ({ value }) => {
            if (!value || value.length === 0) {
              return "请至少选择一个订阅源";
            }
          },
        }}
      >
        {(field) => (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              选择订阅 * (可多选)
            </label>
            <div
              className={`space-y-2 max-h-40 overflow-y-auto border rounded-lg p-2 ${
                field.state.meta.errors.length > 0
                  ? "border-red-500"
                  : "border-gray-300"
              }`}
            >
              {subscriptions.length === 0 ? (
                <div className="text-sm text-gray-500 p-2">暂无可用订阅</div>
              ) : (
                subscriptions.map((subscription) => (
                  <label
                    key={subscription.id}
                    className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={field.state.value.includes(subscription.id)}
                      onChange={() => {
                        const currentValue = field.state.value;
                        const newValue = currentValue.includes(subscription.id)
                          ? currentValue.filter(
                              (id: string) => id !== subscription.id,
                            )
                          : [...currentValue, subscription.id];
                        field.handleChange(newValue);
                      }}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <span className="text-sm text-gray-900">
                      {subscription.name}
                    </span>
                  </label>
                ))
              )}
            </div>
            {field.state.meta.errors.length > 0 && (
              <p className="text-red-500 text-xs mt-1">
                {field.state.meta.errors[0]}
              </p>
            )}
          </div>
        )}
      </form.Field>

      <form.Field name="filter_ids">
        {(field) => (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Filter className="inline w-4 h-4 mr-1" />
              节点过滤器（可选）
            </label>
            <div className="space-y-2 max-h-32 overflow-y-auto">
              {filters.length === 0 ? (
                <p className="text-sm text-gray-500">暂无可用过滤器</p>
              ) : (
                filters.map((filter) => (
                  <label
                    key={filter.id}
                    className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={field.state.value?.includes(filter.id) || false}
                      onChange={() => {
                        const currentValue = field.state.value || [];
                        const newValue = currentValue.includes(filter.id)
                          ? currentValue.filter(
                              (id: string) => id !== filter.id,
                            )
                          : [...currentValue, filter.id];
                        field.handleChange(newValue);
                      }}
                      className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-900">
                          {filter.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                            filter.group_type === "select"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-green-100 text-green-700"
                          }`}
                        >
                          {filter.group_type.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-xs text-gray-500">
                        匹配: {filter.filter_pattern}
                      </div>
                    </div>
                  </label>
                ))
              )}
            </div>
          </div>
        )}
      </form.Field>

      <form.Field name="rule_set_ids">
        {(field) => (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Layers className="inline w-4 h-4 mr-1" />
              规则集（可选）
            </label>
            <div className="space-y-2 max-h-32 overflow-y-auto border rounded-lg p-2">
              {ruleSets.length === 0 ? (
                <p className="text-sm text-gray-500">暂无可用规则集</p>
              ) : (
                ruleSets.map((rule) => (
                  <label
                    key={rule.id}
                    className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={field.state.value?.includes(rule.id) || false}
                      onChange={() => {
                        const currentValue = field.state.value || [];
                        const newValue = currentValue.includes(rule.id)
                          ? currentValue.filter((id: string) => id !== rule.id)
                          : [...currentValue, rule.id];
                        field.handleChange(newValue);
                      }}
                      className="h-4 w-4 text-yellow-600 focus:ring-yellow-500 border-gray-300 rounded"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-gray-900">{rule.name}</div>
                      <div className="text-xs text-gray-500">
                        outbound: {rule.target_outbound}
                        {rule.apply_to_dns && rule.dns_tag
                          ? ` / dns: ${rule.dns_tag}`
                          : ""}
                      </div>
                    </div>
                  </label>
                ))
              )}
            </div>
          </div>
        )}
      </form.Field>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={form.state.isSubmitting}
        >
          取消
        </Button>
        <form.Subscribe
          selector={(state) => ({
            canSubmit: state.canSubmit,
            isSubmitting: state.isSubmitting,
          })}
        >
          {({ canSubmit, isSubmitting }) => (
            <Button type="submit" disabled={!canSubmit || isSubmitting}>
              {isSubmitting
                ? editingConfig
                  ? "更新中..."
                  : "创建中..."
                : editingConfig
                  ? "更新配置"
                  : "创建配置"}
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  );
}
