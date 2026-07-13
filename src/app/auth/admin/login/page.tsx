'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Shield, Eye, EyeOff, LogIn, AlertCircle, Mail, Lock, Send, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { PLATFORM_PASSWORD_RULE_HINT } from '@/lib/platform-auth';

export default function AdminLoginPage() {
  const router = useRouter();
  const { adminLogin, requestEmailCode } = useAuth();
  const [email, setEmail] = useState('superadmin@rwa.com');
  const [password, setPassword] = useState('Admin@2026');
  const [code, setCode] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [codeSending, setCodeSending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(true);
  const [showTwoFactor, setShowTwoFactor] = useState(true);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleSendCode = useCallback(async () => {
    if (countdown > 0 || codeSending) return;
    setCodeSending(true);
    try {
      const result = await requestEmailCode(email, 'admin');
      setError(result.message);
      setCountdown(60);
    } catch {
      setError('发送验证码失败');
    } finally {
      setCodeSending(false);
    }
  }, [countdown, codeSending, email, requestEmailCode]);

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminLogin(email.trim(), password, code, twoFactorCode);

      if (result.success) {
        router.push('/admin');
        return;
      }

      if (result.requireCode) {
        setShowCode(true);
        setError(result.message || null);
        setShowTwoFactor(result.twoFactorEnabled || false);
        return;
      }

      if (result.requireTwoFactor) {
        setShowTwoFactor(true);
        setError(result.message || null);
        return;
      }

      setError(result.message || '登录失败，请检查邮箱和密码');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 p-3 bg-blue-100 rounded-full w-fit">
            <Shield className="h-8 w-8 text-blue-600" />
          </div>
          <CardTitle className="text-2xl">管理后台登录</CardTitle>
          <p className="text-sm text-gray-500 mt-1">RWA Tokenization Platform - Admin Portal</p>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">邮箱</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={e => { setEmail(e.target.value); if (error) setError(null); }}
                  placeholder="admin@rwa-platform.com"
                  className="pl-10"
                />
              </div>
            </div>

            {showCode && (
              <div className="space-y-2">
                <Label htmlFor="code">邮箱验证码</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="code"
                      type="text"
                      value={code}
                      onChange={e => { setCode(e.target.value); if (error) setError(null); }}
                      placeholder="输入6位验证码"
                      className="pl-10"
                      maxLength={6}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-4 whitespace-nowrap"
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
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">密码</Label>
                <Link href="/auth/admin/forgot-password" className="text-sm text-blue-600 hover:underline">忘记密码？</Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => { setPassword(e.target.value); if (error) setError(null); }}
                  placeholder="输入密码"
                  className="pl-10 pr-10"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-xs text-gray-500">{PLATFORM_PASSWORD_RULE_HINT}</p>
            </div>

            {showTwoFactor && (
              <div className="space-y-2">
                <Label htmlFor="twoFactorCode">2FA验证码</Label>
                <div className="relative">
                  <Shield className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="twoFactorCode"
                    type="text"
                    value={twoFactorCode}
                    onChange={e => { setTwoFactorCode(e.target.value); if (error) setError(null); }}
                    placeholder="输入6位2FA验证码"
                    className="pl-10"
                    maxLength={6}
                  />
                </div>
                <p className="text-xs text-gray-500">请使用身份验证器应用（如Google Authenticator）获取验证码</p>
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2 text-red-700 text-sm">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                {error}
              </div>
            )}
            <Button className="w-full" onClick={handleLogin} disabled={loading}>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <LogIn className="h-4 w-4 mr-2" />
              )}
              登录
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
