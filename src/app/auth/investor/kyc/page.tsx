'use client';

import { useRef, useState, Suspense, type Dispatch, type SetStateAction } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { 
  ArrowLeft, CheckCircle2, Clock, XCircle, Shield, User, Building2, 
  Trophy, AlertTriangle, Loader2, FileText, Camera, Home, CreditCard,
  ChevronRight, Info, Users, TrendingUp, Wallet, Target
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getDefaultInvestorKycReviewSteps, useAuth } from '@/contexts/auth-context';
import type { KYCStatus } from '@/contexts/auth-context';
import { normalizeInvestorKycStep } from '@/lib/investor-certification-flow';
import { cn } from '@/lib/utils';

// 投资者类型对应的KYC流程说明
const INVESTOR_FLOW_DESCRIPTIONS = {
  retail: {
    title: '普通投资者认证流程',
    icon: User,
    color: 'gray',
    requirements: [
      { icon: FileText, text: '身份证件（护照或身份证）' },
      { icon: Camera, text: '人脸识别验证' },
      { icon: Home, text: '地址证明（3个月内账单）' },
      { icon: Target, text: '风险评估问卷' },
    ],
    description: '完成基础KYC后可浏览和管理资料，发起认购前仍需升级为合格投资者'
  },
  accredited: {
    title: '合格投资者认证流程',
    icon: Trophy,
    color: 'amber',
    requirements: [
      { icon: User, text: '基础KYC认证（身份证件+人脸+地址）' },
      { icon: Wallet, text: '资产验证（银行资产、投资账户或收入证明）' },
      { icon: Target, text: '风险测评' },
      { icon: FileText, text: 'RWA专业知识测评' },
      { icon: Shield, text: '免责条款确认' },
    ],
    description: '完成财务资质认证后，解锁高收益产品投资权限'
  },
  institutional: {
    title: '机构投资者认证流程',
    icon: Building2,
    color: 'blue',
    requirements: [
      { icon: Building2, text: '公司注册证书、公司章程、公司地址证明' },
      { icon: Users, text: '持股结构图（标注≥25%股东）' },
      { icon: Shield, text: '董事身份证明+人脸验证' },
      { icon: User, text: 'UBO实控人KYC（持股≥25%股东）' },
      { icon: Wallet, text: '机构资产验证' },
      { icon: Target, text: '风险测评' },
      { icon: FileText, text: 'RWA专业知识测评' },
      { icon: Shield, text: '免责条款确认' },
    ],
    description: '完成企业KYB认证后，解锁机构级投资权限'
  }
};

interface InvestorKycFormData {
  idType: string;
  idNumber: string;
  idVerified: boolean;
  faceVerified: boolean;
  addressVerified: boolean;
  assetProof: boolean;
  incomeProof: boolean;
  companyCert: boolean;
  companyDoc: boolean;
  companyAddressProof: boolean;
  shareholdingChart: boolean;
  directorIdDoc: boolean;
  directorFace: boolean;
  ubo1Id: boolean;
  ubo1Face: boolean;
  ubo2Id: boolean;
  ubo2Face: boolean;
  investmentExperience: string;
  riskTolerance: string;
  investmentGoal: string;
  companyName: string;
  companyRegistrationNumber: string;
  companyJurisdiction: string;
  companyRegistrationDate: string;
  companyAddress: string;
  companyWebsite: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
}

interface KycStepFormProps {
  formData: InvestorKycFormData;
  setFormData: Dispatch<SetStateAction<InvestorKycFormData>>;
  onComplete: () => void;
  loading?: boolean;
}

type ReviewResult = 'submitted' | 'approved' | 'rejected' | null;

type AuthStep = { id: string; label: string; icon: typeof User };

function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function getNextYearIsoDate() {
  const nextYear = new Date();
  nextYear.setFullYear(nextYear.getFullYear() + 1);
  return nextYear.toISOString().slice(0, 10);
}

function KYCContent() {
  const searchParams = useSearchParams();
  const { user, updateUser } = useAuth();
  const status = searchParams.get('status');
  const stepParam = searchParams.get('step');
  const shouldOpenTargetedForm = Boolean(stepParam || status === 'expired');
  
  const [step, setStep] = useState(shouldOpenTargetedForm ? 1 : 0); // 0: 流程说明, 1: 认证表单
  const [currentFormStep, setCurrentFormStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [reviewResult, setReviewResult] = useState<ReviewResult>(null);
  const [formData, setFormData] = useState({
    // Basic KYC (预填演示数据)
    idType: 'id_card',
    idNumber: '310101199001011234',
    idVerified: true,
    faceVerified: true,
    addressVerified: true,
    // Financial KYC (Accredited)
    assetProof: true,
    incomeProof: true,
    // Company KYB (Institutional)
    companyCert: true,
    companyDoc: true,
    companyAddressProof: true,
    shareholdingChart: true,
    // Director KYC (Institutional)
    directorIdDoc: true,
    directorFace: true,
    // UBO KYC (Institutional)
    ubo1Id: true,
    ubo1Face: true,
    ubo2Id: true,
    ubo2Face: true,
    // Risk Assessment
    investmentExperience: '5_plus_years',
    riskTolerance: 'balanced',
    // Company Info (Institutional)
    companyName: '',
    companyRegistrationNumber: '',
    companyJurisdiction: '',
    companyRegistrationDate: '',
    companyAddress: '',
    companyWebsite: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    investmentGoal: 'wealth_growth',
  });

  const targetParam = searchParams.get('target');
  const isUpgradeFlow = searchParams.get('from') === 'upgrade';
  const redirect = searchParams.get('redirect') || '/investor/assets';
  const isSubscriptionRedirect = redirect.includes('/investor/subscribe/');
  const investorType = (targetParam === 'accredited' || targetParam === 'institutional')
    ? targetParam
    : user?.investorType || 'retail';
  const flowInfo = INVESTOR_FLOW_DESCRIPTIONS[investorType];
  const FlowIcon = flowInfo.icon;

  // 计算认证步骤
  const getAuthSteps = (): AuthStep[] => {
    const steps: AuthStep[] = [];
    
    if (investorType === 'retail') {
      steps.push({ id: 'basic', label: '基础身份认证', icon: User });
      steps.push({ id: 'risk', label: '风险评估', icon: AlertTriangle });
    } else if (investorType === 'accredited') {
      steps.push({ id: 'basic', label: '基础身份认证', icon: User });
      steps.push({ id: 'financial', label: '资产验证', icon: CreditCard });
      steps.push({ id: 'risk', label: '风险测评', icon: AlertTriangle });
      steps.push({ id: 'rwa', label: 'RWA测评', icon: FileText });
      steps.push({ id: 'disclaimer', label: '免责条款', icon: Shield });
    } else {
      steps.push({ id: 'company', label: 'KYB认证', icon: Building2 });
      steps.push({ id: 'director', label: '董事认证', icon: Shield });
      steps.push({ id: 'ubo', label: 'UBO认证', icon: Users });
      steps.push({ id: 'financial', label: '资产验证', icon: CreditCard });
      steps.push({ id: 'risk', label: '风险测评', icon: AlertTriangle });
      steps.push({ id: 'rwa', label: 'RWA测评', icon: FileText });
      steps.push({ id: 'disclaimer', label: '免责条款', icon: Shield });
    }
    
    return steps;
  };

  const allAuthSteps = getAuthSteps();
  const isInstitutional = investorType === 'institutional';
  const normalizedStepParam = normalizeInvestorKycStep(stepParam);
  const rejectedReviewStep = user?.kycReviewSteps?.find((item) => item.status === 'rejected');
  const rejectedFormStep = normalizeInvestorKycStep(rejectedReviewStep?.key);
  const isExpiredUpdate = status === 'expired';
  const expiredFormStep = normalizedStepParam || (
    isExpiredUpdate
      ? isInstitutional
        ? 'company'
        : 'basic'
      : null
  );
  const requestedFormStep = normalizedStepParam || (status === 'rejected' || user?.kycStatus === 'rejected' ? rejectedFormStep : null) || expiredFormStep;
  const isTargetedUpdate = Boolean(requestedFormStep);
  const authSteps = isTargetedUpdate
    ? allAuthSteps.filter((item) => item.id === requestedFormStep)
    : allAuthSteps;
  const progressPercent = ((currentFormStep) / authSteps.length) * 100;
  const pendingStatus = isInstitutional ? 'kyb_pending' : investorType === 'accredited' ? 'accredited_pending' : 'basic_pending';
  const qualifiedLabel = isInstitutional ? '合格机构投资者' : investorType === 'accredited' ? '合格个人投资者' : '普通投资者';
  const requestedStepIndex = requestedFormStep ? allAuthSteps.findIndex((item) => item.id === requestedFormStep || item.label.includes(requestedFormStep)) : -1;
  const failedStepIndex = requestedStepIndex >= 0 ? requestedStepIndex : isInstitutional ? 3 : 1;
  const failedStepLabel = allAuthSteps[failedStepIndex]?.label || authSteps[0]?.label || '资产验证';
  const activeStepId = authSteps[currentFormStep]?.id || authSteps[0]?.id;
  const canSubscribeAfterApproval = investorType === 'accredited' || investorType === 'institutional';
  const rejectionReason = isInstitutional
    ? '审计财务报表或投资授权文件不完整，请补充可核验的机构资产证明。'
    : '资产证明文件不完整或账户归属无法确认，请重新提交银行资产或投资账户证明。';

  // 提交认证
  const handleSubmitKyc = async () => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 2000));

    updateUser({
      investorType,
      kycStatus: pendingStatus as KYCStatus,
      kycRejectedStep: undefined,
      kycRejectionReason: undefined,
      kycVerifiedAt: requestedFormStep === 'basic' || (!isTargetedUpdate && !isInstitutional) ? getTodayIsoDate() : user?.kycVerifiedAt,
      kycExpiresAt: requestedFormStep === 'basic' || (!isTargetedUpdate && !isInstitutional) ? getNextYearIsoDate() : user?.kycExpiresAt,
      kybVerifiedAt: requestedFormStep === 'company' || (!isTargetedUpdate && isInstitutional) ? getTodayIsoDate() : user?.kybVerifiedAt,
      kybExpiresAt: requestedFormStep === 'company' || (!isTargetedUpdate && isInstitutional) ? getNextYearIsoDate() : user?.kybExpiresAt,
      ...(isInstitutional ? {
        companyName: formData.companyName.trim(),
        companyRegistrationNumber: formData.companyRegistrationNumber.trim(),
        companyJurisdiction: formData.companyJurisdiction.trim(),
        companyAddress: formData.companyAddress.trim(),
        contactName: formData.contactName.trim(),
        contactPhone: formData.contactPhone.trim(),
        contactEmail: formData.contactEmail.trim(),
      } : {}),
      kycReviewSteps: (user?.kycReviewSteps?.length ? user.kycReviewSteps : getDefaultInvestorKycReviewSteps({ investorType, kycStatus: pendingStatus as KYCStatus })).map((item) => {
        const formStepId = normalizeInvestorKycStep(item.key) || item.key;
        if (!isTargetedUpdate || formStepId === requestedFormStep) {
          return {
            ...item,
            status: 'pending' as const,
            submittedAt: new Date().toISOString(),
            comment: undefined,
          };
        }
        return item.status === 'rejected' ? { ...item, status: 'needs_review' as const } : item;
      }),
    });
    setReviewResult('submitted');
    setLoading(false);
  };

  const showRejectedExample = () => {
    updateUser({
      investorType,
      kycStatus: 'rejected',
      kycRejectedStep: failedStepLabel,
      kycRejectionReason: rejectionReason,
      kycReviewSteps: getDefaultInvestorKycReviewSteps({ investorType, kycStatus: 'rejected' }).map((item) =>
        item.key === 'asset' ? { ...item, status: 'rejected', comment: rejectionReason } : item
      ),
    });
    setReviewResult('rejected');
  };

  const retryFailedStep = () => {
    setReviewResult(null);
    setStep(1);
    setCurrentFormStep(0);
    setFormData((current) => ({
      ...current,
      assetProof: requestedFormStep === 'financial' ? false : current.assetProof,
      incomeProof: requestedFormStep === 'financial' ? false : current.incomeProof,
      companyAddressProof: requestedFormStep === 'company' ? false : current.companyAddressProof,
      shareholdingChart: requestedFormStep === 'company' ? false : current.shareholdingChart,
    }));
  };

  if (reviewResult) {
    const isApproved = reviewResult === 'approved';
    const isSubmitted = reviewResult === 'submitted';

    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
        <div className="container mx-auto px-4 py-8 max-w-3xl">
          <Button variant="ghost" asChild className="mb-6">
            <Link href="/auth/investor/upgrade">
              <ArrowLeft className="h-4 w-4 mr-2" />
              返回升级认证
            </Link>
          </Button>

          <Card className={cn(
            'overflow-hidden',
            isApproved ? 'border-emerald-200' : isSubmitted ? 'border-amber-200' : 'border-red-200'
          )}>
            <CardHeader className={cn(
              isApproved ? 'bg-emerald-50' : isSubmitted ? 'bg-amber-50' : 'bg-red-50'
            )}>
              <div className="flex items-start gap-4">
                <div className={cn(
                  'h-12 w-12 rounded-full flex items-center justify-center shrink-0',
                  isApproved ? 'bg-emerald-100' : isSubmitted ? 'bg-amber-100' : 'bg-red-100'
                )}>
                  {isApproved ? (
                    <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                  ) : isSubmitted ? (
                    <Clock className="h-6 w-6 text-amber-600" />
                  ) : (
                    <XCircle className="h-6 w-6 text-red-600" />
                  )}
                </div>
                <div>
                  <CardTitle className={cn(
                    'text-xl',
                    isApproved ? 'text-emerald-950' : isSubmitted ? 'text-amber-950' : 'text-red-950'
                  )}>
                    {isApproved ? '升级认证已通过' : isSubmitted ? '升级认证已提交' : '升级认证未通过'}
                  </CardTitle>
                  <CardDescription className={cn(
                    'mt-2',
                    isApproved ? 'text-emerald-700' : isSubmitted ? 'text-amber-700' : 'text-red-700'
                  )}>
                    {isApproved
                      ? canSubscribeAfterApproval
                        ? `您已完成${qualifiedLabel}认证，可以发起 RWA 产品认购。`
                        : `您已完成${qualifiedLabel}基础认证，发起认购前仍需升级为合格投资者。`
                      : isSubmitted
                        ? `您的${qualifiedLabel}资料已提交管理后台审核，审核结果会同步回投资者门户。`
                      : `平台审核发现「${failedStepLabel}」需补充材料，请按原因重新提交。`}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              <div className="grid grid-cols-3 gap-3">
                {['资料提交', '平台审核', isApproved ? '认证通过' : isSubmitted ? '等待结果' : '认证退回'].map((item, index) => (
                  <div
                    key={item}
                    className={cn(
                      'rounded-lg border p-3 text-center text-sm',
                      isSubmitted
                        ? index === 0
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                      : index < 2 || isApproved
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-red-200 bg-red-50 text-red-800'
                    )}
                  >
                    <div className="mb-1 flex justify-center">
                      {isSubmitted && index > 0 ? (
                        <Clock className="h-4 w-4" />
                      ) : index < 2 || isApproved ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <XCircle className="h-4 w-4" />
                      )}
                    </div>
                    {item}
                  </div>
                ))}
              </div>

              {isApproved ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                  <p className="font-medium text-emerald-950">投资权限已开通</p>
                  <p className="mt-1 text-sm text-emerald-700">
                    {canSubscribeAfterApproval
                      ? `当前身份已更新为「${qualifiedLabel}」，可进入投资广场选择 RWA 资产并发起认购。`
                      : '当前仅完成基础认证。普通投资者可浏览产品，认购前需要继续完成合格投资者升级认证。'}
                  </p>
                </div>
              ) : isSubmitted ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <p className="font-medium text-amber-950">等待管理后台审核</p>
                  <p className="mt-1 text-sm text-amber-700">
                    管理员可在“管理后台 / 合格投资者审核”中搜索 {user?.email || '当前投资者邮箱'}，查看 KYC/KYB、资产认证和测评资料，并执行通过或驳回。
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                  <p className="font-medium text-red-950">未通过原因</p>
                  <p className="mt-1 text-sm text-red-700">{rejectionReason}</p>
                  <p className="mt-3 text-xs text-red-600">
                    重新提交时仅需补充「{failedStepLabel}」材料，已通过的 KYC/KYB、风险测评、RWA 测评和免责条款无需重复填写。
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row">
                {isApproved ? (
                  <>
                    {canSubscribeAfterApproval ? (
                      <Button asChild className="flex-1">
                        <Link href={redirect}>开始投资认购</Link>
                      </Button>
                    ) : (
                      <Button asChild className="flex-1">
                        <Link href="/auth/investor/upgrade">继续升级认证</Link>
                      </Button>
                    )}
                    <Button asChild variant="outline" className="flex-1">
                      <Link href="/investor/settings">查看个人中心</Link>
                    </Button>
                    <Button variant="ghost" className="flex-1" onClick={showRejectedExample}>
                      查看未通过示例
                    </Button>
                  </>
                ) : isSubmitted ? (
                  <>
                    <Button asChild className="flex-1">
                      <Link href="/investor">查看我的仪表盘</Link>
                    </Button>
                    <Button asChild variant="outline" className="flex-1">
                      <Link href="/investor/settings?tab=certification">查看认证状态</Link>
                    </Button>
                  </>
                ) : (
                  <>
                    <Button className="flex-1" onClick={retryFailedStep}>
                      重新提交{failedStepLabel}
                    </Button>
                    <Button asChild variant="outline" className="flex-1">
                      <Link href="/investor/settings">查看认证状态</Link>
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // 显示被拒绝状态
  if ((status === 'rejected' || user?.kycStatus === 'rejected') && !requestedFormStep) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <Button variant="ghost" asChild className="mb-6">
            <Link href={redirect}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              返回
            </Link>
          </Button>
          
          <Card className="border-red-200 bg-red-50">
            <CardContent className="pt-6 text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <XCircle className="h-8 w-8 text-red-600" />
              </div>
              <h1 className="text-xl font-bold text-red-900 mb-2">认证申请未通过</h1>
              <p className="text-red-700 mb-4">
                很抱歉，您的{flowInfo.title}审核未通过
              </p>
              <div className="mb-6 rounded-lg border border-red-200 bg-white p-3 text-left text-sm text-red-700">
                <p><span className="font-semibold">驳回原因：</span>{user?.kycRejectionReason || rejectionReason}</p>
                <p className="mt-2 text-xs">请点击下方按钮更新对应材料，重新提交后会回到管理后台审核队列。</p>
              </div>
              <Button onClick={retryFailedStep} className="w-full">
                重新提交{user?.kycRejectedStep || failedStepLabel}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // 显示审核中或已通过状态
  if (!isUpgradeFlow && (user?.kycStatus?.includes('pending') || user?.kycStatus?.includes('verified'))) {
    const isVerified = user?.kycStatus?.includes('verified');
    
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <Button variant="ghost" asChild className="mb-6">
            <Link href="/investor/assets">
              <ArrowLeft className="h-4 w-4 mr-2" />
              返回
            </Link>
          </Button>
          
          <Card className={isVerified ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}>
            <CardContent className="pt-6 text-center">
              <div className={cn(
                "w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4",
                isVerified ? 'bg-emerald-100' : 'bg-amber-100'
              )}>
                {isVerified ? (
                  <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                ) : (
                  <Clock className="h-8 w-8 text-amber-600" />
                )}
              </div>
              <h1 className="text-xl font-bold mb-2" style={{ color: isVerified ? '#065f46' : '#92400e' }}>
                {isVerified ? '认证已通过' : '认证审核中'}
              </h1>
              <p style={{ color: isVerified ? '#065f46' : '#92400e' }}>
                {isVerified ? `您已完成${flowInfo.title}` : '我们将在1-3个工作日内完成审核'}
              </p>
              
              {!isVerified && (
                <div className="mt-4 p-3 bg-amber-100 rounded-lg text-left">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-800">
                      审核期间部分功能可能受到限制，请耐心等待
                    </p>
                  </div>
                </div>
              )}
              
              {isVerified && (
                <Button asChild className="w-full mt-4">
                  <Link href={redirect}>开始投资</Link>
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // 步骤0: 显示认证流程说明
  if (step === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          {/* Header */}
          <Button variant="ghost" asChild className="mb-6">
            <Link href={redirect}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              返回
            </Link>
          </Button>

          {/* 流程说明卡片 */}
          <Card className="mb-6">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className={cn(
                  'h-12 w-12 rounded-full flex items-center justify-center',
                  flowInfo.color === 'gray' ? 'bg-gray-100' : 
                  flowInfo.color === 'amber' ? 'bg-amber-100' : 'bg-blue-100'
                )}>
                  <FlowIcon className={cn(
                    'h-6 w-6',
                    flowInfo.color === 'gray' ? 'text-gray-600' : 
                    flowInfo.color === 'amber' ? 'text-amber-600' : 'text-blue-600'
                  )} />
                </div>
                <div>
                  <CardTitle className="text-lg">{flowInfo.title}</CardTitle>
                  <CardDescription>{flowInfo.description}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {flowInfo.requirements.map((req, index) => {
                  const Icon = req.icon;
                  return (
                    <div key={index} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                      <div className="h-8 w-8 rounded-full bg-white flex items-center justify-center">
                        <Icon className="h-4 w-4 text-slate-600" />
                      </div>
                      <span className="text-sm text-slate-700">{req.text}</span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* 材料准备提示 */}
          <Card className="mb-6 border-blue-200 bg-blue-50">
            <CardContent className="pt-4">
              <div className="flex items-start gap-3">
                <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-blue-900 mb-2">准备材料</p>
                  <ul className="text-sm text-blue-700 space-y-1 list-disc list-inside">
                    <li>请确保证件照片清晰可读</li>
                    <li>地址证明需在近3个月内开具</li>
                    <li>{investorType === 'institutional' ? '机构投资者需准备公司盖章文件' : '个人投资者需准备资产或收入证明'}</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 开始认证按钮 */}
          <Button 
            onClick={() => setStep(1)} 
            className="w-full h-12 text-base"
          >
            开始认证
            <ChevronRight className="h-5 w-5 ml-2" />
          </Button>

          {/* 流程进度条 */}
          <div className="mt-8">
            <p className="text-sm text-gray-500 mb-2 text-center">认证流程共 {authSteps.length} 个步骤</p>
            <div className="flex justify-center gap-1">
              {authSteps.map((_, index) => (
                <div key={index} className="h-1.5 w-8 rounded-full bg-slate-200" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 步骤1: 认证表单
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="sm" onClick={() => setStep(0)}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            返回
          </Button>
          <div>
            <h1 className="text-lg font-bold text-gray-900">身份认证</h1>
            <p className="text-sm text-gray-500">步骤 {currentFormStep + 1} / {authSteps.length}</p>
          </div>
        </div>

        {/* 进度条 */}
        <div className="mb-6">
          <Progress value={progressPercent} className="h-2" />
          <div className="flex justify-between mt-2">
            {authSteps.map((s, index) => {
              const Icon = s.icon;
              return (
                <div key={s.id} className="flex flex-col items-center">
                  <div className={cn(
                    'h-8 w-8 rounded-full flex items-center justify-center text-xs font-medium',
                    index < currentFormStep ? 'bg-emerald-100 text-emerald-600' :
                    index === currentFormStep ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-400'
                  )}>
                    {index < currentFormStep ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  </div>
                  <span className={cn(
                    'text-xs mt-1',
                    index <= currentFormStep ? 'text-gray-700' : 'text-gray-400'
                  )}>{s.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 表单内容 */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            {activeStepId === 'basic' && investorType === 'retail' && (
              <BasicKYCFormRetail formData={formData} setFormData={setFormData} onComplete={isTargetedUpdate ? handleSubmitKyc : () => setCurrentFormStep(1)} />
            )}
            {activeStepId === 'basic' && investorType === 'accredited' && (
              <BasicKYCFormAccredited formData={formData} setFormData={setFormData} onComplete={isTargetedUpdate ? handleSubmitKyc : () => setCurrentFormStep(1)} />
            )}
            {activeStepId === 'company' && investorType === 'institutional' && (
              <CompanyKYBForm formData={formData} setFormData={setFormData} onComplete={isTargetedUpdate ? handleSubmitKyc : () => setCurrentFormStep(1)} />
            )}
            {activeStepId === 'risk' && investorType === 'retail' && (
              <RiskAssessmentForm formData={formData} setFormData={setFormData} onComplete={handleSubmitKyc} loading={loading} />
            )}
            {activeStepId === 'financial' && investorType === 'accredited' && (
              <FinancialKYCForm formData={formData} setFormData={setFormData} onComplete={isTargetedUpdate ? handleSubmitKyc : () => setCurrentFormStep(2)} />
            )}
            {activeStepId === 'director' && investorType === 'institutional' && (
              <DirectorKYCForm formData={formData} setFormData={setFormData} onComplete={isTargetedUpdate ? handleSubmitKyc : () => setCurrentFormStep(2)} />
            )}
            {activeStepId === 'risk' && investorType === 'accredited' && (
              <RiskAssessmentForm formData={formData} setFormData={setFormData} onComplete={isTargetedUpdate ? handleSubmitKyc : () => setCurrentFormStep(3)} loading={loading} />
            )}
            {activeStepId === 'ubo' && investorType === 'institutional' && (
              <UBOKYCForm formData={formData} setFormData={setFormData} onComplete={isTargetedUpdate ? handleSubmitKyc : () => setCurrentFormStep(3)} />
            )}
            {activeStepId === 'financial' && investorType === 'institutional' && (
              <InstitutionalAssetVerificationForm formData={formData} setFormData={setFormData} onComplete={isTargetedUpdate ? handleSubmitKyc : () => setCurrentFormStep(4)} />
            )}
            {activeStepId === 'rwa' && investorType === 'accredited' && (
              <RWAAssessmentForm onComplete={isTargetedUpdate ? handleSubmitKyc : () => setCurrentFormStep(4)} />
            )}
            {activeStepId === 'risk' && investorType === 'institutional' && (
              <RiskAssessmentForm formData={formData} setFormData={setFormData} onComplete={isTargetedUpdate ? handleSubmitKyc : () => setCurrentFormStep(5)} loading={loading} />
            )}
            {activeStepId === 'disclaimer' && investorType === 'accredited' && (
              <DisclaimerForm onComplete={handleSubmitKyc} loading={loading} investorType={investorType} />
            )}
            {activeStepId === 'rwa' && investorType === 'institutional' && (
              <RWAAssessmentForm onComplete={isTargetedUpdate ? handleSubmitKyc : () => setCurrentFormStep(6)} />
            )}
            {activeStepId === 'disclaimer' && investorType === 'institutional' && (
              <DisclaimerForm onComplete={handleSubmitKyc} loading={loading} investorType={investorType} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ============ 表单组件 ============

// Retail - 基础KYC表单
function BasicKYCFormRetail({ formData, setFormData, onComplete }: KycStepFormProps) {
  const [subStep, setSubStep] = useState(0);
  const [loading, setLoading] = useState(false);

  const handleNext = async () => {
    if (subStep < 2) {
      setLoading(true);
      await new Promise(r => setTimeout(r, 1000));
      setLoading(false);
      setSubStep(subStep + 1);
    } else {
      onComplete();
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-lg font-bold text-gray-900">基础身份认证</h2>
        <p className="text-sm text-gray-500">
          {subStep === 0 && '第1步：上传身份证件'}
          {subStep === 1 && '第2步：人脸识别验证'}
          {subStep === 2 && '第3步：地址证明'}
        </p>
      </div>

      {subStep === 0 && (
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">证件类型</label>
            <div className="flex gap-2">
              <Button
                variant={formData.idType === 'id_card' ? 'default' : 'outline'}
                className="flex-1"
                onClick={() => setFormData({ ...formData, idType: 'id_card' })}
              >
                身份证
              </Button>
              <Button
                variant={formData.idType === 'passport' ? 'default' : 'outline'}
                className="flex-1"
                onClick={() => setFormData({ ...formData, idType: 'passport' })}
              >
                护照
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">证件号码</label>
            <input
              type="text"
              className="w-full h-10 px-3 border rounded-lg"
              placeholder={formData.idType === 'id_card' ? '请输入18位身份证号' : '请输入护照号码'}
              value={formData.idNumber}
              onChange={(e) => setFormData({ ...formData, idNumber: e.target.value })}
            />
          </div>
          <div className="border-2 border-dashed border-gray-200 rounded-lg p-6 text-center">
            <FileText className="h-10 w-10 text-gray-400 mx-auto mb-2" />
            <p className="text-sm text-gray-500">上传证件照片（正反面）</p>
            <p className="text-xs text-gray-400 mt-1">支持 JPG、PNG，最大 10MB</p>
            <Button variant="outline" size="sm" className="mt-3"
              onClick={() => setFormData({ ...formData, idVerified: true })}>
              点击上传
            </Button>
          </div>
        </div>
      )}

      {subStep === 1 && (
        <div className="space-y-4">
          <div className="bg-blue-50 rounded-lg p-4 text-center">
            <Camera className="h-12 w-12 text-blue-500 mx-auto mb-2" />
            <p className="font-medium text-blue-900">人脸识别验证</p>
            <p className="text-sm text-blue-700 mt-1">请保持光线充足，正对摄像头</p>
          </div>
          <div className="border-2 border-dashed border-blue-200 rounded-lg p-8 text-center bg-blue-50/50">
            <Camera className="h-16 w-16 text-blue-400 mx-auto mb-3" />
            <p className="text-sm text-blue-700">点击按钮启动摄像头</p>
            <Button className="mt-3" onClick={() => setFormData({ ...formData, faceVerified: true })}>
              启动摄像头
            </Button>
          </div>
        </div>
      )}

      {subStep === 2 && (
        <div className="space-y-4">
          <div className="bg-green-50 rounded-lg p-4 text-center">
            <Home className="h-10 w-10 text-green-500 mx-auto mb-2" />
            <p className="font-medium text-green-900">地址证明</p>
            <p className="text-sm text-green-700 mt-1">上传近3个月内的地址证明文件</p>
          </div>
          <div className="border-2 border-dashed border-green-200 rounded-lg p-6 text-center bg-green-50/50">
            <FileText className="h-10 w-10 text-green-400 mx-auto mb-2" />
            <p className="text-sm text-green-700">银行账单、水电费账单、租赁合同等</p>
            <Button className="mt-3" onClick={() => setFormData({ ...formData, addressVerified: true })}>
              点击上传
            </Button>
          </div>
        </div>
      )}

      <Button 
        onClick={handleNext} 
        disabled={loading}
        className="w-full"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : subStep === 2 ? '完成基础认证' : '下一步'}
      </Button>
    </div>
  );
}

// Accredited - 基础KYC（复用Retail但流程不同）
function BasicKYCFormAccredited({ formData, setFormData, onComplete }: KycStepFormProps) {
  return <BasicKYCFormRetail formData={formData} setFormData={setFormData} onComplete={onComplete} />;
}

// Accredited - 财务资质认证
function FinancialKYCForm({ formData, setFormData, onComplete }: KycStepFormProps) {
  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-lg font-bold text-gray-900">财务资质认证</h2>
        <p className="text-sm text-gray-500">请提供任一材料证明财务资质</p>
      </div>

      <div className="bg-amber-50 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Trophy className="h-5 w-5 text-amber-600 flex-shrink-0" />
          <div>
            <p className="font-medium text-amber-900">合格投资者标准</p>
            <p className="text-sm text-amber-700 mt-1">年收入≥20万美元 或 净资产≥100万美元</p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="border-2 border-dashed border-amber-200 rounded-lg p-6 text-center bg-amber-50/50">
          <Wallet className="h-10 w-10 text-amber-400 mx-auto mb-2" />
          <p className="font-medium text-amber-700">资产证明</p>
          <p className="text-sm text-amber-600 mt-1">银行资产证明、投资账户余额</p>
          <Button variant="outline" className="mt-3"
            onClick={() => setFormData({ ...formData, assetProof: true })}>
            {formData.assetProof ? '已上传 ✓' : '点击上传'}
          </Button>
        </div>

        <div className="border-2 border-dashed border-amber-200 rounded-lg p-6 text-center bg-amber-50/50">
          <TrendingUp className="h-10 w-10 text-amber-400 mx-auto mb-2" />
          <p className="font-medium text-amber-700">收入证明</p>
          <p className="text-sm text-amber-600 mt-1">工资单、税单、会计师证明</p>
          <Button variant="outline" className="mt-3"
            onClick={() => setFormData({ ...formData, incomeProof: true })}>
            {formData.incomeProof ? '已上传 ✓' : '点击上传'}
          </Button>
        </div>
      </div>

      <Button 
        onClick={onComplete} 
        disabled={false}
        className="w-full"
      >
        提交财务认证
      </Button>
    </div>
  );
}

// Institutional - 企业信息认证（KYB）
function CompanyKYBForm({ formData, setFormData, onComplete }: KycStepFormProps) {
  const JURISDICTION_OPTIONS = [
    { value: '香港特别行政区', label: '香港特别行政区' },
    { value: '新加坡 (Singapore)', label: '新加坡 (Singapore)' },
    { value: '美国 (United States)', label: '美国 (United States)' },
    { value: '开曼群岛 (Cayman Islands)', label: '开曼群岛 (Cayman Islands)' },
    { value: '英属维尔京群岛 (BVI)', label: '英属维尔京群岛 (BVI)' },
    { value: '百慕大 (Bermuda)', label: '百慕大 (Bermuda)' },
    { value: '卢森堡 (Luxembourg)', label: '卢森堡 (Luxembourg)' },
    { value: '爱尔兰 (Ireland)', label: '爱尔兰 (Ireland)' },
    { value: '日本 (Japan)', label: '日本 (Japan)' },
    { value: '韩国 (South Korea)', label: '韩国 (South Korea)' },
    { value: '澳大利亚 (Australia)', label: '澳大利亚 (Australia)' },
    { value: '英国 (United Kingdom)', label: '英国 (United Kingdom)' },
    { value: '德国 (Germany)', label: '德国 (Germany)' },
    { value: '法国 (France)', label: '法国 (France)' },
    { value: '瑞士 (Switzerland)', label: '瑞士 (Switzerland)' },
    { value: '中国内地', label: '中国内地' },
    { value: '其他', label: '其他' },
  ];

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-lg font-bold text-gray-900">企业信息认证（KYB）</h2>
        <p className="text-sm text-gray-500">请上传公司注册相关文件并填写企业信息</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="border-2 border-dashed border-blue-200 rounded-lg p-4 text-center bg-blue-50/50">
          <FileText className="h-8 w-8 text-blue-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-blue-700">公司注册证书</p>
          <Button variant="outline" size="sm" className="mt-2"
            onClick={() => setFormData({ ...formData, companyCert: true })}>
            {formData.companyCert ? '已上传 ✓' : '上传'}
          </Button>
        </div>

        <div className="border-2 border-dashed border-blue-200 rounded-lg p-4 text-center bg-blue-50/50">
          <FileText className="h-8 w-8 text-blue-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-blue-700">公司章程</p>
          <Button variant="outline" size="sm" className="mt-2"
            onClick={() => setFormData({ ...formData, companyDoc: true })}>
            {formData.companyDoc ? '已上传 ✓' : '上传'}
          </Button>
        </div>

        <div className="border-2 border-dashed border-blue-200 rounded-lg p-4 text-center bg-blue-50/50">
          <Home className="h-8 w-8 text-blue-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-blue-700">公司地址证明</p>
          <Button variant="outline" size="sm" className="mt-2"
            onClick={() => setFormData({ ...formData, companyAddressProof: true })}>
            {formData.companyAddressProof ? '已上传 ✓' : '上传'}
          </Button>
        </div>

        <div className="border-2 border-dashed border-blue-200 rounded-lg p-4 text-center bg-blue-50/50">
          <Users className="h-8 w-8 text-blue-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-blue-700">持股结构图</p>
          <p className="text-xs text-blue-500 mt-1">标注≥25%股东</p>
          <Button variant="outline" size="sm" className="mt-2"
            onClick={() => setFormData({ ...formData, shareholdingChart: true })}>
            {formData.shareholdingChart ? '已上传 ✓' : '上传'}
          </Button>
        </div>
      </div>

      <div className="border-t border-gray-200 pt-6">
        <h3 className="text-sm font-medium text-gray-700 mb-4">企业基本信息</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-xs text-gray-500">公司名称 <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={formData.companyName}
              onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
              placeholder="请输入公司名称"
              className="w-full h-12 px-3 rounded-lg border border-gray-200 bg-white text-sm"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-gray-500">注册编号 <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={formData.companyRegistrationNumber}
              onChange={(e) => setFormData({ ...formData, companyRegistrationNumber: e.target.value })}
              placeholder="请输入注册编号"
              className="w-full h-12 px-3 rounded-lg border border-gray-200 bg-white text-sm"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-gray-500">企业属地 <span className="text-red-500">*</span></label>
            <Select
              value={formData.companyJurisdiction}
              onValueChange={(value) => setFormData({ ...formData, companyJurisdiction: value })}
            >
              <SelectTrigger className="h-12 bg-white">
                <SelectValue placeholder="请选择企业属地（国家/地区）" />
              </SelectTrigger>
              <SelectContent>
                {JURISDICTION_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <label className="text-xs text-gray-500">注册日期 <span className="text-red-500">*</span></label>
            <input
              type="date"
              value={formData.companyRegistrationDate}
              onChange={(e) => setFormData({ ...formData, companyRegistrationDate: e.target.value })}
              className="w-full h-12 px-3 rounded-lg border border-gray-200 bg-white text-sm"
            />
          </div>
          <div className="space-y-2 col-span-2">
            <label className="text-xs text-gray-500">注册地址 <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={formData.companyAddress}
              onChange={(e) => setFormData({ ...formData, companyAddress: e.target.value })}
              placeholder="请输入注册地址"
              className="w-full h-12 px-3 rounded-lg border border-gray-200 bg-white text-sm"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-gray-500">公司官网</label>
            <input
              type="url"
              value={formData.companyWebsite}
              onChange={(e) => setFormData({ ...formData, companyWebsite: e.target.value })}
              placeholder="https://"
              className="w-full h-12 px-3 rounded-lg border border-gray-200 bg-white text-sm"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-gray-500">联系人姓名 <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={formData.contactName}
              onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
              placeholder="请输入联系人姓名"
              className="w-full h-12 px-3 rounded-lg border border-gray-200 bg-white text-sm"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-gray-500">联系人电话 <span className="text-red-500">*</span></label>
            <input
              type="tel"
              value={formData.contactPhone}
              onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
              placeholder="请输入联系人电话"
              className="w-full h-12 px-3 rounded-lg border border-gray-200 bg-white text-sm"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-gray-500">联系邮箱 <span className="text-red-500">*</span></label>
            <input
              type="email"
              value={formData.contactEmail}
              onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
              placeholder="请输入联系邮箱"
              className="w-full h-12 px-3 rounded-lg border border-gray-200 bg-white text-sm"
            />
          </div>
        </div>
      </div>

      <Button
        onClick={onComplete}
        disabled={!formData.companyName || !formData.companyRegistrationNumber || !formData.companyJurisdiction || !formData.companyRegistrationDate || !formData.companyAddress || !formData.contactName || !formData.contactPhone || !formData.contactEmail}
        className="w-full"
      >
        提交企业信息
      </Button>
    </div>
  );
}

function InstitutionalAssetVerificationForm({ formData, setFormData, onComplete }: KycStepFormProps) {
  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-lg font-bold text-gray-900">机构资产验证</h2>
        <p className="text-sm text-gray-500">请提交机构资产规模或管理资产证明</p>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-700">
        <p className="font-medium mb-1">机构合格投资者标准</p>
        <ul className="list-disc ml-4 space-y-1 text-xs">
          <li>机构管理资产不低于 500 万美元</li>
          <li>提供审计财务报表或基金规模证明</li>
          <li>提供投资授权书或董事会决议</li>
        </ul>
      </div>

      <div className="grid gap-4">
        <div className="border-2 border-dashed border-blue-200 rounded-lg p-6 text-center bg-blue-50/50">
          <FileText className="h-10 w-10 text-blue-400 mx-auto mb-2" />
          <p className="font-medium text-blue-700">审计财务报表 / 资产规模证明</p>
          <Button variant="outline" className="mt-3" onClick={() => setFormData({ ...formData, assetProof: true })}>
            {formData.assetProof ? '已上传' : '点击上传'}
          </Button>
        </div>
        <div className="border-2 border-dashed border-blue-200 rounded-lg p-6 text-center bg-blue-50/50">
          <Shield className="h-10 w-10 text-blue-400 mx-auto mb-2" />
          <p className="font-medium text-blue-700">投资授权文件</p>
          <Button variant="outline" className="mt-3" onClick={() => setFormData({ ...formData, incomeProof: true })}>
            {formData.incomeProof ? '已上传' : '点击上传'}
          </Button>
        </div>
      </div>

      <Button onClick={onComplete} className="w-full">
        提交资产验证
      </Button>
    </div>
  );
}

// Institutional - 董事认证
function DirectorKYCForm({ formData, setFormData, onComplete }: KycStepFormProps) {
  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-lg font-bold text-gray-900">董事身份认证</h2>
        <p className="text-sm text-gray-500">对公司董事进行KYC验证</p>
      </div>

      <div className="bg-purple-50 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Shield className="h-5 w-5 text-purple-600 flex-shrink-0" />
          <div>
            <p className="font-medium text-purple-900">KYC要求</p>
            <p className="text-sm text-purple-700 mt-1">公司董事需完成身份验证，包括证件上传和人脸识别</p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="border-2 border-dashed border-purple-200 rounded-lg p-6 text-center bg-purple-50/50">
          <FileText className="h-10 w-10 text-purple-400 mx-auto mb-2" />
          <p className="font-medium text-purple-700">董事证件</p>
          <p className="text-sm text-purple-600 mt-1">上传护照或身份证正反面</p>
          <Button variant="outline" className="mt-3"
            onClick={() => setFormData({ ...formData, directorIdDoc: true })}>
            {formData.directorIdDoc ? '已上传 ✓' : '点击上传'}
          </Button>
        </div>

        <div className="border-2 border-dashed border-purple-200 rounded-lg p-6 text-center bg-purple-50/50">
          <Camera className="h-10 w-10 text-purple-400 mx-auto mb-2" />
          <p className="font-medium text-purple-700">人脸验证</p>
          <p className="text-sm text-purple-600 mt-1">请保持光线充足，正对摄像头</p>
          <Button variant="outline" className="mt-3"
            onClick={() => setFormData({ ...formData, directorFace: true })}>
            {formData.directorFace ? '已验证 ✓' : '启动摄像头'}
          </Button>
        </div>
      </div>

      <Button 
        onClick={onComplete} 
        disabled={false}
        className="w-full"
      >
        提交董事认证
      </Button>
    </div>
  );
}

// Institutional - UBO认证
function UBOKYCForm({ formData, setFormData, onComplete }: KycStepFormProps) {
  const [uboCount, setUboCount] = useState(1);

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-lg font-bold text-gray-900">UBO实控人认证</h2>
        <p className="text-sm text-gray-500">对持股≥25%的实控人进行KYC验证</p>
      </div>

      <div className="bg-amber-50 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Info className="h-5 w-5 text-amber-600 flex-shrink-0" />
          <div>
            <p className="font-medium text-amber-900">UBO说明</p>
            <p className="text-sm text-amber-700 mt-1">
              UBO（最终实控人）指直接或间接持股≥25%的自然人。所有UBO都需要完成身份验证。
            </p>
          </div>
        </div>
      </div>

      {/* UBO 1 */}
      <div className="border border-gray-200 rounded-lg p-4 space-y-3">
        <p className="font-medium text-gray-900">实控人 1</p>
        <div className="grid grid-cols-2 gap-3">
          <div className="border-2 border-dashed rounded-lg p-3 text-center">
            <FileText className="h-6 w-6 text-gray-400 mx-auto mb-1" />
            <p className="text-xs text-gray-600">身份证件</p>
            <Button size="sm" variant="outline" className="mt-1"
              onClick={() => setFormData({ ...formData, ubo1Id: true })}>
              {formData.ubo1Id ? '✓' : '上传'}
            </Button>
          </div>
          <div className="border-2 border-dashed rounded-lg p-3 text-center">
            <Camera className="h-6 w-6 text-gray-400 mx-auto mb-1" />
            <p className="text-xs text-gray-600">人脸验证</p>
            <Button size="sm" variant="outline" className="mt-1"
              onClick={() => setFormData({ ...formData, ubo1Face: true })}>
              {formData.ubo1Face ? '✓' : '验证'}
            </Button>
          </div>
        </div>
      </div>

      {/* UBO 2 */}
      {uboCount >= 2 && (
        <div className="border border-gray-200 rounded-lg p-4 space-y-3">
          <p className="font-medium text-gray-900">实控人 2</p>
          <div className="grid grid-cols-2 gap-3">
            <div className="border-2 border-dashed rounded-lg p-3 text-center">
              <FileText className="h-6 w-6 text-gray-400 mx-auto mb-1" />
              <p className="text-xs text-gray-600">身份证件</p>
              <Button size="sm" variant="outline" className="mt-1"
                onClick={() => setFormData({ ...formData, ubo2Id: true })}>
                {formData.ubo2Id ? '✓' : '上传'}
              </Button>
            </div>
            <div className="border-2 border-dashed rounded-lg p-3 text-center">
              <Camera className="h-6 w-6 text-gray-400 mx-auto mb-1" />
              <p className="text-xs text-gray-600">人脸验证</p>
              <Button size="sm" variant="outline" className="mt-1"
                onClick={() => setFormData({ ...formData, ubo2Face: true })}>
                {formData.ubo2Face ? '✓' : '验证'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {uboCount === 1 && (
        <Button variant="outline" className="w-full" onClick={() => setUboCount(2)}>
          + 添加另一位实控人
        </Button>
      )}

      <Button 
        onClick={onComplete} 
        disabled={false}
        className="w-full"
      >
        提交UBO认证
      </Button>
    </div>
  );
}

// 风险评估表单（所有类型）
function RiskAssessmentForm({ formData, setFormData, onComplete, loading }: KycStepFormProps) {
  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-lg font-bold text-gray-900">投资适当性评估</h2>
        <p className="text-sm text-gray-500">请根据您的实际情况选择</p>
      </div>

      {/* 投资经验 */}
      <div className="space-y-2">
        <label className="text-sm font-medium">您的投资经验？</label>
        <div className="grid grid-cols-5 gap-2">
          {['无经验', '1-3年', '3-5年', '5-10年', '10年+'].map((option, index) => (
            <button
              key={option}
              onClick={() => setFormData({ ...formData, investmentExperience: String(index) })}
              className={cn(
                "p-2 rounded-lg border text-xs text-center transition-all",
                formData.investmentExperience === String(index)
                  ? "border-teal-500 bg-teal-50 text-teal-700"
                  : "border-gray-200 hover:border-gray-300"
              )}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {/* 风险承受能力 */}
      <div className="space-y-2">
        <label className="text-sm font-medium">您的风险承受能力？</label>
        <div className="space-y-2">
          {[
            { value: 'conservative', label: '保守型', desc: '追求本金安全' },
            { value: 'balanced', label: '平衡型', desc: '收益与风险平衡' },
            { value: 'aggressive', label: '进取型', desc: '追求高收益' },
          ].map((option) => (
            <button
              key={option.value}
              onClick={() => setFormData({ ...formData, riskTolerance: option.value })}
              className={cn(
                "w-full p-3 rounded-lg border text-left transition-all",
                formData.riskTolerance === option.value
                  ? "border-teal-500 bg-teal-50"
                  : "border-gray-200 hover:border-gray-300"
              )}
            >
              <div className="flex justify-between items-center">
                <span className="font-medium">{option.label}</span>
                {formData.riskTolerance === option.value && <CheckCircle2 className="h-4 w-4 text-teal-600" />}
              </div>
              <p className="text-xs text-gray-500">{option.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* 投资目标 */}
      <div className="space-y-2">
        <label className="text-sm font-medium">您的投资目标？</label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { value: 'preservation', label: '资产保值' },
            { value: 'income', label: '稳定收益' },
            { value: 'growth', label: '资本增值' },
          ].map((option) => (
            <button
              key={option.value}
              onClick={() => setFormData({ ...formData, investmentGoal: option.value })}
              className={cn(
                "p-3 rounded-lg border text-center transition-all",
                formData.investmentGoal === option.value
                  ? "border-teal-500 bg-teal-50 text-teal-700"
                  : "border-gray-200 hover:border-gray-300"
              )}
            >
              <span className="text-sm font-medium">{option.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 风险提示 */}
      <div className="bg-amber-50 rounded-lg p-4">
        <div className="flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <p className="text-xs text-amber-800">
            投资有风险，入市需谨慎。过往业绩不代表未来表现。
          </p>
        </div>
      </div>

      <Button 
        onClick={onComplete} 
        disabled={loading}
        className="w-full"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : '完成风险测评'}
      </Button>
    </div>
  );
}

function RWAAssessmentForm({ onComplete }: { onComplete: () => void }) {
  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-lg font-bold text-gray-900">RWA 专业知识测评</h2>
        <p className="text-sm text-gray-500">确认您理解 RWA 代币化投资的特殊风险</p>
      </div>

      <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 text-sm text-purple-700">
        <p className="font-medium mb-1">RWA 投资风险包括但不限于</p>
        <ul className="list-disc ml-4 space-y-1 text-xs">
          <li>底层资产流动性风险</li>
          <li>智能合约与链上结算风险</li>
          <li>预言机净值偏差风险</li>
          <li>监管政策变化风险</li>
        </ul>
      </div>

      {[
        { q: 'RWA 代币化是什么？', opts: ['将真实世界资产映射为链上权益凭证', '一种挖矿方式', '只用于 NFT 交易'] },
        { q: 'RWA 产品净值通常由什么决定？', opts: ['底层资产估值和收益分配', '矿工算力', '社交媒体热度'] },
        { q: '发行方违约时投资者可能面临什么？', opts: ['部分或全部投资损失', '固定收益不受影响', '自动获得平台兜底'] },
      ].map((item, qi) => (
        <div key={item.q} className="space-y-2">
          <label className="text-sm font-medium">{qi + 1}. {item.q}</label>
          <div className="space-y-2">
            {item.opts.map((opt, oi) => (
              <label key={opt} className="flex items-center gap-2 rounded-lg border p-3 text-sm hover:bg-gray-50">
                <input type="radio" name={`rwa_${qi}`} defaultChecked={oi === 0} />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>
      ))}

      <Button onClick={onComplete} className="w-full">
        完成 RWA 测评
      </Button>
    </div>
  );
}

function DisclaimerForm({ onComplete, loading, investorType }: { onComplete: () => void; loading?: boolean; investorType: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isSigning, setIsSigning] = useState(false);
  const [hasSignature, setHasSignature] = useState(false);
  const signatureSubject = investorType === 'institutional' ? '机构授权签署人' : '投资者本人';

  const getSignaturePoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  };

  const startSignature = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const point = getSignaturePoint(event);
    if (!canvas || !point) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    const context = canvas.getContext('2d');
    if (!context) return;

    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineWidth = 3;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = '#111827';
    setIsSigning(true);
  };

  const drawSignature = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isSigning) return;
    const canvas = canvasRef.current;
    const point = getSignaturePoint(event);
    if (!canvas || !point) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    context.lineTo(point.x, point.y);
    context.stroke();
    setHasSignature(true);
  };

  const endSignature = (event: React.PointerEvent<HTMLCanvasElement>) => {
    setIsSigning(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h2 className="text-lg font-bold text-gray-900">免责条款确认</h2>
        <p className="text-sm text-gray-500">请阅读并确认 RWA 投资风险声明</p>
      </div>

      <div className="max-h-56 overflow-y-auto rounded-lg border bg-gray-50 p-4 text-sm text-gray-600 space-y-3">
        <p className="font-medium text-gray-900">RWA 代币化投资风险确认书</p>
        <p>本人/本机构确认已充分知悉 RWA 产品涉及区块链技术与传统金融资产的结合，存在技术风险、金融风险和监管风险。</p>
        <p>本人/本机构理解底层资产可能存在估值波动、流动性不足、发行方违约、托管方履约失败等风险，投资本金可能发生部分或全部损失。</p>
        <p>本人/本机构确认本次认证申请资料真实、完整，并同意平台根据隐私政策处理相关身份、资产与合规审查信息。</p>
      </div>

      <div className="space-y-3">
        <label className="flex items-start gap-3 rounded-lg border p-3 text-sm hover:bg-gray-50">
          <input type="checkbox" className="mt-1" defaultChecked />
          <span>{investorType === 'institutional' ? '本机构' : '本人'}已阅读并理解 RWA 代币化投资风险。</span>
        </label>
        <label className="flex items-start gap-3 rounded-lg border p-3 text-sm hover:bg-gray-50">
          <input type="checkbox" className="mt-1" defaultChecked />
          <span>{investorType === 'institutional' ? '本机构' : '本人'}同意提交材料进入平台审核流程。</span>
        </label>
      </div>

      <div className="rounded-lg border bg-white p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="font-medium text-gray-900">手写签名</p>
            <p className="text-xs text-gray-500">请由{signatureSubject}在下方签署确认</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={clearSignature} disabled={!hasSignature || loading}>
            清除
          </Button>
        </div>

        <div className="relative overflow-hidden rounded-lg border border-dashed border-gray-300 bg-slate-50">
          <canvas
            ref={canvasRef}
            width={900}
            height={220}
            className="h-36 w-full touch-none cursor-crosshair"
            onPointerDown={startSignature}
            onPointerMove={drawSignature}
            onPointerUp={endSignature}
            onPointerCancel={endSignature}
            aria-label="手写签名栏"
          />
          {!hasSignature && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-gray-400">
              在此处手写签名
            </div>
          )}
          <div className="pointer-events-none absolute bottom-5 left-6 right-6 border-b border-gray-300" />
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
          <span>签署主体：{signatureSubject}</span>
          <span>{hasSignature ? '已完成签名' : '待签名'}</span>
        </div>
      </div>

      <Button onClick={onComplete} disabled={loading || !hasSignature} className="w-full">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : '确认签署并提交审核'}
      </Button>
    </div>
  );
}

export default function KYCPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    }>
      <KYCContent />
    </Suspense>
  );
}
