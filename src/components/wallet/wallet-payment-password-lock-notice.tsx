'use client';

import { Lock } from 'lucide-react';
import { getPaymentPasswordLockMessage, getPaymentPasswordLockState, useMpcWalletSignal, type WalletAccountKind } from '@/lib/mpc-wallet';

/**
 * 支付密码锁定状态（V9.23）：订阅钱包信号——写入锁定时间 / 锁定到期时自动重渲染。
 * 供凭据弹窗置灰确认按钮与展示锁定文案。
 */
export function usePaymentPasswordLock(account: WalletAccountKind): { locked: boolean; message: string | null } {
  useMpcWalletSignal();
  return {
    locked: getPaymentPasswordLockState(account).locked,
    message: getPaymentPasswordLockMessage(account),
  };
}

/** 支付密码锁定提示红条（V9.23）：未锁定时渲染 null */
export function WalletPaymentPasswordLockNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700 flex items-start gap-2">
      <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  );
}
