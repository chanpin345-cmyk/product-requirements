'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, Building2, ChevronDown, ChevronRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { useWarehouseTokenizationSignal } from '@/lib/warehouse-tokenization';
import { usePledgePoolConfigSignal } from '@/lib/pledge-pool-config';
import {
  loadCustodyEvents, CUSTODY_EVENT_LABELS, CUSTODY_EVENT_BADGES, getAddressRole,
  type CustodyEvent,
} from '@/lib/custody-ledger';
import { getPledgePoolConfig, type PledgePoolConfig } from '@/lib/pledge-pool-config';

/**
 * RWA 代币托管钱包系统 · 商家代币台账（V8.0）：
 * 按商家分组——每个商家用哪个仓单铸造了哪个 RWA 代币，何时质押转入 / 解押释放 / 销毁的全生命周期流水。
 */
/** 导出商家对账单（CSV） */
function exportCompanyStatement(company: string, events: Array<{ at: string; receiptNo: string; tokenSymbol: string; type: string; amount: number; fromAddress?: string; toAddress?: string; txHash?: string; operator?: string }>) {
  const rows = [
    ['时间', '事件', '仓单', '代币', '数量', '转出地址', '转入地址', 'TxHash', '执行方'],
    ...events.map((e) => [e.at, e.type, e.receiptNo, e.tokenSymbol, String(e.amount), e.fromAddress || '', e.toAddress || '', e.txHash || '', e.operator || '']),
  ];
  const csv = '\ufeff' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `托管对账单_${company}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function CustodyMerchantTokensPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  const [mounted, setMounted] = useState(false);
  const [poolConfig, setPoolConfig] = useState<PledgePoolConfig | null>(null);
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (mounted) setPoolConfig(getPledgePoolConfig());
  }, [mounted, warehouseSignal]);

  const events = useMemo(() => { void warehouseSignal; return mounted ? loadCustodyEvents() : []; }, [mounted, warehouseSignal]);

  /** 按商家分组（组内按仓单分组） */
  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const byCompany = new Map<string, Map<string, { receiptNo: string; tokenSymbol: string; events: CustodyEvent[] }>>();
    for (const e of events) {
      if (q && !e.ownerCompany.toLowerCase().includes(q) && !e.receiptNo.toLowerCase().includes(q) && !e.tokenSymbol.toLowerCase().includes(q)) continue;
      const byReceipt = byCompany.get(e.ownerCompany) || new Map();
      const entry = byReceipt.get(e.receiptNo) || { receiptNo: e.receiptNo, tokenSymbol: e.tokenSymbol, events: [] };
      entry.events.push(e);
      byReceipt.set(e.receiptNo, entry);
      byCompany.set(e.ownerCompany, byReceipt);
    }
    return [...byCompany.entries()].map(([company, byReceipt]) => ({ company, receipts: [...byReceipt.values()] }));
  }, [events, search]);

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="mx-auto max-w-7xl px-4 py-6 space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-6 w-6 text-indigo-600" />
          <div>
            <h1 className="text-lg font-semibold text-gray-900">RWA 代币托管钱包系统 · 商家代币台账</h1>
            <p className="text-xs text-gray-500">按商家查看：哪个仓单铸造了哪个 RWA 代币 → 质押转入 / 解押释放 / 销毁全生命周期（托管系统统一执行）</p>
          </div>
        </div>

        <Card>
          <CardContent className="pt-4 space-y-3">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索：商家 / 仓单号 / 代币符号" className="h-9 pl-8 text-sm" />
            </div>

            {groups.length === 0 ? (
              <div className="text-center text-sm text-gray-400 py-10">暂无商家代币记录</div>
            ) : (
              <div className="space-y-3">
                {groups.map(({ company, receipts }) => (
                  <div key={company} className="border border-gray-200 rounded-lg overflow-hidden">
                    <div className="px-3 py-2 bg-gray-50 flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-gray-800">{company}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="text-[11px] text-indigo-600 hover:text-indigo-700 hover:underline"
                          onClick={() => exportCompanyStatement(company, receipts.flatMap((r) => r.events.map((e) => ({ ...e, receiptNo: r.receiptNo, tokenSymbol: r.tokenSymbol }))))}
                        >
                          导出对账单
                        </button>
                        <span className="text-[11px] text-gray-400">{receipts.length} 张仓单</span>
                      </div>
                    </div>
                    <div className="divide-y divide-gray-50">
                      {receipts.map(({ receiptNo, tokenSymbol, events: es }) => {
                        const key = `${company}_${receiptNo}`;
                        const isOpen = expanded === key;
                        const mint = es.find((e) => e.type === 'mint');
                        return (
                          <div key={key}>
                            <button
                              type="button"
                              className="w-full flex items-center gap-2 px-3 py-2.5 text-sm hover:bg-gray-50/60 transition-colors"
                              onClick={() => setExpanded(isOpen ? null : key)}
                            >
                              {isOpen ? <ChevronDown className="h-3.5 w-3.5 text-gray-400" /> : <ChevronRight className="h-3.5 w-3.5 text-gray-400" />}
                              <span className="font-mono text-xs text-gray-700">{receiptNo}</span>
                              <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]">{tokenSymbol}</Badge>
                              <span className="text-[11px] text-gray-400">铸造 {mint ? mint.amount : '—'} 个</span>
                              <span className="ml-auto text-[11px] text-gray-400">{es.length} 条代币事件</span>
                            </button>
                            {isOpen && (
                              <div className="px-3 pb-3 pt-1 space-y-1.5 bg-gray-50/40">
                                {es.map((e) => (
                                  <div key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                    <Badge className={`${CUSTODY_EVENT_BADGES[e.type]} text-[10px]`}>{CUSTODY_EVENT_LABELS[e.type]}</Badge>
                                    <span className="text-gray-400 whitespace-nowrap">{new Date(e.at).toLocaleString('zh-CN')}</span>
                                    <span className="text-gray-600 font-medium">{e.amount} 个</span>
                                    <span className="text-gray-500">
                                      {e.fromAddress && <>← {getAddressRole(e.fromAddress, poolConfig!)} </>}
                                      {e.toAddress && <>→ {getAddressRole(e.toAddress, poolConfig!)}</>}
                                    </span>
                                    {e.txHash && <CopyableValue value={e.txHash} label="TxHash" className="text-[11px]" />}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
