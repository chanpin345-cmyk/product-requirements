'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Building2, Mail, MapPin, Phone, ShieldCheck, User2, Key, FileBadge2, Calendar, Globe, Eye, CreditCard } from 'lucide-react';
import { useAuth, type IssuerUser } from '@/contexts/auth-context';
import { getEnterpriseOnboardingCleanupStatus, getEnterpriseOnboardingRecord } from '@/lib/enterprise-onboarding';
import { TwoFactorAuthSettings } from '@/components/common/two-factor-auth-settings';
import { MaterialPreviewDialog, type MaterialPreviewData } from '@/components/common/material-preview-dialog';
import { ISSUER_DEMO_MATERIALS } from '@/lib/user-submitted-materials';
import { WarehouseIssuerProfileDialog } from '@/components/issuer/warehouse-issuer-profile-dialog';
import { CreditApplicationDialog } from '@/components/issuer/credit-application-dialog';
import { CreditProgressDialog } from '@/components/issuer/credit-progress-dialog';
import { getWarehouseIssuerProfile } from '@/lib/warehouse-issuer-profile';
import {
  getLatestCreditApplication, getActiveCredit, getCreditApplications, useWarehouseCreditSignal, CREDIT_STATUS_LABELS, isCreditInReview,
  getCreditValidity, CREDIT_REGION_LABELS,
  type WarehouseCreditApplication,
} from '@/lib/warehouse-credit-application';
import { getRemainingCredit } from '@/lib/warehouse-tokenization';

/** V9.59 授信历史折叠区（每轮一行：状态/生效额度或驳回意见/初审复核人/时间） */
function creditHistoryBlock(
  mounted: boolean,
  currentId: string,
  open: boolean,
  onToggle: () => void,
) {
  const apps = mounted ? getCreditApplications().slice().reverse() : [];
  if (apps.length <= 1) return null;
  return (
    <div className="pt-1">
      <button type="button" className="text-xs text-blue-600 hover:underline inline-flex items-center gap-1" onClick={onToggle}>
        授信历史（{apps.length} 轮）
        <span className={`transition-transform inline-block ${open ? 'rotate-90' : ''}`}>›</span>
      </button>
      {open && (
        <div className="mt-2 space-y-1.5">
          {apps.map((a) => (
            <div key={a.id} className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs ${a.id === currentId ? 'border-blue-300 bg-blue-50/60' : 'border-gray-200 bg-gray-50/60'}`}>
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-medium text-gray-700 shrink-0">第 {a.round} 轮</span>
                <span className="text-gray-500 truncate">
                  {a.status === 'approved' ? `已授信 ${(a.finalLimit ?? 0).toLocaleString('zh-CN')} USDC`
                    : a.status === 'rejected' ? `已驳回（${a.rejectedStage === 'second' ? '复核' : '初审'}）· ${a.rejectReason}`
                    : CREDIT_STATUS_LABELS[a.status]}
                </span>
              </div>
              <span className="text-gray-400 shrink-0">{a.firstReviewedBy ? `初审 ${a.firstReviewedBy}` : '—'}{a.secondReviewedBy ? ` · 复核 ${a.secondReviewedBy}` : ''} · {a.submittedAt ? new Date(a.submittedAt).toLocaleDateString('zh-CN') : ''}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function displayProfileValue(value?: string | null) {
  return value && value !== '待补充' ? value : '登录后待补充';
}

function getDocTypeLabel(docType?: string): string {
  if (!docType) return '—';
  if (docType === 'domestic_business_license') return '境内营业执照';
  if (docType === 'overseas_cr_certificate') return '境外 CR 证书';
  return docType;
}

export default function IssuerSettingsPage() {
  const { user } = useAuth();
  const [twoFAEnabled, setTwoFAEnabled] = useState(false);
  // V9.59 仓单业务侧：KYB 企业信息 + 企业预授信（用户资料页归档展示）
  const [kybDialogOpen, setKybDialogOpen] = useState(false);
  // V9.69：授信申请/进度专用弹窗（与 KYB 拆分）
  const [creditApplyDialogOpen, setCreditApplyDialogOpen] = useState(false);
  const [creditProgressDialogOpen, setCreditProgressDialogOpen] = useState(false);
  const [creditHistoryOpen, setCreditHistoryOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const creditSignal = useWarehouseCreditSignal();
  useEffect(() => { setMounted(true); }, [creditSignal]);
  const [previewMaterial, setPreviewMaterial] = useState<MaterialPreviewData | null>(null);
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

  const docTypeLabel = getDocTypeLabel(onboardingRecord?.docType);
  const contactEmail = onboardingRecord?.profile?.contactEmail || issuerUser.contactEmail;
  const jurisdiction = onboardingRecord?.profile?.jurisdiction || issuerUser.jurisdiction;

  const handleMaterialClick = (material: { type: string; label: string; fileName: string }) => {
    setPreviewMaterial({
      label: material.label,
      fileName: material.fileName,
      uploadedAt: onboardingRecord?.uploadedAt,
      status: 'uploaded',
      statusLabel: '已上传',
    });
  };

  const demoMaterials = ISSUER_DEMO_MATERIALS;

  const handleDemoMaterialClick = (material: { type: string; label: string; fileName: string }) => {
    setPreviewMaterial({
      label: material.label,
      fileName: material.fileName,
      uploadedAt: '2026-01-15T09:30:00.000Z',
      status: 'verified',
      statusLabel: '已验证',
      fileSize: '2.4 MB',
      description: '演示数据：实际用户完善资料时提交的企业证照文件将在正式环境显示内容预览。',
    });
  };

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
              <FileBadge2 className="h-4 w-4" />
              证照类型
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{docTypeLabel}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <MapPin className="h-4 w-4" />
              注册管辖区
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(jurisdiction)}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Calendar className="h-4 w-4" />
              注册日期
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(issuerUser.registrationDate)}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Globe className="h-4 w-4" />
              公司官网
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(issuerUser.website)}</p>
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
            <p className="mt-2 text-sm font-medium text-gray-900">{issuerUser.email}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Mail className="h-4 w-4" />
              联系邮箱
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{displayProfileValue(contactEmail)}</p>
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

      {/* V9.59 仓单业务侧：KYB 企业信息卡 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-1.5">
            <Building2 className="h-4 w-4 text-emerald-600" /> 企业信息（仓单代币化 · KYB）
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(() => {
            void mounted;
            const profile = getWarehouseIssuerProfile();
            if (!profile) {
              return (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
                  <div className="text-sm text-amber-800">仓单代币化业务需先完善企业信息（联合登录后）——企业名称 / 证照编码 / 联系邮箱 / 企业证照</div>
                  <Button size="sm" className="bg-amber-600 hover:bg-amber-700 shrink-0" onClick={() => setKybDialogOpen(true)}>去完善</Button>
                </div>
              );
            }
            return (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2 text-sm">
                  <div className="flex justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2"><span className="text-gray-500 shrink-0">企业名称</span><span className="font-medium text-gray-900 text-right">{profile.companyName}</span></div>
                  <div className="flex justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2"><span className="text-gray-500 shrink-0">企业证照编码</span><span className="font-medium font-mono text-xs text-gray-900 text-right">{profile.companyCode}</span></div>
                  <div className="flex justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2"><span className="text-gray-500 shrink-0">联系邮箱</span><span className="font-medium text-gray-900 text-right">{profile.contactEmail}</span></div>
                  <div className="flex justify-between gap-2 rounded-lg border border-gray-200 px-3 py-2"><span className="text-gray-500 shrink-0">企业证照</span><span className="font-medium text-gray-900 text-right">{profile.certificate.fileName}</span></div>
                </div>
                {/* V9.75：双主体客户信息清单摘要（旧存档缺省提示重新完善） */}
                {profile._v === 2 && profile.hkCompany && profile.mainlandCompany ? (
                  <div className="rounded-lg border border-gray-200 bg-gray-50/60 px-3 py-2 text-xs text-gray-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium text-gray-700">客户信息及资料清单：</span>
                    <span>香港公司 {profile.hkCompany.companyName || '—'}</span>
                    <span className="text-gray-300">·</span>
                    <span>内地公司 {profile.mainlandCompany.companyName || '—'}</span>
                    <span className="text-gray-300">·</span>
                    <span>股东/管理层 {(profile.managementRows ?? []).filter((r) => r.name.trim() && r.idNumber.trim()).length} 人</span>
                  </div>
                ) : (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">KYB 存档为旧版结构（缺客户信息及资料清单）——请点击下方按钮重新完善</div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-400 flex items-center gap-1"><ShieldCheck className="h-3 w-3 text-emerald-600" /> 完善于 {new Date(profile.completedAt).toLocaleString('zh-CN')}</span>
                  <Button variant="outline" size="sm" onClick={() => setKybDialogOpen(true)}>查看 / 更新企业信息</Button>
                </div>
              </div>
            );
          })()}
        </CardContent>
      </Card>

      {/* V9.59 仓单业务侧：企业预授信卡（四态完整展示） */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-1.5">
            <CreditCard className="h-4 w-4 text-blue-600" /> 企业预授信（汇银 · 质押借款额度上限）
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(() => {
            const creditLatest: WarehouseCreditApplication | null = mounted ? getLatestCreditApplication() : null;
            const active = mounted ? getActiveCredit() : null;
            const rem = mounted ? getRemainingCredit() : { hasCredit: false, limit: 0, occupied: 0, remaining: 0 };
            if (!creditLatest) {
              return (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
                  <div className="text-sm text-amber-800">未申请企业预授信——授信额度生效后作为质押借款核定金额的硬上限</div>
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700 shrink-0" onClick={() => setCreditApplyDialogOpen(true)}>去申请</Button>
                </div>
              );
            }
            if (isCreditInReview(creditLatest)) {
              return (
                <div className="space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
                    <div className="text-sm text-blue-800">{CREDIT_STATUS_LABELS[creditLatest.status]} · 第 {creditLatest.round} 轮申请</div>
                    <Button variant="outline" size="sm" className="shrink-0" onClick={() => setCreditProgressDialogOpen(true)}>查看进度</Button>
                  </div>
                  {creditLatest.status === 'pending_second' && creditLatest.firstReviewedBy && (
                    <p className="text-xs text-gray-500">初审：{creditLatest.firstReviewedBy} 核定授信额度 {creditLatest.creditLimit?.toLocaleString('zh-CN')} USDC · {creditLatest.firstReviewedAt ? new Date(creditLatest.firstReviewedAt).toLocaleString('zh-CN') : ''}</p>
                  )}
                </div>
              );
            }
            if (active) {
              // V9.67 修订四：授信信息完整展示——三要素（额度/利率/期限）+ 占用/剩余/有效期 + 地区/负责人；过期红卡化
              const validity = getCreditValidity();
              const expired = !validity.withinTerm;
              return (
                <div className="space-y-2">
                  <div className="grid gap-3 sm:grid-cols-3 text-sm">
                    <div className={`rounded-lg border px-3 py-2 ${expired ? 'border-red-200 bg-red-50/60' : 'border-emerald-200 bg-emerald-50/60'}`}>
                      <div className="text-xs text-gray-500">生效授信额度</div>
                      <div className={`font-bold text-base ${expired ? 'text-red-800' : 'text-emerald-800'}`}>{rem.limit.toLocaleString('zh-CN')} USDC</div>
                    </div>
                    <div className="rounded-lg border border-gray-200 px-3 py-2"><div className="text-xs text-gray-500">授信利率</div><div className={`font-bold text-base ${expired ? 'text-red-700' : 'text-gray-800'}`}>{active.finalAnnualRate ? `${active.finalAnnualRate}% 年化` : '—'}</div></div>
                    <div className="rounded-lg border border-gray-200 px-3 py-2"><div className="text-xs text-gray-500">授信期限</div><div className={`font-bold text-base ${expired ? 'text-red-700' : 'text-gray-800'}`}>{active.finalTermDays ? `${active.finalTermDays} 天` : '长期有效'}</div></div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3 text-sm">
                    <div className="rounded-lg border border-gray-200 px-3 py-2"><div className="text-xs text-gray-500">在途占用</div><div className="font-semibold text-gray-800">{rem.occupied.toLocaleString('zh-CN')} USDC</div></div>
                    <div className="rounded-lg border border-gray-200 px-3 py-2"><div className="text-xs text-gray-500">剩余可用</div><div className={`font-bold ${rem.remaining > 0 ? 'text-emerald-700' : 'text-red-600'}`}>{rem.remaining.toLocaleString('zh-CN')} USDC</div></div>
                    <div className={`rounded-lg border px-3 py-2 ${expired ? 'border-red-200 bg-red-50/60' : 'border-gray-200'}`}>
                      <div className="text-xs text-gray-500">授信有效期</div>
                      <div className={`font-semibold text-base ${expired ? 'text-red-700' : 'text-gray-800'}`}>{validity.expiresAt ? `至 ${validity.expiresAt.toLocaleDateString('zh-CN')}（剩 ${validity.remainingDays} 天）` : '长期有效'}</div>
                    </div>
                  </div>
                  <div className="text-xs text-gray-500">
                    公司所属地区：{creditLatest.companyRegion ? CREDIT_REGION_LABELS[creditLatest.companyRegion] : '未标注'}
                    {creditLatest.contactPerson && <> · 授信负责人：{creditLatest.contactPerson}（{creditLatest.contactTitle || '—'} · {creditLatest.contactPhone || '—'}）</>}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-400">初审 {creditLatest.firstReviewedBy} · 复核 {creditLatest.secondReviewedBy} · 生效于 {creditLatest.secondReviewedAt ? new Date(creditLatest.secondReviewedAt).toLocaleString('zh-CN') : ''}</span>
                    <Button variant="outline" size="sm" onClick={() => setCreditApplyDialogOpen(true)}>调整授信（重新申请）</Button>
                  </div>
                  {creditHistoryBlock(mounted, creditLatest.id, creditHistoryOpen, () => setCreditHistoryOpen(!creditHistoryOpen))}
                </div>
              );
            }
            return (
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3">
                  <div className="text-sm text-red-700">授信申请被驳回（第 {creditLatest.round} 轮 · {creditLatest.rejectedStage === 'second' ? '复核' : '初审'}阶段）：{creditLatest.rejectReason}</div>
                  <Button size="sm" className="bg-red-600 hover:bg-red-700 shrink-0" onClick={() => setCreditApplyDialogOpen(true)}>修改并重新提交</Button>
                </div>
                <p className="text-xs text-gray-400">驳回人 {creditLatest.rejectedBy} · {creditLatest.rejectedAt ? new Date(creditLatest.rejectedAt).toLocaleString('zh-CN') : ''}</p>
                {creditHistoryBlock(mounted, creditLatest.id, creditHistoryOpen, () => setCreditHistoryOpen(!creditHistoryOpen))}
              </div>
            );
          })()}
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
                <button
                  key={`${material.type}-${material.fileName}`}
                  onClick={() => handleMaterialClick(material)}
                  className="flex w-full items-center justify-between rounded-lg border p-4 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/30"
                >
                  <div>
                    <p className="text-sm text-gray-500">{material.label}</p>
                    <p className="mt-2 text-sm font-medium text-gray-900">{material.fileName}</p>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-indigo-600">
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
                  className="flex w-full items-center justify-between rounded-lg border p-4 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/30"
                >
                  <div>
                    <p className="text-sm text-gray-500">{material.label}</p>
                    <p className="mt-2 text-sm font-medium text-gray-900">{material.fileName}</p>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-indigo-600">
                    <Eye className="h-4 w-4" />
                    <span>查看</span>
                  </div>
                </button>
              ))}
              <p className="pt-1 text-xs text-muted-foreground">以上为演示数据，实际用户完善资料后提交的企业材料将在此处显示并支持在线预览。</p>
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

      <MaterialPreviewDialog
        open={previewMaterial !== null}
        onOpenChange={(open) => !open && setPreviewMaterial(null)}
        material={previewMaterial}
      />

      {/* V9.59 KYB 企业信息 / 授信弹窗（与工作台共用组件） */}
      <WarehouseIssuerProfileDialog open={kybDialogOpen} onOpenChange={setKybDialogOpen} />
      <CreditApplicationDialog open={creditApplyDialogOpen} onOpenChange={setCreditApplyDialogOpen} />
      <CreditProgressDialog open={creditProgressDialogOpen} onOpenChange={setCreditProgressDialogOpen} />
    </div>
  );
}
