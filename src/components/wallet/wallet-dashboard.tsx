'use client';

import { useEffect, useState } from 'react';
import { Wallet, Coins, ArrowLeftRight, Download, History, Users, ShieldCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getMpcWalletAccount, useMpcWalletSignal, type WalletAccountKind } from '@/lib/mpc-wallet';
import { WalletActivationPanel } from './wallet-activation-panel';
import { WalletTransferPanel } from './wallet-transfer-panel';
import { WalletRecordsPanel } from './wallet-records-panel';
import { WalletAssetsPanel } from './wallet-assets-panel';
import { WalletContactsPanel } from './wallet-contacts-panel';
import { WalletSecurityPanel } from './wallet-security-panel';

/**
 * MPC 钱包仪表盘（共享壳组件，商户/汇银双账户复用）：
 * 未激活 → 激活向导；已激活 → 资产汇总卡 + 六功能 Tab。
 */
export function WalletDashboard({ account, accountLabel }: {
  account: WalletAccountKind;
  accountLabel: string;
}) {
  useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const walletAccount = mounted ? getMpcWalletAccount(account) : null;

  if (!walletAccount) {
    return <WalletActivationPanel account={account} accountLabel={accountLabel} />;
  }

  const totalHkdap = walletAccount.assets.find((a) => a.symbol === 'HKDAP')?.balance ?? 0;

  return (
    <div className="space-y-4">
      {/* 资产汇总卡 */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <div className="font-semibold text-gray-900 flex items-center gap-2">
                  {accountLabel}
                  <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 text-[10px]">MPC 托管 · 已激活</Badge>
                </div>
                <div className="text-xs text-gray-500 mt-0.5">MPC 托管地址：<span className="font-mono">{walletAccount.mpcAddress}</span></div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-gray-400">HKDAP 余额</div>
                <div className="text-xl font-bold text-emerald-700">{totalHkdap.toLocaleString()}</div>
              </div>
            </div>
          </div>
          {/* 各资产行 */}
          {walletAccount.assets.length > 1 && (
            <div className="flex flex-wrap gap-2 pt-1 border-t border-gray-100">
              {walletAccount.assets.map((a) => (
                <Badge key={a.symbol} variant="outline" className="text-[11px] font-normal">
                  {a.symbol} · {a.balance.toLocaleString()}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 六功能 Tab */}
      <Tabs defaultValue="assets" className="w-full">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="assets" className="gap-1 text-xs"><Coins className="h-3.5 w-3.5" />资产</TabsTrigger>
          <TabsTrigger value="transfer" className="gap-1 text-xs"><ArrowLeftRight className="h-3.5 w-3.5" />转账</TabsTrigger>
          <TabsTrigger value="receive" className="gap-1 text-xs"><Download className="h-3.5 w-3.5" />收款</TabsTrigger>
          <TabsTrigger value="records" className="gap-1 text-xs"><History className="h-3.5 w-3.5" />记录</TabsTrigger>
          <TabsTrigger value="contacts" className="gap-1 text-xs"><Users className="h-3.5 w-3.5" />联系人</TabsTrigger>
          <TabsTrigger value="security" className="gap-1 text-xs"><ShieldCheck className="h-3.5 w-3.5" />安全</TabsTrigger>
        </TabsList>
        <TabsContent value="assets"><WalletAssetsPanel account={account} /></TabsContent>
        <TabsContent value="transfer"><WalletTransferPanel account={account} /></TabsContent>
        <TabsContent value="receive"><WalletTransferPanel account={account} mode="receive" /></TabsContent>
        <TabsContent value="records"><WalletRecordsPanel account={account} /></TabsContent>
        <TabsContent value="contacts"><WalletContactsPanel account={account} /></TabsContent>
        <TabsContent value="security"><WalletSecurityPanel account={account} accountLabel={accountLabel} /></TabsContent>
      </Tabs>
    </div>
  );
}
