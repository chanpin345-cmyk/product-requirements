'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { History, Search, ArrowLeft } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  getAllReceiptsWithState, useWarehouseTokenizationSignal,
  type PledgeRecord, type RedemptionRecord,
} from '@/lib/warehouse-tokenization';
import { getPledgePoolConfig, usePledgePoolConfigSignal, type PledgePoolConfig } from '@/lib/pledge-pool-config';
import { PledgeHistoryEntry, RedemptionHistoryEntry } from '@/components/issuer/pledge-history-entries';

/**
 * 质押/解押历史记录页（V7.11）：展示全部仓单的全部质押与解押记录——
 * 「我的质押」卡片内嵌历史下拉已改为跳转本页（支持 ?receipt=<仓单ID> 定位筛选）。
 * 渲染复用共享组件 PledgeHistoryEntry / RedemptionHistoryEntry，与卡片口径一致。
 */
export default function PledgeHistoryPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">加载中…</div>}>
      <PledgeHistoryPageInner />
    </Suspense>
  );
}

function PledgeHistoryPageInner() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  const [mounted, setMounted] = useState(false);
  const [poolConfig, setPoolConfig] = useState<PledgePoolConfig | null>(null);
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'pledge' | 'redemption'>('all');
  const searchParams = useSearchParams();
  const focusReceiptId = searchParams?.get('receipt') || null;

  const receipts = useMemo(() => {
    void warehouseSignal;
    return mounted ? getAllReceiptsWithState() : [];
  }, [mounted, warehouseSignal]);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (mounted) setPoolConfig(getPledgePoolConfig());
  }, [mounted, warehouseSignal]);

  const entries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const result: Array<{
      key: string; receiptNo: string; receiptId: string; receiptName: string; tokenSymbol?: string;
      at: string; kind: 'pledge' | 'redemption'; record: PledgeRecord | RedemptionRecord;
      walletAddress?: string;
    }> = [];
    for (const { receipt, state } of receipts) {
      const tokenSymbol = state.mintDelivery?.tokenSymbol;
      // V8.11：仅展示已结束状态的记录（修订 V8.10 误放开）——
      // 质押终态：已放款/已驳回/锁仓失败；解押终态：已解质押/审核被驳回；进行中由仓单卡片实时横幅跟进
      for (const p of state.pledgeHistory) {
        const released = p.releasedHkdap > 0;
        const rejected = p.approvalStatus === 'rejected';
        const cancelled = p.approvalStatus === 'cancelled';
        const lockFailed = p.lockStatus === 'failed';
        if (!released && !rejected && !cancelled && !lockFailed) continue;
        result.push({ key: `p_${p.id}`, receiptNo: receipt.receiptNo, receiptId: receipt.id, receiptName: receipt.name, tokenSymbol, at: released ? (p.releasedAt || p.startedAt) : cancelled ? (p.cancelledAt || p.startedAt) : (p.rejectedAt || p.lockFailedAt || p.startedAt), kind: 'pledge', record: p, walletAddress: state.issuerWalletAddress });
      }
      for (const r of state.redemptionHistory) {
        const settled = r.approvalStatus === 'settled';
        const rejected = r.approvalStatus === 'rejected';
        if (!settled && !rejected) continue;
        result.push({ key: `r_${r.id}`, receiptNo: receipt.receiptNo, receiptId: receipt.id, receiptName: receipt.name, tokenSymbol, at: settled ? (r.settledAt || r.redeemedAt) : (r.rejectedAt || r.redeemedAt), kind: 'redemption', record: r, walletAddress: state.issuerWalletAddress });
      }
    }
    const filtered = result
      .filter((e) => !q || e.receiptNo.toLowerCase().includes(q) || e.receiptName.toLowerCase().includes(q))
      .filter((e) => kindFilter === 'all' || e.kind === kindFilter)
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    // 支持 ?receipt=<id> 定位筛选（从卡片历史入口跳转时带参）
    return focusReceiptId ? filtered.filter((e) => e.receiptId === focusReceiptId) : filtered;
  }, [receipts, search, kindFilter, focusReceiptId]);

  const pledgeCount = entries.filter((e) => e.kind === 'pledge').length;
  const redemptionCount = entries.filter((e) => e.kind === 'redemption').length;

  const kindChips: Array<{ key: 'all' | 'pledge' | 'redemption'; label: string }> = [
    { key: 'all', label: `全部 ${entries.length}` },
    { key: 'pledge', label: `质押 ${pledgeCount}` },
    { key: 'redemption', label: `解押 ${redemptionCount}` },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="mx-auto max-w-7xl px-4 py-6 space-y-4">
        <button
          type="button"
          className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-emerald-700 transition-colors w-fit"
          onClick={() => { if (window.history.length > 1) window.history.back(); else window.location.href = '/issuer/warehouse/pledge-pool'; }}
        >
          <ArrowLeft className="h-3.5 w-3.5" /> 返回金融机构质押池
        </button>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <History className="h-5 w-5 text-emerald-700" /> 质押 / 解押历史记录
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {focusReceiptId && (
              <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                已按仓单筛选 · {entries.length} 条
              </Badge>
            )}
          </div>
        </div>

        <Card>
          <CardContent className="pt-4 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索：仓单号 / 仓单名称" className="h-9 pl-8 text-sm" />
              </div>
              <div className="flex items-center gap-1.5">
                {kindChips.map((c) => (
                  <Button
                    key={c.key}
                    size="sm"
                    variant={kindFilter === c.key ? 'default' : 'outline'}
                    className={kindFilter === c.key ? 'h-8 text-xs bg-emerald-600 hover:bg-emerald-700' : 'h-8 text-xs'}
                    onClick={() => setKindFilter(c.key)}
                  >
                    {c.label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              {entries.length === 0 ? (
                <div className="text-center text-sm text-gray-400 py-10">暂无质押 / 解押历史记录</div>
              ) : (
                entries.map((e) => e.kind === 'pledge'
                  ? <PledgeHistoryEntry key={e.key} receiptNo={e.receiptNo} receiptId={e.receiptId} pledge={e.record as PledgeRecord} walletAddress={e.walletAddress} poolConfig={poolConfig} />
                  : <RedemptionHistoryEntry key={e.key} receiptNo={e.receiptNo} redemption={e.record as RedemptionRecord} walletAddress={e.walletAddress} tokenSymbol={e.tokenSymbol} />)
              )}
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
