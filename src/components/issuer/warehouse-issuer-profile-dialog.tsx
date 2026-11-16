'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  getWarehouseIssuerProfile, saveWarehouseIssuerProfile,
  ISSUER_SHAREHOLDER_GROUP_LABELS,
  type WarehouseIssuerEnterpriseProfile,
  type IssuerCompanyEntityInfo, type IssuerShareholderRow, type IssuerShareholderGroup,
} from '@/lib/warehouse-issuer-profile';
import {
  Building2, CheckCircle2, Loader2, ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';

/**
 * 仓单凭证数字化 · 发行方企业信息完善弹窗（三个仓单页共用）
 * V9.75 修订一：表单收敛为「客户信息及资料清单」——香港/内地双公司基本信息 + 股东和主要管理层明细表；
 * 原企业名称/证照编码/联系邮箱/企业证照四项不再单独录入（存档自动回填内地公司名，旧值保留兼容展示）。
 * 已完善时打开可查看/更新。
 */
export function WarehouseIssuerProfileDialog({
  open,
  onOpenChange,
  /** true=拦截弹窗（必须完善后才能关闭继续操作）；false=主动查看/更新 */
  mandatory = false,
  /** V9.59：打开时自动展开授信重申表单（「调整授信」入口用——直接聚焦授信申请而非让用户再找） */
  initialCreditFocus = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mandatory?: boolean;
  initialCreditFocus?: boolean;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [savedProfile, setSavedProfile] = useState<WarehouseIssuerEnterpriseProfile | null>(null);
  /** mandatory 模式下：本次会话是否已提交成功（提交成功后才允许关闭弹窗） */
  const [hasSavedThisSession, setHasSavedThisSession] = useState(false);
  /** V9.75 双主体公司信息 + 管理层明细表 */
  const [hkCompany, setHkCompany] = useState<IssuerCompanyEntityInfo>({ companyName: '', registeredCapital: '', registeredAddress: '', foundedAt: '' });
  const [mainlandCompany, setMainlandCompany] = useState<IssuerCompanyEntityInfo>({ companyName: '', registeredCapital: '', registeredAddress: '', foundedAt: '' });
  const [managementRows, setManagementRows] = useState<IssuerShareholderRow[]>([]);
  const rowIdRef = useRef(0);
  const nextRowId = () => `sh_${rowIdRef.current++}`;

  /** 新增管理层行 */
  const addRow = (group: IssuerShareholderGroup) => {
    setManagementRows((rows) => [...rows, { id: nextRowId(), group, name: '', idNumber: '', shareholdingPercent: '', contact: '', address: '', isController: false }]);
  };
  /** 更新行字段 */
  const updateRow = (id: string, patch: Partial<IssuerShareholderRow>) => {
    setManagementRows((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };
  /** 删除行 */
  const removeRow = (id: string) => {
    setManagementRows((rows) => rows.filter((r) => r.id !== id));
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  // 打开时回填已保存的客户信息清单（旧存档缺省 → 空态）
  useEffect(() => {
    if (!open || !mounted) return;
    const p = getWarehouseIssuerProfile();
    setSavedProfile(p);
    setHkCompany(p?.hkCompany ?? { companyName: '', registeredCapital: '', registeredAddress: '', foundedAt: '' });
    setMainlandCompany(p?.mainlandCompany ?? { companyName: '', registeredCapital: '', registeredAddress: '', foundedAt: '' });
    // 默认 4 行（香港/内地 × 董事/股东 各一行）；已保存存档回填真实行
    setManagementRows(p?.managementRows ?? (['hk_director', 'hk_shareholder', 'mainland_director', 'mainland_shareholder'] as IssuerShareholderGroup[]).map((g, i) => ({
      id: `sh_default_${i}`, group: g, name: '', idNumber: '', shareholdingPercent: '', contact: '', address: '', isController: false,
    })));
  }, [open, mounted]);

  const handleSubmit = async () => {
    // V9.75：双主体公司信息逐项必填校验
    for (const [label, entity] of [
      ['香港公司', hkCompany],
      ['内地公司', mainlandCompany],
    ] as const) {
      if (!entity.companyName.trim()) { toast.error(`请录入${label}名称`); return; }
      if (!entity.registeredCapital.trim()) { toast.error(`请录入${label}注册资本`); return; }
      if (!entity.registeredAddress.trim()) { toast.error(`请录入${label}注册地址`); return; }
      if (!entity.foundedAt.trim()) { toast.error(`请录入${label}成立时间`); return; }
    }
    // V9.75：管理层清单至少一行有效（姓名 + 证件号）
    const validRows = managementRows.filter((r) => r.name.trim() && r.idNumber.trim());
    if (validRows.length === 0) {
      toast.error('请至少填写一行股东/管理层信息（姓名与身份证号码/统一社会信用代码）');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 700));
      const record = saveWarehouseIssuerProfile({ hkCompany, mainlandCompany, managementRows: validRows });
      setHasSavedThisSession(true);
      toast.success('客户信息及资料清单已归档', {
        description: `${record.mainlandCompany?.companyName ?? ''} · 香港/内地双公司信息与股东管理层清单已完善`,
      });
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (mandatory && !hasSavedThisSession) return; onOpenChange(next); }}>
      <DialogContent className="sm:max-w-2xl max-h-[88vh] overflow-y-auto" onPointerDownOutside={(e) => { if (mandatory) e.preventDefault(); }} onEscapeKeyDown={(e) => { if (mandatory) e.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-emerald-600" />
            {savedProfile && savedProfile._v === 2 ? '客户信息及资料清单（已完善 · 可更新）' : '完善企业信息（客户信息及资料清单）'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* V9.75 区块①：公司基本信息（香港 / 内地双主体） */}
          <div className="rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-3 py-2 bg-gray-50 text-xs font-medium text-gray-600">公司基本信息（香港公司 + 内地公司）</div>
            <div className="p-3 grid gap-3 sm:grid-cols-2">
              {([
                ['香港公司', hkCompany, setHkCompany] as const,
                ['内地公司', mainlandCompany, setMainlandCompany] as const,
              ]).map(([label, entity, setEntity]) => (
                <div key={label} className="rounded-lg border border-gray-200 p-3 space-y-2">
                  <div className="text-xs font-semibold text-gray-700">{label}</div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">公司名称 <span className="text-red-500">*</span></Label>
                    <Input value={entity.companyName} onChange={(e) => setEntity({ ...entity, companyName: e.target.value })} placeholder="注册证书上的公司全称" className="h-9 text-sm" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">注册资本 <span className="text-red-500">*</span></Label>
                    <Input value={entity.registeredCapital} onChange={(e) => setEntity({ ...entity, registeredCapital: e.target.value })} placeholder="如 1,000 万港元 / 5,000 万元人民币" className="h-9 text-sm" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">注册地址 <span className="text-red-500">*</span></Label>
                    <Input value={entity.registeredAddress} onChange={(e) => setEntity({ ...entity, registeredAddress: e.target.value })} placeholder="注册地址" className="h-9 text-sm" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">成立时间 <span className="text-red-500">*</span></Label>
                    <Input type="date" value={entity.foundedAt} onChange={(e) => setEntity({ ...entity, foundedAt: e.target.value })} className="h-9 text-sm" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* V9.75 区块②：公司股东和主要管理层（可加行） */}
          <div className="rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-3 py-2 bg-gray-50 text-xs font-medium text-gray-600 flex items-center justify-between">
              <span>公司股东和主要管理层</span>
              <span className="text-[11px] font-normal text-gray-400">董事及股东信息可加行填写完整</span>
            </div>
            <div className="p-3 space-y-2">
              {managementRows.map((row) => (
                <div key={row.id} className="rounded-lg border border-gray-200 p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-1 flex-wrap">
                      {(Object.keys(ISSUER_SHAREHOLDER_GROUP_LABELS) as IssuerShareholderGroup[]).map((g) => (
                        <button key={g} type="button"
                          onClick={() => updateRow(row.id, { group: g })}
                          className={`rounded px-2 py-0.5 text-[11px] transition-colors ${row.group === g ? 'bg-blue-600 text-white font-medium' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                        >{ISSUER_SHAREHOLDER_GROUP_LABELS[g]}</button>
                      ))}
                    </div>
                    <button type="button" onClick={() => removeRow(row.id)} className="text-[11px] text-red-500 hover:text-red-600 shrink-0">删除</button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px]">姓名 / 名称 <span className="text-red-500">*</span></Label>
                      <Input value={row.name} onChange={(e) => updateRow(row.id, { name: e.target.value })} placeholder="姓名或机构名称" className="h-8 text-sm" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">身份证号码 / 统一社会信用代码 <span className="text-red-500">*</span></Label>
                      <Input value={row.idNumber} onChange={(e) => updateRow(row.id, { idNumber: e.target.value })} placeholder="身份证号或社会信用代码" className="h-8 text-sm font-mono" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">所持股份比例 %</Label>
                      <Input value={row.shareholdingPercent} onChange={(e) => updateRow(row.id, { shareholdingPercent: e.target.value })} placeholder="如 30" className="h-8 text-sm" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">联系电话 / 邮箱</Label>
                      <Input value={row.contact} onChange={(e) => updateRow(row.id, { contact: e.target.value })} placeholder="联系电话 / 邮箱" className="h-8 text-sm" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px]">住址</Label>
                      <Input value={row.address} onChange={(e) => updateRow(row.id, { address: e.target.value })} placeholder="住址" className="h-8 text-sm" />
                    </div>
                    <label className="flex items-center gap-1.5 text-xs text-gray-600 pt-1">
                      <input type="checkbox" checked={row.isController} onChange={(e) => updateRow(row.id, { isController: e.target.checked })} className="rounded border-gray-300" />
                      是否实控人
                    </label>
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => addRow('hk_shareholder')}
                className="w-full rounded-lg border border-dashed border-gray-300 bg-gray-50 py-2 text-xs text-gray-500 hover:border-blue-400 hover:text-blue-600">
                + 添加一行
              </button>
            </div>
          </div>

          {/* 已完善标识 */}
          {savedProfile && savedProfile._v === 2 && (
            <div className="flex items-center gap-2 rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 text-xs text-gray-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              完善于 {new Date(savedProfile.completedAt).toLocaleString('zh-CN')}
            </div>
          )}
        </div>

        <DialogFooter>
          {!mandatory && (
            <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
          )}
          <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleSubmit} disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
            {savedProfile && savedProfile._v === 2 ? '保存更新' : '确认完善并归档'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
