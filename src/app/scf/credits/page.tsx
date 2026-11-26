'use client';

/**
 * 金融机构后台 · 授信管理（V9.58）——企业预授信申请双审批：
 * 运营专员初审（核定授信额度）→ 业务主管复核（确认/调整额度，finalLimit 生效）→ 已授信；
 * 驳回后企业可修改资料重新提交（round 递增）。强制换人校验在数据层 canSecondApprove，
 * 页面复核按钮对同岗位隐藏（演示直进豁免）。
 */

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Ban, CheckCircle2, ChevronRight, CreditCard, Loader2, Search, ShieldCheck,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { FilePreviewDialog, type PreviewableFile } from '@/components/warehouse/file-preview';
import { downloadMaterialFile } from '@/components/warehouse/mint-materials';
import {
  getCreditApplications, firstApproveCredit, secondApproveCredit, rejectCredit,
  isCreditAwaitingFirstReview, isCreditAwaitingSecondReview, CREDIT_STATUS_LABELS,
  CREDIT_REGION_FILE_LISTS, CREDIT_REGION_LABELS, creditRegionsOf,
  useWarehouseCreditSignal,
  type WarehouseCreditApplication, type CreditCompanyRegion,
} from '@/lib/warehouse-credit-application';
import { getWarehouseIssuerProfile } from '@/lib/warehouse-issuer-profile';
import { IssuerKybInfoPanel } from '@/components/warehouse/issuer-kyb-info-panel';
import { useScfPermission, getScfOperator } from '@/lib/scf-roles';
import { formatReceiptValue } from '@/lib/warehouse-receipts';
import { formatUsdcAmount } from '@/lib/decimal-rules';

/** 授信状态徽章（V9.58 四态） */
function creditBadge(a: WarehouseCreditApplication): { text: string; cls: string } | null {
  if (isCreditAwaitingFirstReview(a)) return { text: '待业务专员初审', cls: 'bg-amber-100 text-amber-800 hover:bg-amber-100' };
  if (isCreditAwaitingSecondReview(a)) return { text: '初审通过 · 待业务主管复核', cls: 'bg-blue-100 text-blue-800 hover:bg-blue-100' };
  if (a.status === 'approved') return { text: `已授信 ${formatReceiptValue(a.finalLimit ?? 0)}${a.finalAnnualRate ? ` · ${a.finalAnnualRate}%` : ''}${a.finalTermDays ? ` · ${a.finalTermDays} 天` : ''}`, cls: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100' };
  if (a.status === 'rejected') return { text: `已驳回（第 ${a.round} 轮）`, cls: 'bg-red-100 text-red-700 hover:bg-red-100' };
  return null;
}

function fmtTime(iso?: string) {
  return iso ? new Date(iso).toLocaleString('zh-CN') : '—';
}

/** 公司所属地区标签（V9.67 修订三：旧记录无地区按「未标注」显示；V9.75 both = 双公司并列） */
function regionLabel(a: WarehouseCreditApplication): string {
  return a.companyRegion ? CREDIT_REGION_LABELS[a.companyRegion] : '未标注地区';
}

/**
 * 按地区文件清单渲染申请文件行（V9.67 修订三）：
 * 清单项逐行展示（必须/可选徽章 + note；V9.83 多文件逐份预览/下载），已传逐份显示文件名，未传显示「未上传」占位；
 * V9.75：companyRegion='both' → 香港/内地两套清单并列各自小标题渲染；旧记录（无 regionFiles）回退展示历史 financeMaterial/extraMaterials。
 */
function CreditRegionFilesList({ a, openPreview, downloadMaterialFile }: {
  a: WarehouseCreditApplication;
  openPreview: (label: string, file: { name: string; size?: number; dataUrl?: string; uploadedAt: string; uploadedBy?: string }) => void;
  downloadMaterialFile: (file: { name: string; size?: number; dataUrl?: string; uploadedAt: string; uploadedBy?: string }) => void;
}) {
  if (a.regionFiles && a.companyRegion) {
    const regions = creditRegionsOf(a.companyRegion);
    return (
      <div className="space-y-2">
        {regions.map((region) => {
          const list = CREDIT_REGION_FILE_LISTS[region];
          return (
            <div key={region}>
              {regions.length > 1 && (
                <div className={`text-[11px] font-medium px-2.5 py-1 rounded-t-md border border-b-0 ${region === 'hk' ? 'bg-sky-50 text-sky-800 border-sky-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>{CREDIT_REGION_LABELS[region]}材料</div>
              )}
              <div className={`rounded-md border border-gray-200 bg-white divide-y divide-gray-100 ${regions.length > 1 ? 'rounded-t-none' : ''}`}>
                {list.map((item) => {
                  // V9.83 多文件：files 为全部文件（旧数据回退 [file]），逐份预览/下载
                  const entry = a.regionFiles?.find((e) => e.key === item.key);
                  const files = item.single ? (entry?.file ? [entry.file] : []) : (entry?.files ?? (entry?.file ? [entry.file] : []));
                  const kindBadge = item.kind === 'required'
                    ? <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-50 text-red-600 border border-red-200 shrink-0">必须</span>
                    : <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-50 text-gray-500 border border-gray-200 shrink-0">可选</span>;
                  return (
                    <div key={item.key} className="px-2.5 py-1.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs text-gray-700 shrink-0">{item.label}</span>
                          {item.note && <span className="text-[10px] text-gray-400 shrink-0">（{item.note}）</span>}
                          {kindBadge}
                          {!item.single && files.length > 0 && <span className="text-[10px] text-gray-400 shrink-0">{files.length} 份</span>}
                        </div>
                        {files.length === 0 && <span className="text-[11px] text-gray-300 shrink-0">未上传</span>}
                      </div>
                      {files.length > 0 && (
                        <div className="space-y-1">
                          {files.map((file, fi) => (
                            <div key={file.id} className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1 min-w-0">
                                {files.length > 1 && <span className="text-[10px] text-gray-400 shrink-0">第 {fi + 1} 份</span>}
                                <span className="text-gray-400 truncate max-w-[180px]">{file.name}{file.size ? ` · ${(file.size / 1024 / 1024).toFixed(1)} MB` : ''}</span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button type="button" className="text-sky-600 hover:underline" onClick={() => openPreview(item.label, file)}>预览</button>
                                <span className="text-gray-200">|</span>
                                <button type="button" className="text-sky-600 hover:underline" onClick={() => downloadMaterialFile(file)}>下载</button>
                              </div>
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
    );
  }
  // 旧记录回退：历史 financeMaterial + extraMaterials
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 rounded-md border border-sky-200 bg-white px-2.5 py-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-medium text-gray-700 shrink-0">财务资料</span>
          <span className="text-gray-400 truncate">{a.financeMaterial.name} · {a.financeMaterial.size ? `${(a.financeMaterial.size / 1024 / 1024).toFixed(1)} MB` : '—'} · {fmtTime(a.financeMaterial.uploadedAt)}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" className="text-sky-600 hover:underline" onClick={() => openPreview('企业财务资料', a.financeMaterial)}>预览</button>
          <span className="text-gray-200">|</span>
          <button type="button" className="text-sky-600 hover:underline" onClick={() => downloadMaterialFile(a.financeMaterial)}>下载</button>
        </div>
      </div>
      {(a.extraMaterials ?? []).map((f) => (
        <div key={f.id} className="flex items-center justify-between gap-2 rounded-md border border-gray-200 bg-white px-2.5 py-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-medium text-gray-700 shrink-0">补充资料</span>
            <span className="text-gray-400 truncate">{f.name} · {f.size ? `${(f.size / 1024 / 1024).toFixed(1)} MB` : '—'}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button type="button" className="text-sky-600 hover:underline" onClick={() => openPreview('补充资料', f)}>预览</button>
            <span className="text-gray-200">|</span>
            <button type="button" className="text-sky-600 hover:underline" onClick={() => downloadMaterialFile(f)}>下载</button>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ScfCreditsPage() {
  const creditSignal = useWarehouseCreditSignal();
  const { can, role } = useScfPermission();
  const [mounted, setMounted] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending_first' | 'pending_second' | 'approved' | 'rejected'>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // 初审弹窗
  const [firstDialogId, setFirstDialogId] = useState<string | null>(null);
  const [firstLimit, setFirstLimit] = useState('');
  /** V9.67 修订三：授信审批结果三要素——额度/利率（% 年化）/期限（天） */
  const [firstRate, setFirstRate] = useState('');
  const [firstTerm, setFirstTerm] = useState('');
  const [firstNote, setFirstNote] = useState('');
  // 复核弹窗
  const [secondDialogId, setSecondDialogId] = useState<string | null>(null);
  const [secondLimit, setSecondLimit] = useState('');
  const [secondRate, setSecondRate] = useState('');
  const [secondTerm, setSecondTerm] = useState('');
  const [secondNote, setSecondNote] = useState('');
  // 驳回弹窗
  const [rejectDialogId, setRejectDialogId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  // 资料预览
  const [preview, setPreview] = useState<{ label: string; file: { name: string; size?: number; dataUrl?: string; uploadedAt: string; uploadedBy?: string } } | null>(null);
  // V9.59 授信历史折叠（申请 id → 展开）
  const [historyOpen, setHistoryOpen] = useState<Record<string, boolean>>({});

  useEffect(() => { setMounted(true); }, []);

  const allApps = useMemo(() => {
    void creditSignal;
    return mounted ? getCreditApplications().slice().reverse() : [];
  }, [mounted, creditSignal]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allApps.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return a.companyName.toLowerCase().includes(q) || a.companyCode.toLowerCase().includes(q);
    });
  }, [allApps, search, statusFilter]);

  const pendingFirst = allApps.filter(isCreditAwaitingFirstReview).length;
  const pendingSecond = allApps.filter(isCreditAwaitingSecondReview).length;

  const current = (id: string | null): WarehouseCreditApplication | null =>
    id ? allApps.find((a) => a.id === id) ?? null : null;
  const firstTarget = current(firstDialogId);
  const secondTarget = current(secondDialogId);
  const rejectTarget = current(rejectDialogId);

  const handleFirstApprove = async () => {
    if (!firstTarget) return;
    const limit = Number(firstLimit);
    if (!Number.isFinite(limit) || limit <= 0) {
      toast.error('请核定授信额度（USDC，需大于 0）');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const result = firstApproveCredit(firstTarget.id, { creditLimit: limit, annualRate: Number(firstRate) || undefined, termDays: Number(firstTerm) || undefined, note: firstNote }, getScfOperator());
      if (!result) {
        toast.error('初审提交失败', { description: '该申请状态已变更，请刷新后重试' });
        return;
      }
      toast.success('授信初审通过 · 待业务主管复核', {
        description: `${firstTarget.companyName} · 核定授信额度 ${formatReceiptValue(limit)} · 复核生效后作为质押审批额度上限`,
      });
      setFirstDialogId(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSecondApprove = async () => {
    if (!secondTarget) return;
    const limit = Number(secondLimit);
    if (!Number.isFinite(limit) || limit <= 0) {
      toast.error('请确认授信额度（USDC，需大于 0）');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const result = secondApproveCredit(secondTarget.id, { finalLimit: limit, finalAnnualRate: Number(secondRate) || undefined, finalTermDays: Number(secondTerm) || undefined, note: secondNote }, getScfOperator());
      if (!result) {
        toast.error('复核失败', { description: '复核人须与初审人不同岗位（演示直进可代岗），或该申请状态已变更' });
        return;
      }
      toast.success('授信审批生效', {
        description: `${secondTarget.companyName} · 生效授信额度 ${formatReceiptValue(limit)}（初审核定 ${formatReceiptValue(secondTarget.creditLimit ?? 0)}${limit !== (secondTarget.creditLimit ?? 0) ? ' · 主管已调整' : ''}）· 初审 ${secondTarget.firstReviewedBy} / 复核 ${getScfOperator().label}`,
      });
      setSecondDialogId(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      toast.error('请填写驳回理由');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const result = rejectCredit(rejectTarget.id, rejectReason.trim(), getScfOperator());
      if (!result) {
        toast.error('驳回失败', { description: '该申请状态已变更，请刷新后重试' });
        return;
      }
      toast.warning('授信申请已驳回', {
        description: `${rejectTarget.companyName} · 驳回意见：${rejectReason.trim()} · 企业可修改资料后重新提交`,
      });
      setRejectDialogId(null);
    } finally {
      setSubmitting(false);
    }
  };

  const openPreview = (label: string, file: { name: string; size?: number; dataUrl?: string; uploadedAt: string; uploadedBy?: string }) =>
    setPreview({ label, file });

  const statusChips: { key: typeof statusFilter; label: string }[] = [
    { key: 'all', label: `全部 ${allApps.length}` },
    { key: 'pending_first', label: `待初审 ${pendingFirst}` },
    { key: 'pending_second', label: `待复核 ${pendingSecond}` },
    { key: 'approved', label: `已授信 ${allApps.filter((a) => a.status === 'approved').length}` },
    { key: 'rejected', label: `已驳回 ${allApps.filter((a) => a.status === 'rejected').length}` },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <CreditCard className="h-6 w-6 text-emerald-600" />
          授信管理
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          企业预授信申请双人审批：运营专员初审核定额度 → 业务主管复核（可调整）→ 生效后作为质押审批额度上限。
        </p>
      </div>

      {/* 待办提示 */}
      {(pendingFirst > 0 || pendingSecond > 0) && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-blue-800">
            <ShieldCheck className="h-4 w-4" />
            <span><b>{pendingFirst + pendingSecond}</b> 家企业授信待审批（初审 {pendingFirst} · 复核 {pendingSecond}）</span>
          </div>
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">授信申请（{filtered.length}）</CardTitle>
            <div className="relative w-full sm:max-w-xs">
              <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索：企业名称 / 证照编码" className="h-9 pl-8 text-sm" />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {statusChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setStatusFilter(chip.key)}
                className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs transition-colors ${
                  statusFilter === chip.key ? 'bg-emerald-600 text-white font-medium' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-12">暂无授信申请——企业经发行方门户 KYB 弹窗提交后将在此显示</p>
          ) : (
            filtered.map((a) => {
              const badge = creditBadge(a);
              const isOpen = expanded === a.id;
              return (
                <div key={a.id} className="border border-gray-200 rounded-xl overflow-hidden">
                  <div
                    role="button"
                    tabIndex={0}
                    className="w-full flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 bg-gray-50/70 hover:bg-gray-50 transition-colors text-left cursor-pointer"
                    onClick={() => setExpanded(isOpen ? null : a.id)}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-gray-900 text-sm">{a.companyName}</span>
                        {badge && <Badge className={badge.cls}>{badge.text}</Badge>}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        <span className="text-gray-600 font-medium">{a.warehouse}</span> · 商家 {a.merchantId} · {regionLabel(a)}{a.contactPerson ? ` · 负责人 ${a.contactPerson}（${a.contactTitle || '—'}）` : ''} · 证照编码 {a.companyCode} · 期望额度 {a.expectedAmount ? formatReceiptValue(a.expectedAmount) : '—'} · 第 {a.round} 轮 · 提交于 {fmtTime(a.submittedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {isCreditAwaitingFirstReview(a) && can('credit.first_approve') && (
                        <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={() => { setFirstLimit(String(a.expectedAmount ?? '')); setFirstRate('8.5'); setFirstTerm('180'); setFirstNote('征信报告与两套公司材料齐全，按申报流水核定额度，同意提交复核'); setFirstDialogId(a.id); }}>
                          初审
                        </Button>
                      )}
                      {isCreditAwaitingSecondReview(a) && can('credit.second_approve') && (role === 'both' || a.firstReviewedPosition !== role) && (
                        <Button size="sm" className="bg-blue-600 hover:bg-blue-700" onClick={() => { setSecondLimit(String(a.creditLimit ?? '')); setSecondRate(String(a.creditAnnualRate ?? '')); setSecondTerm(String(a.creditTermDays ?? '')); setSecondNote('确认初审核定值，授信生效'); setSecondDialogId(a.id); }}>
                          复核生效
                        </Button>
                      )}
                      <ChevronRight className={`h-4 w-4 text-gray-400 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-gray-100 px-4 py-3 space-y-3 text-xs">
                      {/* 资料清单（V9.67 修订三：按公司所属地区展示对应清单） */}
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-medium text-gray-500">申请资料（公司所属地区：{regionLabel(a)} · 必须项必传，可选按需）</div>
                        <CreditRegionFilesList a={a} openPreview={openPreview} downloadMaterialFile={downloadMaterialFile} />
                      </div>

                      {/* 初审留痕 */}
                      {a.firstReviewedBy && (
                        <div className="rounded-md border border-blue-200 bg-blue-50/60 p-2.5 space-y-0.5">
                          <div className="font-medium text-blue-800">初审留痕（运营专员）</div>
                          <div className="text-gray-600">核定授信额度 {formatReceiptValue(a.creditLimit ?? 0)} · {a.firstReviewedBy} · {fmtTime(a.firstReviewedAt)}{a.firstReviewNote ? ` · ${a.firstReviewNote}` : ''}</div>
                        </div>
                      )}
                      {/* 复核留痕 */}
                      {a.secondReviewedBy && (
                        <div className="rounded-md border border-emerald-200 bg-emerald-50/60 p-2.5 space-y-0.5">
                          <div className="font-medium text-emerald-800">复核留痕（业务主管）</div>
                          <div className="text-gray-600">生效额度 {formatReceiptValue(a.finalLimit ?? 0)} · {a.secondReviewedBy} · {fmtTime(a.secondReviewedAt)}{a.secondReviewNote ? ` · ${a.secondReviewNote}` : ''}</div>
                        </div>
                      )}
                      {/* 驳回留痕 */}
                      {a.status === 'rejected' && (
                        <div className="rounded-md border border-red-200 bg-red-50/60 p-2.5 space-y-0.5">
                          <div className="font-medium text-red-700">驳回留痕（{a.rejectedStage === 'second' ? '复核阶段' : '初审阶段'}）</div>
                          <div className="text-gray-600">{a.rejectReason} · {a.rejectedBy} · {fmtTime(a.rejectedAt)}</div>
                        </div>
                      )}
                      {/* V9.59 授信历史（该企业全部轮次，当前轮高亮） */}
                      {(() => {
                        const all = getCreditApplications().filter((x) => x.companyCode === a.companyCode).slice().reverse();
                        if (all.length <= 1) return null;
                        const open = Boolean(historyOpen[a.id]);
                        return (
                          <div className="pt-1">
                            <button type="button" className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1" onClick={() => setHistoryOpen((prev) => ({ ...prev, [a.id]: !open }))}>
                              授信历史（{all.length} 轮）
                              <span className={`transition-transform inline-block ${open ? 'rotate-90' : ''}`}>›</span>
                            </button>
                            {open && (
                              <div className="mt-2 space-y-1.5">
                                {all.map((h) => (
                                  <div key={h.id} className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs ${h.id === a.id ? 'border-blue-300 bg-blue-50/60' : 'border-gray-200 bg-gray-50/60'}`}>
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="font-medium text-gray-700 shrink-0">第 {h.round} 轮</span>
                                      <span className="text-gray-500 truncate">
                                        {h.status === 'approved' ? `已授信 ${(h.finalLimit ?? formatUsdcAmount(0))} USDC`
                                          : h.status === 'rejected' ? `已驳回（${h.rejectedStage === 'second' ? '复核' : '初审'}）· ${h.rejectReason}`
                                          : CREDIT_STATUS_LABELS[h.status]}
                                      </span>
                                    </div>
                                    <span className="text-gray-400 shrink-0">{h.firstReviewedBy ? `初审 ${h.firstReviewedBy}` : '—'}{h.secondReviewedBy ? ` · 复核 ${h.secondReviewedBy}` : ''} · {h.submittedAt ? new Date(h.submittedAt).toLocaleDateString('zh-CN') : ''}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 初审弹窗（业务专员） */}
      <Dialog open={Boolean(firstTarget)} onOpenChange={(open) => !open && setFirstDialogId(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-amber-600" />
              授信初审 · 核定授信额度（运营专员）
            </DialogTitle>
          </DialogHeader>
          {firstTarget && (
            <div className="space-y-4">
              {/* V9.63 融合：商家信息单卡（KYB 存档）——归属 + 主体信息 + 营业执照，去除两卡重复 */}
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-sm space-y-1.5">
                <div className="text-xs font-medium text-emerald-700 flex items-center justify-between">
                  <span>商家信息（KYB 存档）</span>
                  <span className="font-normal text-gray-500">期望授信额度 {firstTarget.expectedAmount ? formatReceiptValue(firstTarget.expectedAmount) : '—'}</span>
                </div>
                <div className="flex justify-between"><span className="text-gray-500">商家名称</span><span className="font-medium text-sm">{firstTarget.companyName}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">所属保税仓</span><span className="font-medium text-sm">{firstTarget.warehouse}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">商家（联合登录账号）</span><span className="font-medium font-mono text-xs">{firstTarget.merchantId}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">证照编码</span><span className="font-medium font-mono text-xs">{firstTarget.companyCode}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">联系邮箱</span><span className="font-medium text-xs">{firstTarget.contactEmail}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">公司所属地区</span><span className="font-medium text-xs">{regionLabel(firstTarget)}</span></div>
                {firstTarget.contactPerson && <div className="flex justify-between"><span className="text-gray-500">授信负责人</span><span className="font-medium text-xs">{firstTarget.contactPerson} · {firstTarget.contactPhone || '—'} · {firstTarget.contactTitle || '—'}</span></div>}
                {(() => {
                  const p = getWarehouseIssuerProfile();
                  if (!p) return null;
                  return (
                    <div className="flex items-center justify-between gap-2 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-gray-700 shrink-0">营业执照</span>
                        <span className="text-gray-400 truncate">{p.certificate.fileName}{p.certificate.size ? ` · ${(p.certificate.size / 1024 / 1024).toFixed(1)} MB` : ''}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" className="text-sky-600 hover:underline" onClick={() => openPreview('营业执照（KYB 存档）', { name: p.certificate.fileName, size: p.certificate.size, uploadedAt: p.certificate.uploadedAt, uploadedBy: p.companyName })}>预览</button>
                        <span className="text-gray-200">|</span>
                        <button type="button" className="text-sky-600 hover:underline" onClick={() => downloadMaterialFile({ name: p.certificate.fileName, size: p.certificate.size, uploadedAt: p.certificate.uploadedAt, uploadedBy: p.companyName })}>下载</button>
                      </div>
                    </div>
                  );
                })()}
                {/* V9.75：客户信息及资料清单（KYB 存档）——双主体公司信息 + 股东管理层明细 */}
                <IssuerKybInfoPanel />
              </div>
                {/* V9.59 申请资料（V9.75：both = 香港/内地双清单并列） */}
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-gray-500">申请资料（公司所属地区：{regionLabel(firstTarget)}）</div>
                  <CreditRegionFilesList a={firstTarget} openPreview={openPreview} downloadMaterialFile={downloadMaterialFile} />
                </div>
              <div className="space-y-1.5">
                <Label>核定授信额度（USDC）<span className="text-red-500">*</span></Label>
                <Input type="number" value={firstLimit} onChange={(e) => setFirstLimit(e.target.value)} className="h-11" placeholder="预填期望额度，可调整" />
                <p className="text-[11px] text-gray-400">生效授信额度由业务主管复核确认或调整后落定（finalLimit）——作为质押审批核定金额的硬上限。</p>
              </div>
              {/* V9.67 修订三：授信审批结果三要素——利率 / 期限 */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>授信利率（% 年化）<span className="text-red-500">*</span></Label>
                  <Input type="number" step="0.1" value={firstRate} onChange={(e) => setFirstRate(e.target.value)} className="h-11" placeholder="如 8.5" />
                  <p className="text-[11px] text-gray-400">预填质押池参数默认利率，可按企业资信调整。</p>
                </div>
                <div className="space-y-1.5">
                  <Label>授信期限（天）<span className="text-red-500">*</span></Label>
                  <Input type="number" value={firstTerm} onChange={(e) => setFirstTerm(e.target.value)} className="h-11" placeholder="如 180" />
                  <p className="text-[11px] text-gray-400">授信有效期，复核生效后按此计算到期日。</p>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>初审备注（选填）</Label>
                <Input value={firstNote} onChange={(e) => setFirstNote(e.target.value)} placeholder="如：财务资料核验无误，结合在途质押建议额度 200 万" className="h-9 text-sm" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              className="text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => { setRejectReason('征信报告存在近期逾期记录，需补充说明后重新提交'); setRejectDialogId(firstTarget?.id ?? null); }}
            >
              <Ban className="h-4 w-4 mr-1" /> 驳回授信申请
            </Button>
            <Button className="bg-amber-600 hover:bg-amber-700" onClick={handleFirstApprove} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
              初审通过 · 提交业务主管复核
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 复核弹窗（业务主管 · 可调整额度） */}
      <Dialog open={Boolean(secondTarget)} onOpenChange={(open) => !open && setSecondDialogId(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-blue-600" />
              授信复核 · 确认/调整额度（业务主管）
            </DialogTitle>
          </DialogHeader>
          {secondTarget && (
            <div className="space-y-4">
              {/* 初审结果（只读） */}
              <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-sm space-y-1">
                <div className="text-xs font-medium text-blue-700">初审结果（运营专员）</div>
                <div className="flex justify-between"><span className="text-gray-500">所属保税仓 / 商家</span><span className="font-medium text-xs">{secondTarget.warehouse} · {secondTarget.merchantId}</span></div>
                {secondTarget.contactPerson && <div className="flex justify-between"><span className="text-gray-500">授信负责人</span><span className="font-medium text-xs">{secondTarget.contactPerson} · {secondTarget.contactPhone || '—'} · {secondTarget.contactTitle || '—'}</span></div>}
                <div className="flex justify-between"><span className="text-gray-500">初审核定授信额度</span><span className="font-semibold text-blue-900">{formatReceiptValue(secondTarget.creditLimit ?? 0)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">初审核定利率 / 期限</span><span className="font-semibold text-blue-900">{secondTarget.creditAnnualRate ? `${secondTarget.creditAnnualRate}%` : '—'} · {secondTarget.creditTermDays ? `${secondTarget.creditTermDays} 天` : '—'}</span></div>
                {(() => {
                  const p = getWarehouseIssuerProfile();
                  return p ? (
                    <div className="flex items-center justify-between gap-2 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-gray-700 shrink-0">营业执照</span>
                        <span className="text-gray-400 truncate">{p.certificate.fileName}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" className="text-sky-600 hover:underline" onClick={() => openPreview('营业执照（KYB 存档）', { name: p.certificate.fileName, size: p.certificate.size, uploadedAt: p.certificate.uploadedAt, uploadedBy: p.companyName })}>预览</button>
                        <span className="text-gray-200">|</span>
                        <button type="button" className="text-sky-600 hover:underline" onClick={() => downloadMaterialFile({ name: p.certificate.fileName, size: p.certificate.size, uploadedAt: p.certificate.uploadedAt, uploadedBy: p.companyName })}>下载</button>
                      </div>
                    </div>
                  ) : null;
                })()}
                {/* V9.75：客户信息及资料清单（KYB 存档）——双主体公司信息 + 股东管理层明细 */}
                <IssuerKybInfoPanel />
                <div className="flex justify-between"><span className="text-gray-500">初审留痕</span><span className="text-xs">{secondTarget.firstReviewedBy} · {fmtTime(secondTarget.firstReviewedAt)}</span></div>
                {secondTarget.firstReviewNote && <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">初审意见</span><span className="text-xs text-right text-blue-800">{secondTarget.firstReviewNote}</span></div>}
              </div>
                {/* V9.59 申请资料（V9.75：both = 香港/内地双清单并列） */}
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-gray-500">申请资料（公司所属地区：{regionLabel(secondTarget)}）</div>
                  <CreditRegionFilesList a={secondTarget} openPreview={openPreview} downloadMaterialFile={downloadMaterialFile} />
                </div>
              <div className="space-y-1.5">
                <Label>生效授信额度（USDC）<span className="text-red-500">*</span>
                  <span className="text-[11px] font-normal text-gray-400 ml-1">可确认初审核定值或调整——以本值为质押审批硬上限</span>
                </Label>
                <Input type="number" value={secondLimit} onChange={(e) => setSecondLimit(e.target.value)} className="h-11" />
              </div>
              {/* V9.67 修订三：复核确认/调整利率与期限（预填初审核定值） */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>授信利率（% 年化）<span className="text-red-500">*</span>
                    <span className="text-[11px] font-normal text-gray-400 ml-1">预填初审核定值，可调整</span>
                  </Label>
                  <Input type="number" step="0.1" value={secondRate} onChange={(e) => setSecondRate(e.target.value)} className="h-11" placeholder="如 8.5" />
                </div>
                <div className="space-y-1.5">
                  <Label>授信期限（天）<span className="text-red-500">*</span>
                    <span className="text-[11px] font-normal text-gray-400 ml-1">预填初审核定值，可调整</span>
                  </Label>
                  <Input type="number" value={secondTerm} onChange={(e) => setSecondTerm(e.target.value)} className="h-11" placeholder="如 180" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>复核备注（选填）</Label>
                <Input value={secondNote} onChange={(e) => setSecondNote(e.target.value)} placeholder="如：结合在途质押与风险敞口确认 / 调整为 180 万" className="h-9 text-sm" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              className="text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => { setRejectReason('资信复核未通过——请降低期望额度并补充银行流水后重新提交'); setRejectDialogId(secondTarget?.id ?? null); }}
            >
              <Ban className="h-4 w-4 mr-1" /> 驳回授信申请
            </Button>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleSecondApprove} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
              复核通过 · 授信生效
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 驳回弹窗（初审/复核共用） */}
      <Dialog open={Boolean(rejectTarget)} onOpenChange={(open) => !open && setRejectDialogId(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>驳回授信申请</DialogTitle>
          </DialogHeader>
          {rejectTarget && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">企业</span><span className="font-medium text-sm">{rejectTarget.companyName}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">当前阶段</span><span className="font-medium text-xs">{rejectTarget.status === 'pending_second' ? '初审通过 · 待复核' : '待初审'}</span></div>
              </div>
              <div className="space-y-1.5">
                <Label>驳回理由（必填）</Label>
                <Input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="如：财务资料不完整，请补充近两年审计报告" />
                <p className="text-[11px] text-gray-400">驳回后企业可在 KYB 弹窗按意见修改资料重新提交（新一轮申请重新走双审）。</p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogId(null)}>取消</Button>
            <Button variant="destructive" onClick={handleReject} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Ban className="h-4 w-4 mr-1" />}
              确认驳回
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 资料预览 */}
      <FilePreviewDialog
        open={preview !== null}
        onOpenChange={(open) => !open && setPreview(null)}
        title={preview ? `资料预览 · ${preview.label}` : '资料预览'}
        docLabel={preview ? `${preview.label}（${preview.file.name}）` : '资料'}
        rows={preview ? [
          ['资料类型', preview.label],
          ['文件名', preview.file.name],
          ['文件大小', preview.file.size ? `${(preview.file.size / 1024 / 1024).toFixed(1)} MB` : '—'],
          ['上传时间', fmtTime(preview.file.uploadedAt)],
          ['上传人', preview.file.uploadedBy || '—'],
        ] : []}
        file={preview ? ({ name: preview.file.name, size: preview.file.size, dataUrl: preview.file.dataUrl } as PreviewableFile) : null}
      />
    </div>
  );
}
