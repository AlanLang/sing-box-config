import { useForm } from "@tanstack/react-form";
import {
  Calendar,
  Edit,
  Globe,
  Plus,
  RefreshCw,
  Rss,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { type Subscription, api } from "../lib/api";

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

export function SubscriptionManager() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subscriptionDialogOpen, setSubscriptionDialogOpen] = useState(false);
  const [editingSubscription, setEditingSubscription] =
    useState<Subscription | null>(null);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [deleteDialogSubscription, setDeleteDialogSubscription] =
    useState<Subscription | null>(null);

  useEffect(() => {
    loadSubscriptions();
  }, []);

  const loadSubscriptions = async () => {
    try {
      setLoading(true);
      const response = await api.getSubscriptions();
      setSubscriptions(response.subscriptions);
    } catch (err) {
      setError("加载订阅失败");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const refreshSubscription = async (id: string) => {
    try {
      setRefreshingId(id);
      await api.refreshSubscription(id);
      await loadSubscriptions(); // 重新加载列表
    } catch (err) {
      setError("刷新订阅失败");
      console.error(err);
    } finally {
      setRefreshingId(null);
    }
  };

  const openCreateDialog = () => {
    setSubscriptionDialogOpen(true);
  };

  const closeCreateDialog = () => {
    setSubscriptionDialogOpen(false);
  };

  const handleCreateSuccess = async () => {
    await loadSubscriptions();
    closeCreateDialog();
  };

  const openEditDialog = (subscription: Subscription) => {
    setEditingSubscription(subscription);
    setSubscriptionDialogOpen(true);
  };

  const closeEditDialog = () => {
    setEditingSubscription(null);
    setSubscriptionDialogOpen(false);
  };

  const handleEditSuccess = async () => {
    await loadSubscriptions();
    closeEditDialog();
  };

  const handleDeleteSubscription = (subscription: Subscription) => {
    setDeleteDialogSubscription(subscription);
  };

  const confirmDeleteSubscription = async () => {
    if (!deleteDialogSubscription) return;

    try {
      await api.deleteSubscription(deleteDialogSubscription.id);
      await loadSubscriptions();
    } catch (err) {
      setError("删除订阅失败");
      console.error(err);
    } finally {
      setDeleteDialogSubscription(null);
    }
  };

  const cancelDeleteSubscription = () => {
    setDeleteDialogSubscription(null);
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
        <h2 className="text-2xl font-bold text-gray-900">机场订阅</h2>
        <Button onClick={openCreateDialog} className="gap-2">
          <Plus size={20} />
          添加订阅
        </Button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {/* 订阅列表 */}
      <div className="space-y-4">
        {subscriptions.length === 0 ? (
          <div className="text-center py-12">
            <Rss className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 mb-4">暂无订阅</p>
            <Button onClick={openCreateDialog} className="gap-2">
              <Plus size={16} />
              创建第一个订阅
            </Button>
          </div>
        ) : (
          subscriptions.map((subscription) => (
            <div
              key={subscription.id}
              className="relative bg-gradient-to-br from-white to-gray-50 border border-gray-200 rounded-xl p-6 overflow-hidden"
            >
              {/* 背景装饰 */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-50 to-transparent rounded-full -translate-y-16 translate-x-16 opacity-50"></div>

              {/* 头部区域 */}
              <div className="relative">
                <div className="mb-4">
                  {subscription.website ? (
                    <h4
                      className="text-lg font-semibold text-blue-600 mb-1 hover:text-blue-800 cursor-pointer transition-colors"
                      onClick={() =>
                        window.open(subscription.website, "_blank")
                      }
                      title="点击访问官网"
                    >
                      {subscription.name}
                    </h4>
                  ) : (
                    <h4 className="text-lg font-semibold text-gray-900 mb-1">
                      {subscription.name}
                    </h4>
                  )}
                  <div className="w-12 h-1 bg-gradient-to-r from-green-500 to-teal-500 rounded-full"></div>
                </div>

                {/* 信息区域 */}
                <div className="grid grid-cols-1 gap-4 mb-4">
                  {/* 订阅链接信息 */}
                  <div className="flex items-center space-x-3 p-3 bg-white/60 rounded-lg border border-gray-100">
                    <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Globe size={14} className="text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                        订阅链接
                      </p>
                      <p
                        className="text-sm font-medium text-gray-900 truncate"
                        title={subscription.url}
                      >
                        {subscription.url}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 底部区域 */}
                <div className="flex items-center justify-between">
                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center text-xs text-gray-400">
                      <Calendar size={12} className="mr-1.5" />
                      <span>
                        创建于{" "}
                        {new Date(subscription.created_at).toLocaleDateString(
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
                    {subscription.last_updated && (
                      <div className="flex items-center text-xs text-gray-400">
                        <Rss size={12} className="mr-1.5" />
                        <span>
                          更新于{" "}
                          {new Date(
                            subscription.last_updated,
                          ).toLocaleDateString("zh-CN", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 操作按钮 */}
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditDialog(subscription)}
                      className="bg-blue-50 text-blue-500 hover:bg-blue-100"
                      title="编辑订阅"
                    >
                      <Edit size={16} />
                    </Button>

                    <Button
                      variant="secondary"
                      size="icon"
                      onClick={() => refreshSubscription(subscription.id)}
                      disabled={refreshingId === subscription.id}
                      className="bg-green-500 text-white hover:bg-green-600"
                      title={
                        refreshingId === subscription.id
                          ? "刷新中..."
                          : "刷新订阅"
                      }
                    >
                      <RefreshCw
                        size={16}
                        className={
                          refreshingId === subscription.id ? "animate-spin" : ""
                        }
                      />
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteSubscription(subscription)}
                      className="bg-red-50 text-red-500 hover:bg-red-100"
                      title="删除订阅"
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* 删除确认对话框 */}
      <AlertDialog
        open={!!deleteDialogSubscription}
        onOpenChange={() => setDeleteDialogSubscription(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除订阅</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除订阅 "{deleteDialogSubscription?.name}"
              吗？此操作不可撤销，相关缓存数据也将被删除。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={cancelDeleteSubscription}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteSubscription}>
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 创建/编辑订阅对话框 */}
      <Dialog
        open={subscriptionDialogOpen}
        onOpenChange={setSubscriptionDialogOpen}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {editingSubscription ? "编辑订阅" : "添加订阅"}
            </DialogTitle>
            <DialogDescription>
              {editingSubscription
                ? "修改订阅信息，URL 更改后需要重新刷新订阅数据"
                : "添加一个新的机场订阅，系统会立即下载订阅数据"}
            </DialogDescription>
          </DialogHeader>

          <SubscriptionForm
            subscription={editingSubscription}
            onSuccess={
              editingSubscription ? handleEditSuccess : handleCreateSuccess
            }
            onCancel={editingSubscription ? closeEditDialog : closeCreateDialog}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface SubscriptionFormProps {
  subscription?: Subscription | null;
  onSuccess: () => void;
  onCancel: () => void;
}

function SubscriptionForm({
  subscription,
  onSuccess,
  onCancel,
}: SubscriptionFormProps) {
  const isEditing = !!subscription;
  const form = useForm({
    defaultValues: {
      name: subscription?.name || "",
      url: subscription?.url || "",
      website: subscription?.website || "",
    },
    onSubmit: async ({ value }) => {
      try {
        if (isEditing && subscription) {
          // 更新订阅
          await api.updateSubscription(subscription.id, value);
          toast.success("订阅更新成功");
        } else {
          // 1. 创建订阅
          const result = await api.createSubscription(value);
          toast.success("订阅创建成功");

          // 2. 立即刷新订阅数据
          try {
            await api.refreshSubscription(result.id);
            toast.success("订阅数据下载成功");
          } catch (refreshErr) {
            toast.warning("订阅创建成功，但下载数据失败，请手动刷新");
            console.error("Refresh subscription failed:", refreshErr);
          }
        }

        onSuccess();
      } catch (err) {
        toast.error(isEditing ? "更新订阅失败" : "创建订阅失败");
        console.error(err);
      }
    },
  });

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
              return "请输入订阅名称";
            }
          },
        }}
      >
        {(field) => (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              订阅名称 *
            </label>
            <Input
              type="text"
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="例如: 机场A"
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
        name="url"
        validators={{
          onChange: ({ value }) => {
            if (!value || !value.trim()) {
              return "请输入订阅链接";
            }
            try {
              new URL(value);
            } catch {
              return "请输入有效的订阅链接";
            }
          },
        }}
      >
        {(field) => (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              订阅链接 *
            </label>
            <Input
              type="url"
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="https://example.com/subscribe?token=..."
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
        name="website"
        validators={{
          onChange: ({ value }) => {
            if (value?.trim()) {
              try {
                new URL(value);
              } catch {
                return "请输入有效的网站地址";
              }
            }
          },
        }}
      >
        {(field) => (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              机场官网 (可选)
            </label>
            <Input
              type="url"
              name={field.name}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(e) => field.handleChange(e.target.value)}
              placeholder="https://example.com"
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
            <p className="text-xs text-gray-500 mt-1">
              填写后可点击订阅名称跳转到官网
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
                ? isEditing
                  ? "更新中..."
                  : "创建中..."
                : isEditing
                  ? "更新订阅"
                  : "创建订阅"}
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  );
}
