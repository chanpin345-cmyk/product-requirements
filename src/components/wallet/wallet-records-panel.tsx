'use client';

import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, History } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getMpcWalletAccount, useMpcWalletSignal, type WalletAccountKind, type WalletTransferRecord } from '@/lib/mpc-wallet';
import { getAllReceiptsWithState, type ItemSelection } from '@/lib/warehouse-tokenization';
import { ExplorerLink } from '@/components/warehouse/explorer-link';

/**
 * 转账/收款记录面板（共享组件）：双 Tab 列表 + 行点击详情弹窗。
 */
export function WalletRecordsPanel({ account }: { account: WalletAccountKind }) {
  useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const acct = mounted ? getMpcWalletAccount(account) : null;
  const [direction, setDirection] = useState<'all' | 'in' | 'out'>('all');
  const [detail, setDetail] = useState<WalletTransferRecord | null>(null);

  if (!acct) return <p className="text-center text-sm text-gray-400 py-10">钱包未激活</p>;

  const records = acct.transfers.filter((r) => direction === 'all' || r.direction === direction);
  const inCount = acct.transfers.filter((r) => r.direction === 'in').length;
  const outCount = acct.transfers.filter((r) => r.direction === 'out').length;

  const chips: Array<{ key: 'all' | 'in' | 'out'; label: string }> = [
    { key: 'all', label: `全部 ${acct.transfers.length}` },
    { key: 'in', label: `收款 ${inCount}` },
    { key: 'out', label: `转账 ${outCount}` },
  ];

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-1.5"><History className="h-4 w-4" /> 转账/收款记录</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <button
                key={c.key}
                type="button"
                className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${direction === c.key ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white border-gray-200 text-gray-600 hover:border-emerald-300'}`}
                onClick={() => setDirection(c.key)}
              >
                {c.label}
              </button>
            ))}
          </div>
          {records.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-8">暂无记录</p>
          ) : (
            <div className="space-y-2">
              {records.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="w-full text-left border border-gray-200 rounded-lg p-3 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors"
                  onClick={() => setDetail(r)}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={r.direction === 'in' ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100' : 'bg-blue-100 text-blue-800 hover:bg-blue-100'}>
                      {r.direction === 'in' ? <><ArrowDownLeft className="h-3 w-3" /> 收款</> : <><ArrowUpRight className="h-3 w-3" /> 转账</>}
                    </Badge>
                    <span className="text-sm font-medium text-gray-800">{r.symbol} {r.amount.toLocaleString()}</span>
                    <span className="text-xs text-gray-500 truncate max-w-[40%] font-mono">{r.counterpartyLabel || r.counterpartyAddress}</span>
                    <span className="text-xs text-gray-400 ml-auto">{new Date(r.at).toLocaleString('zh-CN')}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 记录详情弹窗 */}
      <Dialog open={detail !== null} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">记录详情</DialogTitle>
          </DialogHeader>
          {detail && <WalletTransferDetailBody record={detail} />}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetail(null)}>关闭</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * V9.8：交易详情弹窗内容（「记录」Tab 与资产详情共用同一字段口径）——
 * 方向/金额/对方地址/对方名称/时间/备注/gas + 业务关联（质押/解质押仓单关系）+ TxHash 区块浏览器跳转。
 */
export function WalletTransferDetailBody({ record: detail }: { record: WalletTransferRecord }) {
  const isIn = detail.direction === 'in';
  // 业务关联：note 形如「质押放款 · WHX-WHR-2026-001」
  let bizLabel: string | null = null;
  let bizReceiptNo: string | null = null;
  const sepIdx = (detail.note || '').indexOf(' · ');
  if (sepIdx > 0) {
    bizLabel = (detail.note || '').slice(0, sepIdx);
    bizReceiptNo = (detail.note || '').slice(sepIdx + 3).trim();
  }
  let bizRelation: string | null = null;
  /** V9.9：该笔交易对应的商品明细（质押单锁仓明细 / 解押申请解锁明细） */
  let bizItems: ItemSelection[] | null = null;
  if (bizReceiptNo) {
    const entry = getAllReceiptsWithState().find((e) => e.receipt.receiptNo === bizReceiptNo);
    const state = entry?.state;
    if (state) {
      const bizType = bizLabel || '';
      const pledgeHit = state.pledgeHistory.find((p) => p.receiptNo === bizReceiptNo && Math.abs((p.releasedHkdap || 0) - detail.amount) < 0.01 && detail.symbol === 'HKDAP' && isIn);
      const redemptionHit = state.redemptionHistory.find((r) => r.receiptNo === bizReceiptNo && Math.abs(r.repaidAmount - detail.amount) < 0.01 && detail.symbol === 'HKDAP' && !isIn);
      const returnHit = state.redemptionHistory.find((r) => r.receiptNo === bizReceiptNo && Math.abs(r.redeemedTokenAmount - detail.amount) < 0.0001 && detail.symbol !== 'HKDAP' && isIn);
      if (bizType.includes('放款') && pledgeHit) {
        bizRelation = `该笔放款对应质押单 ${pledgeHit.id}（核定 ${pledgeHit.approvedAmount.toLocaleString()} HKDAP · 年化 ${pledgeHit.annualRate ?? '—'}% · 借款周期 ${pledgeHit.loanTermDays ?? pledgeHit.termDays} 天）——对应仓单当前状态「${state.pledgeStatus === 'accruing' ? '已放款（计息中）' : state.pledgeStatus}」`;
        bizItems = pledgeHit.lockedItems;
      } else if (bizType.includes('还款') && redemptionHit) {
        bizRelation = `该笔还款对应解押申请 ${redemptionHit.id}（解押 ${redemptionHit.redeemedTokenAmount} 个代币 · 核定本息 ${redemptionHit.approvedTotalAmount?.toLocaleString() ?? '—'} HKDAP · 最晚还款日期 ${redemptionHit.latestRepayDate || '—'}）——对应仓单当前状态「${state.pledgeStatus}」`;
        bizItems = redemptionHit.unlockedItems;
      } else if (bizType.includes('返还') && returnHit) {
        bizRelation = `该笔返还对应解押申请 ${returnHit.id}（解押 ${returnHit.redeemedTokenAmount} 个代币 · 仓库解锁 ${returnHit.instructionWarehouse === 'done' ? '✓' : '…'} / 代币返还 ${returnHit.instructionPlatform === 'done' ? '✓' : '…'}）——对应仓单当前状态「${state.pledgeStatus === 'partially_redeemed' ? '部分解押' : state.pledgeStatus === 'redeemed' ? '已解押（赎回）' : state.pledgeStatus}」`;
        bizItems = returnHit.unlockedItems;
      } else {
        bizRelation = `关联仓单 ${bizReceiptNo}（当前状态「${state.pledgeStatus}」）`;
      }
    } else {
      bizRelation = `关联仓单 ${bizReceiptNo}`;
    }
  }
  return (
    <div className="space-y-3 text-sm">
      <div className="flex justify-between"><span className="text-gray-500">方向</span><span className="font-medium">{isIn ? '收款（转入）' : '转账（转出）'}</span></div>
      <div className="flex justify-between"><span className="text-gray-500">金额</span><span className="font-medium">{detail.symbol} {detail.amount.toLocaleString()}</span></div>
      <div className="flex justify-between gap-3 items-center"><span className="text-gray-500 shrink-0">对方地址</span><CopyableValue value={detail.counterpartyAddress} label="对方地址" className="justify-end text-right text-xs" nowrap /></div>
      {detail.counterpartyLabel && <div className="flex justify-between"><span className="text-gray-500">对方名称</span><span className="font-medium text-xs">{detail.counterpartyLabel}</span></div>}
      <div className="flex justify-between"><span className="text-gray-500">时间</span><span className="text-xs">{new Date(detail.at).toLocaleString('zh-CN')}</span></div>
      {detail.gasFee !== undefined && (
        <div className="flex justify-between"><span className="text-gray-500">Gas 费</span><span className="text-xs font-mono">{detail.gasFee} {detail.symbol}</span></div>
      )}
      {detail.note && <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">备注</span><span className="text-xs text-right">{detail.note}</span></div>}
      {bizRelation && (
        <div className="rounded-lg bg-emerald-50/70 border border-emerald-100 p-2.5 space-y-1.5">
          <div className="text-[11px] font-medium text-emerald-700">业务关联</div>
          <div className="text-[11px] text-gray-600 leading-relaxed">{bizRelation}</div>
          {bizReceiptNo && <div className="text-[11px] text-gray-500">仓单号：<span className="font-mono">{bizReceiptNo}</span></div>}
          {bizItems && bizItems.length > 0 && (
            <div className="pt-0.5">
              <div className="text-[11px] text-emerald-700 font-medium mb-1">{bizLabel?.includes('放款') ? '质押商品（锁仓明细）' : '解押商品（解锁明细）'}</div>
              <div className="flex flex-wrap gap-1">
                {bizItems.map((item, i) => (
                  <span key={`${item.itemName}-${i}`} className="text-[10px] bg-white border border-emerald-200 rounded-full px-1.5 py-0.5 text-gray-700">
                    {item.itemName}（{item.batchNo || '无批次'}） × {item.quantity}{item.unit}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      <div className="flex justify-between gap-3 items-center">
        <span className="text-gray-500 shrink-0">TxHash</span>
        <ExplorerLink chain="starrysea" kind="tx" value={detail.txHash} label="TxHash" className="justify-end text-right" />
      </div>
    </div>
  );
}
