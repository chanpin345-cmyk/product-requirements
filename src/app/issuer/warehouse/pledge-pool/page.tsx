'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Landmark, Loader2, Lock, Unlock, CircleDollarSign, Percent, CalendarClock,
  Wallet, History, Calculator, ChevronRight, ArrowRight, FileText,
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
  getAllReceiptsWithState, submitPledge, redeemPledge, PLEDGE_STATUS_LABELS,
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

/** 把勾选的品类草稿转换为 ItemSelection（含实时计算的价值占比） */
function buildSelections(receipt: WarehouseReceipt, drafts: SelectionDraft[]): ItemSelection[] {
  return drafts
    .filter((d) => d.checked)
    .map((d) => {
      const item = receipt.items.find((i) => i.itemName === d.itemName)!;
      const qty = Math.min(Number(d.quantity) || 0, item.quantity);
      const unitValueShare = getUnitValueShare(item);
      return {
        itemName: item.itemName,
        spec: item.spec,
        expiryDate: item.expiryDate,
        quantity: qty,
        unit: item.unit,
        unitValueShare,
        valueShare: Number((unitValueShare * qty).toFixed(4)),
      };
    })
    .filter((s) => s.quantity > 0);
}

/** 品类选择表（仓单内全部品类，勾选 + 数量输入 + 实时占比/代币计算） */
function ItemSelectionTable({
  receipt,
  drafts,
  onChange,
  lockedQuantities,
  lockedLabel,
}: {
  receipt: WarehouseReceipt;
  drafts: SelectionDraft[];
  onChange: (next: SelectionDraft[]) => void;
  lockedQuantities?: Record<string, number>;
  lockedLabel?: string;
}) {
  const selections = buildSelections(receipt, drafts);
  const totalShare = selections.reduce((sum, s) => sum + s.valueShare, 0);
  const tokenAmount = totalShare / 100;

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
              <th className="px-3 py-2 font-medium text-right">仓单总量</th>
              <th className="px-3 py-2 font-medium w-32">数量</th>
              <th className="px-3 py-2 font-medium text-right">单件占比</th>
              <th className="px-3 py-2 font-medium text-right">本行占比</th>
            </tr>
          </thead>
          <tbody>
            {receipt.items.map((item) => {
              const draft = drafts.find((d) => d.itemName === item.itemName)!;
              const unitShare = getUnitValueShare(item);
              const qty = draft.checked ? Math.min(Number(draft.quantity) || 0, item.quantity) : 0;
              const lineShare = unitShare * qty;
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
                  <td className="px-3 py-2.5 text-right text-gray-500 text-xs">{unitShare.toFixed(4)}%</td>
                  <td className="px-3 py-2.5 text-right font-medium text-emerald-700">{draft.checked ? `${lineShare.toFixed(4)}%` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 汇总计算条 */}
      <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-1.5 text-sm">
          <Calculator className="h-4 w-4 text-emerald-600" />
          <span className="text-gray-600">系统自动计算：</span>
        </div>
        <div>
          <span className="text-xs text-gray-500">价值占比合计</span>
          <div className="font-bold text-gray-900 text-lg leading-tight">{totalShare.toFixed(4)}%</div>
        </div>
        <div className="h-8 w-px bg-emerald-200" />
        <div>
          <span className="text-xs text-gray-500">对应代币数量（1 仓单 = 1 代币）</span>
          <div className="font-bold text-emerald-700 text-lg leading-tight">{formatTokenAmount(tokenAmount)} 个</div>
        </div>
        <p className="text-[11px] text-gray-400 basis-full">按各品类单件价值占比（铸币时核定、生命周期内不变）自动映射；支持小数代币份额（如 0.23 个）</p>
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
 * 发起解质押（选在押仓单 → 选品类 → 还款确认）。
 * 下方支持查看自己的全部质押 / 解质押历史记录。
 */
export default function PledgePoolPage() {
  useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  const [mounted, setMounted] = useState(false);

  // 质押流程（两步：选仓单 → 选品类）
  const [pledgeDialogOpen, setPledgeDialogOpen] = useState(false);
  const [pledgeStep, setPledgeStep] = useState<1 | 2>(1);
  const [selectedPledgeReceiptId, setSelectedPledgeReceiptId] = useState<string | null>(null);
  const [pledgeDrafts, setPledgeDrafts] = useState<SelectionDraft[]>([]);

  // 解质押流程（两步：选在押仓单 → 选品类+还款）
  const [redeemDialogOpen, setRedeemDialogOpen] = useState(false);
  const [redeemStep, setRedeemStep] = useState<1 | 2>(1);
  const [selectedRedeemReceiptId, setSelectedRedeemReceiptId] = useState<string | null>(null);
  const [redeemDrafts, setRedeemDrafts] = useState<SelectionDraft[]>([]);
  const [repayAmount, setRepayAmount] = useState('');

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => setMounted(true), []);
  const config = useMemo(() => (mounted ? getPledgePoolConfig() : null), [mounted]);

  const receipts = useMemo(() => (mounted ? getAllReceiptsWithState() : []), [mounted]);
  /** 已代币化（已交付）的全部仓单 */
  const tokenized = receipts.filter(({ state }) => state.alternativeListingStatus === 'delivered_to_issuer');
  /** 可发起质押：已交付且当前未质押（从未质押/已解押/再质押） */
  const pledgeable = tokenized.filter(({ state }) => ['available', 'redeemed', 'partially_redeemed', 're_pledged'].includes(state.pledgeStatus));
  /** 可发起解质押：在押（审批中/计息中） */
  const redeemable = tokenized.filter(({ state }) => ['pledged', 'accruing'].includes(state.pledgeStatus));

  const selectedPledge = useMemo(() => pledgeable.find((r) => r.receipt.id === selectedPledgeReceiptId) || null, [pledgeable, selectedPledgeReceiptId]);
  const selectedRedeem = useMemo(() => redeemable.find((r) => r.receipt.id === selectedRedeemReceiptId) || null, [redeemable, selectedRedeemReceiptId]);

  /** 汇总历史：全部仓单的质押记录 + 解质押记录（时间倒序） */
  const allHistory = useMemo(() => {
    const pledges = receipts.flatMap(({ receipt, state }) =>
      state.pledgeHistory.map((p) => ({ kind: 'pledge' as const, receiptName: receipt.name, receiptNo: receipt.receiptNo, at: p.startedAt, record: p })),
    );
    const redemptions = receipts.flatMap(({ receipt, state }) =>
      state.redemptionHistory.map((r) => ({ kind: 'redemption' as const, receiptName: receipt.name, receiptNo: receipt.receiptNo, at: r.redeemedAt, record: r })),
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
    setRepayAmount(String(target.state.pledge?.approvedAmount || ''));
    setRedeemStep(2);
  };

  const handleRedeem = async () => {
    if (!selectedRedeemReceiptId || !selectedRedeem) return;
    const selections = buildSelections(selectedRedeem.receipt, redeemDrafts);
    if (selections.length === 0) {
      toast.error('请至少勾选一个货物品类并输入数量');
      return;
    }
    const amount = Number(repayAmount);
    if (!amount || amount <= 0) {
      toast.error('请输入还款金额');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 700));
      redeemPledge(selectedRedeemReceiptId, selections, amount);
      const totalShare = selections.reduce((s, x) => s + x.valueShare, 0);
      toast.success('解质押（赎回）完成，货权已同步释放', {
        description: `解押 ${selections.length} 个品类 · 价值占比 ${totalShare.toFixed(4)}% · 对应 ${formatTokenAmount(totalShare / 100)} 个代币；双指令已执行（仓库解锁 + 平台更新代币状态）`,
      });
      setRedeemDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /* ============ 历史记录渲染 ============ */
  const renderPledgeEntry = (receiptName: string, receiptNo: string, p: PledgeRecord) => (
    <div key={p.id} className="border border-gray-200 rounded-xl p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Lock className="h-4 w-4 text-amber-600" />
        <span className="font-semibold text-gray-900 text-sm">{receiptName}</span>
        <span className="text-xs text-gray-400 font-mono">{receiptNo}</span>
        <Badge className={p.approvalStatus === 'approved' ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100' : 'bg-amber-100 text-amber-800 hover:bg-amber-100'}>
          {p.approvalStatus === 'approved' ? '已放款（计息中）' : '质押池审核中（人工定价）'}
        </Badge>
        <span className="text-xs text-gray-400 ml-auto">{new Date(p.startedAt).toLocaleString('zh-CN')}</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-4 text-sm">
        <div><div className="text-[11px] text-gray-400">质押代币数量</div><div className="font-medium text-gray-800">{formatTokenAmount(p.tokenAmount)} 个</div></div>
        <div><div className="text-[11px] text-gray-400">价值占比</div><div className="font-medium text-gray-800">{p.valueShare.toFixed(4)}%</div></div>
        <div><div className="text-[11px] text-gray-400">核定金额（人工定价）</div><div className="font-medium text-gray-800">{formatReceiptValue(p.approvedAmount)}</div></div>
        <div><div className="text-[11px] text-gray-400">已释放 HKDAP</div><div className="font-medium text-emerald-700">{formatReceiptValue(p.releasedHkdap)}</div></div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {p.lockedItems.map((li) => (
          <span key={li.itemName} className="text-[11px] bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 text-gray-700">
            {li.itemName} × {li.quantity}{li.unit}（{li.valueShare.toFixed(4)}%）
          </span>
        ))}
      </div>
    </div>
  );

  const renderRedemptionEntry = (receiptName: string, receiptNo: string, r: RedemptionRecord) => (
    <div key={r.id} className="border border-gray-200 rounded-xl p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Unlock className="h-4 w-4 text-blue-600" />
        <span className="font-semibold text-gray-900 text-sm">{receiptName}</span>
        <span className="text-xs text-gray-400 font-mono">{receiptNo}</span>
        <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">已解押（货权已释放）</Badge>
        <span className="text-xs text-gray-400 ml-auto">{new Date(r.redeemedAt).toLocaleString('zh-CN')}</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-4 text-sm">
        <div><div className="text-[11px] text-gray-400">解押代币数量</div><div className="font-medium text-gray-800">{formatTokenAmount(r.redeemedTokenAmount)} 个</div></div>
        <div><div className="text-[11px] text-gray-400">价值占比</div><div className="font-medium text-gray-800">{r.redeemedValueShare.toFixed(4)}%</div></div>
        <div><div className="text-[11px] text-gray-400">还款金额</div><div className="font-medium text-blue-700">{formatReceiptValue(r.repaidAmount)}</div></div>
        <div><div className="text-[11px] text-gray-400">双指令</div><div className="font-medium text-emerald-700">仓库解锁 ✓ 代币状态 ✓</div></div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {r.unlockedItems.map((ui) => (
          <span key={ui.itemName} className="text-[11px] bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5 text-gray-700">
            {ui.itemName} × {ui.quantity}{ui.unit}（{ui.valueShare.toFixed(4)}%）
          </span>
        ))}
      </div>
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
          ? renderPledgeEntry(h.receiptName, h.receiptNo, h.record as PledgeRecord)
          : renderRedemptionEntry(h.receiptName, h.receiptNo, h.record as RedemptionRecord))}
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
            质押 / 解质押（赎回）入口 · 选择已代币化仓单 → 选择项目目录 / 效期 / 数量（系统按价值占比自动计算代币数量）· 销毁请前往
            <Link href="/issuer/warehouse/burn" className="text-emerald-700 font-medium underline underline-offset-2 mx-1">代币销毁</Link>
            页面
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <Button className="bg-emerald-600 hover:bg-emerald-700 h-11 px-5" onClick={() => openPledgeDialog()}>
            <Lock className="h-4 w-4 mr-1.5" />
            发起质押
          </Button>
          <Button variant="outline" className="h-11 px-5 border-blue-300 text-blue-700 hover:bg-blue-50" onClick={() => openRedeemDialog()}>
            <Unlock className="h-4 w-4 mr-1.5" />
            发起解质押
          </Button>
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

      {/* 代币列表（当前状态总览） */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">仓单 RWA 代币（{tokenized.length}）· 当前状态</CardTitle>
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
          ) : (
            tokenized.map(({ receipt, state }) => {
              const canPledge = ['available', 'redeemed', 'partially_redeemed', 're_pledged'].includes(state.pledgeStatus);
              const canRedeem = ['pledged', 'accruing'].includes(state.pledgeStatus);
              const pledge = state.pledge;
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
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={
                        state.pledgeStatus === 'accruing' ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100'
                        : state.pledgeStatus === 'pledged' ? 'bg-amber-100 text-amber-800 hover:bg-amber-100'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-100'
                      }>
                        {PLEDGE_STATUS_LABELS[state.pledgeStatus]}
                      </Badge>
                      {canPledge && (
                        <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => openPledgeDialog(receipt.id)}>
                          <Lock className="h-3.5 w-3.5 mr-1" /> 质押
                        </Button>
                      )}
                      {canRedeem && (
                        <Button size="sm" variant="outline" onClick={() => openRedeemDialog(receipt.id)}>
                          <Unlock className="h-3.5 w-3.5 mr-1" /> 解质押
                        </Button>
                      )}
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

      {/* 质押 Dialog（两步：① 选择仓单 → ② 选择品类/数量/效期） */}
      <Dialog open={pledgeDialogOpen} onOpenChange={setPledgeDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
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
              <ItemSelectionTable receipt={selectedPledge.receipt} drafts={pledgeDrafts} onChange={setPledgeDrafts} />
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

      {/* 解质押 Dialog（两步：① 选择在押仓单 → ② 选择品类+还款确认） */}
      <Dialog open={redeemDialogOpen} onOpenChange={setRedeemDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Unlock className="h-4 w-4 text-blue-600" />
              发起解质押{redeemStep === 2 ? ' · 选择品类与数量' : ' · 选择仓单'}
            </DialogTitle>
            <DialogDescription>
              {redeemStep === 1
                ? '第 1 步：选择当前在押（审批中/计息中）的仓单'
                : '第 2 步：勾选要解押的品类并输入数量 → 还款到账确认 → 双指令（仓库解锁 + 平台更新代币状态）'}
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
          ) : selectedRedeem && (
            <div className="space-y-4">
              <ItemSelectionTable
                receipt={selectedRedeem.receipt}
                drafts={redeemDrafts}
                onChange={setRedeemDrafts}
                lockedQuantities={Object.fromEntries((selectedRedeem.state.pledge?.lockedItems || []).map((li) => [li.itemName, li.quantity]))}
                lockedLabel="在押"
              />
              <div className="space-y-1.5">
                <Label>还款金额（元）</Label>
                <Input type="number" min={0} value={repayAmount} onChange={(e) => setRepayAmount(e.target.value)} placeholder="本金 + 利息" />
                <p className="text-xs text-gray-400">还款到账确认后执行解押（演示环境即时到账）；解押后代币可再次质押或销毁</p>
              </div>
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-800">
                解质押后：所选品类货权同步释放（仓库解锁对应商品及数量）；对应代币份额解除质押返还发行方。
              </div>
              <div className="flex items-center justify-between">
                <Button variant="ghost" onClick={() => setRedeemStep(1)}>← 重新选择仓单</Button>
                <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleRedeem} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Unlock className="h-4 w-4 mr-1" />}
                  确认还款并解押
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
