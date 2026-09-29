'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, TableProperties, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ExplorerLink } from '@/components/warehouse/explorer-link';
import { useWarehouseTokenizationSignal } from '@/lib/warehouse-tokenization';
import { getMerchantSharedAddress, getPledgePoolConfig, usePledgePoolConfigSignal, type PledgePoolConfig } from '@/lib/pledge-pool-config';
import { getCustodyAddressHoldings } from '@/lib/custody-ledger';

/**
 * RWA 代币托管钱包系统 · 地址持仓（V8.5）：
 * 三地址 Tab（A 商家共用 / B 质押池接收 / C 逾期接收）按仓单维度查看各地址下的代币持仓——
 * 持仓口径 = 状态机推导（与总览三地址卡 balance 同口径，明细合计与地址余额、事件流水净额双向勾稽）。
 */
export default function CustodyHoldingsPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  const [mounted, setMounted] = useState(false);
  const [poolConfig, setPoolConfig] = useState<PledgePoolConfig | null>(null);
  const [tab, setTab] = useState<'a' | 'b' | 'c'>('a');
  const [search, setSearch] = useState('');

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (mounted) setPoolConfig(getPledgePoolConfig());
  }, [mounted, warehouseSignal]);

  const all = useMemo(() => {
    void warehouseSignal;
    return mounted ? getCustodyAddressHoldings() : [];
  }, [mounted, warehouseSignal]);

  const current = all[tab === 'a' ? 0 : tab === 'b' ? 1 : 2] || null;

  const q = search.trim().toLowerCase();
  const rows = useMemo(() => {
    if (!current) return [];
    if (!q) return current.holdings;
    return current.holdings.filter((h) => h.receiptNo.toLowerCase().includes(q) || h.tokenSymbol.toLowerCase().includes(q));
  }, [current, q]);

  const sumVisible = rows.reduce((t, r) => t + r.amount, 0);
  const balanceMatches = current ? Math.abs(current.sumRaw - current.balance) < 0.01 : true;
  const hasInFlight = current ? Math.abs(current.inFlight) > 0.01 : false;

  const TABS: { key: 'a' | 'b' | 'c'; label: string; tone: string }[] = [
    { key: 'a', label: '商家共用地址（A）', tone: 'bg-indigo-600' },
    { key: 'b', label: '质押池地址（B）', tone: 'bg-indigo-600' },
    { key: 'c', label: '逾期地址（C）', tone: 'bg-amber-600' },
  ];

  const addressOf = (key: 'a' | 'b' | 'c'): string => {
    if (key === 'a') return getMerchantSharedAddress();
    if (key === 'b') return poolConfig?.rwaReceiveAddress || '—';
    return poolConfig?.overdueReceiveAddress || '—';
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="mx-auto max-w-7xl px-4 py-6 space-y-4">
        <div className="flex items-center gap-2">
          <TableProperties className="h-6 w-6 text-indigo-600" />
          <div>
            <h1 className="text-lg font-semibold text-gray-900">RWA 代币托管钱包系统 · 地址持仓</h1>
          </div>
        </div>

        {/* 三地址 Tab */}
        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${tab === t.key ? `${t.tone} text-white` : 'bg-white border border-gray-200 text-gray-600 hover:text-gray-900'}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {current && (
          <Card>
            <CardContent className="pt-4 space-y-3">
              {/* 地址行 */}
              <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-600 space-y-1">
                <div className="flex justify-between gap-3">
                  <span className="text-gray-400 shrink-0">地址（{tab.toUpperCase()}）</span>
                  <ExplorerLink chain="starrysea" kind="address" value={addressOf(tab)} label={`托管地址（${tab.toUpperCase()}）`} display={addressOf(tab)} className="justify-end text-right" />
                </div>
                <div className="flex flex-wrap justify-between gap-3 items-center">
                  <span className="text-gray-400 shrink-0">地址余额（状态机口径）</span>
                  <span className="font-medium text-gray-900">{Math.round(current.balance * 100) / 100} 个 · {current.role}</span>
                </div>
                <div className="text-[11px] text-gray-400">
                  {tab === 'a' && '所有商家铸造自己仓单的 RWA 代币统一铸造进入；已结算解押的代币返还至此。'}
                  {tab === 'b' && '专门用于质押、解质押流程中仓单 RWA 代币的接收与转出。'}
                  {tab === 'c' && '质押期限届满未赎回处置后，被质押的 RWA 代币归汇银并转移至此（销毁亦在此地址执行）。'}
                </div>
              </div>

              {/* 勾稽提示条 */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {balanceMatches ? (
                  <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]">
                    <CheckCircle2 className="h-3 w-3 mr-0.5" />
                    明细合计 {current.sumShown} 个 = 地址余额 {Math.round(current.balance * 100) / 100} 个 · 勾稽一致
                  </Badge>
                ) : (
                  <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 text-[10px]">
                    <AlertTriangle className="h-3 w-3 mr-0.5" />
                    勾稽差异：明细原始合计 {current.sumRaw} 个 vs 地址余额 {current.balance} 个
                  </Badge>
                )}
                {hasInFlight ? (
                  <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 text-[10px]">
                    在途指令 |{current.inFlight}| 个（已登记待执行）
                  </Badge>
                ) : (
                  <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]">事件流水净额勾稽一致</Badge>
                )}
              </div>

              {/* 搜索 */}
              <div className="relative max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索：仓单号 / 代币符号" className="pl-9 h-9 text-sm" />
              </div>

              {/* 持仓表 */}
              <div className="rounded-lg border border-gray-200 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-left text-xs text-gray-500">
                      <th className="px-3 py-2 font-medium">代币符号</th>
                      <th className="px-3 py-2 font-medium">Token 合约</th>
                      <th className="px-3 py-2 font-medium">链</th>
                      <th className="px-3 py-2 font-medium">仓单号</th>
                      <th className="px-3 py-2 font-medium text-right">持仓数量</th>
                      <th className="px-3 py-2 font-medium">归属商家</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((h) => (
                      <tr key={h.receiptId} className="border-b border-gray-50 last:border-0">
                        <td className="px-3 py-2"><Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]">{h.tokenSymbol}</Badge></td>
                        <td className="px-3 py-2">{h.tokenContract ? <ExplorerLink chain={h.chain} kind="token" value={h.tokenContract} label="Token 合约" /> : <span className="text-xs text-gray-300">—</span>}</td>
                        <td className="px-3 py-2 text-xs text-gray-600">{h.chain || '—'}</td>
                        <td className="px-3 py-2 font-mono text-xs text-gray-700">{h.receiptNo}</td>
                        <td className="px-3 py-2 text-right font-medium text-gray-900">{h.amount} 个</td>
                        <td className="px-3 py-2 text-xs text-gray-600">{h.ownerCompany}</td>
                      </tr>
                    ))}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-center text-sm text-gray-400 py-10">暂无持仓明细（该地址下无代币持仓）</td>
                      </tr>
                    )}
                    {rows.length > 0 && (
                      <tr className="border-t border-gray-200 bg-gray-50/60">
                        <td className="px-3 py-2 text-xs font-medium text-gray-500" colSpan={4}>
                          合计 · {rows.length} 笔{q ? '（当前搜索结果）' : ''}
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-indigo-700">{Math.round(sumVisible * 100) / 100} 个</td>
                        <td className="px-3 py-2 text-xs text-gray-400">{q ? `全部合计 ${current.sumShown} 个` : ''}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
