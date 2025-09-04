import { useForm } from "@tanstack/react-form";
import { Edit, Filter, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { type Filter as FilterType, api } from "../lib/api";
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

export function FilterManager() {
  const [filters, setFilters] = useState<FilterType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterDialogOpen, setFilterDialogOpen] = useState(false);
  const [editingFilter, setEditingFilter] = useState<FilterType | null>(null);
  const [deleteDialogFilter, setDeleteDialogFilter] =
    useState<FilterType | null>(null);

  useEffect(() => {
    loadFilters();
  }, []);

  const loadFilters = async () => {
    try {
      setLoading(true);
      const response = await api.getFilters();
      setFilters(response.filters);
    } catch (err) {
      setError("加载过滤器失败");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openCreateDialog = () => {
    setEditingFilter(null);
    setFilterDialogOpen(true);
  };

  const openEditDialog = (filter: FilterType) => {
    setEditingFilter(filter);
    setFilterDialogOpen(true);
  };

  const closeDialog = () => {
    setFilterDialogOpen(false);
    setEditingFilter(null);
  };

  const handleSuccess = async () => {
    await loadFilters();
    closeDialog();
  };

  const handleDeleteFilter = async () => {
    if (!deleteDialogFilter) return;

    try {
      await api.deleteFilter(deleteDialogFilter.id);
      await loadFilters();
      setDeleteDialogFilter(null);
      toast.success("过滤器删除成功");
    } catch (err) {
      toast.error("删除过滤器失败");
      console.error(err);
    }
  };

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">过滤器管理</h2>
        <Button onClick={openCreateDialog} className="gap-2">
          <Plus size={20} />
          添加过滤器
        </Button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
          {error}
        </div>
      )}

      <div className="space-y-4">
        {filters.length === 0 ? (
          <div className="text-center py-12">
            <Filter className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 mb-4">暂无过滤器</p>
            <Button onClick={openCreateDialog} className="gap-2">
              <Plus size={16} />
              创建第一个过滤器
            </Button>
          </div>
        ) : (
          filters.map((filter) => (
            <div
              key={filter.id}
              className="bg-gradient-to-br from-white to-gray-50 border border-gray-200 rounded-xl p-6"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                    <Filter size={14} className="text-purple-600" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {filter.name}
                      </h3>
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-full ${
                          filter.group_type === "select"
                            ? "bg-blue-100 text-blue-700"
                            : "bg-green-100 text-green-700"
                        }`}
                      >
                        {filter.group_type.toUpperCase()}
                      </span>
                    </div>
                    <div className="space-y-2">
                      <div className="text-sm text-gray-600">
                        <span className="font-medium">过滤字段：</span>
                        <code className="ml-1 px-2 py-1 bg-gray-100 rounded text-xs">
                          {filter.filter_pattern}
                        </code>
                      </div>
                      <div className="text-sm text-gray-500">
                        创建于 {formatDateTime(filter.created_at)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openEditDialog(filter)}
                    className="p-2.5 bg-gray-50 text-gray-600 hover:bg-gray-100"
                    title="编辑过滤器"
                  >
                    <Edit size={16} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeleteDialogFilter(filter)}
                    className="p-2.5 bg-red-50 text-red-500 hover:bg-red-100"
                    title="删除过滤器"
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* 过滤器 Dialog */}
      <Dialog open={filterDialogOpen} onOpenChange={setFilterDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {editingFilter ? "编辑过滤器" : "创建过滤器"}
            </DialogTitle>
            <DialogDescription>
              {editingFilter
                ? "修改过滤器的配置信息"
                : "创建一个新的节点过滤器，用于按条件筛选代理节点"}
            </DialogDescription>
          </DialogHeader>

          <FilterForm
            editingFilter={editingFilter}
            onSuccess={handleSuccess}
            onCancel={closeDialog}
          />
        </DialogContent>
      </Dialog>

      {/* 删除确认对话框 */}
      <AlertDialog
        open={!!deleteDialogFilter}
        onOpenChange={() => setDeleteDialogFilter(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除过滤器</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除过滤器 "{deleteDialogFilter?.name}" 吗？此操作无法撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteDialogFilter(null)}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteFilter}
              className="bg-red-600 hover:bg-red-700"
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// FilterForm组件props接口
interface FilterFormProps {
  editingFilter?: FilterType | null;
  onSuccess: () => void;
  onCancel: () => void;
}

function FilterForm({ editingFilter, onSuccess, onCancel }: FilterFormProps) {
  const form = useForm({
    defaultValues: {
      name: editingFilter?.name || "",
      filter_pattern: editingFilter?.filter_pattern || "",
      group_type:
        editingFilter?.group_type || ("select" as "select" | "urltest"),
    },
    onSubmit: async ({ value }) => {
      try {
        if (editingFilter) {
          await api.updateFilter(editingFilter.id, value);
          toast.success("过滤器更新成功");
        } else {
          await api.createFilter(value);
          toast.success("过滤器创建成功");
        }
        onSuccess();
      } catch (err) {
        const errorMessage = editingFilter
          ? "更新过滤器失败"
          : "创建过滤器失败";
        toast.error(errorMessage);
        console.error(err);
      }
    },
  });

  // 当 editingFilter 改变时重置表单
  useEffect(() => {
    if (editingFilter) {
      form.reset({
        name: editingFilter.name,
        filter_pattern: editingFilter.filter_pattern,
        group_type: editingFilter.group_type,
      });
    } else {
      form.reset({
        name: "",
        filter_pattern: "",
        group_type: "select",
      });
    }
  }, [editingFilter, form]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation();
        form.handleSubmit();
      }}
      className="space-y-4"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <form.Field
          name="name"
          validators={{
            onChange: ({ value }) => {
              if (!value || !value.trim()) {
                return "请输入过滤器名称";
              }
            },
          }}
        >
          {(field) => (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                过滤器名称 *
              </label>
              <Input
                type="text"
                name={field.name}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(e) => field.handleChange(e.target.value)}
                placeholder="例如：日本节点"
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
          name="group_type"
          validators={{
            onChange: ({ value }) => {
              if (!value) {
                return "请选择组类型";
              }
            },
          }}
        >
          {(field) => (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                组类型 *
              </label>
              <Select
                value={field.state.value}
                onValueChange={(value) =>
                  field.handleChange(value as "select" | "urltest")
                }
              >
                <SelectTrigger
                  className={
                    field.state.meta.errors.length > 0
                      ? "border-red-500 focus:ring-red-500"
                      : ""
                  }
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="select">Select</SelectItem>
                  <SelectItem value="urltest">URL Test</SelectItem>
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
      </div>

      <form.Field
        name="filter_pattern"
        validators={{
          onChange: ({ value }) => {
            if (!value || !value.trim()) {
              return "请输入过滤字段";
            }
          },
        }}
      >
        {(field) => (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              过滤字段 *
            </label>
            <Input
              type="text"
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="例如：日本|JP|jp (使用|分割多个关键字)"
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
            <p className="text-sm text-gray-500 mt-1">
              使用"|"分割多个关键字，系统会匹配包含任意一个关键字的节点名称
            </p>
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
                ? editingFilter
                  ? "更新中..."
                  : "创建中..."
                : editingFilter
                  ? "更新过滤器"
                  : "创建过滤器"}
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  );
}
