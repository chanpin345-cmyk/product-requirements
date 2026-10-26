'use client';

/**
 * 商户质押对账单导出（V9.53）——「我的质押」标题栏「下载对账单」：
 * 单 xlsx 三张工作表（仓单汇总 / 质押明细 / 解押明细），含本金利息、利率、用款计划、
 * 对应商品、状态等全量对账信息（不含代币销毁记录）。
 * exceljs 通过点击时动态 import 引入——不进首屏 chunk，也避开 SSR 构建图。
 * 金额/代币/占比/天数/利率列写数值 + numFmt（客户可逐列求和勾稽）；日期/状态/商品列字符串化。
 */

import type { WarehouseReceipt } from '@/lib/warehouse-receipts';
import { WAREHOUSE_RECEIPT_STATUS_LABELS } from '@/lib/warehouse-receipts';
import {
  getReceiptLoanTotals, getPledgeAccruedLoanDays, getPledgeAnnualRate, getPledgeFullTermInterest,
  getPledgeLoanTermDays, getRedemptionDueAmounts, getRedemptionStatusLabel,
  type PledgeRecord, type RedemptionRecord, type WarehouseTokenizationState,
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
const PLEDGE_APPROVAL_LABELS: Record<PledgeRecord['approvalStatus'], string> = {
  pending: '待审批',
  approved: '已审批通过',
  rejected: '已驳回',
};

/** 仓库锁仓回执状态中文标签（undefined 按既有口径视为已锁仓） */
const LOCK_STATUS_LABELS: Record<NonNullable<PledgeRecord['lockStatus']>, string> = {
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

/**
 * 生成并触发下载商户质押对账单（.xlsx，三张工作表）。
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

  const fileName = `质押对账单_${formatStamp(now)}.xlsx`;
  const operatorName = operator?.name || '无锡仓商户';
  const infoLine = (rowCount: number) =>
    `导出时间：${formatDateTime(now.toISOString())} · 导出人：${operatorName} · 本表 ${rowCount} 行`;

  /** 通用 Sheet 骨架：A1 合并标题 + A2 合并信息行 + 第 3 行表头（加粗灰底）+ 冻结 + autoFilter */
  const buildSheet = (name: string, title: string, headers: string[], widths: number[], rowCount: number) => {
    const sheet = wb.addWorksheet(name);
    const lastCol = String.fromCharCode(64 + headers.length);
    sheet.mergeCells(`A1:${lastCol}1`);
    sheet.mergeCells(`A2:${lastCol}2`);
    const titleCell = sheet.getCell('A1');
    titleCell.value = title;
    titleCell.font = { bold: true, size: 14 };
    titleCell.alignment = { vertical: 'middle' };
    const infoCell = sheet.getCell('A2');
    infoCell.value = infoLine(rowCount);
    infoCell.font = { size: 10, color: { argb: 'FF6B7280' } };
    infoCell.alignment = { vertical: 'middle' };
    const headerRow = sheet.getRow(3);
    headers.forEach((h, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = h;
      cell.font = { bold: true };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3F4F6' } };
      cell.alignment = { vertical: 'middle' };
    });
    headerRow.height = 20;
    sheet.columns = widths.map((w) => ({ width: w }));
    sheet.views = [{ state: 'frozen', ySplit: 3 }];
    sheet.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: headers.length } };
    return sheet;
  };

  /* ============ Sheet① 仓单汇总（每张仓单一行） ============ */
  const summarySheet = buildSheet(
    '仓单汇总',
    '质押对账单 — 仓单汇总',
    ['仓单号', '仓单名称', '归属商家', '仓库', '仓单价值（USDC）', '仓单状态', '质押单数', '借款本金合计（USDC）', '借款利息合计（USDC）', '已质押代币', '可质押代币'],
    [22, 18, 26, 12, 14, 16, 10, 16, 16, 12, 12],
    entries.length,
  );
  for (const { receipt, state } of entries) {
    const totals = getReceiptLoanTotals(state);
    // 已质押/可质押代币（口径照抄页面卡片 pledge-pool/page.tsx）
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
    summarySheet.addRow([
      receipt.receiptNo,
      receipt.name,
      receipt.ownerCompany,
      receipt.warehouse,
      { value: receipt.totalValue, numFmt: '#,##0.00' },
      WAREHOUSE_RECEIPT_STATUS_LABELS[receipt.status],
      { value: state.pledgeHistory.length, numFmt: '0' },
      { value: totals.totalPrincipal, numFmt: '#,##0.00' },
      { value: totals.totalInterest, numFmt: '#,##0.00' },
      { value: pledgedAmount, numFmt: '0.####' },
      { value: availableAmount, numFmt: '0.####' },
    ]);
  }

  /* ============ Sheet② 质押明细（每笔质押单一行 · 全部历史含驳回/锁仓失败） ============ */
  const pledgeRows = entries.flatMap(({ state }) => state.pledgeHistory);
  const pledgeSheet = buildSheet(
    '质押明细',
    '质押对账单 — 质押明细',
    ['质押单号', '仓单号', '质押代币', '价值占比（%）', '质押率（%）', '审批状态', '锁仓状态', '核定金额（USDC）', '已放款本金（USDC）', '年化利率（%）', '借款周期（天）', '用款计划期望日期', '用款计划金额（USDC）', '用款天数', '全周期利息（USDC）', '申请时间', '审批时间', '放款时间', '锁定商品'],
    [18, 22, 10, 11, 9, 12, 12, 14, 14, 10, 11, 16, 14, 9, 14, 17, 17, 17, 30],
    pledgeRows.length,
  );
  for (const p of pledgeRows) {
    pledgeSheet.addRow([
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
    ]);
  }

  /* ============ Sheet③ 解押明细（每笔解押单一行 · 全部记录） ============ */
  const redemptionRows = entries.flatMap(({ state }) => state.redemptionHistory);
  const redemptionSheet = buildSheet(
    '解押明细',
    '质押对账单 — 解押明细',
    ['解押单号', '仓单号', '解押代币', '价值占比（%）', '解押状态', '本金（USDC）', '利息（USDC）', '本息合计（USDC）', '金额口径', '期望还款日期', '最晚还款日期', '还款时间', '回款确认时间', '解押商品'],
    [18, 22, 10, 11, 24, 12, 12, 14, 10, 14, 14, 17, 17, 30],
    redemptionRows.length,
  );
  for (const r of redemptionRows) {
    const due = getRedemptionDueAmounts(r);
    redemptionSheet.addRow([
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
    ]);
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

  return {
    fileName,
    receiptCount: entries.length,
    pledgeCount: pledgeRows.length,
    redemptionCount: redemptionRows.length,
  };
}

/** RedemptionRecord 仅用于类型引用（避免未使用告警的显式类型入口） */
export type { RedemptionRecord };
