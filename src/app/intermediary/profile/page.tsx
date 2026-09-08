'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Building2, Mail, MapPin, Phone, ShieldCheck, User2, Key, FileBadge2, Eye, Hash } from 'lucide-react';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { getCurrentIntermediaryRecord } from '@/lib/intermediary-session';
import { INTERMEDIARY_TYPE_CONFIG } from '@/lib/intermediary-utils';
import { getEnterpriseOnboardingCleanupStatus, getEnterpriseOnboardingRecord } from '@/lib/enterprise-onboarding';
import { mapIntermediaryTypeToDemoRole } from '@/lib/intermediary-session';
import { TwoFactorAuthSettings } from '@/components/common/two-factor-auth-settings';
import { MaterialPreviewDialog, type MaterialPreviewData } from '@/components/common/material-preview-dialog';
import { INTERMEDIARY_DEMO_MATERIALS } from '@/lib/user-submitted-materials';

function displayProfileValue(value?: string | null) {
  return value && value !== '待补充' ? value : '登录后待补充';
}

function getDocTypeLabel(docType?: string): string {
  if (!docType) return '—';
  if (docType === 'domestic_business_license') return '境内营业执照';
  if (docType === 'overseas_cr_certificate') return '境外 CR 证书';
  return docType;
}

export default function IntermediaryProfilePage() {
  const [twoFAEnabled, setTwoFAEnabled] = useState(false);
  const [previewMaterial, setPreviewMaterial] = useState<MaterialPreviewData | null>(null);
  const intermediary = getCurrentIntermediaryRecord();

  if (!intermediary) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">我的资料</h1>
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            暂未识别到当前中介机构账号，请先登录后再查看资料。
          </CardContent>
        </Card>
      </div>
    );
  }

  const roleConfig = INTERMEDIARY_TYPE_CONFIG[intermediary.type];
  const role = mapIntermediaryTypeToDemoRole(intermediary.type);
  const onboardingRecord = getEnterpriseOnboardingRecord('intermediary', intermediary.contactEmail);
  const onboardingStatus = getEnterpriseOnboardingCleanupStatus(onboardingRecord, intermediary.registeredAt);
  const isRejected = intermediary.status === 'rejected';

  const docTypeLabel = getDocTypeLabel(onboardingRecord?.docType);

  const handleMaterialClick = (material: { type: string; label: string; fileName: string }) => {
    setPreviewMaterial({
      label: material.label,
      fileName: material.fileName,
      uploadedAt: onboardingRecord?.uploadedAt,
      status: 'uploaded',
      statusLabel: '已上传',
    });
  };

  const demoMaterials = INTERMEDIARY_DEMO_MATERIALS;

  const handleDemoMaterialClick = (material: { type: string; label: string; fileName: string }) => {
    setPreviewMaterial({
      label: material.label,
      fileName: material.fileName,
      uploadedAt: '2026-01-10T14:20:00.000Z',
      status: 'verified',
      statusLabel: '已验证',
      fileSize: '1.8 MB',
      description: '演示数据：实际用户完善资料时提交的机构证照文件将在正式环境显示内容预览。',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">我的资料</h1>
          <p className="mt-1 text-gray-500">邮箱注册时已选择机构类型，登录后可继续补齐机构资料和企业材料。</p>
        </div>
        <Badge className={intermediary.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : isRejected ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}>
          {intermediary.status === 'approved' ? '已生效' : isRejected ? '已驳回' : '待生效'}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">机构基础信息</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Hash className="h-4 w-4" />
              平台机构码
            </div>
            <div className="mt-2">
              {intermediary.licenseNumber ? (
                <>
                  <CopyableValue value={intermediary.licenseNumber} label="平台机构码" className="text-sm" />
                  <p className="mt-1 text-[11px] text-gray-400">KYB 审核通过后由管理后台自动生成，用于跨门户机构身份识别。</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-gray-400">待 KYB 审核通过后生成</p>
                  <p className="mt-1 text-[11px] text-gray-400">管理后台审核通过后将自动生成平台机构码（RWA-机构类型缩写-6 位随机码）。</p>
                </>
              )}
            </div>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Building2 className="h-4 w-4" />
              机构名称
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(intermediary.name)}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <ShieldCheck className="h-4 w-4" />
              机构类型
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{roleConfig.label}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <FileBadge2 className="h-4 w-4" />
              证照类型
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{docTypeLabel}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <User2 className="h-4 w-4" />
              联系人
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(intermediary.contactPerson)}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Mail className="h-4 w-4" />
              登录邮箱
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{intermediary.contactEmail}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Mail className="h-4 w-4" />
              联系邮箱
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(onboardingRecord?.profile?.contactEmail || intermediary.contactEmail)}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <MapPin className="h-4 w-4" />
              注册地址
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(intermediary.address)}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <MapPin className="h-4 w-4" />
              企业属地
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(intermediary.jurisdiction)}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Phone className="h-4 w-4" />
              联系电话
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(intermediary.contactPhone)}</p>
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
                {isRejected ? '请根据驳回原因补正企业材料，并重新提交管理后台审核。' : onboardingStatus.description}
              </p>
              {isRejected && (
                <p className="mt-3 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700">
                  <span className="font-semibold">驳回原因：</span>{intermediary.rejectionReason || '企业资质文件不完整，请补充营业执照、专业资质文件或授权材料后重新提交。'}
                </p>
              )}
            </div>
            {intermediary.status !== 'approved' && (
              <Button asChild size="sm" className={isRejected ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-amber-600 text-white hover:bg-amber-700'}>
                <Link
                  href={`/auth/intermediary/onboarding?email=${encodeURIComponent(intermediary.contactEmail)}&role=${role}&redirect=%2Fintermediary%2Fprofile`}
                >
                  {isRejected ? '重新提交企业材料' : '去补齐企业材料'}
                </Link>
              </Button>
            )}
          </div>

          {onboardingRecord ? (
            <div className="space-y-3">
              {onboardingRecord.materials.map((material) => (
                <button
                  key={`${material.type}-${material.fileName}`}
                  onClick={() => handleMaterialClick(material)}
                  className="flex w-full items-center justify-between rounded-lg border p-4 text-left transition-colors hover:border-amber-300 hover:bg-amber-50/30"
                >
                  <div>
                    <p className="text-sm text-gray-500">{material.label}</p>
                    <p className="mt-2 text-sm font-medium text-gray-900">{material.fileName}</p>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-amber-600">
                    <Eye className="h-4 w-4" />
                    <span>查看</span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {demoMaterials.map((material) => (
                <button
                  key={`${material.type}-${material.fileName}`}
                  onClick={() => handleDemoMaterialClick(material)}
                  className="flex w-full items-center justify-between rounded-lg border p-4 text-left transition-colors hover:border-amber-300 hover:bg-amber-50/30"
                >
                  <div>
                    <p className="text-sm text-gray-500">{material.label}</p>
                    <p className="mt-2 text-sm font-medium text-gray-900">{material.fileName}</p>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-amber-600">
                    <Eye className="h-4 w-4" />
                    <span>查看</span>
                  </div>
                </button>
              ))}
              <p className="pt-1 text-xs text-muted-foreground">以上为演示数据，实际用户完善资料后提交的机构材料将在此处显示并支持在线预览。</p>
            </div>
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
            email={intermediary?.contactEmail} 
          />
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100">
                <Key className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">账户密码</p>
                <p className="text-xs text-gray-500">定期修改密码以保障账户安全</p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/auth/intermediary/change-password">修改密码</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <MaterialPreviewDialog
        open={previewMaterial !== null}
        onOpenChange={(open) => !open && setPreviewMaterial(null)}
        material={previewMaterial}
      />
    </div>
  );
}
