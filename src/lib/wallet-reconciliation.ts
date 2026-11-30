'use client';

/**
 * 钱包财务对账数据层（V9.135）
 * 三个钱包账户（merchant 商户 / huiyin 金融机构 / starrysea 平台）的资金进出对账：
 * 收支汇总（总流入/总流出/净额 + 按业务类型分列小计）+ 逐笔明细（时间/类型/方向/金额/对手方/TxHash/关联单号）
 * + 筛选（时间范围 + 业务类型 + 币种）+ CSV 导出。
 *
 * 业务类型按转账记录 note 关键字分类（platform-fees getMerchantFeeQuota 同款先例）：
 * 质押放款（in/out 含「质押放款」）、解押还款（含「解押还款」）、解押返还 / 驳回释放返还（RWA 凭证返还）、
 * 债权凭证铸造（含「债权收益权凭证铸造」）、数字凭证入池（含「数字凭证入池」）、钱包转账（其余）。
 * 服务费（serviceFee）/ gas（gasFee）/ 账户管理费（accountFee）单列——严禁混同（两笔名目铁律）。
 */

import { getMpcWalletAccount, type WalletAccountKind, type WalletTransferRecord } from './mpc-wallet';

/** 业务科目（对账分类） */
export type ReconciliationCategory =
  | 'loan_disburse'      // 质押放款
  | 'repayment'          // 解押还款（商户转出侧）
  | 'merchant_repayment' // 商户还款（金融机构/平台收款侧）
  | 'release_return'     // 解押/驳回返还（RWA 凭证）
  | 'general_transfer';  // 钱包转账（一般）

export const RECONCILIATION_CATEGORY_LABELS: Record<ReconciliationCategory, string> = {
  loan_disburse: '质押放款',
  repayment: '解押还款',
  merchant_repayment: '商户还款',
  release_return: '解押/驳回返还',
  general_transfer: '钱包转账',
};

/** 科目色点（汇总卡/明细行） */
export const RECONCILIATION_CATEGORY_COLORS: Record<ReconciliationCategory, string> = {
  loan_disburse: 'bg-emerald-500',
  repayment: 'bg-blue-500',
  merchant_repayment: 'bg-teal-500',
  release_return: 'bg-amber-500',
  general_transfer: 'bg-slate-400',
};

/** note 关键字 → 科目（顺序敏感：先具体后一般） */
const CATEGORY_RULES: { keywords: string[]; category: ReconciliationCategory }[] = [
  { keywords: ['质押放款'], category: 'loan_disburse' },
  { keywords: ['商户还款'], category: 'merchant_repayment' },
  { keywords: ['解押还款'], category: 'repayment' },
  { keywords: ['解押返还', '驳回释放返还'], category: 'release_return' },
];

/**
 * 非资金流水（V9.136 修订二）：凭证类流转（债权收益权凭证铸造/数字凭证入池等，RWA 凭证而非 USDC 资金）
 * 不属于财务对账口径——从明细中排除。
 */
const NON_FUND_KEYWORDS = ['债权收益权凭证铸造', '数字凭证入池'];

function isNonFundRecord(record: WalletTransferRecord): boolean {
  const note = record.note ?? '';
  return NON_FUND_KEYWORDS.some((k) => note.includes(k));
}

export function classifyTransfer(record: WalletTransferRecord): ReconciliationCategory {
  const note = record.note ?? '';
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((k) => note.includes(k))) return rule.category;
  }
  return 'general_transfer';
}

export interface ReconciliationEntry {
  /** 原始记录 id */
  id: string;
  at: string;
  direction: 'in' | 'out';
  category: ReconciliationCategory;
  categoryLabel: string;
  symbol: string;
  /** 主金额（正向数值，方向由 direction 表达） */
  amount: number;
  counterpartyLabel?: string;
  counterpartyAddress: string;
  txHash: string;
  note?: string;
  /** 附加费用（与主金额分开核算） */
  gasFee: number;
  serviceFee: number;
  serviceFeeNote?: string;
  accountFee: number;
  /**USDC 计价金额（非 USDC 币种按演示汇率折算；金额列以 USDC 口径汇总） */
  usdcValue: number;
}

export interface ReconciliationSummary {
  totalIn: number;
  totalOut: number;
  net: number;
  /** 科目小计（USDC 计价）：流入/流出 */
  byCategory: { category: ReconciliationCategory; label: string; color: string; in: number; out: number; count: number }[];
}

export interface ReconciliationFilter {
  /** 时间范围起（ISO 或 ''，''=不限） */
  from?: string;
  /** 时间范围止（ISO 或 ''，''=不限） */
  to?: string;
  /** 快捷档位：today/week/month/all/custom——页面维护，数据层只收 from/to */
  categories?: ReconciliationCategory[];
  symbol?: string;
  direction?: 'all' | 'in' | 'out';
}

function toUsdcValue(record: WalletTransferRecord, rateTable: Record<string, number>): number {
  if (record.symbol === 'USDC') return record.amount;
  const rate = rateTable[record.symbol];
  if (rate && rate > 0) return record.amount * rate;
  return record.amount;
}

/** 对账明细（按时间倒序） */
export function getReconciliationEntries(kind: WalletAccountKind, filter?: ReconciliationFilter): ReconciliationEntry[] {
  const account = getMpcWalletAccount(kind);
  if (!account) return [];
  const rateTable = getDemoRateTable();
  const fromTs = filter?.from ? new Date(filter.from).getTime() : null;
  const toTs = filter?.to ? new Date(filter.to).getTime() : null;

  const entries: ReconciliationEntry[] = account.transfers
    .filter((r) => !isNonFundRecord(r))
    .map((r) => ({
    id: r.id,
    at: r.at,
    direction: r.direction,
    category: classifyTransfer(r),
    categoryLabel: RECONCILIATION_CATEGORY_LABELS[classifyTransfer(r)],
    symbol: r.symbol,
    amount: r.amount,
    counterpartyLabel: r.counterpartyLabel,
    counterpartyAddress: r.counterpartyAddress,
    txHash: r.txHash,
    note: r.note,
    gasFee: r.gasFee ?? 0,
    serviceFee: r.serviceFee ?? 0,
    serviceFeeNote: r.serviceFeeNote,
    accountFee: r.accountFee ?? 0,
    usdcValue: toUsdcValue(r, rateTable),
  }));

  let result = entries;
  if (fromTs !== null || toTs !== null) {
    result = result.filter((e) => {
      const ts = new Date(e.at).getTime();
      if (!Number.isFinite(ts)) return false;
      if (fromTs !== null && ts < fromTs) return false;
      if (toTs !== null && ts > toTs) return false;
      return true;
    });
  }
  if (filter?.categories && filter.categories.length > 0) {
    result = result.filter((e) => filter.categories!.includes(e.category));
  }
  if (filter?.symbol) {
    result = result.filter((e) => e.symbol === filter.symbol);
  }
  if (filter?.direction && filter.direction !== 'all') {
    result = result.filter((e) => e.direction === filter.direction);
  }
  return result.sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''));
}

/** 收支汇总（基于明细口径） */
export function getReconciliationSummary(entries: ReconciliationEntry[]): ReconciliationSummary {
  let totalIn = 0;
  let totalOut = 0;
  const catMap = new Map<ReconciliationCategory, { in: number; out: number; count: number }>();
  for (const e of entries) {
    const value = e.usdcValue;
    if (e.direction === 'in') totalIn += value;
    else totalOut += value;
    const bucket = catMap.get(e.category) ?? { in: 0, out: 0, count: 0 };
    if (e.direction === 'in') bucket.in += value;
    else bucket.out += value;
    bucket.count += 1;
    catMap.set(e.category, bucket);
  }
  const byCategory = (Object.keys(RECONCILIATION_CATEGORY_LABELS) as ReconciliationCategory[])
    .filter((c) => catMap.has(c))
    .map((c) => ({
      category: c,
      label: RECONCILIATION_CATEGORY_LABELS[c],
      color: RECONCILIATION_CATEGORY_COLORS[c],
      in: catMap.get(c)!.in,
      out: catMap.get(c)!.out,
      count: catMap.get(c)!.count,
    }));
  return { totalIn, totalOut, net: totalIn - totalOut, byCategory };
}

/** 演示汇率表（mpc-wallet DEMO_USDC_RATES；避免直接 import 内部常量而复制口径——symbol→USDC） */
function getDemoRateTable(): Record<string, number> {
  // USDC=1；其余币种按 mpc-wallet 的演示汇率表（若未来开放导出可替换）
  return { USDC: 1, RWA: 1, HKDAP: 1, USDT: 1 };
}

/** CSV 导出（BOM 头兼容 Excel；与 custody 导出口径一致） */
export function buildReconciliationCsv(kind: WalletAccountKind, entries: ReconciliationEntry[]): string {
  const label = kind === 'merchant' ? '商户钱包' : kind === 'huiyin' ? '金融机构钱包' : 'Starrysea 平台钱包';
  const header = ['时间', '方向', '业务科目', '币种', '金额', 'USDC计价', '对手方', '对手方地址', '关联备注', '链上gas费', '平台服务费', '服务费说明', '账户管理费', 'TxHash'];
  const esc = (v: string | number | undefined) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = entries.map((e) => [
    new Date(e.at).toLocaleString('zh-CN'),
    e.direction === 'in' ? '流入' : '流出',
    e.categoryLabel,
    e.symbol,
    e.amount,
    e.usdcValue.toFixed(4),
    e.counterpartyLabel ?? '',
    e.counterpartyAddress,
    e.note ?? '',
    e.gasFee,
    e.serviceFee,
    e.serviceFeeNote ?? '',
    e.accountFee,
    e.txHash,
  ].map(esc).join(','));
  return `﻿${label} · 财务对账明细（导出时间 ${new Date().toLocaleString('zh-CN')}，共 ${entries.length} 笔）\n${header.join(',')}\n${rows.join('\n')}`;
}
