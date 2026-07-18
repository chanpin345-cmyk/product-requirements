'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Building2, FileText, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';

import { createProduct } from '@/lib/product-utils';
import { assignTaskAndNotify } from '@/lib/issuer-service-provider-ops';
import {
  getEnabledIssuanceTaskTemplates,
  applyIssuanceTemplateVariables,
} from '@/lib/issuance-task-template-config';
import { getAllApprovedIntermediaries, type Intermediary } from '@/lib/intermediary-utils';
import { upsertRwaWorkflowState } from '@/lib/rwa-workflow-state';
import { useAuth, type IssuerUser } from '@/contexts/auth-context';

export default function NewAssetPage() {
  const router = useRouter();
  const { user } = useAuth();
  const issuerUser = user?.role === 'issuer' ? (user as IssuerUser) : null;

  const [name, setName] = useState('');
  const [brokerId, setBrokerId] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  // 持牌券商列表（已审批）
  const brokers = useMemo(() => {
    return getAllApprovedIntermediaries().filter((i) => i.type === 'licensed_entity');
  }, []);

  // KYB 审核未通过的发行方不能发行新资产
  if (issuerUser && issuerUser.approvalStatus !== 'kyb_approved') {
    const isRejected = issuerUser.approvalStatus === 'kyb_rejected';
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white p-4 sm:p-6">
        <div className="mx-auto max-w-2xl">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-gray-700" />
                发行新资产
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Badge className={isRejected ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}>
                {isRejected ? 'KYB 审核已驳回' : 'KYB 审核未完成'}
              </Badge>
              <p className="text-sm text-gray-600">
                {isRejected
                  ? `您的企业认证未通过：${issuerUser.rejectionReason || '请补充公司授权书、被授权人身份证或企业证照后重新提交。'}`
                  : '请先完成企业 KYB 审核，审核通过后即可发行新资产。'}
              </p>
              <Link href="/issuer/profile">
                <Button variant="outline">前往企业认证</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error('请填写资产名称');
      return;
    }
    if (!brokerId) {
      toast.error('请选择持牌券商');
      return;
    }

    setLoading(true);
    try {
      const broker = brokers.find((b) => b.id === brokerId);
      if (!broker) {
        toast.error('所选持牌券商不存在或未审批');
        return;
      }

      const issuerName = issuerUser?.companyName || issuerUser?.name || '当前发行方';
      const issuerEmail = issuerUser?.email || 'issuer@example.com';

      // 新流程：发行方只提交名称+选券商，其余字段由券商后台补全
      const product = createProduct({
        name: name.trim(),
        code: `DRAFT-${Date.now()}`,
        ticker: '',
        type: '',
        issuerName,
        issuerEmail,
        totalValue: 0,
        expectedReturn: 0,
        riskLevel: 'medium',
        description: description.trim(),
        underlyingAsset: '',
        underlyingAssetJurisdiction: '',
        chains: [],
        minSubscription: 0,
        maxSubscription: 0,
        currency: 'USD',
        supportedCurrencies: ['USD'],
        serviceProviders: [
          {
            id: broker.id,
            name: broker.name,
            type: broker.type,
            licenseNumber: broker.licenseNumber || '',
            contactPerson: broker.contactPerson,
            contactEmail: broker.contactEmail,
            isPrimary: true,
            agreement: null,
          },
        ],
        primaryServiceProviderId: broker.id,
        primaryServiceProviderIdsByType: { licensed_entity: broker.id },
        enabledServiceProviderTypes: ['licensed_entity'],
      });

      // 写工作流状态：发行方已提交，券商接管
      upsertRwaWorkflowState(
        product.id,
        {
          collaborationStatus: 'materials_in_progress',
          issuerSubmissionStage: 'submitted_to_broker',
          adminInitialReviewStatus: 'pending',
          tokenizationStatus: 'not_ready',
          investorListingStatus: 'not_ready',
          sfcReviewStatus: 'not_submitted',
          latestStatusNote: '发行方已提交资产并指定持牌券商，待券商接管补全资料、选派中介、逐项审核后提交证监会。',
          lastUpdatedBy: '发行方首发提交',
        },
        product,
      );

      // 派发券商的首发任务（只匹配 licensed_entity 类型的模板，不按资产类型过滤——资产类型由券商后续补全）
      const matchedTemplates = getEnabledIssuanceTaskTemplates()
        .filter((t) => t.intermediaryType === 'licensed_entity');
      let dispatchedTaskCount = 0;
      matchedTemplates.forEach((tpl) => {
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + tpl.dueDateOffsetDays);
        const dueDateStr = dueDate.toISOString().split('T')[0];
        const applied = applyIssuanceTemplateVariables(tpl, {
          projectName: product.name,
          issuerName,
          dueDate: dueDateStr,
        });
        assignTaskAndNotify({
          productId: product.id,
          intermediary: broker as Intermediary,
          taskType: applied.taskType,
          description: applied.description,
          dueDate: dueDateStr,
          assignedBy: '发行方首发提交',
          deliverables: applied.deliverables,
        });
        dispatchedTaskCount += 1;
      });

      await new Promise((resolve) => setTimeout(resolve, 1500));
      toast.success('RWA 资产发行申请已提交', {
        description: dispatchedTaskCount > 0
          ? `资产已提交，并已自动派发 ${dispatchedTaskCount} 项首发任务到持牌券商。券商将接管后续全部流程：选派中介、补全资料、逐项审核、提交证监会。`
          : '资产已提交，持牌券商将接管后续全部流程：选派中介、补全资料、逐项审核、提交证监会。',
      });
      router.push('/issuer/assets');
    } catch (error) {
      console.error('Failed to create product:', error);
      toast.error('创建资产失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        {/* 顶部导航 */}
        <div className="mb-6 flex items-center justify-between">
          <Link href="/issuer/assets" className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900">
            <ArrowLeft className="h-4 w-4" />
            返回资产列表
          </Link>
          <PhaseGoalBadge>一期</PhaseGoalBadge>
        </div>

        {/* 标题 */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Building2 className="h-6 w-6 text-gray-700" />
            发行新资产
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            填写资产名称并选择一家持牌券商，提交后券商将接管后续全部流程：选派中介机构、补全资产资料、逐项审核、提交证监会审核、申请管理后台上线。
          </p>
        </div>

        {/* 表单 */}
        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-gray-700" />
              资产发起表单
            </CardTitle>
            <CardDescription>新流程下发行方只需填写基础信息，其余由持牌券商在券商后台补全。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* 资产名称 */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">资产名称 *</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：全球美元货币市场基金 2026"
                className="h-11"
              />
              <p className="text-xs text-gray-400">该名称将作为资产对外展示名称，券商后续可修改。</p>
            </div>

            {/* 持牌券商 */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">持牌券商 *</Label>
              <Select value={brokerId} onValueChange={setBrokerId}>
                <SelectTrigger className="h-11">
                  <SelectValue placeholder="选择持牌券商" />
                </SelectTrigger>
                <SelectContent>
                  {brokers.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}（{b.contactPerson}）
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-400">选择一家持牌券商，提交后该券商将接管后续全部流程。资产类型、底层资产等资料由券商后续补全。</p>
              {(() => {
                const selected = brokers.find((b) => b.id === brokerId);
                if (!selected) return null;
                return (
                  <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-4 space-y-2">
                    <p className="text-sm font-medium text-blue-900">{selected.name} · 联系信息</p>
                    <div className="grid gap-x-6 gap-y-1 text-xs text-blue-800 sm:grid-cols-2">
                      <span>联系人：<b className="font-medium">{selected.contactPerson}</b></span>
                      <span>联系邮箱：<b className="font-medium">{selected.contactEmail}</b></span>
                      <span>联系电话：<b className="font-medium">{selected.contactPhone || '—'}</b></span>
                      <span className="sm:col-span-2">注册地址：<b className="font-medium">{selected.address}</b></span>
                    </div>
                    {selected.description && (
                      <p className="pt-1 text-xs text-blue-700">{selected.description}</p>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* 描述（可选） */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">资产说明（可选）</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="简要描述该资产的用途或发行背景，便于券商理解（可选）"
              />
            </div>

            {/* 流程说明 */}
            <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-4">
              <p className="text-sm font-medium text-blue-900">新发行流程说明</p>
              <ol className="mt-2 space-y-1 text-xs text-blue-800 list-decimal list-inside">
                <li>发行方填写资产名称 + 选择持牌券商（本页）</li>
                <li>券商接管：选派中介机构（律所/会所/审计等）、给中介派任务上传材料</li>
                <li>券商逐项审核通过后，插件钱包签名提交证监会审核</li>
                <li>证监会通过后，券商提交资产资料到管理后台申请上线</li>
                <li>管理后台审核通过，完成上线投资者门户</li>
              </ol>
            </div>

            {/* 提交按钮 */}
            <div className="flex justify-end gap-3 pt-2">
              <Link href="/issuer/assets">
                <Button variant="outline" className="h-11">取消</Button>
              </Link>
              <Button
                onClick={handleSubmit}
                disabled={loading || !name.trim() || !brokerId}
                className="h-11 bg-emerald-600 hover:bg-emerald-700"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    提交中...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    提交发行申请
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
