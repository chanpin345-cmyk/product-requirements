'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Percent, History, Loader2, Save, RotateCcw, Settings2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import {
  getPledgePoolConfig, updatePledgePoolConfig, getPledgePoolChangeLogs,
  resetPledgePoolConfig, usePledgePoolConfigSignal, type PledgePoolConfig,
} from '@/lib/pledge-pool-config';
import { useScfPermission } from '@/lib/scf-roles';
import { formatReceiptValue } from '@/lib/warehouse-receipts';

/**
 * 质押池配置（汇银供应链金融后台）
 * 查看/配置/调整质押池所有相关参数；调整记录全量留痕；发行方质押页实时读取最新值。
 */
type EditableField = 'pledgeRate' | 'annualRate' | 'termDays' | 'approvalSlaDays' | 'hkdapCap' | 'graceDays';

const FIELD_META: { key: EditableField; label: string; unit: string; hint: string; min: number; max: number }[] = [
  { key: 'pledgeRate', label: '质押率', unit: '%', hint: '池级默认值；实际质押率由资方线下磋商人工核定（不自动计算）', min: 10, max: 95 },
  { key: 'annualRate', label: '年化利率', unit: '%', hint: '质押期间按日计提，以已释放 HKDAP 本金为基准', min: 0, max: 36 },
  { key: 'termDays', label: '质押期限', unit: '天', hint: '届满未赎回 → 货权/代币归汇银（质押池）', min: 30, max: 365 },
  { key: 'approvalSlaDays', label: '审批时限', unit: 'T+N 天', hint: '质押审批（人工定价）的时限承诺', min: 1, max: 5 },
  { key: 'hkdapCap', label: 'HKDAP 放款上限', unit: '元/仓单', hint: '单张仓单的 HKDAP 放款上限', min: 10000, max: 10000000 },
  { key: 'graceDays', label: '宽限期', unit: '天', hint: '到期后仍未赎回的宽限时长，宽限期满执行处置', min: 0, max: 30 },
];

export default function ScfPledgePoolConfigPage() {
  usePledgePoolConfigSignal();
  // 角色权限：参数调整按字段划分——质押率/利率/期限/审批时限/宽限期归业务管理员，HKDAP 放款上限归财务管理员；对方只读；演示直进全放行
  const { canEditPoolField } = useScfPermission();
  const [mounted, setMounted] = useState(false);
  const [config, setConfig] = useState<PledgePoolConfig | null>(null);
  const [logs, setLogs] = useState(getPledgePoolChangeLogs());
  const [editingField, setEditingField] = useState<EditableField | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editReason, setEditReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMounted(true);
    setConfig(getPledgePoolConfig());
    setLogs(getPledgePoolChangeLogs());
  }, []);

  const openEdit = (field: EditableField) => {
    if (!config) return;
    setEditingField(field);
    setEditValue(String(config[field]));
    setEditReason('');
  };

  const handleSave = async () => {
    if (!editingField || !config) return;
    const meta = FIELD_META.find((f) => f.key === editingField)!;
    const numValue = Number(editValue);
    if (!numValue || numValue < meta.min || numValue > meta.max) {
      toast.error(`请输入 ${meta.label} 的有效范围（${meta.min} ~ ${meta.max}）`);
      return;
    }
    setSaving(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const next = updatePledgePoolConfig({ [editingField]: numValue }, '汇银供应链金融部', editReason.trim() || '池参数例行调整');
      setConfig(next || getPledgePoolConfig());
      setLogs(getPledgePoolChangeLogs());
      toast.success(`${meta.label}已调整：${config[editingField]} → ${numValue}`, {
        description: '发行方门户「汇银质押池」页面参数已实时同步',
      });
      setEditingField(null);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    resetPledgePoolConfig();
    setConfig(getPledgePoolConfig());
    setLogs(getPledgePoolChangeLogs());
    toast.success('已恢复默认参数');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Percent className="h-6 w-6 text-emerald-600" />
            质押池配置
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            质押池参数查看 / 配置 / 调整（变更留痕）
          </p>
        </div>
        {canEditPoolField('pledgeRate') && (
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5 mr-1" /> 恢复默认
          </Button>
        )}
      </div>

      {!mounted || !config ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
      ) : (
        <>
          {/* 参数卡片 */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FIELD_META.map((field) => (
              <Card key={field.key}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div className="text-xs text-gray-500 flex items-center gap-1.5">
                      <Settings2 className="h-3.5 w-3.5" />
                      {field.label}
                    </div>
                    {canEditPoolField(field.key) ? (
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => openEdit(field.key)}>
                        调整
                      </Button>
                    ) : (
                      <span className="text-[10px] text-gray-400 border border-gray-200 rounded px-1.5 py-0.5">{field.key === 'hkdapCap' ? '财务专用' : '业务专用'}</span>
                    )}
                  </div>
                  <div className="text-2xl font-bold text-gray-900 mt-2">
                    {field.key === 'hkdapCap' ? formatReceiptValue(config[field.key]) : config[field.key]}
                    <span className="text-sm font-normal text-gray-400 ml-1">{field.unit}</span>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1.5 leading-relaxed">{field.hint}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* 配置规则说明 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">配置规则</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-gray-600 space-y-1.5">
              <p>· <b>质押率不自动计算</b>：池级默认值仅供快速核定参考，实际质押率由资方线下磋商人工审核定价，锁定于质押协议。</p>
              <p>· <b>仅质押需审批</b>：质押池风控岗审批（线下磋商定值 · 人工定价 · 线上签约）；销毁无需审批。</p>
              <p>· <b>{config.termDays} 天到期处置</b>：届满未赎回 → 到期前推送提醒（宽限期 {config.graceDays} 天）→ 货权/代币归汇银 → 汇银解押释放货权（销毁与否自定）→ 仓库向汇银放货。</p>
              <p className="text-xs text-gray-400">最后更新：{new Date(config.lastUpdatedAt).toLocaleString('zh-CN')} · {config.lastUpdatedBy}</p>
            </CardContent>
          </Card>

          {/* 变更记录 */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <History className="h-4 w-4 text-gray-500" />
                调整记录（{logs.length}）
              </CardTitle>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">暂无调整记录</p>
              ) : (
                <div className="space-y-2">
                  {logs.map((log) => (
                    <div key={log.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border border-gray-100 rounded-lg p-3 text-sm">
                      <Badge variant="outline" className="text-xs">{log.fieldLabel}</Badge>
                      <span className="text-gray-500">
                        <span className="line-through text-gray-400">{log.fromValue}</span>
                        <span className="mx-1.5">→</span>
                        <b className="text-emerald-700">{log.toValue}</b>
                      </span>
                      <span className="text-xs text-gray-400">{log.reason}</span>
                      <span className="text-xs text-gray-400 ml-auto">{log.changedBy} · {new Date(log.changedAt).toLocaleString('zh-CN')}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* 调整 Dialog */}
      <Dialog open={editingField !== null} onOpenChange={(open) => !open && setEditingField(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              调整{FIELD_META.find((f) => f.key === editingField)?.label}
            </DialogTitle>
            <DialogDescription>
              {FIELD_META.find((f) => f.key === editingField)?.hint}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>新值{editingField && `（${FIELD_META.find((f) => f.key === editingField)?.unit}）`}</Label>
              <Input type="number" value={editValue} onChange={(e) => setEditValue(e.target.value)} className="h-11" />
            </div>
            <div className="space-y-1.5">
              <Label>调整原因</Label>
              <Textarea value={editReason} onChange={(e) => setEditReason(e.target.value)} placeholder="如：市场行情变化 / 风控政策调整" className="min-h-16" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingField(null)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
              确认调整
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
