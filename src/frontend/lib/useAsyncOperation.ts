import { useState } from "react";

/**
 * 用于处理异步操作的通用 hook
 * 提供 loading 状态和错误处理
 */
export function useAsyncOperation<T = unknown>() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<T | null>(null);

  const execute = async <R = T>(
    operation: () => Promise<R>,
    onSuccess?: (result: R) => void,
    onError?: (error: string) => void,
  ): Promise<R | null> => {
    try {
      setLoading(true);
      setError(null);
      const result = await operation();
      setData(result as unknown as T);
      onSuccess?.(result);
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "操作失败";
      setError(errorMessage);
      onError?.(errorMessage);
      console.error("Async operation failed:", err);
      return null;
    } finally {
      setLoading(false);
    }
  };

  return {
    loading,
    error,
    data,
    setError,
    execute,
  };
}
