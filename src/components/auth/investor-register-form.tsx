'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Mail, Lock, User, Phone, Loader2, ChevronRight, Compass, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/auth-context';
import { PLATFORM_PASSWORD_RULE_HINT, validatePlatformPassword } from '@/lib/platform-auth';

interface RegisterFormProps {
  className?: string;
}

export function InvestorRegisterForm({ className }: RegisterFormProps) {
  const router = useRouter();
  const { register, login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '周悦宁',
    email: 'demo-investor@starrysea.com',
    phone: '+86 138 1234 5678',
    password: 'Demo@2026',
    confirmPassword: 'Demo@2026',
  });

  const handleChange = (key: keyof typeof formData, value: string) => {
    setFormData((current) => ({ ...current, [key]: value }));
    if (error) setError(null);
  };

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!formData.name.trim() || !formData.email.trim() || !formData.phone.trim()) {
      setError('请先填写完整的姓名、邮箱和手机号。');
      return;
    }
    const passwordCheck = validatePlatformPassword(formData.password);
    if (!passwordCheck.valid) {
      setError(passwordCheck.message);
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('两次输入的密码不一致，请重新确认。');
      return;
    }

    setLoading(true);
    try {
      await register({
        email: formData.email.trim(),
        password: formData.password,
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        investorType: 'retail',
      });
      await login(formData.email.trim(), formData.password);
      router.push('/investor/settings');
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : '注册失败，请稍后重试。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className={cn('border-0 shadow-xl', className)}>
      <CardHeader className="space-y-2 text-center">
        <CardTitle className="text-2xl font-bold">快速注册普通投资者</CardTitle>
        <CardDescription>
          先创建浏览型账户，后续在认购时再升级为合格个人投资者或合格机构投资者。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white">
              <Compass className="h-5 w-5 text-blue-600" />
            </div>
            <div className="space-y-2 text-sm text-blue-900">
              <p className="font-medium">当前注册获得的是普通投资者身份</p>
              <ul className="list-disc space-y-1 pl-4 text-blue-800">
                <li>可浏览 Starrysea 投资广场和产品详情</li>
                <li>可维护账户资料、查看消息和演示认证状态</li>
                <li>暂不能直接认购，认购前需升级认证</li>
              </ul>
            </div>
          </div>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">姓名</Label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="name"
                className="h-12 pl-10"
                value={formData.name}
                onChange={(event) => handleChange('name', event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">邮箱</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                className="h-12 pl-10"
                value={formData.email}
                onChange={(event) => handleChange('email', event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">手机号</Label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="phone"
                className="h-12 pl-10"
                value={formData.phone}
                onChange={(event) => handleChange('phone', event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">密码</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="h-12 pl-10 pr-10"
                value={formData.password}
                onChange={(event) => handleChange('password', event.target.value)}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                onClick={() => setShowPassword((current) => !current)}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-gray-500">{PLATFORM_PASSWORD_RULE_HINT}</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">确认密码</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                className="h-12 pl-10"
                value={formData.confirmPassword}
                onChange={(event) => handleChange('confirmPassword', event.target.value)}
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-600" />
              <div className="space-y-1 text-sm text-emerald-900">
                <p className="font-medium">升级认证会在认购前触发</p>
                <p className="text-emerald-800">
                  当您点击认购时，系统会引导您选择升级为合格个人投资者或合格机构投资者，并完成 KYC/KYB、资产认证、投资等级测评、RWA 知识测评和风险认知书签署。
                </p>
              </div>
            </div>
          </div>

          <Button type="submit" className="h-12 w-full bg-blue-600 hover:bg-blue-700" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                注册中...
              </>
            ) : (
              <>
                注册普通投资者
                <ChevronRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </form>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-center text-xs text-slate-600">
          演示账号预填：`demo-investor@starrysea.com / Demo@2026`
        </div>

        <p className="text-center text-sm text-gray-500">
          已有账户？
          <Link href="/auth/investor/login" className="ml-1 text-blue-600 hover:underline">
            去登录
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
