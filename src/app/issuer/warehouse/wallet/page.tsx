'use client';

import { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { useMpcWalletSignal } from '@/lib/mpc-wallet';
import { WalletDashboard } from '@/components/wallet/wallet-dashboard';

/**
 * 用户钱包（MPC）· 发行方门户
 * 未激活 → 激活向导（邮箱 → 验证码 → 支付密码）；已激活 → 资产/转账/收款/记录/联系人/安全。
 */
export default function IssuerWalletPage() {
  useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
        <Wallet className="h-6 w-6 text-emerald-600" />
        用户钱包
      </h1>
      {mounted && <WalletDashboard account="merchant" accountLabel="商户钱包" />}
    </div>
  );
}
