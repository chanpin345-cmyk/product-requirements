'use client';

/**
 * 企业预授信申请（发行方门户 · 独立页面，V9.76 页面化 + 草稿保存）
 * 新用户登录后第一件事：提交授信申请（客户信息及资料清单 + 负责人 + 香港/内地两套材料并列 + 期望额度）。
 * 「保存」落 localStorage 草稿——提交前重开页面自动回填，无需重新填写上传；提交成功后草稿清除。
 * 全生命周期：未申请（表单）· 审批中（进度）· 已授信（额度卡+重申）· 过期（红卡+表单展开）· 驳回（理由+预填重提）。
 */

import { useEffect, useRef, useState } from 'react';
import { formatUsdcAmount } from '@/lib/decimal-rules';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, Building2, CheckCircle2, CreditCard, FileEdit, Loader2, Save, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  getLatestCreditApplication, getActiveCredit, submitCreditApplication, useWarehouseCreditSignal,
  CREDIT_STATUS_LABELS, isCreditInReview, CREDIT_REGION_FILE_LISTS, CREDIT_REGION_LABELS, getCreditValidity,
  getCreditApplicationDraft, saveCreditApplicationDraft, clearCreditApplicationDraft,
  type CreditApplicationDraft,
  type WarehouseCreditApplication, type CreditApplicationStatus, type CreditRegionFileEntry,
  type PledgeExtraMaterialFile,
} from '@/lib/warehouse-credit-application';
import {
  ensureIssuerProfileFromSheet, getWarehouseIssuerProfile, ISSUER_SHAREHOLDER_GROUP_LABELS,
  type IssuerCompanyEntityInfo, type IssuerShareholderRow, type IssuerShareholderGroup,
} from '@/lib/warehouse-issuer-profile';
import { getRemainingCredit } from '@/lib/warehouse-tokenization';

const EMPTY_ENTITY: IssuerCompanyEntityInfo = { companyName: '', registeredCapital: '', registeredAddress: '', foundedAt: '' };

/** V9.85 演示预填：一键填充拟真演示数据（含全部材料文件占位），方便给开发/客户演示——不落存档，仅填充当前表单 */
const DEMO_HK_COMPANY: IssuerCompanyEntityInfo = { companyName: '德汇（香港）国际贸易有限公司', registeredCapital: 'HKD 1,000,000', registeredAddress: '香港九龙尖沙咀广东道 28 号', foundedAt: '2018-06-01' };
const DEMO_MAINLAND_COMPANY: IssuerCompanyEntityInfo = { companyName: '无锡德汇贸易有限公司', registeredCapital: 'USD 1,000,000', registeredAddress: '无锡市新吴区金融机构路 88 号', foundedAt: '2016-03-15' };
const demoManagementRow = (group: IssuerShareholderGroup, i: number): IssuerShareholderRow => {
  const sample = [
    { name: '陈志明', idNumber: 'H1234567', shareholdingPercent: '60', contact: '13800001234', address: '香港中环金融街 8 号' },
    { name: '陈志明', idNumber: 'H1234567', shareholdingPercent: '40', contact: '13800001234', address: '香港中环金融街 8 号' },
    { name: '陈志明', idNumber: '320200198001010011', shareholdingPercent: '60', contact: '13800001234', address: '无锡市新吴区金融机构路 88 号' },
    { name: '刘雅婷', idNumber: '320200198505050022', shareholdingPercent: '40', contact: '13900005678', address: '无锡市梁溪区人民路 168 号' },
  ][i % 4];
  return { id: `sh_demo_${group}`, group, ...sample, isController: i === 0 || i === 2 };
};
const demoFile = (key: string, name: string): PledgeExtraMaterialFile => ({ id: `cf_demo_${key}`, name, size: 480_000, uploadedAt: new Date().toISOString(), uploadedBy: '南通仓商户' });
const DEMO_REGION_FILES: CreditRegionFileEntry[] = [
  { key: 'hk_cert', files: [demoFile('hk_cert', '公司注册证明书_CI.pdf')] },
  { key: 'hk_br', files: [demoFile('hk_br', '商业登记证_BR.pdf')] },
  { key: 'hk_ar', files: [demoFile('hk_ar_1', '周年申报表_NAR1_2025.pdf'), demoFile('hk_ar_2', '周年申报表_NAR1_2024.pdf'), demoFile('hk_ar_3', '周年申报表_NAR1_2023.pdf')] },
  { key: 'hk_directors', files: [demoFile('hk_dir_1', '股东及董事名册_香港.pdf'), demoFile('hk_dir_2', '董事护照_陈志明.pdf')] },
  { key: 'hk_orders', files: [demoFile('hk_po_1', '采销订单_PO-2026-101.pdf'), demoFile('hk_po_2', '采销订单_PO-2026-102.pdf'), demoFile('hk_po_3', '采销订单_PO-2026-103.pdf'), demoFile('hk_pay', '付款记录_银行回单.pdf')] },
  { key: 'hk_bank', files: [demoFile('hk_bank', '汇丰银行流水_近6个月.pdf'), demoFile('hk_pp', 'PayPal流水_近6个月.pdf')] },
  { key: 'hk_brand', files: [demoFile('hk_brand', '品牌授权书_DEHUI.pdf')] },
  { key: 'ml_license', files: [demoFile('ml_license', '营业执照_统一社会信用代码.pdf')] },
  { key: 'ml_charter', files: [demoFile('ml_charter', '公司章程_2024修订版.pdf')] },
  { key: 'ml_lease', files: [demoFile('ml_lease', '办公室租赁合同_无锡新吴区.pdf')] },
  { key: 'ml_directors', files: [demoFile('ml_dir_1', '股东及董事身份证_陈志明.pdf'), demoFile('ml_dir_2', '股东及董事身份证_刘雅婷.pdf')] },
  { key: 'ml_bank', files: [demoFile('ml_bank', '中国银行流水_近6个月.pdf')] },
  { key: 'ml_credit', files: [demoFile('ml_credit_1', '企业征信报告_无锡德汇.pdf'), demoFile('ml_credit_2', '个人征信报告_陈志明.pdf'), demoFile('ml_credit_3', '个人征信报告_刘雅婷.pdf')] },
];
const DEFAULT_GROUPS: IssuerShareholderGroup[] = ['hk_director', 'hk_shareholder', 'mainland_director', 'mainland_shareholder'];
const defaultRows = (): IssuerShareholderRow[] => DEFAULT_GROUPS.map((g, i) => ({
  id: `sh_default_${i}`, group: g, name: '', idNumber: '', shareholdingPercent: '', contact: '', address: '', isController: false,
}));

export default function CreditApplicationPage() {
  const creditSignal = useWarehouseCreditSignal();
  const [mounted, setMounted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  // 表单状态
  const [hkCompany, setHkCompany] = useState<IssuerCompanyEntityInfo>(EMPTY_ENTITY);
  const [mainlandCompany, setMainlandCompany] = useState<IssuerCompanyEntityInfo>(EMPTY_ENTITY);
  const [managementRows, setManagementRows] = useState<IssuerShareholderRow[]>(defaultRows);
  const [contactPerson, setContactPerson] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactTitle, setContactTitle] = useState('');
  const [regionFiles, setRegionFiles] = useState<CreditRegionFileEntry[]>([]);
  const [expectedAmount, setExpectedAmount] = useState('');
  const [reapplyOpen, setReapplyOpen] = useState(false);
  const rowIdRef = useRef(0);

  useEffect(() => setMounted(true), []);

  // 打开时回填：草稿优先（保存未提交），否则按申请记录态预填
  useEffect(() => {
    if (!mounted) return;
    void creditSignal;
    const draft = getCreditApplicationDraft();
    const p = getWarehouseIssuerProfile();
    const latest = getLatestCreditApplication();
    if (draft) {
      // V9.76：草稿回填（提交前保存的内容原样恢复）
      setHkCompany(draft.hkCompany ?? EMPTY_ENTITY);
      setMainlandCompany(draft.mainlandCompany ?? EMPTY_ENTITY);
      setManagementRows(draft.managementRows?.length ? draft.managementRows as IssuerShareholderRow[] : defaultRows());
      setContactPerson(draft.contactPerson ?? '');
      setContactPhone(draft.contactPhone ?? '');
      setContactTitle(draft.contactTitle ?? '');
      setRegionFiles((draft.regionFiles ?? []).map((e) => ({ key: e.key, file: e.file ? { ...e.file } : undefined, files: (e.files ?? (e.file ? [e.file] : [])).map((f) => ({ ...f })) })));
      setExpectedAmount(draft.expectedAmount ?? '');
      setSavedAt(draft.savedAt);
      return;
    }
    if (latest && (latest.status === 'rejected' || latest.status === 'approved')) {
      // 驳回重提 / 过期重申 / 已授信重申：预填上一轮 + KYB 存档
      setContactPerson(latest.contactPerson || '');
      setContactPhone(latest.contactPhone || '');
      setContactTitle(latest.contactTitle || '');
      setExpectedAmount(latest.expectedAmount ? String(latest.expectedAmount) : '');
      setRegionFiles((latest.regionFiles ?? []).map((e) => ({ key: e.key, file: e.file ? { ...e.file } : undefined, files: (e.files ?? (e.file ? [e.file] : [])).map((f) => ({ ...f })) })));
      setHkCompany(p?.hkCompany ?? EMPTY_ENTITY);
      setMainlandCompany(p?.mainlandCompany ?? EMPTY_ENTITY);
      setManagementRows(p?.managementRows ?? defaultRows());
    } else if (!latest) {
      // 未申请：客户清单回填 KYB 存档，无则空态
      setHkCompany(p?.hkCompany ?? EMPTY_ENTITY);
      setMainlandCompany(p?.mainlandCompany ?? EMPTY_ENTITY);
      setManagementRows(p?.managementRows ?? defaultRows());
    }
  }, [mounted, creditSignal]);

  const addRow = (group: IssuerShareholderGroup) => {
    rowIdRef.current += 1;
    const id = `sh_${Date.now()}_${rowIdRef.current}`;
    setManagementRows((rows) => [...rows, { id, group, name: '', idNumber: '', shareholdingPercent: '', contact: '', address: '', isController: false }]);
  };
  const updateRow = (id: string, patch: Partial<IssuerShareholderRow>) => {
    setManagementRows((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };
  const removeRow = (id: string) => {
    setManagementRows((rows) => rows.filter((r) => r.id !== id));
  };

  /** 组装草稿快照 */
  const buildDraft = (): Omit<CreditApplicationDraft, 'savedAt'> => ({
    hkCompany,
    mainlandCompany,
    managementRows,
    contactPerson,
    contactPhone,
    contactTitle,
    regionFiles: regionFiles.map((e) => ({ key: e.key, file: e.file ? { ...e.file } : undefined, files: (e.files ?? (e.file ? [e.file] : [])).map((f) => ({ ...f })) })),
    expectedAmount,
  });

  const handleSave = () => {
    setSaving(true);
    try {
      const record = saveCreditApplicationDraft(buildDraft());
      setSavedAt(record.savedAt);
      toast.success('草稿已保存');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    const creditLatest = getLatestCreditApplication();
    const needCreditSubmit = !creditLatest
      || (creditLatest.status === 'rejected')
      || (creditLatest.status === 'approved' && reapplyOpen);
    if (!needCreditSubmit) {
      // 审批中/已授信（未点重申）——无表单可提交
      toast.info('授信申请无需重复提交');
      return;
    }
    const parsedExpected = Number(expectedAmount);
    // 客户信息及资料清单逐项校验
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
    // 香港/内地两套清单并列——required 合集校验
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
        customerSheet: { hkCompany, mainlandCompany, managementRows: validRows },
      });
      if (!submitted) {
        toast.error('授信申请提交失败', { description: '请检查资料后重试；若多次失败请刷新页面后重新提交' });
        return;
      }
      // 提交成功：清草稿（内容已随申请归档）
      clearCreditApplicationDraft();
      setSavedAt(null);
      toast.success('授信申请已提交，待金融机构业务专员初审', {
        description: `授信申请第 ${getLatestCreditApplication()?.round ?? 1} 轮 · 客户信息清单与香港/内地双公司材料已随申请归档 · 必传文件已齐备`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  /** V9.83 多文件：single 条目替换（仅一份），其余追加 */
  const applyFile = (itemKey: string, f: File, single?: boolean) => {
    if (f.size > 200 * 1024 * 1024) { toast.error('单文件不能超过 200MB'); return; }
    const mkFile = (dataUrl?: string): PledgeExtraMaterialFile => ({ id: `cf_${Date.now()}_${itemKey}`, name: f.name, size: f.size, dataUrl, uploadedAt: new Date().toISOString(), uploadedBy: '南通仓商户' });
    const upsert = (files: PledgeExtraMaterialFile[]) => {
      const next = single ? [files[files.length - 1]] : files;
      setRegionFiles((prev) => [...prev.filter((x) => x.key !== itemKey), { key: itemKey, file: next[0], files: next }]);
    };
    if (f.size > 2 * 1024 * 1024) {
      setRegionFiles((prev) => {
        const cur = prev.find((x) => x.key === itemKey);
        return [...prev.filter((x) => x.key !== itemKey), { key: itemKey, file: mkFile(), files: single ? [mkFile()] : [...(cur?.files ?? (cur?.file ? [cur.file] : [])), mkFile()] }];
      });
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const f2 = mkFile(typeof reader.result === 'string' ? reader.result : undefined);
        setRegionFiles((prev) => {
          const cur = prev.find((x) => x.key === itemKey);
          return [...prev.filter((x) => x.key !== itemKey), { key: itemKey, file: f2, files: single ? [f2] : [...(cur?.files ?? (cur?.file ? [cur.file] : [])), f2] }];
        });
      };
      reader.readAsDataURL(f);
    }
    void upsert;
  };

  /** V9.85 演示预填：一键填充拟真演示数据（仅填充表单，不落存档；已填内容会被覆盖） */
  const handleDemoPrefill = () => {
    setHkCompany(DEMO_HK_COMPANY);
    setMainlandCompany(DEMO_MAINLAND_COMPANY);
    setManagementRows(DEFAULT_GROUPS.map((g, i) => demoManagementRow(g, i)));
    setContactPerson('陈志明');
    setContactPhone('13800001234');
    setContactTitle('总经理');
    setRegionFiles(DEMO_REGION_FILES.map((e) => ({ key: e.key, file: e.files?.[0], files: (e.files ?? []).map((f) => ({ ...f })) })));
    setExpectedAmount('2000000');
    toast.success('演示数据已填充', { description: '客户信息、双公司信息、管理层明细与全部申请材料已按演示样例填好，可直接提交或修改后再提交' });
  };

  const creditLatest: WarehouseCreditApplication | null = mounted ? getLatestCreditApplication() : null;
  const activeCredit = mounted ? getActiveCredit() : null;
  const inReview = creditLatest ? isCreditInReview(creditLatest) : false;
  const rem = mounted ? getRemainingCredit() : { occupied: 0, remaining: 0 };
  const validity = getCreditValidity();
  const creditExpired = Boolean(creditLatest && creditLatest.status === 'approved' && !validity.withinTerm);
  const showForm = !creditLatest || creditLatest.status === 'rejected' || creditExpired || (creditLatest.status === 'approved' && reapplyOpen);
  void creditSignal;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Link href="/issuer/warehouse" className="rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs text-gray-500 hover:bg-gray-50 flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" /> 返回工作台
          </Link>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-blue-600" /> 企业预授信申请
          </h1>
        </div>
        {creditLatest && (
          <span className={`text-[11px] px-2.5 py-1 rounded-full font-medium ${
            creditExpired ? 'bg-red-100 text-red-700'
            : creditLatest.status === 'approved' ? 'bg-emerald-100 text-emerald-700'
            : creditLatest.status === 'rejected' ? 'bg-red-100 text-red-700'
            : 'bg-blue-100 text-blue-700'
          }`}>{creditExpired ? '授信已过期' : CREDIT_STATUS_LABELS[creditLatest.status as CreditApplicationStatus]} · 第 {creditLatest.round} 轮</span>
        )}
      </div>

      {/* 态一：审批中——只读进度卡 */}
      {creditLatest && inReview && (
        <Card>
          <CardContent className="pt-6 space-y-2 text-sm text-gray-600">
            <div className="rounded-md border border-blue-200 bg-blue-50/60 px-3 py-2.5 text-blue-700">
              授信申请正在审批中
            </div>
            {creditLatest.status === 'pending_second' && creditLatest.firstReviewedBy && (
              <div className="text-xs">初审：{creditLatest.firstReviewedBy} 核定授信额度 {creditLatest.creditLimit?.toLocaleString('zh-CN')} USDC · {creditLatest.firstReviewedAt ? new Date(creditLatest.firstReviewedAt).toLocaleString('zh-CN') : ''}</div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 态二：已授信（有效期内）——额度卡 + 重申入口 */}
      {activeCredit && !reapplyOpen && !creditExpired && (
        <Card>
          <CardContent className="pt-6 space-y-1.5 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">生效授信额度</span><span className="font-semibold text-emerald-800">{formatUsdcAmount(activeCredit.finalLimit ?? 0)} USDC</span></div>
            <div className="flex justify-between"><span className="text-gray-500">在途占用 / 剩余</span><span className="text-gray-800">{formatUsdcAmount(rem.occupied)} / {formatUsdcAmount(rem.remaining)} USDC</span></div>
            {validity.expiresAt && <div className="flex justify-between"><span className="text-gray-500">有效期</span><span className="text-gray-800">至 {validity.expiresAt.toLocaleDateString('zh-CN')}（剩余 {validity.remainingDays} 天）</span></div>}
            <button type="button" className="text-blue-600 hover:underline text-sm" onClick={() => setReapplyOpen(true)}>调整授信（重新申请）→</button>
          </CardContent>
        </Card>
      )}

      {/* 态二 B：已授信但已过期——红色过期卡 */}
      {creditExpired && (
        <div className="rounded-md border border-red-200 bg-red-50/70 p-3 text-sm text-red-700 space-y-0.5">
          <div className="font-medium">授信已过期——质押借款申请已被暂停</div>
          <div>原授信额度 {activeCredit?.finalLimit != null ? formatUsdcAmount(activeCredit.finalLimit) : '—'} USDC · 有效期至 {validity.expiresAt?.toLocaleDateString('zh-CN') ?? '—'}</div>
        </div>
      )}

      {/* 态三：驳回——理由卡 */}
      {creditLatest && creditLatest.status === 'rejected' && (
        <div className="rounded-md border border-red-200 bg-red-50/70 p-3 text-sm text-red-700 space-y-0.5">
          <div>第 {creditLatest.round} 轮被驳回（{creditLatest.rejectedStage === 'second' ? '复核阶段' : '初审阶段'}）· {creditLatest.rejectedBy}</div>
          <div>驳回意见：{creditLatest.rejectReason}</div>
        </div>
      )}

      {/* 申请表单（未申请 / 驳回重提 / 过期重申 / 已授信重申） */}
      {showForm && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Building2 className="h-4 w-4 text-gray-600" /> 申请表单
              {savedAt && (
                <span className="text-[11px] font-normal text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5 flex items-center gap-1">
                  <FileEdit className="h-3 w-3" /> 草稿已保存 {new Date(savedAt).toLocaleString('zh-CN')}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* 客户信息及资料清单 */}
            <div className="rounded-lg border border-gray-200 overflow-hidden">
              <div className="px-3 py-2 bg-gray-50 text-xs font-medium text-gray-600">客户信息及资料清单（香港公司 + 内地公司）</div>
              <div className="p-3 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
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
                {/* 股东和主要管理层明细（可加行） */}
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
              </div>
            </div>
            {/* 授信负责人 */}
            <div className="space-y-1.5">
              <Label className="text-xs">授信负责人 <span className="text-red-500">*</span></Label>
              <div className="grid grid-cols-3 gap-2">
                <Input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} placeholder="姓名" className="h-9 text-sm" />
                <Input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="手机号" className="h-9 text-sm" />
                <Input value={contactTitle} onChange={(e) => setContactTitle(e.target.value)} placeholder="职务" className="h-9 text-sm" />
              </div>
            </div>
            {/* 香港/内地两套材料清单并列 */}
            <div className="space-y-1.5">
              <Label className="text-xs">授信申请文件 <span className="text-red-500">*</span></Label>
              {([
                ['香港公司材料', 'hk', 'border-sky-200 bg-sky-50 text-sky-800'],
                ['内地公司材料', 'mainland', 'border-emerald-200 bg-emerald-50 text-emerald-800'],
              ] as const).map(([title, region, headCls]) => {
                const list = CREDIT_REGION_FILE_LISTS[region];
                const uploadedCount = list.filter((item) => regionFiles.find((e) => e.key === item.key && e.file)).length;
                return (
                  <div key={region} className="rounded-lg border border-gray-200 overflow-hidden">
                    <div className={`px-3 py-2 text-xs font-medium flex items-center justify-between border-b ${headCls}`}>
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
                        const removeFile = (fid: string) => {
                          setRegionFiles((prev) => {
                            const cur = prev.find((x) => x.key === item.key);
                            const rest = (cur?.files ?? (cur?.file ? [cur.file] : [])).filter((f) => f.id !== fid);
                            return [...prev.filter((x) => x.key !== item.key), { key: item.key, file: rest[0], files: rest }];
                          });
                        };
                        return (
                          <div key={item.key} className="px-3 py-2 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-xs text-gray-700 shrink-0">{item.label}</span>
                                {item.note && <span className="text-[10px] text-gray-400 shrink-0">（{item.note}）</span>}
                                {kindBadge}
                                {!item.single && files.length > 0 && <span className="text-[10px] text-gray-400 shrink-0">{files.length} 份</span>}
                              </div>
                              <label className="text-[11px] px-2 py-0.5 rounded border border-gray-200 text-gray-600 hover:bg-gray-50 cursor-pointer shrink-0">
                                {files.length > 0 && item.single ? '重传' : files.length > 0 ? '继续添加' : '上传'}
                                <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) applyFile(item.key, f, item.single); e.target.value = ''; }} />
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
              <Label className="text-xs">期望授信额度（USDC · 选填）</Label>
              <Input type="number" value={expectedAmount} onChange={(e) => setExpectedAmount(e.target.value)} placeholder="如 2000000" className="h-9 text-sm" />
            </div>

            {/* 保存 / 提交 */}
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-gray-100">
              <span className="text-[11px] text-gray-400">{savedAt ? `草稿保存于 ${new Date(savedAt).toLocaleString('zh-CN')}` : ''}</span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  className="text-violet-600 border-violet-200 hover:bg-violet-50"
                  onClick={handleDemoPrefill}
                  title="演示预填：填充拟真演示数据（会覆盖当前已填内容）"
                >
                  <Sparkles className="h-4 w-4 mr-1" />
                  一键填充演示数据
                </Button>
                <Button variant="outline" onClick={handleSave} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
                  保存
                </Button>
                <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleSubmit} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CreditCard className="h-4 w-4 mr-1" />}
                  提交授信申请
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
