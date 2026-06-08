'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Layers, Mail, KeyRound, ArrowLeft, Loader2, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/auth-context';
import { PLATFORM_PASSWORD_RULE_HINT, validatePlatformPassword } from '@/lib/platform-auth';

type Step = 'request' | 'verify' | 'reset' | 'success';

export default function IssuerForgotPasswordPage() {
  const router = useRouter();
  const { requestPasswordResetFor, validatePasswordResetTokenFor, resetPasswordFor } = useAuth();
  const [step, setStep] = useState<Step>('request');
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('issuer-approved@rwa-platform.com');
  const [token, setToken] = useState('');
  const [issuedToken, setIssuedToken] = useState('');
  const [password, setPassword] = useState('Demo@2026');
  const [confirmPassword, setConfirmPassword] = useState('Demo@2026');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const tokenValidation = useMemo(
    () => validatePasswordResetTokenFor('issuer', token),
    [token, validatePasswordResetTokenFor],
  );

  const handleRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const result = await requestPasswordResetFor('issuer', email.trim());
      if (!result.success) {
        setError(result.message);
        return;
      }
      setIssuedToken(result.token || '');
      setToken(result.token || '');
      setMessage(result.message);
      setStep('verify');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!tokenValidation.valid) {
      setError(tokenValidation.message || '验证码无效，请重新输入。');
      return;
    }
    setStep('reset');
  };

  const handleReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const passwordCheck = validatePlatformPassword(password);
      if (!passwordCheck.valid) {
        setError(passwordCheck.message || '新密码不符合规则，请重新设置。');
        return;
      }
      if (password !== confirmPassword) {
        setError('两次输入的新密码不一致。');
        return;
      }
      const result = await resetPasswordFor('issuer', token, password);
      if (!result.success) {
        setError(result.message);
        return;
      }
      setMessage(result.message);
      setStep('success');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-indigo-50">
      <header className="p-4">
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-indigo-700">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold text-gray-900">Starrysea</span>
        </Link>
      </header>

      <main className="flex items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md border-0 shadow-xl">
          <CardHeader className="space-y-2 text-center">
            <CardTitle className="text-2xl font-bold">找回发行方密码</CardTitle>
            <CardDescription>演示完整的邮箱找回密码流程，重置后可立即使用新密码登录。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <span className={step === 'request' ? 'font-semibold text-indigo-700' : ''}>1. 输入邮箱</span>
              <span className={step === 'verify' ? 'font-semibold text-indigo-700' : ''}>2. 验证链接</span>
              <span className={step === 'reset' ? 'font-semibold text-indigo-700' : ''}>3. 设置新密码</span>
              <span className={step === 'success' ? 'font-semibold text-emerald-700' : ''}>4. 完成</span>
            </div>

            {step === 'request' && (
              <form onSubmit={handleRequest} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">注册邮箱</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input id="email" type="email" className="h-12 pl-10" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                </div>
                <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-800">
                  演示环境不会真实发信，但会生成一个可继续流转的验证码，并将新密码写回本地账户数据。
                </div>
                <Button type="submit" className="h-12 w-full bg-indigo-600 hover:bg-indigo-700" disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : '发送找回邮件'}
                </Button>
              </form>
            )}

            {step === 'verify' && (
              <form onSubmit={handleVerify} className="space-y-4">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                  {message}
                  {issuedToken && <div className="mt-2 font-mono text-base text-emerald-900">演示验证码：{issuedToken}</div>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="token">验证码 / 邮件链接口令</Label>
                  <div className="relative">
                    <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input id="token" className="h-12 pl-10 font-mono" value={token} onChange={(e) => setToken(e.target.value)} />
                  </div>
                </div>
                <Button type="submit" className="h-12 w-full bg-indigo-600 hover:bg-indigo-700">
                  继续设置新密码
                </Button>
              </form>
            )}

            {step === 'reset' && (
              <form onSubmit={handleReset} className="space-y-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                  验证通过，当前账户：{tokenValidation.email}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">新密码</Label>
                  <Input id="password" type="password" className="h-12" value={password} onChange={(e) => setPassword(e.target.value)} />
                  <p className="text-xs text-gray-500">{PLATFORM_PASSWORD_RULE_HINT}</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">确认新密码</Label>
                  <Input id="confirmPassword" type="password" className="h-12" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                </div>
                <Button type="submit" className="h-12 w-full bg-indigo-600 hover:bg-indigo-700" disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : '确认重置密码'}
                </Button>
              </form>
            )}

            {step === 'success' && (
              <div className="space-y-4 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
                  <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-gray-900">密码重置成功</p>
                  <p className="mt-1 text-sm text-gray-500">{message}</p>
                </div>
                <Button className="h-12 w-full bg-indigo-600 hover:bg-indigo-700" onClick={() => router.push('/auth/issuer/login')}>
                  返回登录并使用新密码
                </Button>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="text-center text-sm text-gray-500">
              <Link href="/auth/issuer/login" className="inline-flex items-center gap-1 text-indigo-600 hover:underline">
                <ArrowLeft className="h-4 w-4" />
                返回发行方登录
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

