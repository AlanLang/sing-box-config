import { Calendar, Globe, RefreshCw, Rss, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  type CreateSubscriptionRequest,
  type Subscription,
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
import { Input } from "./ui/input";

export function SubscriptionManager() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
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
        <Button onClick={() => setShowCreateForm(true)}>
          + 添加订阅
        </Button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {/* 创建订阅表单 */}
      {showCreateForm && (
        <CreateSubscriptionForm
          onSuccess={() => {
            setShowCreateForm(false);
            loadSubscriptions();
          }}
          onCancel={() => setShowCreateForm(false)}
          onError={setError}
        />
      )}

      {/* 订阅列表 */}
      <div className="space-y-4">
        {subscriptions.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            暂无订阅，请添加第一个机场订阅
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
                  <h4 className="text-lg font-semibold text-gray-900 mb-1">
                    {subscription.name}
                  </h4>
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
    </div>
  );
}

interface CreateSubscriptionFormProps {
  onSuccess: () => void;
  onCancel: () => void;
  onError: (error: string) => void;
}

function CreateSubscriptionForm({
  onSuccess,
  onCancel,
  onError,
}: CreateSubscriptionFormProps) {
  const [formData, setFormData] = useState<CreateSubscriptionRequest>({
    name: "",
    url: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.url.trim()) {
      onError("请填写完整信息");
      return;
    }

    try {
      setSubmitting(true);
      await api.createSubscription(formData);
      onSuccess();
    } catch (err) {
      onError("创建订阅失败");
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative bg-gradient-to-br from-white to-gray-50 border border-gray-200 rounded-xl p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">添加新订阅</h3>
      <div className="w-12 h-1 bg-gradient-to-r from-blue-500 to-purple-500 rounded-full mb-4"></div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            订阅名称 *
          </label>
          <Input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="例如: 机场A"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            订阅链接 *
          </label>
          <Input
            type="url"
            value={formData.url}
            onChange={(e) => setFormData({ ...formData, url: e.target.value })}
            placeholder="https://example.com/subscribe?token=..."
            required
          />
        </div>

        <div className="flex space-x-3">
          <Button
            type="submit"
            disabled={submitting}
            className="flex-1"
          >
            {submitting ? "创建中..." : "创建订阅"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="flex-1"
          >
            取消
          </Button>
        </div>
      </form>
    </div>
  );
}
