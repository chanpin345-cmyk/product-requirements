'use client';

/**
 * 平台管理后台 · B 端运营数据看板聚合层（V9.132）
 * 从授信（warehouse-credit-application）与仓单质押（warehouse-tokenization）数据源聚合：
 * 指标卡 / 近 30 天授信申请趋势 / 最近动态 / 机构维度汇总。纯读函数，页面用 signal hook 触发重渲。
 * 注意：本文件 import 业务库（credit/tokenization），故白名单层必须独立（admin-whitelist.ts）避免 scf-roles 循环依赖。
 */

import {
  getCreditApplications,
  type CreditApplicationStatus,
} from './warehouse-credit-application';
import { getAllReceiptsWithState, getCreditOccupiedAmount } from './warehouse-tokenization';
import { getAdminWhitelist, type WhitelistEntry } from './admin-whitelist';

/* ─────────────────── 机构筛选（V9.138 看板支持查看指定金融机构数据） ─────────────────── */

/** 机构筛选维度：不传/'all' = 全部机构；传 warehouse 名 = 仅看该机构（授信/质押按 warehouse 字段过滤） */
export type AdminOrgFilter = 'all' | string;

/** 可选机构列表（授信申请 + 仓单质押的 warehouse 并集，按字母排序） */
export function getAdminOrgOptions(): string[] {
  const set = new Set<string>();
  for (const app of getCreditApplications()) {
    if (app.warehouse) set.add(app.warehouse);
  }
  for (const { receipt } of getAllReceiptsWithState()) {
    if (receipt.warehouse) set.add(receipt.warehouse);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'));
}

/* ─────────────────── 指标卡 ─────────────────── */

export interface AdminCreditStats {
  /** 全部申请条数（多轮次每条记录都计） */
  total: number;
  /** 在审（初审/复核） */
  inReview: number;
  /** 已授信（生效） */
  approved: number;
  /** 已驳回 */
  rejected: number;
  /** 生效授信总额度（Σ finalLimit，approved 且 finalLimit>0） */
  totalApprovedLimit: number;
}

export interface AdminOrgStats {
  /** 运营机构数（白名单 active 条目按 belongLabel 去重） */
  operationOrgs: number;
  /** 保税仓数（同上） */
  bondedWarehouses: number;
  /** active 白名单条目总数 */
  totalActive: number;
}

export interface AdminPledgeStats {
  /** approved 质押笔数（全历史） */
  pledgeCount: number;
  /** 在押金额（与授信占用同口径：pledged/approved/accruing/partially_redeemed/re_pledged 的 approvedAmount 合计） */
  pledgedAmount: number;
}

export interface AdminDashboardStats {
  credit: AdminCreditStats;
  orgs: AdminOrgStats;
  pledge: AdminPledgeStats;
}

const IN_REVIEW_STATUSES: CreditApplicationStatus[] = ['pending_first', 'pending_second'];

/** 看板指标卡聚合（orgFilter：'all'=全部机构，指定 warehouse 名=仅看该机构） */
export function getAdminDashboardStats(orgFilter: AdminOrgFilter = 'all'): AdminDashboardStats {
  const allApps = getCreditApplications().slice().sort((a, b) => (b.submittedAt ?? '').localeCompare(a.submittedAt ?? ''));
  const apps = orgFilter !== 'all' ? allApps.filter((a) => a.warehouse === orgFilter) : allApps;
  const total = apps.length;
  const inReview = apps.filter((a) => IN_REVIEW_STATUSES.includes(a.status)).length;
  const approved = apps.filter((a) => a.status === 'approved').length;
  const rejected = apps.filter((a) => a.status === 'rejected').length;
  const totalApprovedLimit = apps
    .filter((a) => a.status === 'approved' && (a.finalLimit ?? 0) > 0)
    .reduce((sum, a) => sum + (a.finalLimit ?? 0), 0);

  // 机构统计：白名单 active 条目按 belongLabel 去重
  const whitelist: WhitelistEntry[] = getAdminWhitelist();
  const activeEntries = whitelist.filter((e) => e.status === 'active');
  const operationOrgs = new Set(activeEntries.filter((e) => e.orgType === 'operation_org').map((e) => e.belongLabel)).size;
  const bondedWarehouses = new Set(activeEntries.filter((e) => e.orgType === 'bonded_warehouse').map((e) => e.belongLabel)).size;

  // 质押统计：全历史 approved 质押笔数 + 在押金额（与授信占用同口径；orgFilter 按 warehouse 过滤）
  const allRows = getAllReceiptsWithState();
  const rows = orgFilter !== 'all' ? allRows.filter(({ receipt }) => receipt.warehouse === orgFilter) : allRows;
  let pledgeCount = 0;
  for (const { state } of rows) {
    pledgeCount += state.pledgeHistory.filter((p) => p.approvalStatus === 'approved').length;
  }
  // 在押金额：全部口径复用 getCreditOccupiedAmount；指定机构时按过滤后的 rows 自行聚合（同口径状态过滤）
  const pledgedAmount = orgFilter !== 'all'
    ? rows.reduce((sum, { state }) => {
        if (!state.pledge || !['pledged', 'approved', 'accruing', 'partially_redeemed', 're_pledged'].includes(state.pledgeStatus)) return sum;
        return sum + (state.pledge.approvedAmount || 0);
      }, 0)
    : getCreditOccupiedAmount();

  return {
    credit: { total, inReview, approved, rejected, totalApprovedLimit },
    orgs: { operationOrgs, bondedWarehouses, totalActive: activeEntries.length },
    pledge: { pledgeCount, pledgedAmount },
  };
}

/* ─────────────────── 近 30 天授信申请趋势 ─────────────────── */

export interface AdminTrendPoint {
  /** 'YYYY-MM-DD'（本地时区） */
  date: string;
  /** 'M/D' 展示标签 */
  label: string;
  count: number;
}

/** 近 N 天授信申请趋势（完整日期数组，空数据也有全 0 轴；orgFilter 按 warehouse 过滤） */
export function getAdminCreditTrend(days = 30, orgFilter: AdminOrgFilter = 'all'): AdminTrendPoint[] {
  const allApps = getCreditApplications();
  const apps = orgFilter !== 'all' ? allApps.filter((a) => a.warehouse === orgFilter) : allApps;
  const byDate = new Map<string, number>();
  for (const app of apps) {
    const ts = app.submittedAt ? new Date(app.submittedAt).getTime() : NaN;
    if (!Number.isFinite(ts)) continue;
    const d = new Date(ts);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    byDate.set(key, (byDate.get(key) ?? 0) + 1);
  }
  const today = new Date();
  const points: AdminTrendPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    points.push({ date: key, label: `${d.getMonth() + 1}/${d.getDate()}`, count: byDate.get(key) ?? 0 });
  }
  return points;
}

/* ─────────────────── 最近动态 ─────────────────── */

export type AdminActivityKind =
  | 'credit_submit' | 'credit_first_approved' | 'credit_second_approved' | 'credit_rejected'
  | 'pledge_submitted' | 'pledge_approved';

export interface AdminActivity {
  id: string;
  kind: AdminActivityKind;
  title: string;
  detail: string;
  actor?: string;
  at: string;
}

const ACTIVITY_META: Record<AdminActivityKind, { color: string; label: string }> = {
  credit_submit: { color: 'bg-blue-500', label: '授信申请' },
  credit_first_approved: { color: 'bg-violet-500', label: '授信初审' },
  credit_second_approved: { color: 'bg-emerald-500', label: '授信生效' },
  credit_rejected: { color: 'bg-red-500', label: '授信驳回' },
  pledge_submitted: { color: 'bg-slate-500', label: '质押提交' },
  pledge_approved: { color: 'bg-emerald-500', label: '质押审批' },
};

export function adminActivityMeta(kind: AdminActivityKind): { color: string; label: string } {
  return ACTIVITY_META[kind];
}

/** 最近动态（授信 4 类事件 + 质押 2 类事件，按时间降序；orgFilter 按 warehouse 过滤） */
export function getAdminRecentActivities(limit = 10, orgFilter: AdminOrgFilter = 'all'): AdminActivity[] {
  const activities: AdminActivity[] = [];
  const allApps = getCreditApplications();
  const creditApps = orgFilter !== 'all' ? allApps.filter((a) => a.warehouse === orgFilter) : allApps;
  for (const app of creditApps) {
    const company = app.companyName || app.contactEmail || app.id;
    if (app.submittedAt) {
      activities.push({
        id: `credit:submit:${app.id}:${app.round}`,
        kind: 'credit_submit',
        title: `${company} 提交授信申请`,
        detail: `第 ${app.round} 轮${app.expectedAmount ? ` · 期望额度 ${(app.expectedAmount).toLocaleString('zh-CN')} USDC` : ''}`,
        at: app.submittedAt,
      });
    }
    if (app.firstReviewedAt) {
      activities.push({
        id: `credit:first:${app.id}:${app.round}`,
        kind: 'credit_first_approved',
        title: `${company} 授信申请完成初审`,
        detail: `第 ${app.round} 轮${app.creditLimit ? ` · 核定 ${(app.creditLimit).toLocaleString('zh-CN')} USDC` : ''}`,
        actor: app.firstReviewedBy,
        at: app.firstReviewedAt,
      });
    }
    if (app.secondReviewedAt && app.status === 'approved') {
      activities.push({
        id: `credit:second:${app.id}:${app.round}`,
        kind: 'credit_second_approved',
        title: `${company} 授信生效`,
        detail: `第 ${app.round} 轮 · 生效额度 ${(app.finalLimit ?? 0).toLocaleString('zh-CN')} USDC${app.finalAnnualRate ? ` · ${app.finalAnnualRate}% 年化` : ''}`,
        actor: app.secondReviewedBy,
        at: app.secondReviewedAt,
      });
    }
    if (app.rejectedAt) {
      activities.push({
        id: `credit:reject:${app.id}:${app.round}`,
        kind: 'credit_rejected',
        title: `${company} 授信申请被驳回`,
        detail: `第 ${app.round} 轮 · ${app.rejectReason || '（无驳回原因留痕）'}`,
        actor: app.rejectedBy,
        at: app.rejectedAt,
      });
    }
  }

  const allRowsForActivity = getAllReceiptsWithState();
  const activityRows = orgFilter !== 'all' ? allRowsForActivity.filter(({ receipt }) => receipt.warehouse === orgFilter) : allRowsForActivity;
  for (const { receipt, state } of activityRows) {
    for (const p of state.pledgeHistory) {
      if (p.startedAt) {
        activities.push({
          id: `pledge:submit:${p.id}`,
          kind: 'pledge_submitted',
          title: `仓单 ${receipt.receiptNo} 质押申请提交`,
          detail: `${receipt.name || ''} · 核定金额 ${(p.approvedAmount ?? 0).toLocaleString('zh-CN')} USDC`,
          at: p.startedAt,
        });
      }
      if (p.approvedAt) {
        activities.push({
          id: `pledge:approve:${p.id}`,
          kind: 'pledge_approved',
          title: `仓单 ${receipt.receiptNo} 质押审批通过`,
          detail: `${receipt.name || ''} · 核定 ${(p.approvedAmount ?? 0).toLocaleString('zh-CN')} USDC`,
          actor: p.approvedBy,
          at: p.approvedAt,
        });
      }
    }
  }

  return activities.sort((a, b) => (b.at ?? '').localeCompare(a.at ?? '')).slice(0, limit);
}

/* ─────────────────── 机构维度汇总表 ─────────────────── */

export interface AdminOrgSummaryRow {
  /** 归属机构/仓（credit.warehouse 与 receipt.warehouse 取并集，零填充） */
  warehouse: string;
  creditTotal: number;
  creditApproved: number;
  approvedLimit: number;
  pledgeCount: number;
  pledgedAmount: number;
}

/** 机构维度汇总（按 warehouse 字段分组；orgFilter 指定机构时仅返回该机构行） */
export function getAdminOrgSummary(orgFilter: AdminOrgFilter = 'all'): AdminOrgSummaryRow[] {
  const rows = new Map<string, AdminOrgSummaryRow>();
  const ensure = (warehouse: string): AdminOrgSummaryRow => {
    let row = rows.get(warehouse);
    if (!row) {
      row = { warehouse, creditTotal: 0, creditApproved: 0, approvedLimit: 0, pledgeCount: 0, pledgedAmount: 0 };
      rows.set(warehouse, row);
    }
    return row;
  };

  const allApps = getCreditApplications();
  const creditApps = orgFilter !== 'all' ? allApps.filter((a) => a.warehouse === orgFilter) : allApps;
  for (const app of creditApps) {
    const row = ensure(app.warehouse || '未标注机构');
    row.creditTotal += 1;
    if (app.status === 'approved') {
      row.creditApproved += 1;
      row.approvedLimit += app.finalLimit ?? 0;
    }
  }

  const allRowsForSummary = getAllReceiptsWithState();
  const summaryRows = orgFilter !== 'all' ? allRowsForSummary.filter(({ receipt }) => receipt.warehouse === orgFilter) : allRowsForSummary;
  for (const { receipt, state } of summaryRows) {
    for (const p of state.pledgeHistory) {
      if (p.approvalStatus !== 'approved') continue;
      const row = ensure(receipt.warehouse || '未标注机构');
      row.pledgeCount += 1;
      row.pledgedAmount += p.approvedAmount ?? 0;
    }
  }

  // 额度大的排前（指定机构时自然只有 1 行）
  return Array.from(rows.values()).sort((a, b) => (b.approvedLimit + b.pledgedAmount) - (a.approvedLimit + a.pledgedAmount));
}

/* ─────────────────── 白名单只读（直接复用 admin-whitelist，无循环依赖） ─────────────────── */

// ensureAdminWhitelistEntries 已由顶部 import 的 getAdminWhitelist 承担（类型 WhitelistEntry 同源）。
