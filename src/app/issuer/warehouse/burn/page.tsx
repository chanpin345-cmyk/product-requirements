'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Flame, Loader2, Coins, Building2 } from 'lucide-react';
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
import { recordCustodyInstruction } from '@/lib/custody-ledger';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';
import { hasWarehouseIssuerProfile, useWarehouseIssuerProfileSignal } from '@/lib/warehouse-issuer-profile';
import { WarehouseIssuerProfileDialog } from '@/components/issuer/warehouse-issuer-profile-dialog';

/**
 * 代币销毁（发行方门户 · 独立页面，与质押/解质押入口分离）
 * 直接输入未被质押的代币数量，确认指令后由 RWA 代币托管钱包系统执行销毁——无需录入品类/效期/数量换算、无需连接钱包。
 * 所有未质押的代币均可销毁（含从未质押与已解押）· 无需审批 · 不触发仓库动作
 */
export default function TokenBurnPage() {
  useWarehouseTokenizationSignal();
  const profileSignal = useWarehouseIssuerProfileSignal();
  const [mounted, setMounted] = useState(false);
  /** 企业信息完善状态（联合登录后未完善不可销毁） */
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [profileComplete, setProfileComplete] = useState(true);
  const [burnDialogOpen, setBurnDialogOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [burnAmount, setBurnAmount] = useState('1');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => setMounted(true), []);
  // 企业信息完善状态（同工作台/质押池口径）
  useEffect(() => {
    setProfileComplete(hasWarehouseIssuerProfile());
  }, [profileSignal, mounted]);

  const receipts = useMemo(() => (mounted ? getAllReceiptsWithState() : []), [mounted]);
  const burnable = receipts.filter(({ state }) =>
    state.alternativeListingStatus === 'delivered_to_issuer'
    && ['available', 'redeemed', 'partially_redeemed', 're_pledged'].includes(state.pledgeStatus),
  );
  const selected = useMemo(() => burnable.find((r) => r.receipt.id === selectedReceiptId) || null, [burnable, selectedReceiptId]);

  const burnRecords = useMemo(
    () => receipts.flatMap(({ receipt, state }) => state.burnHistory.map((b) => ({ ...b, receiptNo: receipt.receiptNo }))),
    [receipts],
  );

  /** 计算该仓单当前可销毁的最大代币数量：1 代币 − 当前在押份额（部分解押后按剩余在押扣减） */
  const getBurnableMax = (receiptId: string): number => {
    const entry = receipts.find((r) => r.receipt.id === receiptId);
    if (!entry) return 1;
    const { pledge, pledgeStatus } = entry.state;
    if (!pledge) return 1;
    if (pledgeStatus === 'pledged' || pledgeStatus === 'approved' || pledgeStatus === 'transferred' || pledgeStatus === 'accruing') {
      // 全额在押（尚未解押）
      return Math.max(0, 1 - pledge.tokenAmount);
    }
    if (pledgeStatus === 'partially_redeemed') {
      // 部分解押：剩余在押 = 质押总量 − 已解押量
      const redeemed = entry.state.redemptionHistory.reduce((sum, r) => sum + r.redeemedTokenAmount, 0);
      return Math.max(0, 1 - (pledge.tokenAmount - redeemed));
    }
    return 1;
  };

  const openBurnDialog = (receiptId: string) => {
    // 拦截：未完善企业信息（名称/编码/证照）不可销毁代币
    if (!hasWarehouseIssuerProfile()) {
      setProfileDialogOpen(true);
      toast.warning('请先完善企业信息', {
        description: '需录入企业名称、企业编码（统一社会信用代码）并上传企业证照后，方可销毁代币',
      });
      return;
    }
    setSelectedReceiptId(receiptId);
    setBurnAmount(String(getBurnableMax(receiptId)));
    setBurnDialogOpen(true);
  };

  const handleBurn = async () => {
    if (!selectedReceiptId || !selected) return;
    const amount = Number(burnAmount);
    const max = getBurnableMax(selectedReceiptId);
    if (!amount || amount <= 0) {
      toast.error('请输入有效的销毁代币数量');
      return;
    }
    if (amount > max + 1e-9) {
      toast.error(`销毁数量超出未质押代币余额（最多 ${formatTokenAmount(max)} 个）`);
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 700));
      const timestamp = Date.now();
      const txHash = `0x${timestamp.toString(16).padStart(8, '0')}...burn`;
      burnTokens(selectedReceiptId, amount, txHash);
      recordCustodyInstruction({
        action: '托管指令 · 发行方销毁',
        receiptNo: selected?.receipt.receiptNo || '—',
        detail: `${amount} 个未质押代币在商家共用地址（A）执行销毁`,
        sourcePortal: '发行方门户',
        confirmedBy: '无锡仓商户',
      });
      toast.success('代币销毁完成（链上已生效）', {
        description: `销毁 ${formatTokenAmount(amount)} 个代币 · 无需审批 · 不触发仓库动作 · TxHash ${txHash.slice(0, 14)}…`,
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
          输入未被质押的代币数量，确认指令后由托管系统执行销毁
        </p>
      </div>

      {/* 企业信息未完善提示（联合登录后一次性完善，未完善拦截销毁） */}
      {mounted && !profileComplete && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold text-gray-900">完善企业信息</div>
              <div className="text-xs text-gray-600 mt-0.5">
                需先完善企业名称、企业编码（统一社会信用代码）并上传企业证照——未完善前不能销毁代币
              </div>
            </div>
          </div>
          <Button className="bg-amber-600 hover:bg-amber-700 shrink-0" onClick={() => setProfileDialogOpen(true)}>
            <Building2 className="h-4 w-4 mr-1" /> 立即完善
          </Button>
        </div>
      )}

      {/* 企业信息完善弹窗（共用组件） */}
      <WarehouseIssuerProfileDialog open={profileDialogOpen} onOpenChange={setProfileDialogOpen} />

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
            burnable.map(({ receipt, state }) => {
              const max = getBurnableMax(receipt.id);
              return (
                <div key={receipt.id} className="border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-gray-900 font-mono">{receipt.receiptNo}</span>
                      <Badge variant="outline" className="text-[11px]">{PLEDGE_STATUS_LABELS[state.pledgeStatus]}</Badge>
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      仓单价值 {formatReceiptValue(receipt.totalValue)} · 1 仓单 = 1 代币
                      {max < 1 ? ` · 在押 ${formatTokenAmount(1 - max)} 个，未质押余额 ${formatTokenAmount(max)} 个` : ' · 未质押余额 1 个'}
                    </div>
                  </div>
                  <Button size="sm" variant="destructive" onClick={() => openBurnDialog(receipt.id)}>
                    <Flame className="h-3.5 w-3.5 mr-1" /> 销毁代币
                  </Button>
                </div>
              );
            })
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
                <div key={r.id} className="border border-gray-100 rounded-lg p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="font-medium text-gray-800 font-mono text-sm">{r.receiptNo}</span>
                    <Badge className={r.burnedBy === 'huiyin' ? 'bg-purple-100 text-purple-800 hover:bg-purple-100' : 'bg-red-100 text-red-800 hover:bg-red-100'}>
                      {r.burnedBy === 'huiyin' ? '汇银到期处置销毁' : '发行方主动销毁'}
                    </Badge>
                    <span className="text-gray-600">销毁代币 <b>{formatTokenAmount(r.burnedTokenAmount)} 个</b></span>
                    <span className="text-xs text-gray-400 font-mono">{r.burnTxHash.slice(0, 16)}…</span>
                    <span className="text-xs text-gray-400 ml-auto">{new Date(r.burnedAt).toLocaleString('zh-CN')}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 销毁确认 Dialog：输入数量 → 签名销毁 */}
      <Dialog open={burnDialogOpen} onOpenChange={setBurnDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-red-600" />
              代币销毁（Burn）
            </DialogTitle>
            <DialogDescription>
              输入未被质押的代币数量，确认指令后由 RWA 代币托管钱包系统执行销毁（无需审批、无需品类换算、无需连接钱包）。
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-red-200 bg-red-50 rounded-lg p-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600 font-mono text-xs">{selected.receipt.receiptNo}</span>
                  <span className="font-bold text-red-700">{formatReceiptValue(selected.receipt.totalValue)}</span>
                </div>
                <div className="text-[11px] text-gray-500 mt-1">
                  未质押代币余额：<b>{formatTokenAmount(getBurnableMax(selected.receipt.id))} 个</b>（1 仓单 = 1 代币；质押中的代币须先解质押）
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>销毁代币数量</Label>
                <Input
                  type="number"
                  min={0}
                  max={getBurnableMax(selected.receipt.id)}
                  step="0.0001"
                  value={burnAmount}
                  onChange={(e) => setBurnAmount(e.target.value)}
                />
                <p className="text-xs text-gray-400">
                  支持小数（如 0.23 个）；销毁不可撤销，代币永久消失、退出流通（生态内循环）
                </p>
              </div>
              <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-600 flex items-start gap-2">
                <Coins className="h-4 w-4 text-gray-400 mt-0.5 flex-shrink-0" />
                销毁不触发仓库动作（货权已在解质押时释放或归属发行方）；销毁记录含数量与 TxHash，全量留痕可审计。
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setBurnDialogOpen(false)}>取消</Button>
            <Button variant="destructive" onClick={handleBurn} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Flame className="h-4 w-4 mr-1" />}
              确认指令 · 由托管系统销毁
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
