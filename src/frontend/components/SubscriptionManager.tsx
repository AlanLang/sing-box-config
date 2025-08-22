import { useState, useEffect } from 'react';
import { api, Subscription, CreateSubscriptionRequest } from '../lib/api';

export function SubscriptionManager() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  useEffect(() => {
    loadSubscriptions();
  }, []);

  const loadSubscriptions = async () => {
    try {
      setLoading(true);
      const response = await api.getSubscriptions();
      setSubscriptions(response.subscriptions);
    } catch (err) {
      setError('加载订阅失败');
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
      setError('刷新订阅失败');
      console.error(err);
    } finally {
      setRefreshingId(null);
    }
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
        <button
          onClick={() => setShowCreateForm(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
        >
          + 添加订阅
        </button>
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
              className="border rounded-lg p-4 bg-white hover:border-gray-300 transition-colors"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h4 className="font-medium text-gray-900">{subscription.name}</h4>
                  <p className="text-sm text-gray-600 mt-1 break-all">{subscription.url}</p>
                  <div className="flex items-center space-x-4 mt-2 text-xs text-gray-400">
                    <span>创建时间: {new Date(subscription.created_at).toLocaleString()}</span>
                    {subscription.last_updated && (
                      <span>最后更新: {new Date(subscription.last_updated).toLocaleString()}</span>
                    )}
                  </div>
                </div>
                
                <div className="flex space-x-2 ml-4">
                  <button
                    onClick={() => refreshSubscription(subscription.id)}
                    disabled={refreshingId === subscription.id}
                    className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                      refreshingId === subscription.id
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'bg-green-100 text-green-700 hover:bg-green-200'
                    }`}
                  >
                    {refreshingId === subscription.id ? '刷新中...' : '刷新'}
                  </button>
                  <button className="px-3 py-1 text-sm bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors">
                    删除
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

interface CreateSubscriptionFormProps {
  onSuccess: () => void;
  onCancel: () => void;
  onError: (error: string) => void;
}

function CreateSubscriptionForm({ onSuccess, onCancel, onError }: CreateSubscriptionFormProps) {
  const [formData, setFormData] = useState<CreateSubscriptionRequest>({
    name: '',
    url: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim() || !formData.url.trim()) {
      onError('请填写完整信息');
      return;
    }

    try {
      setSubmitting(true);
      await api.createSubscription(formData);
      onSuccess();
    } catch (err) {
      onError('创建订阅失败');
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border rounded-lg p-4 bg-white">
      <h3 className="text-lg font-medium text-gray-900 mb-4">添加新订阅</h3>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            订阅名称 *
          </label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="例如: 机场A"
            required
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            订阅链接 *
          </label>
          <input
            type="url"
            value={formData.url}
            onChange={(e) => setFormData({ ...formData, url: e.target.value })}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="https://example.com/subscribe?token=..."
            required
          />
        </div>
        
        <div className="flex space-x-3">
          <button
            type="submit"
            disabled={submitting}
            className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
              submitting
                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {submitting ? '创建中...' : '创建订阅'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2 px-4 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            取消
          </button>
        </div>
      </form>
    </div>
  );
}