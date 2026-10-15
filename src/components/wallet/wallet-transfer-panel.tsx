'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { getMpcWalletAccount, walletTransfer, type WalletAccountKind } from '@/lib/mpc-wallet';

/**
 * 转账 + 收款面板（共享组件）：mode=transfer 转账表单；mode=receive 收款地址卡。
 */
export function WalletTransferPanel({ account, mode = 'transfer' }: {
  account: WalletAccountKind;
  mode?: 'transfer' | 'receive';
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const acct = mounted ? getMpcWalletAccount(account) : null;
  const [assetSymbol, setAssetSymbol] = useState('HKDAP');
  const [toAddress, setToAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!acct) return <p className="text-center text-sm text-gray-400 py-10">钱包未激活</p>;

  const handleTransfer = async () => {
    setError(null);
    if (!toAddress.trim()) { setError('请输入收款地址'); return; }
    const amountNum = Number(amount);
    if (!amountNum || amountNum <= 0) { setError('请输入有效的转账金额'); return; }
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const result = walletTransfer(account, { toAddress, toLabel: resolveContactLabel(toAddress), symbol: assetSymbol, amount: amountNum, note });
      if (!result.success) { setError(result.message || '转账失败'); return; }
      toast.success(`转账成功 · TxHash ${result.account?.transfers[0]?.txHash.slice(0, 14)}…`);
      setToAddress('');
      setAmount('');
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };

  /** 联系人快选回显标签 */
  const resolveContactLabel = (addr: string) => {
    const hit = acct.contacts.find((c) => c.address === addr.trim());
    return hit?.name;
  };

  if (mode === 'receive') {
    return (
      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">收款地址（MPC 托管）</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 space-y-2">
              <div className="text-xs text-gray-600">你的 MPC 托管地址（转出方扫描或复制使用）：</div>
              <CopyableValue value={acct.mpcAddress} label="收款地址" className="text-sm" />
              <p className="text-xs text-gray-500">向对方出示该地址即可收款；入账后「记录」页可查。</p>
            </div>
            <p className="text-xs text-gray-400">演示环境：入账由质押链路自动触发（放款/解押返还）。</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">发起转账</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {error && <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</div>}
          <div className="space-y-1.5">
            <Label>转出资产</Label>
            <div className="flex flex-wrap gap-1.5">
              {acct.assets.map((a) => (
                <button
                  key={a.symbol}
                  type="button"
                  className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${assetSymbol === a.symbol ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white border-gray-200 text-gray-600 hover:border-emerald-300'}`}
                  onClick={() => setAssetSymbol(a.symbol)}
                >
                  {a.symbol} · {a.balance.toLocaleString()}
            </button>
              ))}
            </div>
            <p className="text-xs text-gray-400">转出资产（余额实时显示，转账成功即扣减）</p>
          </div>
          <div className="space-y-1.5">
            <Label>收款地址 <span className="text-red-500">*</span></Label>
            <Input value={toAddress} onChange={(e) => setToAddress(e.target.value)} placeholder="0x…" className="font-mono" />
            {acct.contacts.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-gray-400">联系人快选：</span>
                {acct.contacts.map((c) => (
                  <button key={c.id} type="button" className="text-[11px] px-1.5 py-0.5 rounded bg-gray-100 hover:bg-gray-200 text-gray-600" onClick={() => setToAddress(c.address)}>
                    {c.name}
                    {c.system && <Badge className="ml-1 bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[9px] px-1 py-0">默认</Badge>}
                  </button>
                ))}
                <ArrowRight className="h-3 w-3 text-gray-300" />
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>转账金额 <span className="text-red-500">*</span></Label>
            <Input type="number" min={0} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
          </div>
          <div className="space-y-1.5">
            <Label>备注（选填）</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="备注（选填）" />
          </div>
          <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleTransfer} disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}
            确认转账
          </Button>
        </CardContent>
        </Card>
    </div>
  );
}
