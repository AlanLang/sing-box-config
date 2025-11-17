import { Edit, ListChecks, Plus, Shield, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { type RuleSet, api } from "../lib/api";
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

interface RuleSetFormValues {
  name: string;
  description: string;
  rule_type: string;
  target_outbound: string;
  apply_to_dns: boolean;
  dns_tag: string;
  rules: string;
}

const RULE_TYPE_OPTIONS = [
  { value: "inline", label: "inline（内联）" },
  { value: "remote", label: "remote（远程）" },
  { value: "files", label: "files（本地文件）" },
];

export function RuleManager() {
  const [ruleSets, setRuleSets] = useState<RuleSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<RuleSet | null>(null);
  const [formValues, setFormValues] = useState<RuleSetFormValues>(() =>
    getDefaultFormValues(null),
  );
  const [formErrors, setFormErrors] = useState<
    Partial<Record<keyof RuleSetFormValues, string>>
  >({});
  const [deleteTarget, setDeleteTarget] = useState<RuleSet | null>(null);

  useEffect(() => {
    loadRuleSets();
  }, []);

  const loadRuleSets = async () => {
    try {
      setLoading(true);
      const response = await api.getRuleSets();
      setRuleSets(response.rule_sets);
      setError(null);
    } catch (err) {
      console.error(err);
      setError("加载规则集失败");
    } finally {
      setLoading(false);
    }
  };

  const openCreateDialog = () => {
    setEditingRule(null);
    setFormValues(getDefaultFormValues(null));
    setFormErrors({});
    setDialogOpen(true);
  };

  const openEditDialog = (ruleSet: RuleSet) => {
    setEditingRule(ruleSet);
    setFormValues(getDefaultFormValues(ruleSet));
    setFormErrors({});
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingRule(null);
  };

  const handleInputChange = <K extends keyof RuleSetFormValues>(
    field: K,
    value: RuleSetFormValues[K],
  ) => {
    setFormValues((prev) => ({
      ...prev,
      [field]: value,
    }));
    setFormErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const validationErrors: Partial<Record<keyof RuleSetFormValues, string>> =
      {};

    if (!formValues.name.trim()) {
      validationErrors.name = "请输入规则集名称";
    }

    if (!formValues.rule_type.trim()) {
      validationErrors.rule_type = "请输入规则类型";
    }

    if (!formValues.target_outbound.trim()) {
      validationErrors.target_outbound = "请输入要应用的 outbounds tag";
    }

    if (formValues.apply_to_dns && !formValues.dns_tag.trim()) {
      validationErrors.dns_tag = "启用 DNS 时需要提供服务的 tag";
    }

    let parsedRules: unknown;
    try {
      parsedRules = formValues.rules.trim() ? JSON.parse(formValues.rules) : [];
    } catch (err) {
      console.error(err);
      validationErrors.rules = "规则数据必须是有效的 JSON";
    }

    if (Object.keys(validationErrors).length > 0) {
      setFormErrors(validationErrors);
      return;
    }

    const payload = {
      name: formValues.name.trim(),
      description: formValues.description.trim(),
      rule_type: formValues.rule_type.trim(),
      target_outbound: formValues.target_outbound.trim(),
      apply_to_dns: formValues.apply_to_dns,
      dns_tag: formValues.apply_to_dns
        ? formValues.dns_tag.trim() || null
        : null,
      rules: parsedRules ?? [],
    };

    try {
      if (editingRule) {
        await api.updateRuleSet(editingRule.id, payload);
        toast.success("规则集更新成功");
      } else {
        await api.createRuleSet(payload);
        toast.success("规则集创建成功");
      }
      await loadRuleSets();
      closeDialog();
    } catch (err) {
      console.error(err);
      toast.error(editingRule ? "更新规则集失败" : "创建规则集失败");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.deleteRuleSet(deleteTarget.id);
      toast.success("规则集删除成功");
      setDeleteTarget(null);
      await loadRuleSets();
    } catch (err) {
      console.error(err);
      toast.error("删除规则集失败");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8 text-gray-500">
        加载中...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">规则集管理</h2>
        <Button onClick={openCreateDialog} className="gap-2">
          <Plus size={18} />
          创建规则集
        </Button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
          {error}
        </div>
      )}

      {ruleSets.length === 0 ? (
        <div className="text-center py-16 bg-white border border-dashed border-gray-300 rounded-lg">
          <Shield className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500 mb-4">暂无规则集，创建第一个吧</p>
          <Button onClick={openCreateDialog} className="gap-2">
            <Plus size={16} />
            新建规则集
          </Button>
        </div>
      ) : (
        <div className="grid gap-4">
          {ruleSets.map((ruleSet) => {
            const ruleCount = Array.isArray(ruleSet.rules)
              ? ruleSet.rules.length
              : 0;
            return (
              <div
                key={ruleSet.id}
                className="border border-gray-200 rounded-xl bg-white p-5 flex flex-col gap-4"
              >
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {ruleSet.name}
                      </h3>
                      <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded-full">
                        {ruleSet.rule_type}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500">
                      {ruleSet.description || "未添加描述"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="gap-1"
                      onClick={() => openEditDialog(ruleSet)}
                    >
                      <Edit size={14} />
                      编辑
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1 text-red-600"
                      onClick={() => setDeleteTarget(ruleSet)}
                    >
                      <Trash2 size={14} />
                      删除
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <ListChecks size={16} className="text-gray-400" />
                    <span>
                      规则数量:{" "}
                      {ruleCount > 0 ? `${ruleCount} 条` : "未知（自定义）"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Shield size={16} className="text-gray-400" />
                    <span>路由出站: {ruleSet.target_outbound}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Shield size={16} className="text-gray-400" />
                    <span>
                      DNS 应用:{" "}
                      {ruleSet.apply_to_dns
                        ? `是（服务器: ${ruleSet.dns_tag ?? "未配置"}）`
                        : "否"}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[650px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingRule ? "编辑规则集" : "创建规则集"}
            </DialogTitle>
            <DialogDescription>
              规则集用于复用 sing-box rule_set 配置，并可选绑定 DNS 规则。
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                名称 *
              </label>
              <Input
                value={formValues.name}
                onChange={(e) => handleInputChange("name", e.target.value)}
                placeholder="例如：全球流媒体"
              />
              {formErrors.name && (
                <p className="text-xs text-red-500 mt-1">{formErrors.name}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                描述
              </label>
              <textarea
                value={formValues.description}
                onChange={(e) =>
                  handleInputChange("description", e.target.value)
                }
                className="w-full border border-gray-300 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                rows={3}
                placeholder="说明此规则集的用途"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  规则类型 *
                </label>
                <Select
                  value={formValues.rule_type}
                  onValueChange={(value) =>
                    handleInputChange("rule_type", value)
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="选择类型" />
                  </SelectTrigger>
                  <SelectContent>
                    {RULE_TYPE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.rule_type && (
                  <p className="text-xs text-red-500 mt-1">
                    {formErrors.rule_type}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  目标 outbound *
                </label>
                <Input
                  value={formValues.target_outbound}
                  onChange={(e) =>
                    handleInputChange("target_outbound", e.target.value)
                  }
                  placeholder="如 Select / direct"
                />
                {formErrors.target_outbound && (
                  <p className="text-xs text-red-500 mt-1">
                    {formErrors.target_outbound}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <label className="text-sm font-medium text-gray-700">
                同步到 DNS
              </label>
              <input
                type="checkbox"
                className="h-4 w-4 text-blue-600 border-gray-300 rounded"
                checked={formValues.apply_to_dns}
                onChange={(e) =>
                  handleInputChange("apply_to_dns", e.target.checked)
                }
              />
              <span className="text-xs text-gray-500">
                勾选后会创建 dns.rules 规则
              </span>
            </div>

            {formValues.apply_to_dns && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  DNS 服务 tag *
                </label>
                <Input
                  value={formValues.dns_tag}
                  onChange={(e) => handleInputChange("dns_tag", e.target.value)}
                  placeholder="例如：doh-openai"
                />
                {formErrors.dns_tag && (
                  <p className="text-xs text-red-500 mt-1">
                    {formErrors.dns_tag}
                  </p>
                )}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  规则数据 (JSON) *
                </label>
                {formErrors.rules && (
                  <span className="text-xs text-red-500">
                    {formErrors.rules}
                  </span>
                )}
              </div>
              <SimpleJsonEditor
                value={formValues.rules}
                onChange={(value) => handleInputChange("rules", value)}
                height={220}
              />
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="secondary" onClick={closeDialog}>
                取消
              </Button>
              <Button type="submit">{editingRule ? "保存修改" : "创建"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确定删除该规则集？</AlertDialogTitle>
            <AlertDialogDescription>
              操作不可撤销，相关配置中的引用需要手动更新。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setDeleteTarget(null);
              }}
            >
              取消
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>删除</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function getDefaultFormValues(ruleSet: RuleSet | null): RuleSetFormValues {
  return {
    name: ruleSet?.name ?? "",
    description: ruleSet?.description ?? "",
    rule_type: ruleSet?.rule_type ?? RULE_TYPE_OPTIONS[0]?.value ?? "inline",
    target_outbound: ruleSet?.target_outbound ?? "",
    apply_to_dns: ruleSet?.apply_to_dns ?? false,
    dns_tag: ruleSet?.dns_tag ?? "",
    rules: ruleSet
      ? JSON.stringify(ruleSet.rules, null, 2)
      : JSON.stringify([], null, 2),
  };
}
