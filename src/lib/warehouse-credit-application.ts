'use client';

/**
 * 企业预授信申请数据层（V9.58）——KYB 弹窗授信申请区提交，汇银后台双人复核：
 * 业务线：运营专员初审（核定授信额度）→ 业务主管复核（确认/调整，finalLimit 生效）；
 * 驳回后企业可修改资料重新提交（round 递增）。
 * 仿 warehouse-issuer-profile 模式：localStorage + 自定义事件跨页广播；
 * 不运行时依赖 warehouse-tokenization（仅 type import），占用/剩余额度计算在 tokenization 侧。
 */

import { useEffect, useState } from 'react';
import { canSecondApprove, type ScfOperatorIdentity, type ScfRole as ScfOperatorRole } from './scf-roles';
import type { PledgeExtraMaterialFile } from './warehouse-tokenization';
import { getWarehouseIssuerProfile } from './warehouse-issuer-profile';

export type CreditApplicationStatus = 'pending_first' | 'pending_second' | 'approved' | 'rejected';

export interface WarehouseCreditApplication {
  id: string;
  /** 企业三要素（KYB 提交时自动带入） */
  companyName: string;
  companyCode: string;
  contactEmail: string;
  /** 财务资料（必传单份：审计报告/财报/纳税证明等） */
  financeMaterial: PledgeExtraMaterialFile;
  /** 其他补充资料（选传可多份） */
  extraMaterials: PledgeExtraMaterialFile[];
  /** 期望授信额度（USDC，选填参考值） */
  expectedAmount?: number;
  status: CreditApplicationStatus;
  /** 初审核定授信额度（初审通过落，复核前的建议值） */
  creditLimit?: number;
  /** 复核确认生效额度（approved 落；>0 才计为生效授信——质押审批硬约束上限） */
  finalLimit?: number;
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

const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();

/** 演示种子：授信库空时惰性播种一条已授信记录（保证质押初审演示链路可跑） */
function buildSeedApplications(): WarehouseCreditApplication[] {
  return [
    {
      id: 'credit_seed_001',
      companyName: '无锡德汇贸易有限公司',
      companyCode: '91320200MA1DEH28X7',
      contactEmail: 'finance@dehui-trade.com',
      financeMaterial: { id: 'fin_seed_1', name: '2025年度审计报告.pdf', size: 1_824_768, uploadedAt: daysAgo(30), uploadedBy: '无锡仓商户' },
      extraMaterials: [
        { id: 'fin_seed_2', name: '纳税信用A级证明_2025.pdf', size: 512_400, uploadedAt: daysAgo(30), uploadedBy: '无锡仓商户' },
      ],
      expectedAmount: 2_000_000,
      status: 'approved',
      creditLimit: 2_000_000,
      finalLimit: 2_000_000,
      firstReviewedBy: '运营专员',
      firstReviewedAt: daysAgo(29),
      firstReviewedPosition: 'ops_specialist',
      secondReviewedBy: '业务主管',
      secondReviewedAt: daysAgo(28),
      secondReviewedPosition: 'biz_supervisor',
      round: 1,
      submittedAt: daysAgo(30),
      updatedAt: daysAgo(28),
    },
  ];
}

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
  return readAll();
}

/** 写入授信演示种子（演示重置时显式调用——保证质押审批演示链路可跑：无生效授信则初审被硬约束拦截） */
export function seedCreditApplications() {
  if (typeof window === 'undefined') return;
  if (localStorage.getItem(STORAGE_KEY)) return; // 已有数据不覆盖
  writeAll(buildSeedApplications());
}

/** 最新一条申请（任何状态） */
export function getLatestCreditApplication(): WarehouseCreditApplication | null {
  const list = getCreditApplications();
  return list.length > 0 ? list[list.length - 1] : null;
}

/** 当前生效授信：最新 status==='approved' 且 finalLimit > 0 */
export function getActiveCredit(): WarehouseCreditApplication | null {
  const latest = getLatestCreditApplication();
  return latest && latest.status === 'approved' && (latest.finalLimit ?? 0) > 0 ? latest : null;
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
  financeMaterial: PledgeExtraMaterialFile;
  extraMaterials: PledgeExtraMaterialFile[];
  expectedAmount?: number;
}): WarehouseCreditApplication | null {
  const profile = getWarehouseIssuerProfile();
  if (!profile) return null;
  const latest = getLatestCreditApplication();
  if (latest && isCreditInReview(latest)) return null;
  const record: WarehouseCreditApplication = {
    id: `credit_${Date.now()}`,
    companyName: profile.companyName,
    companyCode: profile.companyCode,
    contactEmail: profile.contactEmail,
    financeMaterial: { ...input.financeMaterial },
    extraMaterials: (input.extraMaterials ?? []).map((f) => ({ ...f })),
    expectedAmount: input.expectedAmount && input.expectedAmount > 0 ? input.expectedAmount : undefined,
    status: 'pending_first',
    round: latest ? latest.round + 1 : 1,
    submittedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  writeAll([...readAll(), record]);
  return record;
}

/** 授信初审（运营专员）：财务资料核验 + 核定授信额度 → 进入待业务主管复核 */
export function firstApproveCredit(
  id: string,
  opts: { creditLimit: number; note?: string },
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
 * 授信复核（业务主管）：强制换人（须与初审岗不同，演示直进豁免）→ 确认或调整额度落 finalLimit，授信生效。
 */
export function secondApproveCredit(
  id: string,
  opts: { finalLimit: number; note?: string },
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
