'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, Building2, AlertTriangle, CheckCircle2, ShieldCheck, Loader2, ArrowRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ExplorerLink } from '@/components/warehouse/explorer-link';
import { DataPagination } from '@/components/common/data-pagination';
import { useWarehouseTokenizationSignal, getAllReceiptsWithState } from '@/lib/warehouse-tokenization';
import { usePledgePoolConfigSignal } from '@/lib/pledge-pool-config';
import {
  loadCustodyEvents, getCustodyAddressStats, CUSTODY_EVENT_LABELS, CUSTODY_EVENT_BADGES, setEventChainStatus,
  type CustodyEventType, type CustodyEvent,
} from '@/lib/custody-ledger';

/**
 * 数字化凭证托管钱包系统 · 数字凭证总览（V8.1）：
 * 三地址卡（含余额勾稽）+ 近 30 天数字凭证流动柱状图（表格视图 + 悬浮读数）+ 异常提示 + 全量事件流水。
 */

/** 链上执行状态徽章（V8.1：done=已上链 / executing=执行中 / failed=失败可重试；undefined 视为已上链） */
function ChainStatusBadge({ event, onRetry }: { event: CustodyEvent; onRetry: (id: string) => void }) {
  const status = event.chainStatus || 'done';
  if (status === 'done') {
    return <Badge className="bg-gray-100 text-gray-600 hover:bg-gray-100 text-[10px]"><CheckCircle2 className="h-3 w-3 mr-0.5" /> 已上链</Badge>;
  }
  if (status === 'executing') {
    return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 text-[10px]"><Loader2 className="h-3 w-3 mr-0.5 animate-spin" /> 执行中</Badge>;
  }
  return (
    <Badge className="bg-red-100 text-red-700 hover:bg-red-100 text-[10px] cursor-pointer" onClick={() => onRetry(event.id)}>
      <AlertTriangle className="h-3 w-3 mr-0.5" /> 失败 · 点击重试
    </Badge>
  );
}

export default function CustodyOverviewPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  const [mounted, setMounted] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CustodyEventType>('all');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;

  useEffect(() => setMounted(true), []);

  const stats = useMemo(() => { void warehouseSignal; return mounted ? getCustodyAddressStats() : []; }, [mounted, warehouseSignal]);
  const events = useMemo(() => { void warehouseSignal; void retryTick; return mounted ? loadCustodyEvents() : []; }, [mounted, warehouseSignal, retryTick]);

  /** 失败指令重试（演示）：failed → executing（1.2s）→ done */
  const handleRetry = (id: string) => {
    setEventChainStatus(id, 'executing');
    setRetryTick((t) => t + 1);
    setTimeout(() => {
      setEventChainStatus(id, 'done');
      setRetryTick((t) => t + 1);
    }, 1200);
  };

  /** 异常提示：超 60 天未赎回的在押质押（计息中且放款超 60 天） */
  // eslint-disable-next-line react-hooks/exhaustive-deps -- warehouseSignal/events 变化时重算（ getAllReceiptsWithState 为非响应式读取）
  const alerts = useMemo(() => (mounted ? getAllReceiptsForAlerts() : []), [mounted, warehouseSignal, events]);

  const addressRoleLabel = (addr: string) => {
    if (addr === stats[0]?.address) return '商家共用地址（A）';
    if (addr === stats[1]?.address) return '质押池接收（B）';
    if (addr === stats[2]?.address) return '逾期接收（C）';
    return '外部地址';
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events
      .filter((e) => !q || e.receiptNo.toLowerCase().includes(q) || e.tokenSymbol.toLowerCase().includes(q))
      .filter((e) => typeFilter === 'all' || e.type === typeFilter);
  }, [events, search, typeFilter]);

  /** 分页（每页 50 条，筛选变化时回到第一页） */
  const pageRows = filtered.slice((Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))) - 1) * PAGE_SIZE, Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))) * PAGE_SIZE);
  const handlePageChange = (p: number) => setPage(p);

  const typeChips: Array<{ key: 'all' | CustodyEventType; label: string; count: number }> = [
    { key: 'all', label: '全部', count: events.length },
    ...(Object.keys(CUSTODY_EVENT_LABELS) as CustodyEventType[]).map((k) => ({
      key: k,
      label: CUSTODY_EVENT_LABELS[k],
      count: events.filter((e) => e.type === k).length,
    })),
  ];

  return (
    <div className="space-y-4">
      {/* 异常提示条 */}
      {alerts.length > 0 && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800 space-y-1.5">
          <div className="flex items-center gap-1.5 font-medium"><AlertTriangle className="h-4 w-4" /> 托管异常提示</div>
          {alerts.map((a) => (
            <p key={a.receiptNo} className="text-xs">
              {a.receiptNo}（{a.symbol}）：{a.days} 天未赎回——放款 {new Date(a.releasedAt).toLocaleDateString('zh-CN')}，在押 {a.amount} 个数字凭证，建议关注处置或提醒赎回。
            </p>
          ))}
        </div>
      )}

      {/* 三地址卡 */}
      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map((s) => {
          return (
            <Card key={s.role}>
              <CardContent className="pt-4 space-y-1.5">
                <span className="text-xs font-medium text-gray-600 flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5 text-indigo-500" />{s.role}</span>
                <ExplorerLink chain="starrysea" kind="address" value={s.address} label="托管地址" display={s.address} className="text-xs" />
                <div className="text-[11px] text-gray-400 flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3 text-emerald-600" />
                  合约白名单：已绑定 · 允许转入/转出
                </div>
                {/* V8.5：跳转地址持仓页查看该地址分仓单持仓明细 */}
                <Link href="/custody/holdings" className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 hover:underline underline-offset-2 inline-flex items-center gap-0.5 w-fit">
                  查看持仓明细 <ArrowRight className="h-3 w-3" />
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* 全量事件流水 + 指令审计（V8.6：地址流水/操作日志两页并入总览 Tab） */}
      <Card>
        <CardContent className="pt-4 space-y-3">

          {/* 搜索 */}
          <div className="relative max-w-md">
            <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索：仓单号 / 数字凭证符号" className="h-9 pl-8 text-sm" />
          </div>

              <div className="flex flex-wrap gap-1.5">
                {typeChips.map((c) => (
                  <Button
                    key={c.key}
                    size="sm"
                    variant={typeFilter === c.key ? 'default' : 'outline'}
                    className={typeFilter === c.key ? 'h-7 text-xs bg-indigo-600 hover:bg-indigo-700' : 'h-7 text-xs'}
                    onClick={() => setTypeFilter(c.key)}
                  >
                    {c.label} {c.count}
                  </Button>
                ))}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-left text-[11px] text-gray-400">
                      <th className="px-3 py-2 font-medium">时间</th>
                      <th className="px-3 py-2 font-medium">事件</th>
                      <th className="px-3 py-2 font-medium">仓单 / 数字凭证</th>
                      <th className="px-3 py-2 font-medium">数字凭证合约</th>
                      <th className="px-3 py-2 font-medium">链</th>
                      <th className="px-3 py-2 font-medium text-right">数量</th>
                      <th className="px-3 py-2 font-medium">方向</th>
                      <th className="px-3 py-2 font-medium">执行状态</th>
                      <th className="px-3 py-2 font-medium">TxHash / 执行方</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 ? (
                      <tr><td colSpan={9} className="px-3 py-10 text-center text-sm text-gray-400">暂无数字凭证事件流水</td></tr>
                    ) : pageRows.map((e) => (
                      <tr key={e.id} className="border-b border-gray-50 last:border-0">
                        <td className="px-3 py-2 text-xs text-gray-500 whitespace-nowrap">{new Date(e.at).toLocaleString('zh-CN')}</td>
                        <td className="px-3 py-2"><Badge className={`${CUSTODY_EVENT_BADGES[e.type]} text-[10px]`}>{CUSTODY_EVENT_LABELS[e.type]}</Badge></td>
                        <td className="px-3 py-2">
                          <div className="font-mono text-xs text-gray-800">{e.receiptNo}</div>
                          <div className="text-[11px] text-gray-400">{e.tokenSymbol} · {e.ownerCompany}</div>
                        </td>
                        <td className="px-3 py-2">{e.tokenContract ? <ExplorerLink chain={e.chain} kind="token" value={e.tokenContract} label="数字凭证合约" /> : <span className="text-xs text-gray-300">—</span>}</td>
                        <td className="px-3 py-2 text-xs text-gray-600">{e.chain || '—'}</td>
                        <td className="px-3 py-2 text-right font-medium text-gray-800">{e.amount} 个</td>
                        <td className="px-3 py-2 text-xs text-gray-600">
                          {e.fromAddress && e.toAddress && <div>from {addressRoleLabel(e.fromAddress)} to {addressRoleLabel(e.toAddress || "")}</div>}
                          {(e.fromAddress || e.toAddress) && !(e.fromAddress && e.toAddress) && (e.fromAddress ? `from ${addressRoleLabel(e.fromAddress)}` : `to ${addressRoleLabel(e.toAddress || "")}`)}
                          {!e.fromAddress && !e.toAddress && '—'}
                        </td>
                        <td className="px-3 py-2">
                          <ChainStatusBadge event={e} onRetry={handleRetry} />
                          {e.chainStatus === 'failed' && e.failReason && <div className="text-[10px] text-red-500 mt-0.5 max-w-40">{e.failReason}</div>}
                        </td>
                        <td className="px-3 py-2 text-xs">
                          {e.txHash && <ExplorerLink chain={e.chain} kind="tx" value={e.txHash} label="TxHash" />}
                          {/* V8.7 修订十：执行方固定为 RWA 托管系统 */}
                          <div className="text-[11px] text-gray-400">RWA 托管系统</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <DataPagination
                currentPage={Math.min(page, Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)))}
                pageSize={PAGE_SIZE}
                totalItems={filtered.length}
                onPageChange={handlePageChange}
              />
        </CardContent>
      </Card>
    </div>
  );
}

/** 异常提示数据：超 60 天未赎回的在押质押 */
function getAllReceiptsForAlerts(): Array<{ receiptNo: string; symbol: string; days: number; releasedAt: string; amount: number }> {
  if (typeof window === 'undefined') return [];
  const now = Date.now();
  const result: Array<{ receiptNo: string; symbol: string; days: number; releasedAt: string; amount: number }> = [];
  for (const { receipt, state } of getAllReceiptsWithState()) {
    if (state.pledgeStatus !== 'accruing' || !state.pledge?.releasedAt) continue;
    const days = Math.floor((now - new Date(state.pledge.releasedAt).getTime()) / 86400000);
    if (days > 60) {
      result.push({ receiptNo: receipt.receiptNo, symbol: state.mintDelivery?.tokenSymbol || '—', days, releasedAt: state.pledge.releasedAt, amount: state.pledge.tokenAmount });
    }
  }
  return result;
}
