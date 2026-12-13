'use client';

import { Suspense, Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import {
  Landmark, Loader2, Lock, Unlock, TableProperties, FileSpreadsheet, FileText,
  Wallet, History, Calculator, ChevronRight, ArrowRight, Undo2, XCircle, Search, ShieldCheck, Building2, CheckCircle2, Clock, ArrowDownToLine,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getAllReceiptsWithState, submitPledge, redeemPledge, resubmitRedemption, confirmRedemptionRepayment, PLEDGE_STATUS_LABELS, PLEDGE_CONTRACT_LABELS,
  useWarehouseTokenizationSignal, getRedemptionDueAmounts, getPledgeAnnualRate, getPledgeLoanTermDays, getPledgeAccruedLoanDays, getPledgeFullTermInterest, getReceiptLoanTotals,
  getItemRemainingShelfDays, formatRemainingShelfDays,
  isMintMaterialsComplete, isPledgeMaterialsLocked, cancelPledge, cancelRedemption,
  getPledgeMaturityDate, evaluateRedemptionOverdueDisposition,
  recordTokenTransferred,
  type ItemSelection, type PledgeRecord, type PledgeStatus, type MintMaterials, type PledgeExtraMaterialFile,
} from '@/lib/warehouse-tokenization';
import { getCreditValidity, getLatestCreditApplication, getActiveCredit, useWarehouseCreditSignal, CREDIT_STATUS_LABELS, isCreditInReview, type WarehouseCreditApplication } from '@/lib/warehouse-credit-application';
import { getRemainingCredit } from '@/lib/warehouse-tokenization';
import { CreditCard as CreditCardIcon } from 'lucide-react';
import {
  formatReceiptValue, formatTokenAmount, getUnitValueShare, type WarehouseReceipt,
} from '@/lib/warehouse-receipts';
import { formatUsdcAmount } from '@/lib/decimal-rules';
import { usePledgePoolConfigSignal, CUSTODY_SYSTEM_OPERATOR, getPledgePoolConfig } from '@/lib/pledge-pool-config';
import { calcMerchantServiceFee } from '@/lib/platform-fees';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { CustodyConfirmDialog } from '@/components/warehouse/custody-confirm-dialog';
import { PledgeContractsPanel } from '@/components/warehouse/pledge-contracts-panel';
import { recordCustodyInstruction } from '@/lib/custody-ledger';
import { hasWarehouseIssuerProfile, useWarehouseIssuerProfileSignal } from '@/lib/warehouse-issuer-profile';
import { checkIssuerActionGuard, checkCreditGate } from '@/lib/issuer-action-guard';
import { demoMintMaterials, demoPledgeExtraMaterials, DEMO_TOTP_FILL_CODE } from '@/lib/demo-autofill';
import { CreditProgressDialog } from '@/components/issuer/credit-progress-dialog';
import { formatWalletAmount, getHkdapReceiveAddress, getMpcWalletAccount, getTwoFaLockMessage, getTwoFaLockState, getWalletMpcAddress, getWalletTransferQuote, isWalletActivated, requestWalletVerificationCode, useMpcWalletSignal } from '@/lib/mpc-wallet';
import { WalletLoginDialog } from '@/components/wallet/wallet-login-dialog';
import { isWalletLoggedIn } from '@/lib/wallet-auth-session';
import { WalletTwoFaLockNotice } from '@/components/wallet/wallet-twofa-lock-notice';
import { transferDetailHref } from '@/lib/wallet-transfer-progress';
import { MintMaterialsUploadList, PledgeExtraMaterialsUploadList } from '@/components/warehouse/mint-materials';
import { PledgeStatementPreviewDialog } from '@/components/warehouse/pledge-statement-preview';

/** 筛选标签激活态配色（V8.3 收敛为 6 主键：all/todo/质押进行中/解押进行中/可质押/已完结） */
const FILTER_TAB_ACTIVE_COLORS: Record<string, string> = {
  all: 'bg-emerald-600 text-white font-medium',
  todo: 'bg-red-600 text-white font-medium',
  pledge_ongoing: 'bg-amber-600 text-white font-medium',
  redeem_ongoing: 'bg-blue-600 text-white font-medium',
  available: 'bg-emerald-600 text-white font-medium',
  finished: 'bg-gray-500 text-white font-medium',
};

/** 深链高亮（V9.13）：消息中心跳转后定位的仓单卡片 DOM id 前缀与高亮样式 */
const PLEDGE_CARD_ID_PREFIX = 'pledge-card-';
function pledgeCardClassName(highlighted: boolean): string {
  return `border border-gray-200 rounded-xl p-4 space-y-3 transition-all${highlighted ? ' ring-2 ring-emerald-400 shadow-lg' : ''}`;
}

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

/** 品类选择表（仓单内全部品类，勾选 + 数量输入 + 实时占比/数字凭证计算） */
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
  /** V9.78 驳回重提锁仓模式：仓库已锁仓——品类勾选与数量只读（不可改），仅可改补充材料/用款计划 */
  lockedItemsMode = false,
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
  /** V9.78 驳回重提锁仓模式 */
  lockedItemsMode?: boolean;
}) {
  /** V9.67 剩余效期计算的时间锚点（组件级挂载快照，防 hydration 不一致） */
  const [shelfNowTs] = useState(() => Date.now());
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
              <th className="px-3 py-2 font-medium">剩余效期</th>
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
                    {lockedItemsMode ? (
                      // V9.78 锁仓模式：勾选只读（复选框禁用，保留勾选态）
                      <Checkbox checked={draft.checked} disabled />
                    ) : (
                      <Checkbox
                        checked={draft.checked}
                        onCheckedChange={(v) => update(item.itemName, { checked: v === true, quantity: v ? String(quantityCap) : draft.quantity })}
                      />
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="text-gray-800">{item.itemName}</div>
                  </td>
                  <td className="px-3 py-2.5 text-gray-500 text-xs font-mono">{item.batchNo || '—'}</td>
                  <td className="px-3 py-2.5 text-gray-500 text-xs">{item.expiryDate}</td>
                  <td className="px-3 py-2.5 text-xs">
                    <span className={(() => { const d = getItemRemainingShelfDays(item.expiryDate, shelfNowTs); return d === null ? 'text-gray-400' : d === 0 ? 'text-red-600 font-medium' : d < 90 ? 'text-amber-600' : 'text-gray-600'; })()}>{formatRemainingShelfDays(item.expiryDate, shelfNowTs)}</span>
                  </td>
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
                      disabled={!draft.checked || lockedItemsMode}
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
            <div className="text-xs text-gray-500">对应数字化凭证数量</div>
            <div className="font-bold text-emerald-700 text-base leading-tight">{formatTokenAmount(tokenAmount)} 个</div>
          </div>
          {extraCalc?.map((c) => (
            <div key={c.label}>
              <div className="text-xs text-gray-500">{c.label}</div>
              <div className={`font-bold text-base leading-tight ${c.accent ? 'text-blue-700' : 'text-gray-900'}`}>{c.value}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 仓单选择列表（总按钮弹窗第一步：选择已数字化的仓单） */
function ReceiptPicker({
  entries,
  selectedId,
  onSelect,
  emptyText,
}: {
  entries: { receipt: WarehouseReceipt; state: { pledgeStatus: PledgeStatus; pledge?: PledgeRecord } }[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  emptyText: string;
}) {
  if (entries.length === 0) {
    return <p className="text-center text-sm text-gray-400 py-8">{emptyText}</p>;
  }
  return (
    <div className="space-y-2">
      {entries.map(({ receipt }) => (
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
                仓单价值 {formatReceiptValue(receipt.totalValue)} · {receipt.items.length} 个品类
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
                在押 {formatTokenAmount(pledge.tokenAmount)} 个数字凭证（占比 {pledge.valueShare.toFixed(4)}%）· 核定 {formatReceiptValue(pledge.approvedAmount)} · 已放款 {formatReceiptValue(pledge.releasedHkdap)}{pledge.annualRate !== undefined ? ` · 年化 ${pledge.annualRate}% · 借款周期 ${pledge.loanTermDays ?? pledge.termDays} 天` : ''}
              </div>
              {/* 质押商品信息（V8.2）：锁仓明细的品类与数量，解押对象一目了然 */}
              {pledge.lockedItems.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                  <span className="text-xs text-gray-400 shrink-0">质押商品：</span>
                  {pledge.lockedItems.map((li) => (
                    <Badge key={li.itemName} variant="outline" className="bg-white text-[11px] font-normal text-gray-600">
                      {li.itemName} {li.quantity} {li.unit}
                    </Badge>
                  ))}
                </div>
              )}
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
 * 借款本息表（V8.3 抽取自卡片内联块，快捷入口弹窗复用）：逐笔明细全展开（弹窗空间足够，不再折叠）+
 * 仓单合计行 + 汇总脚注。数据源 pledgeHistory 中已放款记录，合计由 getReceiptLoanTotals 勾稽。
 * V9.77 修订二：行右侧「查看合同」链接——弹窗展示该质押单的审批合同（预览/下载）。
 */
function LoanInterestTable({ state, receiptId }: { state: Pick<import('@/lib/warehouse-tokenization').WarehouseTokenizationState, 'pledgeHistory'>; receiptId: string }) {
  const loanTotals = getReceiptLoanTotals(state);
  const [contractsTarget, setContractsTarget] = useState<import('@/lib/warehouse-tokenization').PledgeRecord | null>(null);
  if (loanTotals.loanCount === 0) return null;
  const releasedPledges = state.pledgeHistory.filter((p) => p.releasedHkdap > 0).sort((a, b) => new Date(b.releasedAt || b.startedAt).getTime() - new Date(a.releasedAt || a.startedAt).getTime());
  return (
    <div className="rounded-lg border border-gray-200 overflow-hidden">
      <div className="px-3 py-2 bg-gray-50 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-gray-600">借款本息</span>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-100 text-left text-[11px] text-gray-400">
            <th className="px-3 py-1.5 font-medium">质押单</th>
            <th className="px-3 py-1.5 font-medium text-right">借款本金</th>
            <th className="px-3 py-1.5 font-medium text-right">年化利率</th>
            <th className="px-3 py-1.5 font-medium text-right">借款周期</th>
            <th className="px-3 py-1.5 font-medium text-right">放款时间</th>
            <th className="px-3 py-1.5 font-medium text-right">借款利息</th>
            <th className="px-3 py-1.5 font-medium text-right">审批合同</th>
          </tr>
        </thead>
        <tbody>
          {releasedPledges.map((p) => (
            <Fragment key={p.id}>
              <tr className={p.lockedItems.length > 0 ? '' : 'border-b border-gray-50 last:border-0'}>
                <td className="px-3 py-2 font-mono text-xs text-gray-600">{p.id}</td>
                <td className="px-3 py-2 text-right text-gray-800">{formatReceiptValue(p.releasedHkdap)}</td>
                <td className="px-3 py-2 text-right text-gray-800">{getPledgeAnnualRate(p)}%</td>
                <td className="px-3 py-2 text-right text-gray-800">{getPledgeLoanTermDays(p)} 天</td>
                <td className="px-3 py-2 text-right text-xs text-gray-600">{p.releasedAt ? new Date(p.releasedAt).toLocaleString('zh-CN') : '—'}</td>
                <td className="px-3 py-2 text-right font-medium text-emerald-700">{formatReceiptValue(getPledgeFullTermInterest(p))}</td>
                {/* V9.77 修订二：查看该质押单的审批合同 */}
                <td className="px-3 py-2 text-right">
                  {(p.contracts?.length ?? 0) > 0 ? (
                    <button type="button" className="text-sky-600 hover:underline text-xs" onClick={() => setContractsTarget(p)}>
                      查看合同（{(p.contracts ?? []).length}）
                    </button>
                  ) : <span className="text-[11px] text-gray-300">—</span>}
                </td>
              </tr>
              {/* 质押商品信息（V8.3）：独立一行跨全列展示——商品多时可自由换行不挤压数据列 */}
              {p.lockedItems.length > 0 && (
                <tr className="border-b border-gray-50 last:border-0">
                  <td colSpan={6} className="px-3 pb-2 pt-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] text-gray-400 shrink-0">质押商品：</span>
                      {p.lockedItems.map((li) => (
                        <Badge key={li.itemName} variant="outline" className="bg-white text-[11px] font-normal text-gray-600">
                          {li.itemName} {li.quantity} {li.unit}
                        </Badge>
                      ))}
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
          <tr className="border-t border-gray-200 bg-gray-50/60">
            <td className="px-3 py-2 text-xs font-medium text-gray-500">仓单合计</td>
            <td className="px-3 py-2 text-right font-bold text-blue-700">{formatReceiptValue(loanTotals.totalPrincipal)}</td>
            <td className="px-3 py-2" />
            <td className="px-3 py-2" />
            <td className="px-3 py-2" />
            {/* V9.125 修订：合计利息对齐「借款利息」列（原空占位列错位——用户反馈） */}
            <td className="px-3 py-2 text-right font-bold text-emerald-700">{formatReceiptValue(loanTotals.totalInterest)}</td>
            <td className="px-3 py-2" />
          </tr>
        </tbody>
      </table>
      <div className="px-3 py-1.5 text-[11px] text-gray-400 border-t border-gray-50">
        总借款本金 {formatReceiptValue(loanTotals.totalPrincipal)} · 总借款利息 {formatReceiptValue(loanTotals.totalInterest)}
      </div>
      {/* V9.77 修订二：该质押单的审批合同弹窗（预览/下载） */}
      {contractsTarget && (
        <Dialog open onOpenChange={(open) => { if (!open) setContractsTarget(null); }}>
          <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-violet-600" />
                审批合同 · {contractsTarget.id}
              </DialogTitle>
            </DialogHeader>
            <PledgeContractsPanel receiptId={receiptId} pledgeId={contractsTarget.id} title={`审批合同（${contractsTarget.id}）`} />
            <DialogFooter>
              <Button variant="outline" onClick={() => setContractsTarget(null)}>关闭</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

/**
 * 金融机构质押池（发行方门户 · 质押 / 解质押入口）
 * 页面顶部总操作按钮：发起质押（选已数字化仓单 → 选品类/数量/效期 → 提交质押池后台审核）；
 * 发起解质押（选在押仓单 → 选品类+期望还款日期 → 提交申请 → 金融机构管理员核算审核 → 查看审核结果确认还款 → 金融机构确认回款后解押解锁）。
 * 下方支持查看自己的全部质押 / 解质押历史记录。
 */
export default function PledgePoolPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">加载中…</div>}>
      <PledgePoolPageInner />
    </Suspense>
  );
}

function PledgePoolPageInner() {
  // 池钱包地址（V5.6）：仓单数字化凭证接收地址（托管）与 USDC接收地址（还款收款）——金融机构财务管理员配置，此处只读展示
  usePledgePoolConfigSignal();
  const warehouseSignal = useWarehouseTokenizationSignal();
  const profileSignal = useWarehouseIssuerProfileSignal();
  useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  /** 深链高亮仓单（V9.13）：消息中心 ?receipt= 跳转后短暂高亮定位的仓单卡片 */
  const [highlightReceiptId, setHighlightReceiptId] = useState<string | null>(null);
  /** 深链定时器（滚动/高亮清除），卸载时统一清理 */
  const timersRef = useRef<number[]>([]);
  /** 企业信息完善状态（联合登录后未完善不可发起质押/解质押/入池/还款） */
  // V9.69：授信申请专用弹窗（与 KYB 拆分——授信门控拦截时打开）
  // V9.69：授信状态卡（从工作台迁入——借款/还款页是授信消费场景）+ 进度/申请弹窗
  const creditSignal = useWarehouseCreditSignal();
  const [creditProgressDialogOpen, setCreditProgressDialogOpen] = useState(false);
  // V9.71：撤销被驳回质押申请（确认弹窗目标）
  const [cancelTarget, setCancelTarget] = useState<{ receiptId: string; pledgeId: string; rejectReason?: string } | null>(null);
  // V9.72：撤销被驳回解押申请（确认弹窗目标）
  const [cancelRedemptionTarget, setCancelRedemptionTarget] = useState<{ receiptId: string; redemptionId: string; rejectReason?: string } | null>(null);
  // V9.60 钱包登录：还款前置登录弹窗（merchant 钱包身份确认）
  const [repayLoginOpen, setRepayLoginOpen] = useState(false);
  const [pendingRepayAfterLogin, setPendingRepayAfterLogin] = useState<{ receiptId: string; redemptionId: string } | null>(null);
  /** V9.60：打开还款凭据弹窗（清空凭据 state，按钮与深链共用） */
  const openRepayDialogWith = (receiptId: string, redemptionId: string) => {
    setRepayDialogReceiptId(receiptId);
    setRepayDialogRedemptionId(redemptionId);
    // V9.110 演示预填：凭据直接填入演示验证码（邮箱码用演示回显口径，动态码用演示后门 123456）
    const demoEmailCode = requestWalletVerificationCode('merchant', getMpcWalletAccount('merchant')?.email || '');
    setRepayEmailCode(demoEmailCode.code || '');
    setRepayIssuedCode(demoEmailCode.code || '');
    setRepayTwoFaCode(DEMO_TOTP_FILL_CODE);
  };
  const [profileComplete, setProfileComplete] = useState(true);
  /** 质押信息快捷入口弹窗（V8.3：借款本息按需查看，卡片保持紧凑） */
  const [loanInfoReceiptId, setLoanInfoReceiptId] = useState<string | null>(null);
  /** V9.77 修订四：合同查看弹窗（横幅/还款横幅行内「查看合同」链接共用） */
  const [contractsDialog, setContractsDialog] = useState<{ receiptId: string; pledgeId?: string } | null>(null);
  // V9.114 确认质押弹窗（凭证已铸·待入池态 → 商户手动确认，托管系统执行数字凭证入池）
  const [poolInstructionTarget, setPoolInstructionTarget] = useState<{ receiptId: string; pledgeId: string; tokenSymbol: string; tokenAmount: number } | null>(null);
  const [poolInstructionSubmitting, setPoolInstructionSubmitting] = useState(false);
  const router = useRouter();

  // 质押流程（四步：选仓单 → 选品类数量 → 材料上传 → 借款信息；协议由金融机构业务专员初审时上传，商户不签）
  const [pledgeDialogOpen, setPledgeDialogOpen] = useState(false);
  const [pledgeStep, setPledgeStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedPledgeReceiptId, setSelectedPledgeReceiptId] = useState<string | null>(null);
  const [pledgeDrafts, setPledgeDrafts] = useState<SelectionDraft[]>([]);
  // 质押申请材料：五类（初值=铸币存档/上一轮快照，未铸币可改、铸币后只读）+ 补充材料（可增删改）
  const [pledgeMaterials, setPledgeMaterials] = useState<MintMaterials>({});
  // V9.70/V9.110：该仓单质押材料是否已固化（铸造完成=复核通过自动铸币）——固化后材料只读
  const [materialsLocked, setMaterialsLocked] = useState(false);
  const [pledgeExtraMaterials, setPledgeExtraMaterials] = useState<PledgeExtraMaterialFile[]>([]);
  // V9.52 用款计划（单笔）：期望用款日期 + 金额需求（USDC）——供金融机构业务管理员人工核定参考
  const [fundDate, setFundDate] = useState('');
  const [fundAmount, setFundAmount] = useState('');
  // V9.56 对账单统一入口弹窗（在线查看 + 弹窗内下载）
  const [statementDialogOpen, setStatementDialogOpen] = useState(false);

  // 解质押流程（三步弹窗：选在押仓单 → 选该仓单下的质押单 → 选品类 + 填期望还款日期 → 提交申请待金融机构核算审核；
  // 审核结果与还款确认在该仓单卡片内进行）
  const [redeemDialogOpen, setRedeemDialogOpen] = useState(false);
  const [redeemStep, setRedeemStep] = useState<1 | 2 | 3>(1);
  const [selectedRedeemReceiptId, setSelectedRedeemReceiptId] = useState<string | null>(null);
  /** 第 1 步选中的质押单 ID（V7.3 按质押单选择；其 receiptId 经 redeemablePledges 映射） */
  const [selectedRedeemPledgeId, setSelectedRedeemPledgeId] = useState<string | null>(null);
  const [redeemDrafts, setRedeemDrafts] = useState<SelectionDraft[]>([]);
  /** 期望还款日期（解质押申请字段，默认 +7 天） */
  const [redeemRepayDate, setRedeemRepayDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  /** 被驳回申请「修改并重新提交」的记录 id（复用解质押弹窗第 2 步，提交走 resubmitRedemption） */
  const [resubmitRedemptionId, setResubmitRedemptionId] = useState<string | null>(null);
  /** 审核结果弹窗（展示金融机构核定本息与最晚还款日期 → 用户确认后进入还款） */
  const [repayEmailCode, setRepayEmailCode] = useState('');
  const [repayIssuedCode, setRepayIssuedCode] = useState('');
  const [repayTwoFaCode, setRepayTwoFaCode] = useState('');
  const [repayDialogReceiptId, setRepayDialogReceiptId] = useState<string | null>(null);
  const [repayDialogRedemptionId, setRepayDialogRedemptionId] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  /** 发起质押弹窗演示开关：模拟保税仓锁仓异步回执失败（V7.5） */
  const [simulateLockFail, setSimulateLockFail] = useState(false);
  /** V9.78 驳回重提：仓库已锁仓——品类/数量只读，仅补充材料/用款计划可改 */
  const [isResubmittingPledge, setIsResubmittingPledge] = useState(false);
  /** 「我的质押」列表检索：搜索（仓单号/名称模糊）+ 状态筛选 */
  const [pledgeSearchQuery, setPledgeSearchQuery] = useState('');
  const [pledgeStatusFilter, setPledgeStatusFilter] = useState('all');

  useEffect(() => setMounted(true), []);
  // 深链定时器清理（滚动/高亮）：卸载时统一释放
  useEffect(() => () => { timersRef.current.forEach((t) => window.clearTimeout(t)); }, []);

  // 企业信息完善状态（同工作台口径：未完善拦截质押/解质押等融资操作）
  useEffect(() => {
    setProfileComplete(hasWarehouseIssuerProfile());
  }, [profileSignal, mounted]);

  const receipts = useMemo(() => {
    void warehouseSignal; // 数据变更信号（解押转账/核付后）触发重读，弹窗后续步骤才能看到最新记录
    return mounted ? getAllReceiptsWithState() : [];
  }, [mounted, warehouseSignal]);
  /** 可质押/借款的全部仓单（已交付 + 未铸币——材料在质押步骤上传，复核通过派发铸造任务完成铸币） */
  const tokenized = receipts.filter(({ state }) =>
    state.alternativeListingStatus === 'delivered_to_issuer'
    || state.pledgeStatus !== 'burned' && state.ownership !== 'held_by_huiyin'
      && ['not_applied', 'mint_failed'].includes(state.alternativeListingStatus),
  );
  // 「我的质押」状态判定（列表过滤与 chip 计数共用；V8.3 收敛为 6 主键：
  // 质押进行中 = 质押审批中+待数字凭证入池+计息中；解押进行中 = 解押审批中+待确认还款+待确认回款；
  // 已完结 = 已解押+已销毁+货权归金融机构——细分状态在卡内横幅承载）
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
      case 'pledge_ongoing': return ['pledged', 'approved', 'accruing'].includes(ps)
        // V9.71 撤销中（仓库解除锁仓在途）也归质押进行中
        || (ps === 'pledged' && state.pledge?.approvalStatus === 'cancelled' && state.pledge.cancelUnlockPending === true);
      case 'redeem_ongoing': return state.redemptionHistory.some((r) => ['pending_review', 'approved', 'repaid', 'awaiting_unlock'].includes(r.approvalStatus));
      case 'available': return ps === 'available';
      case 'finished': return ['redeemed', 'partially_redeemed', 're_pledged', 'burned'].includes(ps) || state.ownership === 'held_by_huiyin'
        // V9.71 已撤销（解锁完成，货权已释放）
        || (state.pledge?.approvalStatus === 'cancelled' && state.pledge.cancelUnlockPending !== true);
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
    ['all', 'todo', 'pledge_ongoing', 'redeem_ongoing', 'available', 'finished'].forEach((key) => {
      counts[key] = tokenized.filter(({ state }) => matchPledgeStatusFilter(state, key)).length;
    });
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenized]);
  /** 质押弹窗第 2 步的在押占用：仅在货权真实锁定时返回——
   *  锁仓生效中（审批/入池/计息）= 原始锁仓全量；部分解押 = 原锁仓 − 已核付解押数量；其余态（可质押/已解押/已销毁等）无在押 */
  const computeLockedQuantities = (state: typeof tokenized[number]['state']): Record<string, number> | undefined => {
    if (!state.pledge?.lockedItems?.length) return undefined;
    if (['pledged', 'approved', 'accruing'].includes(state.pledgeStatus)) {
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
  // V9.68 修订：可质押列表排除已销毁（无 仓单数字化凭证可押）与货权归金融机构（可押 0 的 redeemed 逾期处置单）
  const pledgeable = tokenized.filter(({ state }) =>
    ['available', 'redeemed', 'partially_redeemed', 're_pledged'].includes(state.pledgeStatus)
    && state.pledgeStatus !== 'burned'
    && state.ownership !== 'held_by_huiyin',
  );
  /** 可发起解质押：仅已放款（商户已收到 USDC，贷款成立）——质押审批中/待入池/待放款均在流程中，不可解押；且无进行中的解押申请（待审核/待还款/待确认回款/待保税仓解锁凭证均在途）（V8.13 · V9.29 补待解锁在途） */
  const redeemable = tokenized.filter(({ state }) =>
    state.pledgeStatus === 'accruing'
    && (state.pledge?.releasedHkdap ?? 0) > 0
    && !state.redemptionHistory.some((r) => ['pending_review', 'approved', 'repaid', 'awaiting_unlock'].includes(r.approvalStatus)),
  );

  /**
   * 可解押的质押单列表（V7.3 质押单粒度）：从可解押仓单展开为活跃质押单，每项含仓单信息。
   * V8.2 三级选择：第 1 步选仓单 → 第 2 步在该仓单下的可解押质押单中再选。
   */
  const redeemablePledges = useMemo(() =>
    redeemable
      .filter(({ state }) => (state.pledge?.releasedHkdap ?? 0) > 0)
      .map(({ receipt, state }) => ({ receipt, state, pledge: state.pledge! })),
  [redeemable]);
  /** 第 2 步质押单列表：第 1 步已选仓单下的可解押质押单（通常 1 笔；再质押历史可多笔） */
  const redeemablePledgesOfReceipt = useMemo(() =>
    redeemablePledges.filter((r) => r.receipt.id === selectedRedeemReceiptId),
  [redeemablePledges, selectedRedeemReceiptId]);

  const selectedPledge = useMemo(() => {
    const direct = pledgeable.find((r) => r.receipt.id === selectedPledgeReceiptId);
    if (direct) return direct;
    // 被驳回 / 锁仓失败（V7.5）的仓单可从卡片「修改并重新提交」进入第 2 步重提
    return tokenized.find((r) => r.receipt.id === selectedPledgeReceiptId && (r.state.pledge?.approvalStatus === 'rejected' || r.state.pledge?.lockStatus === 'failed')) || null;
  }, [pledgeable, tokenized, selectedPledgeReceiptId]);
  /** 解质押弹窗取仓单：第 1 步选定的仓单（V8.2 三级选择）；被驳回重提时从全量数字化仓单中取 */
  const selectedRedeem = useMemo(() =>
    redeemablePledgesOfReceipt[0]
    || (resubmitRedemptionId ? tokenized.find((r) => r.receipt.id === selectedRedeemReceiptId) || null : null),
  [redeemablePledgesOfReceipt, tokenized, selectedRedeemReceiptId, resubmitRedemptionId]);

  /** 还款弹窗目标：审核通过的解押记录 */
  const repayTarget = useMemo(() => {
    if (!repayDialogReceiptId || !repayDialogRedemptionId) return null;
    const entry = tokenized.find((r) => r.receipt.id === repayDialogReceiptId);
    const redemption = entry?.state.redemptionHistory.find((r) => r.id === repayDialogRedemptionId);
    if (!entry || !redemption || redemption.approvalStatus !== 'approved') return null;
    return { receipt: entry.receipt, state: entry.state, redemption };
  }, [tokenized, repayDialogReceiptId, repayDialogRedemptionId]);
  const repayDue = repayTarget ? getRedemptionDueAmounts(repayTarget.redemption) : null;
  /**
   * V9.21：还款转账报价——付款钱包（商户 MPC 钱包）余额 / Gas / 目标链 / 合计扣减，
   * 余额不足（含 Gas）时弹窗置灰确认按钮并展示拦截文案；数据层 walletTransfer 同口径兜底。
   */
  const repayQuote = repayDue ? getWalletTransferQuote('merchant', { symbol: 'HKDAP', amount: repayDue.total }) : null;
  /** V9.39：商户钱包身份验证器锁定态——锁定期内禁用还款确认 */
  const repayTwoFaLockMessage = getTwoFaLockMessage('merchant');
  const repayTwoFaLocked = getTwoFaLockState('merchant').locked;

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
  /**
   * V9.125 B 类横幅展示窗口：流程终结的留痕横幅完成后展示 24 小时，之后从卡片消失（数据保留，历史记录可查）。
   * 锚点缺省视为已超窗隐藏（防御旧数据）；nowTs 取挂载快照，刷新页面时重算，不做定时器轮询。
   */
  const isWithinDisplayWindow = (anchorIso: string | undefined | null): boolean => {
    if (!anchorIso) return false;
    const anchorMs = new Date(anchorIso).getTime();
    if (Number.isNaN(anchorMs)) return false;
    return nowTs - anchorMs <= 86400000;
  };
  // 解押利息按金融机构审批录入的借款定价自动计算：年化利率 × 实际用款天数（放款日起算，封顶借款周期；未放款不计息）÷ 365
  const redeemLoanRate = pledgeForRedeem ? getPledgeAnnualRate(pledgeForRedeem) : 8.5;
  const redeemLoanDays = pledgeForRedeem ? getPledgeAccruedLoanDays(pledgeForRedeem, nowTs) : 0;
  const redeemLoanReleased = (pledgeForRedeem?.releasedHkdap ?? 0) > 0;
  const redeemInterest = Math.round(redeemPrincipal * (redeemLoanRate / 100) * (redeemLoanDays / 365) * 100) / 100;
  const redeemTotal = Math.round((redeemPrincipal + redeemInterest) * 100) / 100;

  /** 质押信息弹窗目标仓单（V8.3）：含借款本息数据的 state */
  const loanInfoTarget = useMemo(() => tokenized.find((r) => r.receipt.id === loanInfoReceiptId) || null, [tokenized, loanInfoReceiptId]);

  const initDrafts = (receipt: WarehouseReceipt) =>
    receipt.items.map((i) => ({ itemName: i.itemName, checked: true, quantity: String(i.quantity) }));

  /** V9.52：系统核定参考金额（质押率口径，与 submitPledge 内 referenceAmount 同公式）——用款计划金额需求预填值 */
  const referenceAmountOf = (state: { pledge?: PledgeRecord }, receipt: WarehouseReceipt) =>
    Math.round(receipt.totalValue * ((state.pledge?.valueShare ?? 100) / 100) * (state.pledge?.pledgeRate ?? getPledgePoolConfig().pledgeRate) / 100);

  /* ============ 质押流程 ============ */
  const openPledgeDialog = (preselectReceiptId?: string) => {
    // 拦截（V9.12 统一守卫）：企业信息 → 钱包激活 双前置
    const guard = checkIssuerActionGuard();
    if (!guard.ok) {
      if (guard.blocker === 'profile') {
        router.push('/issuer/warehouse/credit-application');
        toast.warning(guard.title, { description: `${guard.description}——方可发起质押` });
        return;
      }
      toast.warning(guard.title, { description: `${guard.description}（质押借款的放款将转入你的钱包地址）` });
      router.push('/issuer/warehouse/wallet');
      return;
    }
    // V9.68 授信分层门控②：新用户（无授信/审批中）或失效（过期/额度耗尽）均不能发起新的质押借款
    const creditGate = checkCreditGate('pledge');
    if (!creditGate.ok) {
      toast.warning(creditGate.title, { description: creditGate.description });
      router.push('/issuer/warehouse/credit-application');
      return;
    }
    setPledgeStep(1);
    setSelectedPledgeReceiptId(preselectReceiptId || null);
    setPledgeDrafts([]);
    setPledgeMaterials({});
    setPledgeExtraMaterials([]);
    setMaterialsLocked(false);
    setFundDate('');
    setFundAmount('');
    setSimulateLockFail(false);
    setIsResubmittingPledge(false);
    setPledgeDialogOpen(true);
  };

  const goPledgeStep2 = () => {
    const target = pledgeable.find((r) => r.receipt.id === selectedPledgeReceiptId);
    if (!target) {
      toast.error('请先选择要质押的仓单');
      return;
    }
    setPledgeDrafts(initDrafts(target.receipt));
    // 材料快照初值 = 铸币存档逐份浅拷贝（快照副本，不回写铸币存档）；补充材料置空
    // 锁定判定：仓单已铸造（复核通过派发铸造任务完成铸币）= 材料锁定只读；未铸币材料可改（铸币前唯一机会）
    const locked = isPledgeMaterialsLocked(target.state);
    setMaterialsLocked(locked);
    setPledgeMaterials(Object.fromEntries(
      Object.entries(target.state.mintMaterials ?? {}).map(([k, f]) => [k, { ...f }]),
    ) as MintMaterials);
    setPledgeExtraMaterials([]);
    // V9.52：用款计划初值——期望用款日默认 +7 天，金额需求预填系统核定参考（可修改）
    setFundDate(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
    setFundAmount(String(referenceAmountOf(target.state, target.receipt)));
    // V9.110 演示预填：五类材料未齐时填入演示材料全套 + 补充材料两份（仅表单态，不落存档）
    const snapMaterials = Object.fromEntries(
      Object.entries(target.state.mintMaterials ?? {}).map(([k, f]) => [k, { ...f }]),
    ) as MintMaterials;
    if (!isMintMaterialsComplete(snapMaterials)) {
      setPledgeMaterials({ ...snapMaterials, ...demoMintMaterials() });
      setPledgeExtraMaterials(demoPledgeExtraMaterials());
    }
    setPledgeStep(2);
  };

  /** V9.110 步骤②→③：品类数量确认后进入材料上传（材料上传移入质押步骤） */
  const goPledgeStep3 = () => {
    const selections = buildSelections(selectedPledge!.receipt, pledgeDrafts);
    if (selections.length === 0) {
      toast.error('请至少勾选一个货物品类并输入数量');
      return;
    }
    setPledgeStep(3);
  };

  /** V9.110 步骤③→④：材料齐全校验后进入借款信息（已铸币仓单沿用存档可跳过校验） */
  const goPledgeStep4 = () => {
    if (!materialsLocked && !isMintMaterialsComplete(pledgeMaterials)) {
      toast.error('请上传齐全五类质押申请材料');
      return;
    }
    setPledgeStep(4);
  };

  const handlePledge = async () => {
    if (!selectedPledgeReceiptId || !selectedPledge) return;
    const selections = buildSelections(selectedPledge.receipt, pledgeDrafts);
    if (selections.length === 0) {
      toast.error('请至少勾选一个货物品类并输入数量');
      return;
    }
    // V9.110：五类质押申请材料齐全校验——未铸币仓单必传；已铸币仓单沿用存档（step3 已拦截，此处兜底）
    if (!materialsLocked && !isMintMaterialsComplete(pledgeMaterials)) {
      toast.error('请上传齐全五类质押申请材料');
      return;
    }
    // V9.52：用款计划必填校验（期望用款日期 + 金额需求 > 0）
    const parsedFundAmount = Number(fundAmount);
    if (!fundDate || !Number.isFinite(parsedFundAmount) || parsedFundAmount <= 0) {
      toast.error('请填写用款计划（期望用款日期与金额需求）');
      return;
    }
    // 协议由金融机构业务专员初审核定时上传——商户发起质押无需签署
    // V9.67 修订四：提交时再校验授信有效期（弹窗打开后授信可能过期）
    const validity = getCreditValidity();
    if (!validity.hasCredit || !validity.withinTerm) {
      toast.warning('授信已过期或未生效', { description: '请重新完成授信申请后再发起质押借款' });
      setSubmitting(false);
      router.push('/issuer/warehouse/credit-application');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 700));
      submitPledge(selectedPledgeReceiptId, selections, {
        simulateLockFail,
        fundPlan: { requestedFundDate: fundDate, requestedFundAmount: parsedFundAmount },
        materials: materialsLocked ? undefined : { pledgeMaterials, extraMaterials: pledgeExtraMaterials },
      });
      const totalShare = selections.reduce((s, x) => s + x.valueShare, 0);
      if (simulateLockFail) {
        // 演示：保税仓锁仓异步回执失败（重试 3 次未成功）→ 货物回「可质押」，可修改后重新发起
        toast.error('保税仓锁仓失败，请修改品类/数量后重新发起', {
          description: `保税仓系统锁仓回执失败（重试 3 次未成功）· 货物已回「可质押」· 该次质押未进入金融机构审批（选定 ${selections.length} 个品类 · 价值占比 ${totalShare.toFixed(4)}%）`,
        });
      } else {
        toast.success('质押申请已提交，等待保税仓锁仓（仓库上传锁仓凭证后进入金融机构审批）', {
          description: `选定 ${selections.length} 个品类 · 对应 ${formatTokenAmount(totalShare / 100)} 个数字化凭证；金融机构审批链：业务专员初审 → 业务主管复核 → 合约技术铸造仓单凭证 → 你确认质押（数字化凭证入池）→ 财务双重审核放款`,
        });
      }
      setPledgeDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /** V9.114 确认质押：凭证已铸·待入池 → 用户确认 → 托管系统执行（仓库代币入质押池）→ 待放款 */
  const handlePoolInstruction = async () => {
    if (!poolInstructionTarget) return;
    setPoolInstructionSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      const result = recordTokenTransferred(
        poolInstructionTarget.receiptId,
        { signerWallet: getWalletMpcAddress('merchant') || CUSTODY_SYSTEM_OPERATOR, txHash: '' },
      );
      if (!result) {
        toast.error('入池指令执行失败', { description: '该质押单状态已变更，请刷新后重试' });
        return;
      }
      toast.success('确认质押成功 · 数字化凭证已入质押池', {
        description: `${poolInstructionTarget.tokenSymbol} ${formatTokenAmount(poolInstructionTarget.tokenAmount)} 个已转入质押池 · 进入金融机构财务双重审核放款环节`,
      });
      setPoolInstructionTarget(null);
    } finally {
      setPoolInstructionSubmitting(false);
    }
  };

  /* ============ 驳回重提 ============ */
  /** 被驳回后「修改并重新提交」：直接用驳回记录的锁仓明细预填，进第 2 步。
   *  V9.50：材料同步预填上一轮快照与补充材料（可修改/替换/补充后随重提提交） */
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
    // V9.50：材料预填——上一轮质押材料快照优先，缺省回落创建存档；补充材料浅拷贝
    // V9.70：首押审批通过后材料固化（isPledgeMaterialsLocked）——后续质押预填已固化快照且只读
    setMaterialsLocked(isPledgeMaterialsLocked(target.state));
    setPledgeMaterials((() => {
      const base = rec.pledgeMaterials ?? target.state.mintMaterials ?? {};
      return Object.fromEntries(Object.entries(base).map(([k, f]) => [k, { ...f }])) as MintMaterials;
    })());
    setPledgeExtraMaterials((rec.extraMaterials ?? []).map((f) => ({ ...f })));
    // V9.52：用款计划预填上一轮（驳回重提沿用可修改；缺省回落首次默认值）
    setFundDate(rec.requestedFundDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
    setFundAmount(String(rec.requestedFundAmount || referenceAmountOf(target.state, target.receipt)));
    // V9.78：驳回重提——仓库已锁仓，品类/数量只读（仅补充材料与用款计划可改）
    setIsResubmittingPledge(true);
    setPledgeStep(2);
    setPledgeDialogOpen(true);
  };

  /* ============ 解质押流程（申请 → 金融机构核算审核 → 确认还款 → 金融机构确认回款） ============ */
  const openRedeemDialog = (preselectReceiptId?: string) => {
    // 拦截（V9.12 统一守卫）：企业信息 → 钱包激活 双前置
    const guard = checkIssuerActionGuard();
    if (!guard.ok) {
      if (guard.blocker === 'profile') {
        router.push('/issuer/warehouse/credit-application');
        toast.warning(guard.title, { description: `${guard.description}——方可发起解质押` });
        return;
      }
      toast.warning(guard.title, { description: `${guard.description}（解押还款将由你的钱包自动转出本息）` });
      router.push('/issuer/warehouse/wallet');
      return;
    }
    // V9.68 授信分层门控③：新用户（无授信/审批中）解质押也需有效授信；失效商户放行（可解押已借部分）
    const creditGate = checkCreditGate('redeem');
    if (!creditGate.ok) {
      toast.warning(creditGate.title, { description: creditGate.description });
      router.push('/issuer/warehouse/credit-application');
      return;
    }
    setRedeemStep(1);
    setSelectedRedeemReceiptId(preselectReceiptId || null);
    setSelectedRedeemPledgeId(null);
    setRedeemDrafts([]);
    setResubmitRedemptionId(null);
    setRedeemDialogOpen(true);
  };

  /** 第 1 步 → 第 2 步：校验已选仓单（V8.2 三级选择：仓单 → 质押单 → 品类与还款日期） */
  const goRedeemStep2 = () => {
    if (!selectedRedeemReceiptId || !redeemablePledgesOfReceipt.length) {
      toast.error('请先选择要解质押的仓单');
      return;
    }
    // 默认选中该仓单下第一笔可解押质押单
    setSelectedRedeemPledgeId(redeemablePledgesOfReceipt[0].pledge.id);
    setRedeemStep(2);
  };

  /** 第 2 步 → 第 3 步：校验已选质押单，以该质押单锁仓明细预填品类/数量 */
  const goRedeemStep3 = () => {
    const target = redeemablePledgesOfReceipt.find((r) => r.pledge.id === selectedRedeemPledgeId);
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
    setRedeemStep(3);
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
    setResubmitRedemptionId(redemptionId);
    setRedeemStep(3);
    setRedeemDialogOpen(true);
  };

  /* ============ 深链落地（V9.13）：?receipt=<仓单ID>&filter=<状态筛选>&action=<repay|transfer|resubmit> ============
   * 发行方消息中心「仓单系统」消息跳转口径：自动应用状态筛选 + 定位高亮对应仓单卡片；需操作消息自动打开对应弹窗。
   * 复用 pledge-history 页 ?receipt= 深链先例；消息②文案已同步修正为真实待还款仓单 WHR109。 */
  const deepLinkSigRef = useRef<string | null>(null);
  const deepLinkSearchParams = useSearchParams();
  const deepLinkSig = deepLinkSearchParams?.toString() || '';
  useEffect(() => {
    if (!mounted || !deepLinkSig) return;
    const params = new URLSearchParams(deepLinkSig);
    const receiptId = params.get('receipt');
    if (!receiptId) return;
    // 按链接参数签名去重：同签名不重放；签名变化（含 nonce 递增）即重放——
    // 修复「已在质押池页面时点消息无效果，手动刷新才生效」（客户端路由复用组件不重挂载）
    if (deepLinkSigRef.current === deepLinkSig) return;
    deepLinkSigRef.current = deepLinkSig;
    const entry = tokenized.find((r) => r.receipt.id === receiptId);
    if (!entry) return;

    // ① 状态筛选：参数合法且目标仓单匹配该筛选时应用，否则保持「全部」（防御：不落到空列表）
    const filter = params.get('filter');
    if (filter && matchPledgeStatusFilter(entry.state, filter)) {
      setPledgeStatusFilter(filter);
    }

    // ② 定位：搜索收窄到目标仓单号 → 350ms 后滚动到卡片并高亮 2.5s
    setPledgeSearchQuery(entry.receipt.receiptNo);
    const cardId = `pledge-card-${receiptId}`;
    const scrollTimer = window.setTimeout(() => {
      document.getElementById(cardId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 350);
    setHighlightReceiptId(receiptId);
    const clearTimer = window.setTimeout(() => setHighlightReceiptId(null), 2500);
    timersRef.current.push(scrollTimer, clearTimer);

    // ③ 弹窗动作（先过统一双前置守卫，与页面内操作同等拦截口径）
    const action = params.get('action');
    if (action) {
      const guard = checkIssuerActionGuard();
      if (!guard.ok) {
        if (guard.blocker === 'profile') {
          router.push('/issuer/warehouse/credit-application');
          toast.warning(guard.title, { description: guard.description });
        } else {
          toast.warning(guard.title, { description: guard.description });
        }
        return;
      }
      if (action === 'repay') {
        const approvedRedemption = entry.state.redemptionHistory.find((r) => r.approvalStatus === 'approved');
        if (approvedRedemption) {
          // V9.60 钱包登录前置：深链直达同样过登录门槛
          if (!isWalletLoggedIn('merchant')) {
            setPendingRepayAfterLogin({ receiptId, redemptionId: approvedRedemption.id });
            setRepayLoginOpen(true);
            return;
          }
          openRepayDialogWith(receiptId, approvedRedemption.id);
        }
      } else if (action === 'transfer') {
        // V9.110 转币入池已改为放款时平台自动执行（无商户手动入口）——深链回落打开质押信息
        setLoanInfoReceiptId(receiptId);
      } else if (action === 'resubmit') {
        reopenRejectedPledge(receiptId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 按 URL 签名（deepLinkSig）变化重放，不依赖动态函数/数据
  }, [mounted, deepLinkSig]);

  /** 第 3 步：提交解质押申请（应还本息由金融机构业务管理员核算审核后确定，申请阶段展示自动计算参考本息） */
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
        resubmitRedemption(selectedRedeemReceiptId, resubmitRedemptionId, selections, payload, { requestedRepayDate: redeemRepayDate, pledgeId: selectedRedeemPledgeId ?? undefined });
        toast.success('解质押申请已重新提交，等待金融机构核算审核', {
          description: `修改后 ${selections.length} 个品类 · 期望还款日期 ${redeemRepayDate} · 还款将自商户钱包转出 · 应还本息以金融机构核算结果为准`,
        });
      } else {
        redeemPledge(selectedRedeemReceiptId, selections, payload, { requestedRepayDate: redeemRepayDate, pledgeId: selectedRedeemPledgeId ?? undefined });
        toast.success('解质押申请已提交，等待金融机构管理员核算审核', {
          description: `${selections.length} 个品类 · 期望还款日期 ${redeemRepayDate} · 还款将自商户钱包转出 · 应还本息以金融机构核算结果为准，审核通过后请按核定金额还款`,
        });
      }
      setRedeemDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /** 审核通过后（V9.0）：确认还款信息 + 商户钱包凭据（邮箱验证码 + 身份验证器验证码，V9.39）→ 自钱包转出本息 → 待金融机构人工确认回款 */
  const handleRepayTransfer = async () => {
    if (!repayTarget || !repayDue) return;
    // V9.21 前置拦截：付款钱包余额不足（含 Gas）时按钮已置灰，此处兜底防绕过
    if (repayQuote && !repayQuote.sufficient) {
      toast.error('无法发起还款', { description: repayQuote.blockMessage });
      return;
    }
    if (!repayEmailCode.trim()) {
      toast.error('请输入邮箱验证码');
      return;
    }
    // V9.39：身份验证器锁定期内直接拒绝（按钮已置灰，此处兜底）
    if (repayTwoFaLocked) {
      toast.error('身份验证器已锁定', { description: repayTwoFaLockMessage || undefined });
      return;
    }
    if (!repayTwoFaCode.trim()) {
      toast.error('请输入身份验证器验证码');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 900));
      const result = confirmRedemptionRepayment(repayTarget.receipt.id, repayTarget.redemption.id, { emailCode: repayEmailCode.trim(), twoFaCode: repayTwoFaCode.trim() });
      if (!result) {
        // V9.39：区分「刚触发锁定」与「普通校验失败（含剩余次数）」
        const lockMessage = getTwoFaLockMessage('merchant');
        toast.error(lockMessage ? '身份验证器已锁定' : '还款验证失败', {
          description: lockMessage || `邮箱验证码或身份验证器验证码不正确（剩余 ${getTwoFaLockState('merchant').remainingAttempts} 次尝试），或钱包 USDC 余额不足`,
        });
        return;
      }
      // V9.24：还款提交后进转账详情页看广播上链进度（转账非即时完成）
      window.location.href = transferDetailHref(result.transferId);
    } finally {
      setSubmitting(false);
    }
  };

  /* ============ 历史记录渲染 ============ */

  return (
    <div className="space-y-6">
      {/* 页头 + 总操作按钮 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Landmark className="h-6 w-6 text-emerald-600" />
            金融机构质押池
          </h1>
        </div>
      </div>

      {/* V9.69 企业预授信状态卡（从工作台迁入 · 五态）——借款/还款页是授信消费场景 */}
      {mounted && profileComplete && (() => {
        void creditSignal;
        const latest: WarehouseCreditApplication | null = getLatestCreditApplication();
        const active = getActiveCredit();
        const rem = getRemainingCredit();
        if (!latest) {
          return (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <div className="flex items-center gap-3 text-sm text-amber-800">
                <div className="h-8 w-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0"><CreditCardIcon className="h-4 w-4" /></div>
                <span>申请企业预授信——授信额度生效后作为质押借款核定上限</span>
              </div>
              <Button variant="outline" size="sm" className="shrink-0" onClick={() => router.push('/issuer/warehouse/credit-application')}>去申请</Button>
            </div>
          );
        }
        if (isCreditInReview(latest)) {
          return (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
              <div className="flex items-center gap-3 text-sm text-blue-800">
                <div className="h-8 w-8 rounded-lg bg-blue-500 text-white flex items-center justify-center shrink-0"><CreditCardIcon className="h-4 w-4" /></div>
                <span>{CREDIT_STATUS_LABELS[latest.status]} · 第 {latest.round} 轮申请审批中</span>
              </div>
              <Button variant="outline" size="sm" className="shrink-0" onClick={() => setCreditProgressDialogOpen(true)}>查看进度</Button>
            </div>
          );
        }
        if (latest.status === 'approved' && active) {
          const validity = getCreditValidity();
          const termText = validity.expiresAt
            ? ` · 有效期至 ${validity.expiresAt.toLocaleDateString('zh-CN')}（剩余 ${validity.remainingDays} 天）`
            : ' · 长期有效';
          const expired = validity.hasCredit && !validity.withinTerm;
          return (
            <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border px-4 py-3 ${expired ? 'border-red-300 bg-red-50' : 'border-emerald-200 bg-emerald-50/60'}`}>
              <div className={`flex items-center gap-3 text-sm ${expired ? 'text-red-800' : 'text-emerald-800'}`}>
                <div className={`h-8 w-8 rounded-lg text-white flex items-center justify-center shrink-0 ${expired ? 'bg-red-600' : 'bg-emerald-600'}`}><CreditCardIcon className="h-4 w-4" /></div>
                <span>{expired ? '授信已过期' : '已授信'} {formatUsdcAmount(rem.limit)} USDC · 在途占用 {formatUsdcAmount(rem.occupied)} · 剩余 <b>{formatUsdcAmount(rem.remaining)}</b>{termText}{latest.status === 'approved' && latest.round > 1 ? ' · 新一轮授信申请审批中' : ''}</span>
              </div>
              <Button variant="ghost" size="sm" className="shrink-0 text-gray-500" onClick={() => router.push('/issuer/warehouse/credit-application')}>调整授信</Button>
            </div>
          );
        }
        return (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
            <div className="flex items-center gap-3 text-sm text-red-700">
              <div className="h-8 w-8 rounded-lg bg-red-500 text-white flex items-center justify-center shrink-0"><CreditCardIcon className="h-4 w-4" /></div>
              <span>授信申请被驳回（第 {latest.round} 轮 · {latest.rejectedStage === 'second' ? '复核' : '初审'}阶段）：{latest.rejectReason}</span>
            </div>
            <Button variant="outline" size="sm" className="shrink-0" onClick={() => router.push('/issuer/warehouse/credit-application')}>修改并重新提交</Button>
          </div>
        );
      })()}

      {/* V9.75 修订二：未完善提示改授信导向（客户信息清单随授信申请提交，KYB 弹窗下线） */}
      {mounted && !profileComplete && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="font-semibold text-gray-900">请先完成授信申请</div>
          </div>
          <Button className="bg-amber-600 hover:bg-amber-700 shrink-0" onClick={() => router.push('/issuer/warehouse/credit-application')}>
            <Building2 className="h-4 w-4 mr-1" /> 去申请授信
          </Button>
        </div>
      )}

      {/* V9.75 修订二：KYB 弹窗下线——客户信息及资料清单并入授信申请弹窗 */}
      {/* V9.54 财务对账单在线预览（V9.65 仅已完结款项 · 数据与 Excel 导出同源） */}
      <PledgeStatementPreviewDialog
        open={statementDialogOpen}
        onOpenChange={setStatementDialogOpen}
        entries={filteredTokenized}
        operator={{ name: filteredTokenized[0]?.receipt.ownerCompany }}
        scopeLabel={`${pledgeSearchQuery.trim() || pledgeStatusFilter !== 'all' ? '筛选结果' : '全部'} · ${filteredTokenized.length} 张仓单`}
      />

      {/* V9.69：授信申请专用弹窗（授信门控拦截时打开） */}

      {/* V9.72：撤销被驳回解押申请确认弹窗（无需仓库配合——直接终态） */}
      <Dialog open={cancelRedemptionTarget !== null} onOpenChange={(open) => !open && setCancelRedemptionTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <XCircle className="h-5 w-5 text-red-500" />
              撤销解押申请
            </DialogTitle>
          </DialogHeader>
          {cancelRedemptionTarget && (
            <div className="space-y-3 text-sm">
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                <div className="font-medium">撤销后该笔解押申请将终止（不可恢复），可重新发起新的解押申请</div>
                {cancelRedemptionTarget.rejectReason && <div className="mt-1">驳回理由：{cancelRedemptionTarget.rejectReason}</div>}
              </div>
              <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-600">
                解押申请不涉及保税仓锁仓变动——撤销即时生效，无需保税仓后台配合。
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelRedemptionTarget(null)}>取消</Button>
            <Button
              className="bg-red-600 hover:bg-red-700"
              onClick={() => {
                if (!cancelRedemptionTarget) return;
                const next = cancelRedemption(cancelRedemptionTarget.receiptId, cancelRedemptionTarget.redemptionId);
                if (!next) {
                  toast.error('撤销失败', { description: '该解押申请状态已变更，请刷新后重试' });
                  return;
                }
                toast.success('解押申请已撤销', { description: '该笔申请已终止，可重新发起新的解押申请' });
                setCancelRedemptionTarget(null);
              }}
            >
              确认撤销
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* V9.71：撤销被驳回质押申请确认弹窗 */}
      <Dialog open={cancelTarget !== null} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <XCircle className="h-5 w-5 text-red-500" />
              撤销质押申请
            </DialogTitle>
          </DialogHeader>
          {cancelTarget && (
            <div className="space-y-3 text-sm">
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                <div className="font-medium">撤销后该笔质押申请将终止（不可恢复）</div>
                {cancelTarget.rejectReason && <div className="mt-1">驳回理由：{cancelTarget.rejectReason}</div>}
              </div>
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-700 space-y-1">
                <div>撤销后仓库将解除货品锁仓——请耐心等待仓库上传解锁仓凭证，货权释放后可重新发起新质押。</div>
                <div className="text-gray-500">撤销前可先「修改并重新提交」原申请（保留原质押单号）。</div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelTarget(null)}>取消</Button>
            <Button
              className="bg-red-600 hover:bg-red-700"
              onClick={() => {
                if (!cancelTarget) return;
                const next = cancelPledge(cancelTarget.receiptId, cancelTarget.pledgeId);
                if (!next) {
                  toast.error('撤销失败', { description: '该质押申请状态已变更，请刷新后重试' });
                  return;
                }
                toast.success('质押申请已撤销', { description: '仓库正在解除货品锁仓中，请耐心等待——仓库上传解锁仓凭证后货权释放，可重新发起新质押' });
                setCancelTarget(null);
              }}
            >
              确认撤销
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <CreditProgressDialog open={creditProgressDialogOpen} onOpenChange={setCreditProgressDialogOpen} />

      {/* V9.60 钱包登录弹窗：还款前置登录（登录成功接开原还款弹窗） */}
      <WalletLoginDialog
        open={repayLoginOpen}
        onOpenChange={setRepayLoginOpen}
        kind="merchant"
        onSuccess={() => {
          const t = pendingRepayAfterLogin;
          setPendingRepayAfterLogin(null);
          if (t) openRepayDialogWith(t.receiptId, t.redemptionId);
        }}
      />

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
            <div className="font-semibold text-gray-900">仓单质押借款</div>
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
            <div className="font-semibold text-gray-900">仓单解押赎回</div>
          </div>
          <Badge className="shrink-0 bg-blue-100 text-blue-800">可解押 {redeemable.length} 张</Badge>
          <ChevronRight className="h-5 w-5 text-gray-300 group-hover:text-blue-500 group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
        </button>
      </div>

      {/* 数字凭证列表（当前状态总览） */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">我的质押（{filteredTokenized.length}{(pledgeSearchQuery.trim() || pledgeStatusFilter !== 'all') ? ` / 共 ${tokenized.length}` : ''}）</CardTitle>
            {/* V9.56 对账单统一入口（V9.65 改名「财务对账单」，仅已完结款项）：在线查看（弹窗内可下载）——只读，跟随当前搜索与筛选范围 */}
            <Button
              variant="outline"
              size="sm"
              disabled={!mounted || filteredTokenized.length === 0}
              title={`在线查看并下载 ${filteredTokenized.length} 张仓单的财务对账单（仓单汇总/质押明细/解押明细三表 · 仅已完结款项 · 弹窗内可下载 Excel）`}
              className="shrink-0 h-8 text-xs gap-1.5"
              onClick={() => setStatementDialogOpen(true)}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              财务对账单
            </Button>
          </div>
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
                { key: 'pledge_ongoing', label: '质押进行中' },
                { key: 'redeem_ongoing', label: '解押进行中' },
                { key: 'available', label: '可质押' },
                { key: 'finished', label: '已完结' },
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
              <p className="text-sm text-gray-400">暂无已交付的仓单数字凭证</p>
              <Button variant="outline" size="sm" asChild>
                <Link href="/issuer/warehouse">前往仓单凭证数字化工作台发起创建</Link>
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
              const activePledge = ['pledged', 'approved', 'accruing', 're_pledged'].includes(state.pledgeStatus);
              const burnedOrHeld = state.pledgeStatus === 'burned' || state.ownership === 'held_by_huiyin';
              const pledgedAmount = activePledge
                ? (pledge?.tokenAmount ?? mintedAmount)
                : state.pledgeStatus === 'partially_redeemed'
                  ? Math.max(0, mintedAmount - redeemedTokens)
                  : 0;
              const mintableAmount = burnedOrHeld ? 0 : Math.max(0, mintedAmount - pledgedAmount);
              const loanTotalsForEntry = getReceiptLoanTotals(state);
              return (
                <div key={receipt.id} id={PLEDGE_CARD_ID_PREFIX + receipt.id} className={pledgeCardClassName(highlightReceiptId === receipt.id)}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-gray-900 font-mono">{receipt.receiptNo}</span>
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        仓单价值 {formatReceiptValue(receipt.totalValue)}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
                        <span className="text-gray-500">数字凭证符号 <b className="text-gray-800 font-mono">{state.mintDelivery?.tokenSymbol || '—'}</b></span>
                        <span className="text-gray-500">创建数量 <b className="text-gray-800">{formatTokenAmount(mintedAmount)} 个</b></span>
                        <span className="text-gray-500">已质押 <b className="text-gray-800">{formatTokenAmount(pledgedAmount)} 个</b></span>
                        <span className="text-gray-500">可质押 <b className="text-emerald-700">{formatTokenAmount(mintableAmount)} 个</b></span>
                      </div>
                    </div>
                    {/* 仓单质押信息入口（V8.3）：置于卡片右上角，仅存在已放款借款时显示 */}
                    {loanTotalsForEntry.loanCount > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setLoanInfoReceiptId(receipt.id)}
                        className="shrink-0 h-8 text-xs gap-1.5 border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                      >
                        <TableProperties className="h-3.5 w-3.5" />
                        仓单质押信息
                      </Button>
                    )}
                  </div>

                  {/* 质押详情（V8.3：有借款时三格扩为五格，补借款本金/借款利息汇总——明细见质押信息弹窗） */}
                  {pledge && (() => {
                    const loanTotals = getReceiptLoanTotals(state);
                    const hasLoan = loanTotals.loanCount > 0;
                    return (
                      <div className={`rounded-lg bg-gray-50 border border-gray-100 p-3 grid gap-2 text-sm ${hasLoan ? 'sm:grid-cols-5' : 'sm:grid-cols-3'}`}>
                        <div>
                          <div className="text-[11px] text-gray-400">质押数字凭证数量</div>
                          <div className="font-medium text-gray-800">{formatTokenAmount(pledge.tokenAmount)} 个</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-gray-400">价值占比</div>
                          <div className="font-medium text-gray-800">{pledge.valueShare.toFixed(4)}%</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-gray-400">质押单数</div>
                          <div className="font-medium text-gray-800">{state.pledgeHistory.length} 笔</div>
                        </div>
                        {hasLoan && (
                          <>
                            <div>
                              <div className="text-[11px] text-gray-400">借款本金（合计）</div>
                              <div className="font-medium text-blue-700">{formatReceiptValue(loanTotals.totalPrincipal)}</div>
                            </div>
                            <div>
                              <div className="text-[11px] text-gray-400">借款利息（合计）</div>
                              <div className="font-medium text-emerald-700">{formatReceiptValue(loanTotals.totalInterest)}</div>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })()}

                  {/* V9.29：质押申请已提交 · 等待保税仓锁仓（保税仓后台上传锁仓凭证后才进入金融机构审批） */}
                  {state.pledgeStatus === 'pledged' && pledge?.lockStatus === 'pending' && (
                    <div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-700">
                      <Loader2 className="h-4 w-4 shrink-0 mt-0.5" />
                      <span className="min-w-0">
                        质押申请已提交 · 等待金融机构南通仓锁仓并上传锁仓凭证（凭证上传后进入金融机构人工定价审批）
                        <span className="block text-xs text-amber-600/80 mt-0.5">质押单 <b className="font-mono">{pledge.id}</b>{pledge.lockedItems.length > 0 && <> · 申请锁定 {pledge.lockedItems.map((li) => `${li.itemName}×${li.quantity}${li.unit}`).join('、')}</>}</span>
                      </span>
                    </div>
                  )}

                  {/* 质押审批中（V9.29：保税仓锁仓凭证已上传，等待金融机构人工定价） */}
                  {state.pledgeStatus === 'pledged' && pledge?.approvalStatus === 'pending' && pledge.lockStatus !== 'pending' && (
                    <div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-700">
                      <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                      <span className="min-w-0">
                        质押申请审核中（人工定价）· 提交后仓库已锁仓对应品类，不可撤销
                        <span className="block text-xs text-amber-600/80 mt-0.5">质押单 <b className="font-mono">{pledge.id}</b>{pledge.lockedItems.length > 0 && <> · 质押商品 {pledge.lockedItems.map((li) => `${li.itemName}×${li.quantity}${li.unit}`).join('、')}</>}</span>
                      </span>
                    </div>
                  )}

                  {/* 保税仓锁仓失败（V7.5）· 货物已解锁回可质押 · 未进入金融机构审批 · 修改后重新发起 */}
                  {pledge?.lockStatus === 'failed' && (
                    <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm">
                      <div className="text-red-700 flex items-center gap-2">
                        <XCircle className="h-4 w-4 shrink-0" />
                        <b>保税仓锁仓失败</b>：{pledge.lockFailReason || '保税仓系统回执异常'}{pledge.lockFailedAt ? `（${new Date(pledge.lockFailedAt).toLocaleString('zh-CN')}）` : ''}
                      </div>
                      <div className="mt-1 text-xs text-gray-500">货物已回「可质押」，可修改后重新发起</div>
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
                                            <div className="mt-1 text-xs text-gray-500">仓库已锁仓——可补充材料、修改用款计划后重新提交（品类与数量不可改）</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={() => reopenRejectedPledge(receipt.id)}>
                          <Undo2 className="h-3.5 w-3.5 mr-1" /> 修改并重新提交
                        </Button>
                        <Button size="sm" variant="outline" className="border-gray-300 text-gray-600 hover:bg-gray-50" onClick={() => setCancelTarget({ receiptId: receipt.id, pledgeId: pledge.id, rejectReason: pledge.rejectReason })}>
                          撤销申请
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* V9.71 质押申请已撤销 · 仓库解除锁仓中（货品仍锁仓，等仓库上传解锁凭证） */}
                  {pledge?.approvalStatus === 'cancelled' && pledge.cancelUnlockPending && (
                    <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-sm">
                      <div className="text-blue-700 flex items-center gap-2">
                        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                        <b>质押申请已撤销</b>：仓库正在解除货品锁仓中，请耐心等待
                      </div>
                      <div className="mt-1 text-xs text-blue-600/80">撤销时间 {pledge.cancelledAt ? new Date(pledge.cancelledAt).toLocaleString('zh-CN') : '—'} · 仓库上传解锁仓凭证后货权释放，可重新发起新质押</div>
                    </div>
                  )}

                  {/* V9.71 质押申请已撤销 · 仓库已解锁货权（终态留痕）；V9.125 B 类 24h 展示窗口（锚点=仓库解锁完成时间） */}
                  {pledge?.approvalStatus === 'cancelled' && !pledge.cancelUnlockPending && isWithinDisplayWindow(pledge.cancelUnlockedAt ?? pledge.cancelledAt) && (
                    <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-sm">
                      <div className="text-gray-700 flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-gray-400" />
                        <b>质押申请已撤销</b>：仓库已解除货品锁仓{pledge.cancelUnlockVoucher ? `（解锁凭证：${pledge.cancelUnlockVoucher.name}）` : ''}，可重新发起新质押
                      </div>
                      <div className="mt-1 text-xs text-gray-500">撤销时间 {pledge.cancelledAt ? new Date(pledge.cancelledAt).toLocaleString('zh-CN') : '—'}{pledge.cancelUnlockedAt ? ` · 解锁完成 ${new Date(pledge.cancelUnlockedAt).toLocaleString('zh-CN')}` : ''}</div>
                    </div>
                  )}

                  {/* 复核通过 · 仓单凭证已铸 · 待商户确认质押（合约技术服务方铸造完成后，商户手动确认） */}
                  {state.pledgeStatus === 'approved' && pledge && (
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 rounded-lg bg-sky-50 border border-sky-200 p-3">
                      <div className="text-sm text-gray-600 w-full">
                        金融机构已审批通过，核定 <b className="text-sky-700">{formatReceiptValue(pledge.approvedAmount)}</b>
                        {pledge.annualRate !== undefined ? <> · 年化利率 <b>{pledge.annualRate}%</b> · 借款周期 <b>{pledge.loanTermDays ?? pledge.termDays} 天</b></> : null}
                        <span className="block text-xs text-sky-800/80 mt-0.5">质押单 <b className="font-mono">{pledge.id}</b>{pledge.lockedItems.length > 0 && <> · 质押商品 {pledge.lockedItems.map((li) => `${li.itemName}×${li.quantity}${li.unit}`).join('、')}</>}</span>
                        <span className="block text-xs text-sky-800/80 mt-0.5">仓单数字凭证已铸造并进入你的托管钱包（{state.mintDelivery?.tokenSymbol || '—'}）{state.mintDelivery?.mintTxHash ? <> · 铸造 TxHash <span className="font-mono">{state.mintDelivery.mintTxHash.slice(0, 14)}…</span></> : null}</span>
                        {pledge.rejectedToRole === 'biz_supervisor' && !pledge.tokenTransferredAt && (
                          <span className="block text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1 mt-1">入池数字化凭证已因放款驳回释放返还你的托管钱包（见钱包记录「驳回释放返还」入账）——请重新确认质押将凭证再次入池</span>
                        )}
                        <span className="flex flex-wrap items-center gap-x-3 mt-0.5 text-xs">
                          接收钱包（放款 USDC 接收）：<CopyableValue value={pledge.stablecoinWalletAddress || '' } label="接收钱包地址" className="text-[11px]" />
                          {/* V9.77 修订四：合同收起——行内「查看合同」链接，点击弹窗预览/下载 */}
                          {(pledge.contracts?.length ?? 0) > 0 && (
                            <button type="button" className="text-sky-600 hover:underline inline-flex items-center gap-0.5" onClick={() => setContractsDialog({ receiptId: receipt.id, pledgeId: pledge.id })}>
                              <FileText className="h-3 w-3" /> 查看合同（{pledge.contracts!.length}）
                            </button>
                          )}
                        </span>
                      </div>
                      <Button size="sm" className="bg-sky-600 hover:bg-sky-700 shrink-0" onClick={() => setPoolInstructionTarget({ receiptId: receipt.id, pledgeId: pledge.id, tokenSymbol: state.mintDelivery?.tokenSymbol || '—', tokenAmount: pledge.tokenAmount })}>
                        <ArrowDownToLine className="h-3.5 w-3.5 mr-1" /> 确认质押
                      </Button>
                    </div>
                  )}

                  {/* 数字化凭证已入池 · 待金融机构放款（风控岗核验入池凭证后由金融机构管理员钱包放款，联动记入商户钱包） */}
                  {state.pledgeStatus === 'transferred' && pledge && (
                    <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-3 text-sm text-indigo-700 flex items-center gap-2">
                      <Landmark className="h-4 w-4 shrink-0" />
                      <span>仓单数字化凭证已由托管系统转入金融机构质押池 · 等待金融机构质押池风控岗核验入池凭证，核验无误后经金融机构管理员钱包放款 USDC 至你的接收钱包（<CopyableValue value={pledge.stablecoinWalletAddress || ''} label="USDC接收钱包地址" className="text-xs" />），放款后计息开始</span>
                    </div>
                  )}

                  {/* 解押在途状态横幅：待审核 / 待还款（含确认还款入口）/ 待确认回款 / 待保税仓解锁凭证 / 驳回重提 / 逾期自动处置留痕 */}
                  {(() => {
                    const pendingReviews = state.redemptionHistory.filter((r) => r.approvalStatus === 'pending_review');
                    // V9.74 核算初审通过待业务主管复核（用户侧只读横幅，无操作）
                    const secondReviewPendings = state.redemptionHistory.filter((r) => r.approvalStatus === 'pending_second_review');
                    // V9.123 修订：approved 且未逾期的在途解押（已逾期自动处置的不在还款待办中——留痕在逾期历史里）
                    const approvedPendings = state.redemptionHistory.filter((r) => r.approvalStatus === 'approved' && !r.overdueDisposition);
                    const repaidPendings = state.redemptionHistory.filter((r) => r.approvalStatus === 'repaid');
                    const awaitingUnlocks = state.redemptionHistory.filter((r) => r.approvalStatus === 'awaiting_unlock');
                    const rejected = state.redemptionHistory.find((r) => r.approvalStatus === 'rejected') || null;
                    // V9.123 修订：逾期自动处置留痕（宽限归还=凭证已回补继续计息 / 按协议处置=货权归金融机构）；V9.125 B 类 24h 展示窗口
                    const overdueDispositions = state.redemptionHistory.filter((r) => r.overdueDisposition && isWithinDisplayWindow(r.overdueDispositionAt));
                    // V9.125 B5：解押完成横幅也在本区展示（24h 窗口内计入非空判断）
                    const settledRecent = state.redemptionHistory.filter((r) => r.approvalStatus === 'settled' && isWithinDisplayWindow(r.unlockedAt));
                    if (pendingReviews.length === 0 && secondReviewPendings.length === 0 && approvedPendings.length === 0 && repaidPendings.length === 0 && awaitingUnlocks.length === 0 && !rejected && overdueDispositions.length === 0 && settledRecent.length === 0) return null;
                    return (
                      <div className="space-y-2">
                        {overdueDispositions.map((r) => (
                          <div key={r.id} className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${r.overdueDisposition === 'grace_period' ? 'bg-sky-50 border-sky-200 text-sky-700' : 'bg-purple-50 border-purple-200 text-purple-700'}`}>
                            {r.overdueDisposition === 'grace_period' ? <Undo2 className="h-4 w-4 shrink-0 mt-0.5" /> : <Landmark className="h-4 w-4 shrink-0 mt-0.5" />}
                            <span className="min-w-0">
                              {r.overdueDisposition === 'grace_period'
                                ? <>解押逾期 · 已自动宽限归还：该解押部分货权回归主质押单正常计费（借款期限/利率不变，无需还款，无需处置）</>
                                : <>解押逾期 · 已按协议处置：该解押部分货权/数字凭证已归金融机构（转移至逾期接收地址）</>}
                              <span className="block text-xs opacity-80 mt-0.5">解押单 <b className="font-mono">{r.id}</b> · 还款日期 {r.latestRepayDate || '—'} · {r.overdueDispositionNote || ''}（系统自动执行 · 无需操作）</span>
                            </span>
                          </div>
                        ))}
                        {pendingReviews.map((pendingReview) => (
                          <div key={pendingReview.id} className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-700">
                            <Loader2 className="h-4 w-4 shrink-0 mt-0.5" />
                            <span className="min-w-0">
                              解押申请审核中：{formatTokenAmount(pendingReview.redeemedTokenAmount)} 个数字凭证 · 期望还款 {pendingReview.requestedRepayDate || '—'}
                              {pledge && <span className="block text-xs text-amber-600/80 mt-0.5">质押单 <b className="font-mono">{pledge.id}</b>{pledge.lockedItems.length > 0 && <> · 质押商品 {pledge.lockedItems.map((li) => `${li.itemName}×${li.quantity}${li.unit}`).join('、')}</>}</span>}
                            </span>
                          </div>
                        ))}
                        {secondReviewPendings.map((secondReviewPending) => (
                          <div key={secondReviewPending.id} className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-700">
                            <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                            <span className="min-w-0">
                              核算初审通过：核定本息 {formatReceiptValue(secondReviewPending.approvedTotalAmount || 0)} · 最晚还款 {secondReviewPending.latestRepayDate || '—'} · 待业务主管复核
                              <span className="block text-xs text-amber-600/80 mt-0.5">复核确认后请按核定金额还款（初审 {secondReviewPending.reviewedBy}）</span>
                            </span>
                          </div>
                        ))}
                        {approvedPendings.map((approvedPending) => {
                          const due = getRedemptionDueAmounts(approvedPending);
                          // V9.123 三规则对照提示：还款日期是否在质押单有效期内（决定解押逾期后的处置口径）
                          const rowMaturity = pledge ? getPledgeMaturityDate(pledge) : null;
                          const repayDate = approvedPending.latestRepayDate || null;
                          const withinMaturity = rowMaturity && repayDate ? repayDate <= rowMaturity : null;
                          return (
                            <div key={approvedPending.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 rounded-lg bg-blue-50 border border-blue-200 p-3 text-sm">
                              <div className="text-blue-800">
                                <b>金融机构核算审核通过</b>：应还本息 <b className="text-blue-700">{formatReceiptValue(due.total)}</b>（本金 {formatReceiptValue(due.principal)} + 利息 {formatReceiptValue(due.interest)}）· 最晚还款日期 <b>{approvedPending.latestRepayDate || '—'}</b>
                                {/* V9.123 三规则对照（还款日期 vs 质押单有效日期） */}
                                {rowMaturity && repayDate && (
                                  <span className={`block text-xs mt-0.5 ${withinMaturity ? 'text-sky-700' : 'text-amber-700'}`}>
                                    质押单有效日期 {rowMaturity}
                                    {withinMaturity
                                      ? '——还款日期在质押单有效期内：即使解押逾期未还，解押部分货权回归本质押单正常计费（宽限归还，不处置）'
                                      : repayDate === rowMaturity
                                        ? '——还款日期=质押单有效日期：正常还款即解质押，逾期未还按协议处置该解押部分货权'
                                        : '——还款日期在质押单有效期之外：请在限定时间内完成还款，逾期未还将按协议处置该解押部分货权'}
                                  </span>
                                )}
                                <span className="flex flex-wrap items-center gap-x-4 text-blue-800 mt-0.5 text-xs">
                                  <span className="inline-flex items-center gap-x-1">发送钱包（商户 MPC）：<CopyableValue value={approvedPending.repayWalletAddress || getWalletMpcAddress('merchant') || ''} label="发送钱包地址" className="text-[11px]" /></span>
                                  <span className="inline-flex items-center gap-x-1">接收钱包（质押池）：<CopyableValue value={getHkdapReceiveAddress() || ''} label="接收钱包地址" className="text-[11px]" /></span>
                                  {/* V9.77 修订四：还款前合同收起为行内链接 */}
                                  <button type="button" className="text-sky-600 hover:underline inline-flex items-center gap-0.5" onClick={() => setContractsDialog({ receiptId: receipt.id })}>
                                    <FileText className="h-3 w-3" /> 查看合同
                                  </button>
                                </span>
                              </div>
                              <Button size="sm" className="bg-blue-600 hover:bg-blue-700 shrink-0" onClick={() => {
                                const guardR = checkIssuerActionGuard();
                                if (!guardR.ok) {
                                  if (guardR.blocker === 'profile') { router.push('/issuer/warehouse/credit-application'); toast.warning(guardR.title, { description: '先完成授信申请（含客户信息及资料清单与两套申请材料）后，方可确认还款' }); }
                                  else { toast.warning(guardR.title, { description: guardR.description }); router.push('/issuer/warehouse/wallet'); }
                                  return;
                                }
                                // V9.60 钱包登录前置：merchant 钱包未登录先弹登录验证
                                if (!isWalletLoggedIn('merchant')) {
                                  setPendingRepayAfterLogin({ receiptId: receipt.id, redemptionId: approvedPending.id });
                                  setRepayLoginOpen(true);
                                  return;
                                }
                                openRepayDialogWith(receipt.id, approvedPending.id);
                              }}>
                                <Wallet className="h-3.5 w-3.5 mr-1" /> 查看审核结果 · 确认还款
                              </Button>
                            </div>
                          );
                        })}
                        {repaidPendings.map((repaidPending) => (
                          <div key={repaidPending.id} className="flex items-start gap-2 rounded-lg bg-indigo-50 border border-indigo-200 p-3 text-sm text-indigo-700">
                            <Landmark className="h-4 w-4 shrink-0 mt-0.5" />
                            <span className="min-w-0">
                              本息 {formatReceiptValue(repaidPending.repaidAmount)} 已转入质押池 · 等待金融机构人工确认回款
                              <span className="flex flex-wrap items-center gap-x-4 text-indigo-600/90 mt-0.5 text-xs">
                                <span className="inline-flex items-center gap-x-1">发送钱包（商户 MPC）：<CopyableValue value={repaidPending.repayFromWallet || repaidPending.repayWalletAddress || ''} label="发送钱包地址" className="text-[11px] break-all" /></span>
                                <span className="inline-flex items-center gap-x-1">接收钱包（质押池）：<CopyableValue value={getHkdapReceiveAddress() || ''} label="接收钱包地址" className="text-[11px]" /></span>
                              </span>
                              {pledge && <span className="block text-xs text-indigo-500/80 mt-0.5">质押单 <b className="font-mono">{pledge.id}</b>{pledge.lockedItems.length > 0 && <> · 质押商品 {pledge.lockedItems.map((li) => `${li.itemName}×${li.quantity}${li.unit}`).join('、')}</>}</span>}
                            </span>
                          </div>
                        ))}
                        {/* V9.29：金融机构已确认回款 · 数字凭证已返还，等待仓库上传解锁仓凭证后释放货权 */}
                        {awaitingUnlocks.map((awaitingUnlock) => (
                          <div key={awaitingUnlock.id} className="flex items-start gap-2 rounded-lg bg-violet-50 border border-violet-200 p-3 text-sm text-violet-700">
                            <Unlock className="h-4 w-4 shrink-0 mt-0.5" />
                            <span className="min-w-0">
                              金融机构已确认回款 · 仓单数字化凭证已返还你的钱包 · 等待金融机构南通仓上传解锁仓凭证释放货权
                              <span className="block text-xs text-violet-500/80 mt-0.5">解押单 <b className="font-mono">{awaitingUnlock.id}</b> · 解锁商品 {awaitingUnlock.unlockedItems.map((ui) => `${ui.itemName}×${ui.quantity}${ui.unit}`).join('、')}</span>
                            </span>
                          </div>
                        ))}
                        {rejected && (
                          <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm">
                            <div className="text-red-700 flex items-center gap-2">
                              <XCircle className="h-4 w-4 shrink-0" />
                              <b>解押申请被驳回</b>：{rejected.rejectReason || '未填写理由'}{rejected.rejectedAt ? `（${new Date(rejected.rejectedAt).toLocaleString('zh-CN')}）` : ''}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={() => reopenRejectedRedemption(receipt.id, rejected.id)}>
                                <Undo2 className="h-3.5 w-3.5 mr-1" /> 修改并重新提交
                              </Button>
                              <Button size="sm" variant="outline" className="border-gray-300 text-gray-600 hover:bg-gray-50" onClick={() => setCancelRedemptionTarget({ receiptId: receipt.id, redemptionId: rejected.id, rejectReason: rejected.rejectReason })}>
                                撤销申请
                              </Button>
                            </div>
                          </div>
                        )}
                        {/* V9.72 解押申请已撤销（用户撤销被驳回申请 · 终态留痕）；V9.125 B 类 24h 展示窗口 */}
                        {state.redemptionHistory.filter((r) => r.approvalStatus === 'cancelled' && r.cancelledBy === '南通仓商户' && isWithinDisplayWindow(r.cancelledAt)).map((r) => (
                          <div key={r.id} className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-sm">
                            <div className="text-gray-700 flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-gray-400" />
                              <b>解押申请已撤销</b>：该笔解押申请已由用户撤销终止
                            </div>
                            <div className="mt-1 text-xs text-gray-500">撤销时间 {r.cancelledAt ? new Date(r.cancelledAt).toLocaleString('zh-CN') : '—'}{r.rejectReason ? ` · 原驳回理由：${r.rejectReason}` : ''}</div>
                          </div>
                        ))}
                        {/* V9.125 B5 解押完成 · 货权已释放（新增正结果横幅 · 24h 展示窗口） */}
                        {state.redemptionHistory.filter((r) => r.approvalStatus === 'settled' && isWithinDisplayWindow(r.unlockedAt)).map((r) => (
                          <div key={r.id} className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm">
                            <div className="text-emerald-700 flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4 shrink-0" />
                              <b>解押完成 · 货权已释放</b>：该笔解押已全部完成，解押数字凭证已返还你的钱包、保税仓已解锁对应商品
                            </div>
                            <div className="mt-1 text-xs text-emerald-600/80">解押单 <b className="font-mono">{r.id}</b> · 解押 {r.redeemedTokenAmount} 个数字凭证 · 解锁完成 {r.unlockedAt ? new Date(r.unlockedAt).toLocaleString('zh-CN') : '—'}（本横幅展示 24 小时）</div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                  {/* 在押锁仓品类明细 */}
                  {pledge && pledge.lockedItems.length > 0 && (
                    <div className="rounded-lg border border-amber-100 bg-amber-50/50 p-3">
                      <div className="text-xs font-medium text-amber-700 mb-2">🔒 在押品类明细汇总</div>
                      <div className="flex flex-wrap gap-2">
                        {pledge.lockedItems.map((li) => (
                          <span key={li.itemName} className="text-xs bg-white border border-amber-200 rounded-full px-2.5 py-1 text-gray-700">
                            {li.itemName} × {li.quantity}{li.unit}（占比 {li.valueShare.toFixed(4)}%）
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 该仓单的质押/解押历史（V7.11 入口跳转 · 仅在有历史记录时显示） */}
                  {(() => {
                    const hasHistory = state.pledgeHistory.length > 0 || state.redemptionHistory.length > 0;
                    if (!hasHistory) return null;
                    return (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-gray-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors"
                          onClick={() => router.push(`/issuer/warehouse/pledge-history?receipt=${receipt.id}`)}
                        >
                          <History className="h-3.5 w-3.5" />
                          质押 / 解押历史
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })()}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 质押 Dialog（① 选择仓单 → ② 选择品类/数量 → ③ 材料上传 → ④ 借款信息；协议由金融机构业务专员初审时上传） */}
      <Dialog open={pledgeDialogOpen} onOpenChange={setPledgeDialogOpen}>
        <DialogContent className="sm:max-w-5xl max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-emerald-600" />
              仓单质押借款 · {pledgeStep === 1 ? '选择仓单' : pledgeStep === 2 ? '选择品类与数量' : pledgeStep === 3 ? '质押申请材料' : '借款信息'}
            </DialogTitle>
          </DialogHeader>

          {pledgeStep === 1 ? (
            <div className="space-y-3">
              <ReceiptPicker
                entries={pledgeable}
                selectedId={selectedPledgeReceiptId}
                onSelect={setSelectedPledgeReceiptId}
                emptyText="暂无可质押的仓单"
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

              {/* ── 步骤② 品类与数量 ── */}
              {pledgeStep === 2 && (
                <>
                  <ItemSelectionTable receipt={selectedPledge.receipt} drafts={pledgeDrafts} onChange={setPledgeDrafts}
                    lockedQuantities={computeLockedQuantities(selectedPledge.state)}
                    lockedLabel="在押"
                    lockedItemsMode={isResubmittingPledge} />
                  {/* V9.114 实时汇总卡（需求四：去掉质押价值占比栏）：质押货物价值 / 参考利率·期限 / 授信余量 */}
                  {(() => {
                    const sels = buildSelections(selectedPledge.receipt, pledgeDrafts);
                    const credit = getRemainingCredit();
                    const pledgeValue = sels.reduce((s, x) => s + (x.unitPrice * x.quantity), 0);
                    return (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 grid gap-x-4 gap-y-2 sm:grid-cols-2 text-sm">
                        <div className="flex justify-between"><span className="text-gray-500">质押货物价值</span><span className="font-medium">{formatReceiptValue(pledgeValue)}</span></div>
                        <div className="flex justify-between"><span className="text-gray-500">参考利率 / 期限</span><span className="font-medium">{getPledgePoolConfig().annualRate}% / {getPledgePoolConfig().termDays} 天</span></div>
                        <div className="sm:col-span-2 flex justify-between items-center rounded bg-white/70 border border-emerald-100 px-2 py-1.5">
                          <span className="text-gray-500 text-xs">授信剩余额度</span>
                          <span className={`text-xs font-medium ${credit.hasCredit && pledgeValue > credit.remaining ? 'text-red-600' : 'text-emerald-700'}`}>{credit.hasCredit ? formatReceiptValue(credit.remaining) : '无生效授信'}</span>
                        </div>
                      </div>
                    );
                  })()}
                  <div className="flex items-center justify-between gap-2">
                    <Button variant="ghost" onClick={() => setPledgeStep(1)} disabled={isResubmittingPledge}>← 重新选择质押单</Button>
                    <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={goPledgeStep3}>
                      下一步：上传质押申请材料 <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>

                  </div>
                </>
              )}

              {/* ── 步骤③ 质押申请材料（V9.110 材料上传移入质押步骤：未铸币可改，铸币后只读沿用存档） ── */}
              {pledgeStep === 3 && (
                <>
                  <MintMaterialsUploadList
                    materials={pledgeMaterials}
                    onChange={setPledgeMaterials}
                    title={materialsLocked ? '质押申请材料（铸币存档 · 已锁定）' : '质押申请材料（五类）'}
                    readOnly={materialsLocked}
                  />
                  {/* V9.111 材料追加规则：铸币后补充材料仅可追加（不可删/不可换）；未铸币（首押可改期）仍可增删 */}
                  <PledgeExtraMaterialsUploadList files={pledgeExtraMaterials} onChange={setPledgeExtraMaterials} appendOnly={materialsLocked} />
                  <div className="flex items-center justify-between gap-2">
                    <Button variant="ghost" onClick={() => setPledgeStep(2)}>← 返回品类数量</Button>
                    <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={goPledgeStep4}>
                      下一步：借款信息 <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                </>
              )}

              {/* ── 步骤④ 借款信息 ── */}
              {pledgeStep === 4 && (
                <>
                  {(() => {
                    const sels = buildSelections(selectedPledge.receipt, pledgeDrafts);
                    const share = sels.reduce((s, x) => s + x.valueShare, 0);
                    const cfg = getPledgePoolConfig();
                    const estLoan = Math.round(selectedPledge.receipt.totalValue * (share / 100) * (cfg.pledgeRate / 100));
                    return (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 grid gap-x-4 gap-y-2 sm:grid-cols-2 text-sm">
                        <div className="flex justify-between"><span className="text-gray-500">申请借款金额（测算）</span><span className="font-bold text-emerald-700">{formatReceiptValue(estLoan)}</span></div>
                        <div className="flex justify-between"><span className="text-gray-500">参考利率 / 期限</span><span className="font-medium">{cfg.annualRate}% / {cfg.termDays} 天</span></div>
                      </div>
                    );
                  })()}
                  {/* V9.52 用款计划（单笔 · 必填）：期望用款日期 + 金额需求——供金融机构业务管理员人工核定参考 */}
                  <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 space-y-2">
                    <div className="text-sm font-medium text-gray-800">
                      用款计划 <span className="text-red-500">*</span>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs text-gray-600">期望用款日期</Label>
                        <Input
                          type="date"
                          value={fundDate}
                          onChange={(e) => setFundDate(e.target.value)}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-gray-600">金额需求（USDC）</Label>
                        <Input
                          type="number"
                          value={fundAmount}
                          onChange={(e) => setFundAmount(e.target.value)}
                          placeholder="如 50000"
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>
                  {/* 稳定币接收钱包地址：金融机构放款时经金融机构管理员钱包转账至该地址 */}
                  {/* V9.0：稳定币接收钱包地址由商户钱包自动提供（只读展示） */}
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 space-y-1">
                    <div className="font-medium">接收钱包（商户 MPC · 自动，放款 USDC 接收）</div>
                    <CopyableValue value={getWalletMpcAddress('merchant') || '—（未激活）'} label="稳定币接收钱包地址" className="text-sm" />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 flex-wrap">
                      <Button variant="ghost" onClick={() => setPledgeStep(3)}>← 返回材料上传</Button>
                      {/* 演示开关（V7.5）：模拟仓库锁仓异步回执失败 */}
                      {!isResubmittingPledge && (
                        <label className="flex items-center gap-1.5 text-xs text-gray-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={simulateLockFail}
                            onChange={(e) => setSimulateLockFail(e.target.checked)}
                            className="accent-gray-400"
                          />
                          模拟仓库锁仓失败
                        </label>
                      )}
                    </div>
                    <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handlePledge} disabled={submitting}>
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Lock className="h-4 w-4 mr-1" />}
                      {isResubmittingPledge ? '确认重新提交质押审核' : '提交质押借款申请'}
                    </Button>
                  </div>
                </>
              )}

            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* V9.77 修订四：审批合同查看弹窗（横幅/还款横幅「查看合同」链接共用——归属质押单 + 预览/下载） */}
      {contractsDialog && (
        <Dialog open onOpenChange={(open) => { if (!open) setContractsDialog(null); }}>
          <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-violet-600" />
                审批合同
              </DialogTitle>
            </DialogHeader>
            <PledgeContractsPanel receiptId={contractsDialog.receiptId} pledgeId={contractsDialog.pledgeId} title={contractsDialog.pledgeId ? `审批合同（${contractsDialog.pledgeId}）` : '审批合同（金融机构审批上传）'} />
            <DialogFooter>
              <Button variant="outline" onClick={() => setContractsDialog(null)}>关闭</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* 质押信息弹窗（V8.3 快捷入口）：展示该仓单借款本息逐笔明细与合计 */}
      <Dialog open={loanInfoReceiptId !== null} onOpenChange={(open) => { if (!open) setLoanInfoReceiptId(null); }}>
        <DialogContent className="sm:max-w-5xl max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TableProperties className="h-5 w-5 text-emerald-600" />
              质押信息 · {loanInfoTarget?.receipt.receiptNo || '—'}
            </DialogTitle>
          </DialogHeader>
          {loanInfoTarget ? (
            <div className="space-y-3">
              <LoanInterestTable state={loanInfoTarget.state} receiptId={loanInfoTarget.receipt.id} />
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setLoanInfoReceiptId(null)}>关闭</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 解质押 Dialog（三步：① 选择在押仓单 → ② 选择该仓单下的质押单 → ③ 选择品类 + 期望还款日期 → 提交申请待金融机构核算审核） */}
      <Dialog open={redeemDialogOpen} onOpenChange={setRedeemDialogOpen}>
        <DialogContent className="sm:max-w-5xl max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Unlock className="h-4 w-4 text-blue-600" />
              仓单解押赎回{resubmitRedemptionId
                ? ' · 修改并重新提交申请'
                : redeemStep === 1 ? ' · 第 1 步 · 选择仓单' : redeemStep === 2 ? ' · 第 2 步 · 选择质押单' : ' · 第 3 步 · 品类与还款日期'}
            </DialogTitle>
          </DialogHeader>

          {redeemStep === 1 ? (
            <div className="space-y-3">
              <ReceiptPicker
                entries={redeemable}
                selectedId={selectedRedeemReceiptId}
                onSelect={setSelectedRedeemReceiptId}
                emptyText="暂无可解押的仓单"
              />
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-gray-400">共 {redeemable.length} 张可解押仓单</p>
                <Button className="bg-blue-600 hover:bg-blue-700" disabled={!selectedRedeemReceiptId} onClick={goRedeemStep2}>
                  下一步：选择质押单 <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          ) : redeemStep === 2 ? (
            <div className="space-y-3">
              <PledgeRecordPicker
                entries={redeemablePledgesOfReceipt}
                selectedId={selectedRedeemPledgeId}
                onSelect={setSelectedRedeemPledgeId}
                emptyText="该仓单下暂无可解押的质押单"
              />
              <div className="flex items-center justify-between pt-2">
                <Button variant="ghost" onClick={() => setRedeemStep(1)}>← 重新选择仓单</Button>
                <Button className="bg-blue-600 hover:bg-blue-700" disabled={!selectedRedeemPledgeId} onClick={goRedeemStep3}>
                  下一步：选择品类与还款日期 <ChevronRight className="h-4 w-4 ml-1" />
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
                  { label: '对应数字凭证数量', value: `${formatTokenAmount(selectedRedeemShare / 100)} 个（占比 ${selectedRedeemShare.toFixed(4)}%）`, accent: true },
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
                  <Label>应还本息（USDC · 自动计算）</Label>
                  {redeemLoanReleased ? (
                    <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 space-y-0.5">
                      <div className="text-base font-bold text-blue-700">{formatReceiptValue(redeemTotal)}</div>
                      <div className="text-xs text-blue-800">
                        用款本金 {formatReceiptValue(redeemPrincipal)} · 利息 {formatReceiptValue(redeemInterest)}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-2 space-y-0.5">
                      <div className="text-sm text-gray-500">该质押单尚未放款 · 未放款不计息</div>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                {/* V9.0：还款钱包地址由商户钱包自动提供（只读展示） */}
                <div className="space-y-1.5">
                  <Label>发送钱包（商户 MPC · 自动）</Label>
                  <CopyableValue value={getWalletMpcAddress('merchant') || '—（未激活）'} label="发送钱包地址" className="text-sm" />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <Button variant="ghost" onClick={() => setRedeemStep(2)}>← 重新选择质押单</Button>
                <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleRedeem} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ArrowRight className="h-4 w-4 mr-1" />}
                  {resubmitRedemptionId ? '重新提交解质押申请' : '提交解质押申请'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 审核结果 · 确认还款 Dialog（金融机构核定本息 + 最晚还款日期 → 钱包签名按核定金额转账至质押池） */}
      <Dialog open={repayTarget !== null} onOpenChange={(open) => { if (!open) { setRepayDialogReceiptId(null); setRepayDialogRedemptionId(null); } }}>
        <DialogContent className="sm:max-w-3xl max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-blue-600" />
              金融机构核算审核结果 · 确认还款
            </DialogTitle>
          </DialogHeader>
          {repayTarget && repayDue && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium">{repayTarget.receipt.receiptNo} · <span className="font-mono text-xs">{repayTarget.receipt.receiptNo}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">申请时间</span><span className="font-medium">{new Date(repayTarget.redemption.redeemedAt).toLocaleString('zh-CN')}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">解押数字凭证</span><span className="font-medium">{formatTokenAmount(repayTarget.redemption.redeemedTokenAmount)} 个（占比 {repayTarget.redemption.redeemedValueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">期望还款日期（申请）</span><span className="font-medium">{repayTarget.redemption.requestedRepayDate || '—'}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">核定本金</span><span className="font-medium">{formatReceiptValue(repayDue.principal)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">核定利息</span><span className="font-medium">{formatReceiptValue(repayDue.interest)}</span></div>
                <div className="flex justify-between border-t border-gray-100 pt-1"><span className="text-gray-500">核定应还本息合计</span><span className="font-bold text-blue-700 text-base">{formatReceiptValue(repayDue.total)} </span></div>
                <div className="flex justify-between"><span className="text-gray-500">最晚还款日期</span><span className="font-bold text-red-600">{repayTarget.redemption.latestRepayDate || '—'}</span></div>
                {repayTarget.redemption.reviewNote && <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">审核备注</span><span className="text-xs text-gray-600 text-right">{repayTarget.redemption.reviewNote}</span></div>}
              </div>
              <div className="rounded-lg border border-gray-200 overflow-hidden">
                <div className="px-3 py-2 bg-gray-50 text-xs font-medium text-gray-500">申请解押明细（金融机构审核通过与申请一致）</div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                      <th className="py-2 pr-3 font-medium">项目目录</th>
                      <th className="py-2 pr-3 font-medium">效期</th>
                      <th className="py-2 pr-3 font-medium">剩余效期</th>
                      <th className="py-2 pr-3 font-medium text-right">解锁数量</th>
                      <th className="py-2 font-medium text-right">报关价总估值</th>
                    </tr>
                  </thead>
                  <tbody>
                    {repayTarget.redemption.unlockedItems.map((item, i) => (
                      <tr key={i} className="border-b border-gray-50 last:border-0">
                        <td className="py-2 pr-3 text-gray-800">{item.itemName}</td>
                        <td className="py-2 pr-3 text-gray-500">{item.expiryDate}</td>
                        <td className="py-2 pr-3 text-xs">
                          <span className={(() => { const d = getItemRemainingShelfDays(item.expiryDate, nowTs); return d === null ? 'text-gray-400' : d === 0 ? 'text-red-600 font-medium' : d < 90 ? 'text-amber-600' : 'text-gray-600'; })()}>{formatRemainingShelfDays(item.expiryDate, nowTs)}</span>
                        </td>
                        <td className="py-2 pr-3 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                        <td className="py-2 text-right text-emerald-700 font-medium">{formatReceiptValue((item.unitPrice ?? 0) * item.quantity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* V9.21：转账信息——转账金额 / 付款钱包余额 / Gas 费 / 收款钱包 / 目标链（本期 EVM，预留多链·L2） */}
              <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-sm space-y-1.5">
                <div className="text-xs font-medium text-blue-900">转账信息</div>
                <div className="flex justify-between items-baseline">
                  <span className="text-gray-500">转账金额</span>
                  <span className="font-bold text-blue-700 text-base">{repayQuote ? `${repayQuote.symbol} ${formatWalletAmount(repayQuote.amount)}` : '—'}</span>
                </div>
                <div className="flex justify-between gap-3 items-center">
                  <span className="text-gray-500 shrink-0">付款钱包</span>
                  <CopyableValue
                    value={repayQuote?.walletAddress || repayTarget.redemption.repayWalletAddress || ''}
                    label="付款钱包地址（商户 MPC 钱包）"
                    className="justify-end text-right text-xs"
                    nowrap
                  />
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">账户余额</span>
                  <span className="font-medium">{repayQuote ? `${repayQuote.symbol} ${formatWalletAmount(repayQuote.balance)}` : '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">预估手续费（链上 gas 费）</span>
                  <span className="font-medium font-mono">
                    {repayQuote ? `${formatWalletAmount(repayQuote.gasFee)} ${repayQuote.symbol}` : '—'}
                    <span className="text-gray-400 font-normal font-sans ml-1">（商户钱包支付）</span>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">平台服务费（还款服务费 0.2% · 千二）</span>
                  <span className="font-medium font-mono">
                    {repayQuote ? `${formatWalletAmount(calcMerchantServiceFee(repayDue.total).fee)} ${repayQuote.symbol}` : '—'}
                    <span className="text-gray-400 font-normal font-sans ml-1">（商户支付 · 融资款优先 · 封顶内计收）</span>
                  </span>
                </div>
                <div className="flex justify-between border-t border-blue-100 pt-1.5">
                  <span className="text-gray-500">合计扣减（应还本息 + gas + 平台服务费）</span>
                  <span className="font-medium font-mono">{repayQuote ? `${repayQuote.symbol} ${formatWalletAmount(repayQuote.totalDebit + calcMerchantServiceFee(repayDue.total).fee)}` : '—'}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-gray-500 shrink-0">目标链</span>
                  <span className="text-right text-xs text-gray-700">
                    <span className="font-medium text-gray-900">{repayQuote?.chain.badge || '—'}</span>
                    {repayQuote ? ` · ${repayQuote.chain.name}` : ''}
                  </span>
                </div>
                <div className="flex justify-between gap-3 items-center">
                  <span className="text-gray-500 shrink-0">收款钱包</span>
                  <CopyableValue
                    value={getHkdapReceiveAddress() || '（金融机构钱包未激活）'}
                    label="金融机构质押池收款地址（USDC 接收）"
                    className="justify-end text-right text-xs"
                    nowrap
                  />
                </div>
                {repayQuote && !repayQuote.sufficient && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-2 py-1.5 text-xs text-red-700">
                    {repayQuote.blockMessage}
                  </div>
                )}
              </div>
              {/* V9.39：商户钱包凭据验证（邮箱验证码 + 身份验证器验证码）替代托管流水号录入 */}
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 space-y-2.5">
                <div className="text-xs font-medium text-emerald-800">商户钱包凭据验证</div>
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <span>绑定邮箱：</span>
                  <span className="font-mono">{getMpcWalletAccount('merchant')?.email || '—'}</span>
                </div>
                <div className="space-y-1">
                  <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
                    <Input value={repayEmailCode} onChange={(e) => setRepayEmailCode(e.target.value)} placeholder="输入6位验证码" className="h-9 font-mono" />
                    <Button variant="outline" className="h-9 text-xs" onClick={async () => {
                      const email = getMpcWalletAccount('merchant')?.email || '';
                      const r = requestWalletVerificationCode('merchant', email);
                      if (r.success) setRepayIssuedCode(r.code || '');
                    }}>
                      发送验证码
                    </Button>
                  </div>
                  {repayIssuedCode && (
                    <p className="text-xs text-emerald-700 bg-white border border-emerald-200 rounded px-2 py-1">验证码：<span className="font-mono font-semibold">{repayIssuedCode}</span></p>
                  )}
                </div>
                <div className="space-y-1">
                  <Input type="text" maxLength={6} inputMode="numeric" value={repayTwoFaCode} onChange={(e) => setRepayTwoFaCode(e.target.value.replace(/\D/g, ''))} placeholder="身份验证器验证码（6 位）" className="h-9 font-mono tracking-widest" />
                  <p className="text-[11px] text-gray-400">打开验证器 App 获取当前动态码</p>
                </div>
                {/* V9.39：身份验证器连续错误达上限后的锁定提示 */}
                <WalletTwoFaLockNotice message={repayTwoFaLockMessage} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRepayDialogReceiptId(null); setRepayDialogRedemptionId(null); }}>取消</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleRepayTransfer} disabled={submitting || repayTwoFaLocked || (repayQuote !== null && !repayQuote.sufficient)} title={repayTwoFaLocked ? repayTwoFaLockMessage || undefined : repayQuote && !repayQuote.sufficient ? repayQuote.blockMessage : undefined}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Wallet className="h-4 w-4 mr-1" />}
              核对无误 · 确认还款
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* V9.114 确认质押（托管系统统一确认弹窗）：凭证已铸·待入池 → 商户确认 → 代币入质押池 */}
      <CustodyConfirmDialog
        open={poolInstructionTarget !== null}
        onClose={() => setPoolInstructionTarget(null)}
        title="托管系统执行确认 · 确认质押（数字凭证入池）"
        confirmLabel="确认指令 · 确认质押"
        executing={poolInstructionSubmitting}
        onConfirm={handlePoolInstruction}
        summary={poolInstructionTarget ? (
          <div className="space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">指令方向</span><span className="font-medium">仓单数字化凭证转入质押池（商户 → 数字化凭证托管钱包系统）</span></div>
            <div className="flex justify-between"><span className="text-gray-500">数字化凭证</span><span className="font-medium font-mono">{poolInstructionTarget.tokenSymbol}</span></div>
            <div className="flex justify-between"><span className="text-gray-500">数量</span><span className="font-bold text-emerald-700">{formatTokenAmount(poolInstructionTarget.tokenAmount)} 个</span></div>
            <div className="flex justify-between gap-3 items-center"><span className="text-gray-500 shrink-0">质押单</span><span className="font-medium font-mono text-xs">{poolInstructionTarget.pledgeId}</span></div>
            <div className="flex justify-between gap-3 items-center">
              <span className="text-gray-500 shrink-0">签发钱包</span>
              <CopyableValue value={getWalletMpcAddress('merchant') || '—（未激活）'} label="商户 MPC 钱包地址" className="justify-end text-right text-xs" nowrap />
            </div>
          </div>
        ) : null}
      />
    </div>
  );
}
