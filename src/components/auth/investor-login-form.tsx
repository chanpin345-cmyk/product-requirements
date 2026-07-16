'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Mail, Lock, Loader2, AlertCircle, Wallet, Send } from 'lucide-react';
import { TwoFactorLoginDialog } from '@/components/auth/two-factor-login-dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/auth-context';
import type { InvestorType } from '@/types';

interface LoginFormProps {
  className?: string;
}

export function InvestorLoginForm({ className }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, requestEmailCode } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTwoFactorDialog, setShowTwoFactorDialog] = useState(false);
  const [twoFactorInvestorType, setTwoFactorInvestorType] = useState<InvestorType | undefined>(undefined);
  const [codeSending, setCodeSending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [formData, setFormData] = useState({
    email: 'demo-investor@starrysea.com',
    password: 'Demo@2026',
    code: '',
  });
  const redirect = searchParams?.get('redirect') || '/investor';

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleSendCode = useCallback(async () => {
    if (countdown > 0 || codeSending) return;
    setCodeSending(true);
    try {
      const result = await requestEmailCode(formData.email, 'investor');
      setError(result.message);
      setCountdown(60);
    } catch {
      setError('发送验证码失败');
    } finally {
      setCodeSending(false);
    }
  }, [countdown, codeSending, formData.email, requestEmailCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await login(formData.email, formData.password, formData.code);

      if (result.success) {
        router.push(redirect);
      } else if (result.requireTwoFactor) {
        setTwoFactorInvestorType(result.investorType);
        setShowTwoFactorDialog(true);
        setError(null);
      } else {
        setError(result.message || '登录失败');
      }
    } catch (_err) {
      setError('登录过程中发生错误');
    } finally {
      setLoading(false);
    }
  };

  const handleTwoFactorVerify = async (twoFactorCode: string) => {
    const result = await login(formData.email, formData.password, formData.code, twoFactorCode);
    if (result.success) {
      return { success: true };
    }
    return { success: false, message: result.message || '验证码错误，请重新输入' };
  };

  const handleTwoFactorSuccess = () => {
    setShowTwoFactorDialog(false);
    router.push(redirect);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError(null);
  };

  return (
    <Card className={cn('border-0 shadow-xl', className)}>
      <CardHeader className="space-y-1 text-center pb-2">
        <CardTitle className="text-2xl font-bold">欢迎回来</CardTitle>
        <CardDescription>
          登录您的投资者账户
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div className="space-y-2">
            <Label htmlFor="email">邮箱</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="name@example.com"
                className="pl-10 h-12"
                value={formData.email}
                onChange={handleChange}
              />
            </div>
          </div>

          {/* Email Verification Code */}
          <div className="space-y-2">
            <Label htmlFor="code">邮箱验证码</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="code"
                  name="code"
                  type="text"
                  placeholder="输入6位验证码"
                  className="pl-10 h-12"
                  value={formData.code}
                  onChange={handleChange}
                  maxLength={6}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-12 px-4 whitespace-nowrap"
                onClick={handleSendCode}
                disabled={countdown > 0 || codeSending}
              >
                {codeSending ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-1" /> 发送中</>
                ) : countdown > 0 ? (
                  `重新发送(${countdown}s)`
                ) : (
                  <><Send className="h-4 w-4 mr-1" /> 发送验证码</>
                )}
              </Button>
            </div>
            <p className="text-xs text-gray-400">演示环境可不输入验证码直接登录</p>
          </div>

          {/* Password */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">密码</Label>
              <Link href="/auth/investor/forgot-password" className="text-sm text-blue-600 hover:underline">
                忘记密码？
              </Link>
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="输入密码"
                className="pl-10 pr-10 h-12"
                value={formData.password}
                onChange={handleChange}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Submit Button */}
          <Button type="submit" className="w-full h-12 bg-blue-600 hover:bg-blue-700" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                登录中...
              </>
            ) : (
              '登录'
            )}
          </Button>
        </form>

        {/* Wallet Info */}
        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-start gap-2">
            <Wallet className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
            <p className="text-xs text-blue-800">
              在进行申购或赎回操作时，您需要连接白名单钱包以完成区块链交易。
            </p>
          </div>
        </div>

        {/* Register Link */}
        <p className="text-center text-sm text-gray-500">
          还没有账户？
          <Link href="/auth/investor/register" className="text-blue-600 hover:underline ml-1">
            注册为投资者
          </Link>
        </p>
      </CardContent>

      <TwoFactorLoginDialog
        open={showTwoFactorDialog}
        onOpenChange={setShowTwoFactorDialog}
        onVerify={handleTwoFactorVerify}
        onSuccess={handleTwoFactorSuccess}
        email={formData.email}
        accentColor="blue"
        portal="investor"
        investorType={twoFactorInvestorType}
      />
    </Card>
  );
}
