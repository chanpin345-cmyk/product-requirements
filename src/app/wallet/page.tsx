'use client';

import { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { useMpcWalletSignal } from '@/lib/mpc-wallet';
import { WalletDashboard } from '@/components/wallet/wallet-dashboard';
import { getWalletConsoleAccount } from '@/lib/wallet-console-auth';

/**
 * Starrysea 钱包后台 · 钱包总览（V9.23）
 * 独立门户 /wallet：纯钱包模块（与发行方 /issuer/warehouse/wallet、汇银 /scf/wallet 同款功能），
 * 账户为独立的「Starrysea 平台钱包」——未激活 → 激活向导（创建/恢复，含「钱包创建中」加载态）；
 * 已激活 → 资产/转账/收款/记录/联系人/安全 六 Tab。
 */
export default function WalletConsolePage() {
  useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  const [boundEmail, setBoundEmail] = useState('');
  useEffect(() => {
    setMounted(true);
    setBoundEmail(getWalletConsoleAccount().username);
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
        <Wallet className="h-6 w-6 text-sky-600" />
        钱包总览
      </h1>
      {mounted && <WalletDashboard account="starrysea" accountLabel="Starrysea 平台钱包" boundEmail={boundEmail} />}
    </div>
  );
}
