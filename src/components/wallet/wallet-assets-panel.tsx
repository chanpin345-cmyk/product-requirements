'use client';

import { useEffect, useState } from 'react';
import { Coins } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getMpcWalletAccount, useMpcWalletSignal, type WalletAccountKind } from '@/lib/mpc-wallet';

/**
 * 资产面板（共享组件）：代币资产列表（V9.3 资产行可点击进详情）。
 */
export function WalletAssetsPanel({ account, onAssetClick }: { account: WalletAccountKind; onAssetClick?: (symbol: string) => void }) {
  useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const acct = mounted ? getMpcWalletAccount(account) : null;

  if (!acct) return <p className="text-center text-sm text-gray-400 py-10">钱包未激活</p>;

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-1.5">
            <Coins className="h-4 w-4" /> 代币资产
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {/* V9.111 修订五：资产列表仅展示稳定币（USDC/HKDAP/USDT）——仓单代币/债权凭证（WHR/DC-）不入列表，凭证在托管持仓与质押借款页查看 */}
          {acct.assets.filter((a) => !/^(WHR|DC-)/.test(a.symbol)).map((a) => (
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
              </div>
              <div className="text-right shrink-0">
                <div className="font-bold text-gray-900">{a.balance.toLocaleString()}</div>
                <div className="text-[11px] text-gray-400">添加于 {new Date(a.addedAt).toLocaleDateString('zh-CN')}</div>
              </div>
            </button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
