'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Building2, Mail, MapPin, Phone, ShieldCheck, User2, Key } from 'lucide-react';
import { useAuth, type IssuerUser } from '@/contexts/auth-context';
import { getEnterpriseOnboardingCleanupStatus, getEnterpriseOnboardingRecord } from '@/lib/enterprise-onboarding';
import { TwoFactorAuthSettings } from '@/components/common/two-factor-auth-settings';

function displayProfileValue(value?: string | null) {
  return value && value !== '待补充' ? value : '登录后待补充';
}

export default function IssuerSettingsPage() {
  const { user } = useAuth();
  const [twoFAEnabled, setTwoFAEnabled] = useState(false);
  const issuerUser = user?.role === 'issuer' ? (user as IssuerUser) : null;

  if (!issuerUser) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">企业资料</h1>
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            暂未识别到当前发行方账号，请先登录后再查看资料。
          </CardContent>
        </Card>
      </div>
    );
  }

  const onboardingRecord = getEnterpriseOnboardingRecord('issuer', issuerUser.email);
  const onboardingStatus = getEnterpriseOnboardingCleanupStatus(onboardingRecord, issuerUser.createdAt);
  const issuerStatusLabel =
    issuerUser.approvalStatus === 'kyb_approved'
      ? '已生效'
      : issuerUser.approvalStatus === 'kyb_rejected'
        ? '已驳回'
      : issuerUser.approvalStatus === 'kyb_pending_review'
        ? '审核中'
        : '待生效';
  const isRejected = issuerUser.approvalStatus === 'kyb_rejected';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">企业资料</h1>
          <p className="mt-1 text-gray-500">邮箱注册后先创建登录账户，发行主体资料与企业材料可在首次登录后补齐。</p>
        </div>
        <Badge className={issuerUser.approvalStatus === 'kyb_approved' ? 'bg-emerald-100 text-emerald-700' : isRejected ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}>
          {issuerStatusLabel}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">基础信息</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Building2 className="h-4 w-4" />
              企业名称
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(issuerUser.companyName)}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <ShieldCheck className="h-4 w-4" />
              企业注册号
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(issuerUser.registrationNumber)}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <User2 className="h-4 w-4" />
              联系人
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(issuerUser.contactName)}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Mail className="h-4 w-4" />
              登录邮箱
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{issuerUser.contactEmail}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <MapPin className="h-4 w-4" />
              注册地址
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">
              {[issuerUser.country, issuerUser.city, issuerUser.address].every((item) => item && item !== '待补充')
                ? `${issuerUser.country} ${issuerUser.city} ${issuerUser.address}`
                : '登录后待补充'}
            </p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Phone className="h-4 w-4" />
              联系电话
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(issuerUser.contactPhone)}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">企业材料状态</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className={`flex flex-col gap-4 rounded-lg p-4 lg:flex-row lg:items-center lg:justify-between ${isRejected ? 'border border-red-200 bg-red-50' : 'border border-amber-200 bg-amber-50'}`}>
            <div>
              <p className={isRejected ? 'text-sm font-medium text-red-900' : 'text-sm font-medium text-amber-900'}>
                {isRejected ? '管理后台审核未通过' : onboardingStatus.label}
              </p>
              <p className={isRejected ? 'mt-1 text-sm text-red-800' : 'mt-1 text-sm text-amber-800'}>
                {isRejected ? '请根据驳回原因更新企业材料后重新提交审核。' : onboardingStatus.description}
              </p>
              {isRejected && (
                <p className="mt-3 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700">
                  <span className="font-semibold">驳回原因：</span>{issuerUser.rejectionReason || '企业认证材料未通过，请补充公司授权书、被授权人身份证或企业证照后重新提交。'}
                </p>
              )}
            </div>
            {issuerUser.approvalStatus !== 'kyb_approved' && (
              <Button asChild size="sm" className={isRejected ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-amber-600 text-white hover:bg-amber-700'}>
                <Link href="/auth/issuer/onboarding?redirect=%2Fissuer%2Fsettings">{isRejected ? '重新提交企业材料' : '去补齐企业材料'}</Link>
              </Button>
            )}
          </div>

          {onboardingRecord ? (
            <div className="space-y-3">
              {onboardingRecord.materials.map((material) => (
                <div key={`${material.type}-${material.fileName}`} className="rounded-lg border p-4">
                  <p className="text-sm text-gray-500">{material.label}</p>
                  <p className="mt-2 text-sm font-medium text-gray-900">{material.fileName}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">当前尚未提交企业材料。登录后点击后台功能时，系统会再次引导补齐材料。</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">安全设置</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <TwoFactorAuthSettings 
            enabled={twoFAEnabled} 
            onEnabledChange={setTwoFAEnabled} 
            email={issuerUser?.contactEmail} 
          />
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100">
                <Key className="h-5 w-5 text-indigo-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">账户密码</p>
                <p className="text-xs text-gray-500">定期修改密码以保障账户安全</p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/auth/issuer/change-password">修改密码</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
