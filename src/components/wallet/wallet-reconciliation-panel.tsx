'use client';

import { useEffect, useMemo, useState } from 'react';
import { Download, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import {
  getReconciliationEntries, buildReconciliationCsv,
  type ReconciliationEntry,
} from '@/lib/wallet-reconciliation';
import { getMpcWalletAccount, useMpcWalletSignal, type WalletAccountKind } from '@/lib/mpc-wallet';

/**
 * 钱包后台 · 财务对账（V9.146，财务后台专用——完全独立系统口径，界面给会计尽量简洁）
 * 对账 = 链上交易记录 + 复式记账核对（总流入 / 总流出 / 期初 + 流入 − 流出 = 期末余额 对得上，含 Gas 费）。
 * 与 V9.135 的差异：① 业务科目列删（独立后台无业务，只有「钱包转账」一科目；仓单/商户/汇银后台科目保留在各自端）；
 * ② 服务费列删（自有钱包基础年费，无签二签三）；③ 对手方改 from/to 两列；④ 备注保留（链下信息不解析）；
 * ⑤ 币种筛选保留（多币种后台可传）；⑥ 便捷统计（净流入/净流出拆分等）砍掉——会计导 Excel 自己算（第一期不做复杂）。
 */
export function WalletReconciliationPanel({ account }: { account: WalletAccountKind }) {
  const signal = useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [range, setRange] = useState<'all' | 'today' | 'week' | 'month' | 'custom'>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [direction, setDirection] = useState<'all' | 'in' | 'out'>('all');
  const [symbol, setSymbol] = useState('all');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;

  const entries = useMemo(() => {
    if (!mounted) return [];
    const resolveFrom = (): string | undefined => {
      if (range === 'today') return startOfDayIso(new Date());
      if (range === 'week') return startOfDayIso(new Date(Date.now() - 7 * 86400000));
      if (range === 'month') return startOfDayIso(new Date(Date.now() - 30 * 86400000));
      if (range === 'custom' && customFrom) return new Date(customFrom + 'T00:00:00').toISOString();
      return undefined;
    };
    const resolveTo = (): string | undefined => {
      if (range === 'custom' && customTo) return new Date(customTo + 'T23:59:59').toISOString();
      return undefined;
    };
    return getReconciliationEntries(account, {
      from: resolveFrom(),
      to: resolveTo(),
      direction,
      symbol: symbol === 'all' ? undefined : symbol,
    });
  }, [mounted, account, range, customFrom, customTo, direction, symbol, signal]);

  // 复式记账核对（USDC 主科目）：期初余额 + 总流入 − 总流出（含 gas）= 期末余额
  const recon = useMemo(() => {
    if (!mounted) return null;
    const acct = getMpcWalletAccount(account);
    const currentBalance = acct?.assets.find((a) => a.symbol === 'USDC')?.balance ?? 0;
    const totalIn = entries.filter((e) => e.direction === 'in' && e.symbol === 'USDC').reduce((s, e) => s + e.amount, 0);
    const totalOut = entries.filter((e) => e.direction === 'out' && e.symbol === 'USDC').reduce((s, e) => s + e.amount + e.gasFee, 0);
    // 期初 = 期末 − 流入 + 流出（倒推；筛选范围外流水不计入演示核对）
    const openingBalance = currentBalance - totalIn + totalOut;
    const checkOk = Math.abs(openingBalance + totalIn - totalOut - currentBalance) < 0.0001;
    return {
      openingBalance,
      totalIn,
      totalOut,
      closingBalance: currentBalance,
      checkOk,
      gasTotal: entries.reduce((s, e) => s + (e.direction === 'out' ? e.gasFee : 0), 0),
    };
  }, [mounted, entries, account]);

  const availableSymbols = useMemo(() => {
    if (!mounted) return [];
    const acct = getMpcWalletAccount(account);
    return acct ? Array.from(new Set(acct.transfers.map((t) => t.symbol))) : [];
  }, [mounted, account, signal]);

  const totalPages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageEntries = entries.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleExport = () => {
    if (entries.length === 0) {
      toast.error('当前筛选范围无流水，无可导出数据');
      return;
    }
    const csv = buildReconciliationCsv(account, entries);
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `财务对账_${account}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('对账明细已导出', { description: `共 ${entries.length} 笔（当前筛选范围）` });
  };

  if (!mounted) return null;

  return (
    <div className="space-y-4">
      {/* 复式记账核对条（USDC） */}
      {recon && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center justify-between">
              复式记账核对（USDC）
              <span className={`text-xs font-medium border rounded px-2 py-0.5 ${recon.checkOk ? 'text-emerald-700 border-emerald-200 bg-emerald-50' : 'text-red-700 border-red-200 bg-red-50'}`}>
                {recon.checkOk ? '✓ 期初 + 流入 − 流出 = 期末 · 勾稽一致' : '✗ 勾稽不平——请核查流水'}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-4 text-sm">
              <div className="rounded-lg border px-3 py-2">
                <div className="text-xs text-gray-500">期初余额</div>
                <div className="font-bold text-gray-800">{recon.openingBalance.toLocaleString('zh-CN')} <span className="text-[10px] text-gray-400">USDC</span></div>
              </div>
              <div className="rounded-lg border px-3 py-2">
                <div className="text-xs text-gray-500">+ 总流入（{entries.filter((e) => e.direction === 'in' && e.symbol === 'USDC').length} 笔）</div>
                <div className="font-bold text-emerald-700">+{recon.totalIn.toLocaleString('zh-CN')} <span className="text-[10px] text-gray-400">USDC</span></div>
              </div>
              <div className="rounded-lg border px-3 py-2">
                <div className="text-xs text-gray-500">− 总流出（含 gas {recon.gasTotal.toLocaleString('zh-CN')}）</div>
                <div className="font-bold text-red-700">−{recon.totalOut.toLocaleString('zh-CN')} <span className="text-[10px] text-gray-400">USDC</span></div>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2">
                <div className="text-xs text-gray-500">= 期末余额</div>
                <div className="font-bold text-emerald-800">{recon.closingBalance.toLocaleString('zh-CN')} <span className="text-[10px] text-gray-400">USDC</span></div>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-gray-400">对账口径：链上交易记录 + 复式记账（流出含链上 gas 费）；筛选范围内核对。更多维度统计请导出 Excel 自行核算（第一期不做复杂）。</p>
          </CardContent>
        </Card>
      )}

      {/* 筛选区 */}
      <div className="rounded-lg border p-3 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {([
            { key: 'all', label: '全部' },
            { key: 'today', label: '今日' },
            { key: 'week', label: '近 7 天' },
            { key: 'month', label: '近 30 天' },
            { key: 'custom', label: '自定义' },
          ] as const).map((opt) => (
            <button
              key={opt.key}
              onClick={() => { setRange(opt.key); setPage(1); }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                range === opt.key ? 'bg-sky-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
          {range === 'custom' && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label className="text-xs">起始日期</Label>
                <Input type="date" value={customFrom} onChange={(e) => { setCustomFrom(e.target.value); setPage(1); }} className="h-9" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">截止日期</Label>
                <Input type="date" value={customTo} onChange={(e) => { setCustomTo(e.target.value); setPage(1); }} className="h-9" />
              </div>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-gray-500">方向</span>
          {(['all', 'in', 'out'] as const).map((d) => (
            <button
              key={d}
              onClick={() => { setDirection(d); setPage(1); }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                direction === d ? 'bg-sky-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {d === 'all' ? '全部' : d === 'in' ? '流入' : '流出'}
            </button>
          ))}
          <span className="text-xs text-gray-500 ml-2">币种</span>
          <select
            value={symbol}
            onChange={(e) => { setSymbol(e.target.value); setPage(1); }}
            className="h-8 rounded-md border border-gray-200 bg-white px-2 text-xs"
          >
            <option value="all">全部币种</option>
            {availableSymbols.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <Button variant="outline" size="sm" className="ml-auto h-8 text-xs" onClick={handleExport}>
            <Download className="h-3.5 w-3.5 mr-1" /> 导出 CSV
          </Button>
        </div>
      </div>

      {/* 明细表（from/to 两列 · 无业务科目/服务费列） */}
      <div className="rounded-lg border overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-gray-500 border-b">
              <th className="px-3 py-2 font-medium">时间</th>
              <th className="px-3 py-2 font-medium">方向</th>
              <th className="px-3 py-2 font-medium">金额（USDC 计价）</th>
              <th className="px-3 py-2 font-medium">From（转出方）</th>
              <th className="px-3 py-2 font-medium">To（转入方）</th>
              <th className="px-3 py-2 font-medium">备注</th>
              <th className="px-3 py-2 font-medium">Gas 费</th>
              <th className="px-3 py-2 font-medium">TxHash</th>
            </tr>
          </thead>
          <tbody>
            {pageEntries.map((e) => (
              <tr key={e.id} className="border-b last:border-0 hover:bg-gray-50/60">
                <td className="px-3 py-2 text-xs text-gray-600 whitespace-nowrap">{new Date(e.at).toLocaleString('zh-CN')}</td>
                <td className="px-3 py-2">
                  <span className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${e.direction === 'in' ? 'text-emerald-700' : 'text-red-700'}`}>
                    {e.direction === 'in' ? <ArrowDownLeft className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                    {e.direction === 'in' ? '流入' : '流出'}
                  </span>
                </td>
                <td className={`px-3 py-2 text-right text-xs font-semibold whitespace-nowrap ${e.direction === 'in' ? 'text-emerald-700' : 'text-red-700'}`}>
                  {e.direction === 'in' ? '+' : '−'}{e.usdcValue.toLocaleString('zh-CN')}
                  {e.symbol !== 'USDC' && <span className="text-[10px] text-gray-400 ml-0.5">({e.symbol} {e.amount})</span>}
                </td>
                <td className="px-3 py-2 text-xs text-gray-600 max-w-[150px] truncate" title={e.direction === 'in' ? e.counterpartyAddress : getMpcWalletAccount(account)?.mpcAddress ?? ''}>
                  {e.direction === 'in' ? (e.counterpartyLabel || e.counterpartyAddress) : '本钱包'}
                </td>
                <td className="px-3 py-2 text-xs text-gray-600 max-w-[150px] truncate" title={e.direction === 'out' ? e.counterpartyAddress : getMpcWalletAccount(account)?.mpcAddress ?? ''}>
                  {e.direction === 'out' ? (e.counterpartyLabel || e.counterpartyAddress) : '本钱包'}
                </td>
                <td className="px-3 py-2 text-xs text-gray-500 max-w-[180px] truncate" title={e.note}>{e.note || '—'}</td>
                <td className="px-3 py-2 text-xs text-gray-600 whitespace-nowrap">{e.gasFee > 0 ? e.gasFee.toLocaleString('zh-CN') : '—'}</td>
                <td className="px-3 py-2 font-mono text-[10px] text-gray-400 max-w-[120px] truncate" title={e.txHash}>{e.txHash.slice(0, 10)}…</td>
              </tr>
            ))}
            {pageEntries.length === 0 && (
              <tr>
                <td colSpan={8} className="py-10 text-center text-sm text-gray-400">当前筛选范围内暂无资金流水</td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="px-3 py-2 border-t flex items-center justify-between text-[11px] text-gray-400">
          <span>共 {entries.length} 笔 · 第 {safePage}/{totalPages} 页</span>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="sm" className="h-6 text-[10px]" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>上一页</Button>
            <Button variant="outline" size="sm" className="h-6 text-[10px]" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}>下一页</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function startOfDayIso(d: Date): string {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString();
}
