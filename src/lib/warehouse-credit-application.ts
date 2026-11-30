'use client';

/**
 * 企业预授信申请数据层（V9.58）——KYB 弹窗授信申请区提交，金融机构后台双人复核：
 * 业务线：运营专员初审（核定授信额度）→ 业务主管复核（确认/调整，finalLimit 生效）；
 * 驳回后企业可修改资料重新提交（round 递增）。
 * 仿 warehouse-issuer-profile 模式：localStorage + 自定义事件跨页广播；
 * 不运行时依赖 warehouse-tokenization（仅 type import），占用/剩余额度计算在 tokenization 侧。
 */

import { useEffect, useState } from 'react';
import { canSecondApprove, type ScfOperatorIdentity, type ScfRole as ScfOperatorRole } from './scf-roles';
import type { PledgeExtraMaterialFile } from './warehouse-tokenization';

export type { PledgeExtraMaterialFile };
import { getWarehouseIssuerProfile, ensureIssuerProfileFromSheet, type IssuerCustomerSheet } from './warehouse-issuer-profile';

export type CreditApplicationStatus = 'pending_first' | 'pending_second' | 'approved' | 'rejected';

/** 公司所属地区（V9.67 修订三：授信文件按地区区分——香港公司 / 内地公司两套清单；V9.75 起新申请固定 both 双清单并列上传） */
export type CreditCompanyRegion = 'hk' | 'mainland' | 'both';

/** 两套授信申请文件清单（V9.67 修订三）：required=必须（提交校验）；optional=可选；V9.83 起无可后补（supplement 语义退场）；V9.75 起 both 为并列展示态（清单取 hk+mainland，无独立条目）。
 * V9.83：single=true 的条目仅上传单个文件（证照类一份即可），其余条目支持单/多文件。 */
export const CREDIT_REGION_FILE_LISTS: Pick<Record<CreditCompanyRegion, { key: string; label: string; kind: 'required' | 'optional' | 'supplement'; single?: boolean; note?: string }[]>, 'hk' | 'mainland'> = {
  hk: [
    { key: 'hk_cert', label: '公司注册证', kind: 'required', single: true },
    { key: 'hk_br', label: '商业登记证', kind: 'required', single: true },
    { key: 'hk_ar', label: '周年申报表', kind: 'required' },
    { key: 'hk_directors', label: '股东及董事证明凭证', kind: 'required', note: '身份证/护照' },
    { key: 'hk_orders', label: '最近六个月三套采销订单及付款记录', kind: 'required' },
    { key: 'hk_shop_orders', label: '平台店铺销售订单', kind: 'optional' },
    { key: 'hk_bank', label: '最近六个月主要银行流水/支付平台流水', kind: 'required' },
    { key: 'hk_brand', label: '品牌授权书或链路证明', kind: 'required' },
    { key: 'hk_financials', label: '一年财务报表及近期报表', kind: 'optional' },
  ],
  mainland: [
    { key: 'ml_license', label: '营业执照', kind: 'required', single: true },
    { key: 'ml_charter', label: '公司章程', kind: 'required', single: true },
    { key: 'ml_lease', label: '办公室租约', kind: 'required', single: true },
    { key: 'ml_directors', label: '股东及董事证明凭证', kind: 'required', note: '身份证/护照' },
    { key: 'ml_bank', label: '六个月银行流水', kind: 'optional' },
    { key: 'ml_credit', label: '公司、个人股东及董事个人征信报告', kind: 'required' },
  ],
};

export const CREDIT_REGION_LABELS: Record<CreditCompanyRegion, string> = {
  hk: '香港公司',
  mainland: '内地公司',
  both: '香港公司 + 内地公司',
};

/** V9.75：参与双清单并列展示的地区键（both = 香港 + 内地各渲染一套） */
export function creditRegionsOf(region: CreditCompanyRegion): Exclude<CreditCompanyRegion, 'both'>[] {
  return region === 'mainland' ? ['mainland'] : ['hk', 'mainland'];
}

/** 授信申请文件条目：清单 key + 上传文件（V9.83 多文件：files 为该条目全部文件；file 保留为第一份——旧展示路径兼容） */
export interface CreditRegionFileEntry {
  key: string;
  file?: PledgeExtraMaterialFile;
  files?: PledgeExtraMaterialFile[];
}

export interface WarehouseCreditApplication {
  id: string;
  /** 企业三要素（KYB 提交时自动带入） */
  companyName: string;
  companyCode: string;
  contactEmail: string;
  /** 所属保税仓（V9.62：金融机构审核时定位商家归属——当前统一金融机构南通仓，多仓扩展预留） */
  warehouse: string;
  /** 商户标识（联合登录账号邮箱——多商户扩展预留；当前单商户演示为固定标识） */
  merchantId: string;
  /** 公司所属地区（V9.67 修订三：香港公司 / 内地公司——决定授信文件清单） */
  companyRegion?: CreditCompanyRegion;
  /** 负责人姓名（V9.67 修订三：授信申请负责人信息，必填） */
  contactPerson?: string;
  /** 负责人手机号（必填） */
  contactPhone?: string;
  /** 负责人职务（必填） */
  contactTitle?: string;
  /** 按地区清单上传的授信文件（key 对应 CREDIT_REGION_FILE_LISTS；未传项 file 为 undefined） */
  regionFiles?: CreditRegionFileEntry[];
  /** 财务资料（V9.67 修订三前口径：单份必传；保留字段兼容历史记录展示，新申请不再单独上传） */
  financeMaterial: PledgeExtraMaterialFile;
  /** 其他补充资料（选传可多份；历史口径，保留兼容） */
  extraMaterials: PledgeExtraMaterialFile[];
  /** 期望授信额度（USDC，选填参考值） */
  expectedAmount?: number;
  status: CreditApplicationStatus;
  /** 初审核定授信额度（初审通过落，复核前的建议值） */
  creditLimit?: number;
  /** 初审建议授信利率（% 年化 · V9.67 修订三） */
  creditAnnualRate?: number;
  /** 初审建议授信期限（天 · V9.67 修订三） */
  creditTermDays?: number;
  /** 复核确认生效额度（approved 落；>0 才计为生效授信——质押审批硬约束上限） */
  finalLimit?: number;
  /** 生效授信利率（% 年化 · 复核确认或调整落，V9.67 修订三） */
  finalAnnualRate?: number;
  /** 生效授信期限（天 · 复核确认或调整落，V9.67 修订三） */
  finalTermDays?: number;
  firstReviewedBy?: string;
  firstReviewedAt?: string;
  firstReviewedPosition?: ScfOperatorRole;
  firstReviewNote?: string;
  secondReviewedBy?: string;
  secondReviewedAt?: string;
  secondReviewedPosition?: ScfOperatorRole;
  secondReviewNote?: string;
  /** 驳回阶段（初审/复核两阶段均可驳回） */
  rejectedStage?: 'first' | 'second';
  rejectReason?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  /** 申请轮次（首次=1；驳回重提/额度调整重提递增） */
  round: number;
  submittedAt: string;
  updatedAt: string;
}

const STORAGE_KEY = 'starrysea_warehouse_credit_applications';
const EVENT = 'starrysea-warehouse-credit-changed';

export const CREDIT_STATUS_LABELS: Record<CreditApplicationStatus, string> = {
  pending_first: '待业务专员初审',
  pending_second: '初审通过 · 待业务主管复核',
  approved: '已授信',
  rejected: '已驳回',
};

function readAll(): WarehouseCreditApplication[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WarehouseCreditApplication[];
    return Array.isArray(parsed) ? parsed.filter((a) => a && typeof a.id === 'string') : [];
  } catch {
    return [];
  }
}

function writeAll(list: WarehouseCreditApplication[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { updatedAt: new Date().toISOString() } }));
}

/**
 * 读取全部授信申请（空库返回空数组——种子由演示重置显式写入，见 warehouse-demo-reset。
 * V9.59 修正：原「空库惰性播种」导致重置清空后页面一渲染种子又回填，重置语义失真）。
 */
export function getCreditApplications(): WarehouseCreditApplication[] {
  const list = readAll();
  // V9.62 兼容回填：warehouse/merchantId 字段为 V9.62 新增，旧记录缺省补默认值
  // V9.138 机构口径统一：旧仓库名（更名前的「金融机构无锡仓」等）迁移到现行「金融机构南通仓」——与仓单/质押 warehouse 字段对齐
  let patched = false;
  for (const a of list) {
    if (!a.warehouse) { a.warehouse = '金融机构南通仓'; patched = true; }
    else if (a.warehouse === '金融机构无锡仓') { a.warehouse = '金融机构南通仓'; patched = true; }
    if (!a.merchantId) { a.merchantId = 'wuxi-merchant@huiyin-warehouse.com'; patched = true; }
  }
  if (patched) writeAll(list);
  return list;
}

/** 最新一条申请（任何状态） */
export function getLatestCreditApplication(): WarehouseCreditApplication | null {
  const list = getCreditApplications();
  return list.length > 0 ? list[list.length - 1] : null;
}

/** 当前生效授信：最新 status==='approved' 且 finalLimit > 0 */
export function getActiveCredit(): WarehouseCreditApplication | null {
  // V9.72：有效授信 = 最近一条**已生效**的申请（finalLimit>0）——重申场景下最新一条可能是审批中的新申请，
  // 但旧的生效授信在重新审批期间仍可用（用户持有效授信额度时创建/质押/解质押不拦截）。
  // 旧实现只看最后一条 → 重申时 hasCredit 误判 false → 有效授信用户被拦截，与 V9.72 门控口径矛盾。
  for (let i = readAll().length - 1; i >= 0; i--) {
    const a = readAll()[i];
    if (a.status === 'approved' && (a.finalLimit ?? 0) > 0) return a;
  }
  return null;
}

/** 授信生效时刻（复核通过时间）→ 到期时刻 = 生效时刻 + finalTermDays 天；无期限视为长期有效 */
export function getCreditExpiry(credit: WarehouseCreditApplication): Date | null {
  if (!credit.finalTermDays || credit.finalTermDays <= 0 || !credit.secondReviewedAt) return null;
  return new Date(new Date(credit.secondReviewedAt).getTime() + credit.finalTermDays * 86400000);
}

export interface CreditValidity {
  /** 是否存在生效授信 */
  hasCredit: boolean;
  /** 是否在授信有效期内（无限期授信恒 true；已过期 false） */
  withinTerm: boolean;
  /** 到期时刻（无限期 = null） */
  expiresAt: Date | null;
  /** 剩余有效天数（向上取整；已过期 0） */
  remainingDays: number;
  /** 生效授信记录（可能已过期——页面据此提示重新申请） */
  credit: WarehouseCreditApplication | null;
}

/** 授信有效期状态（V9.67 修订四）：商户发起质押借款前检查——过期需重新完成授信申请 */
export function getCreditValidity(nowMs = Date.now()): CreditValidity {
  const credit = getActiveCredit();
  if (!credit) return { hasCredit: false, withinTerm: false, expiresAt: null, remainingDays: 0, credit: null };
  const expiresAt = getCreditExpiry(credit);
  if (!expiresAt) return { hasCredit: true, withinTerm: true, expiresAt: null, remainingDays: Infinity, credit };
  const remainingMs = expiresAt.getTime() - nowMs;
  return {
    hasCredit: true,
    withinTerm: remainingMs > 0,
    expiresAt,
    remainingDays: remainingMs > 0 ? Math.ceil(remainingMs / 86400000) : 0,
    credit,
  };
}

/* ============ 派生谓词（页面按钮显隐/徽章用） ============ */

export function isCreditAwaitingFirstReview(a: WarehouseCreditApplication): boolean {
  return a.status === 'pending_first';
}

export function isCreditAwaitingSecondReview(a: WarehouseCreditApplication): boolean {
  return a.status === 'pending_second';
}

/** 审批中（初审/复核任一阶段）——审批中不可重复提交 */
export function isCreditInReview(a: WarehouseCreditApplication): boolean {
  return a.status === 'pending_first' || a.status === 'pending_second';
}

/* ============ 写操作（状态机校验在数据层，页面按钮显隐用 can()） ============ */

/**
 * 提交授信申请（KYB 弹窗保存时同步调用 / 驳回重提 / 额度调整重申）：
 * 企业三要素从 KYB profile 带入；审批中不可重复提交（返回 null）。
 */
export function submitCreditApplication(input: {
  companyRegion: CreditCompanyRegion;
  contactPerson: string;
  contactPhone: string;
  contactTitle: string;
  regionFiles: CreditRegionFileEntry[];
  expectedAmount?: number;
  /** V9.75 修订二：客户信息及资料清单（提交时归档为 KYB 存档——新用户首申无历史存档） */
  customerSheet?: IssuerCustomerSheet;
}): WarehouseCreditApplication | null {
  // V9.75 修订二：KYB 存档随授信申请归档（原「先 KYB 后授信」前置取消——存档由本函数生成）
  if (input.customerSheet?.hkCompany && input.customerSheet?.mainlandCompany) {
    ensureIssuerProfileFromSheet(input.customerSheet);
  }
  const profile = getWarehouseIssuerProfile();
  if (!profile) return null;
  const latest = getLatestCreditApplication();
  if (latest && isCreditInReview(latest)) return null;
  const record: WarehouseCreditApplication = {
    id: `credit_${Date.now()}`,
    companyName: profile.companyName,
    companyCode: profile.companyCode,
    contactEmail: profile.contactEmail,
    warehouse: '金融机构南通仓',
    merchantId: 'wuxi-merchant@huiyin-warehouse.com',
    companyRegion: input.companyRegion,
    contactPerson: input.contactPerson.trim(),
    contactPhone: input.contactPhone.trim(),
    contactTitle: input.contactTitle.trim(),
    regionFiles: (input.regionFiles ?? []).map((e) => {
      // V9.83 多文件：files 落全部文件；file 保留第一份（旧展示路径兼容）
      const files = (e.files ?? (e.file ? [e.file] : [])).map((f) => ({ ...f }));
      return { key: e.key, file: files[0], files };
    }),
    // 历史口径兼容：financeMaterial 落第一份已传文件，保证旧展示路径（SCF 列表行等）不空
    financeMaterial: (input.regionFiles.find((e) => e.file)?.file ?? { id: `fin_${Date.now()}`, name: '—', uploadedAt: new Date().toISOString(), uploadedBy: '南通仓商户' }) as PledgeExtraMaterialFile,
    extraMaterials: [],
    expectedAmount: input.expectedAmount && input.expectedAmount > 0 ? input.expectedAmount : undefined,
    status: 'pending_first',
    round: latest ? latest.round + 1 : 1,
    submittedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  writeAll([...readAll(), record]);
  return record;
}

/** 授信初审（运营专员）：文件核验 + 核定授信额度/利率/期限（V9.67 修订三三要素）→ 进入待业务主管复核 */
export function firstApproveCredit(
  id: string,
  opts: { creditLimit: number; annualRate?: number; termDays?: number; note?: string },
  operator: ScfOperatorIdentity,
): WarehouseCreditApplication | null {
  const list = readAll();
  const target = list.find((a) => a.id === id);
  if (!target || !isCreditAwaitingFirstReview(target)) return null;
  if (!opts.creditLimit || opts.creditLimit <= 0) return null;
  const record: WarehouseCreditApplication = {
    ...target,
    status: 'pending_second',
    creditLimit: Math.round(opts.creditLimit),
    creditAnnualRate: opts.annualRate && opts.annualRate > 0 ? opts.annualRate : undefined,
    creditTermDays: opts.termDays && opts.termDays > 0 ? Math.round(opts.termDays) : undefined,
    firstReviewedBy: operator.label,
    firstReviewedAt: new Date().toISOString(),
    firstReviewedPosition: operator.position,
    firstReviewNote: opts.note?.trim() || undefined,
    updatedAt: new Date().toISOString(),
  };
  writeAll(list.map((a) => (a.id === id ? record : a)));
  return record;
}

/**
 * 授信复核（业务主管）：强制换人（须与初审岗不同，演示直进豁免）→ 确认或调整额度/利率/期限落 final*，授信生效。
 */
export function secondApproveCredit(
  id: string,
  opts: { finalLimit: number; finalAnnualRate?: number; finalTermDays?: number; note?: string },
  operator: ScfOperatorIdentity,
): WarehouseCreditApplication | null {
  const list = readAll();
  const target = list.find((a) => a.id === id);
  if (!target || !isCreditAwaitingSecondReview(target)) return null;
  if (!opts.finalLimit || opts.finalLimit <= 0) return null;
  if (!canSecondApprove(target.firstReviewedPosition, operator.position)) return null;
  const record: WarehouseCreditApplication = {
    ...target,
    status: 'approved',
    finalLimit: Math.round(opts.finalLimit),
    finalAnnualRate: opts.finalAnnualRate && opts.finalAnnualRate > 0 ? opts.finalAnnualRate : undefined,
    finalTermDays: opts.finalTermDays && opts.finalTermDays > 0 ? Math.round(opts.finalTermDays) : undefined,
    secondReviewedBy: operator.label,
    secondReviewedAt: new Date().toISOString(),
    secondReviewedPosition: operator.position,
    secondReviewNote: opts.note?.trim() || undefined,
    updatedAt: new Date().toISOString(),
  };
  writeAll(list.map((a) => (a.id === id ? record : a)));
  return record;
}

/** 授信驳回（业务线两岗，初审/复核两阶段均可；rejectedStage 区分） */
export function rejectCredit(id: string, reason: string, operator: ScfOperatorIdentity): WarehouseCreditApplication | null {
  const list = readAll();
  const target = list.find((a) => a.id === id);
  if (!target || !isCreditInReview(target)) return null;
  const record: WarehouseCreditApplication = {
    ...target,
    status: 'rejected',
    rejectedStage: target.status === 'pending_second' ? 'second' : 'first',
    rejectReason: reason.trim() || '审核不通过',
    rejectedBy: operator.label,
    rejectedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  writeAll(list.map((a) => (a.id === id ? record : a)));
  return record;
}

/** 清空授信库（演示重置用；下次读取自动回种子） */
export function resetCreditApplications() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem('starrysea_warehouse_credit_application_draft');
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { updatedAt: new Date().toISOString() } }));
}

/** 跨页信号 hook：授信变化时触发重渲染 */
export function useWarehouseCreditSignal(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const handle = () => setVersion((v) => v + 1);
    window.addEventListener(EVENT, handle);
    window.addEventListener('storage', handle);
    return () => {
      window.removeEventListener(EVENT, handle);
      window.removeEventListener('storage', handle);
    };
  }, []);
  return version;
}

// ── 授信申请草稿（V9.76：页面化 + 保存草稿——提交前随时保存，重开页面回填续填） ──

/** 授信申请草稿（页面表单快照；提交成功后自动清除） */
export interface CreditApplicationDraft {
  hkCompany: { companyName: string; registeredCapital: string; registeredAddress: string; foundedAt: string };
  mainlandCompany: { companyName: string; registeredCapital: string; registeredAddress: string; foundedAt: string };
  managementRows: { id: string; group: string; name: string; idNumber: string; shareholdingPercent: string; contact: string; address: string; isController: boolean }[];
  contactPerson: string;
  contactPhone: string;
  contactTitle: string;
  /** 已上传材料（含 dataUrl 小文件快照；V9.83 多文件：files 为该条目全部文件） */
  regionFiles: { key: string; file?: { id: string; name: string; size?: number; dataUrl?: string; uploadedAt: string; uploadedBy?: string }; files?: { id: string; name: string; size?: number; dataUrl?: string; uploadedAt: string; uploadedBy?: string }[] }[];
  expectedAmount: string;
  savedAt: string;
}

const DRAFT_KEY = 'starrysea_warehouse_credit_application_draft';

/** 读取授信申请草稿（无则 null） */
export function getCreditApplicationDraft(): CreditApplicationDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CreditApplicationDraft;
    return parsed && parsed.hkCompany && parsed.mainlandCompany ? parsed : null;
  } catch {
    return null;
  }
}

/** 保存授信申请草稿（页面「保存」按钮调用；广播信号使其他页横幅可提示「有未提交草稿」） */
export function saveCreditApplicationDraft(draft: Omit<CreditApplicationDraft, 'savedAt'>): CreditApplicationDraft {
  const record: CreditApplicationDraft = { ...draft, savedAt: new Date().toISOString() };
  localStorage.setItem(DRAFT_KEY, JSON.stringify(record));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { updatedAt: record.savedAt, kind: 'draft' } }));
  return record;
}

/** 清除草稿（提交成功 / 演示重置时调用） */
export function clearCreditApplicationDraft() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(DRAFT_KEY);
}
