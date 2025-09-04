import { type ChangeEvent, useEffect, useState } from "react";

interface SimpleJsonEditorProps {
  value: string;
  onChange: (value: string) => void;
  height?: number;
  readOnly?: boolean;
  className?: string;
}

export function SimpleJsonEditor({
  value,
  onChange,
  height = 400,
  readOnly = false,
  className,
}: SimpleJsonEditorProps) {
  const [isValid, setIsValid] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string>("");

  useEffect(() => {
    validateJson(value);
  }, [value]);

  const validateJson = (jsonString: string) => {
    try {
      if (jsonString.trim()) {
        JSON.parse(jsonString);
      }
      setIsValid(true);
      setErrorMessage("");
    } catch (error) {
      setIsValid(false);
      setErrorMessage(
        error instanceof Error ? error.message : "无效的JSON格式",
      );
    }
  };

  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    onChange(newValue);
    validateJson(newValue);
  };

  const formatJson = () => {
    try {
      if (value.trim()) {
        const parsed = JSON.parse(value);
        const formatted = JSON.stringify(parsed, null, 2);
        onChange(formatted);
      }
    } catch (_error) {
      // 如果解析失败，不做任何操作
    }
  };

  return (
    <div className={`space-y-2 ${className}`}>
      {/* 工具栏 */}
      {!readOnly && (
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div
              className={`flex items-center space-x-1 text-sm ${isValid ? "text-green-600" : "text-red-600"}`}
            >
              <div
                className={`w-2 h-2 rounded-full ${isValid ? "bg-green-500" : "bg-red-500"}`}
              />
              <span>{isValid ? "JSON有效" : "格式错误"}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={formatJson}
            className="text-sm bg-blue-100 text-blue-700 px-3 py-1 rounded hover:bg-blue-200 transition-colors"
          >
            格式化
          </button>
        </div>
      )}

      {/* 错误信息 */}
      {!isValid && errorMessage && (
        <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
          <div className="font-medium">JSON语法错误:</div>
          <div className="mt-1">{errorMessage}</div>
        </div>
      )}

      {/* 编辑器 */}
      <textarea
        value={value}
        onChange={handleChange}
        readOnly={readOnly}
        className={`w-full p-3 border rounded-lg font-mono text-sm ${
          readOnly
            ? "bg-gray-50 cursor-default"
            : "bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        } ${!isValid && !readOnly ? "border-red-300" : "border-gray-300"}`}
        style={{
          height: height,
          lineHeight: "1.5",
          resize: "vertical",
        }}
        placeholder={readOnly ? "" : "请输入JSON配置..."}
      />

      {/* 底部信息 */}
      <div className="flex items-center justify-between text-xs text-gray-500">
        <div>
          行数: {value.split("\n").length} | 字符数: {value.length}
        </div>
        {!readOnly && <div className="text-gray-400">可拖拽调整高度</div>}
      </div>
    </div>
  );
}
