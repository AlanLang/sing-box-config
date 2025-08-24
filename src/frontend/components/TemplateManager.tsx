import { useForm } from "@tanstack/react-form";
import { Copy, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { type Template, type TemplateConfig, api } from "../lib/api";
import { SimpleJsonEditor } from "./SimpleJsonEditor";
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
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "./ui/drawer";
import { Input } from "./ui/input";

export function TemplateManager() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(
    null,
  );
  const [templateConfig, setTemplateConfig] = useState<TemplateConfig | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [createTemplateSheetOpen, setCreateTemplateSheetOpen] = useState(false);
  const [editTemplateSheetOpen, setEditTemplateSheetOpen] = useState(false);

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      const response = await api.getTemplates();
      setTemplates(response.templates);
    } catch (err) {
      setError("加载模板失败");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadTemplateConfig = async (template: Template) => {
    try {
      setSelectedTemplate(template);
      const config = await api.getTemplate(template.id);
      setTemplateConfig(config);
    } catch (err) {
      setError("加载模板配置失败");
      console.error(err);
    }
  };

  const handleCreateTemplate = () => {
    setCreateTemplateSheetOpen(true);
    setError(null);
  };

  const handleEditTemplate = () => {
    if (selectedTemplate && templateConfig) {
      setEditTemplateSheetOpen(true);
      setError(null);
    }
  };

  const handleCopyTemplate = async () => {
    if (!selectedTemplate) return;

    try {
      const result = await api.copyTemplate(selectedTemplate.id);
      await loadTemplates();
      toast.success("模板复制成功");

      // 使用定时器延迟选中新模板，确保模板列表已更新
      setTimeout(async () => {
        const response = await api.getTemplates();
        const newTemplate = response.templates.find((t) => t.id === result.id);
        if (newTemplate) {
          loadTemplateConfig(newTemplate);
        }
      }, 100);
    } catch (err) {
      toast.error("复制模板失败");
      console.error(err);
    }
  };

  const handleDeleteTemplate = async () => {
    if (!selectedTemplate) return;

    try {
      // 先检查模板是否被使用
      const usage = await api.checkTemplateUsage(selectedTemplate.id);

      if (usage.is_used) {
        // 如果被使用，显示 toast 提示
        toast.error(
          `模板正在被以下配置使用，无法删除: ${usage.using_configs.join(", ")}`,
          {
            duration: 5000,
          },
        );
        return;
      }

      // 如果没有被使用，显示删除确认对话框
      setShowDeleteConfirm(true);
    } catch (err) {
      toast.error("检查模板使用情况失败");
      console.error(err);
    }
  };

  const confirmDeleteTemplate = async () => {
    if (!selectedTemplate) return;

    try {
      await api.deleteTemplate(selectedTemplate.id);
      setSelectedTemplate(null);
      setTemplateConfig(null);
      await loadTemplates();
    } catch (err) {
      // 检查是否是特定的错误信息
      const errorMessage = err instanceof Error ? err.message : "删除模板失败";
      setError(errorMessage);
      console.error(err);
    } finally {
      setShowDeleteConfirm(false);
    }
  };

  const cancelDeleteTemplate = () => {
    setShowDeleteConfirm(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg text-gray-600">加载中...</div>
      </div>
    );
  }

  // 列表视图
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">配置模板</h2>
        <Button onClick={handleCreateTemplate} className="gap-2">
          <Plus size={20} />
          新建模板
        </Button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 模板列表 */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">可用模板</h3>

          {templates.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              暂无模板，请创建第一个模板
            </div>
          ) : (
            <div className="space-y-3">
              {templates.map((template) => (
                <div
                  key={template.id}
                  className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                    selectedTemplate?.id === template.id
                      ? "border-blue-500 bg-blue-50"
                      : "border-gray-200 hover:border-gray-300 bg-white"
                  }`}
                  onClick={() => loadTemplateConfig(template)}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-medium text-gray-900">
                        {template.name}
                      </h4>
                      <p className="text-sm text-gray-600 mt-1">
                        {template.description}
                      </p>
                      <p className="text-xs text-gray-400 mt-2">
                        创建时间:{" "}
                        {new Date(template.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 模板详情 */}
        <div className="space-y-4">
          <h3 className="text-lg font-medium text-gray-900">模板详情</h3>

          {selectedTemplate && templateConfig ? (
            <div className="border rounded-lg p-4 bg-white">
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium text-gray-900">
                    {templateConfig.name}
                  </h4>
                  <p className="text-sm text-gray-600 mt-1">
                    {templateConfig.description}
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    配置内容预览
                  </label>
                  <SimpleJsonEditor
                    value={JSON.stringify(templateConfig.config, null, 2)}
                    onChange={() => {}} // 只读模式
                    height={300}
                    readOnly={true}
                  />
                </div>

                <div className="flex space-x-3">
                  <Button onClick={handleEditTemplate} variant="secondary">
                    编辑模板
                  </Button>
                  <Button
                    onClick={handleCopyTemplate}
                    variant="outline"
                    className="gap-2"
                  >
                    <Copy size={16} />
                    复制模板
                  </Button>
                  <Button onClick={handleDeleteTemplate} variant="destructive">
                    删除模板
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center text-gray-500">
              点击左侧模板查看详情
            </div>
          )}
        </div>
      </div>

      {/* 删除确认对话框 */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除模板</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除模板 "{selectedTemplate?.name}" 吗？此操作不可撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={cancelDeleteTemplate}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteTemplate}>
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 创建模板抽屉 */}
      <Drawer
        open={createTemplateSheetOpen}
        onOpenChange={setCreateTemplateSheetOpen}
      >
        <DrawerContent className="flex flex-col h-full">
          <DrawerHeader className="flex-shrink-0">
            <DrawerTitle>新建模板</DrawerTitle>
            <DrawerDescription>
              创建一个新的配置模板，可以用于生成具体的配置文件
            </DrawerDescription>
          </DrawerHeader>

          <div className="flex-1 flex flex-col overflow-hidden">
            <TemplateForm
              onSuccess={(newTemplateId) => {
                loadTemplates();
                setCreateTemplateSheetOpen(false);
                // 尝试选中新创建的模板
                setTimeout(() => {
                  const newTemplate = templates.find(
                    (t) => t.id === newTemplateId,
                  );
                  if (newTemplate) {
                    loadTemplateConfig(newTemplate);
                  }
                }, 100);
              }}
              onCancel={() => setCreateTemplateSheetOpen(false)}
              onError={setError}
            />
          </div>
        </DrawerContent>
      </Drawer>

      {/* 编辑模板抽屉 */}
      <Drawer
        open={editTemplateSheetOpen}
        onOpenChange={setEditTemplateSheetOpen}
      >
        <DrawerContent className="flex flex-col h-full">
          <DrawerHeader className="flex-shrink-0">
            <DrawerTitle>编辑模板</DrawerTitle>
            <DrawerDescription>修改现有模板的配置信息</DrawerDescription>
          </DrawerHeader>

          <div className="flex-1 flex flex-col overflow-hidden">
            {selectedTemplate && templateConfig && (
              <TemplateForm
                template={selectedTemplate}
                templateConfig={templateConfig}
                onSuccess={() => {
                  loadTemplates();
                  setEditTemplateSheetOpen(false);
                  // 重新加载选中模板的配置
                  if (selectedTemplate) {
                    loadTemplateConfig(selectedTemplate);
                  }
                }}
                onCancel={() => setEditTemplateSheetOpen(false)}
                onError={setError}
              />
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}

// 统一模板表单组件（支持新增和编辑）
interface TemplateFormProps {
  template?: Template;
  templateConfig?: TemplateConfig;
  onSuccess: (templateId?: string) => void;
  onCancel: () => void;
  onError: (error: string) => void;
}

function TemplateForm({
  template,
  templateConfig,
  onSuccess,
  onCancel,
  onError,
}: TemplateFormProps) {
  const isEditing = !!(template && templateConfig);
  const [jsonValue, setJsonValue] = useState(
    isEditing ? JSON.stringify(templateConfig.config, null, 2) : "{\n  \n}",
  );

  const form = useForm({
    defaultValues: {
      name: isEditing ? templateConfig.name : "",
      description: isEditing ? templateConfig.description : "",
    },
    onSubmit: async ({ value }) => {
      let config;
      try {
        config = JSON.parse(jsonValue);
      } catch (err) {
        toast.error("JSON格式不正确，请检查语法");
        console.error("JSON parse error:", err);
        return;
      }

      try {
        if (isEditing && template) {
          // 编辑模式
          await api.updateTemplate(template.id, {
            name: value.name,
            description: value.description,
            config,
          });
          toast.success("模板更新成功");
          onSuccess();
        } else {
          // 创建模式
          const result = await api.createTemplate({
            name: value.name,
            description: value.description,
            config,
          });
          toast.success("模板创建成功");
          onSuccess(result.id);
        }
      } catch (err) {
        toast.error(isEditing ? "更新模板失败" : "创建模板失败");
        console.error("API error:", err);
      }
    },
  });

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          form.handleSubmit();
        }}
        className="flex flex-col h-full px-6"
      >
        {/* JSON 输入框在顶部，撑满剩余空间 */}
        <div className="flex-1 flex flex-col mb-6 min-h-0">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            配置内容 (JSON) *
          </label>
          <div className="flex-1 min-h-0 flex flex-col">
            <SimpleJsonEditor
              className="flex-1"
              value={jsonValue}
              onChange={setJsonValue}
            />
          </div>
        </div>

        {/* 名称和描述并排 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-shrink-0 mb-6">
          <form.Field
            name="name"
            validators={{
              onChange: ({ value }) => {
                if (!value || !value.trim()) {
                  return "请输入模板名称";
                }
              },
            }}
          >
            {(field) => (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  模板名称 *
                </label>
                <Input
                  type="text"
                  name={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="例如: 基础模板"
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
            name="description"
            validators={{
              onChange: ({ value }) => {
                if (!value || !value.trim()) {
                  return "请输入模板描述";
                }
              },
            }}
          >
            {(field) => (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  模板描述 *
                </label>
                <Input
                  type="text"
                  name={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  placeholder="简短描述模板用途"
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
        </div>
      </form>

      {/* 按钮在底部 */}
      <DrawerFooter className="flex-shrink-0">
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
            <Button
              type="submit"
              disabled={!canSubmit || isSubmitting}
              onClick={(e) => {
                e.preventDefault();
                form.handleSubmit();
              }}
            >
              {isSubmitting
                ? isEditing
                  ? "更新中..."
                  : "创建中..."
                : isEditing
                  ? "更新模板"
                  : "创建模板"}
            </Button>
          )}
        </form.Subscribe>
      </DrawerFooter>
    </>
  );
}
