'use client';

/**
 * 钱包登录验证弹窗（V9.60）——放款 / 还款 / 转账等敏感操作前置登录：
 * 向钱包绑定邮箱发送验证码（10 分钟有效、演示环境页面回显、60 秒重发冷却），
 * 验证通过写 30 分钟登录会话（wallet-auth-session）。
 * 语义：登录 = 身份确认；操作凭据（邮箱码 + 身份验证器动态码）= 交易确认，两层独立——
 * 登录后执行具体操作时仍需按原流程输入完整凭据。
 */

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  getMpcWalletAccount, requestWalletVerificationCode, WALLET_ACCOUNT_LABELS,
  type WalletAccountKind,
} from '@/lib/mpc-wallet';
import { loginWalletWithEmailCode } from '@/lib/wallet-auth-session';

export function WalletLoginDialog({ open, onOpenChange, kind, walletLabel, onSuccess }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: WalletAccountKind;
  /** 弹窗标题用钱包名；缺省取 WALLET_ACCOUNT_LABELS[kind]（商户钱包 / 汇银管理员钱包 / Starrysea 平台钱包） */
  walletLabel?: string;
  /** 验证成功回调（调用方在此接续原敏感操作弹窗） */
  onSuccess: () => void;
}) {
  const label = walletLabel || WALLET_ACCOUNT_LABELS[kind];
  const [emailCode, setEmailCode] = useState('');
  const [issuedCode, setIssuedCode] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  // 打开时重置输入态
  useEffect(() => {
    if (open) {
      setEmailCode('');
      setIssuedCode('');
      setError(null);
      setVerifying(false);
    }
  }, [open]);

  // 发送冷却倒计时
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const email = getMpcWalletAccount(kind)?.email || '';

  const handleSend = () => {
    if (!email) {
      toast.error('钱包未激活或未绑定邮箱，无法发送验证码');
      return;
    }
    const r = requestWalletVerificationCode(kind, email);
    if (!r.success) {
      toast.error(r.message);
      return;
    }
    if (r.code) setIssuedCode(r.code);
    setCountdown(60);
  };

  const handleLogin = async () => {
    if (!emailCode.trim()) {
      toast.error('请输入邮箱验证码');
      return;
    }
    setVerifying(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const result = loginWalletWithEmailCode(kind, email, emailCode.trim());
      if (!result.success) {
        setError(result.message || '登录失败，请重试');
        return;
      }
      toast.success('钱包登录成功 · 会话 30 分钟', {
        description: `${label}登录会话已建立——后续敏感操作需按原流程输入操作凭据（邮箱验证码 + 身份验证器动态码）完成交易确认`,
      });
      onOpenChange(false);
      onSuccess();
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            钱包登录验证
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* 说明区 */}
          <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-600 leading-relaxed">
            为保障钱包资产安全，进行放款 / 还款 / 转账等敏感操作前，需先完成钱包登录。本次登录向 <b>{label}</b> 绑定邮箱发送验证码以确认操作身份；登录后执行具体操作时，仍需按原流程输入邮箱验证码与身份验证器动态码完成交易确认。
          </div>
          {/* 绑定邮箱 */}
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="text-gray-500 shrink-0">绑定邮箱</span>
            <span className="font-mono text-xs text-gray-800">{email || '（未激活——请先激活钱包）'}</span>
          </div>
          {/* 验证码行 */}
          <div className="space-y-1.5">
            <Label>邮箱验证码 <span className="text-red-500">*</span></Label>
            <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
              <Input
                value={emailCode}
                onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ''))}
                placeholder="输入6位验证码"
                maxLength={6}
                inputMode="numeric"
                className="h-9 font-mono"
              />
              <Button
                type="button"
                variant="outline"
                className="h-9 text-xs shrink-0"
                onClick={handleSend}
                disabled={countdown > 0 || !email}
              >
                {countdown > 0 ? `重新发送（${countdown}s）` : '发送验证码'}
              </Button>
            </div>
            {issuedCode && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-xs text-emerald-700">
                验证码：{issuedCode}（演示环境回显）
              </div>
            )}
            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-2 py-1.5 text-xs text-red-700">{error}</div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
          <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleLogin} disabled={verifying}>
            {verifying ? '验证中…' : '验证并登录'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
