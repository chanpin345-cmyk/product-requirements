'use client';

/**
 * 商户财务对账单（V9.53/V9.54/V9.65/V9.66）——「我的质押」标题栏「财务对账单」：
 * 单 xlsx 四张工作表（仓单汇总 / 质押明细 / 解押明细 / 逾期处置明细），含本金利息、利率、用款计划、
 * 对应商品、状态等全量对账信息（不含数字凭证销毁记录）。
 * V9.65 口径：仅展示已完结款项——质押明细只含已放款记录（releasedHkdap > 0），
 * 解押明细只含已解质押终态记录（settled）；待审批/审批中/已驳回/锁仓失败/解押在途不展示，
 * 与仓单汇总的借款本息合计（getReceiptLoanTotals 同口径）逐行勾稽一致。
 * V9.66 增强：① 解押明细+关联质押单（借款笔级勾稽）；② 导出期间筛选（from/to，质押按放款时间/解押按解押完成时间）；
 * ③ SCF 金融机构侧同口径复用（buildPledgeStatementTables 为共享数据构建层）；④ 敞口维度——汇总+借款状态/在途借款余额/
 * 在途应计利息，质押明细+借款状态/应计利息（按日计提，getPledgeAccruedInterest）；⑤ Sheet④ 逾期处置明细
 * （货权归金融机构仓单的本金回收科目）；⑥ 凭证留痕——质押明细+放款 TxHash、解押明细+还款 TxHash。
 * 数据构建层（buildPledgeStatement*）预览与导出同源；exceljs 通过点击时动态 import
 * 引入——不进首屏 chunk，也避开 SSR 构建图。
 * 金额/数字凭证/占比/天数/利率列写数值 + numFmt（客户可逐列求和勾稽）；日期/状态/商品列字符串化。
 */

import type { WarehouseReceipt } from '@/lib/warehouse-receipts';
import { WAREHOUSE_RECEIPT_STATUS_LABELS } from '@/lib/warehouse-receipts';
import {
  getReceiptLoanTotals, getPledgeAccruedLoanDays, getPledgeAnnualRate, getPledgeFullTermInterest,
  getPledgeAccruedInterest, getPledgeLoanTermDays, getRedemptionDueAmounts, getRedemptionStatusLabel,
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
  /** 逾期处置记录数（V9.66 Sheet④） */
  overdueCount: number;
}

/** 质押审批状态中文标签（导出局部映射——SCF 页为内联三元，无现成导出常量） */
export const PLEDGE_APPROVAL_LABELS: Record<PledgeRecord['approvalStatus'], string> = {
  pending: '待审批',
  approved: '已审批通过',
  rejected: '已驳回',
  cancelled: '已撤销',
};

/** 保税仓锁仓回执状态中文标签（undefined 按既有口径视为已锁仓） */
export const LOCK_STATUS_LABELS: Record<NonNullable<PledgeRecord['lockStatus']>, string> = {
  pending: '待保税仓锁仓',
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

/** 仓单已质押/可质押数字凭证推导（口径照抄页面卡片 pledge-pool/page.tsx） */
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
export const SUMMARY_HEADERS = ['仓单号', '仓单名称', '归属商家', '仓库', '仓单价值（USDC）', '仓单状态', '借款状态', '质押单数', '借款本金合计（USDC）', '借款利息合计（USDC）', '在途借款余额（USDC）', '在途应计利息（USDC）', '已质押数字凭证', '可质押数字凭证'];
export const PLEDGE_HEADERS = ['质押单号', '仓单号', '借款状态', '核定金额（USDC）', '已放款本金（USDC）', '年化利率（%）', '借款周期（天）', '合同周期利息（USDC）', '应计利息（USDC）', '放款时间', '放款 TxHash', '锁定商品'];
export const REDEMPTION_HEADERS = ['解押单号', '仓单号', '关联质押单', '解押数字凭证', '解押状态', '本金（USDC）', '利息（USDC）', '本息合计（USDC）', '最晚还款日期', '还款时间', '回款确认时间', '还款 TxHash', '解押商品'];
export const OVERDUE_HEADERS = ['仓单号', '仓单名称', '归属商家', '仓库', '处置时间', '处置说明', '关联质押单', '关联解押单', '已放款本金（USDC）', '货权归属'];

/** 仓单借款状态判定（V9.66）：活跃质押链状态 = 在途借款（计息中），其余 = 已结清/无借款 */
const ACTIVE_PLEDGE_STATES = ['pledged', 'approved', 'transferred', 'accruing', 'partially_redeemed', 're_pledged'];

/** 单仓单在途借款敞口：活跃质押链下当前/最近一次质押记录的已放款本金，减去部分解押已结清数字凭证占比折算本金 */
function outstandingLoanOf(state: WarehouseTokenizationState, nowMs: number): { principal: number; accruedInterest: number } {
  if (!ACTIVE_PLEDGE_STATES.includes(state.pledgeStatus)) return { principal: 0, accruedInterest: 0 };
  // 取该仓单最新一笔已放款质押记录（活跃状态对应最近一次借款）
  const released = [...state.pledgeHistory].filter((p) => p.releasedHkdap > 0).sort((a, b) => (b.releasedAt ?? b.approvedAt ?? b.startedAt).localeCompare(a.releasedAt ?? a.approvedAt ?? a.startedAt));
  const latest = released[0];
  if (!latest) return { principal: 0, accruedInterest: 0 };
  // 部分解押：已解押数字凭证占比折算已结清本金
  const settledShare = state.redemptionHistory
    .filter((r) => r.approvalStatus === 'settled' && (!r.pledgeId || r.pledgeId === latest.id))
    .reduce((sum, r) => sum + r.redeemedValueShare, 0);
  const principal = Math.max(0, latest.releasedHkdap * (1 - Math.min(1, settledShare / 100)));
  // 在途应计利息：按日计提（放款日 → 今日，封顶借款周期）× 在途本金折算
  const fullAccrued = getPledgeAccruedInterest(latest, latest.releasedHkdap, nowMs);
  const accruedInterest = latest.releasedHkdap > 0 ? Math.round(fullAccrued * (principal / latest.releasedHkdap) * 100) / 100 : 0;
  return { principal, accruedInterest };
}

/** 单笔质押借款状态：仓单处于活跃质押链 = 计息中，否则已结清（仅已放款记录参与判定） */
function pledgeLoanStateOf(state: WarehouseTokenizationState, pledgeId: string): string {
  return ACTIVE_PLEDGE_STATES.includes(state.pledgeStatus) ? '计息中' : '已结清';
}

/** 三张对账表的行数据（预览弹窗与 Excel 导出共用同一份，保证勾稽一致） */
export function buildPledgeStatementTables(entries: PledgeStatementEntry[], now: Date = new Date(), dateRange?: { from: string; to: string }): StatementTable[] {
  const fromMs = dateRange?.from ? new Date(`${dateRange.from}T00:00:00`).getTime() : null;
  const toMs = dateRange?.to ? new Date(`${dateRange.to}T23:59:59.999`).getTime() : null;
  /** 期间过滤（V9.66）：以记录的完结时间锚定——质押=放款时间，解押=解质押完成时间；无日期范围时不过滤 */
  const inRange = (iso?: string | null) => {
    if (fromMs === null && toMs === null) return true;
    if (!iso) return false;
    const ms = new Date(iso).getTime();
    if (Number.isNaN(ms)) return false;
    if (fromMs !== null && ms < fromMs) return false;
    if (toMs !== null && ms > toMs) return false;
    return true;
  };

  /* —— Sheet① 仓单汇总 —— */
  const summaryRows: StatementCell[][] = entries.map(({ receipt, state }) => {
    const totals = getReceiptLoanTotals(state);
    const { pledgedAmount, availableAmount } = tokenSplitOf(state);
    const { principal: outstanding, accruedInterest } = outstandingLoanOf(state, now.getTime());
    const loanState = totals.loanCount === 0 ? '无借款' : ACTIVE_PLEDGE_STATES.includes(state.pledgeStatus) ? '计息中' : '已结清';
    return [
      receipt.receiptNo,
      receipt.name,
      receipt.ownerCompany,
      receipt.warehouse,
      { value: receipt.totalValue, numFmt: '#,##0.00' },
      WAREHOUSE_RECEIPT_STATUS_LABELS[receipt.status],
      loanState,
      { value: totals.loanCount, numFmt: '0' },
      { value: totals.totalPrincipal, numFmt: '#,##0.00' },
      { value: totals.totalInterest, numFmt: '#,##0.00' },
      { value: outstanding, numFmt: '#,##0.00' },
      { value: accruedInterest, numFmt: '#,##0.00' },
      { value: pledgedAmount, numFmt: '0.####' },
      { value: availableAmount, numFmt: '0.####' },
    ];
  });

  /* —— Sheet② 质押明细（V9.65 已完结口径：仅已放款记录，在途/驳回/锁仓失败不展示；V9.66 +借款状态/应计利息/放款 TxHash） —— */
  const pledgeRows: StatementCell[][] = entries.flatMap(({ state }) =>
    state.pledgeHistory
      .filter((p) => p.releasedHkdap > 0 && inRange(p.releasedAt ?? p.approvedAt ?? p.startedAt))
      .map((p) => [
        p.id,
        p.receiptNo,
        pledgeLoanStateOf(state, p.id),
        p.approvedAmount > 0 ? { value: p.approvedAmount, numFmt: '#,##0.00' } : '—',
        { value: p.releasedHkdap, numFmt: '#,##0.00' },
        { value: getPledgeAnnualRate(p), numFmt: '0.00' },
        { value: getPledgeLoanTermDays(p), numFmt: '0' },
        { value: getPledgeFullTermInterest(p), numFmt: '#,##0.00' },
        { value: getPledgeAccruedInterest(p, p.releasedHkdap, now.getTime()), numFmt: '#,##0.00' },
        formatDateTime(p.releasedAt),
        p.transferTxHash ?? '—',
        joinItems(p.lockedItems),
      ]),
  );

  /* —— Sheet③ 解押明细（V9.65 已完结口径：仅已解质押终态；V9.66 +关联质押单/还款 TxHash） —— */
  const redemptionRows: StatementCell[][] = entries.flatMap(({ state }) =>
    state.redemptionHistory
      .filter((r) => r.approvalStatus === 'settled' && inRange(r.settledAt))
      .map((r) => {
        const due = getRedemptionDueAmounts(r);
        return [
          r.id,
          r.receiptNo,
          r.pledgeId ?? '—',
          { value: r.redeemedTokenAmount, numFmt: '0.####' },
          getRedemptionStatusLabel(r.approvalStatus),
          { value: due.principal, numFmt: '#,##0.00' },
          { value: due.interest, numFmt: '#,##0.00' },
          { value: due.total, numFmt: '#,##0.00' },
          r.latestRepayDate ?? '—',
          formatDateTime(r.repaidAt),
          formatDateTime(r.settledAt),
          r.repayTxHash ?? '—',
          joinItems(r.unlockedItems),
        ];
      }),
  );

  /* —— Sheet④ 逾期处置明细（V9.66）：货权已归金融机构的处置记录——本金回收与处置损失财务科目 —— */
  /* V9.110：+关联质押单/关联解押单——逾期数据归属到具体借款与还款申请（已放款质押单为逾期借款源；解押单按 pledgeId 指向归属） */
  const overdueRows: StatementCell[][] = entries
    .filter(({ state }) => state.ownership === 'held_by_huiyin')
    .map(({ receipt, state }) => {
      const totals = getReceiptLoanTotals(state);
      // 关联质押单：该仓单全部已放款质押记录（单号+放款本金，多笔顿号拼接）
      const relatedPledges = state.pledgeHistory
        .filter((p) => p.releasedHkdap > 0)
        .map((p) => `${p.id}（${p.releasedHkdap.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}）`);
      const relatedPledgeText = relatedPledges.length ? relatedPledges.join('、') : '—';
      // 关联解押单：解押记录 pledgeId 指向该仓单已放款质押单的申请（无则 —，逾期处置前一般无解押）
      const relatedRedemptions = state.redemptionHistory
        .filter((r) => r.pledgeId && state.pledgeHistory.some((p) => p.id === r.pledgeId && p.releasedHkdap > 0))
        .map((r) => r.id);
      const relatedRedemptionText = relatedRedemptions.length ? relatedRedemptions.join('、') : '—';
      // V9.123 处置说明区分三规则：解押单逾期处置（规则②③ 按协议处置）与主质押单到期处置口径不同
      const redemptionDisposal = state.redemptionHistory.find((r) => r.overdueDisposition === 'disposal');
      const disposalNote = redemptionDisposal
        ? `解押单逾期处置（${redemptionDisposal.overdueDispositionNote || '还款日期在质押单有效期外，逾期未还按协议处置'}）`
        : '到期未赎回 · 货权归金融机构';
      return [
        receipt.receiptNo,
        receipt.name,
        receipt.ownerCompany,
        receipt.warehouse,
        state.transferredAt ? formatDateTime(state.transferredAt) : '—',
        state.transferredToAddress ? `数字凭证已转移至金融机构接收地址（${state.transferredToAddress.slice(0, 10)}…）· ${disposalNote}` : disposalNote,
        relatedPledgeText,
        relatedRedemptionText,
        { value: totals.totalPrincipal, numFmt: '#,##0.00' },
        '金融机构',
      ];
    });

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

  // 仓单汇总：4 仓单价值 / 7 质押单数 / 8 本金合计 / 9 利息合计 / 10 在途余额 / 11 在途应计利息
  const summaryTotal = mkTotal(SUMMARY_HEADERS, summaryRows, { 4: '#,##0.00', 7: '0', 8: '#,##0.00', 9: '#,##0.00', 10: '#,##0.00', 11: '#,##0.00' });
  // 质押明细：2 质押数字凭证 / 8 核定金额 / 9 已放款本金 / 12 用款计划金额 / 15 合同周期利息 / 16 应计利息
  const pledgeTotal = mkTotal(PLEDGE_HEADERS, pledgeRows, { 3: '#,##0.00', 4: '#,##0.00', 7: '#,##0.00', 8: '#,##0.00' });
  // 解押明细：3 解押数字凭证 / 6 本金 / 7 利息 / 8 本息合计
  const redemptionTotal = mkTotal(REDEMPTION_HEADERS, redemptionRows, { 3: '0.####', 6: '#,##0.00', 7: '#,##0.00', 8: '#,##0.00' });
  // 逾期处置：6 已放款本金
  const overdueTotal = mkTotal(OVERDUE_HEADERS, overdueRows, { 8: '#,##0.00' });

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
    {
      key: 'overdue',
      title: '逾期处置明细',
      headers: OVERDUE_HEADERS,
      rows: overdueRows,
      totalRow: overdueTotal,
    },
  ];
}

/** 各表建议列宽（exceljs width 单位，中文字符按 2 估算） */
const SHEET_WIDTHS: Record<string, number[]> = {
  summary: [22, 18, 26, 12, 14, 14, 10, 10, 16, 16, 16, 16, 12, 12],
  pledge: [18, 22, 10, 14, 14, 10, 11, 15, 14, 17, 40, 30],
  redemption: [18, 22, 18, 10, 22, 12, 12, 14, 14, 17, 17, 40, 30],
  overdue: [22, 18, 26, 12, 17, 44, 34, 22, 16, 10],
};

/**
 * 生成并触发下载商户财务对账单（.xlsx，四张工作表；V9.65 起仅含已完结款项，V9.66 起支持导出期间）。
 * 仅在客户端点击时调用（内部动态 import('exceljs')）。
 * entries 为空时抛 Error，由调用方 toast。
 */
export async function exportPledgeStatement(
  entries: PledgeStatementEntry[],
  operator?: { name?: string },
  now: Date = new Date(),
  dateRange?: { from: string; to: string },
): Promise<PledgeStatementResult> {
  if (entries.length === 0) {
    throw new Error('当前范围内没有可导出的仓单');
  }
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Starrysea 数字化凭证平台';
  wb.created = now;

  const fileName = `财务对账单_${formatStamp(now)}.xlsx`;
  const operatorName = operator?.name || '无锡仓商户';
  const tables = buildPledgeStatementTables(entries, now, dateRange);
  const rangeLabel = dateRange?.from || dateRange?.to ? ` · 导出期间：${dateRange.from || '起始'} ~ ${dateRange.to || '今日'}` : ' · 导出期间：全部历史';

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
    infoCell.value = `导出时间：${formatDateTime(now.toISOString())} · 导出人：${operatorName}${rangeLabel} · 本表 ${table.rows.length} 行`;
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
    // V9.82：合计栏移除（预览与 Excel 同口径——仅数据行）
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

  const [summary, pledge, redemption, overdue] = tables;
  return {
    fileName,
    receiptCount: summary.rows.length,
    pledgeCount: pledge.rows.length,
    redemptionCount: redemption.rows.length,
    overdueCount: overdue.rows.length,
  };
}
