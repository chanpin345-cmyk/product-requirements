'use client';

/**
 * 企业预授信申请弹窗（V9.69 独立动作；V9.75 修订二为用户登录后第一件事）：
 * 表单 = 客户信息及资料清单（香港/内地双公司基本信息 + 股东和主要管理层明细表，随申请归档 KYB 存档）
 * + 负责人三字段 + 香港/内地两套材料清单并列上传 + 期望额度。
 * 全生命周期：未申请（申请表单）· 审批中（进度）· 已授信（额度卡+重申）· 过期（红卡+表单自动展开）· 驳回（理由+表单预填重提）。
 */

import { useEffect, useRef, useState } from 'react';
import { formatUsdcAmount } from '@/lib/decimal-rules';
import { toast } from 'sonner';
import { CreditCard, CheckCircle2, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getLatestCreditApplication, getActiveCredit, submitCreditApplication, useWarehouseCreditSignal,
  CREDIT_STATUS_LABELS, isCreditInReview, CREDIT_REGION_FILE_LISTS, CREDIT_REGION_LABELS, getCreditValidity,
  type WarehouseCreditApplication, type CreditApplicationStatus, type CreditCompanyRegion, type CreditRegionFileEntry,
} from '@/lib/warehouse-credit-application';
import {
  ensureIssuerProfileFromSheet, getWarehouseIssuerProfile, ISSUER_SHAREHOLDER_GROUP_LABELS,
  type IssuerCompanyEntityInfo, type IssuerShareholderRow, type IssuerShareholderGroup,
} from '@/lib/warehouse-issuer-profile';
import { getRemainingCredit } from '@/lib/warehouse-tokenization';

const getIssuerProfile = () => {
  try {
    return getWarehouseIssuerProfile();
  } catch {
    return null;
  }
};

export function CreditApplicationDialog({ open, onOpenChange, initialFocusForm = false }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 打开时直接展开申请表单（未申请态默认展开；重申态由 reapplyOpen 控制） */
  initialFocusForm?: boolean;
}) {
  const creditSignal = useWarehouseCreditSignal();
  const [mounted, setMounted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // V9.75：去掉地区切换——香港/内地两套材料清单并列同时上传，新提交固定 companyRegion='both'
  const [contactPerson, setContactPerson] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactTitle, setContactTitle] = useState('');
  const [regionFiles, setRegionFiles] = useState<CreditRegionFileEntry[]>([]);
  const [expectedAmount, setExpectedAmount] = useState('');
  const [reapplyOpen, setReapplyOpen] = useState(false);
  /** V9.75 修订二：客户信息及资料清单（随授信申请提交并归档） */
  const [hkCompany, setHkCompany] = useState<IssuerCompanyEntityInfo>({ companyName: '', registeredCapital: '', registeredAddress: '', foundedAt: '' });
  const [mainlandCompany, setMainlandCompany] = useState<IssuerCompanyEntityInfo>({ companyName: '', registeredCapital: '', registeredAddress: '', foundedAt: '' });
  const [managementRows, setManagementRows] = useState<IssuerShareholderRow[]>([]);
  const rowIdRef = useRef(0);
  const nextRowId = () => `sh_${rowIdRef.current++}`;
  const addRow = (group: IssuerShareholderGroup) => {
    setManagementRows((rows) => [...rows, { id: nextRowId(), group, name: '', idNumber: '', shareholdingPercent: '', contact: '', address: '', isController: false }]);
  };
  const updateRow = (id: string, patch: Partial<IssuerShareholderRow>) => {
    setManagementRows((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };
  const removeRow = (id: string) => {
    setManagementRows((rows) => rows.filter((r) => r.id !== id));
  };

  useEffect(() => setMounted(true), []);

  // 打开时回填上一轮资料（驳回重提 / 过期重申 / 已授信重申）
  useEffect(() => {
    if (!open || !mounted) return;
    void creditSignal;
    const latest = getLatestCreditApplication();
    if (latest && (latest.status === 'rejected' || latest.status === 'approved')) {
      const p = getIssuerProfile();
      setContactPerson(latest.contactPerson || '');
      setContactPhone(latest.contactPhone || '');
      setContactTitle(latest.contactTitle || '');
      setExpectedAmount(latest.expectedAmount ? String(latest.expectedAmount) : '');
      setRegionFiles((latest.regionFiles ?? []).map((e) => ({ key: e.key, file: e.file ? { ...e.file } : undefined, files: (e.files ?? (e.file ? [e.file] : [])).map((f) => ({ ...f })) })));
      setHkCompany(p?.hkCompany ?? { companyName: '', registeredCapital: '', registeredAddress: '', foundedAt: '' });
      setMainlandCompany(p?.mainlandCompany ?? { companyName: '', registeredCapital: '', registeredAddress: '', foundedAt: '' });
      setManagementRows(p?.managementRows ?? (['hk_director', 'hk_shareholder', 'mainland_director', 'mainland_shareholder'] as IssuerShareholderGroup[]).map((g, i) => ({
        id: `sh_default_${i}`, group: g, name: '', idNumber: '', shareholdingPercent: '', contact: '', address: '', isController: false,
      })));
    } else if (!latest) {
      // 未申请：重置为空表单（客户清单回填 KYB 存档，无则空态 + 默认 4 行）
      const p = getIssuerProfile();
      setContactPerson('');
      setContactPhone('');
      setContactTitle('');
      setExpectedAmount('');
      setRegionFiles([]);
      setHkCompany(p?.hkCompany ?? { companyName: '', registeredCapital: '', registeredAddress: '', foundedAt: '' });
      setMainlandCompany(p?.mainlandCompany ?? { companyName: '', registeredCapital: '', registeredAddress: '', foundedAt: '' });
      setManagementRows(p?.managementRows ?? (['hk_director', 'hk_shareholder', 'mainland_director', 'mainland_shareholder'] as IssuerShareholderGroup[]).map((g, i) => ({
        id: `sh_default_${i}`, group: g, name: '', idNumber: '', shareholdingPercent: '', contact: '', address: '', isController: false,
      })));
    }
    setReapplyOpen(initialFocusForm);
  }, [open, mounted, initialFocusForm, creditSignal]);

  const handleSubmit = async () => {
    const creditLatest = getLatestCreditApplication();
    const needCreditSubmit = !creditLatest
      || (creditLatest.status === 'rejected')
      || (creditLatest.status === 'approved' && reapplyOpen);
    if (!needCreditSubmit) {
      // 审批中/已授信（未点重申）——无表单可提交
      onOpenChange(false);
      return;
    }
    const parsedExpected = Number(expectedAmount);
    // V9.75 修订二：客户信息及资料清单逐项校验（双公司 8 字段 + ≥1 行管理层）
    for (const [label, entity] of [
      ['香港公司', hkCompany],
      ['内地公司', mainlandCompany],
    ] as const) {
      if (!entity.companyName.trim()) { toast.error(`请录入${label}名称`); return; }
      if (!entity.registeredCapital.trim()) { toast.error(`请录入${label}注册资本`); return; }
      if (!entity.registeredAddress.trim()) { toast.error(`请录入${label}注册地址`); return; }
      if (!entity.foundedAt.trim()) { toast.error(`请录入${label}成立时间`); return; }
    }
    const validRows = managementRows.filter((r) => r.name.trim() && r.idNumber.trim());
    if (validRows.length === 0) {
      toast.error('请至少填写一行股东/管理层信息（姓名与身份证号码/统一社会信用代码）');
      return;
    }
    if (!contactPerson.trim()) { toast.error('请录入授信负责人姓名'); return; }
    if (!contactPhone.trim()) { toast.error('请录入负责人手机号'); return; }
    if (!contactTitle.trim()) { toast.error('请录入负责人职务'); return; }
    // V9.75：香港/内地两套清单并列——required 合集校验，按区提示
    for (const region of ['hk', 'mainland'] as const) {
      const list = CREDIT_REGION_FILE_LISTS[region];
      const missing = list.filter((item) => item.kind === 'required' && !regionFiles.find((e) => e.key === item.key && e.file));
      if (missing.length > 0) {
        toast.error(`请上传${CREDIT_REGION_LABELS[region]}必传文件：${missing.map((m) => m.label).join('、')}`);
        return;
      }
    }
    if (expectedAmount.trim() && (!Number.isFinite(parsedExpected) || parsedExpected <= 0)) {
      toast.error('期望授信额度需为大于 0 的数字');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 700));
      const allItems = [...CREDIT_REGION_FILE_LISTS.hk, ...CREDIT_REGION_FILE_LISTS.mainland];
      const submitted = submitCreditApplication({
        companyRegion: 'both',
        contactPerson,
        contactPhone,
        contactTitle,
        regionFiles: allItems.map((item) => {
          const entry = regionFiles.find((e) => e.key === item.key);
          return { key: item.key, file: entry?.file, files: entry?.files ?? (entry?.file ? [entry.file] : []) };
        }),
        expectedAmount: expectedAmount.trim() ? parsedExpected : undefined,
        // V9.75 修订二：客户信息及资料清单随申请归档（数据层生成 KYB 存档，解除各页完善拦截）
        customerSheet: { hkCompany, mainlandCompany, managementRows: validRows },
      });
      if (!submitted) {
        toast.error('授信申请提交失败', { description: '请检查资料后重试；若多次失败请刷新页面后重新提交' });
        return;
      }
      toast.success('授信申请已提交，待金融机构业务专员初审', {
        description: `授信申请第 ${getLatestCreditApplication()?.round ?? 1} 轮 · 客户信息清单与香港/内地双公司材料已随申请归档 · 必传文件已齐备`,
      });
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-blue-600" />
            企业预授信申请
          </DialogTitle>
        </DialogHeader>

        {(() => {
          void creditSignal;
          const creditLatest: WarehouseCreditApplication | null = mounted ? getLatestCreditApplication() : null;
          const activeCredit = mounted ? getActiveCredit() : null;
          const inReview = creditLatest ? isCreditInReview(creditLatest) : false;
          const rem = getRemainingCredit();
          const validity = getCreditValidity();
          const creditExpired = Boolean(creditLatest && creditLatest.status === 'approved' && !validity.withinTerm);
          const showForm = !creditLatest || creditLatest.status === 'rejected' || creditExpired || (creditLatest.status === 'approved' && reapplyOpen);
          return (
            <div className="space-y-3">
              {/* 状态徽章 */}
              {creditLatest && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500">第 {creditLatest.round} 轮申请</span>
                  <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                    creditExpired ? 'bg-red-100 text-red-700'
                    : creditLatest.status === 'approved' ? 'bg-emerald-100 text-emerald-700'
                    : creditLatest.status === 'rejected' ? 'bg-red-100 text-red-700'
                    : 'bg-blue-100 text-blue-700'
                  }`}>{creditExpired ? '授信已过期' : CREDIT_STATUS_LABELS[creditLatest.status as CreditApplicationStatus]}</span>
                </div>
              )}

              {/* 态一：审批中——只读进度卡 */}
              {creditLatest && inReview && (
                <div className="space-y-1.5 text-xs text-gray-600">
                  <div className="rounded-md border border-blue-200 bg-blue-50/60 px-3 py-2 text-blue-700">
                    授信申请正在审批中——请等待授信审批，请耐心等待审批通过后再发起质押借款。
                  </div>
                  {creditLatest.status === 'pending_second' && creditLatest.firstReviewedBy && (
                    <div>初审：{creditLatest.firstReviewedBy} 核定授信额度 {creditLatest.creditLimit?.toLocaleString('zh-CN')} USDC · {creditLatest.firstReviewedAt ? new Date(creditLatest.firstReviewedAt).toLocaleString('zh-CN') : ''}</div>
                  )}
                </div>
              )}

              {/* 态二：已授信（有效期内）——额度卡 + 重申入口 */}
              {activeCredit && !reapplyOpen && !creditExpired && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs space-y-1">
                  <div className="flex justify-between"><span className="text-gray-500">生效授信额度</span><span className="font-semibold text-emerald-800">{formatUsdcAmount(activeCredit.finalLimit ?? 0)} USDC</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">在途占用 / 剩余</span><span className="text-gray-800">{formatUsdcAmount(rem.occupied)} / {formatUsdcAmount(rem.remaining)} USDC</span></div>
                  {validity.expiresAt && <div className="flex justify-between"><span className="text-gray-500">有效期</span><span className="text-gray-800">至 {validity.expiresAt.toLocaleDateString('zh-CN')}（剩余 {validity.remainingDays} 天）</span></div>}
                  <button type="button" className="text-blue-600 hover:underline" onClick={() => setReapplyOpen(true)}>调整授信（重新申请）→</button>
                </div>
              )}

              {/* 态二 B：已授信但已过期——红色过期卡（表单已自动展开） */}
              {creditExpired && (
                <div className="rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-700 space-y-0.5">
                  <div className="font-medium">授信已过期——质押借款申请已被暂停</div>
                  <div>原授信额度 {activeCredit?.finalLimit != null ? formatUsdcAmount(activeCredit.finalLimit) : '—'} USDC · 有效期至 {validity.expiresAt?.toLocaleDateString('zh-CN') ?? '—'}</div>
                  <div className="text-red-600">请在下方重新提交授信申请，金融机构重新审批生效后方可发起质押借款。</div>
                </div>
              )}

              {/* 态三：驳回——理由卡（表单已自动展开并预填） */}
              {creditLatest && creditLatest.status === 'rejected' && (
                <div className="rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-700 space-y-0.5">
                  <div>第 {creditLatest.round} 轮被驳回（{creditLatest.rejectedStage === 'second' ? '复核阶段' : '初审阶段'}）· {creditLatest.rejectedBy}</div>
                  <div>驳回意见：{creditLatest.rejectReason}</div>
                  <div className="text-red-600">请按驳回意见修改资料后重新提交（下方表单已预填上一轮内容）。</div>
                </div>
              )}

              {/* 申请表单（未申请 / 驳回重提 / 过期重申 / 已授信重申） */}
              {showForm && (
                <div className="space-y-2.5">
                  {/* V9.75 修订二：客户信息及资料清单（随授信申请提交并归档 KYB 存档） */}
                  <div className="rounded-lg border border-gray-200 overflow-hidden">
                    <div className="px-2.5 py-1.5 bg-gray-50 text-xs font-medium text-gray-600">客户信息及资料清单（香港公司 + 内地公司）</div>
                    <div className="p-2.5 space-y-2.5">
                      {/* 双主体公司基本信息 */}
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {([
                          ['香港公司', hkCompany, setHkCompany] as const,
                          ['内地公司', mainlandCompany, setMainlandCompany] as const,
                        ]).map(([label, entity, setEntity]) => (
                          <div key={label} className="rounded-lg border border-gray-200 p-2.5 space-y-2">
                            <div className="text-xs font-semibold text-gray-700">{label}</div>
                            <div className="space-y-1">
                              <Label className="text-[11px]">公司名称 <span className="text-red-500">*</span></Label>
                              <Input value={entity.companyName} onChange={(e) => setEntity({ ...entity, companyName: e.target.value })} placeholder="注册证书上的公司全称" className="h-8 text-sm" />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[11px]">注册资本 <span className="text-red-500">*</span></Label>
                              <Input value={entity.registeredCapital} onChange={(e) => setEntity({ ...entity, registeredCapital: e.target.value })} placeholder="如 1,000 万港元 / 5,000 万元人民币" className="h-8 text-sm" />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[11px]">注册地址 <span className="text-red-500">*</span></Label>
                              <Input value={entity.registeredAddress} onChange={(e) => setEntity({ ...entity, registeredAddress: e.target.value })} placeholder="注册地址" className="h-8 text-sm" />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[11px]">成立时间 <span className="text-red-500">*</span></Label>
                              <Input type="date" value={entity.foundedAt} onChange={(e) => setEntity({ ...entity, foundedAt: e.target.value })} className="h-8 text-sm" />
                            </div>
                          </div>
                        ))}
                      </div>
                      {/* 股东和主要管理层明细（可加行） */}
                      <div className="rounded-lg border border-gray-200 overflow-hidden">
                        <div className="px-2.5 py-1.5 bg-gray-50 text-[11px] font-medium text-gray-600 flex items-center justify-between">
                          <span>公司股东和主要管理层</span>
                          <span className="text-[10px] font-normal text-gray-400">董事及股东信息可加行填写完整</span>
                        </div>
                        <div className="p-2.5 space-y-2">
                          {managementRows.map((row) => (
                            <div key={row.id} className="rounded-lg border border-gray-200 p-2 space-y-1.5">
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
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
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
                            className="w-full rounded-lg border border-dashed border-gray-300 bg-gray-50 py-1.5 text-xs text-gray-500 hover:border-blue-400 hover:text-blue-600">
                            + 添加一行
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  {/* 授信负责人 */}
                  <div className="space-y-1.5">
                    <Label className="text-xs">授信负责人 <span className="text-red-500">*</span>
                      <span className="text-[11px] font-normal text-gray-400 ml-1">金融机构审核过程中对接联络人</span>
                    </Label>
                    <div className="grid grid-cols-3 gap-2">
                      <Input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} placeholder="姓名" className="h-9 text-sm" />
                      <Input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="手机号" className="h-9 text-sm" />
                      <Input value={contactTitle} onChange={(e) => setContactTitle(e.target.value)} placeholder="职务" className="h-9 text-sm" />
                    </div>
                  </div>
                  {/* V9.75：授信申请文件——香港/内地两套清单并列同时上传（无需切换地区） */}
                  <div className="space-y-1.5">
                    <Label className="text-xs">授信申请文件 <span className="text-red-500">*</span>
                      <span className="text-[11px] font-normal text-gray-400 ml-1">香港公司与内地公司两套材料均需上传 · 必须项全部上传后可提交 · 可选项按需</span>
                    </Label>
                    {([
                      ['香港公司材料', 'hk', 'border-sky-200 bg-sky-50 text-sky-800'],
                      ['内地公司材料', 'mainland', 'border-emerald-200 bg-emerald-50 text-emerald-800'],
                    ] as const).map(([title, region, headCls]) => {
                      const list = CREDIT_REGION_FILE_LISTS[region];
                      const uploadedCount = list.filter((item) => regionFiles.find((e) => e.key === item.key && e.file)).length;
                      return (
                        <div key={region} className="rounded-lg border border-gray-200 overflow-hidden">
                          <div className={`px-2.5 py-1.5 text-xs font-medium flex items-center justify-between border-b ${headCls}`}>
                            <span>{title}</span>
                            <span className="text-[11px] font-normal">{uploadedCount} / {list.length} 已上传</span>
                          </div>
                          <div className="divide-y divide-gray-100 bg-white">
                            {list.map((item) => {
                              const entry = regionFiles.find((e) => e.key === item.key);
                              // V9.83 多文件：files 为全部文件（旧数据回退 [file]）；single 条目固定一份
                              const files = item.single ? (entry?.file ? [entry.file] : []) : (entry?.files ?? (entry?.file ? [entry.file] : []));
                              const kindBadge = item.kind === 'required'
                                ? <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-50 text-red-600 border border-red-200 shrink-0">必须</span>
                                : <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-50 text-gray-500 border border-gray-200 shrink-0">可选</span>;
                              const applyFile = (f: File) => {
                                if (f.size > 200 * 1024 * 1024) { toast.error('单文件不能超过 200MB'); return; }
                                const mkFile = (dataUrl?: string) => ({ id: `cf_${Date.now()}_${item.key}`, name: f.name, size: f.size, dataUrl, uploadedAt: new Date().toISOString(), uploadedBy: '无锡仓商户' });
                                if (f.size > 2 * 1024 * 1024) {
                                  setRegionFiles((prev) => {
                                    const cur = prev.find((x) => x.key === item.key);
                                    return [...prev.filter((x) => x.key !== item.key), { key: item.key, file: mkFile(), files: item.single ? [mkFile()] : [...(cur?.files ?? (cur?.file ? [cur.file] : [])), mkFile()] }];
                                  });
                                } else {
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    const f2 = mkFile(typeof reader.result === 'string' ? reader.result : undefined);
                                    setRegionFiles((prev) => {
                                      const cur = prev.find((x) => x.key === item.key);
                                      return [...prev.filter((x) => x.key !== item.key), { key: item.key, file: f2, files: item.single ? [f2] : [...(cur?.files ?? (cur?.file ? [cur.file] : [])), f2] }];
                                    });
                                  };
                                  reader.readAsDataURL(f);
                                }
                              };
                              const removeFile = (fid: string) => {
                                setRegionFiles((prev) => {
                                  const cur = prev.find((x) => x.key === item.key);
                                  const rest = (cur?.files ?? (cur?.file ? [cur.file] : [])).filter((x) => x.id !== fid);
                                  return [...prev.filter((x) => x.key !== item.key), { key: item.key, file: rest[0], files: rest }];
                                });
                              };
                              return (
                                <div key={item.key} className="px-2.5 py-1.5 space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <span className="text-xs text-gray-700 shrink-0">{item.label}</span>
                                      {item.note && <span className="text-[10px] text-gray-400 shrink-0">（{item.note}）</span>}
                                      {kindBadge}
                                      {!item.single && files.length > 0 && <span className="text-[10px] text-gray-400 shrink-0">{files.length} 份</span>}
                                    </div>
                                    <label className="text-[11px] px-2 py-0.5 rounded border border-gray-200 text-gray-600 hover:bg-gray-50 cursor-pointer shrink-0">
                                      {files.length > 0 && item.single ? '重传' : files.length > 0 ? '继续添加' : '上传'}
                                      <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) applyFile(f); e.target.value = ''; }} />
                                    </label>
                                  </div>
                                  {files.length > 0 && (
                                    <div className="space-y-1">
                                      {files.map((f, fi) => (
                                        <div key={f.id} className="flex items-center justify-between gap-2 rounded border border-emerald-100 bg-emerald-50/60 px-2 py-1">
                                          <span className="text-[11px] text-emerald-800 flex items-center gap-1 min-w-0">
                                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                                            <span className="truncate">{f.name}</span>
                                          </span>
                                          <span className="flex items-center gap-1.5 shrink-0">
                                            {files.length > 1 && <span className="text-[10px] text-gray-400">第 {fi + 1} 份</span>}
                                            <button type="button" className="text-[11px] text-red-500 hover:underline" onClick={() => removeFile(f.id)}>删除</button>
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {/* 期望额度 */}
                  <div className="space-y-1">
                    <Label className="text-xs">期望授信额度（USDC）<span className="text-[11px] font-normal text-gray-400 ml-1">选填 · 金融机构核定结果以此为准外另行评定</span></Label>
                    <Input type="number" value={expectedAmount} onChange={(e) => setExpectedAmount(e.target.value)} placeholder="如 2000000" className="h-9 text-sm" />
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
          {(() => {
            const creditLatest = mounted ? getLatestCreditApplication() : null;
            const showForm = !creditLatest || creditLatest.status === 'rejected' || (creditLatest.status === 'approved' && reapplyOpen);
            if (!showForm) return null;
            return (
              <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleSubmit} disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CreditCard className="h-4 w-4 mr-1" />}
                提交授信申请
              </Button>
            );
          })()}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
