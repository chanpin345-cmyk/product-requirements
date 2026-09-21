'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Landmark, Loader2, Lock, Unlock,
  Wallet, History, Calculator, ChevronRight, ChevronDown, ArrowRight, Undo2, XCircle, Search, ShieldCheck, Building2, CalendarClock,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  getAllReceiptsWithState, submitPledge, redeemPledge, resubmitRedemption, confirmRedemptionRepayment, recordTokenTransferred, PLEDGE_STATUS_LABELS,
  useWarehouseTokenizationSignal, getRedemptionDueAmounts, getPledgeAnnualRate, getPledgeLoanTermDays, getPledgeAccruedLoanDays, getPledgeFullTermInterest, getReceiptLoanTotals,
  type ItemSelection, type PledgeRecord, type PledgeStatus, type RedemptionRecord,
} from '@/lib/warehouse-tokenization';
import {
  formatReceiptValue, formatTokenAmount, getUnitValueShare, type WarehouseReceipt,
} from '@/lib/warehouse-receipts';
import { getPledgePoolConfig, usePledgePoolConfigSignal, type PledgePoolConfig } from '@/lib/pledge-pool-config';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { hasWarehouseIssuerProfile, useWarehouseIssuerProfileSignal } from '@/lib/warehouse-issuer-profile';
import { WarehouseIssuerProfileDialog } from '@/components/issuer/warehouse-issuer-profile-dialog';

/** V7.10 状态徽章展示规则：主流程在途状态长期展示；终态/空闲态（可质押/已解押/部分解押/已销毁/再质押等）仅在进入后 24 小时内展示，避免历史仓单徽章常驻噪声 */
const PLEDGE_BADGE_ACTIVE_STATUSES: PledgeStatus[] = ['pledged', 'approved', 'transferred', 'accruing'];
const PLEDGE_BADGE_TERMINAL_DISPLAY_MS = 24 * 3600 * 1000;

/** 解质押在途子状态徽标（与质押链状态并列展示，体现一仓单同时处于多工作流阶段） */
const REDEMPTION_INFLIGHT_LABELS: Record<string, { label: string; badgeClass: string }> = {
  pending_review: { label: '解质押审批中', badgeClass: 'bg-amber-100 text-amber-800 hover:bg-amber-100' },
  approved: { label: '待确认还款', badgeClass: 'bg-blue-100 text-blue-800 hover:bg-blue-100' },
  repaid: { label: '待汇银确认回款', badgeClass: 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100' },
};

/** 筛选标签激活态配色（按工作流阶段区分，一眼区分需关注程度） */
const FILTER_TAB_ACTIVE_COLORS: Record<string, string> = {
  all: 'bg-emerald-600 text-white font-medium',
  todo: 'bg-red-600 text-white font-medium',
  pledge_pending: 'bg-amber-600 text-white font-medium',
  pledge_approved: 'bg-blue-600 text-white font-medium',
  accruing: 'bg-emerald-600 text-white font-medium',
  redeem_pending_review: 'bg-amber-600 text-white font-medium',
  redeem_approved: 'bg-blue-600 text-white font-medium',
  redeem_repaid: 'bg-indigo-600 text-white font-medium',
  available: 'bg-emerald-600 text-white font-medium',
  redeemed: 'bg-gray-500 text-white font-medium',
  burned: 'bg-gray-700 text-white font-medium',
  held: 'bg-red-700 text-white font-medium',
};

/** 解押核算参考利率（演示快照；实际利率由资方线下磋商人工定价，申请阶段不向用户展示金额口径） */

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
    .map((d): ItemSelection | null => {
      const item = receipt.items.find((i) => i.itemName === d.itemName);
      if (!item) return null;
      const qty = Math.min(Number(d.quantity) || 0, item.quantity);
      const unitValueShare = getUnitValueShare(item);
      return {
        itemName: item.itemName,
        spec: item.spec,
        batchNo: item.batchNo,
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
  /** 场景模式：pledge=可质押（余量=仓单量−在押量）；redeem=可解质押（总量/余量均以在押量为准） */
  mode = 'pledge',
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
  mode?: 'pledge' | 'redeem';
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
              <th className="px-3 py-2 font-medium">批次</th>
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
              const lockedQty = lockedQuantities?.[item.itemName] || 0;
              /** 解押模式：总量/可解押量都以「在押量」为准；质押模式：总量=仓单量，可质押=仓单量−在押量 */
              const quantityCap = mode === 'redeem' ? lockedQty : item.quantity;
              const totalQty = mode === 'redeem' ? lockedQty : item.quantity;
              const availableQty = mode === 'redeem' ? lockedQty : Math.max(0, item.quantity - lockedQty);
              const qty = draft.checked ? Math.min(Number(draft.quantity) || 0, quantityCap) : 0;
              return (
                <tr key={item.itemName} className={`border-b border-gray-50 last:border-0 ${draft.checked ? 'bg-emerald-50/40' : ''}`}>
                  <td className="px-3 py-2.5">
                    <Checkbox
                      checked={draft.checked}
                      onCheckedChange={(v) => update(item.itemName, { checked: v === true, quantity: v ? String(quantityCap) : draft.quantity })}
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="text-gray-800">{item.itemName}</div>
                    <div className="text-[11px] text-gray-400">占比 {item.valueShare}%</div>
                  </td>
                  <td className="px-3 py-2.5 text-gray-500 text-xs font-mono">{item.batchNo || '—'}</td>
                  <td className="px-3 py-2.5 text-gray-500 text-xs">{item.expiryDate}</td>
                  <td className="px-3 py-2.5 text-right text-gray-500">
                    {totalQty} {item.unit}
                    {mode !== 'redeem' && lockedQty > 0 && (
                      <div className="text-[10px] text-amber-600">{lockedLabel || '在押'} {lockedQty}{item.unit}</div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right text-gray-500">
                    {availableQty} {item.unit}
                    {lockedQty > 0 && availableHint && <div className="text-[10px] text-blue-600">{availableHint}</div>}
                  </td>
                  <td className="px-3 py-2.5">
                    <Input
                      type="number"
                      min={0}
                      max={quantityCap}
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
                <span className="font-semibold text-gray-900 font-mono">{receipt.receiptNo}</span>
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

/** 质押单选择器（V7.3）：发起解质押第 1 步改为选择质押单（而非仓单） */
function PledgeRecordPicker({
  entries,
  selectedId,
  onSelect,
  emptyText,
}: {
  entries: { receipt: WarehouseReceipt; state: { pledgeStatus: PledgeStatus; pledge?: PledgeRecord }; pledge: PledgeRecord }[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  emptyText: string;
}) {
  if (entries.length === 0) {
    return <p className="text-center text-sm text-gray-400 py-8">{emptyText}</p>;
  }
  return (
    <div className="space-y-2">
      {entries.map(({ receipt, state, pledge }) => (
        <button
          key={pledge.id}
          type="button"
          onClick={() => onSelect(pledge.id)}
          className={`w-full text-left border rounded-xl p-3 transition-colors ${selectedId === pledge.id ? 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-400' : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-gray-900 font-mono text-sm">质押单 {pledge.id}</span>
                <span className="text-xs text-gray-400 font-mono">{receipt.receiptNo}</span>
                <Badge className={state.pledgeStatus === 'accruing' ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100' : 'bg-amber-100 text-amber-700 hover:bg-amber-100'}>
                  {PLEDGE_STATUS_LABELS[state.pledgeStatus]}
                </Badge>
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                在押 {formatTokenAmount(pledge.tokenAmount)} 个代币（占比 {pledge.valueShare.toFixed(4)}%）· 核定 {formatReceiptValue(pledge.approvedAmount)} · 已放款 {formatReceiptValue(pledge.releasedHkdap)} · 期限 {pledge.termDays} 天{pledge.annualRate !== undefined ? ` · 年化 ${pledge.annualRate}% · 借款周期 ${pledge.loanTermDays ?? pledge.termDays} 天` : ''}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-sm font-bold text-emerald-700">{formatReceiptValue(pledge.releasedHkdap)}</span>
              {selectedId === pledge.id && <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white">已选</Badge>}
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
 * 发起解质押（选在押仓单 → 选品类+期望还款日期 → 提交申请 → 汇银管理员核算审核 → 查看审核结果确认还款 → 汇银确认回款后解押解锁）。
 * 下方支持查看自己的全部质押 / 解质押历史记录。
 */
export default function PledgePoolPage() {
  // 池钱包地址（V5.6）：RWA 代币接收地址（托管）与 HKDAP 接收地址（还款收款）——汇银财务管理员配置，此处只读展示
  usePledgePoolConfigSignal();
  const [poolConfig, setPoolConfig] = useState<PledgePoolConfig | null>(null);
  const warehouseSignal = useWarehouseTokenizationSignal();
  const profileSignal = useWarehouseIssuerProfileSignal();
  const [mounted, setMounted] = useState(false);
  /** 企业信息完善状态（联合登录后未完善不可发起质押/解质押/入池/还款） */
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [profileComplete, setProfileComplete] = useState(true);

  // 质押流程（两步：选仓单 → 选品类 + 录入稳定币接收钱包地址）
  const [pledgeDialogOpen, setPledgeDialogOpen] = useState(false);
  const [pledgeStep, setPledgeStep] = useState<1 | 2>(1);
  const [selectedPledgeReceiptId, setSelectedPledgeReceiptId] = useState<string | null>(null);
  const [pledgeDrafts, setPledgeDrafts] = useState<SelectionDraft[]>([]);
  /** 稳定币（HKDAP）接收钱包地址：放款时由第三方托管钱包系统转账至该地址 */
  const [stablecoinWallet, setStablecoinWallet] = useState('');

  // 解质押流程（两步弹窗：选在押仓单 → 选品类 + 填期望还款日期 → 提交申请待汇银核算审核；
  // 审核结果与还款确认在该仓单卡片内进行）
  const [redeemDialogOpen, setRedeemDialogOpen] = useState(false);
  const [redeemStep, setRedeemStep] = useState<1 | 2>(1);
  const [selectedRedeemReceiptId, setSelectedRedeemReceiptId] = useState<string | null>(null);
  /** 第 1 步选中的质押单 ID（V7.3 按质押单选择；其 receiptId 经 redeemablePledges 映射） */
  const [selectedRedeemPledgeId, setSelectedRedeemPledgeId] = useState<string | null>(null);
  const [redeemDrafts, setRedeemDrafts] = useState<SelectionDraft[]>([]);
  /** 期望还款日期（解质押申请字段，默认 +7 天） */
  const [redeemRepayDate, setRedeemRepayDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  /** 还款钱包地址（本息 HKDAP 由第三方托管钱包系统从该地址线下转账至质押池） */
  const [repayWallet, setRepayWallet] = useState('');
  /** 被驳回申请「修改并重新提交」的记录 id（复用解质押弹窗第 2 步，提交走 resubmitRedemption） */
  const [resubmitRedemptionId, setResubmitRedemptionId] = useState<string | null>(null);
  /** 审核结果弹窗（展示汇银核定本息与最晚还款日期 → 用户确认后进入还款） */
  const [repayDialogReceiptId, setRepayDialogReceiptId] = useState<string | null>(null);
  const [repayDialogRedemptionId, setRepayDialogRedemptionId] = useState<string | null>(null);
  /** 第三方托管钱包系统还款转账流水号（线下操作完成后回填，标记已还款必填） */
  const [repayCustodyRefNo, setRepayCustodyRefNo] = useState('');

  // 钱包签名转代币入池（汇银审批通过后：已审批 · 待代币入池 → 签名转入质押池）
  const [transferDialogReceiptId, setTransferDialogReceiptId] = useState<string | null>(null);
  const [signerWallet, setSignerWallet] = useState('MetaMask');

  const [submitting, setSubmitting] = useState(false);
  /** 发起质押弹窗演示开关：模拟仓库锁仓异步回执失败（V7.5） */
  const [simulateLockFail, setSimulateLockFail] = useState(false);
  /** 「我的质押」卡片内展开的仓单历史 key 集合（card_<receiptId>） */
  const [expandedCardHistory, setExpandedCardHistory] = useState<Set<string>>(new Set());
  /** 「我的质押」列表检索：搜索（仓单号/名称模糊）+ 状态筛选 */
  const [pledgeSearchQuery, setPledgeSearchQuery] = useState('');
  const [pledgeStatusFilter, setPledgeStatusFilter] = useState('all');

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (mounted) setPoolConfig(getPledgePoolConfig());
  }, [mounted, warehouseSignal]);
  // 企业信息完善状态（同工作台口径：未完善拦截质押/解质押等融资操作）
  useEffect(() => {
    setProfileComplete(hasWarehouseIssuerProfile());
  }, [profileSignal, mounted]);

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
      case 'todo': return (
        (ps === 'pledged' && state.pledge?.approvalStatus === 'rejected')
        || (ps === 'available' && state.pledge?.lockStatus === 'failed')
        || ps === 'approved'
        || state.redemptionHistory.some((r) => r.approvalStatus === 'approved')
      );
      case 'pledge_pending': return ps === 'pledged';
      case 'pledge_approved': return ps === 'approved';
      case 'accruing': return ['transferred', 'accruing'].includes(ps);
      case 'redeem_pending_review': return state.redemptionHistory.some((r) => r.approvalStatus === 'pending_review');
      case 'redeem_approved': return state.redemptionHistory.some((r) => r.approvalStatus === 'approved');
      case 'redeem_repaid': return state.redemptionHistory.some((r) => r.approvalStatus === 'repaid');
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
    return tokenized
      .filter(({ receipt, state }) => {
        const matchQ = !q || receipt.name.toLowerCase().includes(q) || receipt.receiptNo.toLowerCase().includes(q);
        if (!matchQ) return false;
        return matchPledgeStatusFilter(state, pledgeStatusFilter);
      })
      .sort((a, b) => {
        const aTodo = matchPledgeStatusFilter(a.state, 'todo') ? 1 : 0;
        const bTodo = matchPledgeStatusFilter(b.state, 'todo') ? 1 : 0;
        return bTodo - aTodo;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenized, pledgeSearchQuery, pledgeStatusFilter]);
  // 各状态筛选计数（chip 徽标）
  const pledgeStatusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    ['all', 'todo', 'pledge_pending', 'pledge_approved', 'accruing', 'redeem_pending_review', 'redeem_approved', 'redeem_repaid', 'available', 'redeemed', 'burned', 'held'].forEach((key) => {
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
  /** 可发起解质押：在押（审批中/计息中）且无进行中的解押申请（待审核/待还款/待确认回款均在途） */
  const redeemable = tokenized.filter(({ state }) =>
    ['pledged', 'accruing'].includes(state.pledgeStatus)
    && !state.redemptionHistory.some((r) => ['pending_review', 'approved', 'repaid'].includes(r.approvalStatus)),
  );

  /** 可解押的质押单列表（V7.3 质押单粒度）：从可解押仓单展开为活跃质押单，每项含仓单信息 */
  const redeemablePledges = useMemo(() =>
    redeemable
      .filter(({ state }) => state.pledge)
      .map(({ receipt, state }) => ({ receipt, state, pledge: state.pledge! })),
  [redeemable]);

  const selectedPledge = useMemo(() => {
    const direct = pledgeable.find((r) => r.receipt.id === selectedPledgeReceiptId);
    if (direct) return direct;
    // 被驳回 / 锁仓失败（V7.5）的仓单可从卡片「修改并重新提交」进入第 2 步重提
    return tokenized.find((r) => r.receipt.id === selectedPledgeReceiptId && (r.state.pledge?.approvalStatus === 'rejected' || r.state.pledge?.lockStatus === 'failed')) || null;
  }, [pledgeable, tokenized, selectedPledgeReceiptId]);
  /** 解质押弹窗取仓单：正常从可解押列表取；被驳回重提时从全量代币化仓单中取 */
  const selectedRedeem = useMemo(() =>
    redeemablePledges.find((r) => r.pledge.id === selectedRedeemPledgeId)
    || redeemable.find((r) => r.receipt.id === selectedRedeemReceiptId)
    || (resubmitRedemptionId ? tokenized.find((r) => r.receipt.id === selectedRedeemReceiptId) || null : null),
  [redeemablePledges, redeemable, tokenized, selectedRedeemPledgeId, selectedRedeemReceiptId, resubmitRedemptionId]);

  /** 还款弹窗目标：审核通过的解押记录 */
  const repayTarget = useMemo(() => {
    if (!repayDialogReceiptId || !repayDialogRedemptionId) return null;
    const entry = tokenized.find((r) => r.receipt.id === repayDialogReceiptId);
    const redemption = entry?.state.redemptionHistory.find((r) => r.id === repayDialogRedemptionId);
    if (!entry || !redemption || redemption.approvalStatus !== 'approved') return null;
    return { receipt: entry.receipt, state: entry.state, redemption };
  }, [tokenized, repayDialogReceiptId, repayDialogRedemptionId]);
  const repayDue = repayTarget ? getRedemptionDueAmounts(repayTarget.redemption) : null;

  /** 解质押自动计算：应还本金 + 按日计提利息 = 应还合计（还款金额无需手工录入） */
  const redeemSelections = selectedRedeem ? buildSelections(selectedRedeem.receipt, redeemDrafts) : [];
  const selectedRedeemShare = redeemSelections.reduce((s, x) => s + x.valueShare, 0);
  const pledgeForRedeem = selectedRedeem?.state.pledge;
  const redeemPrincipal = pledgeForRedeem && pledgeForRedeem.valueShare > 0
    ? Math.round((pledgeForRedeem.releasedHkdap * selectedRedeemShare) / pledgeForRedeem.valueShare * 100) / 100
    : 0;
  // 挂载时刻快照（Date.now 为不纯函数，渲染期不可直接调用；用 state 惰性初始化保证每次渲染取值一致）
  const [nowTs] = useState(() => Date.now());
  /** 明天（期望还款日期最小可选值，同样取挂载快照避免渲染期调用 Date.now） */
  const tomorrow = new Date(nowTs + 86400000).toISOString().slice(0, 10);
  // 解押利息按汇银审批录入的借款定价自动计算：年化利率 × 实际用款天数（放款日起算，封顶借款周期；未放款不计息）÷ 365
  const redeemLoanRate = pledgeForRedeem ? getPledgeAnnualRate(pledgeForRedeem) : 8.5;
  const redeemLoanDays = pledgeForRedeem ? getPledgeAccruedLoanDays(pledgeForRedeem, nowTs) : 0;
  const redeemLoanReleased = (pledgeForRedeem?.releasedHkdap ?? 0) > 0;
  const redeemInterest = Math.round(redeemPrincipal * (redeemLoanRate / 100) * (redeemLoanDays / 365) * 100) / 100;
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
      const walletAddress = signerWallet === 'MetaMask' ? '0x9Wx4A7c2E8bD51F3a6C09e42B7d85A1c6F3b2E9d4' : '0x7Kq3C9f1B4aD82E6d05A37b8N8w6C2e91F4a7D0b8';
      recordTokenTransferred(transferDialogReceiptId, { signerWallet: `${signerWallet} · ${walletAddress}`, txHash }, '无锡仓商户');
      toast.success('签名确认成功 · 代币已入池，等待汇银放款', {
        description: `${formatTokenAmount(pledgeForTransfer.tokenAmount)} 个代币已转入汇银质押池 · ${signerWallet}（${walletAddress}）· TxHash ${txHash.slice(0, 14)}… · 汇银核验入池凭证后将按核定金额 ${formatReceiptValue(pledgeForTransfer.approvedAmount)} 放款 HKDAP`,
      });
      setTransferDialogReceiptId(null);
    } finally {
      setSubmitting(false);
    }
  };

  const initDrafts = (receipt: WarehouseReceipt) =>
    receipt.items.map((i) => ({ itemName: i.itemName, checked: true, quantity: String(i.quantity) }));

  /* ============ 质押流程 ============ */
  const openPledgeDialog = (preselectReceiptId?: string) => {
    // 拦截：未完善企业信息（名称/编码/证照）不可发起质押
    if (!hasWarehouseIssuerProfile()) {
      setProfileDialogOpen(true);
      toast.warning('请先完善企业信息', {
        description: '需录入企业名称、企业编码（统一社会信用代码）并上传企业证照后，方可发起质押',
      });
      return;
    }
    setPledgeStep(1);
    setSelectedPledgeReceiptId(preselectReceiptId || null);
    setPledgeDrafts([]);
    setStablecoinWallet('');
    setSimulateLockFail(false);
    setPledgeDialogOpen(true);
  };

  const goPledgeStep2 = () => {
    const target = pledgeable.find((r) => r.receipt.id === selectedPledgeReceiptId);
    if (!target) {
      toast.error('请先选择要质押的仓单');
      return;
    }
    setPledgeDrafts(initDrafts(target.receipt));
    // 默认预填铸币交付钱包地址（通常与稳定币接收地址一致，可修改）
    setStablecoinWallet(target.state.issuerWalletAddress || '');
    setPledgeStep(2);
  };

  const handlePledge = async () => {
    if (!selectedPledgeReceiptId || !selectedPledge) return;
    const selections = buildSelections(selectedPledge.receipt, pledgeDrafts);
    if (selections.length === 0) {
      toast.error('请至少勾选一个货物品类并输入数量');
      return;
    }
    if (!stablecoinWallet.trim()) {
      toast.error('请录入稳定币（HKDAP）接收钱包地址');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 700));
      submitPledge(selectedPledgeReceiptId, selections, { stablecoinWalletAddress: stablecoinWallet.trim(), simulateLockFail });
      const totalShare = selections.reduce((s, x) => s + x.valueShare, 0);
      if (simulateLockFail) {
        // 演示：仓库锁仓异步回执失败（重试 3 次未成功）→ 货物回「可质押」，可修改后重新发起
        toast.error('仓库锁仓失败，请修改品类/数量后重新发起', {
          description: `仓库系统锁仓回执失败（重试 3 次未成功）· 货物已回「可质押」· 该次质押未进入汇银审批（选定 ${selections.length} 个品类 · 价值占比 ${totalShare.toFixed(4)}%）`,
        });
      } else {
        toast.success('质押申请已提交，等待汇银质押池后台审核（人工定价）', {
          description: `选定 ${selections.length} 个品类 · 价值占比 ${totalShare.toFixed(4)}% · 对应 ${formatTokenAmount(totalShare / 100)} 个代币（系统自动计算）· 放款将经第三方托管钱包系统转至登记的接收钱包`,
        });
      }
      setPledgeDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /* ============ 驳回重提 ============ */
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
    setStablecoinWallet(rec.stablecoinWalletAddress || target.state.issuerWalletAddress || '');
    setPledgeStep(2);
    setPledgeDialogOpen(true);
  };

  /* ============ 解质押流程（申请 → 汇银核算审核 → 确认还款 → 汇银确认回款） ============ */
  const openRedeemDialog = (preselectReceiptId?: string) => {
    // 拦截：未完善企业信息（名称/编码/证照）不可发起解质押
    if (!hasWarehouseIssuerProfile()) {
      setProfileDialogOpen(true);
      toast.warning('请先完善企业信息', {
        description: '需录入企业名称、企业编码（统一社会信用代码）并上传企业证照后，方可发起解质押',
      });
      return;
    }
    setRedeemStep(1);
    setSelectedRedeemReceiptId(preselectReceiptId || null);
    setRedeemDrafts([]);
    setResubmitRedemptionId(null);
    setRedeemDialogOpen(true);
  };

  const goRedeemStep2 = () => {
    const target = redeemablePledges.find((r) => r.pledge.id === selectedRedeemPledgeId);
    if (!target) {
      toast.error('请先选择要解质押的质押单');
      return;
    }
    // 解押默认勾选该质押单在押的品类与数量
    const lockedMap: Record<string, number> = {};
    target.pledge.lockedItems.forEach((li) => { lockedMap[li.itemName] = li.quantity; });
    setRedeemDrafts(target.receipt.items.map((i) => ({
      itemName: i.itemName,
      checked: Boolean(lockedMap[i.itemName]),
      quantity: String(lockedMap[i.itemName] || i.quantity),
    })));
    // 还款钱包地址默认预填质押申请登记的稳定币接收钱包（通常一致，可修改）
    setRepayWallet(target.state.pledge?.stablecoinWalletAddress || target.state.issuerWalletAddress || '');
    setRedeemStep(2);
  };

  /** 被驳回申请「修改并重新提交」：用原申请的品类明细预填第 2 步，提交走 resubmitRedemption */
  const reopenRejectedRedemption = (receiptId: string, redemptionId: string) => {
    const target = tokenized.find((r) => r.receipt.id === receiptId);
    const rec = target?.state.redemptionHistory.find((r) => r.id === redemptionId);
    if (!target || !rec) return;
    setSelectedRedeemReceiptId(receiptId);
    setRedeemDrafts(target.receipt.items.map((i) => {
      const ui = rec.unlockedItems.find((l) => l.itemName === i.itemName);
      return { itemName: i.itemName, checked: !!ui, quantity: ui ? String(ui.quantity) : String(i.quantity) };
    }));
    if (rec.requestedRepayDate) setRedeemRepayDate(rec.requestedRepayDate);
    setRepayWallet(rec.repayWalletAddress || target.state.pledge?.stablecoinWalletAddress || target.state.issuerWalletAddress || '');
    setResubmitRedemptionId(redemptionId);
    setRedeemStep(2);
    setRedeemDialogOpen(true);
  };

  /** 第 2 步：提交解质押申请（应还本息由汇银业务管理员核算审核后确定，申请阶段不展示金额） */
  const handleRedeem = async () => {
    if (!selectedRedeemReceiptId || !selectedRedeem) return;
    const selections = buildSelections(selectedRedeem.receipt, redeemDrafts);
    if (selections.length === 0) {
      toast.error('请至少勾选一个货物品类并输入数量');
      return;
    }
    if (!redeemRepayDate) {
      toast.error('请选择期望还款日期');
      return;
    }
    if (!repayWallet.trim()) {
      toast.error('请录入还款钱包地址');
      return;
    }
    if (redeemSelections.length === 0) {
      toast.error('解押数量过小，请确认勾选品类与数量');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 700));
      const payload = {
        principal: redeemPrincipal,
        interest: redeemInterest,
        total: redeemTotal,
      };
      if (resubmitRedemptionId) {
        resubmitRedemption(selectedRedeemReceiptId, resubmitRedemptionId, selections, payload, { requestedRepayDate: redeemRepayDate, repayWalletAddress: repayWallet.trim() });
        toast.success('解质押申请已重新提交，等待汇银核算审核', {
          description: `修改后 ${selections.length} 个品类 · 期望还款日期 ${redeemRepayDate} · 还款钱包 ${repayWallet.trim()} · 应还本息以汇银核算结果为准`,
        });
      } else {
        redeemPledge(selectedRedeemReceiptId, selections, payload, { requestedRepayDate: redeemRepayDate, repayWalletAddress: repayWallet.trim() });
        toast.success('解质押申请已提交，等待汇银管理员核算审核', {
          description: `${selections.length} 个品类 · 期望还款日期 ${redeemRepayDate} · 还款钱包 ${repayWallet.trim()} · 应还本息以汇银核算结果为准，审核通过后请按核定金额还款`,
        });
      }
      setRedeemDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /** 审核通过后：用户经第三方托管钱包系统线下转账还款 → 回填托管流水号标记已还款 → 待汇银人工确认回款 */
  const handleRepayTransfer = async () => {
    if (!repayTarget || !repayDue) return;
    if (!repayCustodyRefNo.trim()) {
      toast.error('请录入第三方托管钱包系统还款转账流水号');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 900));
      confirmRedemptionRepayment(repayTarget.receipt.id, repayTarget.redemption.id, { custodyRefNo: repayCustodyRefNo.trim() });
      toast.success('已标记还款完成 · 等待汇银确认回款', {
        description: `本息 ${formatReceiptValue(repayDue.total)} 已由第三方托管钱包系统从还款钱包（${repayTarget.redemption.repayWalletAddress || '—'}）转账至质押池 · 托管流水号 ${repayCustodyRefNo.trim()} · 汇银风控岗人工核对到账无误后将释放被质押代币并通知仓库解锁`,
      });
      setRepayDialogReceiptId(null);
      setRepayDialogRedemptionId(null);
    } finally {
      setSubmitting(false);
    }
  };

  /* ============ 历史记录渲染 ============ */
  const renderPledgeEntry = (receiptNo: string, p: PledgeRecord, walletAddress?: string) => (
    <div key={p.id} className="border border-gray-200 rounded-xl p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Lock className="h-4 w-4 text-amber-600" />
        
        <span className="text-xs text-gray-400 font-mono">{receiptNo}</span>
        <Badge className={
          p.lockStatus === 'failed' ? 'bg-red-100 text-red-700 hover:bg-red-100'
          : p.releasedAt ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100'
          : p.tokenTransferredAt ? 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100'
          : p.approvalStatus === 'approved' ? 'bg-blue-100 text-blue-800 hover:bg-blue-100'
          : p.approvalStatus === 'rejected' ? 'bg-red-100 text-red-700 hover:bg-red-100'
          : 'bg-amber-100 text-amber-800 hover:bg-amber-100'
        }>
          {p.lockStatus === 'failed' ? '仓库锁仓失败'
           : p.releasedAt ? '已放款（计息中）'
           : p.tokenTransferredAt ? '代币已入池 · 待放款'
           : p.approvalStatus === 'approved' ? '已审批 · 待代币入池'
           : p.approvalStatus === 'rejected' ? '审批被驳回'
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
      {p.releasedHkdap > 0 && (
        <div className="grid gap-2 sm:grid-cols-3 text-sm">
          <div><div className="text-[11px] text-gray-400">年化利率</div><div className="font-medium text-gray-800">{getPledgeAnnualRate(p)}%</div></div>
          <div><div className="text-[11px] text-gray-400">借款周期</div><div className="font-medium text-gray-800">{getPledgeLoanTermDays(p)} 天</div></div>
          <div><div className="text-[11px] text-gray-400">借款利息（全周期）</div><div className="font-medium text-emerald-700">{formatReceiptValue(getPledgeFullTermInterest(p))}</div></div>
        </div>
      )}
      {/* 质押状态链：该笔记录在 审核→锁仓→入池→放款 各环节的状态（由记录字段推导） */}
      {(() => {
        const lockFailed = p.lockStatus === 'failed';
        const review = lockFailed ? { text: '未进入审核（锁仓失败）', cls: 'text-gray-400' }
          : p.approvalStatus === 'pending' ? { text: '审核中（人工定价）', cls: 'text-amber-700' }
          : p.approvalStatus === 'approved' ? { text: '审核通过 ✓', cls: 'text-emerald-700' }
          : { text: `已驳回${p.rejectReason ? ' · 可修改重提' : ''}`, cls: 'text-red-600' };
        const lock = lockFailed ? { text: '锁仓失败 ✕ · 货物已解锁', cls: 'text-red-600' }
          : p.approvalStatus === 'rejected' ? { text: '仓库已解锁（审核未通过）', cls: 'text-gray-400' }
          : { text: '仓库锁仓成功 ✓', cls: 'text-emerald-700' };
        const pool = p.tokenTransferredAt ? { text: `代币已入池 ✓${p.tokenTransferredAt ? ` · ${new Date(p.tokenTransferredAt).toLocaleDateString('zh-CN')}` : ''}`, cls: 'text-emerald-700' }
          : p.approvalStatus === 'approved' ? { text: '代币待入池（待签名转账）', cls: 'text-amber-700' }
          : p.approvalStatus === 'pending' ? { text: '待审核通过后入池', cls: 'text-gray-400' }
          : { text: '—', cls: 'text-gray-300' };
        const release = p.releasedAt ? { text: `已放款 ✓${p.releasedAt ? ` · ${new Date(p.releasedAt).toLocaleDateString('zh-CN')}` : ''}`, cls: 'text-emerald-700' }
          : p.tokenTransferredAt ? { text: '待放款（汇银核验后托管转账）', cls: 'text-amber-700' }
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
            {li.itemName}（{li.batchNo || '无批次'}） × {li.quantity}{li.unit}（{li.valueShare.toFixed(4)}%）
          </span>
        ))}
      </div>
      {/* 链上记录：用户钱包 → 质押池（RWA 代币入池）+ 质押池 → 用户钱包（HKDAP 放款） */}
      {(p.transferTxHash || p.custodyReleaseRefNo) && (
        <div className="rounded-lg bg-indigo-50/60 border border-indigo-100 p-2.5 space-y-1.5">
          <div className="text-[11px] font-medium text-indigo-700 flex items-center gap-1">
            <Landmark className="h-3 w-3" /> 链上记录 · 放款凭证
          </div>
          {p.transferTxHash && (
            <div className="text-[11px] text-gray-600 leading-relaxed">
              <b className="text-gray-800">① 代币入池</b>：你的钱包 {p.transferSignerWallet || walletAddress || '钱包'}
              → 汇银质押池托管地址（{poolConfig?.rwaReceiveAddress || '—'}）· <b className="text-gray-800">{formatTokenAmount(p.tokenAmount)} 个 RWA 代币</b>
              {p.tokenTransferredAt ? ` · ${new Date(p.tokenTransferredAt).toLocaleString('zh-CN')}` : ''}
              <span className="text-gray-400"> · TxHash </span>
              <CopyableValue value={p.transferTxHash} label="入池 TxHash" className="text-gray-400 text-[11px]" />
            </div>
          )}
          {p.custodyReleaseRefNo && p.releasedHkdap > 0 && (
            <div className="text-[11px] text-gray-600 leading-relaxed">
              <b className="text-gray-800">② HKDAP 放款</b>：第三方托管钱包系统（汇银线下操作）→ 你的稳定币接收钱包（<CopyableValue value={p.stablecoinWalletAddress || walletAddress || ''} label="稳定币接收钱包地址" className="text-[11px]" />）· <b className="text-gray-800">{formatReceiptValue(p.releasedHkdap)}</b>
              {p.releasedAt ? ` · ${new Date(p.releasedAt).toLocaleString('zh-CN')}` : ''}
              <span className="text-gray-400"> · 托管流水号 </span>
              <CopyableValue value={p.custodyReleaseRefNo} label="托管转账流水号" className="text-gray-400 text-[11px]" />
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderRedemptionEntry = (receiptNo: string, r: RedemptionRecord, walletAddress?: string, tokenSymbol?: string) => {
    const due = getRedemptionDueAmounts(r);
    const statusBadge = r.approvalStatus === 'pending_review' ? { cls: 'bg-amber-100 text-amber-800 hover:bg-amber-100', text: '待汇银核算审核' }
      : r.approvalStatus === 'approved' ? { cls: 'bg-blue-100 text-blue-800 hover:bg-blue-100', text: '审核通过 · 待还款' }
      : r.approvalStatus === 'rejected' ? { cls: 'bg-red-100 text-red-700 hover:bg-red-100', text: '审核被驳回 · 可修改重提' }
      : r.approvalStatus === 'repaid' ? { cls: 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100', text: '已还款 · 待汇银确认回款' }
      : r.approvalStatus === 'cancelled' ? { cls: 'bg-gray-200 text-gray-500 hover:bg-gray-200', text: '异常冻结 · 需风控核实' }
      : { cls: 'bg-blue-100 text-blue-800 hover:bg-blue-100', text: '已解质押 · 货权已释放' };
    return (
    <div key={r.id} className="border border-gray-200 rounded-xl p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Unlock className="h-4 w-4 text-blue-600" />
        
        <span className="text-xs text-gray-400 font-mono">{receiptNo}</span>
        <Badge className={statusBadge.cls}>{statusBadge.text}</Badge>
        <span className="text-xs text-gray-400 ml-auto">
          {r.settledAt ? `解质押完成 ${new Date(r.settledAt).toLocaleString('zh-CN')}` : `申请 ${new Date(r.redeemedAt).toLocaleString('zh-CN')}`}
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-4 text-sm">
        <div><div className="text-[11px] text-gray-400">解押代币数量</div><div className="font-medium text-gray-800">{formatTokenAmount(r.redeemedTokenAmount)} 个</div></div>
        <div><div className="text-[11px] text-gray-400">价值占比</div><div className="font-medium text-gray-800">{r.redeemedValueShare.toFixed(4)}%</div></div>
        <div><div className="text-[11px] text-gray-400">{due.isApproved ? '核定应还本息（汇银核算）' : '应还本息'}</div><div className="font-medium text-blue-700">
          {due.isApproved
            ? <>{formatReceiptValue(due.total)}<span className="text-[10px] text-gray-400 font-normal">（本金 {formatReceiptValue(due.principal)} + 利息 {formatReceiptValue(due.interest)}）</span></>
            : <span className="text-gray-500 font-normal">待汇银业务管理员核算审核</span>}
        </div></div>
        <div><div className="text-[11px] text-gray-400">双指令</div><div className="font-medium text-emerald-700">
          {r.instructionWarehouse === 'done' && r.instructionPlatform === 'done' ? '仓库解锁 ✓ 返还代币 ✓' : '仓库解锁 … 返还代币 …'}
        </div></div>
      </div>
      {/* 申请信息：期望还款日期 + 汇银核定最晚还款日期 */}
      {(r.requestedRepayDate || r.latestRepayDate || r.rejectReason) && (
        <div className="text-xs text-gray-500 space-y-0.5">
          {r.requestedRepayDate && <div>期望还款日期：{r.requestedRepayDate}</div>}
          {r.latestRepayDate && r.approvalStatus !== 'rejected' && <div className="text-gray-600">汇银核定最晚还款日期：<b className="text-gray-800">{r.latestRepayDate}</b>{r.reviewNote ? ` · ${r.reviewNote}` : ''}</div>}
          {r.approvalStatus === 'rejected' && r.rejectReason && <div className="text-red-600">驳回理由：{r.rejectReason}{r.rejectedAt ? `（${new Date(r.rejectedAt).toLocaleString('zh-CN')}）` : ''}</div>}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {r.unlockedItems.map((ui) => (
          <span key={ui.itemName} className="text-[11px] bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5 text-gray-700">
            {ui.itemName}（{ui.batchNo || '无批次'}） × {ui.quantity}{ui.unit}（{ui.valueShare.toFixed(4)}%）
          </span>
        ))}
      </div>
      {/* 解押状态链：申请 → 汇银核算审核 → 还款 → 汇银确认回款 → 代币返还 → 仓库解锁（人工审核流） */}
      {(() => {
        const stepCls = { done: 'text-emerald-700', doing: 'text-amber-700', failed: 'text-red-600', na: 'text-gray-300' } as const;
        const apply = { text: `申请已提交 ✓${r.redeemedAt ? ` · ${new Date(r.redeemedAt).toLocaleDateString('zh-CN')}` : ''}`, cls: stepCls.done };
        const review = r.approvalStatus === 'pending_review' ? { text: '汇银核算审核中', cls: stepCls.doing }
          : r.approvalStatus === 'approved' ? { text: `审核通过 ✓${r.reviewedAt ? ` · ${new Date(r.reviewedAt).toLocaleDateString('zh-CN')}` : ''}`, cls: stepCls.done }
          : r.approvalStatus === 'rejected' ? { text: '审核被驳回 · 可修改重提', cls: stepCls.failed }
          : { text: `审核通过 ✓${r.reviewedAt ? ` · ${new Date(r.reviewedAt).toLocaleDateString('zh-CN')}` : ''}`, cls: stepCls.done };
        const repay = r.approvalStatus === 'pending_review' || r.approvalStatus === 'rejected' ? { text: r.approvalStatus === 'rejected' ? '驳回后需重新申请' : '待审核通过后还款', cls: stepCls.na }
          : r.approvalStatus === 'approved' ? { text: `待还款（最晚 ${r.latestRepayDate || '—'}）`, cls: stepCls.doing }
          : { text: `已还款 ✓${r.repaidAt ? ` · ${new Date(r.repaidAt).toLocaleDateString('zh-CN')}` : ''}`, cls: stepCls.done };
        const settle = r.approvalStatus === 'pending_review' || r.approvalStatus === 'approved' || r.approvalStatus === 'rejected' ? { text: '待还款后汇银确认', cls: stepCls.na }
          : r.approvalStatus === 'cancelled' ? { text: '异常冻结 · 需风控核实', cls: stepCls.failed }
          : r.approvalStatus === 'repaid' ? { text: '汇银人工核对回款中', cls: stepCls.doing }
          : { text: `回款确认 ✓${r.settledAt ? ` · ${new Date(r.settledAt).toLocaleDateString('zh-CN')}` : ''}`, cls: stepCls.done };
        const tokenBack = r.approvalStatus !== 'settled' ? { text: '待确认回款后释放', cls: stepCls.na }
          : r.instructionPlatform === 'done' ? { text: '代币已返还 ✓', cls: stepCls.done }
          : r.instructionPlatform === 'failed' ? { text: '返还指令失败 · 可重试', cls: stepCls.failed }
          : { text: '返还执行中…', cls: stepCls.doing };
        const unlock = r.approvalStatus !== 'settled' ? { text: '待确认回款后解锁', cls: stepCls.na }
          : r.instructionWarehouse === 'done' ? { text: '仓库已解锁 ✓', cls: stepCls.done }
          : r.instructionWarehouse === 'failed' ? { text: '解锁指令失败 · 可重试', cls: stepCls.failed }
          : { text: '解锁执行中…', cls: stepCls.doing };
        const chainSteps = [
          { name: '① 提交解押申请', ...apply },
          { name: '② 汇银核算审核', ...review },
          { name: '③ 还款本息', ...repay },
          { name: '④ 回款确认', ...settle },
          { name: '⑤ 代币释放', ...tokenBack },
          { name: '⑥ 仓库解锁', ...unlock },
        ];
        return (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-3 gap-y-2 rounded-lg border border-gray-200 bg-gray-50/60 p-2.5">
            {chainSteps.map((s) => (
              <div key={s.name} className="text-[11px] leading-relaxed">
                <div className="text-gray-400">{s.name}</div>
                <div className={`font-medium ${s.cls}`}>{s.text}</div>
              </div>
            ))}
          </div>
        );
      })()}
      {/* 链上记录 · 还款凭证：第三方托管钱包系统还款（线下）+ 质押池 → 用户钱包（RWA 代币解押返还） */}
      {(r.repayCustodyRefNo || r.returnTxHash) && (
        <div className="rounded-lg bg-indigo-50/60 border border-indigo-100 p-2.5 space-y-1.5">
          <div className="text-[11px] font-medium text-indigo-700 flex items-center gap-1">
            <Landmark className="h-3 w-3" /> 还款凭证 · 链上记录
          </div>
          {r.repayCustodyRefNo && (
            <div className="text-[11px] text-gray-600 leading-relaxed flex flex-wrap items-center gap-x-1">
              <b className="text-gray-800">① 本息 HKDAP 还款转入质押池</b>：第三方托管钱包系统（线下操作）· 还款钱包
              <CopyableValue value={r.repayFromWallet || r.repayWalletAddress || walletAddress || ''} label="还款钱包地址" className="text-[11px]" />
              → 汇银质押池（{poolConfig?.hkdapReceiveAddress || '—'}）· <b className="text-gray-800">{formatReceiptValue(due.total)}</b>
              {r.repaidAt ? ` · ${new Date(r.repaidAt).toLocaleString('zh-CN')}` : ''}
              <span className="text-gray-400"> · 托管流水号 </span>
              <CopyableValue value={r.repayCustodyRefNo} label="托管还款流水号" className="text-gray-400 text-[11px]" />
            </div>
          )}
          {r.returnTxHash && (
            <div className="text-[11px] text-gray-600 leading-relaxed space-y-0.5">
              <div><b className="text-gray-800">② RWA 代币解押返还</b>{r.settledAt ? ` · ${new Date(r.settledAt).toLocaleString('zh-CN')}` : ''}</div>
              <div>代币符号：{tokenSymbol || '—'} · 数量：<b className="text-gray-800">{formatTokenAmount(r.redeemedTokenAmount)} 个</b> · 交易哈希：<CopyableValue value={r.returnTxHash} label="代币返还 TxHash" className="text-gray-400 text-[11px]" /></div>
            </div>
          )}
          {r.walletMatched !== undefined && (
            <div className={`text-[11px] ${r.walletMatched ? 'text-emerald-700' : 'text-red-600'}`}>
              {r.walletMatched ? '✓ 还款来源地址与质押登记地址一致，汇银核对通过' : '⚠ 还款钱包地址与申请质押时不一致，请汇银风控介入核实'}
            </div>
          )}
        </div>
      )}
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

      {/* 企业信息未完善提示（联合登录后一次性完善，未完善拦截质押/解质押/入池/还款） */}
      {mounted && !profileComplete && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold text-gray-900">完善企业信息</div>
              <div className="text-xs text-gray-600 mt-0.5">
                需先完善企业名称、企业编码（统一社会信用代码）并上传企业证照——未完善前不能发起质押 / 解质押 / 转币入池 / 确认还款
              </div>
            </div>
          </div>
          <Button className="bg-amber-600 hover:bg-amber-700 shrink-0" onClick={() => setProfileDialogOpen(true)}>
            <Building2 className="h-4 w-4 mr-1" /> 立即完善
          </Button>
        </div>
      )}

      {/* 企业信息完善弹窗（共用组件） */}
      <WarehouseIssuerProfileDialog open={profileDialogOpen} onOpenChange={setProfileDialogOpen} />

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
            <div className="text-xs text-gray-500 mt-0.5">选品类与期望还款日期提交申请 → 汇银核算审核本息 → 按核定金额还款 → 汇银确认回款后解押解锁</div>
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
                { key: 'todo', label: '⏱ 待我处理' },
                { key: 'pledge_pending', label: '质押审批中' },
                { key: 'pledge_approved', label: '待代币入池' },
                { key: 'accruing', label: '计息中' },
                { key: 'redeem_pending_review', label: '解质押审批中' },
                { key: 'redeem_approved', label: '待确认还款' },
                { key: 'redeem_repaid', label: '待汇银确认回款' },
                { key: 'available', label: '可质押' },
                { key: 'redeemed', label: '已解押' },
                { key: 'burned', label: '已销毁' },
                { key: 'held', label: '货权归汇银' },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPledgeStatusFilter(key)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition-colors ${pledgeStatusFilter === key ? (FILTER_TAB_ACTIVE_COLORS[key] || 'bg-emerald-600 text-white font-medium') : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  {label}
                  <span className={`text-[10px] ${pledgeStatusFilter === key ? 'text-white/70' : 'text-gray-400'}`}>{pledgeStatusCounts[key] ?? 0}</span>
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
              const redemptionInFlightList = state.redemptionHistory.filter((r) => ['pending_review', 'approved', 'repaid'].includes(r.approvalStatus));
              return (
                <div key={receipt.id} className="border border-gray-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-gray-900 font-mono">{receipt.receiptNo}</span>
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
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {(() => {
                        // V7.10：主流程在途状态长期展示；终态/空闲态仅进入后 24 小时内展示（nowTs 为挂载快照，保证 hydration 一致）
                        const badgeVisible = PLEDGE_BADGE_ACTIVE_STATUSES.includes(state.pledgeStatus)
                          || (nowTs - new Date(state.lastUpdatedAt).getTime() <= PLEDGE_BADGE_TERMINAL_DISPLAY_MS);
                        if (!badgeVisible) return null;
                        return (
                          <Badge className={
                            state.pledgeStatus === 'accruing' ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100'
                            : state.pledgeStatus === 'pledged' ? 'bg-amber-100 text-amber-800 hover:bg-amber-100'
                            : state.pledgeStatus === 'approved' ? 'bg-blue-100 text-blue-800 hover:bg-blue-100'
                            : state.pledgeStatus === 'transferred' ? 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-100'
                          }>
                            {PLEDGE_STATUS_LABELS[state.pledgeStatus]}
                          </Badge>
                        );
                      })()}
                      {/* 仓库锁仓失败（V7.5）：顶部红色子徽章，与红色失败横幅呼应 */}
                      {state.pledge?.lockStatus === 'failed' && (
                        <Badge className="bg-red-100 text-red-700 hover:bg-red-100">锁仓失败</Badge>
                      )}
                      {redemptionInFlightList.map((r) => {
                        const info = REDEMPTION_INFLIGHT_LABELS[r.approvalStatus];
                        return info ? (
                          <Badge key={r.id} className={info.badgeClass}>
                            {info.label}
                          </Badge>
                        ) : null;
                      })}
                    </div>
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

                  {/* 借款本息（放款后展示）：每笔质押的借款本金/年化利率/借款周期/全周期利息 + 仓单总借款本金/总利息（以汇银核定为准） */}
                  {(() => {
                    const loanTotals = getReceiptLoanTotals(state);
                    if (loanTotals.loanCount === 0) return null;
                    return (
                      <div className="rounded-lg border border-gray-200 overflow-hidden">
                        <div className="px-3 py-2 bg-gray-50 flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-gray-600">借款本息（汇银核定利率 · 全周期口径）</span>
                          <span className="text-[11px] text-gray-400">利息 = 借款本金 × 年化利率 × 借款周期 ÷ 365</span>
                        </div>
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-gray-100 text-left text-[11px] text-gray-400">
                              <th className="px-3 py-1.5 font-medium">质押单</th>
                              <th className="px-3 py-1.5 font-medium text-right">借款本金</th>
                              <th className="px-3 py-1.5 font-medium text-right">年化利率</th>
                              <th className="px-3 py-1.5 font-medium text-right">借款周期</th>
                              <th className="px-3 py-1.5 font-medium text-right">借款利息</th>
                            </tr>
                          </thead>
                          <tbody>
                            {state.pledgeHistory.filter((p) => p.releasedHkdap > 0).map((p) => (
                              <tr key={p.id} className="border-b border-gray-50 last:border-0">
                                <td className="px-3 py-2 font-mono text-xs text-gray-600">{p.id}</td>
                                <td className="px-3 py-2 text-right text-gray-800">{formatReceiptValue(p.releasedHkdap)}</td>
                                <td className="px-3 py-2 text-right text-gray-800">{getPledgeAnnualRate(p)}%</td>
                                <td className="px-3 py-2 text-right text-gray-800">{getPledgeLoanTermDays(p)} 天</td>
                                <td className="px-3 py-2 text-right font-medium text-emerald-700">{formatReceiptValue(getPledgeFullTermInterest(p))}</td>
                              </tr>
                            ))}
                            <tr className="border-t border-gray-200 bg-gray-50/60">
                              <td className="px-3 py-2 text-xs font-medium text-gray-500">仓单合计</td>
                              <td className="px-3 py-2 text-right font-bold text-blue-700">{formatReceiptValue(loanTotals.totalPrincipal)}</td>
                              <td className="px-3 py-2" />
                              <td className="px-3 py-2" />
                              <td className="px-3 py-2 text-right font-bold text-emerald-700">{formatReceiptValue(loanTotals.totalInterest)}</td>
                            </tr>
                          </tbody>
                        </table>
                        <div className="px-3 py-1.5 text-[11px] text-gray-400 border-t border-gray-50">总借款本金 {formatReceiptValue(loanTotals.totalPrincipal)} · 总借款利息 {formatReceiptValue(loanTotals.totalInterest)} · 本金、利息以汇银后台人工审核为准</div>
                      </div>
                    );
                  })()}

                  {/* 质押审批中（提交即锁仓，不可撤销） */}
                  {state.pledgeStatus === 'pledged' && pledge?.approvalStatus === 'pending' && (
                    <div className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-700">
                      <Lock className="h-4 w-4 shrink-0" />
                      <span>质押申请审核中（人工定价）· 提交后仓库已锁仓对应品类，不可撤销</span>
                    </div>
                  )}

                  {/* 仓库锁仓失败（V7.5）· 货物已解锁回可质押 · 未进入汇银审批 · 修改后重新发起 */}
                  {pledge?.lockStatus === 'failed' && (
                    <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm">
                      <div className="text-red-700 flex items-center gap-2">
                        <XCircle className="h-4 w-4 shrink-0" />
                        <b>仓库锁仓失败</b>：{pledge.lockFailReason || '仓库系统回执异常'}{pledge.lockFailedAt ? `（${new Date(pledge.lockFailedAt).toLocaleString('zh-CN')}）` : ''}
                      </div>
                      <div className="mt-1 text-xs text-gray-500">仓库未成功锁定对应品类，货物已回「可质押」；该次质押未进入汇银质押池审批，可修改品类/数量后重新发起（提交时重新锁仓）。</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={() => reopenRejectedPledge(receipt.id)}>
                          <Undo2 className="h-3.5 w-3.5 mr-1" /> 修改并重新提交
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* 审批被驳回 · 货权已解锁 · 修改重新提交 */}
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
                      </div>
                    </div>
                  )}

                  {/* 汇银已审批 · 待代币入池 → 钱包签名转入质押池 */}
                  {state.pledgeStatus === 'approved' && pledge && (
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 rounded-lg bg-blue-50 border border-blue-200 p-3">
                      <div className="text-sm text-gray-600">
                        汇银已审批通过，核定 <b className="text-blue-700">{formatReceiptValue(pledge.approvedAmount)}</b>
                        {pledge.annualRate !== undefined ? <> · 年化利率 <b>{pledge.annualRate}%</b> · 借款周期 <b>{pledge.loanTermDays ?? pledge.termDays} 天</b></> : null}
                        {pledge.contractNo ? <> · 合同 <span className="font-mono text-xs">{pledge.contractNo}</span></> : null}
                        <span className="flex flex-wrap items-center gap-x-1 mt-0.5 text-xs">
                          稳定币收款地址（放款接收）：<CopyableValue value={pledge.stablecoinWalletAddress || ''} label="稳定币收款地址" className="text-[11px]" />
                        </span>
                        <span className="block text-xs text-gray-400 mt-0.5">请用插件钱包 / WalletConnect 签名，将对应 RWA 代币转入汇银质押池；汇银核验凭证后将经第三方托管钱包系统按核定金额放款至上述地址</span>
                      </div>
                      <Button size="sm" className="bg-blue-600 hover:bg-blue-700 shrink-0" onClick={() => {
                        if (!hasWarehouseIssuerProfile()) {
                          setProfileDialogOpen(true);
                          toast.warning('请先完善企业信息', { description: '完善企业名称 / 企业编码 / 企业证照后，方可签名转币入池' });
                          return;
                        }
                        setTransferDialogReceiptId(receipt.id); setSignerWallet('MetaMask');
                      }}>
                        <Wallet className="h-3.5 w-3.5 mr-1" /> 钱包签名 · 确认转入质押池
                      </Button>
                    </div>
                  )}

                  {/* 代币已入池 · 待汇银放款（核验凭证后经第三方托管钱包系统线下转账，后台标记已放款） */}
                  {state.pledgeStatus === 'transferred' && pledge && (
                    <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-3 text-sm text-indigo-700 flex items-center gap-2">
                      <Landmark className="h-4 w-4 shrink-0" />
                      <span>RWA 代币已签名转入汇银质押池（{pledge.transferSignerWallet || '钱包'}）· 等待汇银质押池风控岗核验入池凭证，核验无误后经第三方托管钱包系统放款 HKDAP 至你登记的接收钱包（<CopyableValue value={pledge.stablecoinWalletAddress || ''} label="稳定币接收钱包地址" className="text-xs" />），放款后计息开始</span>
                    </div>
                  )}

                  {/* 解押在途状态横幅：待审核 / 待还款（含确认还款入口）/ 待确认回款 / 驳回重提 */}
                  {(() => {
                    const pendingReviews = state.redemptionHistory.filter((r) => r.approvalStatus === 'pending_review');
                    const approvedPendings = state.redemptionHistory.filter((r) => r.approvalStatus === 'approved');
                    const repaidPendings = state.redemptionHistory.filter((r) => r.approvalStatus === 'repaid');
                    const rejected = state.redemptionHistory.find((r) => r.approvalStatus === 'rejected') || null;
                    if (pendingReviews.length === 0 && approvedPendings.length === 0 && repaidPendings.length === 0 && !rejected) return null;
                    return (
                      <div className="space-y-2">
                        {pendingReviews.map((pendingReview) => (
                          <div key={pendingReview.id} className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-700">
                            <Loader2 className="h-4 w-4 shrink-0" />
                            <span>解押申请审核中：{formatTokenAmount(pendingReview.redeemedTokenAmount)} 个代币 · 期望还款 {pendingReview.requestedRepayDate || '—'} · 应还本息由汇银管理员核算后通知，审核通过后请在此确认还款</span>
                          </div>
                        ))}
                        {approvedPendings.map((approvedPending) => {
                          const due = getRedemptionDueAmounts(approvedPending);
                          return (
                            <div key={approvedPending.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 rounded-lg bg-blue-50 border border-blue-200 p-3 text-sm">
                              <div className="text-blue-800">
                                <b>汇银核算审核通过</b>：应还本息 <b className="text-blue-700">{formatReceiptValue(due.total)}</b>（本金 {formatReceiptValue(due.principal)} + 利息 {formatReceiptValue(due.interest)}）· 最晚还款日期 <b>{approvedPending.latestRepayDate || '—'}</b>
                                <span className="flex flex-wrap items-center gap-x-1 text-blue-800 mt-0.5 text-xs">
                                  还款钱包地址（申请时登记）：<CopyableValue value={approvedPending.repayWalletAddress || ''} label="还款钱包地址" className="text-[11px]" />
                                </span>
                                <span className="block text-xs text-blue-600/80 mt-0.5">请确认核定结果后，经第三方托管钱包系统从上述还款钱包地址按核定金额转账还款；逾期未还款申请将作废并按协议处置</span>
                              </div>
                              <Button size="sm" className="bg-blue-600 hover:bg-blue-700 shrink-0" onClick={() => {
                                if (!hasWarehouseIssuerProfile()) {
                                  setProfileDialogOpen(true);
                                  toast.warning('请先完善企业信息', { description: '完善企业名称 / 企业编码 / 企业证照后，方可确认还款' });
                                  return;
                                }
                                setRepayDialogReceiptId(receipt.id); setRepayDialogRedemptionId(approvedPending.id); setRepayCustodyRefNo('');
                              }}>
                                <Wallet className="h-3.5 w-3.5 mr-1" /> 查看审核结果 · 确认还款
                              </Button>
                            </div>
                          );
                        })}
                        {repaidPendings.map((repaidPending) => (
                          <div key={repaidPending.id} className="flex items-center gap-2 rounded-lg bg-indigo-50 border border-indigo-200 p-3 text-sm text-indigo-700">
                            <Landmark className="h-4 w-4 shrink-0" />
                            <span>本息 {formatReceiptValue(repaidPending.repaidAmount)} 已转入质押池 · 等待汇银人工确认回款（核对无误后将释放被质押代币并同步通知仓库解锁）</span>
                          </div>
                        ))}
                        {rejected && (
                          <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm">
                            <div className="text-red-700 flex items-center gap-2">
                              <XCircle className="h-4 w-4 shrink-0" />
                              <b>解押申请被驳回</b>：{rejected.rejectReason || '未填写理由'}{rejected.rejectedAt ? `（${new Date(rejected.rejectedAt).toLocaleString('zh-CN')}）` : ''}
                            </div>
                            <div className="mt-1 text-xs text-gray-500">可修改品类/数量与期望还款日期后重新提交，将重新进入汇银核算审核。</div>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={() => reopenRejectedRedemption(receipt.id, rejected.id)}>
                                <Undo2 className="h-3.5 w-3.5 mr-1" /> 修改并重新提交
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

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
                              ? renderPledgeEntry(receipt.receiptNo, h.record as PledgeRecord, state.issuerWalletAddress)
                              : renderRedemptionEntry(receipt.receiptNo, h.record as RedemptionRecord, state.issuerWalletAddress, state.mintDelivery?.tokenSymbol))}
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

      {/* 钱包签名转入质押池 Dialog（汇银审批通过后 · 发行方签名确认转代币入池） */}
      <Dialog open={transferDialogReceiptId !== null} onOpenChange={(open) => { if (!open) setTransferDialogReceiptId(null); }}>
        <DialogContent className="sm:max-w-2xl">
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
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium">{transferTarget.receipt.receiptNo}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">代币符号</span><span className="font-medium font-mono">{transferTarget.state.mintDelivery?.tokenSymbol || '—'}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">转账代币</span><span className="font-medium">{formatTokenAmount(pledgeForTransfer.tokenAmount)} 个（占比 {pledgeForTransfer.valueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">审批核定</span><span className="font-medium">{formatReceiptValue(pledgeForTransfer.approvedAmount)}</span></div>
                {pledgeForTransfer.contractNo && <div className="flex justify-between"><span className="text-gray-500">合同编号</span><span className="font-medium font-mono text-xs">{pledgeForTransfer.contractNo}</span></div>}
                <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">目标地址（质押池托管）</span><CopyableValue value={poolConfig?.rwaReceiveAddress || ""} label="质押池托管地址（RWA 代币接收）" className="justify-end text-right text-xs" nowrap /></div>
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
        <DialogContent className="sm:max-w-5xl max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-emerald-600" />
              发起质押{pledgeStep === 2 ? ' · 选择品类与数量' : ' · 选择仓单'}
            </DialogTitle>
            <DialogDescription>
              {pledgeStep === 1
                ? '第 1 步：选择已代币化（已交付）的仓单'
                : '第 2 步：勾选货物品类并输入数量、录入稳定币接收钱包地址 → 系统按价值占比自动计算对应代币数量 → 提交质押池后台审核（人工定价）'}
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
                  <span className="text-gray-600 font-mono text-xs">{selectedPledge.receipt.receiptNo}</span>
                  <span className="text-xs text-gray-400 ml-2 font-mono">{selectedPledge.receipt.receiptNo}</span>
                </div>
                <span className="font-bold text-emerald-700">{formatReceiptValue(selectedPledge.receipt.totalValue)}</span>
              </div>
              <ItemSelectionTable receipt={selectedPledge.receipt} drafts={pledgeDrafts} onChange={setPledgeDrafts}
                lockedQuantities={computeLockedQuantities(selectedPledge.state)}
                lockedLabel="在押" />
              {/* 稳定币接收钱包地址：汇银放款时经第三方托管钱包系统转账至该地址 */}
              <div className="space-y-1.5">
                <Label htmlFor="stablecoin-wallet">
                  稳定币接收钱包地址 <span className="text-red-500">*</span>
                  <span className="text-xs text-gray-400 font-normal ml-2">（HKDAP 放款接收地址）</span>
                </Label>
                <Input
                  id="stablecoin-wallet"
                  value={stablecoinWallet}
                  onChange={(e) => setStablecoinWallet(e.target.value)}
                  placeholder="如 0x9Wx4A7c2E8bD51F3a6C09e42B7d85A1c6F3b2E9d4"
                  className="h-10 font-mono"
                />
                <p className="text-xs text-gray-400">
                  汇银放款时经第三方托管钱包系统将核定金额 HKDAP 转账至该地址，请务必核对准确；默认预填铸币交付钱包地址，可修改。
                </p>
              </div>
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                🔒 锁仓仅发生在质押期间——仓库仅锁定勾选品类及数量，未勾选品类随时可提走。
              </div>
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-800 flex items-start gap-1.5">
                <CalendarClock className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span><b>质押期限 {getPledgePoolConfig().termDays} 天</b>：审批通过并放款后开始计息；期限届满未赎回，货权/代币将归汇银处置。</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 flex-wrap">
                  <Button variant="ghost" onClick={() => setPledgeStep(1)}>← 重新选择质押单</Button>
                  {/* 演示开关（V7.5）：模拟仓库锁仓异步回执失败 */}
                  <label className="flex items-center gap-1.5 text-xs text-gray-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={simulateLockFail}
                      onChange={(e) => setSimulateLockFail(e.target.checked)}
                      className="accent-gray-400"
                    />
                    模拟仓库锁仓失败（演示异步回执失败）
                  </label>
                </div>
                <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handlePledge} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Lock className="h-4 w-4 mr-1" />}
                  确认计算结果并提交质押审核
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 解质押 Dialog（两步：① 选择在押仓单 → ② 选择品类 + 期望还款日期 → 提交申请待汇银核算审核） */}
      <Dialog open={redeemDialogOpen} onOpenChange={setRedeemDialogOpen}>
        <DialogContent className="sm:max-w-5xl max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Unlock className="h-4 w-4 text-blue-600" />
              发起解质押{resubmitRedemptionId ? ' · 修改并重新提交申请' : redeemStep === 1 ? ' · 选择质押单' : ' · 选择品类与还款日期'}
            </DialogTitle>
            <DialogDescription>
              {redeemStep === 1
                ? '第 1 步：选择当前在押（审批中/计息中）的仓单'
                : '第 2 步：勾选要解押的品类并输入数量、选择期望还款日期、录入还款钱包地址 → 提交申请（应还本息按汇银核定利率自动计算展示，以汇银管理员核算审核核定为准）'}
            </DialogDescription>
          </DialogHeader>

          {redeemStep === 1 ? (
            <div className="space-y-3">
              <PledgeRecordPicker
                entries={redeemablePledges}
                selectedId={selectedRedeemPledgeId}
                onSelect={setSelectedRedeemPledgeId}
                emptyText="暂无可解押的质押单（在押状态：质押审批中 / 计息中，且无进行中的解押申请）"
              />
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-gray-400">共 {redeemablePledges.length} 笔可解押质押单</p>
                <Button className="bg-blue-600 hover:bg-blue-700" disabled={!selectedRedeemPledgeId} onClick={goRedeemStep2}>
                  下一步：选择品类 <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          ) : selectedRedeem && (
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
                mode="redeem"
                extraCalc={[
                  { label: '解押品类数', value: `${redeemSelections.length} 项` },
                  { label: '解押货物报关价总估值', value: formatReceiptValue(redeemSelections.reduce((s, x) => s + (x.unitPrice * x.quantity), 0)) },
                  { label: '对应代币数量', value: `${formatTokenAmount(selectedRedeemShare / 100)} 个（占比 ${selectedRedeemShare.toFixed(4)}%）`, accent: true },
                ]}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="redeem-repay-date">期望还款日期 <span className="text-red-500">*</span></Label>
                  <Input
                    id="redeem-repay-date"
                    type="date"
                    value={redeemRepayDate}
                    min={tomorrow}
                    onChange={(e) => setRedeemRepayDate(e.target.value)}
                    className="h-10"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>应还本息（HKDAP · 自动计算）</Label>
                  {redeemLoanReleased ? (
                    <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 space-y-0.5">
                      <div className="text-base font-bold text-blue-700">{formatReceiptValue(redeemTotal)}</div>
                      <div className="text-xs text-blue-800">
                        用款本金 {formatReceiptValue(redeemPrincipal)} · 利息 {formatReceiptValue(redeemInterest)}（年化 {redeemLoanRate}% × 用款 {redeemLoanDays} 天 ÷ 365）
                      </div>
                      <div className="text-[11px] text-blue-600/80">自动计算结果仅供参考 · 以汇银后台人工审核核定为准</div>
                    </div>
                  ) : (
                    <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-2 space-y-0.5">
                      <div className="text-sm text-gray-500">该质押单尚未放款 · 未放款不计息</div>
                      <div className="text-[11px] text-gray-400">应还本息以汇银后台人工审核核定为准</div>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="redeem-repay-wallet">
                  还款钱包地址 <span className="text-red-500">*</span>
                  <span className="text-xs text-gray-400 font-normal ml-2">（本息 HKDAP 转出地址）</span>
                </Label>
                <Input
                  id="redeem-repay-wallet"
                  value={repayWallet}
                  onChange={(e) => setRepayWallet(e.target.value)}
                  placeholder="如 0x9Wx4A7c2E8bD51F3a6C09e42B7d85A1c6F3b2E9d4"
                  className="h-10 font-mono"
                />
                <p className="text-xs text-gray-400">
                  审核通过后，将由第三方托管钱包系统从该地址将核定本息 HKDAP 转账至质押池；默认预填质押申请登记的接收钱包，可修改。汇银确认回款时会核对还款来源与该地址的一致性。
                </p>
              </div>
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-800 space-y-1">
                <p><b>流程说明</b>：申请提交后由<b>汇银业务管理员核算审核</b>——根据实际放款本金与计息口径，核定应还本息合计金额与最晚还款日期（弹窗展示按汇银核定利率自动计算的参考本息，最终以汇银业务管理员核算审核核定为准）。</p>
                <p>审核结果将通过消息中心通知；你在仓单卡片「查看审核结果 · 确认还款」按核定金额完成还款，汇银收到还款后人工审核确认回款，确认无误后释放被质押的 RWA 代币并同步通知仓库解锁。</p>
              </div>
              <div className="flex items-center justify-between">
                <Button variant="ghost" onClick={() => setRedeemStep(1)}>← 重新选择质押单</Button>
                <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleRedeem} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ArrowRight className="h-4 w-4 mr-1" />}
                  {resubmitRedemptionId ? '重新提交解质押申请' : '提交解质押申请'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 审核结果 · 确认还款 Dialog（汇银核定本息 + 最晚还款日期 → 钱包签名按核定金额转账至质押池） */}
      <Dialog open={repayTarget !== null} onOpenChange={(open) => { if (!open) { setRepayDialogReceiptId(null); setRepayDialogRedemptionId(null); } }}>
        <DialogContent className="sm:max-w-3xl max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-blue-600" />
              汇银核算审核结果 · 确认还款
            </DialogTitle>
            <DialogDescription>
              汇银管理员已核算审核通过：请核对核定应还本息与最晚还款日期，经第三方托管钱包系统从登记的还款钱包地址按核定金额将本息 HKDAP 转账至质押池后，回填托管流水号标记已还款
            </DialogDescription>
          </DialogHeader>
          {repayTarget && repayDue && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium">{repayTarget.receipt.receiptNo} · <span className="font-mono text-xs">{repayTarget.receipt.receiptNo}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">申请时间</span><span className="font-medium">{new Date(repayTarget.redemption.redeemedAt).toLocaleString('zh-CN')}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">解押代币</span><span className="font-medium">{formatTokenAmount(repayTarget.redemption.redeemedTokenAmount)} 个（占比 {repayTarget.redemption.redeemedValueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">期望还款日期（申请）</span><span className="font-medium">{repayTarget.redemption.requestedRepayDate || '—'}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">核定本金</span><span className="font-medium">{formatReceiptValue(repayDue.principal)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">核定利息</span><span className="font-medium">{formatReceiptValue(repayDue.interest)}</span></div>
                <div className="flex justify-between border-t border-gray-100 pt-1"><span className="text-gray-500">核定应还本息合计</span><span className="font-bold text-blue-700 text-base">{formatReceiptValue(repayDue.total)} </span></div>
                <div className="flex justify-between"><span className="text-gray-500">最晚还款日期</span><span className="font-bold text-red-600">{repayTarget.redemption.latestRepayDate || '—'}</span></div>
                {repayTarget.redemption.reviewNote && <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">审核备注</span><span className="text-xs text-gray-600 text-right">{repayTarget.redemption.reviewNote}</span></div>}
                <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">质押池收款地址</span><CopyableValue value={poolConfig?.hkdapReceiveAddress || ""} label="质押池收款地址（HKDAP 接收）" className="justify-end text-right text-xs" nowrap /></div>
              </div>
              <div className="rounded-lg border border-gray-200 overflow-hidden">
                <div className="px-3 py-2 bg-gray-50 text-xs font-medium text-gray-500">申请解押明细（汇银审核通过与申请一致）</div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                      <th className="py-2 pr-3 font-medium">项目目录</th>
                      <th className="py-2 pr-3 font-medium">效期</th>
                      <th className="py-2 pr-3 font-medium text-right">解锁数量</th>
                      <th className="py-2 font-medium text-right">报关价总估值</th>
                    </tr>
                  </thead>
                  <tbody>
                    {repayTarget.redemption.unlockedItems.map((item, i) => (
                      <tr key={i} className="border-b border-gray-50 last:border-0">
                        <td className="py-2 pr-3 text-gray-800">{item.itemName}</td>
                        <td className="py-2 pr-3 text-gray-500">{item.expiryDate}</td>
                        <td className="py-2 pr-3 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                        <td className="py-2 text-right text-emerald-700 font-medium">{formatReceiptValue((item.unitPrice ?? 0) * item.quantity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* 还款钱包地址（申请时登记，第三方托管钱包系统从该地址转出） */}
              <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-sm space-y-2">
                <div className="flex justify-between gap-3 items-center">
                  <span className="text-gray-500 shrink-0">还款钱包地址（申请时登记）</span>
                  <CopyableValue
                    value={repayTarget.redemption.repayWalletAddress || ''}
                    label="还款钱包地址"
                    className="justify-end text-right text-xs"
                    nowrap
                  />
                </div>
                <div className="text-[11px] text-gray-500">
                  还款转账由<b>第三方托管钱包系统</b>在本系统外线下完成——从上述地址将核定本息 HKDAP 转账至质押池收款地址；汇银确认回款时会人工核对还款来源与该地址的一致性。
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>第三方托管钱包系统还款转账流水号 <span className="text-red-500">*</span></Label>
                <Input
                  value={repayCustodyRefNo}
                  onChange={(e) => setRepayCustodyRefNo(e.target.value)}
                  placeholder="如 CUST-R14003-HYSC"
                  className="h-11 font-mono"
                />
                <p className="text-xs text-gray-400">线下转账完成后生成的托管流水号（标记已还款必填）；标记后汇银将人工核对到账并确认回款</p>
              </div>
              <p className="text-xs text-gray-400">标记已还款后：① 汇银风控岗人工核对到账本息与还款来源地址 → ② 确认回款无误后释放被质押的 RWA 代币到你的钱包，并同步通知仓库解锁对应品类</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRepayDialogReceiptId(null); setRepayDialogRedemptionId(null); }}>取消</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleRepayTransfer} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Wallet className="h-4 w-4 mr-1" />}
              核对无误 · 标记已还款 {repayDue ? formatReceiptValue(repayDue.total) : ''}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
