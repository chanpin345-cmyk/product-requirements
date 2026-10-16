'use client';

import { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Loader2, Wallet, ShieldCheck, History } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isValidPaymentPassword, requestWalletVerificationCode, validateWalletVerificationCode, getWalletMpcAddress, activateWallet, recoverWallet, DEMO_INITIAL_DEPOSIT, DEMO_STABLECOIN_BALANCE, type WalletAccountKind } from '@/lib/mpc-wallet';

/**
 * 钱包激活向导（共享组件，商户/汇银双账户复用）：
 * 3 步——① 邮箱 → ② 邮箱验证码 → ③ 支付密码（6 位纯数字）×2 → 成功态。
 * 交互范式照 email-code-register-form（发送验证码 + 演示环境回显绿框）。
 */
export function WalletActivationPanel({ account, accountLabel, onActivated, boundEmail }: {
  account: WalletAccountKind;
  accountLabel: string;
  /** 激活成功回调（弹窗内嵌场景用于切回表单） */
  onActivated?: () => void;
  /** V9.12：登录态绑定邮箱——恢复流程默认展示（只读），无需用户输入 */
  boundEmail?: string;
}) {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [issuedCode, setIssuedCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** V9.12：恢复模式（已有钱包，换设备/清缓存后凭据恢复）——两步：邮箱验证码 → 支付密码 */
  const [recoverMode, setRecoverMode] = useState(false);
  const [recoverStep, setRecoverStep] = useState(1);
  const [recoverPassword, setRecoverPassword] = useState('');
  const [recoverShowPw, setRecoverShowPw] = useState(false);

  /** 恢复第一步：校验验证码（复用激活流程的邮箱/验证码 state） */
  const handleRecoverStep1Next = () => {
    setError(null);
    const check = validateWalletVerificationCode(account, email.trim().toLowerCase(), code);
    if (!check.valid) {
      setError(check.message);
      return;
    }
    setRecoverStep(2);
  };

  /** 恢复第二步：支付密码校验 → 恢复成功（按初始资产重建） */
  const handleRecover = async () => {
    setError(null);
    if (!isValidPaymentPassword(recoverPassword)) {
      setError('支付密码需为 6 位纯数字。');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 500));
      const result = recoverWallet(account, { email: email.trim().toLowerCase(), paymentPassword: recoverPassword });
      if (!result) { setError('恢复失败，请检查凭据后重试'); return; }
      setStep(4);
      onActivated?.();
    } finally {
      setSubmitting(false);
    }
  };

  const handleStep1Next = () => {
    setError(null);
    const normalized = email.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      setError('请输入有效的邮箱地址。');
      return;
    }
    setStep(2);
  };

  const handleSendCode = async () => {
    setError(null);
    const normalized = email.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      setError('请输入有效的邮箱地址。');
      return;
    }
    setSendingCode(true);
    try {
      await new Promise((r) => setTimeout(r, 400));
      const result = requestWalletVerificationCode(account, normalized);
      if (!result.success) {
        setError(result.message);
        return;
      }
      setIssuedCode(result.code || '');
      setCode(result.code || '');
    } finally {
      setSendingCode(false);
    }
  };

  const handleStep2Next = () => {
    setError(null);
    const check = validateWalletVerificationCode(account, email.trim().toLowerCase(), code);
    if (!check.valid) {
      setError(check.message);
      return;
    }
    setStep(3);
  };

  const handleActivate = async () => {
    setError(null);
    const normalized = email.trim().toLowerCase();
    const codeCheck = validateWalletVerificationCode(account, normalized, code);
    if (!codeCheck.valid) {
      setError(codeCheck.message);
      return;
    }
    if (!isValidPaymentPassword(password)) {
      setError('支付密码需为 6 位纯数字。');
      return;
    }
    if (password !== confirmPassword) {
      setError('两次输入的支付密码不一致，请重新确认。');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 500));
      activateWallet(account, { email: normalized, paymentPassword: password });
      setStep(4);
      onActivated?.();
    } finally {
      setSubmitting(false);
    }
  };

  const steps = ['邮箱', '邮箱验证码', '支付密码', '完成'];

  return (
    <Card className="max-w-md mx-auto">
      <CardHeader className="text-center space-y-2">
        <div className="mx-auto mb-1 p-3 bg-emerald-100 rounded-full w-fit">
          <Wallet className="h-8 w-8 text-emerald-600" />
        </div>
        <CardTitle className="text-xl">{accountLabel} · {recoverMode ? '恢复' : '激活'}</CardTitle>
        <p className="text-sm text-gray-500">{recoverMode ? '凭据恢复已有钱包：邮箱验证码 → 支付密码' : '三步完成钱包激活：邮箱 → 验证码 → 支付密码'}</p>
      </CardHeader>
      <CardContent className="space-y-5">
        {recoverMode ? (
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <span className={`text-[11px] px-2 py-0.5 rounded-full ${recoverStep >= 1 ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-400'}`}>1. 邮箱验证码</span>
            <span className="text-gray-300 text-[10px]">→</span>
            <span className={`text-[11px] px-2 py-0.5 rounded-full ${recoverStep >= 2 ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-400'}`}>2. 支付密码</span>
            <span className="text-gray-300 text-[10px]">→</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-400">完成</span>
          </div>
        ) : (
        <div className="flex items-center justify-center gap-1.5 flex-wrap">
          {steps.map((s, i) => (
            <div key={s} className="flex items-center gap-1.5">
              <span className={`text-[11px] px-2 py-0.5 rounded-full ${step === i + 1 ? 'bg-emerald-600 text-white' : step > i + 1 ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-400'}`}>{i + 1}. {s}</span>
              {i < steps.length - 1 && <span className="text-gray-300 text-[10px]">→</span>}
            </div>
          ))}
        </div>
        )}
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</div>
        )}

        {recoverMode && step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wallet-email-recover">钱包绑定邮箱（MPC 系统登记 · 自动展示）</Label>
              <Input
                id="wallet-email-recover"
                type="email"
                value={email}
                readOnly={Boolean(boundEmail)}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="如 merchant@company.com"
                className={boundEmail ? 'bg-gray-50 text-gray-600' : ''}
              />
              {boundEmail && <p className="text-[11px] text-gray-400">恢复流程无需输入邮箱——系统已按登录账号自动关联</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wallet-code-recover">邮箱验证码</Label>
              <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
                <Input id="wallet-code-recover" value={code} onChange={(e) => setCode(e.target.value)} placeholder="输入6位验证码" className="font-mono" />
                <Button variant="outline" onClick={handleSendCode} disabled={sendingCode}>
                  {sendingCode ? <Loader2 className="h-4 w-4 animate-spin" /> : '发送验证码'}
                </Button>
              </div>
              {issuedCode && (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">验证码：<span className="font-mono font-semibold">{issuedCode}</span>（演示环境回显）</p>
              )}
            </div>
            <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleRecoverStep1Next}>下一步：验证支付密码</Button>
            <button
              type="button"
              className="w-full text-xs text-gray-500 hover:text-gray-700 transition-colors py-1"
              onClick={() => { setRecoverMode(false); setRecoverStep(1); setError(null); }}
            >
              ← 返回激活新钱包
            </button>
          </div>
        )}

        {recoverMode && recoverStep === 2 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>支付密码（恢复钱包凭据 · 6 位数字）</Label>
              <div className="relative">
                <Input type={recoverShowPw ? 'text' : 'password'} maxLength={6} inputMode="numeric" value={recoverPassword} onChange={(e) => setRecoverPassword(e.target.value.replace(/\D/g, ''))} className="font-mono tracking-widest" placeholder="6 位数字" />
                <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setRecoverShowPw((v) => !v)}>
                  {recoverShowPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-xs text-gray-400">校验通过后钱包在本设备恢复（MPC 系统重新分配地址，初始演示资产同步重建）。</p>
            </div>
            <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleRecover} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
              恢复钱包
            </Button>
          </div>
        )}

        {!recoverMode && step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wallet-email">邮箱地址</Label>
              <Input id="wallet-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="如 merchant@company.com" />
            </div>
            <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleStep1Next}>下一步：验证邮箱</Button>
            {/* V9.12：已有钱包恢复入口 */}
            <button
              type="button"
              className="w-full flex items-center justify-center gap-1.5 text-xs text-gray-500 hover:text-emerald-700 transition-colors py-1"
              onClick={() => { setRecoverMode(true); setRecoverStep(1); setError(null); setEmail(boundEmail || email); }}
            >
              <History className="h-3.5 w-3.5" /> 已有钱包，恢复
            </button>
          </div>
        )}

        {!recoverMode && step === 2 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wallet-code">邮箱验证码</Label>
              <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
                <Input id="wallet-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="输入6位验证码" className="font-mono" />
                <Button variant="outline" onClick={handleSendCode} disabled={sendingCode}>
                  {sendingCode ? <Loader2 className="h-4 w-4 animate-spin" /> : '发送验证码'}
                </Button>
              </div>
              {issuedCode && (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">验证码：<span className="font-mono font-semibold">{issuedCode}</span>（演示环境回显）</p>
              )}
            </div>
            <Button className="w-full bg-blue-600 hover:bg-blue-700" onClick={handleStep2Next}>下一步：设置支付密码</Button>
          </div>
        )}

        {!recoverMode && step === 3 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>设置支付密码（6 位纯数字）</Label>
              <div className="relative">
                <Input type={showPassword ? 'text' : 'password'} maxLength={6} inputMode="numeric" value={password} onChange={(e) => setPassword(e.target.value.replace(/\D/g, ''))} placeholder="6 位数字" className="font-mono tracking-widest" />
                <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setShowPassword((v) => !v)}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>确认支付密码</Label>
              <Input type="password" maxLength={6} inputMode="numeric" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value.replace(/\D/g, ''))} placeholder="再次输入 6 位数字" className="font-mono tracking-widest" />
            </div>
            <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleActivate} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
              确认激活钱包
            </Button>
          </div>
        )}

        {!recoverMode && step === 4 && (
          <div className="text-center space-y-3 py-4">
            <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
            <div className="text-lg font-semibold text-gray-900">钱包激活成功</div>
            <p className="text-sm text-gray-500">钱包地址已生成，初始资产（HKDAP {DEMO_INITIAL_DEPOSIT.toLocaleString()} / USDC / USDT 各 {DEMO_STABLECOIN_BALANCE.toLocaleString()}）已入账</p>
            <p className="text-xs text-gray-400 font-mono break-all">{getWalletMpcAddress(account) || '—'}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
