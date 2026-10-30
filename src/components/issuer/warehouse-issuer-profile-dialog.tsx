'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CreditCard } from 'lucide-react';
import { PledgeExtraMaterialsUploadList } from '@/components/warehouse/mint-materials';
import {
  getLatestCreditApplication, getActiveCredit, submitCreditApplication, useWarehouseCreditSignal,
  CREDIT_STATUS_LABELS, isCreditInReview, CREDIT_REGION_FILE_LISTS, CREDIT_REGION_LABELS, getCreditValidity,
  type WarehouseCreditApplication, type CreditApplicationStatus, type CreditCompanyRegion, type CreditRegionFileEntry,
} from '@/lib/warehouse-credit-application';
import { getRemainingCredit } from '@/lib/warehouse-tokenization';
import type { PledgeExtraMaterialFile } from '@/lib/warehouse-tokenization';
import {
  Building2, CheckCircle2, FileText, Loader2, ShieldCheck, Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getWarehouseIssuerProfile, saveWarehouseIssuerProfile,
  requestIssuerEmailCode, validateIssuerEmailCode,
  ISSUER_SHAREHOLDER_GROUP_LABELS,
  type WarehouseIssuerEnterpriseProfile,
  type IssuerCompanyEntityInfo, type IssuerShareholderRow, type IssuerShareholderGroup,
} from '@/lib/warehouse-issuer-profile';

/**
 * 仓单代币化 · 发行方企业信息完善弹窗（三个仓单页共用）
 * 联合登录后首次操作前需完善：企业名称 / 企业证照编码 / 企业证照上传 / 联系邮箱（V9.20，需邮箱验证码验证）。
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
  const [companyName, setCompanyName] = useState('');
  const [companyCode, setCompanyCode] = useState('');
  const [certFileName, setCertFileName] = useState('');
  const [certFileSize, setCertFileSize] = useState<number | undefined>(undefined);
  /** V9.20：联系邮箱 + 验证码 */
  const [contactEmail, setContactEmail] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [issuedEmailCode, setIssuedEmailCode] = useState('');
  const [sendingEmailCode, setSendingEmailCode] = useState(false);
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

  // 打开时回填已保存的企业信息（V9.75 扩展字段旧存档缺省 → 空态）
  useEffect(() => {
    if (!open || !mounted) return;
    const p = getWarehouseIssuerProfile();
    setSavedProfile(p);
    setCompanyName(p?.companyName || '');
    setCompanyCode(p?.companyCode || '');
    setCertFileName(p?.certificate?.fileName || '');
    setCertFileSize(p?.certificate?.size);
    setContactEmail(p?.contactEmail || '');
    setHkCompany(p?.hkCompany ?? { companyName: '', registeredCapital: '', registeredAddress: '', foundedAt: '' });
    setMainlandCompany(p?.mainlandCompany ?? { companyName: '', registeredCapital: '', registeredAddress: '', foundedAt: '' });
    // 默认 4 行（香港/内地 × 董事/股东 各一行）；已保存存档回填真实行
    setManagementRows(p?.managementRows ?? (['hk_director', 'hk_shareholder', 'mainland_director', 'mainland_shareholder'] as IssuerShareholderGroup[]).map((g, i) => ({
      id: `sh_default_${i}`, group: g, name: '', idNumber: '', shareholdingPercent: '', contact: '', address: '', isController: false,
    })));
  }, [open, mounted]);

  /** 旧数据兼容：已保存但缺证照时仍要求补传 */
  const prevIncomplete = Boolean(savedProfile && !(savedProfile.certificate?.fileName?.trim()));

  const handlePickFile = () => {
    // 演示：模拟选择证照文件（真实环境走 input[type=file]）
    setCertFileName('营业执照_正本.pdf');
    setCertFileSize(2_411_520);
  };

  const handleSubmit = async () => {
    if (!companyName.trim()) {
      toast.error('请录入企业名称');
      return;
    }
    if (!companyCode.trim()) {
      toast.error('请录入企业证照编码');
      return;
    }
    if (!certFileName.trim()) {
      toast.error('请上传企业证照');
      return;
    }
    // V9.20：联系邮箱 + 验证码校验
    const normalizedEmail = contactEmail.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      toast.error('请录入有效的联系邮箱');
      return;
    }
    const codeCheck = validateIssuerEmailCode(normalizedEmail, emailCode);
    if (!codeCheck.valid) {
      toast.error(codeCheck.message);
      return;
    }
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
      saveWarehouseIssuerProfile({
        companyName: companyName.trim(),
        companyCode: companyCode.trim().toUpperCase(),
        certificate: { fileName: certFileName.trim(), size: certFileSize, uploadedAt: new Date().toISOString() },
        contactEmail: normalizedEmail,
        hkCompany,
        mainlandCompany,
        managementRows: validRows,
      });
      setHasSavedThisSession(true);
      toast.success('企业信息已完善（含客户信息及资料清单）', {
        description: `${companyName.trim()} · 香港/内地双公司信息与股东管理层清单已归档 · 联系邮箱 ${normalizedEmail} 已验证`,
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
            {savedProfile && !prevIncomplete ? '企业信息（已完善 · 可更新）' : '完善企业信息'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* 企业名称 */}
          <div className="space-y-1.5">
            <Label htmlFor="wh-issuer-name">
              企业名称 <span className="text-red-500">*</span>
            </Label>
            <Input
              id="wh-issuer-name"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="请录入营业执照上的企业全称"
              className="h-10"
            />
          </div>

          {/* 企业证照编码 */}
          <div className="space-y-1.5">
            <Label htmlFor="wh-issuer-code">
              企业证照编码 <span className="text-red-500">*</span>
            </Label>
            <Input
              id="wh-issuer-code"
              value={companyCode}
              onChange={(e) => setCompanyCode(e.target.value)}
              placeholder="请录入企业证照编码"
              className="h-10"
            />
          </div>

          {/* V9.20：联系邮箱 + 验证码 */}
          <div className="space-y-1.5">
            <Label htmlFor="wh-issuer-email">
              联系邮箱 <span className="text-red-500">*</span>
            </Label>
            <Input
              id="wh-issuer-email"
              type="email"
              value={contactEmail}
              onChange={(e) => { setContactEmail(e.target.value); setIssuedEmailCode(''); }}
              placeholder="如 finance@company.com"
              className="h-10"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wh-issuer-email-code">
              邮箱验证码 <span className="text-red-500">*</span>
            </Label>
            <div className="grid grid-cols-[minmax(0,1fr)_120px] gap-2">
              <Input
                id="wh-issuer-email-code"
                value={emailCode}
                onChange={(e) => setEmailCode(e.target.value)}
                placeholder="输入 6 位验证码"
                maxLength={6}
                className="h-10 font-mono"
              />
              <Button
                type="button"
                variant="outline"
                className="h-10"
                disabled={sendingEmailCode}
                onClick={async () => {
                  const normalized = contactEmail.trim().toLowerCase();
                  if (!normalized || !normalized.includes('@')) {
                    toast.error('请先录入有效的联系邮箱');
                    return;
                  }
                  setSendingEmailCode(true);
                  try {
                    await new Promise((r) => setTimeout(r, 400));
                    const result = requestIssuerEmailCode(normalized);
                    if (!result.success) {
                      toast.error(result.message);
                      return;
                    }
                    setIssuedEmailCode(result.code || '');
                    setEmailCode(result.code || '');
                  } finally {
                    setSendingEmailCode(false);
                  }
                }}
              >
                {sendingEmailCode ? <Loader2 className="h-4 w-4 animate-spin" /> : '发送验证码'}
              </Button>
            </div>
            {issuedEmailCode && (
              <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                验证码：<span className="font-mono font-semibold">{issuedEmailCode}</span>（演示环境回显，10 分钟内有效）
              </p>
            )}
          </div>

          {/* 企业证照 */}
          <div className="space-y-1.5">
            <Label>
              企业证照上传 <span className="text-red-500">*</span>
            </Label>
            {certFileName ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm text-gray-800 truncate">{certFileName}</div>
                    <div className="text-[11px] text-gray-400">
                      {certFileSize ? `${(certFileSize / 1024 / 1024).toFixed(1)} MB · ` : ''}已上传
                    </div>
                  </div>
                </div>
                <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={handlePickFile}>
                  <Upload className="h-3.5 w-3.5 mr-1" /> 重新上传
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handlePickFile}
                className="w-full rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center transition-colors hover:border-emerald-400 hover:bg-emerald-50/50"
              >
                <Upload className="mx-auto h-6 w-6 text-gray-400" />
                <div className="mt-2 text-sm text-gray-600">点击上传营业执照 / 企业证照</div>
                <div className="mt-1 text-[11px] text-gray-400">支持 PDF / 图片，单文件不能超过 200MB</div>
              </button>
            )}
          </div>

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

          {/* V9.69：授信申请拆为独立动作——本弹窗只管 KYB 企业信息；授信进度/申请见独立「授信申请」弹窗 */}
          {/* 已完善标识 */}
          {savedProfile && !prevIncomplete && (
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
            {savedProfile && !prevIncomplete ? '保存更新' : '确认完善并归档'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
