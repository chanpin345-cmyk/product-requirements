'use client';

import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, History } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getMpcWalletAccount, useMpcWalletSignal, type WalletAccountKind, type WalletTransferRecord } from '@/lib/mpc-wallet';
import { WalletTransferDetailDialog } from './wallet-transfer-detail-dialog';

/**
 * 转账/收款记录面板（共享组件）：双 Tab 列表 + 行点击详情弹窗。
 * 详情弹窗结构参考转账详情页 /transfer/[id]（V9.26）。
 */
export function WalletRecordsPanel({ account }: { account: WalletAccountKind }) {
  useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const acct = mounted ? getMpcWalletAccount(account) : null;
  const [direction, setDirection] = useState<'all' | 'in' | 'out'>('all');
  const [detail, setDetail] = useState<WalletTransferRecord | null>(null);

  if (!acct) return <p className="text-center text-sm text-gray-400 py-10">钱包未激活</p>;

  const records = acct.transfers.filter((r) => direction === 'all' || r.direction === direction);
  const inCount = acct.transfers.filter((r) => r.direction === 'in').length;
  const outCount = acct.transfers.filter((r) => r.direction === 'out').length;

  const chips: Array<{ key: 'all' | 'in' | 'out'; label: string }> = [
    { key: 'all', label: `全部 ${acct.transfers.length}` },
    { key: 'in', label: `收款 ${inCount}` },
    { key: 'out', label: `转账 ${outCount}` },
  ];

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-1.5"><History className="h-4 w-4" /> 转账/收款记录</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <button
                key={c.key}
                type="button"
                className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${direction === c.key ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white border-gray-200 text-gray-600 hover:border-emerald-300'}`}
                onClick={() => setDirection(c.key)}
              >
                {c.label}
              </button>
            ))}
          </div>
          {records.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-8">暂无记录</p>
          ) : (
            <div className="space-y-2">
              {records.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="w-full text-left border border-gray-200 rounded-lg p-3 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors"
                  onClick={() => setDetail(r)}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={r.direction === 'in' ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100' : 'bg-blue-100 text-blue-800 hover:bg-blue-100'}>
                      {r.direction === 'in' ? <><ArrowDownLeft className="h-3 w-3" /> 收款</> : <><ArrowUpRight className="h-3 w-3" /> 转账</>}
                    </Badge>
                    <span className="text-sm font-medium text-gray-800">{r.symbol} {r.amount.toLocaleString()}</span>
                    <span className="text-xs text-gray-500 truncate max-w-[40%] font-mono">{r.counterpartyLabel || r.counterpartyAddress}</span>
                    <span className="text-xs text-gray-400 ml-auto">{new Date(r.at).toLocaleString('zh-CN')}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 记录详情弹窗（结构参考转账详情页 V9.26） */}
      <WalletTransferDetailDialog record={detail} account={account} onClose={() => setDetail(null)} />
    </div>
  );
}
