'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Flame, Loader2, ShieldCheck, History, FileWarning, Calculator } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getAllReceiptsWithState, burnTokens, useWarehouseTokenizationSignal, PLEDGE_STATUS_LABELS,
  type ItemSelection,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue, formatTokenAmount, getUnitValueShare, type WarehouseReceipt } from '@/lib/warehouse-receipts';

/** 品类选择行草稿 */
interface SelectionDraft {
  itemName: string;
  checked: boolean;
  quantity: string;
}

function buildSelections(receipt: WarehouseReceipt, drafts: SelectionDraft[]): ItemSelection[] {
  return drafts
    .filter((d) => d.checked)
    .map((d) => {
      const item = receipt.items.find((i) => i.itemName === d.itemName)!;
      const qty = Math.min(Number(d.quantity) || 0, item.quantity);
      const unitValueShare = getUnitValueShare(item);
      return {
        itemName: item.itemName,
        spec: item.spec,
        expiryDate: item.expiryDate,
        quantity: qty,
        unit: item.unit,
        unitValueShare,
        valueShare: Number((unitValueShare * qty).toFixed(4)),
      };
    })
    .filter((s) => s.quantity > 0);
}

/**
 * 代币销毁（发行方门户 · 独立页面，与质押/解质押入口分离）
 * 按品类+数量选择 → 价值占比自动映射代币数量 → 钱包签名销毁。
 * 所有未质押的代币均可销毁（含从未质押与已解押）· 无需审批 · 不触发仓库动作
 */
export default function TokenBurnPage() {
  useWarehouseTokenizationSignal();
  const [mounted, setMounted] = useState(false);
  const [burnDialogOpen, setBurnDialogOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [burnDrafts, setBurnDrafts] = useState<SelectionDraft[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => setMounted(true), []);

  const receipts = useMemo(() => (mounted ? getAllReceiptsWithState() : []), [mounted]);
  const burnable = receipts.filter(({ state }) =>
    state.alternativeListingStatus === 'delivered_to_issuer'
    && ['available', 'redeemed', 'partially_redeemed', 're_pledged'].includes(state.pledgeStatus),
  );
  const selected = useMemo(() => burnable.find((r) => r.receipt.id === selectedReceiptId) || null, [burnable, selectedReceiptId]);

  const burnRecords = useMemo(
    () => receipts.flatMap(({ receipt, state }) => state.burnHistory.map((b) => ({ ...b, receiptName: receipt.name }))),
    [receipts],
  );

  const openBurnDialog = (receiptId: string) => {
    const target = burnable.find((r) => r.receipt.id === receiptId);
    if (!target) return;
    setSelectedReceiptId(receiptId);
    setBurnDrafts(target.receipt.items.map((i) => ({ itemName: i.itemName, checked: true, quantity: String(i.quantity) })));
    setBurnDialogOpen(true);
  };

  const handleBurn = async () => {
    if (!selectedReceiptId || !selected) return;
    const selections = buildSelections(selected.receipt, burnDrafts);
    if (selections.length === 0) {
      toast.error('请至少勾选一个货物品类并输入数量');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 700));
      const timestamp = Date.now();
      const txHash = `0x${timestamp.toString(16).padStart(8, '0')}...burn`;
      burnTokens(selectedReceiptId, selections, txHash);
      const totalShare = selections.reduce((s, x) => s + x.valueShare, 0);
      toast.success('代币销毁完成（链上已生效）', {
        description: `销毁 ${selections.length} 个品类 · 价值占比 ${totalShare.toFixed(4)}% · 对应 ${formatTokenAmount(totalShare / 100)} 个代币 · TxHash ${txHash.slice(0, 14)}…`,
      });
      setBurnDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const currentSelections = selected ? buildSelections(selected.receipt, burnDrafts) : [];
  const currentTotalShare = currentSelections.reduce((s, x) => s + x.valueShare, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Flame className="h-6 w-6 text-red-600" />
          代币销毁
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          独立销毁入口 · 选择货物品类与数量，系统按<b>价值占比</b>自动计算销毁代币数量 · 所有未质押的代币均可销毁 · 无需审批 · 不触发仓库动作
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
          <span className="text-gray-700">销毁记录全量留痕（含品类明细与占比），管理后台只读审计</span>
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
                    仓单价值 {formatReceiptValue(receipt.totalValue)} · 1 仓单 = 1 代币 · 各品类占比铸币时核定不变
                    {state.pledgeStatus === 'redeemed' || state.pledgeStatus === 'partially_redeemed' ? ' · 已解押（货权已释放）' : ' · 从未质押'}
                  </div>
                </div>
                <Button size="sm" variant="destructive" onClick={() => openBurnDialog(receipt.id)}>
                  <Flame className="h-3.5 w-3.5 mr-1" /> 按品类销毁代币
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
                <div key={r.id} className="border border-gray-100 rounded-lg p-3 text-sm space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="font-medium text-gray-800">{r.receiptName}</span>
                    <Badge className={r.burnedBy === 'huiyin' ? 'bg-purple-100 text-purple-800 hover:bg-purple-100' : 'bg-red-100 text-red-800 hover:bg-red-100'}>
                      {r.burnedBy === 'huiyin' ? '汇银到期处置销毁' : '发行方主动销毁'}
                    </Badge>
                    <span className="text-gray-600">销毁代币 <b>{formatTokenAmount(r.burnedTokenAmount)} 个</b>（占比 {r.burnedValueShare.toFixed(4)}%）</span>
                    <span className="text-xs text-gray-400 font-mono">{r.burnTxHash.slice(0, 16)}…</span>
                    <span className="text-xs text-gray-400 ml-auto">{new Date(r.burnedAt).toLocaleString('zh-CN')}</span>
                  </div>
                  {r.burnedItems?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {r.burnedItems.map((bi) => (
                        <span key={bi.itemName} className="text-[11px] bg-gray-50 border border-gray-200 rounded-full px-2 py-0.5 text-gray-600">
                          {bi.itemName} × {bi.quantity}{bi.unit}（{bi.valueShare.toFixed(4)}%）
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 销毁确认 Dialog：品类选择 → 自动计算 → 签名销毁 */}
      <Dialog open={burnDialogOpen} onOpenChange={setBurnDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-red-600" />
              代币销毁（Burn）· 按品类选择
            </DialogTitle>
            <DialogDescription>
              勾选要销毁的货物品类并输入数量 → 系统按价值占比自动计算销毁代币数量 → 钱包签名即执行（无需审批）
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="overflow-x-auto rounded-lg border border-gray-200">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-left text-xs text-gray-500">
                      <th className="px-3 py-2 font-medium w-10">选</th>
                      <th className="px-3 py-2 font-medium">项目目录</th>
                      <th className="px-3 py-2 font-medium">效期</th>
                      <th className="px-3 py-2 font-medium text-right">总量</th>
                      <th className="px-3 py-2 font-medium w-32">销毁数量</th>
                      <th className="px-3 py-2 font-medium text-right">本行占比</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.receipt.items.map((item) => {
                      const draft = burnDrafts.find((d) => d.itemName === item.itemName)!;
                      const unitShare = getUnitValueShare(item);
                      const qty = draft.checked ? Math.min(Number(draft.quantity) || 0, item.quantity) : 0;
                      return (
                        <tr key={item.itemName} className={`border-b border-gray-50 last:border-0 ${draft.checked ? 'bg-red-50/40' : ''}`}>
                          <td className="px-3 py-2.5">
                            <Checkbox
                              checked={draft.checked}
                              onCheckedChange={(v) => setBurnDrafts(burnDrafts.map((d) => d.itemName === item.itemName ? { ...d, checked: v === true, quantity: v ? String(item.quantity) : d.quantity } : d))}
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="text-gray-800">{item.itemName}</div>
                            <div className="text-[11px] text-gray-400">{item.spec} · 占比 {item.valueShare}%</div>
                          </td>
                          <td className="px-3 py-2.5 text-gray-500 text-xs">{item.expiryDate}</td>
                          <td className="px-3 py-2.5 text-right text-gray-500">{item.quantity} {item.unit}</td>
                          <td className="px-3 py-2.5">
                            <Input
                              type="number" min={0} max={item.quantity}
                              value={draft.checked ? draft.quantity : ''}
                              disabled={!draft.checked}
                              onChange={(e) => setBurnDrafts(burnDrafts.map((d) => d.itemName === item.itemName ? { ...d, quantity: e.target.value } : d))}
                              className="h-8 text-sm"
                            />
                          </td>
                          <td className="px-3 py-2.5 text-right font-medium text-red-600">{draft.checked ? `${(unitShare * qty).toFixed(4)}%` : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* 汇总计算条 */}
              <div className="rounded-lg bg-red-50 border border-red-200 p-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                <div className="flex items-center gap-1.5 text-sm">
                  <Calculator className="h-4 w-4 text-red-500" />
                  <span className="text-gray-600">系统自动计算：</span>
                </div>
                <div>
                  <span className="text-xs text-gray-500">价值占比合计</span>
                  <div className="font-bold text-gray-900 text-lg leading-tight">{currentTotalShare.toFixed(4)}%</div>
                </div>
                <div className="h-8 w-px bg-red-200" />
                <div>
                  <span className="text-xs text-gray-500">销毁代币数量</span>
                  <div className="font-bold text-red-700 text-lg leading-tight">{formatTokenAmount(currentTotalShare / 100)} 个</div>
                </div>
                <p className="text-[11px] text-gray-400 basis-full">销毁不触发仓库动作（货权已在解质押时释放或归属发行方）；支持小数代币份额</p>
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
