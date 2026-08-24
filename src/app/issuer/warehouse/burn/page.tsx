'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Flame, Loader2, ShieldCheck, History, FileWarning, ChevronRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getAllReceiptsWithState, burnTokens, useWarehouseTokenizationSignal, PLEDGE_STATUS_LABELS,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue } from '@/lib/warehouse-receipts';

/**
 * 代币销毁（发行方门户 · 独立页面，与质押/解质押入口分离）
 * 所有未质押的代币均可销毁（含从未质押与已解押）· 无需审批 · 钱包签名即生效 · 不触发仓库动作
 */
export default function TokenBurnPage() {
  useWarehouseTokenizationSignal();
  const [mounted, setMounted] = useState(false);
  const [burnDialogOpen, setBurnDialogOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [burnShare, setBurnShare] = useState('100');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => setMounted(true), []);

  const receipts = useMemo(() => (mounted ? getAllReceiptsWithState() : []), [mounted]);
  /** 可销毁：已交付且未质押（含从未质押与已解押） */
  const burnable = receipts.filter(({ state }) =>
    state.alternativeListingStatus === 'delivered_to_issuer'
    && ['available', 'redeemed', 'partially_redeemed', 're_pledged'].includes(state.pledgeStatus),
  );
  const selected = useMemo(() => burnable.find((r) => r.receipt.id === selectedReceiptId) || null, [burnable, selectedReceiptId]);

  /** 全部销毁记录（含汇银到期处置销毁） */
  const burnRecords = useMemo(
    () => receipts.flatMap(({ receipt, state }) => state.burnHistory.map((b) => ({ ...b, receiptName: receipt.name }))),
    [receipts],
  );

  const handleBurn = async () => {
    if (!selectedReceiptId || !selected) return;
    const share = Number(burnShare);
    if (!share || share <= 0 || share > 100) {
      toast.error('请输入有效的销毁份额（1-100%）');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 700));
      const timestamp = Date.now();
      const txHash = `0x${timestamp.toString(16).padStart(8, '0')}...burn`;
      burnTokens(selectedReceiptId, share, txHash);
      toast.success('代币销毁完成（链上已生效）', {
        description: `销毁 ${share}% 份额 · 无需审批 · 不触发仓库动作 · TxHash ${txHash.slice(0, 14)}…`,
      });
      setBurnDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Flame className="h-6 w-6 text-red-600" />
          代币销毁
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          独立销毁入口（与质押 / 解质押分离）· 所有未质押的代币均可销毁（含从未质押与已解押）· 无需审批 · 不触发仓库动作
        </p>
      </div>

      {/* 规则提示 */}
      <div className="bg-red-50 border border-red-200 rounded-xl p-4 grid gap-2 sm:grid-cols-3 text-sm">
        <div className="flex items-start gap-2">
          <ShieldCheck className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
          <span className="text-gray-700">销毁无需审批（销毁与质押池融资无关），钱包签名即生效</span>
        </div>
        <div className="flex items-start gap-2">
          <FileWarning className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
          <span className="text-gray-700">代币<b>永久消失</b>，退出流通、不可再质押；质押中的代币须先解质押</span>
        </div>
        <div className="flex items-start gap-2">
          <History className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
          <span className="text-gray-700">销毁记录全量留痕，管理后台只读审计；实物出库请走解质押路径</span>
        </div>
      </div>

      {/* 可销毁代币 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">未质押代币（可销毁，{burnable.length}）</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : burnable.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <p className="text-sm text-gray-400">暂无可销毁的未质押代币</p>
              <p className="text-xs text-gray-400">铸币交付后即可销毁；或先在 <Link href="/issuer/warehouse/pledge-pool" className="text-emerald-700 underline underline-offset-2">汇银质押池</Link> 解质押</p>
            </div>
          ) : (
            burnable.map(({ receipt, state }) => (
              <div key={receipt.id} className="border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-gray-900">{receipt.name}</span>
                    <span className="text-xs text-gray-400 font-mono">{receipt.receiptNo}</span>
                    <Badge variant="outline" className="text-[11px]">{PLEDGE_STATUS_LABELS[state.pledgeStatus]}</Badge>
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    仓单价值 {formatReceiptValue(receipt.totalValue)} · 1 仓单 = 1 代币
                    {state.pledgeStatus === 'redeemed' || state.pledgeStatus === 'partially_redeemed' ? ' · 已解押（货权已释放）' : ' · 从未质押'}
                  </div>
                </div>
                <Button size="sm" variant="destructive" onClick={() => { setSelectedReceiptId(receipt.id); setBurnShare('100'); setBurnDialogOpen(true); }}>
                  <Flame className="h-3.5 w-3.5 mr-1" /> 销毁代币
                  <ChevronRight className="h-3.5 w-3.5 ml-1" />
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* 销毁记录 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">销毁记录（{burnRecords.length}）</CardTitle>
        </CardHeader>
        <CardContent>
          {burnRecords.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-8">暂无销毁记录</p>
          ) : (
            <div className="space-y-2">
              {burnRecords.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border border-gray-100 rounded-lg p-3 text-sm">
                  <span className="font-medium text-gray-800">{r.receiptName}</span>
                  <Badge className={r.burnedBy === 'huiyin' ? 'bg-purple-100 text-purple-800 hover:bg-purple-100' : 'bg-red-100 text-red-800 hover:bg-red-100'}>
                    {r.burnedBy === 'huiyin' ? '汇银到期处置销毁' : '发行方主动销毁'}
                  </Badge>
                  <span className="text-gray-600">销毁 {r.burnedShare}% 份额</span>
                  <span className="text-xs text-gray-400 font-mono">{r.burnTxHash.slice(0, 16)}…</span>
                  <span className="text-xs text-gray-400 ml-auto">{new Date(r.burnedAt).toLocaleString('zh-CN')}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 销毁确认 Dialog */}
      <Dialog open={burnDialogOpen} onOpenChange={setBurnDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-red-600" />
              代币销毁（Burn）
            </DialogTitle>
            <DialogDescription>
              销毁为商家主动消灭代币，永久生效且不可撤销；无需审批，钱包签名即执行。
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-red-200 bg-red-50 rounded-lg p-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">{selected.receipt.name}</span>
                  <span className="font-bold text-red-700">{formatReceiptValue(selected.receipt.totalValue)}</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>销毁代币份额（%）</Label>
                <Input type="number" min={1} max={100} value={burnShare} onChange={(e) => setBurnShare(e.target.value)} />
                <p className="text-xs text-gray-400">支持部分销毁；质押中的代币须先在汇银质押池解质押</p>
              </div>
              <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-600">
                销毁不触发仓库动作（货权已在解质押时释放或归属发行方）；代币永久消失、退出流通（生态内循环）。
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setBurnDialogOpen(false)}>取消</Button>
            <Button variant="destructive" onClick={handleBurn} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Flame className="h-4 w-4 mr-1" />}
              钱包签名并销毁
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
