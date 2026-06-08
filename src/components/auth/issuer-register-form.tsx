'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Eye,
  EyeOff,
  Mail,
  Lock,
  Building2,
  Loader2,
  ArrowRight,
  CheckCircle2,
  Clock,
  Shield,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  PLATFORM_PASSWORD_RULE_HINT,
  findPlatformEmailOwner,
  getPlatformSourceLabel,
  validatePlatformPassword,
} from '@/lib/platform-auth';

export type IssuerRole = 'project' | 'intermediary';

const ROLE_CONFIG: Record<IssuerRole, {
  title: string;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  hoverBgColor: string;
  hoverBorderColor: string;
  buttonBg: string;
}> = {
  project: {
    title: 'RWA 资产项目方',
    icon: <Building2 className="h-7 w-7" />,
    color: 'text-indigo-600',
    bgColor: 'bg-indigo-100',
    hoverBgColor: 'bg-indigo-50',
    hoverBorderColor: 'border-indigo-400',
    buttonBg: 'bg-indigo-600 hover:bg-indigo-700',
  },
  intermediary: {
    title: '中介机构',
    icon: <Shield className="h-7 w-7" />,
    color: 'text-purple-600',
    bgColor: 'bg-purple-100',
    hoverBgColor: 'bg-purple-50',
    hoverBorderColor: 'border-purple-400',
    buttonBg: 'bg-purple-600 hover:bg-purple-700',
  },
};

export function IssuerRegisterForm({ className }: { className?: string }) {
  const router = useRouter();
  const [selectedRole] = useState<IssuerRole>('project');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [accountData, setAccountData] = useState({
    email: 'demo-issuer@rwa-platform.com',
    password: 'Demo@2026',
    confirmPassword: 'Demo@2026',
  });

  const [companyData, setCompanyData] = useState({
    companyName: '环球资产管理有限公司',
    registrationNumber: 'BVI-9182736',
    country: '中国香港',
    city: '香港',
    address: '香港中环金融街8号国际金融中心二期88楼',
    website: 'https://global-am.demo.com',
    contactName: '李伟明',
    contactPhone: '+852 9123 4567',
  });

  const currentConfig = ROLE_CONFIG[selectedRole];

  const handleSubmit = async () => {
    const normalizedEmail = accountData.email.trim().toLowerCase();
    const existing = findPlatformEmailOwner(normalizedEmail);
    if (existing) {
      setError(`该邮箱已被${getPlatformSourceLabel(existing.source)}使用，请更换邮箱。`);
      return;
    }

    const passwordCheck = validatePlatformPassword(accountData.password);
    if (!passwordCheck.valid) {
      setError(passwordCheck.message);
      return;
    }

    if (accountData.password !== accountData.confirmPassword) {
      setError('两次输入的密码不一致，请重新确认。');
      return;
    }

    setLoading(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 800));
      const storedRaw = localStorage.getItem('rwa_platform_issuers');
      const storedIssuers = storedRaw ? (JSON.parse(storedRaw) as any[]) : [];
      const nextIssuer = {
        id: 'issuer_' + Date.now(),
        email: normalizedEmail,
        name: companyData.contactName,
        role: 'issuer',
        investorType: 'institutional',
        kycStatus: 'kyb_verified',
        password: accountData.password,
        companyName: companyData.companyName,
        registrationNumber: companyData.registrationNumber,
        country: companyData.country,
        city: companyData.city,
        address: companyData.address,
        website: companyData.website,
        contactName: companyData.contactName,
        contactPhone: companyData.contactPhone,
        contactEmail: normalizedEmail,
        approvalStatus: 'pending_kyb',
        createdAt: new Date().toISOString(),
      };
      const filtered = storedIssuers.filter((item) => (item.email || '').trim().toLowerCase() !== normalizedEmail);
      filtered.push(nextIssuer);
      localStorage.setItem('rwa_platform_issuers', JSON.stringify(filtered));
      setSuccess(true);
      setTimeout(() => router.push('/auth/issuer/login'), 800);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className={cn('border-0 shadow-xl', className)}>
      <CardHeader className="space-y-1 text-center pb-2">
        <div className="mx-auto mb-2">
          <div className="h-12 w-12 bg-indigo-100 rounded-xl flex items-center justify-center">
            <div className={cn(currentConfig.color)}>{currentConfig.icon}</div>
          </div>
        </div>
        <CardTitle className="text-2xl font-bold">{success ? '注册成功' : '发行方注册'}</CardTitle>
        <CardDescription>
          {success ? '账户已创建成功，请登录后上传企业证照并等待管理员审核。' : '仅需邮箱、密码和企业基本信息即可完成注册'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {success ? (
          <div className="text-center py-6 space-y-4">
            <div className="mx-auto h-16 w-16 bg-amber-100 rounded-full flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8 text-amber-600" />
            </div>
            <div className="space-y-2">
              <h3 className="font-semibold text-lg">注册成功</h3>
              <p className="text-gray-500 text-sm">
                发行方账户已创建，当前状态为待生效。请登录后上传企业证照并等待后台审核通过。
              </p>
            </div>
            <div className="bg-slate-50 rounded-xl p-4 text-left space-y-3">
              <p className="font-medium text-gray-900 text-sm">后续引导</p>
              <ul className="text-sm text-gray-600 space-y-2">
                <li className="flex items-start gap-2">
                  <Clock className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                  首次登录请先上传企业证照（境内营业执照 / 境外 CR 证书），提交后进入待审核状态
                </li>
                <li className="flex items-start gap-2">
                  <Mail className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                  上传完成后可立即进入发行、协作与申报流程
                </li>
                <li className="flex items-start gap-2">
                  <Shield className="h-4 w-4 text-purple-500 mt-0.5 flex-shrink-0" />
                  管理后台审核通过后账户生效，可使用全部发行方功能
                </li>
              </ul>
            </div>
            <Button variant="outline" className="w-full" onClick={() => router.push('/auth/issuer/login')}>
              去登录
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className={cn(
              'rounded-xl p-4 flex items-center gap-3',
              currentConfig.hoverBgColor,
              'border-2',
              currentConfig.hoverBorderColor,
            )}>
              <div className={cn('h-10 w-10 rounded-lg flex items-center justify-center', currentConfig.bgColor)}>
                <div className={currentConfig.color}>{currentConfig.icon}</div>
              </div>
              <div className="flex-1">
                <p className="font-medium text-gray-900">{currentConfig.title}</p>
                <p className="text-xs text-gray-500">注册中</p>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 space-y-4">
              <p className="font-medium text-gray-900 flex items-center gap-2">
                <Mail className="h-4 w-4 text-indigo-600" />
                账户信息
              </p>

              <div className="space-y-2">
                <Label htmlFor="email">邮箱地址 <span className="text-red-500">*</span></Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="输入邮箱地址"
                    className="pl-10 h-12"
                    value={accountData.email}
                    onChange={(e) => setAccountData({ ...accountData, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">登录密码 <span className="text-red-500">*</span></Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="设置登录密码（至少8位）"
                    className="pl-10 pr-10 h-12"
                    value={accountData.password}
                    onChange={(e) => setAccountData({ ...accountData, password: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-xs text-gray-500">{PLATFORM_PASSWORD_RULE_HINT}</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">确认密码 <span className="text-red-500">*</span></Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="再次输入登录密码"
                    className="pl-10 h-12"
                    value={accountData.confirmPassword}
                    onChange={(e) => setAccountData({ ...accountData, confirmPassword: e.target.value })}
                  />
                </div>
              </div>

              <p className="font-medium text-gray-900 flex items-center gap-2 pt-2">
                <Building2 className="h-4 w-4 text-indigo-600" />
                企业基本信息
              </p>

              <div className="space-y-2">
                <Label htmlFor="companyName">企业名称 <span className="text-red-500">*</span></Label>
                <Input
                  id="companyName"
                  placeholder="请输入企业名称"
                  className="h-11"
                  value={companyData.companyName}
                  onChange={(e) => setCompanyData({ ...companyData, companyName: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="registrationNumber">企业注册号 <span className="text-red-500">*</span></Label>
                  <Input
                    id="registrationNumber"
                    placeholder="请输入注册号"
                    className="h-11"
                    value={companyData.registrationNumber}
                    onChange={(e) => setCompanyData({ ...companyData, registrationNumber: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contactName">联系人 <span className="text-red-500">*</span></Label>
                  <Input
                    id="contactName"
                    placeholder="请输入联系人"
                    className="h-11"
                    value={companyData.contactName}
                    onChange={(e) => setCompanyData({ ...companyData, contactName: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="country">所属地区 <span className="text-red-500">*</span></Label>
                  <Input
                    id="country"
                    placeholder="如：中国香港 / 新加坡"
                    className="h-11"
                    value={companyData.country}
                    onChange={(e) => setCompanyData({ ...companyData, country: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="city">城市 <span className="text-red-500">*</span></Label>
                  <Input
                    id="city"
                    placeholder="请输入城市"
                    className="h-11"
                    value={companyData.city}
                    onChange={(e) => setCompanyData({ ...companyData, city: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="address">注册地址 <span className="text-red-500">*</span></Label>
                <Input
                  id="address"
                  placeholder="请输入注册地址"
                  className="h-11"
                  value={companyData.address}
                  onChange={(e) => setCompanyData({ ...companyData, address: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="contactPhone">联系电话</Label>
                  <Input
                    id="contactPhone"
                    placeholder="请输入联系电话"
                    className="h-11"
                    value={companyData.contactPhone}
                    onChange={(e) => setCompanyData({ ...companyData, contactPhone: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="website">企业官网</Label>
                  <Input
                    id="website"
                    placeholder="https://"
                    className="h-11"
                    value={companyData.website}
                    onChange={(e) => setCompanyData({ ...companyData, website: e.target.value })}
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              )}
            </div>

            <Button
              onClick={handleSubmit}
              disabled={loading}
              className={cn('w-full h-12', currentConfig.buttonBg)}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  完成注册
                  <ArrowRight className="h-4 w-4 ml-2" />
                </>
              )}
            </Button>
          </div>
        )}

      </CardContent>
    </Card>
  );
}
