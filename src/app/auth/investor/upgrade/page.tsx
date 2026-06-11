'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Shield, Trophy, Building2, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth, INVESTOR_TYPE_CONFIG, InvestorType } from '@/contexts/auth-context';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { cn } from '@/lib/utils';

const upgradeOptions = [
  {
    type: 'retail' as InvestorType,
    label: '普通投资者',
    icon: Shield,
    color: 'gray',
    bg: 'bg-gray-100',
    text: 'text-gray-600',
    border: 'border-gray-200',
    description: '个人身份投资，完成基础KYC即可',
    features: [
      '基础身份认证',
      '浏览低门槛产品',
      '单笔最高 $10,000',
      '日累计最高 $50,000',
    ],
  },
  {
    type: 'accredited' as InvestorType,
    label: '合格投资者',
    icon: Trophy,
    color: 'amber',
    bg: 'bg-amber-100',
    text: 'text-amber-600',
    border: 'border-amber-200',
    description: '需通过财务资质认证，解锁更多高收益产品',
    features: [
      '财务资质认证',
      '访问中等门槛产品',
      '单笔最高 $100,000',
      '日累计最高 $500,000',
      '优先客服支持',
    ],
  },
  {
    type: 'institutional' as InvestorType,
    label: '机构投资者',
    icon: Building2,
    color: 'blue',
    bg: 'bg-blue-100',
    text: 'text-blue-600',
    border: 'border-blue-200',
    description: '以公司/基金身份投资，需完成KYB企业认证',
    features: [
      '企业KYB认证',
      '访问所有产品',
      '单笔最高 $10,000,000',
      '日累计最高 $50,000,000',
      '专属客户经理',
      '定制化投资方案',
    ],
  },
];

export default function UpgradePage() {
  const { user, updateUser } = useAuth();
  const { currentRole, investorType: demoInvestorType } = useDemoMode();
  const searchParams = useSearchParams();
  const [selectedType, setSelectedType] = useState<InvestorType>('accredited');
  const [loading, setLoading] = useState(false);
  const redirect = searchParams.get('redirect') || '/investor/assets';

  const currentInvestorType: InvestorType = currentRole?.startsWith('investor_')
    ? (demoInvestorType || 'retail')
    : user?.role === 'investor'
      ? user.investorType
      : 'retail';
  const currentTypeInfo = INVESTOR_TYPE_CONFIG[currentInvestorType];
  const targetOptions = upgradeOptions.filter(option => option.type === 'accredited' || option.type === 'institutional');
  const statusLabel = currentInvestorType === 'retail'
    ? '未认证'
    : currentInvestorType === 'accredited'
      ? '合格已认证'
      : '企业已认证';

  const handleUpgrade = async () => {
    if (currentInvestorType !== 'retail') return;
    
    setLoading(true);
    try {
      // 模拟API调用
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // 更新用户类型和KYC状态
      if (user?.role === 'investor') {
        updateUser({
          investorType: selectedType,
          kycStatus: selectedType === 'institutional' ? 'kyb_pending' : 'accredited_pending',
        });
      }
      
      // 跳转到KYC页面
      const redirectTarget = new URL(redirect, window.location.origin);
      if (redirectTarget.pathname.includes('/investor/subscribe/')) {
        redirectTarget.searchParams.set('demo', 'qualified');
      }
      window.location.href = `/auth/investor/kyc?target=${selectedType}&from=upgrade&redirect=${encodeURIComponent(redirectTarget.pathname + redirectTarget.search)}`;
    } finally {
      setLoading(false);
    }
  };

  const canUpgradeToAccredited = currentInvestorType === 'retail';

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/investor/assets">
                <ArrowLeft className="h-4 w-4 mr-2" />
                返回
              </Link>
            </Button>
            <div>
              <h1 className="text-xl font-bold text-gray-900">升级投资者类型</h1>
              <p className="text-sm text-gray-500">普通投资者选择升级目标后，完成认证、测评与免责确认</p>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {/* Current Status */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-8 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${currentTypeInfo.color === 'gray' ? 'bg-gray-200' : currentTypeInfo.color === 'amber' ? 'bg-amber-200' : 'bg-blue-200'}`}>
                <span className="text-lg">{currentTypeInfo.icon}</span>
              </div>
              <div>
                <p className="text-sm text-blue-600">当前身份</p>
                <p className="font-bold text-blue-900">{currentTypeInfo.label}</p>
              </div>
            </div>
            <Badge className={cn(
              currentInvestorType === 'retail' ? 'bg-gray-100 text-gray-700' :
              currentInvestorType === 'accredited' ? 'bg-amber-100 text-amber-700' :
              'bg-blue-100 text-blue-700'
            )}>
              {statusLabel}
            </Badge>
          </div>

          {/* Upgrade Options */}
          {canUpgradeToAccredited ? (
            <>
              <h2 className="text-lg font-semibold text-gray-900 mb-4">选择升级目标</h2>
              <div className="grid md:grid-cols-2 gap-4 mb-8">
                {targetOptions.map((option) => {
                  const Icon = option.icon;
                  const isSelected = selectedType === option.type;
                  return (
                    <Card
                      key={option.type}
                      className={cn(
                        'cursor-pointer transition-all hover:shadow-md',
                        isSelected ? `border-2 ${option.border} shadow-md` : 'border border-gray-200'
                      )}
                      onClick={() => setSelectedType(option.type)}
                    >
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={cn('h-12 w-12 rounded-xl flex items-center justify-center', option.bg)}>
                              <Icon className={cn('h-6 w-6', option.text)} />
                            </div>
                            <div>
                              <CardTitle className="text-lg">
                                {option.type === 'accredited' ? '合格个人投资者' : '合格机构投资者'}
                              </CardTitle>
                              <CardDescription>{option.description}</CardDescription>
                            </div>
                          </div>
                          {isSelected && <CheckCircle2 className={cn('h-6 w-6', option.text)} />}
                        </div>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-2">
                          {option.features.map((feature, i) => (
                            <li key={i} className="flex items-center gap-2 text-sm text-gray-600">
                              <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                              {feature}
                            </li>
                          ))}
                        </ul>
                        <div className={cn('mt-4 p-3 rounded-lg', option.type === 'accredited' ? 'bg-amber-50' : 'bg-blue-50')}>
                          <p className={cn('text-xs', option.type === 'accredited' ? 'text-amber-700' : 'text-blue-700')}>
                            {option.type === 'accredited'
                              ? '流程：KYC → 资产验证 → 风险测评 → RWA测评 → 免责条款'
                              : '流程：KYB → 资产验证 → 风险测评 → RWA测评 → 免责条款'}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              <Button
                onClick={handleUpgrade}
                disabled={loading}
                className="w-full h-12 bg-blue-600 hover:bg-blue-700"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    {selectedType === 'accredited' ? '升级为合格个人投资者' : '升级为合格机构投资者'}
                  </>
                )}
              </Button>
            </>
          ) : (
            <Card className="text-center py-12">
              <CardContent>
                <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-900 mb-2">当前身份无需升级</h2>
                <p className="text-gray-500 mb-6">
                  {currentInvestorType === 'accredited'
                    ? '您当前已是合格投资者，可返回产品页发起认购。'
                    : '您当前为机构投资者，请走机构 KYB 流程管理企业认证。'}
                </p>
                <Button asChild className="bg-blue-600 hover:bg-blue-700">
                  <Link href={redirect}>继续当前流程</Link>
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Info */}
          <div className="mt-8 text-center text-sm text-gray-500">
            <p>认证过程通常需要 1-3 个工作日</p>
            <p className="mt-1">如有疑问，请联系客服 support@starrysea.com</p>
          </div>
        </div>
      </div>
    </div>
  );
}
