'use client';

import { useEffect, useMemo, useState } from 'react';
import { Copy, KeyRound, ShieldCheck, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import {
  createWalletTwoFaSecret, getMpcWalletAccount, getTwoFaLockMessage, getTwoFaLockState, rebindWalletTwoFa, verifyWalletTwoFaCode, useMpcWalletSignal,
  type WalletAccountKind,
} from '@/lib/mpc-wallet';
import { DEMO_TOTP_CODE } from '@/lib/totp';
import { TotpQrCode } from '@/components/wallet/totp-qr-code';
import { WalletTwoFaLockNotice, useTwoFaLock } from '@/components/wallet/wallet-twofa-lock-notice';

/**
 * 安全面板（共享组件）：2FA 验证器管理 + 账户信息展示。
 * V9.39：原「修改支付密码」下线——支付密码整体替换为 2FA；本面板提供「重新绑定 2FA」：
 * 当前动态码授权 → 新密钥（伪 QR + 手输）→ 新动态码确认，双通过换绑（本地存档 + 保管库同步）。
 * V9.22：下线「更换邮箱」（绑定邮箱在激活时确定，开通后不再自助改绑）。
 */
export function WalletSecurityPanel({ account, accountLabel }: { account: WalletAccountKind; accountLabel: string }) {
  useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const acct = mounted ? getMpcWalletAccount(account) : null;
  const [rebindOpen, setRebindOpen] = useState(false);
  /** 重绑三步：1 当前码授权 → 2 新密钥绑定 → 3 完成 */
  const [rebindStep, setRebindStep] = useState(1);
  const [currentCode, setCurrentCode] = useState('');
  const [newSecret, setNewSecret] = useState('');
  const [newCode, setNewCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** V9.39：2FA 锁定态——锁定期内禁用重绑（当前码校验同样计入失败次数） */
  const { locked: twoFaLocked, message: twoFaLockMessage } = useTwoFaLock(account);

  if (!acct) return <p className="text-center text-sm text-gray-400 py-10">钱包未激活</p>;

  const openRebind = () => {
    setRebindOpen(true);
    setRebindStep(1);
    setCurrentCode('');
    setNewSecret('');
    setNewCode('');
    setError(null);
  };

  /** 步骤 1 → 2：当前验证器动态码授权（走数据层计次，连错 3 次锁定 30 分钟），通过即生成新密钥 */
  const handleProceedToNewSecret = () => {
    setError(null);
    if (!currentCode.trim()) { setError('请输入当前 2FA 验证码'); return; }
    setSubmitting(true);
    try {
      if (!verifyWalletTwoFaCode(account, currentCode.trim())) {
        const lockMessage = getTwoFaLockMessage(account);
        setError(lockMessage || `2FA 验证码不正确（剩余 ${getTwoFaLockState(account).remainingAttempts} 次尝试）`);
        return;
      }
      const created = createWalletTwoFaSecret(acct.email);
      setNewSecret(created.secret);
      setRebindStep(2);
    } finally {
      setSubmitting(false);
    }
  };

  /** 步骤 2 → 3：新验证器动态码与新生成密钥匹配即换绑（当前码已在步骤 1 授权） */
  const handleConfirmRebind = () => {
    setError(null);
    if (!newCode.trim()) { setError('请输入新验证器的动态码'); return; }
    const result = rebindWalletTwoFa(account, { newSecret, newCode: newCode.trim() });
    if (!result.success) { setError(result.message || '换绑失败'); return; }
    toast.success('2FA 验证器已重新绑定');
    setRebindStep(3);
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
            <div className="flex justify-between items-center">
              <span className="text-gray-500">2FA 验证器</span>
              <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[11px]">
                <Smartphone className="h-3 w-3 mr-1" /> 已绑定 · {new Date(acct.totpBoundAt).toLocaleDateString('zh-CN')}
              </Badge>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={openRebind}>
              <KeyRound className="h-3.5 w-3.5 mr-1" /> 重新绑定 2FA
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 重新绑定 2FA 弹窗（V9.39） */}
      <Dialog open={rebindOpen} onOpenChange={(open) => !open && setRebindOpen(false)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>重新绑定 2FA 验证器</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center gap-1.5 text-[11px]">
            <span className={`px-2 py-0.5 rounded-full ${rebindStep >= 1 ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-400'}`}>1. 当前验证码</span>
            <span className="text-gray-300">→</span>
            <span className={`px-2 py-0.5 rounded-full ${rebindStep >= 2 ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-400'}`}>2. 绑定新验证器</span>
            <span className="text-gray-300">→</span>
            <span className={`px-2 py-0.5 rounded-full ${rebindStep >= 3 ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-400'}`}>完成</span>
          </div>
          {error && <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</div>}

          {rebindStep === 1 && (
            <div className="space-y-3">
              <p className="text-xs text-gray-500 leading-relaxed">换绑前需通过当前验证器授权；连续输错 3 次将锁定 30 分钟。</p>
              <div className="space-y-1.5">
                <Label>当前 2FA 动态码</Label>
                <Input type="text" maxLength={6} inputMode="numeric" value={currentCode} onChange={(e) => setCurrentCode(e.target.value.replace(/\D/g, ''))} className="font-mono tracking-widest" placeholder="验证器 6 位动态码" />
                <p className="text-[11px] text-gray-400">演示环境可输入 {DEMO_TOTP_CODE}</p>
              </div>
              <WalletTwoFaLockNotice message={twoFaLockMessage} />
              <DialogFooter>
                <Button variant="outline" onClick={() => setRebindOpen(false)}>取消</Button>
                <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleProceedToNewSecret} disabled={submitting || twoFaLocked || !currentCode.trim()} title={twoFaLocked ? twoFaLockMessage || undefined : undefined}>
                  下一步：生成新密钥
                </Button>
              </DialogFooter>
            </div>
          )}

          {rebindStep === 2 && (
            <div className="space-y-3">
              <p className="text-xs text-gray-500 leading-relaxed">请用新验证器 App 录入以下密钥（扫码或手动输入），再填入新 App 显示的当前动态码确认换绑。</p>
              <div className="flex items-start gap-3">
                <div className="bg-white border border-gray-200 rounded-lg p-2 shrink-0">
                  <TotpQrCode value={newSecret} size={112} />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="text-[11px] text-gray-500">手动输入密钥</div>
                  <div className="flex items-center gap-1.5">
                    <code className="flex-1 min-w-0 text-[11px] font-mono bg-white border border-gray-200 rounded px-2 py-1.5 break-all text-gray-800">{newSecret}</code>
                    <Button
                      type="button" variant="outline" size="sm" className="h-7 px-2 shrink-0"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(newSecret);
                          toast.success('密钥已复制');
                        } catch {
                          toast.warning('复制失败，请手动选择复制');
                        }
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>新验证器动态码</Label>
                <Input type="text" maxLength={6} inputMode="numeric" value={newCode} onChange={(e) => setNewCode(e.target.value.replace(/\D/g, ''))} className="font-mono tracking-widest" placeholder="新验证器 6 位动态码" />
                <p className="text-[11px] text-gray-400">演示环境可输入 {DEMO_TOTP_CODE}</p>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => { setRebindStep(1); setError(null); }}>上一步</Button>
                <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleConfirmRebind} disabled={!newCode.trim()}>
                  确认换绑
                </Button>
              </DialogFooter>
            </div>
          )}

          {rebindStep === 3 && (
            <div className="text-center space-y-3 py-4">
              <ShieldCheck className="h-10 w-10 text-emerald-600 mx-auto" />
              <div className="text-base font-semibold text-gray-900">2FA 已重新绑定</div>
              <p className="text-xs text-gray-500">后续转账 / 放款 / 还款请使用新验证器的动态码</p>
              <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={() => setRebindOpen(false)}>完成</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
