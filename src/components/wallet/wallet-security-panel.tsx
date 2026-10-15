'use client';

import { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { getMpcWalletAccount, requestWalletVerificationCode, updateWalletEmail, updateWalletPaymentPassword, useMpcWalletSignal, validateWalletVerificationCode, type WalletAccountKind } from '@/lib/mpc-wallet';

/**
 * 安全面板（共享组件）：修改支付密码 + 更换邮箱 + 账户信息展示。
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
  const [emailOpen, setEmailOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [issuedCode, setIssuedCode] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const handleSendEmailCode = async () => {
    setError(null);
    const normalized = newEmail.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) { setError('请输入有效的新邮箱地址'); return; }
    setSendingCode(true);
    try {
      await new Promise((r) => setTimeout(r, 400));
      const result = requestWalletVerificationCode(account, normalized);
      if (!result.success) { setError(result.message); return; }
      setIssuedCode(result.code || '');
      setEmailCode(result.code || '');
    } finally {
      setSendingCode(false);
    }
  };

  const handleUpdateEmail = () => {
    setError(null);
    const normalized = newEmail.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) { setError('请输入有效的新邮箱地址'); return; }
    const check = validateWalletVerificationCode(account, normalized, emailCode);
    if (!check.valid) { setError(check.message); return; }
    const result = updateWalletEmail(account, normalized);
    if (!result) { setError('更换邮箱失败'); return; }
    toast.success(`绑定邮箱已更换为 ${normalized}`);
    setEmailOpen(false);
    setNewEmail('');
    setEmailCode('');
    setIssuedCode('');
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
            <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">MPC 地址</span><CopyableValue value={acct.mpcAddress} label="MPC 地址" className="justify-end text-right text-xs" nowrap /></div>
            <div className="flex justify-between"><span className="text-gray-500">激活时间</span><span className="text-xs">{new Date(acct.activatedAt).toLocaleString('zh-CN')}</span></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => { setPwOpen(true); setError(null); }}>
              <KeyRound className="h-3.5 w-3.5 mr-1" /> 修改支付密码
            </Button>
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => { setEmailOpen(true); setError(null); }}>
              <Mail className="h-3.5 w-3.5 mr-1" /> 更换邮箱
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
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPwOpen(false)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleUpdatePw}>确认修改</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 更换邮箱弹窗 */}
      <Dialog open={emailOpen} onOpenChange={setEmailOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>更换绑定邮箱</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {error && <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</div>}
            <div className="space-y-1.5">
              <Label>新邮箱地址</Label>
              <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="如 new@company.com" />
            </div>
            <div className="space-y-1.5">
              <Label>邮箱验证码</Label>
              <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
                <Input value={emailCode} onChange={(e) => setEmailCode(e.target.value)} placeholder="输入6位验证码" className="font-mono" />
                <Button variant="outline" onClick={handleSendEmailCode} disabled={sendingCode}>
                  {sendingCode ? <Loader2 className="h-4 w-4 animate-spin" /> : '发送验证码'}
                </Button>
              </div>
              {issuedCode && (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">验证码：<span className="font-mono font-semibold">{issuedCode}</span>（演示环境回显）</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmailOpen(false)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleUpdateEmail}>确认更换</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
