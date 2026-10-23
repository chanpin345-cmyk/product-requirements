'use client';

import { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { useMpcWalletSignal } from '@/lib/mpc-wallet';
import { WalletDashboard } from '@/components/wallet/wallet-dashboard';
import { useAuth } from '@/contexts/auth-context';

/**
 * 用户钱包 · 发行方门户
 * 未激活 → 激活向导（邮箱 → 验证码 → 绑定 2FA + 钱包口令）；已激活 → 资产/转账/收款/记录/联系人/安全。
 */
export default function IssuerWalletPage() {
  useMpcWalletSignal();
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
        <Wallet className="h-6 w-6 text-emerald-600" />
        用户钱包
      </h1>
      {mounted && <WalletDashboard account="merchant" accountLabel="商户钱包" boundEmail={user?.email || 'wuxi-merchant@huiyin-warehouse.com'} />}
    </div>
  );
}
