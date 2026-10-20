'use client';

import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { getMpcWalletAccount, updateWalletPaymentPassword, useMpcWalletSignal, type WalletAccountKind } from '@/lib/mpc-wallet';
import { WalletPaymentPasswordLockNotice, usePaymentPasswordLock } from '@/components/wallet/wallet-payment-password-lock-notice';

/**
 * 安全面板（共享组件）：修改支付密码 + 账户信息展示。
 * V9.22：下线「更换邮箱」（绑定邮箱在激活时确定，开通后不再自助改绑）。
 */
export function WalletSecurityPanel({ account, accountLabel }: { account: WalletAccountKind; accountLabel: string }) {
  useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const acct = mounted ? getMpcWalletAccount(account) : null;
  const [pwOpen, setPwOpen] = useState(false);
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** V9.23：支付密码锁定态——锁定期内禁用修改（旧密码校验同样计入失败次数） */
  const { locked: payPasswordLocked, message: payPasswordLockMessage } = usePaymentPasswordLock(account);

  if (!acct) return <p className="text-center text-sm text-gray-400 py-10">钱包未激活</p>;

  const handleUpdatePw = () => {
    setError(null);
    if (newPw !== confirmPw) { setError('两次输入的新密码不一致'); return; }
    const result = updateWalletPaymentPassword(account, oldPw, newPw);
    if (!result.success) { setError(result.message || '修改失败'); return; }
    toast.success('支付密码已更新');
    setPwOpen(false);
    setOldPw('');
    setNewPw('');
    setConfirmPw('');
  };

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" /> 安全设置</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 space-y-1.5 text-sm">
            <div className="flex justify-between"><span className="text-gray-500">账户</span><span className="font-medium">{accountLabel}</span></div>
            <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">绑定邮箱</span><span className="font-medium text-xs text-right break-all">{acct.email}</span></div>
            <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">钱包地址</span><CopyableValue value={acct.mpcAddress} label="钱包地址" className="justify-end text-right text-xs" nowrap /></div>
            <div className="flex justify-between"><span className="text-gray-500">激活时间</span><span className="text-xs">{new Date(acct.activatedAt).toLocaleString('zh-CN')}</span></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => { setPwOpen(true); setError(null); }}>
              <KeyRound className="h-3.5 w-3.5 mr-1" /> 修改支付密码
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 修改支付密码弹窗 */}
      <Dialog open={pwOpen} onOpenChange={setPwOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>修改支付密码</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</div>}
            <div className="space-y-1.5">
              <Label>当前支付密码</Label>
              <div className="relative">
                <Input type={showPw ? 'text' : 'password'} maxLength={6} inputMode="numeric" value={oldPw} onChange={(e) => setOldPw(e.target.value.replace(/\D/g, ''))} className="font-mono tracking-widest" placeholder="6 位数字" />
                <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setShowPw((v) => !v)}>
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>新支付密码（6 位纯数字）</Label>
              <Input type="password" maxLength={6} inputMode="numeric" value={newPw} onChange={(e) => setNewPw(e.target.value.replace(/\D/g, ''))} className="font-mono tracking-widest" placeholder="6 位数字" />
            </div>
            <div className="space-y-1.5">
              <Label>确认新支付密码</Label>
              <Input type="password" maxLength={6} inputMode="numeric" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value.replace(/\D/g, ''))} className="font-mono tracking-widest" placeholder="再次输入 6 位数字" />
            </div>
            {/* V9.23：支付密码连续错误达上限后的锁定提示 */}
            <WalletPaymentPasswordLockNotice message={payPasswordLockMessage} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPwOpen(false)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleUpdatePw} disabled={payPasswordLocked} title={payPasswordLocked ? payPasswordLockMessage || undefined : undefined}>确认修改</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
