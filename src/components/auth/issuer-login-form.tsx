'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Mail, Lock, Building2, Loader2, XCircle, Clock, AlertCircle, CheckCircle, Shield, Send, Warehouse } from 'lucide-react';
import { TwoFactorLoginDialog } from '@/components/auth/two-factor-login-dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useAuth, ISSUER_APPROVAL_STATUS_CONFIG } from '@/contexts/auth-context';
import type { IssuerApprovalStatus } from '@/contexts/auth-context';
import { useDemoMode } from '@/contexts/demo-mode-context';

interface StatusMessageProps {
  status: IssuerApprovalStatus;
  onReset?: () => void;
}

interface StatusConfig {
  icon: typeof Shield;
  bgColor: string;
  iconColor: string;
  textColor: string;
  descColor: string;
  buttonColor: string;
  buttonHover: string;
}

interface StatusMessageContent {
  title: string;
  desc: string;
  buttonText: string;
  link: string | null;
}

function StatusMessage({ status }: StatusMessageProps) {
  const config = ISSUER_APPROVAL_STATUS_CONFIG[status];
  
  const statusConfig: Record<IssuerApprovalStatus, StatusConfig> = {
    pending_kyb: {
      icon: Shield,
      bgColor: 'bg-gray-50 border-gray-200',
      iconColor: 'text-gray-600',
      textColor: 'text-gray-800',
      descColor: 'text-gray-700',
      buttonColor: 'border-gray-300 text-gray-800',
      buttonHover: 'hover:bg-gray-100',
    },
    kyb_pending_review: {
      icon: Clock,
      bgColor: 'bg-amber-50 border-amber-200',
      iconColor: 'text-amber-600',
      textColor: 'text-amber-800',
      descColor: 'text-amber-700',
      buttonColor: 'border-amber-300 text-amber-800',
      buttonHover: 'hover:bg-amber-100',
    },
    kyb_approved: {
      icon: CheckCircle,
      bgColor: 'bg-green-50 border-green-200',
      iconColor: 'text-green-600',
      textColor: 'text-green-800',
      descColor: 'text-green-700',
      buttonColor: 'border-green-300 text-green-800',
      buttonHover: 'hover:bg-green-100',
    },
    kyb_rejected: {
      icon: XCircle,
      bgColor: 'bg-red-50 border-red-200',
      iconColor: 'text-red-600',
      textColor: 'text-red-800',
      descColor: 'text-red-700',
      buttonColor: 'border-red-300 text-red-800',
      buttonHover: 'hover:bg-red-100',
    },
    suspended: {
      icon: XCircle,
      bgColor: 'bg-red-50 border-red-200',
      iconColor: 'text-red-600',
      textColor: 'text-red-800',
      descColor: 'text-red-700',
      buttonColor: 'border-red-300 text-red-800',
      buttonHover: 'hover:bg-red-100',
    },
  };
  
  const currentConfig = statusConfig[status];
  const Icon = currentConfig.icon;
  
  const statusMessages: Record<IssuerApprovalStatus, StatusMessageContent> = {
    pending_kyb: {
      title: '待补充企业证照',
      desc: '您的账户处于待生效状态，请先上传企业证照（营业执照或CR/注册证书）并提交审核。',
      buttonText: '上传证照',
      link: '/auth/issuer/onboarding',
    },
    kyb_pending_review: {
      title: '审核中',
      desc: '您已提交企业材料，请耐心等待审核，审核将在 3 个工作日内完成。',
      buttonText: '返回登录',
      link: null,
    },
    kyb_approved: {
      title: config.label,
      desc: config.description,
      buttonText: '返回登录',
      link: null,
    },
    kyb_rejected: {
      title: config.label,
      desc: '未通过原因：提交的材料不符合要求。请重新准备并提交认证材料。',
      buttonText: '重新认证',
      link: '/auth/issuer/register?step=2',
    },
    suspended: {
      title: config.label,
      desc: '您的账户已被平台停用，如有问题请联系客服。',
      buttonText: '返回登录',
      link: null,
    },
  };
  
  const message = statusMessages[status];
  
  return (
    <div className={cn('border rounded-lg p-4 space-y-3', currentConfig.bgColor)}>
      <div className={cn('flex items-center gap-2', currentConfig.textColor)}>
        <Icon className={cn('h-5 w-5 flex-shrink-0', currentConfig.iconColor)} />
        <span className="font-medium">{message.title}</span>
      </div>
      <p className={cn('text-sm', currentConfig.descColor)}>{message.desc}</p>
      <Button 
        variant="outline" 
        size="sm" 
        className={cn('w-full border', currentConfig.buttonColor, currentConfig.buttonHover)}
      >
        {message.link ? (
          <Link href={message.link} className="w-full">{message.buttonText}</Link>
        ) : (
          message.buttonText
        )}
      </Button>
    </div>
  );
}

interface IssuerLoginFormProps {
  className?: string;
}

export function IssuerLoginForm({ className }: IssuerLoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams?.get('redirect') || '/issuer/dashboard';
  const { issuerLogin, requestEmailCode } = useAuth();
  const { demoModeEnabled, switchRole, toggleDemoMode } = useDemoMode();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<IssuerApprovalStatus | null>(null);
  const [showTwoFactorDialog, setShowTwoFactorDialog] = useState(false);
  const [codeSending, setCodeSending] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [formData, setFormData] = useState({ 
    email: 'issuer-approved@rwa-platform.com', 
    password: 'Demo@2026',
    code: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStatusMessage(null);
    
    try {
      const result = await issuerLogin(formData.email.trim(), formData.password, formData.code);
      
      if (result.success) {
        if (!demoModeEnabled) {
          toggleDemoMode();
        }
        switchRole('issuer_project');
        router.push(redirectUrl);
        return;
      }

      if (result.requireTwoFactor) {
        setShowTwoFactorDialog(true);
        setError(null);
        return;
      }

      if (result.status) {
        setStatusMessage(result.status);
        return;
      }

      setError(result.message || '登录失败，请检查邮箱和密码');
    } finally {
      setLoading(false);
    }
  };

  const handleTwoFactorVerify = async (twoFactorCode: string) => {
    const result = await issuerLogin(formData.email.trim(), formData.password, formData.code, twoFactorCode);
    if (result.success) {
      return { success: true };
    }
    return { success: false, message: result.message || '验证码错误，请重新输入' };
  };

  const handleTwoFactorSuccess = () => {
    setShowTwoFactorDialog(false);
    if (!demoModeEnabled) {
      toggleDemoMode();
    }
    switchRole('issuer_project');
    router.push(redirectUrl);
  };

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleSendCode = useCallback(async () => {
    if (countdown > 0 || codeSending) return;
    setCodeSending(true);
    try {
      const result = await requestEmailCode(formData.email, 'issuer');
      setError(result.message);
      setCountdown(60);
    } catch {
      setError('发送验证码失败');
    } finally {
      setCodeSending(false);
    }
  }, [countdown, codeSending, formData.email, requestEmailCode]);

  const handleHuiyinJointLogin = () => {
    setError(null);
    router.push('/auth/huiyin/authorize');
  };

  return (
    <Card className={cn('border-0 shadow-xl', className)}>
      <CardHeader className="space-y-1 text-center pb-2">
        <div className="mx-auto mb-2">
          <div className="h-12 w-12 bg-indigo-100 rounded-xl flex items-center justify-center">
            <Building2 className="h-6 w-6 text-indigo-600" />
          </div>
        </div>
        <CardTitle className="text-2xl font-bold">发行方登录</CardTitle>
        <CardDescription>登录您的资管后台账户</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {statusMessage && (
          <StatusMessage status={statusMessage} onReset={() => setStatusMessage(null)} />
        )}
        
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2 text-red-700 text-sm">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            {error}
          </div>
        )}
        
        {!statusMessage && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">邮箱</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input 
                  id="email" 
                  type="email" 
                  placeholder="contact@company.com" 
                  className="pl-10 h-12" 
                  value={formData.email} 
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })} 
                />
              </div>
            </div>

            {/* Email Verification Code */}
            <div className="space-y-2">
              <Label htmlFor="code">邮箱验证码</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="code"
                    name="code"
                    type="text"
                    placeholder="输入6位验证码"
                    className="pl-10 h-12"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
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
                <Link href="/auth/issuer/forgot-password" className="text-sm text-indigo-600 hover:underline">忘记密码？</Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input 
                  id="password" 
                  type={showPassword ? 'text' : 'password'} 
                  className="pl-10 pr-10 h-12" 
                  value={formData.password} 
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })} 
                />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)} 
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-12 bg-indigo-600 hover:bg-indigo-700"
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                '登录'
              )}
            </Button>

            {/* 第三方联合登录：金融机构南通仓 */}
            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-gray-400">或使用以下方式登录</span>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full h-12 border-emerald-300 text-emerald-800 hover:bg-emerald-50 hover:border-emerald-400"
              onClick={handleHuiyinJointLogin}
            >
              <Warehouse className="h-4 w-4 mr-2 text-emerald-600" />
              金融机构南通仓 · 联合登录
            </Button>
            <p className="text-xs text-gray-400 text-center">跳转至金融机构南通仓仓库系统完成授权，授权后自动登录发行方门户</p>
          </form>
        )}
        
        <div className="text-center text-sm text-gray-500">
          <p>登录遇到问题？</p>
          <div className="mt-2 space-y-1">
            <p>
              <span className="text-gray-400">•</span> 首次注册仅需邮箱、密码和企业基本信息
            </p>
            <p>
              <span className="text-gray-400">•</span> 首次登录请先上传企业证照后即可参与 RWA 业务流程
            </p>
          </div>
        </div>
        
        {!statusMessage && (
          <p className="text-center text-sm text-gray-500 pt-2 border-t">
            还没有企业账户？
            <Link href="/auth/issuer/register" className="text-indigo-600 hover:underline ml-1">
              立即注册
            </Link>
          </p>
        )}
      </CardContent>

      <TwoFactorLoginDialog
        open={showTwoFactorDialog}
        onOpenChange={setShowTwoFactorDialog}
        onVerify={handleTwoFactorVerify}
        onSuccess={handleTwoFactorSuccess}
        email={formData.email}
        accentColor="indigo"
        portal="issuer"
      />
    </Card>
  );
}
