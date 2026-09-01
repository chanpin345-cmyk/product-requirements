'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Landmark, Loader2, Lock, Unlock, CircleDollarSign, Percent, CalendarClock,
  Wallet, History, Calculator, ChevronRight, ChevronDown, ArrowRight, Undo2, XCircle, Search,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  getAllReceiptsWithState, submitPledge, redeemPledge, settleRedemption, recordTokenTransferred, cancelPledge, PLEDGE_STATUS_LABELS,
  useWarehouseTokenizationSignal, type ItemSelection, type PledgeRecord, type PledgeStatus, type RedemptionRecord,
} from '@/lib/warehouse-tokenization';
import {
  formatReceiptValue, formatTokenAmount, getUnitValueShare, type WarehouseReceipt,
} from '@/lib/warehouse-receipts';
import { getPledgePoolConfig, usePledgePoolConfigSignal } from '@/lib/pledge-pool-config';

/** 品类选择行状态（质押/解押共用） */
interface SelectionDraft {
  itemName: string;
  checked: boolean;
  quantity: string;
}

/** 把勾选的品类草稿转换为 ItemSelection（含实时计算的价值占比）；切换仓单过渡期可能残留旧草稿，未匹配到的品类安全跳过 */
function buildSelections(receipt: WarehouseReceipt, drafts: SelectionDraft[]): ItemSelection[] {
  return drafts
    .filter((d) => d.checked)
    .map((d) => {
      const item = receipt.items.find((i) => i.itemName === d.itemName);
      if (!item) return null;
      const qty = Math.min(Number(d.quantity) || 0, item.quantity);
      const unitValueShare = getUnitValueShare(item);
      return {
        itemName: item.itemName,
        spec: item.spec,
        expiryDate: item.expiryDate,
        quantity: qty,
        unit: item.unit,
        unitPrice: item.unitPrice,
        unitValueShare,
        valueShare: Number((unitValueShare * qty).toFixed(4)),
      };
    })
    .filter((s): s is ItemSelection => s !== null && s.quantity > 0);
}

/** 品类选择表（仓单内全部品类，勾选 + 数量输入 + 实时占比/代币计算） */
function ItemSelectionTable({
  receipt,
  drafts,
  onChange,
  lockedQuantities,
  lockedLabel,
  extraCalc,
  /** 总量/余量列头文案（质押场景默认「仓单总量/可质押数量」，解押场景传「在押总量/可解质押数量」） */
  totalColumnLabel = '仓单总量',
  availableColumnLabel = '可质押数量',
  /** 余量列下方小字提示（默认不显示；解押场景可传自定义提示） */
  availableHint = '',
}: {
  receipt: WarehouseReceipt;
  drafts: SelectionDraft[];
  onChange: (next: SelectionDraft[]) => void;
  lockedQuantities?: Record<string, number>;
  lockedLabel?: string;
  /** 追加统计块（如解质押的本金/利息/应还合计），并入「系统自动计算」脚注展示 */
  extraCalc?: { label: string; value: string; accent?: boolean }[];
  totalColumnLabel?: string;
  availableColumnLabel?: string;
  availableHint?: string;
}) {
  const selections = buildSelections(receipt, drafts);
  const totalShare = selections.reduce((sum, s) => sum + s.valueShare, 0);
  const tokenAmount = totalShare / 100;
  const totalValuation = selections.reduce(
    (sum, s) => sum + (receipt.items.find((i) => i.itemName === s.itemName)?.unitPrice ?? 0) * s.quantity,
    0,
  );

  const update = (itemName: string, patch: Partial<SelectionDraft>) => {
    onChange(drafts.map((d) => (d.itemName === itemName ? { ...d, ...patch } : d)));
  };

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200 text-left text-xs text-gray-500">
              <th className="px-3 py-2 font-medium w-10">选</th>
              <th className="px-3 py-2 font-medium">项目目录</th>
              <th className="px-3 py-2 font-medium">效期</th>
              <th className="px-3 py-2 font-medium text-right">{totalColumnLabel}</th>
              <th className="px-3 py-2 font-medium text-right">{availableColumnLabel}</th>
              <th className="px-3 py-2 font-medium w-32">数量</th>
              <th className="px-3 py-2 font-medium text-right">报关单价</th>
              <th className="px-3 py-2 font-medium text-right">报关价总估值</th>
            </tr>
          </thead>
          <tbody>
            {receipt.items.map((item) => {
              const draft = drafts.find((d) => d.itemName === item.itemName)!;
              const qty = draft.checked ? Math.min(Number(draft.quantity) || 0, item.quantity) : 0;
              const lockedQty = lockedQuantities?.[item.itemName] || 0;
              return (
                <tr key={item.itemName} className={`border-b border-gray-50 last:border-0 ${draft.checked ? 'bg-emerald-50/40' : ''}`}>
                  <td className="px-3 py-2.5">
                    <Checkbox
                      checked={draft.checked}
                      onCheckedChange={(v) => update(item.itemName, { checked: v === true, quantity: v ? String(item.quantity) : draft.quantity })}
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="text-gray-800">{item.itemName}</div>
                    <div className="text-[11px] text-gray-400">{item.spec} · 占比 {item.valueShare}%</div>
                  </td>
                  <td className="px-3 py-2.5 text-gray-500 text-xs">{item.expiryDate}</td>
                  <td className="px-3 py-2.5 text-right text-gray-500">
                    {item.quantity} {item.unit}
                    {lockedQty > 0 && (
                      <div className="text-[10px] text-amber-600">{lockedLabel || '在押'} {lockedQty}{item.unit}</div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right text-gray-500">
                    {Math.max(0, item.quantity - lockedQty)} {item.unit}
                    {lockedQty > 0 && availableHint && <div className="text-[10px] text-blue-600">{availableHint}</div>}
                  </td>
                  <td className="px-3 py-2.5">
                    <Input
                      type="number"
                      min={0}
                      max={item.quantity}
                      value={draft.checked ? draft.quantity : ''}
                      disabled={!draft.checked}
                      onChange={(e) => update(item.itemName, { quantity: e.target.value })}
                      className="h-8 text-sm"
                    />
                  </td>
                  <td className="px-3 py-2.5 text-right text-gray-500 text-xs">{formatReceiptValue(item.unitPrice)}</td>
                  <td className="px-3 py-2.5 text-right font-medium text-emerald-700">{draft.checked ? formatReceiptValue(item.unitPrice * qty) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 汇总计算条 */}
      <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3">
        <div className="flex items-center gap-1.5 text-sm mb-2.5">
          <Calculator className="h-4 w-4 text-emerald-600" />
          <span className="text-gray-600">系统自动计算：</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-3">
          <div>
            <div className="text-xs text-gray-500">报关价总估值</div>
            <div className="font-bold text-gray-900 text-base leading-tight">{formatReceiptValue(totalValuation)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">价值占比合计</div>
            <div className="font-bold text-gray-900 text-base leading-tight">{totalShare.toFixed(4)}%</div>
          </div>
          <div>
            <div className="text-xs text-gray-500">对应代币数量</div>
            <div className="font-bold text-emerald-700 text-base leading-tight">{formatTokenAmount(tokenAmount)} 个</div>
          </div>
          {extraCalc?.map((c) => (
            <div key={c.label}>
              <div className="text-xs text-gray-500">{c.label}</div>
              <div className={`font-bold text-base leading-tight ${c.accent ? 'text-blue-700' : 'text-gray-900'}`}>{c.value}</div>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-gray-400 mt-2.5 pt-2 border-t border-emerald-100">
          报关价总估值 = Σ（报关单价 × 选择数量）；代币数量按铸币时核定的单件价值占比（生命周期内不变）自动映射。
          {extraCalc ? ' 应还金额 = 本金（解押占比 × 已放款）+ 利息（年化利率 × 计息天数 ÷ 365）。' : ''}
        </p>
      </div>
    </div>
  );
}

/** 仓单选择列表（总按钮弹窗第一步：选择已代币化的仓单） */
function ReceiptPicker({
  entries,
  selectedId,
  onSelect,
  emptyText,
  extraInfo,
}: {
  entries: { receipt: WarehouseReceipt; state: { pledgeStatus: PledgeStatus; pledge?: PledgeRecord } }[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  emptyText: string;
  extraInfo?: (entry: { receipt: WarehouseReceipt; state: { pledgeStatus: PledgeStatus; pledge?: PledgeRecord } }) => string;
}) {
  if (entries.length === 0) {
    return <p className="text-center text-sm text-gray-400 py-8">{emptyText}</p>;
  }
  return (
    <div className="space-y-2">
      {entries.map(({ receipt, state }) => (
        <button
          key={receipt.id}
          type="button"
          onClick={() => onSelect(receipt.id)}
          className={`w-full text-left border rounded-xl p-3 transition-colors ${selectedId === receipt.id ? 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-400' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-gray-900 text-sm">{receipt.name}</span>
                <span className="text-xs text-gray-400 font-mono">{receipt.receiptNo}</span>
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                仓单价值 {formatReceiptValue(receipt.totalValue)} · {receipt.items.length} 个品类（含效期）
                {extraInfo ? ` · ${extraInfo({ receipt, state })}` : ''}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-sm font-bold text-emerald-700">{formatReceiptValue(receipt.totalValue)}</span>
              {selectedId === receipt.id && <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white">已选</Badge>}
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}

/**
 * 汇银质押池（发行方门户 · 质押 / 解质押入口）
 * 页面顶部总操作按钮：发起质押（选已代币化仓单 → 选品类/数量/效期 → 提交质押池后台审核）；
 * 发起解质押（选在押仓单 → 选品类自动算本息 → 连接钱包签名转账 HKDAP 本息到质押池 → 合约核对到账自动解押+解锁）。
 * 下方支持查看自己的全部质押 / 解质押历史记录。
 */
export default function PledgePoolPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  const [mounted, setMounted] = useState(false);

  // 质押流程（两步：选仓单 → 选品类）
  const [pledgeDialogOpen, setPledgeDialogOpen] = useState(false);
  const [pledgeStep, setPledgeStep] = useState<1 | 2>(1);
  const [selectedPledgeReceiptId, setSelectedPledgeReceiptId] = useState<string | null>(null);
  const [pledgeDrafts, setPledgeDrafts] = useState<SelectionDraft[]>([]);

  // 解质押流程（三步：选在押仓单 → 选品类+自动算本息 → 连接钱包签名转账 HKDAP 本息到质押池）
  const [redeemDialogOpen, setRedeemDialogOpen] = useState(false);
  const [redeemStep, setRedeemStep] = useState<1 | 2 | 3>(1);
  const [selectedRedeemReceiptId, setSelectedRedeemReceiptId] = useState<string | null>(null);
  const [redeemDrafts, setRedeemDrafts] = useState<SelectionDraft[]>([]);
  /** 签名转账的目标钱包（演示中模拟连接） */
  const [redeemSignerWallet, setRedeemSignerWallet] = useState('MetaMask');

  // 钱包签名转代币入池（汇银审批通过后：已审批 · 待代币入池 → 签名转入质押池）
  const [transferDialogReceiptId, setTransferDialogReceiptId] = useState<string | null>(null);
  const [signerWallet, setSignerWallet] = useState('MetaMask');

  const [submitting, setSubmitting] = useState(false);
  /** 「我的质押」卡片内展开的仓单历史 key 集合（card_<receiptId>） */
  const [expandedCardHistory, setExpandedCardHistory] = useState<Set<string>>(new Set());
  /** 「我的质押」列表检索：搜索（仓单号/名称模糊）+ 状态筛选 */
  const [pledgeSearchQuery, setPledgeSearchQuery] = useState('');
  const [pledgeStatusFilter, setPledgeStatusFilter] = useState('all');

  useEffect(() => setMounted(true), []);
  const config = useMemo(() => (mounted ? getPledgePoolConfig() : null), [mounted]);

  const receipts = useMemo(() => {
    void warehouseSignal; // 数据变更信号（解押转账/核付后）触发重读，弹窗后续步骤才能看到最新记录
    return mounted ? getAllReceiptsWithState() : [];
  }, [mounted, warehouseSignal]);
  /** 已代币化（已交付）的全部仓单 */
  const tokenized = receipts.filter(({ state }) => state.alternativeListingStatus === 'delivered_to_issuer');
  // 「我的质押」状态判定（列表过滤与 chip 计数共用）
  const matchPledgeStatusFilter = (state: typeof tokenized[number]['state'], filter: string) => {
    const ps = state.pledgeStatus;
    switch (filter) {
      case 'all': return true;
      case 'pledging': return ['pledged', 'approved', 'transferred', 'accruing'].includes(ps);
      case 'available': return ps === 'available';
      case 'redeemed': return ['redeemed', 'partially_redeemed', 're_pledged'].includes(ps);
      case 'burned': return ps === 'burned';
      case 'held': return state.ownership === 'held_by_huiyin';
      default: return true;
    }
  };
  // 「我的质押」检索过滤（搜索 + 状态组合）
  const filteredTokenized = useMemo(() => {
    const q = pledgeSearchQuery.trim().toLowerCase();
    return tokenized.filter(({ receipt, state }) => {
      const matchQ = !q || receipt.name.toLowerCase().includes(q) || receipt.receiptNo.toLowerCase().includes(q);
      if (!matchQ) return false;
      return matchPledgeStatusFilter(state, pledgeStatusFilter);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenized, pledgeSearchQuery, pledgeStatusFilter]);
  // 各状态筛选计数（chip 徽标）
  const pledgeStatusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    ['all', 'pledging', 'available', 'redeemed', 'burned', 'held'].forEach((key) => {
      counts[key] = tokenized.filter(({ state }) => matchPledgeStatusFilter(state, key)).length;
    });
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenized]);
  /** 质押弹窗第 2 步的在押占用：仅在货权真实锁定时返回——
   *  锁仓生效中（审批/入池/计息）= 原始锁仓全量；部分解押 = 原锁仓 − 已核付解押数量；其余态（可质押/已解押/已销毁等）无在押 */
  const computeLockedQuantities = (state: typeof tokenized[number]['state']): Record<string, number> | undefined => {
    if (!state.pledge?.lockedItems?.length) return undefined;
    if (['pledged', 'approved', 'transferred', 'accruing'].includes(state.pledgeStatus)) {
      return Object.fromEntries(state.pledge.lockedItems.map((li) => [li.itemName, li.quantity]));
    }
    if (state.pledgeStatus === 'partially_redeemed') {
      const settledUnlocked: Record<string, number> = {};
      state.redemptionHistory
        .filter((r) => r.approvalStatus === 'settled')
        .forEach((r) => r.unlockedItems.forEach((ui) => {
          settledUnlocked[ui.itemName] = (settledUnlocked[ui.itemName] || 0) + ui.quantity;
        }));
      const remaining = state.pledge.lockedItems
        .map((li) => ({ itemName: li.itemName, quantity: Math.max(0, li.quantity - (settledUnlocked[li.itemName] || 0)) }))
        .filter((li) => li.quantity > 0);
      return remaining.length ? Object.fromEntries(remaining.map((li) => [li.itemName, li.quantity])) : undefined;
    }
    return undefined;
  };

  /** 可发起质押：已交付且当前未质押（从未质押/已解押/再质押） */
  const pledgeable = tokenized.filter(({ state }) => ['available', 'redeemed', 'partially_redeemed', 're_pledged'].includes(state.pledgeStatus));
  /** 可发起解质押：在押（审批中/计息中）且无「已到账待核付」的在途解押（链上转账直驱，无申请单阶段） */
  const redeemable = tokenized.filter(({ state }) =>
    ['pledged', 'accruing'].includes(state.pledgeStatus)
    && !state.redemptionHistory.some((r) => r.approvalStatus === 'repaid'),
  );

  const selectedPledge = useMemo(() => {
    const direct = pledgeable.find((r) => r.receipt.id === selectedPledgeReceiptId);
    if (direct) return direct;
    // 被驳回的仓单可从卡片「修改并重新提交」进入第 2 步重提
    return tokenized.find((r) => r.receipt.id === selectedPledgeReceiptId && r.state.pledge?.approvalStatus === 'rejected') || null;
  }, [pledgeable, tokenized, selectedPledgeReceiptId]);
  /** 第 1/2 步从可解押列表取；第 3 步（转账中）合约正在处理、仓单已不在 redeemable，改从全量代币化仓单中取 */
  const selectedRedeem = useMemo(() =>
    redeemable.find((r) => r.receipt.id === selectedRedeemReceiptId)
    || (redeemStep === 3 ? tokenized.find((r) => r.receipt.id === selectedRedeemReceiptId) || null : null),
  [redeemable, tokenized, selectedRedeemReceiptId, redeemStep]);

  /** 解质押自动计算：应还本金 + 按日计提利息 = 应还合计（还款金额无需手工录入） */
  const redeemSelections = selectedRedeem ? buildSelections(selectedRedeem.receipt, redeemDrafts) : [];
  const selectedRedeemShare = redeemSelections.reduce((s, x) => s + x.valueShare, 0);
  const pledgeForRedeem = selectedRedeem?.state.pledge;
  const redeemPrincipal = pledgeForRedeem && pledgeForRedeem.valueShare > 0
    ? (pledgeForRedeem.releasedHkdap * selectedRedeemShare) / pledgeForRedeem.valueShare
    : 0;
  // 挂载时刻快照（Date.now 为不纯函数，渲染期不可直接调用；用 state 惰性初始化保证每次渲染取值一致）
  const [nowTs] = useState(() => Date.now());
  const redeemInterestDays = pledgeForRedeem?.approvedAt
    ? Math.max(0, Math.floor((nowTs - new Date(pledgeForRedeem.approvedAt).getTime()) / 86400000))
    : 0;
  const redeemInterest = config ? redeemPrincipal * (config.annualRate / 100) * (redeemInterestDays / 365) : 0;
  const redeemTotal = Math.round((redeemPrincipal + redeemInterest) * 100) / 100;

  /** 钱包签名转币目标（已审批·待代币入池的仓单） */
  const transferTarget = useMemo(() => tokenized.find((r) => r.receipt.id === transferDialogReceiptId) || null, [tokenized, transferDialogReceiptId]);
  const pledgeForTransfer = transferTarget?.state.pledge || null;

  const handleTransferToPool = async () => {
    if (!transferDialogReceiptId || !pledgeForTransfer) return;
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 900));
      const timestamp = Date.now();
      const txHash = `0x${timestamp.toString(16).padStart(8, '0')}...transfer`;
      const walletAddress = signerWallet === 'MetaMask' ? '0x9Wx4...F3b2' : '0x7Kq3...N8w6';
      recordTokenTransferred(transferDialogReceiptId, { signerWallet: `${signerWallet} · ${walletAddress}`, txHash }, '无锡仓商户');
      toast.success('签名确认成功 · 代币已入池，等待汇银放款', {
        description: `${formatTokenAmount(pledgeForTransfer.tokenAmount)} 个代币已转入汇银质押池 · ${signerWallet}（${walletAddress}）· TxHash ${txHash.slice(0, 14)}… · 汇银核验入池凭证后将按核定金额 ${formatReceiptValue(pledgeForTransfer.approvedAmount)} 放款 HKDAP`,
      });
      setTransferDialogReceiptId(null);
    } finally {
      setSubmitting(false);
    }
  };

  /** 汇总历史：全部仓单的质押记录 + 解质押记录（时间倒序）；带上发行方登记钱包地址供链上记录展示 */
  const allHistory = useMemo(() => {
    const pledges = receipts.flatMap(({ receipt, state }) =>
      state.pledgeHistory.map((p) => ({ kind: 'pledge' as const, receiptName: receipt.name, receiptNo: receipt.receiptNo, at: p.startedAt, record: p, walletAddress: state.issuerWalletAddress })),
    );
    const redemptions = receipts.flatMap(({ receipt, state }) =>
      state.redemptionHistory.map((r) => ({ kind: 'redemption' as const, receiptName: receipt.name, receiptNo: receipt.receiptNo, at: r.redeemedAt, record: r, walletAddress: state.issuerWalletAddress })),
    );
    return [...pledges, ...redemptions].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [receipts]);
  const pledgeHistoryCount = allHistory.filter((h) => h.kind === 'pledge').length;
  const redemptionHistoryCount = allHistory.filter((h) => h.kind === 'redemption').length;

  const initDrafts = (receipt: WarehouseReceipt) =>
    receipt.items.map((i) => ({ itemName: i.itemName, checked: true, quantity: String(i.quantity) }));

  /* ============ 质押流程 ============ */
  const openPledgeDialog = (preselectReceiptId?: string) => {
    setPledgeStep(1);
    setSelectedPledgeReceiptId(preselectReceiptId || null);
    setPledgeDrafts([]);
    setPledgeDialogOpen(true);
  };

  const goPledgeStep2 = () => {
    const target = pledgeable.find((r) => r.receipt.id === selectedPledgeReceiptId);
    if (!target) {
      toast.error('请先选择要质押的仓单');
      return;
    }
    setPledgeDrafts(initDrafts(target.receipt));
    setPledgeStep(2);
  };

  const handlePledge = async () => {
    if (!selectedPledgeReceiptId || !selectedPledge) return;
    const selections = buildSelections(selectedPledge.receipt, pledgeDrafts);
    if (selections.length === 0) {
      toast.error('请至少勾选一个货物品类并输入数量');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 700));
      submitPledge(selectedPledgeReceiptId, selections);
      const totalShare = selections.reduce((s, x) => s + x.valueShare, 0);
      toast.success('质押申请已提交，等待汇银质押池后台审核（人工定价）', {
        description: `选定 ${selections.length} 个品类 · 价值占比 ${totalShare.toFixed(4)}% · 对应 ${formatTokenAmount(totalShare / 100)} 个代币（系统自动计算）· 可在 SCF 质押信息页审批放款`,
      });
      setPledgeDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /* ============ 撤销 / 驳回重提 ============ */
  const handleCancelPledge = async (receiptId: string) => {
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      cancelPledge(receiptId, '无锡仓商户');
      toast.success('已撤销质押申请', { description: '货权已解锁，该仓单可再次发起质押' });
    } finally {
      setSubmitting(false);
    }
  };

  /** 被驳回后「修改并重新提交」：直接用驳回记录的锁仓明细预填，进第 2 步 */
  const reopenRejectedPledge = (receiptId: string) => {
    const target = tokenized.find((r) => r.receipt.id === receiptId);
    const rec = target?.state.pledge;
    if (!target || !rec) return;
    setSelectedPledgeReceiptId(receiptId);
    setPledgeDrafts(
      target.receipt.items.map((i) => {
        const li = rec.lockedItems.find((l) => l.itemName === i.itemName);
        return { itemName: i.itemName, checked: !!li, quantity: li ? String(li.quantity) : String(i.quantity) };
      }),
    );
    setPledgeStep(2);
    setPledgeDialogOpen(true);
  };

  /* ============ 解质押流程 ============ */
  const openRedeemDialog = (preselectReceiptId?: string) => {
    setRedeemStep(1);
    setSelectedRedeemReceiptId(preselectReceiptId || null);
    setRedeemDrafts([]);
    setRedeemDialogOpen(true);
  };

  const goRedeemStep2 = () => {
    const target = redeemable.find((r) => r.receipt.id === selectedRedeemReceiptId);
    if (!target) {
      toast.error('请先选择要解质押的仓单');
      return;
    }
    // 解押默认勾选当前在押的品类与数量
    const lockedMap: Record<string, number> = {};
    target.state.pledge?.lockedItems.forEach((li) => { lockedMap[li.itemName] = li.quantity; });
    setRedeemDrafts(target.receipt.items.map((i) => ({
      itemName: i.itemName,
      checked: Boolean(lockedMap[i.itemName]),
      quantity: String(lockedMap[i.itemName] || i.quantity),
    })));
    setRedeemStep(2);
  };

  const handleRedeem = async () => {
    if (!selectedRedeemReceiptId || !selectedRedeem) return;
    const selections = buildSelections(selectedRedeem.receipt, redeemDrafts);
    if (selections.length === 0) {
      toast.error('请至少勾选一个货物品类并输入数量');
      return;
    }
    if (redeemTotal <= 0) {
      toast.error('解押金额过小，请确认勾选品类与数量');
      return;
    }
    // 第 2 步确认仅本地暂存所选品类与应还本息（不落库）→ 直接进入第 3 步钱包签名转账
    setRedeemStep(3);
  };

  /** 第 3 步：钱包签名 · 将本息 HKDAP 转账至质押池（须与质押申请钱包一致）→ 此刻落记录 → 合约核对后自动解押 */
  const handleRedeemTransfer = async () => {
    if (!selectedRedeemReceiptId || !selectedRedeem || !pledgeForRedeem) return;
    const selections = buildSelections(selectedRedeem.receipt, redeemDrafts);
    if (selections.length === 0) return;
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 900));
      const timestamp = Date.now();
      const txHash = `0x${timestamp.toString(16).padStart(8, '0')}...repay`;
      const walletAddress = redeemSignerWallet === 'MetaMask' ? '0x9Wx4...F3b2' : '0x7Kq3...N8w6';
      const created = redeemPledge(selectedRedeemReceiptId, selections, {
        principal: redeemPrincipal,
        interest: redeemInterest,
        total: redeemTotal,
      }, { signerWallet: `${redeemSignerWallet} · ${walletAddress}`, walletAddress, txHash });
      if (!created) return;
      // 链上合约核对到账（演示：异步延迟后自动核付）→ 解质押 + 返还代币 + 仓库解锁
      await new Promise((resolve) => setTimeout(resolve, 1100));
      settleRedemption(selectedRedeemReceiptId, created.redemptionHistory.at(-1)!.id);
      toast.success('链上核付完成 · 解质押成功', {
        description: `本息 ${formatReceiptValue(redeemTotal)} HKDAP 已转入质押池（TxHash ${txHash.slice(0, 14)}…）· 合约核对通过后已返还 ${formatTokenAmount(selections.reduce((s, x) => s + x.valueShare, 0) / 100)} 个代币到钱包并解锁仓库（${selections.length} 个品类）`,
      });
      setRedeemDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /* ============ 历史记录渲染 ============ */
  const renderPledgeEntry = (receiptName: string, receiptNo: string, p: PledgeRecord, walletAddress?: string) => (
    <div key={p.id} className="border border-gray-200 rounded-xl p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Lock className="h-4 w-4 text-amber-600" />
        <span className="font-semibold text-gray-900 text-sm">{receiptName}</span>
        <span className="text-xs text-gray-400 font-mono">{receiptNo}</span>
        <Badge className={
          p.releasedAt ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100'
          : p.tokenTransferredAt ? 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100'
          : p.approvalStatus === 'approved' ? 'bg-blue-100 text-blue-800 hover:bg-blue-100'
          : p.approvalStatus === 'rejected' ? 'bg-red-100 text-red-700 hover:bg-red-100'
          : p.approvalStatus === 'cancelled' ? 'bg-gray-200 text-gray-500 hover:bg-gray-200'
          : 'bg-amber-100 text-amber-800 hover:bg-amber-100'
        }>
          {p.releasedAt ? '已放款（计息中）'
           : p.tokenTransferredAt ? '代币已入池 · 待放款'
           : p.approvalStatus === 'approved' ? '已审批 · 待代币入池'
           : p.approvalStatus === 'rejected' ? '审批被驳回'
           : p.approvalStatus === 'cancelled' ? '已撤销'
           : '质押池审核中（人工定价）'}
        </Badge>
        <span className="text-xs text-gray-400 ml-auto">{new Date(p.startedAt).toLocaleString('zh-CN')}</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-4 text-sm">
        <div><div className="text-[11px] text-gray-400">质押代币数量</div><div className="font-medium text-gray-800">{formatTokenAmount(p.tokenAmount)} 个</div></div>
        <div><div className="text-[11px] text-gray-400">价值占比</div><div className="font-medium text-gray-800">{p.valueShare.toFixed(4)}%</div></div>
        <div><div className="text-[11px] text-gray-400">核定金额（人工定价）</div><div className="font-medium text-gray-800">{formatReceiptValue(p.approvedAmount)}</div></div>
        <div><div className="text-[11px] text-gray-400">已释放 HKDAP</div><div className="font-medium text-emerald-700">{formatReceiptValue(p.releasedHkdap)}</div></div>
      </div>
      {/* 质押状态链：该笔记录在 审核→锁仓→入池→放款 各环节的状态（由记录字段推导） */}
      {(() => {
        const review = p.approvalStatus === 'pending' ? { text: '审核中（人工定价）', cls: 'text-amber-700' }
          : p.approvalStatus === 'approved' ? { text: '审核通过 ✓', cls: 'text-emerald-700' }
          : p.approvalStatus === 'rejected' ? { text: `已驳回${p.rejectReason ? ' · 可修改重提' : ''}`, cls: 'text-red-600' }
          : { text: '已撤销', cls: 'text-gray-400' };
        const lock = p.approvalStatus === 'cancelled' || p.approvalStatus === 'rejected' ? { text: '仓库已解锁（审核未通过）', cls: 'text-gray-400' }
          : { text: '仓库锁仓成功 ✓', cls: 'text-emerald-700' };
        const pool = p.tokenTransferredAt ? { text: `代币已入池 ✓${p.tokenTransferredAt ? ` · ${new Date(p.tokenTransferredAt).toLocaleDateString('zh-CN')}` : ''}`, cls: 'text-emerald-700' }
          : p.approvalStatus === 'approved' ? { text: '代币待入池（待签名转账）', cls: 'text-amber-700' }
          : p.approvalStatus === 'pending' ? { text: '待审核通过后入池', cls: 'text-gray-400' }
          : { text: '—', cls: 'text-gray-300' };
        const release = p.releasedAt ? { text: `已放款 ✓${p.releasedAt ? ` · ${new Date(p.releasedAt).toLocaleDateString('zh-CN')}` : ''}`, cls: 'text-emerald-700' }
          : p.tokenTransferredAt ? { text: '待放款（汇银核验后放款）', cls: 'text-amber-700' }
          : { text: '—', cls: 'text-gray-300' };
        const chainSteps = [
          { name: '① 仓库锁仓', ...lock },
          { name: '② 质押审核', ...review },
          { name: '③ 代币入池', ...pool },
          { name: '④ HKDAP 放款', ...release },
        ];
        return (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-2 rounded-lg border border-gray-200 bg-gray-50/60 p-2.5">
            {chainSteps.map((s) => (
              <div key={s.name} className="text-[11px] leading-relaxed">
                <div className="text-gray-400">{s.name}</div>
                <div className={`font-medium ${s.cls}`}>{s.text}</div>
              </div>
            ))}
          </div>
        );
      })()}
      <div className="flex flex-wrap gap-1.5">
        {p.lockedItems.map((li) => (
          <span key={li.itemName} className="text-[11px] bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 text-gray-700">
            {li.itemName} × {li.quantity}{li.unit}（{li.valueShare.toFixed(4)}%）
          </span>
        ))}
      </div>
      {/* 链上记录：用户钱包 → 质押池（RWA 代币入池）+ 质押池 → 用户钱包（HKDAP 放款） */}
      {(p.transferTxHash || p.hkdapReleaseTxHash) && (
        <div className="rounded-lg bg-indigo-50/60 border border-indigo-100 p-2.5 space-y-1.5">
          <div className="text-[11px] font-medium text-indigo-700 flex items-center gap-1">
            <Landmark className="h-3 w-3" /> 链上记录
          </div>
          {p.transferTxHash && (
            <div className="text-[11px] text-gray-600 leading-relaxed">
              <b className="text-gray-800">① 代币入池</b>：你的钱包 {p.transferSignerWallet || walletAddress || '钱包'}
              → 汇银质押池托管地址（0xHuiyin-PledgePool-0x7b6A…5fE2）· <b className="text-gray-800">{formatTokenAmount(p.tokenAmount)} 个 RWA 代币</b>
              {p.tokenTransferredAt ? ` · ${new Date(p.tokenTransferredAt).toLocaleString('zh-CN')}` : ''}
              <span className="font-mono text-gray-400"> · TxHash {p.transferTxHash.slice(0, 18)}…</span>
            </div>
          )}
          {p.hkdapReleaseTxHash && p.releasedHkdap > 0 && (
            <div className="text-[11px] text-gray-600 leading-relaxed">
              <b className="text-gray-800">② HKDAP 放款</b>：汇银质押池（{p.releaseSignerWallet || '汇银放款钱包'}）→ 你的钱包地址（{walletAddress || '质押登记钱包'}）· <b className="text-gray-800">{formatReceiptValue(p.releasedHkdap)} HKDAP</b>
              {p.releasedAt ? ` · ${new Date(p.releasedAt).toLocaleString('zh-CN')}` : ''}
              <span className="font-mono text-gray-400"> · TxHash {p.hkdapReleaseTxHash.slice(0, 18)}…</span>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderRedemptionEntry = (receiptName: string, receiptNo: string, r: RedemptionRecord, walletAddress?: string) => (
    <div key={r.id} className="border border-gray-200 rounded-xl p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Unlock className="h-4 w-4 text-blue-600" />
        <span className="font-semibold text-gray-900 text-sm">{receiptName}</span>
        <span className="text-xs text-gray-400 font-mono">{receiptNo}</span>
        <Badge className={
          r.approvalStatus === 'repaid' ? 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100'
          : r.approvalStatus === 'cancelled' ? 'bg-gray-200 text-gray-500 hover:bg-gray-200'
          : 'bg-blue-100 text-blue-800 hover:bg-blue-100'
        }>
          {r.approvalStatus === 'repaid' ? 'HKDAP 已到账 · 合约核对中'
           : r.approvalStatus === 'cancelled' ? '异常冻结 · 需风控核实'
           : '已解质押 · 货权已释放'}
        </Badge>
        <span className="text-xs text-gray-400 ml-auto">
          {r.settledAt ? `解质押完成 ${new Date(r.settledAt).toLocaleString('zh-CN')}` : `申请 ${new Date(r.redeemedAt).toLocaleString('zh-CN')}`}
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-4 text-sm">
        <div><div className="text-[11px] text-gray-400">解押代币数量</div><div className="font-medium text-gray-800">{formatTokenAmount(r.redeemedTokenAmount)} 个</div></div>
        <div><div className="text-[11px] text-gray-400">价值占比</div><div className="font-medium text-gray-800">{r.redeemedValueShare.toFixed(4)}%</div></div>
        <div><div className="text-[11px] text-gray-400">应还本息</div><div className="font-medium text-blue-700">
          {formatReceiptValue(r.repaidAmount)}
          <span className="text-[10px] text-gray-400 font-normal">（本金 {formatReceiptValue(r.principalAmount)} + 利息 {formatReceiptValue(r.interestAmount)}）</span>
        </div></div>
        <div><div className="text-[11px] text-gray-400">双指令</div><div className="font-medium text-emerald-700">
          {r.instructionWarehouse === 'done' && r.instructionPlatform === 'done' ? '仓库解锁 ✓ 返还代币 ✓' : '仓库解锁 … 返还代币 …'}
        </div></div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {r.unlockedItems.map((ui) => (
          <span key={ui.itemName} className="text-[11px] bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5 text-gray-700">
            {ui.itemName} × {ui.quantity}{ui.unit}（{ui.valueShare.toFixed(4)}%）
          </span>
        ))}
      </div>
      {/* 解押状态链：本息转账 → 合约核付 → 代币返还 → 仓库解锁（无人工审核，全部链上/合约自动驱动；双指令失败可重试） */}
      {(() => {
        const stepCls = { done: 'text-emerald-700', doing: 'text-amber-700', failed: 'text-red-600', na: 'text-gray-300' } as const;
        const repay = { text: `本息已到账 ✓${r.repaidAt ? ` · ${new Date(r.repaidAt).toLocaleDateString('zh-CN')}` : ''}`, cls: stepCls.done };
        const settle = r.approvalStatus === 'cancelled' ? { text: '异常冻结 · 需风控核实', cls: stepCls.failed }
          : r.approvalStatus === 'settled' ? { text: `合约核付通过 ✓${r.settledAt ? ` · ${new Date(r.settledAt).toLocaleDateString('zh-CN')}` : ''}`, cls: stepCls.done }
          : { text: '合约核对中（自动核付）', cls: stepCls.doing };
        const tokenBack = r.approvalStatus !== 'settled' ? { text: '待合约核付后返还', cls: stepCls.na }
          : r.instructionPlatform === 'done' ? { text: '代币已返还 ✓', cls: stepCls.done }
          : r.instructionPlatform === 'failed' ? { text: '返还指令失败 · 可重试', cls: stepCls.failed }
          : { text: '返还执行中…', cls: stepCls.doing };
        const unlock = r.approvalStatus !== 'settled' ? { text: '待合约核付后解锁', cls: stepCls.na }
          : r.instructionWarehouse === 'done' ? { text: '仓库已解锁 ✓', cls: stepCls.done }
          : r.instructionWarehouse === 'failed' ? { text: '解锁指令失败 · 可重试', cls: stepCls.failed }
          : { text: '解锁执行中…', cls: stepCls.doing };
        const chainSteps = [
          { name: '① 本息 HKDAP 转账', ...repay },
          { name: '② 合约核付', ...settle },
          { name: '③ 代币返还', ...tokenBack },
          { name: '④ 仓库解锁', ...unlock },
        ];
        return (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-2 rounded-lg border border-gray-200 bg-gray-50/60 p-2.5">
            {chainSteps.map((s) => (
              <div key={s.name} className="text-[11px] leading-relaxed">
                <div className="text-gray-400">{s.name}</div>
                <div className={`font-medium ${s.cls}`}>{s.text}</div>
              </div>
            ))}
          </div>
        );
      })()}
      {/* 链上记录：用户 → 质押池（HKDAP 本息）+ 质押池 → 用户钱包（RWA 代币解押返还） */}
      {(r.repayTxHash || r.returnTxHash) && (
        <div className="rounded-lg bg-indigo-50/60 border border-indigo-100 p-2.5 space-y-1.5">
          <div className="text-[11px] font-medium text-indigo-700 flex items-center gap-1">
            <Landmark className="h-3 w-3" /> 链上记录
          </div>
          {r.repayTxHash && (
            <div className="text-[11px] text-gray-600 leading-relaxed">
              <b className="text-gray-800">① 本息 HKDAP 转入质押池</b>：你的钱包 {r.repayFromWallet || walletAddress || '钱包'}
              → 汇银质押池（0xHuiyin-PledgePool-0x7b6A…5fE2）· <b className="text-gray-800">{formatReceiptValue(r.repaidAmount)} HKDAP</b>
              {r.repaidAt ? ` · ${new Date(r.repaidAt).toLocaleString('zh-CN')}` : ''}
              <span className="font-mono text-gray-400"> · TxHash {r.repayTxHash.slice(0, 18)}…</span>
            </div>
          )}
          {r.returnTxHash && (
            <div className="text-[11px] text-gray-600 leading-relaxed">
              <b className="text-gray-800">② RWA 代币解押返还</b>：质押池合约 → 你的钱包地址（{walletAddress || '质押登记钱包'}）· <b className="text-gray-800">{formatTokenAmount(r.redeemedTokenAmount)} 个</b>
              {r.settledAt ? ` · ${new Date(r.settledAt).toLocaleString('zh-CN')}` : ''}
              <span className="font-mono text-gray-400"> · TxHash {r.returnTxHash.slice(0, 18)}…</span>
            </div>
          )}
          {r.walletMatched !== undefined && (
            <div className={`text-[11px] ${r.walletMatched ? 'text-emerald-700' : 'text-red-600'}`}>
              {r.walletMatched ? '✓ 转账来源地址与质押登记地址一致，合约核验通过' : '⚠ 转账钱包地址与申请质押时不一致，请汇银风控介入核实'}
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderHistory = (filter: 'all' | 'pledge' | 'redemption') => {
    const list = allHistory.filter((h) => filter === 'all' || h.kind === filter);
    if (list.length === 0) {
      return <p className="text-center text-sm text-gray-400 py-8">暂无记录</p>;
    }
    return (
      <div className="space-y-3">
        {list.map((h) => h.kind === 'pledge'
          ? renderPledgeEntry(h.receiptName, h.receiptNo, h.record as PledgeRecord, h.walletAddress)
          : renderRedemptionEntry(h.receiptName, h.receiptNo, h.record as RedemptionRecord, h.walletAddress))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* 页头 + 总操作按钮 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Landmark className="h-6 w-6 text-emerald-600" />
            汇银质押池
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            质押 / 解质押（赎回）入口 · 销毁请前往
            <Link href="/issuer/warehouse/burn" className="text-emerald-700 font-medium underline underline-offset-2 mx-1">代币销毁</Link>
            页面
          </p>
        </div>
      </div>

      {/* 池级参数卡（SCF 后台可调，此处只读展示） */}
      {config && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Percent, label: '池级质押率', value: `${config.pledgeRate}%`, hint: '实际质押率由资方线下磋商人工核定' },
            { icon: CircleDollarSign, label: '年化利率', value: `${config.annualRate}%`, hint: '按日计提' },
            { icon: CalendarClock, label: '质押期限', value: `${config.termDays} 天`, hint: `宽限期 ${config.graceDays} 天` },
            { icon: Wallet, label: 'HKDAP 放款上限', value: `¥${config.hkdapCap.toLocaleString('zh-CN')}`, hint: '单仓单' },
          ].map((item) => (
            <Card key={item.label}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                </div>
                <div className="text-xl font-bold text-gray-900 mt-1">{item.value}</div>
                <div className="text-[11px] text-gray-400 mt-0.5">{item.hint}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* 操作引导：发起质押 / 发起解质押（置于「我的质押」模块上方） */}
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => openPledgeDialog()}
          className="group flex items-center gap-4 rounded-xl border-2 border-emerald-200 bg-gradient-to-r from-emerald-50 to-white p-4 text-left transition-all hover:border-emerald-400 hover:shadow-md"
        >
          <div className="h-11 w-11 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Lock className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-gray-900">发起质押</div>
            <div className="text-xs text-gray-500 mt-0.5">选择已代币化仓单与品类数量，提交质押池后台审核（人工定价）</div>
          </div>
          <Badge className="shrink-0 bg-emerald-100 text-emerald-800">可质押 {pledgeable.length} 张</Badge>
          <ChevronRight className="h-5 w-5 text-gray-300 group-hover:text-emerald-500 group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
        </button>
        <button
          type="button"
          onClick={() => openRedeemDialog()}
          className="group flex items-center gap-4 rounded-xl border-2 border-blue-200 bg-gradient-to-r from-blue-50 to-white p-4 text-left transition-all hover:border-blue-400 hover:shadow-md"
        >
          <div className="h-11 w-11 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Unlock className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-gray-900">发起解质押</div>
            <div className="text-xs text-gray-500 mt-0.5">选品类自动算本息 → 连接钱包签名转账 HKDAP 到质押池 → 合约核对到账自动解押解锁</div>
          </div>
          <Badge className="shrink-0 bg-blue-100 text-blue-800">可解押 {redeemable.length} 张</Badge>
          <ChevronRight className="h-5 w-5 text-gray-300 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
        </button>
      </div>

      {/* 代币列表（当前状态总览） */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">我的质押（{filteredTokenized.length}{(pledgeSearchQuery.trim() || pledgeStatusFilter !== 'all') ? ` / 共 ${tokenized.length}` : ''}）</CardTitle>
          <div className="flex flex-col sm:flex-row gap-2 mt-2">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                value={pledgeSearchQuery}
                onChange={(e) => setPledgeSearchQuery(e.target.value)}
                placeholder="搜索：仓单号 / 仓单名称"
                className="pl-9 h-9 text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'all', label: '全部' },
                { key: 'pledging', label: '质押中' },
                { key: 'available', label: '可质押' },
                { key: 'redeemed', label: '已解押' },
                { key: 'burned', label: '已销毁' },
                { key: 'held', label: '货权归汇银' },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPledgeStatusFilter(key)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition-colors ${pledgeStatusFilter === key ? 'bg-emerald-600 text-white font-medium' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  {label}
                  <span className={`text-[10px] ${pledgeStatusFilter === key ? 'text-emerald-100' : 'text-gray-400'}`}>{pledgeStatusCounts[key] ?? 0}</span>
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : tokenized.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <p className="text-sm text-gray-400">暂无已交付的仓单代币</p>
              <Button variant="outline" size="sm" asChild>
                <Link href="/issuer/warehouse">前往仓单代币化工作台发起铸币</Link>
              </Button>
            </div>
          ) : filteredTokenized.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-12">没有符合筛选条件的仓单，请调整搜索关键词或状态</p>
          ) : (
            filteredTokenized.map(({ receipt, state }) => {
              const pledge = state.pledge;
              const pendingRedemption = state.redemptionHistory.find((r) => r.approvalStatus === 'repaid') || null;
              const mintedAmount = state.mintDelivery?.mintedAmount ?? 1;
              const redeemedTokens = state.redemptionHistory
                .filter((r) => r.approvalStatus === 'settled')
                .reduce((s, r) => s + r.redeemedTokenAmount, 0);
              const activePledge = ['pledged', 'approved', 'transferred', 'accruing', 're_pledged'].includes(state.pledgeStatus);
              const burnedOrHeld = state.pledgeStatus === 'burned' || state.ownership === 'held_by_huiyin';
              const pledgedAmount = activePledge
                ? (pledge?.tokenAmount ?? mintedAmount)
                : state.pledgeStatus === 'partially_redeemed'
                  ? Math.max(0, mintedAmount - redeemedTokens)
                  : 0;
              const mintableAmount = burnedOrHeld ? 0 : Math.max(0, mintedAmount - pledgedAmount);
              return (
                <div key={receipt.id} className="border border-gray-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-gray-900">{receipt.name}</span>
                        <span className="text-xs text-gray-400 font-mono">{receipt.receiptNo}</span>
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        仓单价值 {formatReceiptValue(receipt.totalValue)} · 1 仓单 = 1 代币 · 各品类占比铸币时核定不变
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
                        <span className="text-gray-500">代币符号 <b className="text-gray-800 font-mono">{state.mintDelivery?.tokenSymbol || '—'}</b></span>
                        <span className="text-gray-500">铸币数量 <b className="text-gray-800">{formatTokenAmount(mintedAmount)} 个</b></span>
                        <span className="text-gray-500">已质押 <b className="text-gray-800">{formatTokenAmount(pledgedAmount)} 个</b></span>
                        <span className="text-gray-500">可质押 <b className="text-emerald-700">{formatTokenAmount(mintableAmount)} 个</b></span>
                      </div>
                    </div>
                    <Badge className={
                      state.pledgeStatus === 'accruing' ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100'
                      : state.pledgeStatus === 'pledged' ? 'bg-amber-100 text-amber-800 hover:bg-amber-100'
                      : state.pledgeStatus === 'approved' ? 'bg-blue-100 text-blue-800 hover:bg-blue-100'
                      : state.pledgeStatus === 'transferred' ? 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-100'
                    }>
                      {PLEDGE_STATUS_LABELS[state.pledgeStatus]}
                    </Badge>
                  </div>

                  {/* 质押详情 */}
                  {pledge && (
                    <div className="rounded-lg bg-gray-50 border border-gray-100 p-3 grid gap-2 sm:grid-cols-4 text-sm">
                      <div>
                        <div className="text-[11px] text-gray-400">质押代币数量</div>
                        <div className="font-medium text-gray-800">{formatTokenAmount(pledge.tokenAmount)} 个</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-gray-400">价值占比</div>
                        <div className="font-medium text-gray-800">{pledge.valueShare.toFixed(4)}%</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-gray-400">核定金额（人工定价）</div>
                        <div className="font-medium text-gray-800">{formatReceiptValue(pledge.approvedAmount)}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-gray-400">已释放 HKDAP</div>
                        <div className="font-medium text-emerald-700">{formatReceiptValue(pledge.releasedHkdap)}</div>
                      </div>
                    </div>
                  )}

                  {/* 质押审批中 · 可撤销 */}
                  {state.pledgeStatus === 'pledged' && pledge?.approvalStatus === 'pending' && (
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 rounded-lg bg-amber-50 border border-amber-200 p-3">
                      <div className="text-sm text-amber-700 flex items-center gap-2">
                        <Lock className="h-4 w-4 shrink-0" />
                        <span>质押申请审核中（人工定价）· 提交后仓库已锁仓对应品类</span>
                      </div>
                      <Button size="sm" variant="outline" className="border-amber-300 text-amber-700 shrink-0" onClick={() => handleCancelPledge(receipt.id)} disabled={submitting}>
                        <XCircle className="h-3.5 w-3.5 mr-1" /> 撤销申请
                      </Button>
                    </div>
                  )}

                  {/* 审批被驳回 · 货权已解锁 · 修改重新提交 / 撤销 */}
                  {pledge?.approvalStatus === 'rejected' && (
                    <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm">
                      <div className="text-red-700 flex items-center gap-2">
                        <XCircle className="h-4 w-4 shrink-0" />
                        <b>审批被驳回</b>：{pledge.rejectReason || '未填写理由'}{pledge.rejectedAt ? `（${new Date(pledge.rejectedAt).toLocaleString('zh-CN')}）` : ''}
                      </div>
                      <div className="mt-1 text-xs text-gray-500">仓库锁仓已解除（审核未通过即解锁货权），修改品类/数量后重新提交将重新锁仓并进入审核。</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={() => reopenRejectedPledge(receipt.id)}>
                          <Undo2 className="h-3.5 w-3.5 mr-1" /> 修改并重新提交
                        </Button>
                        <Button size="sm" variant="outline" className="border-gray-300 text-gray-600" onClick={() => handleCancelPledge(receipt.id)} disabled={submitting}>
                          撤销申请
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* 汇银已审批 · 待代币入池 → 钱包签名转入质押池 */}
                  {state.pledgeStatus === 'approved' && pledge && (
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 rounded-lg bg-blue-50 border border-blue-200 p-3">
                      <div className="text-sm text-gray-600">
                        汇银已审批通过，核定 <b className="text-blue-700">{formatReceiptValue(pledge.approvedAmount)}</b>
                        {pledge.contractNo ? <> · 合同 <span className="font-mono text-xs">{pledge.contractNo}</span></> : null}
                        <span className="block text-xs text-gray-400 mt-0.5">请用插件钱包 / WalletConnect 签名，将对应 RWA 代币转入汇银质押池</span>
                      </div>
                      <Button size="sm" className="bg-blue-600 hover:bg-blue-700 shrink-0" onClick={() => { setTransferDialogReceiptId(receipt.id); setSignerWallet('MetaMask'); }}>
                        <Wallet className="h-3.5 w-3.5 mr-1" /> 钱包签名 · 确认转入质押池
                      </Button>
                    </div>
                  )}

                  {/* 代币已入池 · 待汇银放款（汇银后台钱包签名放款后计息开始） */}
                  {state.pledgeStatus === 'transferred' && pledge && (
                    <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-3 text-sm text-indigo-700 flex items-center gap-2">
                      <Landmark className="h-4 w-4 shrink-0" />
                      <span>RWA 代币已签名转入汇银质押池（{pledge.transferSignerWallet || '钱包'}）· 等待汇银质押池风控岗核验入池凭证后放款 HKDAP（放款后计息开始）</span>
                    </div>
                  )}

                  {/* 解押本息已到账 · 合约核对中（链上在途，不可重复发起） */}
                  {state.pledgeStatus === 'accruing' && pendingRedemption && (
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 rounded-lg bg-indigo-50 border border-indigo-200 p-3 text-sm text-indigo-700">
                      <div className="flex items-center gap-2">
                        <Unlock className="h-4 w-4 shrink-0" />
                        <span>本息 {formatReceiptValue(pendingRedemption.repaidAmount)} HKDAP 已转入质押池 · 合约核对中（核对通过后自动解质押：返还代币到钱包 + 解锁仓库）</span>
                      </div>
                    </div>
                  )}

                  {/* 在押锁仓品类明细 */}
                  {pledge && pledge.lockedItems.length > 0 && (
                    <div className="rounded-lg border border-amber-100 bg-amber-50/50 p-3">
                      <div className="text-xs font-medium text-amber-700 mb-2">🔒 在押品类明细（锁仓仅发生在质押期间）</div>
                      <div className="flex flex-wrap gap-2">
                        {pledge.lockedItems.map((li) => (
                          <span key={li.itemName} className="text-xs bg-white border border-amber-200 rounded-full px-2.5 py-1 text-gray-700">
                            {li.itemName} × {li.quantity}{li.unit}（占比 {li.valueShare.toFixed(4)}%）
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 该仓单的质押/解押历史（折叠：点开展开仅本仓单的全部记录，复用全局渲染器） */}
                  {(() => {
                    const entryHistories = [
                      ...state.pledgeHistory.map((p) => ({ kind: 'pledge' as const, at: p.startedAt, record: p as PledgeRecord | RedemptionRecord })),
                      ...state.redemptionHistory.map((r) => ({ kind: 'redemption' as const, at: r.redeemedAt, record: r as PledgeRecord | RedemptionRecord })),
                    ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
                    if (entryHistories.length === 0) return null;
                    const expandedKey = `card_${receipt.id}`;
                    return (
                      <div className="rounded-lg border border-gray-200 bg-gray-50/60">
                        <button
                          type="button"
                          className="w-full flex items-center gap-2 px-3 py-2.5 text-xs font-medium text-gray-600 hover:text-gray-900 transition-colors"
                          onClick={() => setExpandedCardHistory((prev) => (prev.has(expandedKey) ? new Set([...prev].filter((k) => k !== expandedKey)) : new Set(prev).add(expandedKey)))}
                        >
                          {expandedCardHistory.has(expandedKey) ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                          <History className="h-3.5 w-3.5 text-gray-400" />
                          该仓单的质押 / 解押历史（{entryHistories.length} 条：质押 {state.pledgeHistory.length} · 解押 {state.redemptionHistory.length}）
                        </button>
                        {expandedCardHistory.has(expandedKey) && (
                          <div className="px-3 pb-3 space-y-2">
                            {entryHistories.map((h) => h.kind === 'pledge'
                              ? renderPledgeEntry(receipt.name, receipt.receiptNo, h.record as PledgeRecord, state.issuerWalletAddress)
                              : renderRedemptionEntry(receipt.name, receipt.receiptNo, h.record as RedemptionRecord, state.issuerWalletAddress))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 质押 / 解质押历史记录 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <History className="h-4 w-4 text-gray-500" />
            质押 / 解质押历史记录
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="all">
            <TabsList>
              <TabsTrigger value="all">全部（{allHistory.length}）</TabsTrigger>
              <TabsTrigger value="pledge">质押记录（{pledgeHistoryCount}）</TabsTrigger>
              <TabsTrigger value="redemption">解质押记录（{redemptionHistoryCount}）</TabsTrigger>
            </TabsList>
            <TabsContent value="all" className="mt-4">{renderHistory('all')}</TabsContent>
            <TabsContent value="pledge" className="mt-4">{renderHistory('pledge')}</TabsContent>
            <TabsContent value="redemption" className="mt-4">{renderHistory('redemption')}</TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* 钱包签名转入质押池 Dialog（汇银审批通过后 · 发行方签名确认转代币入池） */}
      <Dialog open={transferDialogReceiptId !== null} onOpenChange={(open) => { if (!open) setTransferDialogReceiptId(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-blue-600" />
              钱包签名 · 确认转入质押池
            </DialogTitle>
            <DialogDescription>
              汇银已审批通过（核定金额 + 合同已归档）。请用插件钱包 / WalletConnect 签名确认，将对应 RWA 代币转账至汇银质押池托管地址
            </DialogDescription>
          </DialogHeader>
          {pledgeForTransfer && transferTarget && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium">{transferTarget.receipt.name} · {transferTarget.receipt.receiptNo}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">代币符号</span><span className="font-medium font-mono">{transferTarget.state.mintDelivery?.tokenSymbol || '—'}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">转账代币</span><span className="font-medium">{formatTokenAmount(pledgeForTransfer.tokenAmount)} 个（占比 {pledgeForTransfer.valueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">审批核定</span><span className="font-medium">{formatReceiptValue(pledgeForTransfer.approvedAmount)}</span></div>
                {pledgeForTransfer.contractNo && <div className="flex justify-between"><span className="text-gray-500">合同编号</span><span className="font-medium font-mono text-xs">{pledgeForTransfer.contractNo}</span></div>}
                <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">目标地址（质押池托管）</span><span className="font-medium font-mono text-xs break-all text-right">0xHuiyin-PledgePool-0x7b6A…5fE2</span></div>
              </div>
              <div className="space-y-1.5">
                <Label>签名钱包</Label>
                <Select value={signerWallet} onValueChange={setSignerWallet}>
                  <SelectTrigger className="w-full h-11"><SelectValue placeholder="选择钱包" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MetaMask">MetaMask 插件钱包</SelectItem>
                    <SelectItem value="WalletConnect">WalletConnect</SelectItem>
                    <SelectItem value="OKX Wallet">OKX Wallet</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-gray-400">签名后模拟链上转账（代币进入汇银质押池地址）；汇银确认代币入池后放款</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferDialogReceiptId(null)}>取消</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleTransferToPool} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Wallet className="h-4 w-4 mr-1" />}
              签名确认 · 转币入池
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 质押 Dialog（两步：① 选择仓单 → ② 选择品类/数量/效期） */}
      <Dialog open={pledgeDialogOpen} onOpenChange={setPledgeDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-emerald-600" />
              发起质押{pledgeStep === 2 ? ' · 选择品类与数量' : ' · 选择仓单'}
            </DialogTitle>
            <DialogDescription>
              {pledgeStep === 1
                ? '第 1 步：选择已代币化（已交付）的仓单'
                : '第 2 步：勾选货物品类并输入数量 → 系统按价值占比自动计算对应代币数量 → 提交质押池后台审核（人工定价）'}
            </DialogDescription>
          </DialogHeader>

          {pledgeStep === 1 ? (
            <div className="space-y-3">
              <ReceiptPicker
                entries={pledgeable}
                selectedId={selectedPledgeReceiptId}
                onSelect={setSelectedPledgeReceiptId}
                emptyText="暂无可质押的仓单（需先完成铸币并交付；已全额在押的仓单不可重复质押）"
                extraInfo={({ state }) => PLEDGE_STATUS_LABELS[state.pledgeStatus]}
              />
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-gray-400">共 {pledgeable.length} 张可质押仓单</p>
                <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={!selectedPledgeReceiptId} onClick={goPledgeStep2}>
                  下一步：选择品类 <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          ) : selectedPledge && (
            <div className="space-y-4">
              <div className="flex justify-between items-center rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 text-sm">
                <div>
                  <span className="text-gray-600">{selectedPledge.receipt.name}</span>
                  <span className="text-xs text-gray-400 ml-2 font-mono">{selectedPledge.receipt.receiptNo}</span>
                </div>
                <span className="font-bold text-emerald-700">{formatReceiptValue(selectedPledge.receipt.totalValue)}</span>
              </div>
              <ItemSelectionTable receipt={selectedPledge.receipt} drafts={pledgeDrafts} onChange={setPledgeDrafts}
                lockedQuantities={computeLockedQuantities(selectedPledge.state)}
                lockedLabel="在押" />
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                🔒 锁仓仅发生在质押期间——仓库仅锁定勾选品类及数量，未勾选品类随时可提走。
                {config ? `池级默认质押率 ${config.pledgeRate}%（实际由资方线下磋商人工核定）。` : ''}
              </div>
              <div className="flex items-center justify-between">
                <Button variant="ghost" onClick={() => setPledgeStep(1)}>← 重新选择仓单</Button>
                <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handlePledge} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Lock className="h-4 w-4 mr-1" />}
                  确认计算结果并提交质押审核
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 解质押 Dialog（三步：① 选择在押仓单 → ② 选择品类+自动算本息 → ③ 连接钱包签名转账 HKDAP） */}
      <Dialog open={redeemDialogOpen} onOpenChange={setRedeemDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Unlock className="h-4 w-4 text-blue-600" />
              发起解质押{redeemStep === 1 ? ' · 选择仓单' : redeemStep === 2 ? ' · 选择品类与数量' : ' · 钱包签名转账 HKDAP'}
            </DialogTitle>
            <DialogDescription>
              {redeemStep === 1
                ? '第 1 步：选择当前在押（审批中/计息中）的仓单'
                : redeemStep === 2
                  ? '第 2 步：勾选要解押的品类并输入数量 → 系统自动计算应还本金 + 利息（HKDAP）'
                  : '第 3 步：连接钱包（须与申请质押时的钱包地址一致）→ 签名将本息 HKDAP 转账至质押池 → 合约核对到账后自动解质押'}
            </DialogDescription>
          </DialogHeader>

          {redeemStep === 1 ? (
            <div className="space-y-3">
              <ReceiptPicker
                entries={redeemable}
                selectedId={selectedRedeemReceiptId}
                onSelect={setSelectedRedeemReceiptId}
                emptyText="暂无在押仓单可解质押（在押状态：质押审批中 / 计息中）"
                extraInfo={({ state }) => `${PLEDGE_STATUS_LABELS[state.pledgeStatus]} · 在押 ${formatTokenAmount(state.pledge?.tokenAmount || 0)} 个代币`}
              />
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-gray-400">共 {redeemable.length} 张在押仓单</p>
                <Button className="bg-blue-600 hover:bg-blue-700" disabled={!selectedRedeemReceiptId} onClick={goRedeemStep2}>
                  下一步：选择品类 <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          ) : redeemStep === 2 ? (
            selectedRedeem && (
              <div className="space-y-4">
                <ItemSelectionTable
                  receipt={selectedRedeem.receipt}
                  drafts={redeemDrafts}
                  onChange={setRedeemDrafts}
                  lockedQuantities={Object.fromEntries((selectedRedeem.state.pledge?.lockedItems || []).map((li) => [li.itemName, li.quantity]))}
                  lockedLabel="在押"
                  totalColumnLabel="在押总量"
                  availableColumnLabel="可解质押数量"
                  availableHint=""
                  extraCalc={[
                    { label: '借款本金', value: formatReceiptValue(redeemPrincipal) },
                    { label: `利息（计息 ${redeemInterestDays} 天）`, value: formatReceiptValue(redeemInterest) },
                    { label: '应还合计', value: formatReceiptValue(redeemTotal), accent: true },
                  ]}
                />
                <div className="space-y-1.5">
                  <Label>应还本息（HKDAP · 系统自动计算）</Label>
                  <div className="rounded-md border border-gray-200 bg-blue-50 px-3 py-2.5 text-lg font-bold text-blue-700">
                    {formatReceiptValue(redeemTotal)} HKDAP
                  </div>
                  <p className="text-xs text-gray-400">应还金额 = 本金（按解押占比折算已放款）+ 利息（年化 {config?.annualRate ?? 8.5}% · 按日计提 {redeemInterestDays} 天）；无需手工录入。下一步将以该金额发起链上转账。</p>
                </div>
                <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-800">
                  下一步：连接钱包并将应还本息 HKDAP 签名转账至质押池——转账钱包地址必须与申请质押时的钱包地址一致；质押池合约核对到账无误后，自动将对应仓单 RWA 代币解押返还到你的钱包，并通知仓库系统解锁所选品类及数量。
                </div>
                <div className="flex items-center justify-between">
                  <Button variant="ghost" onClick={() => setRedeemStep(1)}>← 重新选择仓单</Button>
                  <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleRedeem} disabled={submitting}>
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ArrowRight className="h-4 w-4 mr-1" />}
                    下一步：连接钱包签名转账
                  </Button>
                </div>
              </div>
            )
          ) : selectedRedeem && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium">{selectedRedeem.receipt.name} · <span className="font-mono text-xs">{selectedRedeem.receipt.receiptNo}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">解押代币</span><span className="font-medium">{formatTokenAmount(redeemSelections.reduce((s, x) => s + x.valueShare, 0) / 100)} 个（占比 {redeemSelections.reduce((s, x) => s + x.valueShare, 0).toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">本金</span><span className="font-medium">{formatReceiptValue(redeemPrincipal)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">利息（计息 {redeemInterestDays} 天）</span><span className="font-medium">{formatReceiptValue(redeemInterest)}</span></div>
                <div className="flex justify-between border-t border-gray-100 pt-1"><span className="text-gray-500">转账金额</span><span className="font-bold text-blue-700 text-base">{formatReceiptValue(redeemTotal)} HKDAP</span></div>
                <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">收款地址（质押池）</span><span className="font-medium font-mono text-xs break-all text-right">0xHuiyin-PledgePool-0x7b6A…5fE2</span></div>
              </div>
              <div className="space-y-1.5">
                <Label>签名钱包</Label>
                <Select value={redeemSignerWallet} onValueChange={setRedeemSignerWallet}>
                  <SelectTrigger className="w-full h-11"><SelectValue placeholder="连接钱包" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MetaMask">MetaMask 插件钱包</SelectItem>
                    <SelectItem value="WalletConnect">WalletConnect</SelectItem>
                    <SelectItem value="OKX Wallet">OKX Wallet</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 flex items-start gap-2">
                <Wallet className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  <b>请务必使用申请质押时的那个钱包地址</b>（{selectedRedeem.state.issuerWalletAddress || '质押申请钱包'}）发起本次转账——质押池合约将校验转账来源地址与质押登记地址的一致性，地址不一致将无法自动解质押。
                </span>
              </div>
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-800">
                签名后：① 本息 HKDAP 转入质押池（链上记录 TxHash）→ ② 质押池合约核对到账金额与来源地址无误 → ③ 自动解质押：仓单 RWA 代币转账回你的钱包 + 通知仓库系统解除所选品类锁仓，全程无需汇银人工审核。
              </div>
              <div className="flex items-center justify-between">
                <Button variant="ghost" onClick={() => setRedeemStep(2)}>← 返回修改品类</Button>
                <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleRedeemTransfer} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Wallet className="h-4 w-4 mr-1" />}
                  签名确认 · 转账 {formatReceiptValue(redeemTotal)} HKDAP
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
