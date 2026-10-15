'use client';

import { useEffect, useState } from 'react';
import { Coins, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { addWalletAsset, getMpcWalletAccount, useMpcWalletSignal, type WalletAccountKind } from '@/lib/mpc-wallet';

/**
 * 资产面板（共享组件）：资产列表（V9.3 资产行可点击进详情）+ 添加代币资产弹窗。
 */
export function WalletAssetsPanel({ account, onAssetClick }: { account: WalletAccountKind; onAssetClick?: (symbol: string) => void }) {
  useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const acct = mounted ? getMpcWalletAccount(account) : null;
  const [addOpen, setAddOpen] = useState(false);
  const [symbol, setSymbol] = useState('');
  const [contract, setContract] = useState('');
  const [chain, setChain] = useState('starrysea');
  const [error, setError] = useState<string | null>(null);

  if (!acct) return <p className="text-center text-sm text-gray-400 py-10">钱包未激活</p>;

  const handleAdd = () => {
    setError(null);
    const result = addWalletAsset(account, { symbol, contractAddress: contract, chain });
    if (!result.success) { setError(result.message || '添加失败'); return; }
    toast.success(`代币资产 ${symbol.trim().toUpperCase()} 已添加`);
    setSymbol('');
    setContract('');
    setChain('starrysea');
    setAddOpen(false);
  };

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-1.5"><Coins className="h-4 w-4" /> 代币资产</span>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setAddOpen(true)}>
              <Plus className="h-3.5 w-3.5 mr-1" /> 添加代币资产
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {acct.assets.map((a) => (
            <button
              key={a.symbol}
              type="button"
              className={`w-full text-left border rounded-lg p-3 flex items-center justify-between gap-3 transition-colors ${onAssetClick ? 'border-gray-200 hover:border-emerald-300 hover:bg-emerald-50/50 cursor-pointer' : 'border-gray-200'}`}
              onClick={onAssetClick ? () => onAssetClick(a.symbol) : undefined}
            >
              <div>
                <div className="flex items-center gap-2">
                  <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">{a.symbol}</Badge>
                  <span className="text-xs text-gray-500">链 {a.chain}</span>
                </div>
                <div className="text-[11px] text-gray-400 font-mono mt-1 break-all">{a.contractAddress}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-bold text-gray-900">{a.balance.toLocaleString()}</div>
                <div className="text-[11px] text-gray-400">添加于 {new Date(a.addedAt).toLocaleDateString('zh-CN')}</div>
              </div>
            </button>
          ))}
        </CardContent>
      </Card>

      {/* 添加代币资产弹窗 */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>添加代币资产</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</div>}
            <div className="space-y-1.5">
              <Label>代币符号 <span className="text-red-500">*</span></Label>
              <Input value={symbol} onChange={(e) => setSymbol(e.target.value)} placeholder="如 WHR001" />
            </div>
            <div className="space-y-1.5">
              <Label>代币合约地址 <span className="text-red-500">*</span></Label>
              <Input value={contract} onChange={(e) => setContract(e.target.value)} placeholder="0x…" className="font-mono" />
            </div>
            <div className="space-y-1.5">
              <Label>链（默认 starrysea）</Label>
              <Input value={chain} onChange={(e) => setChain(e.target.value)} />
            </div>
            <p className="text-xs text-gray-400">添加后初始余额 0，入账自动累加。</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleAdd}>确认添加</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
