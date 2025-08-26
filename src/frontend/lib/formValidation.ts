// 常用的表单验证规则
export const validationRules = {
  required:
    (fieldName: string) =>
    ({ value }: { value: string }) => {
      if (!value || !value.trim()) {
        return `请输入${fieldName}`;
      }
    },

  url:
    () =>
    ({ value }: { value: string }) => {
      if (!value || !value.trim()) {
        return "请输入订阅链接";
      }
      try {
        new URL(value);
      } catch {
        return "请输入有效的订阅链接";
      }
    },

  nonEmpty:
    (fieldName: string) =>
    ({ value }: { value: string[] }) => {
      if (!value || value.length === 0) {
        return `请至少选择一个${fieldName}`;
      }
    },
} as const;

// 常用的错误处理
export const handleFormError = (error: unknown, operation: string) => {
  console.error(`${operation} failed:`, error);
  return error instanceof Error ? error.message : `${operation}失败`;
};
