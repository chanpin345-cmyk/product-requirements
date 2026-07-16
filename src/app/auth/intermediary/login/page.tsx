'use client';

import Link from 'next/link';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Briefcase, KeyRound, Mail, AlertCircle, Eye, EyeOff, Send, Loader2 } from 'lucide-react';
import { TwoFactorLoginDialog } from '@/components/auth/two-factor-login-dialog';
import { useDemoMode, type DemoRole } from '@/contexts/demo-mode-context';
import { getIntermediaryCredentialByEmail, intermediaryLoginWithVerification, requestIntermediaryEmailCode } from '@/lib/intermediary-auth';
import { getIntermediaryByEmail, getStoredIntermediaries } from '@/lib/intermediary-utils';
import {
  isCustomRegisteredIntermediary,
  mapIntermediaryTypeToDemoRole,
  saveCurrentIntermediarySession,
} from '@/lib/intermediary-session';

const DEMO_ACCOUNTS: Array<{
  role: DemoRole;
  label: string;
  email: string;
  password: string;
  description: string;
}> = [
  {
    role: 'intermediary_licensed',
    label: '持牌券商',
    email: 'ops@hkvasp.com',
    password: 'Demo@123456',
    description: '查看募资钱包、白名单、投资者沟通等代币运营能力。',
  },
  {
    role: 'intermediary_law',
    label: '律师事务所',
    email: 'partner@globallaw.com',
    password: 'Demo@123456',
    description: '查看法律意见书、合规审查与补正任务。',
  },
  {
    role: 'intermediary_accounting',
    label: '会计师事务所',
    email: 'audit@kpmg.com',
    password: 'Demo@123456',
    description: '查看审计报告、估值复核与财务鉴证任务。',
  },
  {
    role: 'intermediary_secretary',
    label: '基金秘书',
    email: 'secretary@victoriafund.hk',
    password: 'Demo@123456',
    description: '查看项目全量档案、投资者摘要，并维护 NAV 与年化收益。',
  },
  {
    role: 'intermediary_security',
    label: '技术审计机构',
    email: 'security@securechain.io',
    password: 'Demo@123456',
    description: '查看智能合约审计、漏洞复测与上线前检查任务。',
  },
];

export default function IntermediaryLoginPage() {
  const router = useRouter();
  const { switchRole, demoModeEnabled, toggleDemoMode } = useDemoMode();
  const selectedRole: DemoRole = 'intermediary_licensed';
  const selectedAccount = DEMO_ACCOUNTS.find((item) => item.role === selectedRole) || DEMO_ACCOUNTS[0];
  const [email, setEmail] = useState(selectedAccount.email);
  const [password, setPassword] = useState(
    getIntermediaryCredentialByEmail(selectedAccount.email)?.password || selectedAccount.password,
  );
  const [code, setCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [codeSending, setCodeSending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showTwoFactorDialog, setShowTwoFactorDialog] = useState(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const resolveRoleFromEmail = (normalizedEmail: string): DemoRole => {
    const demo = DEMO_ACCOUNTS.find((item) => item.email.trim().toLowerCase() === normalizedEmail);
    if (demo) return demo.role;
    const stored = getStoredIntermediaries().find((item) => item.contactEmail.trim().toLowerCase() === normalizedEmail);
    return stored ? mapIntermediaryTypeToDemoRole(stored.type) : selectedRole;
  };

  const handleSendCode = useCallback(async () => {
    if (countdown > 0 || codeSending) return;
    setCodeSending(true);
    try {
      const result = await requestIntermediaryEmailCode(email);
      setError(result.message);
      setCountdown(60);
    } catch {
      setError('发送验证码失败');
    } finally {
      setCodeSending(false);
    }
  }, [countdown, codeSending, email]);

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const intermediary = getIntermediaryByEmail(normalizedEmail);
      if (intermediary?.status === 'suspended') {
        setError('账户已被停用，请联系管理员处理。');
        return;
      }

      const result = await intermediaryLoginWithVerification(normalizedEmail, password, code);

      if (result.success) {
        if (!demoModeEnabled) toggleDemoMode();

        const role = resolveRoleFromEmail(normalizedEmail);
        const roleRedirect = role === 'intermediary_secretary' ? '/intermediary/secretary-ops' : '/intermediary/workbench';
        saveCurrentIntermediarySession(normalizedEmail);
        switchRole(role);
        router.push(isCustomRegisteredIntermediary(normalizedEmail) ? '/intermediary/workbench' : roleRedirect);
        return;
      }

      if (result.requireTwoFactor) {
        setShowTwoFactorDialog(true);
        setError(null);
        return;
      }

      setError(result.message || '登录失败，请检查邮箱和密码');
    } finally {
      setLoading(false);
    }
  };

  const handleTwoFactorVerify = async (twoFactorCode: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const result = await intermediaryLoginWithVerification(normalizedEmail, password, code, twoFactorCode);
    if (result.success) {
      return { success: true };
    }
    return { success: false, message: result.message || '验证码错误，请重新输入' };
  };

  const handleTwoFactorSuccess = () => {
    setShowTwoFactorDialog(false);
    const normalizedEmail = email.trim().toLowerCase();
    if (!demoModeEnabled) toggleDemoMode();
    const role = resolveRoleFromEmail(normalizedEmail);
    const roleRedirect = role === 'intermediary_secretary' ? '/intermediary/secretary-ops' : '/intermediary/workbench';
    saveCurrentIntermediarySession(normalizedEmail);
    switchRole(role);
    router.push(isCustomRegisteredIntermediary(normalizedEmail) ? '/intermediary/workbench' : roleRedirect);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white px-4 py-12">
      <div className="mx-auto max-w-5xl">
        <div className="mx-auto max-w-xl">
          <Card className="border-0 shadow-xl">
            <CardHeader className="space-y-3">
              <Badge variant="outline" className="w-fit border-amber-200 bg-amber-50 text-amber-700">中介机构门户</Badge>
              <CardTitle className="text-2xl">中介机构登录</CardTitle>
              <CardDescription>支持持牌券商、律师事务所、会计师事务所、基金秘书、技术审计机构登录。</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email">登录邮箱</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <Input
                    id="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); if (error) setError(null); }}
                    className="pl-9 h-12"
                  />
                </div>
              </div>

              {/* Email Verification Code */}
              <div className="space-y-2">
                <Label htmlFor="code">邮箱验证码</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <Input
                      id="code"
                      type="text"
                      value={code}
                      onChange={(e) => { setCode(e.target.value); if (error) setError(null); }}
                      placeholder="输入6位验证码"
                      className="pl-9 h-12"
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

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">密码</Label>
                  <Link href="/auth/intermediary/forgot-password" className="text-sm text-amber-600 hover:underline">忘记密码？</Link>
                </div>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); if (error) setError(null); }}
                    className="pl-9 pr-10 h-12"
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <Button onClick={handleLogin} className="w-full h-12 bg-amber-600 hover:bg-amber-700" disabled={loading}>
                {loading ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-2" /> 登录中...</>
                ) : (
                  <><Briefcase className="mr-2 h-4 w-4" /> 登录</>
                )}
              </Button>
              <div className="text-center text-sm text-gray-500">
                还不是合作机构？
                <Link href="/auth/intermediary/register" className="ml-1 text-amber-600 hover:underline">注册成为合作机构</Link>
              </div>
            </CardContent>

            <TwoFactorLoginDialog
              open={showTwoFactorDialog}
              onOpenChange={setShowTwoFactorDialog}
              onVerify={handleTwoFactorVerify}
              onSuccess={handleTwoFactorSuccess}
              email={email}
              accentColor="amber"
              portal="intermediary"
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
