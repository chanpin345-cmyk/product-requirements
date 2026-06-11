'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  PLATFORM_PASSWORD_RULE_HINT,
  findPlatformEmailOwner,
  getPlatformSourceLabel,
  requestRegistrationVerificationCode,
  validatePlatformPassword,
  validateRegistrationVerificationCode,
  type PlatformAccountSource,
} from '@/lib/platform-auth';

interface EmailCodeRegisterFormProps {
  source: PlatformAccountSource;
  title: string;
  description: string;
  defaultEmail: string;
  defaultPassword: string;
  accentClassName: string;
  loginHref: string;
  submitLabel: string;
  successTitle: string;
  successDescription: string;
  onRegister: (data: { email: string; password: string }) => Promise<void> | void;
  additionalFields?: ReactNode;
  additionalFieldsPlacement?: 'beforeEmail' | 'afterEmail';
  className?: string;
}

export function EmailCodeRegisterForm({
  source,
  title,
  description,
  defaultEmail,
  defaultPassword,
  accentClassName,
  loginHref,
  submitLabel,
  successTitle,
  successDescription,
  onRegister,
  additionalFields,
  additionalFieldsPlacement = 'afterEmail',
  className,
}: EmailCodeRegisterFormProps) {
  const [email, setEmail] = useState(defaultEmail);
  const [code, setCode] = useState('');
  const [issuedCode, setIssuedCode] = useState('');
  const [password, setPassword] = useState(defaultPassword);
  const [confirmPassword, setConfirmPassword] = useState(defaultPassword);
  const [agreed, setAgreed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const normalizedEmail = email.trim().toLowerCase();

  const clearFeedback = () => {
    setError(null);
    setMessage(null);
  };

  const handleSendCode = async () => {
    clearFeedback();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setError('请输入有效的邮箱地址。');
      return;
    }

    const existing = findPlatformEmailOwner(normalizedEmail);
    if (existing) {
      setError(`该邮箱已被${getPlatformSourceLabel(existing.source)}使用，请更换邮箱。`);
      return;
    }

    setSendingCode(true);
    try {
      const result = requestRegistrationVerificationCode(source, normalizedEmail);
      if (!result.success) {
        setError(result.message);
        return;
      }
      setIssuedCode(result.code || '');
      setCode(result.code || '');
      setMessage(result.message);
    } finally {
      setSendingCode(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    clearFeedback();

    const existing = findPlatformEmailOwner(normalizedEmail);
    if (existing) {
      setError(`该邮箱已被${getPlatformSourceLabel(existing.source)}使用，请更换邮箱。`);
      return;
    }

    const codeCheck = validateRegistrationVerificationCode(source, normalizedEmail, code);
    if (!codeCheck.valid) {
      setError(codeCheck.message);
      return;
    }

    const passwordCheck = validatePlatformPassword(password);
    if (!passwordCheck.valid) {
      setError(passwordCheck.message);
      return;
    }

    if (password !== confirmPassword) {
      setError('两次输入的密码不一致，请重新确认。');
      return;
    }

    if (!agreed) {
      setError('请先勾选并同意平台服务协议与隐私条款。');
      return;
    }

    setSubmitting(true);
    try {
      await onRegister({ email: normalizedEmail, password });
      setSuccess(true);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : '注册失败，请稍后重试。');
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <Card className={cn('border-0 shadow-xl', className)}>
        <CardContent className="space-y-5 pt-8 text-center">
          <div className={cn('mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-white', accentClassName)}>
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-gray-900">{successTitle}</h2>
            <p className="text-sm leading-6 text-gray-500">{successDescription}</p>
          </div>
          <Button asChild className={cn('h-11 w-full text-white', accentClassName)}>
            <Link href={loginHref}>去登录</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn('border-0 shadow-xl', className)}>
      <CardHeader className="space-y-2 text-center">
        <div className={cn('mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white', accentClassName)}>
          <Mail className="h-6 w-6" />
        </div>
        <CardTitle className="text-2xl font-bold">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          {additionalFieldsPlacement === 'beforeEmail' && additionalFields}

          <div className="space-y-2">
            <Label htmlFor={`${source}-email`}>邮箱</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id={`${source}-email`}
                type="email"
                className="h-12 pl-10"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setIssuedCode('');
                  setCode('');
                  clearFeedback();
                }}
              />
            </div>
          </div>

          {additionalFieldsPlacement === 'afterEmail' && additionalFields}

          <div className="space-y-2">
            <Label htmlFor={`${source}-code`}>邮箱验证码</Label>
            <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
              <Input
                id={`${source}-code`}
                className="h-12"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value);
                  clearFeedback();
                }}
                placeholder="6 位验证码"
              />
              <Button type="button" variant="outline" className="h-12" onClick={handleSendCode} disabled={sendingCode}>
                {sendingCode ? <Loader2 className="h-4 w-4 animate-spin" /> : '发送验证码'}
              </Button>
            </div>
            {issuedCode && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                演示验证码：<span className="font-mono font-semibold">{issuedCode}</span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${source}-password`}>密码</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id={`${source}-password`}
                type={showPassword ? 'text' : 'password'}
                className="h-12 pl-10 pr-10"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  clearFeedback();
                }}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-gray-500">{PLATFORM_PASSWORD_RULE_HINT}</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${source}-confirm-password`}>确认密码</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id={`${source}-confirm-password`}
                type={showPassword ? 'text' : 'password'}
                className="h-12 pl-10"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  clearFeedback();
                }}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
            <Checkbox checked={agreed} onCheckedChange={(checked) => setAgreed(Boolean(checked))} className="mt-0.5" />
            <span>
              我已阅读并同意 Starrysea 平台服务协议、隐私政策与电子签署授权条款。
            </span>
          </label>

          {message && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-700">
              {message}
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <Button type="submit" className={cn('h-12 w-full text-white', accentClassName)} disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                注册中...
              </>
            ) : (
              <>
                {submitLabel}
                <ArrowRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
            <p>注册只创建登录账户；企业证照、机构资料、KYC/KYB 和权限配置会在登录后继续完成。</p>
          </div>
        </div>

        <p className="text-center text-sm text-gray-500">
          已有账户？
          <Link href={loginHref} className="ml-1 font-medium text-gray-900 hover:underline">
            去登录
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
