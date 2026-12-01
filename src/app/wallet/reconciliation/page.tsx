'use client';

import { useEffect, useState } from 'react';
import { Scale } from 'lucide-react';
import { useMpcWalletSignal } from '@/lib/mpc-wallet';
import { getWalletConsoleAccount } from '@/lib/wallet-console-auth';
import { WalletReconciliationPanel } from '@/components/wallet/wallet-reconciliation-panel';

/**
 * Starrysea 钱包后台 · 财务对账（V9.146）
 * 独立页（与钱包总览平行的顶级菜单项）——对账与业务相关单独出来，钱包组件（WalletDashboard）只放通用基础功能。
 * 财务后台口径：链上交易记录 + 复式记账核对（含 Gas 费）；界面给会计尽量简洁。
 */
export default function WalletReconciliationPage() {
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
        <Scale className="h-6 w-6 text-sky-600" />
        财务对账
      </h1>
      {mounted && <WalletReconciliationPanel account="starrysea" />}
    </div>
  );
}
