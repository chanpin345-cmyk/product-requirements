'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Flame } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { useWarehouseTokenizationSignal } from '@/lib/warehouse-tokenization';
import { usePledgePoolConfigSignal } from '@/lib/pledge-pool-config';
import {
  buildCustodyEvents, CUSTODY_EVENT_LABELS, CUSTODY_EVENT_BADGES, getAddressRole,
} from '@/lib/custody-ledger';
import { getPledgePoolConfig, type PledgePoolConfig } from '@/lib/pledge-pool-config';

/**
 * RWA 代币托管钱包系统 · 地址流水（V8.0）：
 * Tab① 质押池地址（B）：全部质押转入 / 解押释放事件；Tab② 逾期地址（C）：逾期归汇银转移 + 汇银销毁事件。
 */
export default function CustodyAddressFlowsPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  const [mounted, setMounted] = useState(false);
  const [poolConfig, setPoolConfig] = useState<PledgePoolConfig | null>(null);
  const [tab, setTab] = useState<'pool' | 'overdue'>('pool');

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (mounted) setPoolConfig(getPledgePoolConfig());
  }, [mounted, warehouseSignal]);

  const events = useMemo(() => { void warehouseSignal; return mounted ? buildCustodyEvents() : []; }, [mounted, warehouseSignal]);

  const poolEvents = useMemo(() => events.filter((e) => e.type === 'pledge_in' || e.type === 'redeem_release'), [events]);
  const overdueEvents = useMemo(() => events.filter((e) => e.type === 'overdue_transfer' || e.type === 'burn_huiyin'), [events]);
  const list = tab === 'pool' ? poolEvents : overdueEvents;

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="mx-auto max-w-7xl px-4 py-6 space-y-4">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="h-6 w-6 text-indigo-600" />
          <div>
            <h1 className="text-lg font-semibold text-gray-900">RWA 代币托管钱包系统 · 地址流水</h1>
            <p className="text-xs text-gray-500">质押池地址（B）与逾期仓单接收地址（C）的全部代币进出流水（托管系统执行留痕）</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${tab === 'pool' ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:text-gray-900'}`}
            onClick={() => setTab('pool')}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" /> 质押池地址（B）· {poolEvents.length} 条
          </button>
          <button
            type="button"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${tab === 'overdue' ? 'bg-amber-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:text-gray-900'}`}
            onClick={() => setTab('overdue')}
          >
            <Flame className="h-3.5 w-3.5" /> 逾期地址（C）· {overdueEvents.length} 条
          </button>
        </div>

        <Card>
          <CardContent className="pt-4">
            {poolConfig && (
              <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-600 space-y-1 mb-3">
                <div className="flex justify-between gap-3"><span className="text-gray-400 shrink-0">地址（{tab === 'pool' ? 'B' : 'C'}）</span><CopyableValue value={tab === 'pool' ? poolConfig.rwaReceiveAddress : poolConfig.overdueReceiveAddress} label={tab === 'pool' ? '质押池 RWA 接收地址' : '逾期仓单接收地址'} className="justify-end text-right" nowrap /></div>
                <div className="text-[11px] text-gray-400">{tab === 'pool' ? '专门用于质押、解质押流程中仓单 RWA 代币的接收与转出。' : '专门用于质押期限届满未赎回执行处置后，被质押的 RWA 代币归汇银并转移至此（销毁亦在此地址执行）。'}</div>
              </div>
            )}
            <div className="space-y-2">
              {list.length === 0 ? (
                <div className="text-center text-sm text-gray-400 py-10">暂无地址流水</div>
              ) : (
                list.map((e) => (
                  <div key={e.id} className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={`${CUSTODY_EVENT_BADGES[e.type]} text-[10px]`}>{CUSTODY_EVENT_LABELS[e.type]}</Badge>
                      <span className="font-mono text-xs text-gray-700">{e.receiptNo}</span>
                      <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]">{e.tokenSymbol}</Badge>
                      <span className="text-xs text-gray-400 ml-auto whitespace-nowrap">{new Date(e.at).toLocaleString('zh-CN')}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600">
                      <span className="font-medium text-gray-800">{e.amount} 个</span>
                      {e.fromAddress && <span>← {poolConfig ? getAddressRole(e.fromAddress, poolConfig) : ''}</span>}
                      {e.toAddress && <span>→ {poolConfig ? getAddressRole(e.toAddress, poolConfig) : ''}</span>}
                      <span className="text-gray-400">· {e.ownerCompany}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      {e.txHash && <CopyableValue value={e.txHash} label="TxHash" className="text-[11px]" />}
                      <span className="text-gray-400">执行方：{e.operator || 'RWA 托管系统'}{e.refId ? ` · 关联 ${e.refId}` : ''}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
