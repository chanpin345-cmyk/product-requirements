'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, FilterX, Download, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import {
  getReconciliationEntries, getReconciliationSummary, buildReconciliationCsv,
  RECONCILIATION_CATEGORY_LABELS, RECONCILIATION_CATEGORY_COLORS,
  type ReconciliationCategory, type ReconciliationEntry,
} from '@/lib/wallet-reconciliation';
import { useMpcWalletSignal, getMpcWalletAccount, type WalletAccountKind } from '@/lib/mpc-wallet';

/**
 * 钱包财务对账面板（V9.135，WalletDashboard 第六 Tab「对账」）
 * 资金进出可见：收支汇总（总流入/总流出/净额 + 科目分列小计）+ 逐笔明细（时间/方向/科目/金额/对手方/TxHash）
 * + 筛选（时间范围 + 科目 chips + 方向 + 币种）+ CSV 导出。商户/金融机构/Starrysea 三钱包通用。
 */
export function WalletReconciliationPanel({ account }: { account: WalletAccountKind }) {
  const signal = useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [range, setRange] = useState<'all' | 'today' | 'week' | 'month' | 'custom'>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [category, setCategory] = useState<ReconciliationCategory | 'all'>('all');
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
      categories: category !== 'all' ? [category] : undefined,
    });
  }, [mounted, account, range, customFrom, customTo, direction, symbol, category, signal]);

  const summary = useMemo(() => getReconciliationSummary(entries), [entries]);

  const availableSymbols = useMemo(() => {
    if (!mounted) return [];
    const acct = getMpcWalletAccount(account);
    return acct ? Array.from(new Set(acct.transfers.map((t) => t.symbol))) : [];
  }, [mounted, account, signal]);

  const totalPages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageEntries = entries.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const selectCategory = (cat: ReconciliationCategory | 'all') => {
    setCategory(cat);
    setPage(1);
  };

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
      {/* 收支汇总卡 */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs font-medium text-gray-500">总流入</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className="text-xl font-bold text-emerald-700">{summary.totalIn.toLocaleString('zh-CN')} <span className="text-xs font-medium text-gray-400">USDC</span></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs font-medium text-gray-500">总流出</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className="text-xl font-bold text-red-700">{summary.totalOut.toLocaleString('zh-CN')} <span className="text-xs font-medium text-gray-400">USDC</span></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs font-medium text-gray-500">净额（流入 − 流出）</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className={`text-xl font-bold ${summary.net >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>{summary.net.toLocaleString('zh-CN')} <span className="text-xs font-medium text-gray-400">USDC</span></div>
          </CardContent>
        </Card>
      </div>

      {/* 科目小计（点击=仅看该科目，再点同卡或「全部科目」恢复） */}
      <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <button
          onClick={() => selectCategory('all')}
          className={`relative rounded-lg border-2 px-3 py-2 text-left transition-colors ${
            category === 'all' ? 'border-sky-600 bg-sky-50' : 'border-gray-200 bg-white hover:border-gray-300'
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-gray-600">
            全部科目 · {entries.length} 笔
          </div>
          <div className="mt-1 text-sm font-semibold text-gray-800">
            <span className="text-emerald-700">+{summary.totalIn.toLocaleString('zh-CN')}</span>
            <span className="text-gray-400"> / </span>
            <span className="text-red-700">−{summary.totalOut.toLocaleString('zh-CN')}</span>
            <span className="text-[10px] text-gray-400 ml-1">USDC</span>
          </div>
          {category === 'all' && (
            <span className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-sky-600 flex items-center justify-center">
              <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />
            </span>
          )}
        </button>
        {summary.byCategory.map((cat) => {
          const selected = category === cat.category;
          return (
            <button
              key={cat.category}
              onClick={() => selectCategory(selected ? 'all' : cat.category)}
              title={selected ? '再次点击恢复全部科目' : `仅看「${cat.label}」`}
              className={`relative rounded-lg border-2 px-3 py-2 text-left transition-colors ${
                selected ? 'border-sky-600 bg-sky-50' : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50/60'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                <span className={`h-2 w-2 rounded-full ${cat.color}`} />
                {cat.label} · {cat.count} 笔
              </div>
              <div className="mt-1 text-sm font-semibold text-gray-800">
                {cat.in > 0 && <span className="text-emerald-700">+{cat.in.toLocaleString('zh-CN')}</span>}
                {cat.in > 0 && cat.out > 0 && <span className="text-gray-400"> / </span>}
                {cat.out > 0 && <span className="text-red-700">−{cat.out.toLocaleString('zh-CN')}</span>}
                <span className="text-[10px] text-gray-400 ml-1">USDC</span>
              </div>
              {selected && (
                <span className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-sky-600 flex items-center justify-center">
                  <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>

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

      {/* 筛选状态条（有非默认筛选时展示 + 一键清除） */}
      {(category !== 'all' || direction !== 'all' || symbol !== 'all' || range !== 'all') && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-sky-50 border border-sky-200 px-3 py-2 text-xs">
          <span className="inline-flex items-center gap-1 font-medium text-sky-800">
            <FilterX className="h-3.5 w-3.5" /> 当前筛选：
          </span>
          {range !== 'all' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white border border-sky-200 px-2 py-0.5 text-sky-800">
              {range === 'today' ? '今日' : range === 'week' ? '近 7 天' : range === 'month' ? '近 30 天' : `自定义${customFrom ? ` ${customFrom} 起` : ''}${customTo ? ` ${customTo} 止` : ''}`}
            </span>
          )}
          {direction !== 'all' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white border border-sky-200 px-2 py-0.5 text-sky-800">
              仅{direction === 'in' ? '流入' : '流出'}
            </span>
          )}
          {symbol !== 'all' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white border border-sky-200 px-2 py-0.5 text-sky-800">
              币种 {symbol}
            </span>
          )}
          {category !== 'all' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white border border-sky-200 px-2 py-0.5 text-sky-800">
              科目 {RECONCILIATION_CATEGORY_LABELS[category]}
            </span>
          )}
          <button
            onClick={() => { setRange('all'); setDirection('all'); setSymbol('all'); setCategory('all'); setCustomFrom(''); setCustomTo(''); setPage(1); }}
            className="ml-auto inline-flex items-center gap-1 text-sky-700 hover:text-sky-900 underline-offset-2 hover:underline font-medium"
          >
            <FilterX className="h-3.5 w-3.5" /> 清除全部筛选
          </button>
        </div>
      )}

      {/* 明细表 */}
      {/* 明细表 */}
      <div className="rounded-lg border overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-gray-500 border-b">
              <th className="px-3 py-2 font-medium">时间</th>
              <th className="px-3 py-2 font-medium">方向</th>
              <th className="px-3 py-2 font-medium">业务科目</th>
              <th className="px-3 py-2 font-medium text-right">金额（USDC 计价）</th>
              <th className="px-3 py-2 font-medium">对手方</th>
              <th className="px-3 py-2 font-medium">备注</th>
              <th className="px-3 py-2 font-medium">服务费</th>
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
                <td className="px-3 py-2 text-xs whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${RECONCILIATION_CATEGORY_COLORS[e.category]}`} />
                    {e.categoryLabel}
                  </span>
                </td>
                <td className={`px-3 py-2 text-right text-xs font-semibold whitespace-nowrap ${e.direction === 'in' ? 'text-emerald-700' : 'text-red-700'}`}>
                  {e.direction === 'in' ? '+' : '−'}{e.usdcValue.toLocaleString('zh-CN')}
                  {e.symbol !== 'USDC' && <span className="text-[10px] text-gray-400 ml-0.5">({e.symbol} {e.amount})</span>}
                </td>
                <td className="px-3 py-2 text-xs text-gray-600 max-w-[180px] truncate" title={e.counterpartyAddress}>{e.counterpartyLabel || e.counterpartyAddress}</td>
                <td className="px-3 py-2 text-xs text-gray-500 max-w-[180px] truncate" title={e.note}>{e.note || '—'}</td>
                <td className="px-3 py-2 text-xs text-gray-600 whitespace-nowrap" title={e.serviceFeeNote}>{e.serviceFee > 0 ? e.serviceFee.toLocaleString('zh-CN') : '—'}</td>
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
