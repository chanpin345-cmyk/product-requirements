'use client';

/**
 * 商户财务对账单（V9.53/V9.54/V9.65）——「我的质押」标题栏「财务对账单」：
 * 单 xlsx 三张工作表（仓单汇总 / 质押明细 / 解押明细），含本金利息、利率、用款计划、
 * 对应商品、状态等全量对账信息（不含代币销毁记录）。
 * V9.65 口径：仅展示已完结款项——质押明细只含已放款记录（releasedHkdap > 0），
 * 解押明细只含已解质押终态记录（settled）；待审批/审批中/已驳回/锁仓失败/解押在途不展示，
 * 与仓单汇总的借款本息合计（getReceiptLoanTotals 同口径）逐行勾稽一致。
 * 数据构建层（buildPledgeStatement*）预览与导出同源；exceljs 通过点击时动态 import
 * 引入——不进首屏 chunk，也避开 SSR 构建图。
 * 金额/代币/占比/天数/利率列写数值 + numFmt（客户可逐列求和勾稽）；日期/状态/商品列字符串化。
 */

import type { WarehouseReceipt } from '@/lib/warehouse-receipts';
import { WAREHOUSE_RECEIPT_STATUS_LABELS } from '@/lib/warehouse-receipts';
import {
  getReceiptLoanTotals, getPledgeAccruedLoanDays, getPledgeAnnualRate, getPledgeFullTermInterest,
  getPledgeLoanTermDays, getRedemptionDueAmounts, getRedemptionStatusLabel,
  type PledgeRecord, type WarehouseTokenizationState,
} from '@/lib/warehouse-tokenization';

export interface PledgeStatementEntry {
  receipt: WarehouseReceipt;
  state: WarehouseTokenizationState;
}

export interface PledgeStatementResult {
  fileName: string;
  receiptCount: number;
  pledgeCount: number;
  redemptionCount: number;
}

/** 质押审批状态中文标签（导出局部映射——SCF 页为内联三元，无现成导出常量） */
export const PLEDGE_APPROVAL_LABELS: Record<PledgeRecord['approvalStatus'], string> = {
  pending: '待审批',
  approved: '已审批通过',
  rejected: '已驳回',
};

/** 仓库锁仓回执状态中文标签（undefined 按既有口径视为已锁仓） */
export const LOCK_STATUS_LABELS: Record<NonNullable<PledgeRecord['lockStatus']>, string> = {
  pending: '待仓库锁仓',
  locked: '已锁仓',
  failed: '锁仓失败',
};

const pad2 = (n: number) => String(n).padStart(2, '0');

/** ISO → 'YYYY-MM-DD HH:mm'（无值返回 —） */
function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function formatStamp(d: Date): string {
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}_${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
}

/** 商品明细拼接（沿用页面品类 chips 口径：名称×数量单位、顿号分隔） */
function joinItems(items: { itemName: string; quantity: number; unit: string }[]): string {
  return items.length ? items.map((li) => `${li.itemName}×${li.quantity}${li.unit}`).join('、') : '—';
}

/* ============ 数据构建层（预览与导出同源） ============ */

/** 单元格值：数值列带 numFmt，字符串列直接写 */
export type StatementCell = string | { value: number; numFmt: string };

export interface StatementTable {
  key: string;
  title: string;
  headers: string[];
  rows: StatementCell[][];
  /** 合计行（V9.56）：与 rows 同列数；数值列求和、文本列标「合计」，末尾跟随预览/Excel 渲染 */
  totalRow?: StatementCell[];
}

/** 仓单已质押/可质押代币推导（口径照抄页面卡片 pledge-pool/page.tsx） */
function tokenSplitOf(state: WarehouseTokenizationState): { pledgedAmount: number; availableAmount: number } {
  const mintedAmount = state.mintDelivery?.mintedAmount ?? 1;
  const settledRedeemed = state.redemptionHistory
    .filter((r) => r.approvalStatus === 'settled')
    .reduce((sum, r) => sum + r.redeemedTokenAmount, 0);
  const activePledge = ['pledged', 'approved', 'transferred', 'accruing'].includes(state.pledgeStatus);
  const pledgedAmount = activePledge
    ? Math.max(0, state.pledge?.tokenAmount ?? mintedAmount)
    : state.pledgeStatus === 'partially_redeemed'
      ? Math.max(0, mintedAmount - settledRedeemed)
      : 0;
  const burnedOrHeld = state.pledgeStatus === 'burned' || state.ownership === 'held_by_huiyin';
  const availableAmount = burnedOrHeld ? 0 : Math.max(0, mintedAmount - pledgedAmount);
  return { pledgedAmount, availableAmount };
}

/** 三表表头（数据构建与合计行共用） */
export const SUMMARY_HEADERS = ['仓单号', '仓单名称', '归属商家', '仓库', '仓单价值（USDC）', '仓单状态', '质押单数', '借款本金合计（USDC）', '借款利息合计（USDC）', '已质押代币', '可质押代币'];
export const PLEDGE_HEADERS = ['质押单号', '仓单号', '质押代币', '价值占比（%）', '质押率（%）', '审批状态', '锁仓状态', '核定金额（USDC）', '已放款本金（USDC）', '年化利率（%）', '借款周期（天）', '用款计划期望日期', '用款计划金额（USDC）', '用款天数', '全周期利息（USDC）', '申请时间', '审批时间', '放款时间', '锁定商品'];
export const REDEMPTION_HEADERS = ['解押单号', '仓单号', '解押代币', '价值占比（%）', '解押状态', '本金（USDC）', '利息（USDC）', '本息合计（USDC）', '金额口径', '期望还款日期', '最晚还款日期', '还款时间', '回款确认时间', '解押商品'];

/** 三张对账表的行数据（预览弹窗与 Excel 导出共用同一份，保证勾稽一致） */
export function buildPledgeStatementTables(entries: PledgeStatementEntry[], now: Date = new Date()): StatementTable[] {
  /* —— Sheet① 仓单汇总 —— */
  const summaryRows: StatementCell[][] = entries.map(({ receipt, state }) => {
    const totals = getReceiptLoanTotals(state);
    const { pledgedAmount, availableAmount } = tokenSplitOf(state);
    return [
      receipt.receiptNo,
      receipt.name,
      receipt.ownerCompany,
      receipt.warehouse,
      { value: receipt.totalValue, numFmt: '#,##0.00' },
      WAREHOUSE_RECEIPT_STATUS_LABELS[receipt.status],
      { value: totals.loanCount, numFmt: '0' },
      { value: totals.totalPrincipal, numFmt: '#,##0.00' },
      { value: totals.totalInterest, numFmt: '#,##0.00' },
      { value: pledgedAmount, numFmt: '0.####' },
      { value: availableAmount, numFmt: '0.####' },
    ];
  });

  /* —— Sheet② 质押明细（V9.65 已完结口径：仅已放款记录，在途/驳回/锁仓失败不展示） —— */
  const pledgeRows: StatementCell[][] = entries.flatMap(({ state }) =>
    state.pledgeHistory.filter((p) => p.releasedHkdap > 0).map((p) => [
      p.id,
      p.receiptNo,
      { value: p.tokenAmount, numFmt: '0.####' },
      { value: p.valueShare, numFmt: '0.0000' },
      { value: p.pledgeRate, numFmt: '0.00' },
      PLEDGE_APPROVAL_LABELS[p.approvalStatus],
      LOCK_STATUS_LABELS[p.lockStatus ?? 'locked'],
      p.approvedAmount > 0 ? { value: p.approvedAmount, numFmt: '#,##0.00' } : '—',
      { value: p.releasedHkdap, numFmt: '#,##0.00' },
      { value: getPledgeAnnualRate(p), numFmt: '0.00' },
      { value: getPledgeLoanTermDays(p), numFmt: '0' },
      p.requestedFundDate ?? '—',
      p.requestedFundAmount ? { value: p.requestedFundAmount, numFmt: '#,##0.00' } : '—',
      { value: getPledgeAccruedLoanDays(p, now.getTime()), numFmt: '0' },
      { value: getPledgeFullTermInterest(p), numFmt: '#,##0.00' },
      formatDateTime(p.startedAt),
      formatDateTime(p.approvedAt),
      formatDateTime(p.releasedAt),
      joinItems(p.lockedItems),
    ]),
  );

  /* —— Sheet③ 解押明细（V9.65 已完结口径：仅已解质押终态，核算/还款/回款在途不展示） —— */
  const redemptionRows: StatementCell[][] = entries.flatMap(({ state }) =>
    state.redemptionHistory.filter((r) => r.approvalStatus === 'settled').map((r) => {
      const due = getRedemptionDueAmounts(r);
      return [
        r.id,
        r.receiptNo,
        { value: r.redeemedTokenAmount, numFmt: '0.####' },
        { value: r.redeemedValueShare, numFmt: '0.0000' },
        getRedemptionStatusLabel(r.approvalStatus),
        { value: due.principal, numFmt: '#,##0.00' },
        { value: due.interest, numFmt: '#,##0.00' },
        { value: due.total, numFmt: '#,##0.00' },
        due.isApproved ? '汇银核定' : '系统预估',
        r.requestedRepayDate ?? '—',
        r.latestRepayDate ?? '—',
        formatDateTime(r.repaidAt),
        formatDateTime(r.settledAt),
        joinItems(r.unlockedItems),
      ];
    }),
  );

  /* —— 合计行（V9.56）：首列「合计」，数值列求和保持 numFmt，其余留空 —— */
  const sumBy = (rows: StatementCell[][], idx: number) =>
    rows.reduce((sum, row) => {
      const cell = row[idx];
      return sum + (typeof cell === 'object' ? cell.value : 0);
    }, 0);
  const mkTotal = (headers: string[], rows: StatementCell[][], sumCols: Record<number, string>): StatementCell[] | undefined =>
    rows.length === 0
      ? undefined
      : headers.map((_, i) => {
          if (i === 0) return '合计';
          const numFmt = sumCols[i];
          if (numFmt) return { value: sumBy(rows, i), numFmt };
          return '';
        });

  // 仓单汇总：5 仓单价值 / 6 质押单数 / 7 本金合计 / 8 利息合计
  const summaryTotal = mkTotal(SUMMARY_HEADERS, summaryRows, { 4: '#,##0.00', 6: '0', 7: '#,##0.00', 8: '#,##0.00' });
  // 质押明细：2 质押代币 / 7 核定金额 / 8 已放款本金 / 12 用款计划金额 / 14 全周期利息
  const pledgeTotal = mkTotal(PLEDGE_HEADERS, pledgeRows, { 2: '0.####', 7: '#,##0.00', 8: '#,##0.00', 12: '#,##0.00', 14: '#,##0.00' });
  // 解押明细：2 解押代币 / 5 本金 / 6 利息 / 7 本息合计
  const redemptionTotal = mkTotal(REDEMPTION_HEADERS, redemptionRows, { 2: '0.####', 5: '#,##0.00', 6: '#,##0.00', 7: '#,##0.00' });

  return [
    {
      key: 'summary',
      title: '仓单汇总',
      headers: SUMMARY_HEADERS,
      rows: summaryRows,
      totalRow: summaryTotal,
    },
    {
      key: 'pledge',
      title: '质押明细',
      headers: PLEDGE_HEADERS,
      rows: pledgeRows,
      totalRow: pledgeTotal,
    },
    {
      key: 'redemption',
      title: '解押明细',
      headers: REDEMPTION_HEADERS,
      rows: redemptionRows,
      totalRow: redemptionTotal,
    },
  ];
}

/** 各表建议列宽（exceljs width 单位，中文字符按 2 估算） */
const SHEET_WIDTHS: Record<string, number[]> = {
  summary: [22, 18, 26, 12, 14, 16, 10, 16, 16, 12, 12],
  pledge: [18, 22, 10, 11, 9, 12, 12, 14, 14, 10, 11, 16, 14, 9, 14, 17, 17, 17, 30],
  redemption: [18, 22, 10, 11, 24, 12, 12, 14, 10, 14, 14, 17, 17, 30],
};

/**
 * 生成并触发下载商户财务对账单（.xlsx，三张工作表；V9.65 起仅含已完结款项）。
 * 仅在客户端点击时调用（内部动态 import('exceljs')）。
 * entries 为空时抛 Error，由调用方 toast。
 */
export async function exportPledgeStatement(
  entries: PledgeStatementEntry[],
  operator?: { name?: string },
  now: Date = new Date(),
): Promise<PledgeStatementResult> {
  if (entries.length === 0) {
    throw new Error('当前范围内没有可导出的仓单');
  }
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Starrysea RWA 平台';
  wb.created = now;

  const fileName = `财务对账单_${formatStamp(now)}.xlsx`;
  const operatorName = operator?.name || '无锡仓商户';
  const tables = buildPledgeStatementTables(entries, now);

  for (const table of tables) {
    const widths = SHEET_WIDTHS[table.key] ?? table.headers.map(() => 14);
    const sheet = wb.addWorksheet(table.title);
    const lastCol = String.fromCharCode(64 + table.headers.length);
    sheet.mergeCells(`A1:${lastCol}1`);
    sheet.mergeCells(`A2:${lastCol}2`);
    const titleCell = sheet.getCell('A1');
    titleCell.value = `财务对账单 — ${table.title}`;
    titleCell.font = { bold: true, size: 14 };
    titleCell.alignment = { vertical: 'middle' };
    const infoCell = sheet.getCell('A2');
    infoCell.value = `导出时间：${formatDateTime(now.toISOString())} · 导出人：${operatorName} · 本表 ${table.rows.length} 行`;
    infoCell.font = { size: 10, color: { argb: 'FF6B7280' } };
    infoCell.alignment = { vertical: 'middle' };
    const headerRow = sheet.getRow(3);
    table.headers.forEach((h, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = h;
      cell.font = { bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
      cell.alignment = { vertical: 'middle' };
    });
    headerRow.height = 20;
    sheet.columns = widths.map((w) => ({ width: w }));
    sheet.views = [{ state: 'frozen', ySplit: 3 }];
    sheet.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: table.headers.length } };
    for (const row of table.rows) {
      sheet.addRow(row);
    }
    // V9.56 合计行：加粗 + 顶部细边框，与数据行区分
    if (table.totalRow) {
      const totalRow = sheet.addRow(table.totalRow);
      totalRow.font = { bold: true };
      totalRow.eachCell((cell) => {
        cell.border = { top: { style: 'thin', color: { argb: 'FF9CA3AF' } } };
      });
    }
  }

  // 序列化与下载（Blob 下载完整版先例：fundraising-wallets/page.tsx）
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  const [summary, pledge, redemption] = tables;
  return {
    fileName,
    receiptCount: summary.rows.length,
    pledgeCount: pledge.rows.length,
    redemptionCount: redemption.rows.length,
  };
}
