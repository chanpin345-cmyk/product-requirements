'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, Building2, AlertTriangle, CheckCircle2, ShieldCheck, Loader2, ArrowRight, Download } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { useWarehouseTokenizationSignal, getAllReceiptsWithState } from '@/lib/warehouse-tokenization';
import { getMerchantSharedAddress, getPledgePoolConfig, usePledgePoolConfigSignal } from '@/lib/pledge-pool-config';
import {
  loadCustodyEvents, getCustodyAddressStats, CUSTODY_EVENT_LABELS, CUSTODY_EVENT_BADGES, setEventChainStatus, getCustodyInstructions,
  type CustodyEventType, type CustodyEvent,
} from '@/lib/custody-ledger';

/**
 * RWA 代币托管钱包系统 · 代币总览（V8.1）：
 * 三地址卡（含余额勾稽）+ 近 30 天代币流动柱状图（表格视图 + 悬浮读数）+ 异常提示 + 全量事件流水。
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

/** 导出事件流水 CSV（V8.7 自商家代币台账迁入：按当前筛选结果导出，BOM 头兼容 Excel 中文） */
function exportEventsCsv(events: CustodyEvent[]) {
  const roleOf = (addr?: string) => {
    if (!addr) return '';
    const config = getPledgePoolConfig();
    if (addr === getMerchantSharedAddress()) return '商家共用地址（A）';
    if (addr === config.rwaReceiveAddress) return '质押池接收（B）';
    if (addr === config.overdueReceiveAddress) return '逾期接收（C）';
    return '外部地址';
  };
  const rows = [
    ['时间', '事件', '仓单', '代币', '归属商家', '数量', '转出地址', '转入地址', 'TxHash', '执行方'],
    ...events.map((e) => [e.at, CUSTODY_EVENT_LABELS[e.type], e.receiptNo, e.tokenSymbol, e.ownerCompany, String(e.amount), e.fromAddress ? `${roleOf(e.fromAddress)} ${e.fromAddress}` : '', e.toAddress ? `${roleOf(e.toAddress)} ${e.toAddress}` : '', e.txHash || '', e.operator || '']),
  ];
  const csv = '\ufeff' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `托管事件流水_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function CustodyOverviewPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  const [mounted, setMounted] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CustodyEventType>('all');
  /** V8.6 流水区视图 Tab（事件流水/指令审计）与指令审计过滤（原操作日志页并入） */
  const [viewTab, setViewTab] = useState<'events' | 'instructions'>('events');
  const [instructionFilter, setInstructionFilter] = useState<'all' | 'done'>('all');

  useEffect(() => setMounted(true), []);

  const stats = useMemo(() => { void warehouseSignal; return mounted ? getCustodyAddressStats() : []; }, [mounted, warehouseSignal]);
  const events = useMemo(() => { void warehouseSignal; void retryTick; return mounted ? loadCustodyEvents() : []; }, [mounted, warehouseSignal, retryTick]);

  /** 指令审计数据（V8.6：原操作日志页并入总览） */
  const instructions = useMemo(() => { void warehouseSignal; return mounted ? getCustodyInstructions() : []; }, [mounted, warehouseSignal]);
  const failedInstructionCount = instructions.filter((i) => i.status === 'failed').length;
  const filteredInstructions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = instructionFilter === 'all' ? instructions : instructions.filter((i) => (i.status ?? 'done') === 'done');
    return base.filter((i) => !q || i.receiptNo.toLowerCase().includes(q) || i.action.toLowerCase().includes(q));
  }, [instructions, instructionFilter, search]);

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
              {a.receiptNo}（{a.symbol}）：{a.days} 天未赎回——放款 {new Date(a.releasedAt).toLocaleDateString('zh-CN')}，在押 {a.amount} 个代币，建议关注处置或提醒赎回。
            </p>
          ))}
        </div>
      )}

      {/* 三地址卡（V8.1 余额勾稽：状态机口径 vs 事件流水口径） */}
      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map((s) => {
          // 勾稽三态：一致（净额=余额）/ 在途（余额>净额，差额=已登记待执行的托管指令）/ 异常（净额>余额，真账实不符）
          const inFlight = Math.abs(s.inFlight) < 0.01 ? 0 : s.inFlight;
          const balanced = inFlight === 0;
          return (
            <Card key={s.role}>
              <CardContent className="pt-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-gray-600 flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5 text-indigo-500" />{s.role}</span>
                  {balanced ? (
                    <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]"><CheckCircle2 className="h-3 w-3 mr-0.5" /> 勾稽一致</Badge>
                  ) : (
                    <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 text-[10px]"><AlertTriangle className="h-3 w-3 mr-0.5" /> 有在途指令</Badge>
                  )}
                </div>
                <CopyableValue value={s.address} label={s.role} className="text-xs" nowrap />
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
          {/* Tab 切换：事件流水（默认）/ 指令审计 + 导出（V8.7 自商家代币台账迁入：按当前筛选结果导出 CSV） */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${viewTab === 'events' ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:text-gray-900'}`}
                onClick={() => setViewTab('events')}
              >
                事件流水 · {events.length} 条
              </button>
              <button
                type="button"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${viewTab === 'instructions' ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:text-gray-900'}`}
                onClick={() => setViewTab('instructions')}
              >
                指令审计 · {instructions.length} 条
                {failedInstructionCount > 0 && <Badge className="bg-red-100 text-red-700 hover:bg-red-100 text-[10px]">{failedInstructionCount} 失败</Badge>}
              </button>
            </div>
            {viewTab === 'events' && filtered.length > 0 && (
              <button
                type="button"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-indigo-600 border border-indigo-200 hover:bg-indigo-50 transition-colors"
                onClick={() => exportEventsCsv(filtered)}
              >
                <Download className="h-3.5 w-3.5" /> 导出当前结果（CSV）
              </button>
            )}
          </div>

          {/* 搜索（两 Tab 共用） */}
          <div className="relative max-w-md">
            <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={viewTab === 'events' ? '搜索：仓单号 / 代币符号' : '搜索：仓单号 / 动作'} className="h-9 pl-8 text-sm" />
          </div>

          {viewTab === 'events' ? (
            <>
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
                      <th className="px-3 py-2 font-medium">仓单 / 代币</th>
                      <th className="px-3 py-2 font-medium text-right">数量</th>
                      <th className="px-3 py-2 font-medium">方向</th>
                      <th className="px-3 py-2 font-medium">执行状态</th>
                      <th className="px-3 py-2 font-medium">TxHash / 执行方</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 ? (
                      <tr><td colSpan={7} className="px-3 py-10 text-center text-sm text-gray-400">暂无代币事件流水</td></tr>
                    ) : filtered.map((e) => (
                      <tr key={e.id} className="border-b border-gray-50 last:border-0">
                        <td className="px-3 py-2 text-xs text-gray-500 whitespace-nowrap">{new Date(e.at).toLocaleString('zh-CN')}</td>
                        <td className="px-3 py-2"><Badge className={`${CUSTODY_EVENT_BADGES[e.type]} text-[10px]`}>{CUSTODY_EVENT_LABELS[e.type]}</Badge></td>
                        <td className="px-3 py-2">
                          <div className="font-mono text-xs text-gray-800">{e.receiptNo}</div>
                          <div className="text-[11px] text-gray-400">{e.tokenSymbol} · {e.ownerCompany}</div>
                        </td>
                        <td className="px-3 py-2 text-right font-medium text-gray-800">{e.amount} 个</td>
                        <td className="px-3 py-2 text-xs text-gray-600">
                          {e.fromAddress && <div>← {addressRoleLabel(e.fromAddress)}</div>}
                          {e.toAddress && <div>→ {addressRoleLabel(e.toAddress)}</div>}
                          {!e.fromAddress && !e.toAddress && '—'}
                        </td>
                        <td className="px-3 py-2">
                          <ChainStatusBadge event={e} onRetry={handleRetry} />
                          {e.chainStatus === 'failed' && e.failReason && <div className="text-[10px] text-red-500 mt-0.5 max-w-40">{e.failReason}</div>}
                        </td>
                        <td className="px-3 py-2 text-xs">
                          {e.txHash && <CopyableValue value={e.txHash} label="TxHash" className="text-[11px]" />}
                          {/* V8.6：补 refId（关联单号）与 confirmedBy（发起人）——原地址流水/操作日志页独有字段并入 */}
                          <div className="text-[11px] text-gray-400">{e.operator || 'RWA 托管系统'}{e.sourcePortal ? ` · ${e.sourcePortal}` : ''}{e.confirmedBy ? ` · 发起人 ${e.confirmedBy}` : ''}</div>
                          {e.refId && <div className="text-[11px] text-gray-400">关联 {e.refId}</div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            /* 指令审计 Tab（原 /custody/audit-log 内容并入，V8.6） */
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Button size="sm" variant={instructionFilter === 'all' ? 'default' : 'outline'} className={instructionFilter === 'all' ? 'h-7 text-xs bg-indigo-600 hover:bg-indigo-700' : 'h-7 text-xs'} onClick={() => setInstructionFilter('all')}>
                  全部 {instructions.length}
                </Button>
                <Button size="sm" variant={instructionFilter === 'done' ? 'default' : 'outline'} className={instructionFilter === 'done' ? 'h-7 text-xs bg-indigo-600 hover:bg-indigo-700' : 'h-7 text-xs'} onClick={() => setInstructionFilter('done')}>
                  执行成功
                </Button>
              </div>
              {filteredInstructions.length === 0 ? (
                <div className="text-center text-sm text-gray-400 py-10">
                  暂无托管指令记录——在各门户页面发起确认指令（转币入池 / 解押释放 / 销毁）后将在此留痕
                </div>
              ) : (
                filteredInstructions.map((i) => {
                  const status = (i as { status?: 'confirmed' | 'executing' | 'done' | 'failed' }).status ?? 'done';
                  return (
                    <div key={i.id} className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" />
                        <span className="font-medium text-gray-800">{i.action}</span>
                        <Badge className={`text-[10px] ${status === 'done' ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100' : status === 'failed' ? 'bg-red-100 text-red-700 hover:bg-red-100' : 'bg-blue-100 text-blue-700 hover:bg-blue-100'}`}>
                          {status === 'done' ? '已执行' : status === 'failed' ? '执行失败' : status === 'executing' ? '执行中' : '已受理'}
                        </Badge>
                        <span className="text-xs text-gray-400 ml-auto whitespace-nowrap">{new Date(i.at).toLocaleString('zh-CN')}</span>
                      </div>
                      <div className="text-xs text-gray-600">{i.detail}</div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-gray-400">
                        <span>仓单 {i.receiptNo}</span>
                        <span>来源：{i.sourcePortal}</span>
                        <span>发起人：{i.confirmedBy}</span>
                        <span>执行方：RWA 托管系统</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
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
