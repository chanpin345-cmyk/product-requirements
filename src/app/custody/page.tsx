'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, Building2, Table2, AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { useWarehouseTokenizationSignal, getAllReceiptsWithState } from '@/lib/warehouse-tokenization';
import { usePledgePoolConfigSignal } from '@/lib/pledge-pool-config';
import {
  loadCustodyEvents, getCustodyAddressStats, CUSTODY_EVENT_LABELS, CUSTODY_EVENT_BADGES,
  type CustodyEventType, type CustodyEvent,
} from '@/lib/custody-ledger';

/**
 * RWA 代币托管钱包系统 · 代币总览（V8.1）：
 * 三地址卡（含余额勾稽）+ 近 30 天代币流动柱状图（表格视图 + 悬浮读数）+ 异常提示 + 全量事件流水。
 */

// 数据可视化配色（dataviz 校验通过的三槽序列：蓝/橙/红；浅色面 aqua 对比度 WARN → 数值以直接标注与表格视图兜底）
const SERIES_COLORS = {
  pledge_in: '#2a78d6',
  redeem_release: '#eb6834',
  burn: '#e34948',
} as const;

const SERIES_META = [
  { key: 'pledge_in' as const, label: '质押转入', color: SERIES_COLORS.pledge_in },
  { key: 'redeem_release' as const, label: '解押释放', color: SERIES_COLORS.redeem_release },
  { key: 'burn' as const, label: '销毁', color: SERIES_COLORS.burn },
];

/** 近 N 天代币流动（按日聚合，含零日） */
function buildDailyFlows(events: CustodyEvent[], days = 30) {
  const now = Date.now();
  const dayMs = 86400000;
  const result: Array<{ date: string; label: string; pledge_in: number; redeem_release: number; burn: number }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now - i * dayMs);
    const key = d.toISOString().slice(0, 10);
    result.push({ date: key, label: `${d.getMonth() + 1}/${d.getDate()}`, pledge_in: 0, redeem_release: 0, burn: 0 });
  }
  const index = new Map(result.map((r, i) => [r.date, i]));
  for (const e of events) {
    if (e.type !== 'pledge_in' && e.type !== 'redeem_release' && !e.type.startsWith('burn')) continue;
    const key = e.at.slice(0, 10);
    const i = index.get(key);
    if (i === undefined) continue;
    if (e.type === 'pledge_in') result[i].pledge_in += e.amount;
    else if (e.type === 'redeem_release') result[i].redeem_release += e.amount;
    else result[i].burn += e.amount;
  }
  return result;
}

export default function CustodyOverviewPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  const [mounted, setMounted] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CustodyEventType>('all');
  const [chartView, setChartView] = useState<'chart' | 'table'>('chart');
  const [hoverDay, setHoverDay] = useState<number | null>(null);

  useEffect(() => setMounted(true), []);

  const stats = useMemo(() => { void warehouseSignal; return mounted ? getCustodyAddressStats() : []; }, [mounted, warehouseSignal]);
  const events = useMemo(() => { void warehouseSignal; return mounted ? loadCustodyEvents() : []; }, [mounted, warehouseSignal]);
  const dailyFlows = useMemo(() => buildDailyFlows(events, 30), [events]);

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

  /** 柱状图几何：30 天 × 3 序列，2px surface gap，4px 圆角数据端 */
  const maxDaily = Math.max(1, ...dailyFlows.map((d) => Math.max(d.pledge_in, d.redeem_release, d.burn)));
  const chartMax = Math.ceil(maxDaily / 5) * 5 || 5;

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
          const abnormal = inFlight < 0;
          return (
            <Card key={s.role}>
              <CardContent className="pt-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-gray-600 flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5 text-indigo-500" />{s.role}</span>
                  {balanced ? (
                    <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]"><CheckCircle2 className="h-3 w-3 mr-0.5" /> 勾稽一致</Badge>
                  ) : abnormal ? (
                    <Badge className="bg-red-100 text-red-700 hover:bg-red-100 text-[10px]"><AlertTriangle className="h-3 w-3 mr-0.5" /> 勾稽差异 {Math.round(inFlight * 100) / 100}</Badge>
                  ) : (
                    <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 text-[10px]"><AlertTriangle className="h-3 w-3 mr-0.5" /> 含在途 {inFlight} 个</Badge>
                  )}
                </div>
                <CopyableValue value={s.address} label={s.role} className="text-xs" nowrap />
                <div className="text-sm">
                  <span className="text-gray-500">当前托管代币</span>
                  <b className="text-indigo-700 ml-2 text-base">{s.balance}</b> <span className="text-xs text-gray-400">个</span>
                </div>
                <div className="text-[11px] text-gray-400">事件流水净额 {Math.round(s.ledgerBalance * 100) / 100} 个 · {s.ledgerCount} 条相关事件</div>
                {inFlight > 0 && <div className="text-[11px] text-amber-600">在途：审批通过/转移已登记，托管指令待执行</div>}
                <div className="text-[11px] text-gray-400 flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3 text-emerald-600" />
                  合约白名单：已绑定 · 允许转入/转出
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* 近 30 天代币流动（柱状图 + 表格视图切换） */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="text-sm font-semibold text-gray-900">近 30 天代币流动</h2>
              <p className="text-[11px] text-gray-400">按日聚合的转入 / 释放 / 销毁代币数量（悬浮查看读数，表格视图含全部数值）</p>
            </div>
            <div className="flex items-center gap-1.5">
              {/* 图例（≥2 序列必有） */}
              {SERIES_META.map((s) => (
                <span key={s.key} className="inline-flex items-center gap-1 text-[11px] text-gray-500">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} /> {s.label}
                </span>
              ))}
              <Button size="sm" variant="outline" className="h-7 text-xs ml-2" onClick={() => setChartView(chartView === 'chart' ? 'table' : 'chart')}>
                <Table2 className="h-3 w-3 mr-1" /> {chartView === 'chart' ? '表格视图' : '图表视图'}
              </Button>
            </div>
          </div>

          {chartView === 'chart' ? (
            <div className="relative" onMouseLeave={() => setHoverDay(null)}>
              {/* Y 轴参考线（3 档，hairline） */}
              <div className="absolute inset-x-0 top-0 bottom-6 pointer-events-none">
                {[1, 0.5, 0].map((f) => (
                  <div key={f} className="absolute inset-x-0 border-t border-gray-100" style={{ top: `${(1 - f) * 100}%` }} />
                ))}
              </div>
              {/* 柱组 */}
              <div className="relative flex items-end gap-[2px] h-40" style={{ minHeight: 160 }}>
                {dailyFlows.map((d, i) => {
                  const barW = 100 / 30;
                  const hovered = hoverDay === i;
                  return (
                    <div
                      key={d.date}
                      className="relative flex flex-col justify-end h-full"
                      style={{ width: `${barW}%` }}
                      onMouseEnter={() => setHoverDay(i)}
                    >
                      {/* 悬浮读数（值为主、序列为次；命中区大于标记） */}
                      {hovered && (
                        <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 z-10 bg-white border border-gray-200 rounded-lg shadow-lg px-2.5 py-1.5 text-xs whitespace-nowrap">
                          <div className="font-semibold text-gray-900">{d.label}</div>
                          {SERIES_META.map((s) => (
                            <div key={s.key} className="flex items-center gap-1.5">
                              <span className="h-0.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                              <span className="text-gray-500">{s.label}</span>
                              <b className="text-gray-900">{d[s.key]}</b>
                            </div>
                          ))}
                        </div>
                      )}
                      {/* 三序列并排细柱（2px surface gap 由 gap-[2px] 与组内间隙承担；<=24px 厚度、4px 圆角数据端） */}
                      <div className="flex items-end justify-center gap-[2px] h-full w-full">
                        {SERIES_META.map((s) => {
                          const v = d[s.key];
                          const h = (v / chartMax) * 100;
                          return (
                            <div
                              key={s.key}
                              className="w-2 rounded-t"
                              style={{
                                height: `${Math.max(v > 0 ? 4 : 0, h)}%`,
                                backgroundColor: s.color,
                                borderRadius: '4px 4px 0 0',
                                opacity: hoverDay === null || hovered ? 1 : 0.45,
                              }}
                              title={`${d.label} ${s.label} ${v} 个`}
                            />
                          );
                        })}
                      </div>
                      {/* X 轴刻度：首、中、尾 */}
                      {(i === 0 || i === 14 || i === 29) && (
                        <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[10px] text-gray-400 tabular-nums">{d.label}</div>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="h-6" />
            </div>
          ) : (
            /* 表格视图（数值完整可达，不依赖悬浮） */
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-left text-[11px] text-gray-400">
                    <th className="px-2 py-1.5 font-medium">日期</th>
                    <th className="px-2 py-1.5 font-medium text-right">质押转入</th>
                    <th className="px-2 py-1.5 font-medium text-right">解押释放</th>
                    <th className="px-2 py-1.5 font-medium text-right">销毁</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyFlows.map((d) => (
                    <tr key={d.date} className="border-b border-gray-50 last:border-0">
                      <td className="px-2 py-1.5 text-gray-600 tabular-nums">{d.label}</td>
                      <td className="px-2 py-1.5 text-right text-gray-800 tabular-nums">{d.pledge_in}</td>
                      <td className="px-2 py-1.5 text-right text-gray-800 tabular-nums">{d.redeem_release}</td>
                      <td className="px-2 py-1.5 text-right text-gray-800 tabular-nums">{d.burn}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 全量事件流水 */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索：仓单号 / 代币符号" className="h-9 pl-8 text-sm" />
            </div>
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
                  <th className="px-3 py-2 font-medium">仓单 / 代币</th>
                  <th className="px-3 py-2 font-medium text-right">数量</th>
                  <th className="px-3 py-2 font-medium">方向</th>
                  <th className="px-3 py-2 font-medium">TxHash / 执行方</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={6} className="px-3 py-10 text-center text-sm text-gray-400">暂无代币事件流水</td></tr>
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
                    <td className="px-3 py-2 text-xs">
                      {e.txHash && <CopyableValue value={e.txHash} label="TxHash" className="text-[11px]" />}
                      <div className="text-[11px] text-gray-400">{e.operator || 'RWA 托管系统'}{e.sourcePortal ? ` · ${e.sourcePortal}` : ''}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
