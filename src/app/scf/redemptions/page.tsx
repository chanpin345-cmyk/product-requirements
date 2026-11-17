'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  ChevronDown, ChevronRight, FileText, Loader2, Unlock, Warehouse as WarehouseIcon, ArrowLeftRight, Wallet,
  Landmark, RefreshCcw, ShieldCheck, CheckCircle2, XCircle, CalendarClock, Search, Gavel,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useScfPermission, getScfOperator } from '@/lib/scf-roles';
import { recordCustodyInstruction } from '@/lib/custody-ledger';
import { usePledgePoolConfigSignal } from '@/lib/pledge-pool-config';
import { getHkdapReceiveAddress, useMpcWalletSignal } from '@/lib/mpc-wallet';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getAllReceiptsWithState, reviewRedemption, secondReviewRedemption, isRedemptionAwaitingSecondReview, firstReviewSettlement, confirmSettlement, isRedemptionAwaitingSettleFirstReview, isRedemptionAwaitingSettleConfirm, simulateInstructionFailure, retryInstruction,
  useWarehouseTokenizationSignal, getRedemptionDueAmounts, getPledgeAnnualRate, getPledgeAccruedLoanDays, getPledgeLoanTermDays,
  getItemRemainingShelfDays, formatRemainingShelfDays,
  escalateRejectRedemption,
  evaluateRedemptionOverdueDisposition, executeRedemptionOverdueDisposition, getPledgeMaturityDate,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { ReceiptReviewFilesPanel } from '@/components/warehouse/receipt-review-files';
import { PledgeContractsPanel } from '@/components/warehouse/pledge-contracts-panel';

/** SCF 待审核解押申请行（审批弹窗数据） */
interface ReviewTarget {
  receiptId: string;
  receiptNo: string;
  receiptName: string;
  ownerCompany: string;
  redemptionId: string;
  stateIssuerWallet?: string;
}

/**
 * 申请解押商品明细表（V9.80）：项目目录/批次/效期/剩余效期/解锁数量/报关单价/总估值。
 * 四个审核弹窗共用——核算初审/核算复核/回款初审/回款确认（业务专员→业务主管→财务专员→财务管理岗）均可见商户该笔解押的商品信息。
 */
function RedemptionItemsTable({ items, title = '申请解押明细' }: {
  items: import('@/lib/warehouse-tokenization').ItemSelection[];
  title?: string;
}) {
  /** V9.67 剩余效期计算的时间锚点（组件级挂载快照，防 hydration 不一致） */
  const [nowTs] = useState(() => Date.now());
  return (
    <div className="rounded-lg border border-gray-200 overflow-hidden">
      <div className="px-3 py-2 bg-gray-50 text-xs font-medium text-gray-500">{title}</div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
            <th className="py-2 pr-3 font-medium">项目目录</th>
            <th className="py-2 pr-3 font-medium">批次</th>
            <th className="py-2 pr-3 font-medium">效期</th>
            <th className="py-2 pr-3 font-medium">剩余效期</th>
            <th className="py-2 pr-3 font-medium text-right">解锁数量</th>
            <th className="py-2 pr-3 font-medium text-right">报关单价</th>
            <th className="py-2 font-medium text-right">报关价总估值</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            <tr key={i} className="border-b border-gray-50 last:border-0">
              <td className="py-2 pr-3 text-gray-800">{item.itemName}</td>
              <td className="py-2 pr-3 text-gray-500 font-mono text-xs">{item.batchNo || '—'}</td>
              <td className="py-2 pr-3 text-gray-500">{item.expiryDate}</td>
              <td className="py-2 pr-3 text-xs">
                <span className={(() => { const d = getItemRemainingShelfDays(item.expiryDate, nowTs); return d === null ? 'text-gray-400' : d === 0 ? 'text-red-600 font-medium' : d < 90 ? 'text-amber-600' : 'text-gray-600'; })()}>{formatRemainingShelfDays(item.expiryDate, nowTs)}</span>
              </td>
              <td className="py-2 pr-3 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
              <td className="py-2 pr-3 text-right text-gray-500">{formatReceiptValue(item.unitPrice ?? 0)}</td>
              <td className="py-2 text-right text-emerald-700 font-medium">{formatReceiptValue((item.unitPrice ?? 0) * item.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * 解质押审核（金融机构供应链金融后台）
 * 人工审核流：① 用户提交解押申请（品类/数量 + 期望还款日期）→ ② 金融机构管理员核算审核（核定本息合计 + 最晚还款日期，可驳回）
 * → ③ 用户确认还款 → ④ 金融机构人工确认回款（核对到账金额与来源钱包地址）→ 释放被质押 仓单数字化凭证 + 同步通知保税仓解锁。
 */
export default function ScfRedemptionsPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  // 角色权限（核算与回款分离）：核算审核/驳回→业务管理员；确认回款→财务管理员；演示直进全放行
  const { can, role } = useScfPermission();
  // 池钱包地址（V5.6）：确认回款弹窗展示 USDC接收地址等
  usePledgePoolConfigSignal();
  useMpcWalletSignal();
  const [settleSigning, setSettleSigning] = useState(false);
  const [mounted, setMounted] = useState(false);
  /** V9.67 剩余效期计算的时间锚点（挂载快照，防 hydration 不一致） */
  const [nowTs] = useState(() => Date.now());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** 按仓单筛选（仓单号 / 仓单名称模糊匹配，空 = 全部） */
  const [receiptFilter, setReceiptFilter] = useState('');
  /** 状态筛选 */
  const [statusFilter, setStatusFilter] = useState('all');

  // 核算初审弹窗（V9.74 双人核算：初审提交后关闭，复核由业务主管在列表行「核算复核」按钮打开独立复核弹窗）
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [secondReviewKey, setSecondReviewKey] = useState<{ receiptId: string; redemptionId: string } | null>(null);
  const [secondReviewDialogOpen, setSecondReviewDialogOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);
  const [reviewPrincipal, setReviewPrincipal] = useState('');
  const [reviewInterest, setReviewInterest] = useState('');
  const [secondReviewNote, setSecondReviewNote] = useState('');
  // 挂载时刻快照（Date.now 为不纯函数，渲染期不可直接调用；默认最晚还款日期 = 今天 + 10 天）
  const [defaultReviewDate] = useState(() => new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10));
  const [reviewLatestDate, setReviewLatestDate] = useState(defaultReviewDate);
  const [reviewNote, setReviewNote] = useState('');
  /** 核算弹窗自动计算参考（利率/用款天数取自金融机构审批的借款定价，可人工调整） */
  const [reviewAuto, setReviewAuto] = useState<{ rate: number; days: number; autoInterest: number; released: boolean; capped: boolean; releasedAt?: string; loanTermDays: number } | null>(null);
  // 驳回弹窗
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  // 确认回款弹窗
  const [settleDialogOpen, setSettleDialogOpen] = useState(false);
  // V9.57 回款双审阶段：first=财务专员初审 / confirm=财务管理岗确认
  const [settleStage, setSettleStage] = useState<'first' | 'confirm'>('first');
  const [settleReviewNote, setSettleReviewNote] = useState('');
  // V9.84 回款确认备注（财务管理岗审核意见）
  const [settleConfirmNote, setSettleConfirmNote] = useState('');
  const [settleKey, setSettleKey] = useState<{ receiptId: string; redemptionId: string } | null>(null);
  // V9.123 解押单逾期处置弹窗（approved 态逾期行触发，按三规则判定执行）
  const [overdueKey, setOverdueKey] = useState<{ receiptId: string; redemptionId: string } | null>(null);
  const [overdueDialogOpen, setOverdueDialogOpen] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
  }, [mounted, warehouseSignal]);

  const records = useMemo(() => {
    void warehouseSignal; // 信号版本仅作 memo 刷新触发
    if (!mounted) return [];
    return getAllReceiptsWithState()
      .filter(({ state }) => state.redemptionHistory.length > 0)
      .flatMap(({ receipt, state }) =>
        state.redemptionHistory.map((r) => ({ receipt, state, redemption: r })),
      )
      .sort((a, b) => new Date(b.redemption.redeemedAt).getTime() - new Date(a.redemption.redeemedAt).getTime());
  }, [mounted, warehouseSignal]);

  const findRecord = useCallback((key: { receiptId: string; redemptionId: string } | null) =>
    key ? records.find((r) => r.receipt.id === key.receiptId && r.redemption.id === key.redemptionId) || null : null,
  [records]);

  const settleSelected = useMemo(() => findRecord(settleKey), [findRecord, settleKey]);

  const filteredRecords = useMemo(() => {
    const q = receiptFilter.trim().toLowerCase();
    return records.filter(({ receipt, redemption }) => {
      const matchQ = !q || redemption.receiptNo.toLowerCase().includes(q) || redemption.receiptName.toLowerCase().includes(q) || redemption.id.toLowerCase().includes(q) || receipt.ownerCompany.toLowerCase().includes(q);
      if (!matchQ) return false;
      if (statusFilter === 'all') return true;
      const a = redemption.approvalStatus;
      switch (statusFilter) {
        case 'pending_review': return a === 'pending_review';
        case 'approved': return a === 'approved';
        case 'rejected': return a === 'rejected';
        case 'repaid': return a === 'repaid';
        case 'awaiting_unlock': return a === 'awaiting_unlock';
        case 'settled': return a === 'settled';
        default: return true;
      }
    });
  }, [records, receiptFilter, statusFilter]);

  /** 待审核申请数（页头提示） */
  const pendingReviewCount = useMemo(
    () => records.filter(({ redemption }) => redemption.approvalStatus === 'pending_review').length,
    [records],
  );
  /** 待确认回款数 */
  const pendingSettleCount = useMemo(
    () => records.filter(({ redemption }) => redemption.approvalStatus === 'repaid').length,
    [records],
  );

  /* ============ 核算审核 ============ */
  const openReviewDialog = (t: ReviewTarget) => {
    const entry = records.find((r) => r.receipt.id === t.receiptId && r.redemption.id === t.redemptionId);
    if (!entry) return;
    setReviewTarget(t);
    setReviewDialogOpen(true);
    // 金额由业务管理员人工核算填写：本金预填事实数据（已放款本金按解押占比折算），
    // 利息预填自动计算值（按金融机构审批年化利率 × 实际用款天数按日计提），业务管理员可按实际计息口径人工调整
    const facts = getRedemptionDueAmounts(entry.redemption);
    const pledge = entry.state.pledge;
    const rate = pledge ? getPledgeAnnualRate(pledge) : 8.5;
    const days = pledge ? getPledgeAccruedLoanDays(pledge) : 0;
    const released = (pledge?.releasedHkdap ?? 0) > 0;
    const autoInterest = Math.round(facts.principal * (rate / 100) * (days / 365) * 100) / 100;
    setReviewAuto({
      rate,
      days,
      autoInterest,
      released,
      capped: released && pledge ? days >= getPledgeLoanTermDays(pledge) : false,
      releasedAt: pledge?.releasedAt,
      loanTermDays: pledge ? getPledgeLoanTermDays(pledge) : 0,
    });
    setReviewPrincipal(String(facts.principal));
    setReviewInterest(String(autoInterest));
    setReviewLatestDate(defaultReviewDate);
    // V9.110 演示预填：核算初审备注拟真文案
    setReviewNote('按实际计息天数核算，本息与还款计划一致');
  };

  // 核定本息合计 = 本金 + 利息（自动计算，业务管理员只核定本金与利息两项）
  const principalNum = Number(reviewPrincipal) || 0;
  const interestNum = Number(reviewInterest) || 0;
  const totalNum = Math.round((principalNum + interestNum) * 100) / 100;

  const handleApprove = async () => {
    if (!reviewTarget) return;
    if (totalNum <= 0) {
      toast.error('请填写核定的本金与利息（合计自动计算）');
      return;
    }
    if (!reviewLatestDate) {
      toast.error('请选择最晚还款日期');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 800));
      reviewRedemption(reviewTarget.receiptId, reviewTarget.redemptionId, {
        approved: true,
        principal: principalNum,
        interest: interestNum,
        total: totalNum,
        latestRepayDate: reviewLatestDate,
        note: reviewNote.trim() || undefined,
      }, getScfOperator());
      toast.success('核算初审通过 · 待业务主管复核', {
        description: `${reviewTarget.receiptNo} 核定本息 ${formatReceiptValue(totalNum)} · 最晚还款日期 ${reviewLatestDate} · 业务主管复核确认后用户按核定金额还款`,
      });
      // 初审提交后关闭弹窗——复核由业务主管在列表行「核算复核」按钮打开（对齐质押审批双审交互）
      setReviewDialogOpen(false);
      setReviewTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  // V9.74 核算复核（业务主管）：强制换人（数据层校验），确认核定结果 → approved
  const handleSecondReview = async () => {
    if (!secondReviewKey) return;
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      const result = secondReviewRedemption(secondReviewKey.receiptId, secondReviewKey.redemptionId, { note: secondReviewNote.trim() || undefined }, getScfOperator());
      if (!result) {
        toast.error('复核失败', { description: '复核人须与初审岗不同岗位（演示直进可代岗），或该记录状态已变更' });
        return;
      }
      const entry = records.find((r) => r.receipt.id === secondReviewKey.receiptId && r.redemption.id === secondReviewKey.redemptionId);
      toast.success('核算复核通过 · 已通知用户确认还款', {
        description: `${entry?.receipt.receiptNo ?? ''} 核定本息 ${formatReceiptValue(entry?.redemption.approvedTotalAmount ?? 0)} · 最晚还款日期 ${entry?.redemption.latestRepayDate || '—'} · 初审 ${entry?.redemption.reviewedBy ?? ''} / 复核 ${getScfOperator().label}`,
      });
      setSecondReviewDialogOpen(false);
      setSecondReviewKey(null);
    } finally {
      setSubmitting(false);
    }
  };

  /** V9.79 逐级驳回对象提示（按驳回岗判定——数据层 escalateRejectRedemption 同口径） */
  const redeemRejectToHint = (() => {
    const target = (() => {
      if (reviewTarget) {
        const entry = records.find((r) => r.receipt.id === reviewTarget.receiptId && r.redemption.id === reviewTarget.redemptionId);
        if (entry) return entry.redemption;
      }
      if (settleKey) {
        const entry = records.find((r) => r.receipt.id === settleKey.receiptId && r.redemption.id === settleKey.redemptionId);
        if (entry) return entry.redemption;
      }
      return null;
    })();
    if (!target) return '';
    if (isRedemptionAwaitingSettleConfirm(target)) return '驳回后退回财务专员（回款初审）重审';
    if (isRedemptionAwaitingSettleFirstReview(target)) return '驳回后退回业务主管（核算复核）重审';
    if (target.approvalStatus === 'pending_second_review') return '驳回后退回运营专员（核算初审）重审';
    return '驳回后发行方可修改并重新提交';
  })();

  const handleReject = async () => {
    // V9.81 修订五：回款初审/确认弹窗从卡片打开时只写 settleKey（reviewTarget 仅核算弹窗使用）——
    // 驳回目标按 reviewTarget ?? settleKey 取，否则该两弹窗的「驳回退回重审」静默无效
    const rejectTarget = reviewTarget ?? (settleKey ? { receiptId: settleKey.receiptId, redemptionId: settleKey.redemptionId } : null);
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      toast.error('请填写驳回理由');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      // V9.79 四级逐级驳回：按驳回岗判定退回对象（回款确认→回款初审 / 回款初审→核算复核 / 核算复核→核算初审 / 核算初审→商户终驳回）
      const result = escalateRejectRedemption(rejectTarget.receiptId, rejectTarget.redemptionId, { reason: rejectReason.trim() }, getScfOperator());
      if (!result) {
        toast.error('驳回失败', { description: '该记录状态已变更，请刷新后重试' });
        return;
      }
      const record = result.redemptionHistory.find((r) => r.id === rejectTarget.redemptionId);
      const toLabel = { fin_specialist: '财务专员（回款初审）重审', biz_supervisor: '业务主管（核算复核）重审', ops_specialist: '运营专员（核算初审）重审', merchant: '发行方（终驳回，可修改后重新提交)' }[record?.rejectedToRole ?? 'merchant'];
      toast.warning('已驳回并退回重审', {
        description: `${record?.receiptNo || ''} 退回 ${toLabel} · 驳回理由：${rejectReason.trim()}`,
      });
      setRejectDialogOpen(false);
      // V9.36：驳回从核算审核弹窗内发起——驳回成功后同步关闭父审核弹窗（记录已驳回，父弹窗内容失效）
      setReviewDialogOpen(false);
      setSecondReviewDialogOpen(false);
      setSettleDialogOpen(false);
      setSettleKey(null);
      setRejectReason('');
      setReviewTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  /* ============ 确认回款 ============ */
  const handleSettle = async () => {
    if (!settleSelected) return;
    const operator = getScfOperator();
    // V9.57 初审视图：财务专员核对留痕（不释放数字凭证）
    if (settleStage === 'first') {
      setSettleSigning(true);
      try {
        await new Promise((resolve) => setTimeout(resolve, 600));
        const result = firstReviewSettlement(settleSelected.receipt.id, settleSelected.redemption.id, { note: settleReviewNote }, operator);
        if (!result) {
          toast.error('初审提交失败', { description: '该记录状态已变更，请刷新后重试' });
          return;
        }
        toast.success('回款初审通过 · 待财务管理岗确认', {
          description: '到账本息/来源钱包/TxHash 核对留痕完成 · 财务管理岗确认后释放被质押数字凭证',
        });
        setSettleDialogOpen(false);
        setSettleKey(null);
      } finally {
        setSettleSigning(false);
      }
      return;
    }
    setSettleSigning(true);
    try {
      // V8.0：确认后链上释放动作由 数字化凭证托管钱包系统执行（无需调起钱包签名）
      await new Promise((resolve) => setTimeout(resolve, 1000));
      setSubmitting(true);
      const result = confirmSettlement(settleSelected.receipt.id, settleSelected.redemption.id, { note: settleConfirmNote }, operator);
      if (!result) {
        toast.error('回款确认失败', { description: '确认岗须与初审岗不同岗位（演示直进可代岗），或该记录状态已变更' });
        return;
      }
      recordCustodyInstruction({
        action: '托管指令 · 解押释放数字凭证',
        receiptNo: settleSelected.redemption.receiptNo,
        detail: `${formatTokenAmount(settleSelected.redemption.redeemedTokenAmount)} 个数字凭证由质押池（B）释放至商家共用地址（A）· 回款本息 ${formatReceiptValue(getRedemptionDueAmounts(settleSelected.redemption).total)} 核对无误`,
        sourcePortal: '金融机构 SCF 后台',
        confirmedBy: operator.label,
      });
      const due = getRedemptionDueAmounts(settleSelected.redemption);
      toast.success('回款确认完成 · 数字凭证已返还，待保税仓解锁凭证', {
        description: `RWA 托管系统已从质押池地址释放 ${formatTokenAmount(settleSelected.redemption.redeemedTokenAmount)} 个被质押 仓单数字化凭证到用户钱包 · 回款本息 ${formatReceiptValue(due.total)} 核对无误 · 已通知金融机构无锡仓解锁货权，保税仓后台上传解锁仓凭证后完成解质押流程`,
      });
      setSettleDialogOpen(false);
      setSettleKey(null);
    } finally {
      setSettleSigning(false);
      setSubmitting(false);
    }
  };

  /** 演示：模拟某条双指令失败 → 展示「重试」能力 */
  const handleSimulateFail = (receiptId: string, redemptionId: string, which: 'warehouse' | 'platform') => {
    simulateInstructionFailure(receiptId, redemptionId, which);
    toast.warning(`${which === 'warehouse' ? '保税仓解锁' : '数字凭证返还'}指令执行失败（演示），可点击重试`);
  };

  const handleRetry = (receiptId: string, redemptionId: string, which: 'warehouse' | 'platform') => {
    retryInstruction(receiptId, redemptionId, which);
    toast.success(`${which === 'warehouse' ? '保税仓解锁' : '数字凭证返还'}指令重试成功`);
  };

  /* ============ V9.123 解押单逾期处置（三规则） ============ */
  const overdueSelected = useMemo(() => findRecord(overdueKey), [findRecord, overdueKey]);
  const overdueDecisionSelected = useMemo(() => {
    if (!overdueSelected) return null;
    const { state, redemption } = overdueSelected;
    const rowPledge = (redemption.pledgeId && state.pledgeHistory.find((p) => p.id === redemption.pledgeId)) || state.pledge || null;
    return evaluateRedemptionOverdueDisposition(redemption, rowPledge);
  }, [overdueSelected]);

  const handleOverdueDisposition = async () => {
    if (!overdueKey || !overdueSelected || !overdueDecisionSelected?.action) return;
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      const result = executeRedemptionOverdueDisposition(overdueKey.receiptId, overdueKey.redemptionId, getScfOperator());
      if (!result) {
        toast.error('操作失败', { description: '该解押单状态已变更，请刷新后重试' });
        return;
      }
      if (result.decision.action === 'grace_period') {
        toast.success('逾期宽限归还完成 · 解押部分货权回归主质押单正常计费', {
          description: `${overdueSelected.redemption.receiptNo} ${overdueDecisionSelected.note}——解押数字凭证已回补主质押单，借款继续按原期限计息`,
        });
      } else {
        toast.success('逾期处置执行完成 · 货权/数字凭证已归金融机构', {
          description: `${overdueSelected.redemption.receiptNo} ${overdueDecisionSelected.note}——处置记录已同步逾期待处置页`,
        });
      }
      setOverdueDialogOpen(false);
      setOverdueKey(null);
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = (r: { approvalStatus: string; settleReviewedBy?: string }) =>
    r.approvalStatus === 'pending_review' ? { cls: 'bg-amber-100 text-amber-800 hover:bg-amber-100', text: '待核算审核' }
    : r.approvalStatus === 'pending_second_review' ? { cls: 'bg-amber-100 text-amber-800 hover:bg-amber-100', text: '核算初审通过 · 待业务主管复核' }
    : r.approvalStatus === 'approved' ? { cls: 'bg-blue-100 text-blue-800 hover:bg-blue-100', text: '审核通过 · 待用户还款' }
    : r.approvalStatus === 'rejected' ? { cls: 'bg-red-100 text-red-700 hover:bg-red-100', text: '已驳回' }
    : r.approvalStatus === 'repaid' && isRedemptionAwaitingSettleFirstReview(r as never) ? { cls: 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100', text: '用户已还款 · 待回款初审' }
    : r.approvalStatus === 'repaid' ? { cls: 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100', text: '回款初审通过 · 待财务管理岗确认' }
    : r.approvalStatus === 'awaiting_unlock' ? { cls: 'bg-violet-100 text-violet-800 hover:bg-violet-100', text: '回款确认完成 · 待保税仓解锁凭证' }
    : r.approvalStatus === 'cancelled' ? { cls: 'bg-gray-200 text-gray-500 hover:bg-gray-200', text: '异常冻结 · 需风控核实' }
    : { cls: 'bg-blue-100 text-blue-800 hover:bg-blue-100', text: '回款确认完成 · 已解质押' };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Unlock className="h-6 w-6 text-blue-600" />
          解质押审核
        </h1>
      </div>

      {/* 待办提示条 */}
      {(pendingReviewCount > 0 || pendingSettleCount > 0) && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          {pendingReviewCount > 0 && <span><b>{pendingReviewCount}</b> 笔解押申请待核算审核</span>}
          {pendingReviewCount > 0 && pendingSettleCount > 0 && <span className="text-amber-400">·</span>}
          {pendingSettleCount > 0 && <span><b>{pendingSettleCount}</b> 笔还款待人工确认回款</span>}
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-base">解质押（赎回）记录（{filteredRecords.length}{(receiptFilter.trim() || statusFilter !== 'all') ? ` / 共 ${records.length}` : ''}）</CardTitle>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  value={receiptFilter}
                  onChange={(e) => setReceiptFilter(e.target.value)}
                  placeholder="仓单号/质押单号/商家名称"
                  className="h-9 text-sm pl-9"
                />
                {receiptFilter && (
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                    onClick={() => setReceiptFilter('')}
                  >✕</button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: 'all', label: '全部' },
                  { key: 'pending_review', label: '待核算审核' },
                  { key: 'approved', label: '待用户还款' },
                  { key: 'repaid', label: '待确认回款' },
                  { key: 'awaiting_unlock', label: '待保税仓解锁凭证' },
                  { key: 'settled', label: '已解质押' },
                  { key: 'rejected', label: '已驳回' },
                ].map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`px-2.5 py-1 rounded-full text-xs whitespace-nowrap transition-colors ${statusFilter === key ? 'bg-emerald-700 text-white font-medium' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : filteredRecords.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-12">{receiptFilter.trim() ? '没有匹配该仓单的解质押记录' : '暂无解质押记录——发行方在「金融机构质押池」提交解押申请后将在此显示'}</p>
          ) : (
            filteredRecords.map(({ receipt, state, redemption }) => {
              const key = redemption.id;
              const isOpen = expanded === key;
              const due = getRedemptionDueAmounts(redemption);
              const badge = statusBadge(redemption);
              // V9.123 解押单逾期处置三规则判定（approved 态且已过最晚还款日期、且尚未执行处置时 action 非空——已处置行只显示留痕徽章）
              const rowPledge = (redemption.pledgeId && state.pledgeHistory.find((p) => p.id === redemption.pledgeId)) || state.pledge || null;
              const overdueDecision = redemption.approvalStatus === 'approved' && !redemption.overdueDisposition ? evaluateRedemptionOverdueDisposition(redemption, rowPledge) : null;
              return (
                <div key={key} className="border border-gray-200 rounded-xl overflow-hidden">
                  <div
                    role="button"
                    tabIndex={0}
                    className="w-full flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 bg-gray-50/70 hover:bg-gray-50 transition-colors text-left cursor-pointer"
                    onClick={() => setExpanded(isOpen ? null : key)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setExpanded(isOpen ? null : key); }}
                  >
                    <div className="flex items-center gap-3">
                      {isOpen ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-gray-900 font-mono">{receipt.receiptNo}</span>
                          <Badge className={badge.cls}>{badge.text}</Badge>
                          {/* V9.123 解押单逾期徽章（approved 态已过最晚还款日期） */}
                          {overdueDecision?.action && (
                            <Badge className={overdueDecision.action === 'grace_period' ? 'bg-sky-100 text-sky-800 hover:bg-sky-100' : 'bg-red-100 text-red-700 hover:bg-red-100'}>
                              解押逾期 · {overdueDecision.action === 'grace_period' ? '宽限归还待执行' : '按协议处置待执行'}
                            </Badge>
                          )}
                          {/* V9.123 逾期处置已完成留痕徽章 */}
                          {redemption.overdueDisposition && (
                            <Badge className={redemption.overdueDisposition === 'grace_period' ? 'bg-sky-100 text-sky-800 hover:bg-sky-100' : 'bg-purple-100 text-purple-800 hover:bg-purple-100'}>
                              {redemption.overdueDisposition === 'grace_period' ? '逾期宽限归还 · 货权已回归主质押单' : '逾期按协议处置 · 货权归金融机构'}
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          申请 {new Date(redemption.redeemedAt).toLocaleString('zh-CN')}
                          {redemption.requestedRepayDate && <> · 期望还款 {redemption.requestedRepayDate}</>}
                          {redemption.latestRepayDate && redemption.approvalStatus !== 'rejected' && <> · 最晚还款 {redemption.latestRepayDate}</>}
                          {redemption.settledAt && <> · 解质押完成 {new Date(redemption.settledAt).toLocaleString('zh-CN')}</>}
                          <> · 归属商家 {receipt.ownerCompany}</>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="text-right">
                        <div className="text-[11px] text-gray-400">解押数字凭证</div>
                        <div className="font-bold text-gray-800">{formatTokenAmount(redemption.redeemedTokenAmount)} 个</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-gray-400">{due.isApproved ? '核定本息' : '本息（待核算）'}</div>
                        <div className="font-bold text-blue-700">{due.isApproved ? formatReceiptValue(due.total) : <span className="text-xs font-normal text-gray-400">待核算审核</span>}</div>
                      </div>
{redemption.approvalStatus === 'pending_review' && can('redemption.review') && (
                        <Button
                          size="sm"
                          className="bg-amber-600 hover:bg-amber-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            openReviewDialog({
                              receiptId: receipt.id,
                              receiptNo: receipt.receiptNo,
                              receiptName: receipt.name,
                              ownerCompany: receipt.ownerCompany,
                              redemptionId: redemption.id,
                              stateIssuerWallet: state.issuerWalletAddress,
                            });
                          }}
                        >
                          <ShieldCheck className="h-3.5 w-3.5 mr-1" /> 核算审核
                        </Button>
                      )}
{/* V9.74 核算复核（业务主管）：换人校验——同岗位隐藏，演示直进豁免；弹窗实时读取核定结果 */}
{redemption.approvalStatus === 'pending_second_review' && can('redemption.second_review') && (role === 'both' || redemption.reviewedPosition !== role) && (
                        <Button
                          size="sm"
                          className="bg-blue-600 hover:bg-blue-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSecondReviewKey({ receiptId: receipt.id, redemptionId: redemption.id });
                            // V9.110 演示预填：复核备注拟真文案（本复核不接受改价）
                            setSecondReviewNote('初审定价与核定要素一致，同意按核定金额通知还款');
                            setSecondReviewDialogOpen(true);
                          }}
                        >
                          <ShieldCheck className="h-3.5 w-3.5 mr-1" /> 核算复核
                        </Button>
                      )}
{redemption.approvalStatus === 'repaid' && isRedemptionAwaitingSettleFirstReview(redemption) && can('redemption.first_settle') && (
                        <Button
                          size="sm"
                          className="bg-indigo-600 hover:bg-indigo-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSettleStage('first');
                            // V9.110 演示预填：回款初审备注拟真文案
                            setSettleReviewNote('到账本息与来源钱包核对无误');
                            setSettleKey({ receiptId: receipt.id, redemptionId: redemption.id });
                            setSettleDialogOpen(true);
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> 回款初审
                        </Button>
                      )}
                      {redemption.approvalStatus === 'repaid' && isRedemptionAwaitingSettleConfirm(redemption) && can('redemption.second_settle') && (role === 'both' || redemption.settleReviewedPosition !== role) && (
                        <Button
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSettleStage('confirm');
                            // V9.110 演示预填：回款确认备注拟真文案
                            setSettleConfirmNote('到账本息 / 来源钱包 / TxHash 核对一致，执行释放数字凭证并解锁仓库');
                            setSettleKey({ receiptId: receipt.id, redemptionId: redemption.id });
                            setSettleDialogOpen(true);
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> 确认回款
                        </Button>
                      )}
                      {/* V9.123 解押单逾期处置（approved 态且已过最晚还款日期）——按三规则判定：宽限归还 / 按协议处置 */}
                      {redemption.approvalStatus === 'approved' && overdueDecision && overdueDecision.action && can('receipt.mature') && (
                        <Button
                          size="sm"
                          className={overdueDecision.action === 'grace_period' ? 'bg-sky-600 hover:bg-sky-700' : 'bg-red-600 hover:bg-red-700'}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOverdueKey({ receiptId: receipt.id, redemptionId: redemption.id });
                            setOverdueDialogOpen(true);
                          }}
                        >
                          <Gavel className="h-3.5 w-3.5 mr-1" />
                          {overdueDecision.action === 'grace_period' ? '逾期宽限归还' : '逾期处置'}
                        </Button>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-gray-100">
                      {/* 审核与还款信息 */}
                      <div className="px-4 py-3 space-y-1.5 bg-amber-50/40">
                        <div className="text-xs font-medium text-amber-700 flex items-center gap-1">
                          <CalendarClock className="h-3.5 w-3.5" /> 申请 · 审核 · 还款信息
                        </div>
                        <div className="text-xs text-gray-600">
                          <b className="text-gray-800">① 解押申请</b>：{formatTokenAmount(redemption.redeemedTokenAmount)} 个数字凭证（占比 {redemption.redeemedValueShare.toFixed(4)}%）
                          · 期望还款日期 <b className="text-gray-800">{redemption.requestedRepayDate || '—'}</b>
                          · 核算参考本息 {formatReceiptValue(redemption.repaidAmount)}（本金 {formatReceiptValue(redemption.principalAmount)} + 利息 {formatReceiptValue(redemption.interestAmount)}）
                          {redemption.redeemedAt ? ` · ${new Date(redemption.redeemedAt).toLocaleString('zh-CN')}` : ''}
                        </div>
                        {redemption.approvalStatus !== 'pending_review' && redemption.reviewedAt && (
                          <div className="text-xs text-gray-600">
                            <b className="text-gray-800">② 金融机构核算审核</b>：{redemption.approvalStatus === 'rejected'
                              ? <span className="text-red-600">已驳回{redemption.rejectReason ? ` · ${redemption.rejectReason}` : ''}</span>
                              : <span>核定本息 <b className="text-gray-800">{formatReceiptValue(getRedemptionDueAmounts(redemption).total)}</b>（本金 {formatReceiptValue(getRedemptionDueAmounts(redemption).principal)} + 利息 {formatReceiptValue(getRedemptionDueAmounts(redemption).interest)}）· 最晚还款日期 <b className="text-gray-800">{redemption.latestRepayDate || '—'}</b>{redemption.reviewNote ? ` · ${redemption.reviewNote}` : ''}</span>}
                            {redemption.reviewedBy ? ` · ${redemption.reviewedBy}` : ''}
                            {redemption.reviewedAt ? ` · ${new Date(redemption.reviewedAt).toLocaleString('zh-CN')}` : ''}
                          </div>
                        )}
                        {redemption.repaidAt && (
                          <div className="text-xs text-gray-600 flex flex-wrap items-center gap-x-1">
                            <b className="text-gray-800">③ 用户还款</b>：本息 <b className="text-gray-800">{formatReceiptValue(due.total)}</b> 转入质押池
                            （发送钱包 <CopyableValue value={redemption.repayFromWallet || redemption.repayWalletAddress || ''} label="发送钱包地址" className="text-[11px]" /> · 接收钱包 <CopyableValue value={getHkdapReceiveAddress() || ''} label="接收钱包地址" className="text-[11px]" />）
                            {redemption.repaidAt ? ` · ${new Date(redemption.repaidAt).toLocaleString('zh-CN')}` : ''}
                            
                          </div>
                        )}
                      </div>
                      {/* 链上回款与数字凭证释放记录 */}
                      {(redemption.returnTxHash || redemption.walletMatched !== undefined) && (
                        <div className="px-4 py-3 space-y-1.5 bg-indigo-50/40 border-t border-gray-100">
                          <div className="text-xs font-medium text-indigo-700 flex items-center gap-1">
                            <Landmark className="h-3.5 w-3.5" /> 链上回款 · 数字凭证释放记录
                          </div>
                          {redemption.walletMatched !== undefined && (
                            <div className="text-xs text-gray-600">
                              <b className="text-gray-800">钱包地址核验</b>：{redemption.walletMatched
                                ? <span className="text-emerald-700">还款来源地址与质押登记地址一致 ✓（{state.issuerWalletAddress && <CopyableValue value={state.issuerWalletAddress} label="质押登记地址" className="text-[11px]" />}）</span>
                                : <span className="text-red-600">还款来源地址与质押登记地址不一致，需风控人工核实后再确认回款</span>}
                            </div>
                          )}
                          {redemption.returnTxHash && (
                            <div className="text-xs text-gray-600">
                              <b className="text-gray-800">数字凭证释放</b>：质押池 → 用户钱包 <b className="text-gray-800">{formatTokenAmount(redemption.redeemedTokenAmount)} 个</b>
                              {redemption.settledAt ? ` · ${new Date(redemption.settledAt).toLocaleString('zh-CN')}` : ''}
                              <span className="text-gray-400"> · TxHash </span><CopyableValue value={redemption.returnTxHash} label="数字凭证返还 TxHash" className="text-gray-400 text-[11px]" />
                            </div>
                          )}
                        </div>
                      )}
                      {/* 双指令状态（确认回款后执行） */}
                      <div className="px-4 py-3 flex flex-wrap items-center gap-2 border-t border-gray-100">
                        <span className="text-xs font-medium text-gray-500 flex items-center gap-1">
                          <ArrowLeftRight className="h-3.5 w-3.5" />
                          双指令执行状态：
                        </span>
                        <Badge variant="outline" className={`text-[11px] ${redemption.instructionWarehouse === 'done' ? 'text-emerald-700 border-emerald-200' : redemption.instructionWarehouse === 'failed' ? 'text-red-600 border-red-200' : 'text-amber-700 border-amber-200'}`}>
                          <WarehouseIcon className="h-3 w-3 mr-1" />
                          指令① 同步通知保税仓系统解锁
                          {redemption.instructionWarehouse === 'done' ? ' ✓' : redemption.instructionWarehouse === 'failed' ? ' · 失败' : ' · 待执行'}
                        </Badge>
                        {redemption.approvalStatus === 'settled' && redemption.instructionWarehouse === 'failed' && (
                          <Button size="sm" variant="outline" className="h-6 px-2 text-[11px] text-emerald-700 border-emerald-300" onClick={() => handleRetry(receipt.id, redemption.id, 'warehouse')}>
                            <RefreshCcw className="h-3 w-3 mr-1" /> 重试
                          </Button>
                        )}
                        {redemption.approvalStatus === 'settled' && redemption.instructionWarehouse === 'done' && (
                          <button type="button" className="text-[10px] text-gray-400 hover:text-gray-600 underline" onClick={() => handleSimulateFail(receipt.id, redemption.id, 'warehouse')}>模拟失败（演示重试）</button>
                        )}
                        <Badge variant="outline" className={`text-[11px] ${redemption.instructionPlatform === 'done' ? 'text-emerald-700 border-emerald-200' : redemption.instructionPlatform === 'failed' ? 'text-red-600 border-red-200' : 'text-amber-700 border-amber-200'}`}>
                          <Wallet className="h-3 w-3 mr-1" />
                          指令② 释放被质押数字凭证到用户钱包
                          {redemption.instructionPlatform === 'done' ? ' ✓' : redemption.instructionPlatform === 'failed' ? ' · 失败' : ' · 待执行'}
                        </Badge>
                        {redemption.approvalStatus === 'settled' && redemption.instructionPlatform === 'failed' && (
                          <Button size="sm" variant="outline" className="h-6 px-2 text-[11px] text-emerald-700 border-emerald-300" onClick={() => handleRetry(receipt.id, redemption.id, 'platform')}>
                            <RefreshCcw className="h-3 w-3 mr-1" /> 重试
                          </Button>
                        )}
                        {redemption.approvalStatus === 'settled' && redemption.instructionPlatform === 'done' && (
                          <button type="button" className="text-[10px] text-gray-400 hover:text-gray-600 underline" onClick={() => handleSimulateFail(receipt.id, redemption.id, 'platform')}>模拟失败（演示重试）</button>
                        )}
                      </div>
                      {/* 解锁明细 */}
                      <div className="px-4 pb-4">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mb-2">
                          <FileText className="h-3.5 w-3.5" />
                          仓单解锁明细
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                                <th className="py-2 pr-4 font-medium">项目目录</th>
                                <th className="py-2 pr-4 font-medium">批次</th>
                                <th className="py-2 pr-4 font-medium">效期</th>
                                <th className="py-2 pr-4 font-medium">剩余效期</th>
                                <th className="py-2 pr-4 font-medium text-right">解锁数量</th>
                                <th className="py-2 pr-4 font-medium text-right">报关价总估值</th>
                              </tr>
                            </thead>
                            <tbody>
                              {redemption.unlockedItems.map((item, i) => (
                                <tr key={i} className="border-b border-gray-50 last:border-0">
                                  <td className="py-2.5 pr-4 text-gray-800">{item.itemName}</td>
                                  <td className="py-2.5 pr-4 text-gray-500 font-mono text-xs">{item.batchNo || '—'}</td>
                                  <td className="py-2.5 pr-4 text-gray-500">{item.expiryDate}</td>
                                  <td className="py-2.5 pr-4 text-xs">
                                    <span className={(() => { const d = getItemRemainingShelfDays(item.expiryDate, nowTs); return d === null ? 'text-gray-400' : d === 0 ? 'text-red-600 font-medium' : d < 90 ? 'text-amber-600' : 'text-gray-600'; })()}>{formatRemainingShelfDays(item.expiryDate, nowTs)}</span>
                                  </td>
                                  <td className="py-2.5 pr-4 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                                  <td className="py-2.5 text-right text-emerald-700 font-medium">{formatReceiptValue((item.unitPrice ?? 0) * item.quantity)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          <div className="text-xs text-gray-500 pt-2 pb-1">
                            解押数字凭证合计：<b className="text-blue-700">{formatTokenAmount(redemption.redeemedTokenAmount)} 个</b>（占比 {redemption.redeemedValueShare.toFixed(4)}%）
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 核算审核 Dialog：人工核定本息合计 + 最晚还款日期（通过）或驳回 */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-amber-600" />
              解押申请核算审核 · 业务专员初审核定
            </DialogTitle>
          </DialogHeader>
          {reviewTarget && (() => {
            const entry = records.find((r) => r.receipt.id === reviewTarget.receiptId && r.redemption.id === reviewTarget.redemptionId);
            if (!entry) return null;
            const { redemption } = entry;
            return (
              <div className="space-y-4">
                <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                  <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono text-sm">{reviewTarget.receiptNo}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {reviewTarget.ownerCompany}</span></span></div>
                  <div className="flex justify-between"><span className="text-gray-500">申请时间</span><span className="font-medium">{new Date(redemption.redeemedAt).toLocaleString('zh-CN')}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">申请解押</span><span className="font-medium">{formatTokenAmount(redemption.redeemedTokenAmount)} 个（占比 {redemption.redeemedValueShare.toFixed(4)}%）</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">期望还款日期</span><span className="font-medium">{redemption.requestedRepayDate || '—'}</span></div>
                  <div className="flex justify-between gap-3 items-center">
                    <span className="text-gray-500 shrink-0">发送钱包（商户 MPC）</span>
                    <CopyableValue
                      value={redemption.repayWalletAddress || ''}
                      label="还款钱包地址"
                      className="justify-end text-right text-xs"
                      nowrap
                    />
                  </div>
                  <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">已放款本金（在押占比折算）</span><span className="font-medium">{formatReceiptValue(redemption.principalAmount)}</span></div>
                  {(() => {
                    const pledge = entry.state.pledge;
                    if (!pledge) return null;
                    return (
                      <>
                        <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">年化利率（金融机构审批）</span><span className="font-medium">{getPledgeAnnualRate(pledge)}%</span></div>
                        <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">借款周期</span><span className="font-medium">{getPledgeLoanTermDays(pledge)} 天</span></div>
                        <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">放款时间</span><span className="font-medium">{pledge.releasedAt ? new Date(pledge.releasedAt).toLocaleString('zh-CN') : '—'}</span></div>
                        <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">用款天数</span><span className="font-medium">{reviewAuto?.released ? `${reviewAuto.days} 天` : '未放款 · 不计息'}</span></div>
                      </>
                    );
                  })()}
                </div>
                {reviewAuto && (
                  <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-800 space-y-1">
                    <div className="font-medium">自动计算 · 以人工审核为准</div>
                    <div>
                      折算本金 <b>{formatReceiptValue(principalNum)}</b>
                      {reviewAuto.released ? (
                        <> ＋ 自动利息 <b>{formatReceiptValue(reviewAuto.autoInterest)}</b></>
                      ) : (
                        <> · 该质押单尚未放款，不计息</>
                      )}
                      ＝ 合计 <b>{formatReceiptValue(Math.round((principalNum + reviewAuto.autoInterest) * 100) / 100)}</b>
                      {reviewAuto.capped && <span> · 已按借款周期封顶</span>}
                    </div>
                  </div>
                )}
                {/* V9.80：申请解押商品明细（四弹窗共享组件） */}
                <RedemptionItemsTable items={redemption.unlockedItems} />
                {/* V9.34 合规：可查看该仓单质押时审核通过的创建五类材料 + 保税仓锁仓凭证（V9.77 含审批合同，预览/下载） */}
                <ReceiptReviewFilesPanel receiptId={reviewTarget.receiptId} includeContracts />
                <PledgeContractsPanel receiptId={reviewTarget.receiptId} />
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>核定本金（USDC）</Label>
                    <Input type="number" min={0} value={reviewPrincipal} onChange={(e) => setReviewPrincipal(e.target.value)} className="h-10" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>核定利息（USDC）</Label>
                    <Input type="number" min={0} value={reviewInterest} onChange={(e) => setReviewInterest(e.target.value)} className="h-10" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>核定本息合计（自动计算）</Label>
                    <div className="h-10 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-medium text-gray-700 flex items-center">
                      {totalNum > 0 ? formatReceiptValue(totalNum) : '—'}
                    </div>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>最晚还款日期 <span className="text-red-500">*</span></Label>
                    <Input type="date" value={reviewLatestDate} onChange={(e) => setReviewLatestDate(e.target.value)} className="h-10" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>审核备注（选填）</Label>
                    <Input value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} placeholder="如：按实际计息天数核算" className="h-10" />
                  </div>
                </div>
              </div>
            );
          })()}
          <DialogFooter className="flex-col items-stretch gap-3 sm:items-stretch">
            {/* V9.36：核算审核弹窗去掉「取消」，直接展示驳回 + 初审通过两个决策动作；初审提交后弹窗关闭（V9.74 双审，复核走列表行「核算复核」按钮） */}
            <Button variant="outline" className="text-red-600 border-red-200 hover:bg-red-50" onClick={() => { setRejectDialogOpen(true); }}>
              <XCircle className="h-4 w-4 mr-1" /> 驳回申请
            </Button>
            <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={handleApprove} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
              初审通过 · 提交业务主管复核
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* V9.74 核算复核 Dialog（业务主管）：事实信息 + 初审结果只读卡（实时读取核定结果）+ 复核备注 */}
      <Dialog open={secondReviewDialogOpen} onOpenChange={setSecondReviewDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-blue-600" />
              解押申请核算复核 · 业务主管确认生效
            </DialogTitle>
          </DialogHeader>
          {(() => {
            if (!secondReviewKey) return null;
            const entry = records.find((r) => r.receipt.id === secondReviewKey.receiptId && r.redemption.id === secondReviewKey.redemptionId);
            if (!entry) return null;
            const { redemption } = entry;
            return (
              <div className="space-y-4">
                <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                  <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono text-sm">{entry.receipt.receiptNo}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {entry.receipt.ownerCompany}</span></span></div>
                  <div className="flex justify-between"><span className="text-gray-500">申请时间</span><span className="font-medium">{new Date(redemption.redeemedAt).toLocaleString('zh-CN')}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">申请解押</span><span className="font-medium">{formatTokenAmount(redemption.redeemedTokenAmount)} 个（占比 {redemption.redeemedValueShare.toFixed(4)}%）</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">期望还款日期</span><span className="font-medium">{redemption.requestedRepayDate || '—'}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">已放款本金（在押占比折算）</span><span className="font-medium">{formatReceiptValue(redemption.principalAmount)}</span></div>
                </div>
                <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-sm space-y-1.5">
                  <div className="text-xs font-medium text-blue-700 flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> 初审结果（业务专员已核定 · 本复核不接受改价，需调整请驳回退回重审）</div>
                  <div className="flex justify-between"><span className="text-gray-500">初审核定本息</span><span className="font-semibold text-blue-900">{formatReceiptValue(redemption.approvedTotalAmount ?? 0)}（本金 {formatReceiptValue(redemption.approvedPrincipal ?? 0)} + 利息 {formatReceiptValue(redemption.approvedInterest ?? 0)}）</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">最晚还款日期</span><span className="text-xs">{redemption.latestRepayDate || '—'}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">初审留痕</span><span className="text-xs">{redemption.reviewedBy ?? '—'} · {redemption.reviewedAt ? new Date(redemption.reviewedAt).toLocaleString('zh-CN') : ''}{redemption.reviewNote ? ` · ${redemption.reviewNote}` : ''}</span></div>
                  <div className="space-y-1.5 pt-1">
                    <Label className="text-xs">复核备注（选填）</Label>
                    <Input value={secondReviewNote} onChange={(e) => setSecondReviewNote(e.target.value)} placeholder="如：核定口径无误，同意按核定本息通知还款" className="h-9 text-sm" />
                  </div>
                </div>
                {/* V9.80：申请解押商品明细（复核可见商户该笔解押的商品信息） */}
                <RedemptionItemsTable items={redemption.unlockedItems} />
                {/* V9.77：审批合同面板——复核时可预览/下载金融机构审批上传的合同 */}
                <PledgeContractsPanel receiptId={secondReviewKey.receiptId} />
              </div>
            );
          })()}
          <DialogFooter className="flex-col items-stretch gap-2 sm:items-stretch">
            {/* V9.79 四级逐级驳回：复核（业务主管）可驳回退回核算初审重审（须填驳回理由） */}
            <Button variant="outline" className="text-red-600 border-red-200 hover:bg-red-50" onClick={() => { setRejectReason('申请解押数量超出可解押范围，请核对后重新提交'); setRejectDialogOpen(true); }}>
              <XCircle className="h-4 w-4 mr-1" /> 驳回退回重审
            </Button>
            <Button className="bg-emerald-700 hover:bg-emerald-800" onClick={handleSecondReview} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
              复核通过 · 按核定金额通知还款
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* V9.79 驳回理由 Dialog：四级逐级驳回（回款确认→回款初审→核算复核→核算初审→商户），必填驳回理由 */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <XCircle className="h-5 w-5 text-red-600" />
              驳回并退回重审
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>驳回理由 <span className="text-red-500">*</span></Label>
              <Textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={3} placeholder="如：还款金额核算有误 / 解押数量超出在押余量 / 核定与到账不符" />
              {/* V9.79：逐级驳回对象提示 */}
              <p className="text-[11px] text-gray-400">{redeemRejectToHint}</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>取消</Button>
            <Button className="bg-red-600 hover:bg-red-700" onClick={handleReject} disabled={submitting || !rejectReason.trim()}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <XCircle className="h-4 w-4 mr-1" />}
              确认驳回
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 确认回款 Dialog：核对到账本息 + 托管还款流水号 + 来源钱包地址 → 释放数字凭证 + 保税仓解锁 */}
      <Dialog open={settleDialogOpen} onOpenChange={setSettleDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-indigo-600" />
              {settleStage === 'first' ? '回款初审 · 核对到账与来源（财务专员）' : '人工确认回款 · 释放数字凭证并解锁仓库（财务管理岗）'}
            </DialogTitle>
          </DialogHeader>
          {settleSelected && (
            <div className="space-y-4">
              {/* V9.57 初审视图：核对备注（财务专员） / 确认视图：初审留痕（财务管理岗） */}
              {settleStage === 'first' ? (
                <>
                  {/* V9.84：初审视图展示上游核算复核意见（业务主管——审批链留痕可追溯） */}
                  {settleSelected.redemption.secondReviewedBy && (
                    <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-sm space-y-1">
                      <div className="text-xs font-medium text-blue-700">核算复核意见（业务主管）</div>
                      <div className="text-xs text-gray-600">{settleSelected.redemption.secondReviewedBy} · {settleSelected.redemption.secondReviewedAt ? new Date(settleSelected.redemption.secondReviewedAt).toLocaleString('zh-CN') : ''}{settleSelected.redemption.secondReviewNote ? ` · ${settleSelected.redemption.secondReviewNote}` : ''}</div>
                    </div>
                  )}
                  <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-3 space-y-2">
                    <Label className="text-xs text-indigo-800">核对备注（选填）</Label>
                  <Input value={settleReviewNote} onChange={(e) => setSettleReviewNote(e.target.value)} placeholder="如：到账本息与来源钱包核对无误" className="h-9 text-sm" />
                  <p className="text-[11px] text-gray-400">初审仅核对到账要素，不释放数字凭证——财务管理岗确认后才执行释放与保税仓解锁指令。</p>
                  </div>
                </>
              ) : (
                <>
                  {settleSelected.redemption.settleReviewedBy && (
                    <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 text-sm space-y-1">
                      <div className="text-xs font-medium text-indigo-700">回款初审留痕（财务专员）</div>
                      <div className="text-xs text-gray-600">{settleSelected.redemption.settleReviewedBy} · {settleSelected.redemption.settleReviewedAt ? new Date(settleSelected.redemption.settleReviewedAt).toLocaleString('zh-CN') : ''}{settleSelected.redemption.settleReviewNote ? ` · ${settleSelected.redemption.settleReviewNote}` : ''}</div>
                    </div>
                  )}
                  {/* V9.84：确认视图展示上游核算复核意见（业务主管——审批链留痕可追溯） */}
                  {settleSelected.redemption.secondReviewedBy && (
                    <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-sm space-y-1">
                      <div className="text-xs font-medium text-blue-700">核算复核意见（业务主管）</div>
                      <div className="text-xs text-gray-600">{settleSelected.redemption.secondReviewedBy} · {settleSelected.redemption.secondReviewedAt ? new Date(settleSelected.redemption.secondReviewedAt).toLocaleString('zh-CN') : ''}{settleSelected.redemption.secondReviewNote ? ` · ${settleSelected.redemption.secondReviewNote}` : ''}</div>
                    </div>
                  )}
                  {/* V9.84：回款确认备注（选填）——财务管理岗意见随确认落库可查 */}
                  <div className="space-y-1.5">
                    <Label className="text-xs">审核备注（选填）</Label>
                    <Textarea value={settleConfirmNote} onChange={(e) => setSettleConfirmNote(e.target.value)} rows={2} placeholder="如：到账与核定一致，同意释放数字凭证并通知保税仓解锁" />
                  </div>
                </>
              )}
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono text-sm">{settleSelected.receipt.receiptNo}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {settleSelected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">申请时间</span><span className="font-medium">{new Date(settleSelected.redemption.redeemedAt).toLocaleString('zh-CN')}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">核定应还本息</span><span className="font-medium">{formatReceiptValue(getRedemptionDueAmounts(settleSelected.redemption).total)}（本金 {formatReceiptValue(getRedemptionDueAmounts(settleSelected.redemption).principal)} + 利息 {formatReceiptValue(getRedemptionDueAmounts(settleSelected.redemption).interest)}）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">最晚还款日期</span><span className="font-medium">{settleSelected.redemption.latestRepayDate || '—'}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">用户还款时间</span><span className="font-medium">{settleSelected.redemption.repaidAt ? new Date(settleSelected.redemption.repaidAt).toLocaleString('zh-CN') : '—'}</span></div>
                <div className="flex justify-between border-t border-gray-100 pt-1"><span className="text-gray-500">到账本息</span><span className="font-bold text-blue-700">{formatReceiptValue(getRedemptionDueAmounts(settleSelected.redemption).total)} </span></div>
                <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">还款方式</span><span className="font-medium text-xs">商户钱包转账</span></div>
                <div className="flex justify-between gap-3 items-center">
                  <span className="text-gray-500 shrink-0">发送钱包（商户 MPC）</span>
                  <span className="font-medium text-xs text-right flex items-center gap-2 justify-end min-w-0">
                    <CopyableValue value={settleSelected.redemption.repayFromWallet || settleSelected.redemption.repayWalletAddress || ''} label="发送钱包地址" className="text-xs" nowrap />
                    {settleSelected.redemption.walletMatched === false && <Badge className="bg-red-100 text-red-700 hover:bg-red-100 text-[10px] shrink-0">不一致 · 需核实</Badge>}
                  </span>
                </div>
                <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">返还钱包（用户 RWA 接收）</span><CopyableValue value={settleSelected.state.issuerWalletAddress || ''} label="返还钱包地址" className="justify-end text-right text-xs" nowrap /></div>
                                <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">金融机构收款地址</span><CopyableValue value={getHkdapReceiveAddress() || '（金融机构钱包未激活）'} label="金融机构收款地址" className="justify-end text-right text-xs" nowrap /></div>
              </div>
              {/* V9.80：申请解押商品明细（回款初审/确认可见商户该笔解押的商品信息） */}
              <RedemptionItemsTable items={settleSelected.redemption.unlockedItems} title="仓单解锁明细" />
              {/* V9.34 合规：可查看该仓单质押时审核通过的创建五类材料 + 保税仓锁仓凭证（预览/下载）；V9.37 补业务管理员审批合同 */}
              <ReceiptReviewFilesPanel receiptId={settleSelected.receipt.id} includeContracts />
            </div>
          )}
          <DialogFooter>
            {/* V9.82 修订一：回款初审/确认弹窗移除驳回——回款环节只核对到账要素，问题走商户重提（驳回保留在核算初审/核算复核弹窗） */}
            <div className="flex items-center justify-end gap-2 w-full">
              <Button variant="outline" onClick={() => { setSettleDialogOpen(false); setSettleKey(null); }}>取消</Button>
            </div>
            {settleStage === 'first' ? (
              <Button className="w-full bg-indigo-600 hover:bg-indigo-700" onClick={handleSettle} disabled={submitting || settleSigning}>
                {settleSigning || submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
                初审通过 · 提交财务管理岗确认
              </Button>
            ) : (
              <Button className="w-full bg-indigo-600 hover:bg-indigo-700" onClick={handleSettle} disabled={submitting || settleSigning}>
                {settleSigning || submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
                {settleSigning ? '正在交由托管系统执行…' : '确认回款无误 · 指令托管系统释放数字凭证并解锁仓库'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* V9.123 解押单逾期处置弹窗（三规则判定：宽限归还 / 按协议处置） */}
      <Dialog open={overdueDialogOpen} onOpenChange={setOverdueDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gavel className="h-5 w-5 text-red-600" />
              解押单逾期处置 · 三规则判定
            </DialogTitle>
          </DialogHeader>
          {overdueSelected && overdueDecisionSelected && (
            <div className="space-y-3">
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                解押单已超过最晚还款日期（{overdueDecisionSelected.latestRepayDate || '—'}）仍未还款——按逾期处置三规则判定货权归属。
              </div>
              <div className="rounded-lg border border-gray-200 p-3 space-y-1.5 text-xs">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-mono text-gray-800">{overdueSelected.redemption.receiptNo}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">关联质押单</span><span className="font-mono text-gray-800">{overdueSelected.redemption.pledgeId || overdueSelected.state.pledge?.id || '—'}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">解押数字凭证</span><span className="text-gray-800">{overdueSelected.redemption.redeemedTokenAmount} 个（占比 {overdueSelected.redemption.redeemedValueShare.toFixed(2)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">核定应还本息</span><span className="text-gray-800">{formatReceiptValue(getRedemptionDueAmounts(overdueSelected.redemption).total)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">解押还款日期</span><span className="text-gray-800">{overdueDecisionSelected.latestRepayDate || '—'}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押单有效日期</span><span className="text-gray-800">{overdueDecisionSelected.pledgeMaturityDate || '—'}</span></div>
              </div>
              <div className={`rounded-lg p-3 text-sm border ${overdueDecisionSelected.action === 'grace_period' ? 'bg-sky-50 border-sky-200 text-sky-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                <b>{overdueDecisionSelected.action === 'grace_period' ? '判定：宽限归还（规则①）' : '判定：按协议处置（规则②③）'}</b>
                <p className="mt-1 text-xs leading-6">{overdueDecisionSelected.note}</p>
                <p className="mt-1.5 text-xs leading-6">
                  {overdueDecisionSelected.action === 'grace_period'
                    ? '执行后：解押数字凭证回归主质押单继续计费（借款期限/利率不变），解押单作废留痕，不再等待还款。'
                    : '执行后：该解押部分货权/数字凭证归金融机构（转移至逾期接收地址），处置记录同步逾期待处置页与财务对账单。'}
                </p>
              </div>
              <p className="text-[11px] text-gray-400 leading-5">
                判定总纲：解押逾期是否处置货权以「还款日期是否在质押单有效期之内」为准——有效期内一律宽限归还；有效期外看实际还款是否在解押限定时间内完成，未完成按逾期处置；两者相等时未还款亦按逾期处置。
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOverdueDialogOpen(false)}>取消</Button>
            <Button
              className={overdueDecisionSelected?.action === 'grace_period' ? 'bg-sky-600 hover:bg-sky-700' : 'bg-red-600 hover:bg-red-700'}
              onClick={handleOverdueDisposition}
              disabled={submitting || !overdueDecisionSelected?.action}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Gavel className="h-4 w-4 mr-1" />}
              {overdueDecisionSelected?.action === 'grace_period' ? '确认宽限归还' : '确认逾期处置'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
