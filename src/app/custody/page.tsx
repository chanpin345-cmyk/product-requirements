'use client';

import { useEffect, useMemo, useState } from 'react';
import { Vault, Search, Building2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { useWarehouseTokenizationSignal } from '@/lib/warehouse-tokenization';
import { usePledgePoolConfigSignal } from '@/lib/pledge-pool-config';
import {
  buildCustodyEvents, getCustodyAddressStats, CUSTODY_EVENT_LABELS, CUSTODY_EVENT_BADGES,
  type CustodyEventType,
} from '@/lib/custody-ledger';

/**
 * RWA 代币托管钱包系统 · 代币总览（V8.0）：
 * 三类托管地址（A 商家共用 / B 质押池 RWA 接收 / C 逾期接收）统计 + 全量代币事件流水。
 */
export default function CustodyOverviewPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  const [mounted, setMounted] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | CustodyEventType>('all');

  useEffect(() => setMounted(true), []);

  const stats = useMemo(() => { void warehouseSignal; return mounted ? getCustodyAddressStats() : []; }, [mounted, warehouseSignal]);
  const events = useMemo(() => { void warehouseSignal; return mounted ? buildCustodyEvents() : []; }, [mounted, warehouseSignal]);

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
    <div className="min-h-screen bg-gray-50">
      <main className="mx-auto max-w-7xl px-4 py-6 space-y-4">
        <div className="flex items-center gap-2">
          <Vault className="h-6 w-6 text-indigo-600" />
          <div>
            <h1 className="text-lg font-semibold text-gray-900">RWA 代币托管钱包系统 · 代币总览</h1>
            <p className="text-xs text-gray-500">三类托管地址统一管理 · 全部铸造/质押转入/解押释放/逾期转移/销毁事件流水（页面确认指令后由托管系统执行）</p>
          </div>
        </div>

        {/* 三地址卡 */}
        <div className="grid gap-3 sm:grid-cols-3">
          {stats.map((s) => (
            <Card key={s.role}>
              <CardContent className="pt-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-gray-600 flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5 text-indigo-500" />{s.role}</span>
                  <Badge className="bg-indigo-100 text-indigo-700 hover:bg-indigo-100 text-[10px]">托管系统管理</Badge>
                </div>
                <CopyableValue value={s.address} label={s.role} className="text-xs" nowrap />
                <div className="text-sm">
                  <span className="text-gray-500">当前托管代币</span>
                  <b className="text-indigo-700 ml-2 text-base">{s.balance}</b> <span className="text-xs text-gray-400">个</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* 全量流水 */}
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
                        <div className="text-[11px] text-gray-400">{e.operator || 'RWA 托管系统'}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
