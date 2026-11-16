'use client';

import { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { useMpcWalletSignal } from '@/lib/mpc-wallet';
import { WalletDashboard } from '@/components/wallet/wallet-dashboard';

/**
 * 用户钱包 · 金融机构 SCF 后台
 * 与商户钱包同款功能，账户数据独立；放款弹窗凭据验证取本钱包（邮箱验证码 + 身份验证器验证码）。
 */
export default function ScfWalletPage() {
  useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
        <Wallet className="h-6 w-6 text-indigo-600" />
        用户钱包
      </h1>
      {mounted && <WalletDashboard account="huiyin" accountLabel="金融机构管理员钱包" boundEmail="scf@huiyin-warehouse.com" />}
    </div>
  );
}
