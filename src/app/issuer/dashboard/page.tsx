'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Users,
  DollarSign,
  BarChart3,
  TrendingUp,
  Clock,
  Plus,
  Building2,
  Shield,
  Scale,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RoleTaskCenter } from '@/components/common/role-task-center';
import { DocumentCenterPanel } from '@/components/common/document-center-panel';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';
import { getReviewFeedbacksForAudience } from '@/lib/review-feedback';
import { getStoredIssuerTaskAssignments } from '@/lib/intermediary-task-assignments';
import { useAuth, type IssuerUser } from '@/contexts/auth-context';
import { PendingActivationEmptyState } from '@/components/common/pending-activation-empty-state';

interface Asset {
  id: string;
  name: string;
  code: string;
  type: string;
  totalShares: number;
  nav: number;
  marketCap: number;
  investorCount: number;
  status: string;
  createdAt: string;
}

function LoadingSpinner() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center">
      <div className="text-center">
        <div className="h-12 w-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-gray-500">加载中...</p>
      </div>
    </div>
  );
}

function IssuerDashboardContent() {
  const { user } = useAuth();
  const issuerUser = user?.role === 'issuer' ? (user as IssuerUser) : null;
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [issuerPendingCount, setIssuerPendingCount] = useState(0);

  useEffect(() => {
    setMounted(true);
    const loadData = async () => {
      await new Promise(resolve => setTimeout(resolve, 500));
      setAssets([
        {
          id: '1',
          name: 'Global USD Money Market Fund',
          code: 'MMF-Global-USD',
          type: 'Money Market Fund',
          totalShares: 15234789.23,
          nav: 1.0234,
          marketCap: 15593000,
          investorCount: 1523,
          status: 'active',
          createdAt: '2026-01-15',
        },
        {
          id: '2',
          name: 'High Yield Bond Fund',
          code: 'FB-HY-Bond-USD',
          type: 'Fixed Income Fund',
          totalShares: 8765432.10,
          nav: 1.5678,
          marketCap: 13742000,
          investorCount: 892,
          status: 'active',
          createdAt: '2026-02-01',
        },
        {
          id: '3',
          name: 'Digital Gold Reserve Fund',
          code: 'DGRF',
          type: 'Alternative Asset',
          totalShares: 5000000,
          nav: 1.0056,
          marketCap: 5028000,
          investorCount: 156,
          status: 'active',
          createdAt: '2026-03-01',
        },
        {
          id: '4',
          name: 'APAC Tech Growth ETF',
          code: 'APAC-TECH',
          type: 'Equity ETF',
          totalShares: 3200000,
          nav: 1.89,
          marketCap: 6048000,
          investorCount: 345,
          status: 'review',
          createdAt: '2026-04-10',
        },
        {
          id: '5',
          name: 'Green Energy Infrastructure Fund',
          code: 'GEIF',
          type: 'Infrastructure Fund',
          totalShares: 2000000,
          nav: 100.05,
          marketCap: 200100000,
          investorCount: 78,
          status: 'draft',
          createdAt: '2026-04-20',
        },
      ]);
      const issuerFeedbacks = getReviewFeedbacksForAudience('issuer').length;
      const intermediaryPending = getStoredIssuerTaskAssignments().filter((assignment) => assignment.status !== 'completed').length;
      setIssuerPendingCount(issuerFeedbacks + intermediaryPending);
      setLoading(false);
    };
    loadData();
  }, []);

  // Show loading during SSR or while data is loading
  if (!mounted || loading) {
    return <LoadingSpinner />;
  }

  if (issuerUser && issuerUser.approvalStatus !== 'kyb_approved') {
    const isRejected = issuerUser.approvalStatus === 'kyb_rejected';
    return (
      <PendingActivationEmptyState
        title="发行方仪表盘"
        description="待生效或被驳回账号默认不展示业务数据。请先完成企业材料提交并进入审核中状态。"
        statusLabel={isRejected ? '已驳回' : issuerUser.approvalStatus === 'kyb_pending_review' ? '审核中' : '待生效'}
        actionHref="/auth/issuer/onboarding?redirect=%2Fissuer%2Fdashboard"
        actionLabel={isRejected ? '按原因重新提交材料' : '去补齐企业材料'}
        rejectionReason={isRejected ? issuerUser.rejectionReason || '企业认证材料未通过，请补充公司授权书、被授权人身份证或企业证照后重新提交。' : undefined}
        steps={[
          '登录后先补齐企业证照、公司授权书、被授权人身份证正反面照。',
          '材料提交后状态为审核中，审核将在 3 个工作日内完成。',
          '审核通过后，这里会展示你的资产、协作任务与发行进度。',
        ]}
      />
    );
  }

  const totalAUM = assets.reduce((sum, a) => sum + a.marketCap, 0);
  const totalInvestors = assets.reduce((sum, a) => sum + a.investorCount, 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">发行方仪表盘</h1>
            <PhaseGoalBadge>一期</PhaseGoalBadge>
          </div>
          <p className="text-gray-500 mt-1">管理您的 RWA 资产和投资者关系</p>
        </div>
        <Link href="/issuer/assets/new">
          <Button className="gap-2 bg-gradient-to-r from-indigo-600 to-purple-600">
            <Plus className="h-4 w-4" />
            发行新产品
          </Button>
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <CardDescription>总资产管理规模</CardDescription>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                <DollarSign className="h-5 w-5 text-indigo-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">${(totalAUM / 1000000).toFixed(2)}M</p>
                <div className="flex items-center gap-1 text-green-600 text-sm">
                  <TrendingUp className="h-3 w-3" />
                  +2.34%
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <CardDescription>总投资者数</CardDescription>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                <Users className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{totalInvestors.toLocaleString()}</p>
                <div className="flex items-center gap-1 text-green-600 text-sm">
                  <TrendingUp className="h-3 w-3" />
                  +127 本月
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <CardDescription>活跃资产</CardDescription>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-amber-100 rounded-lg flex items-center justify-center">
                <BarChart3 className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{assets.filter(a => a.status === 'active').length}</p>
                <p className="text-sm text-gray-500">共 {assets.length} 个资产</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <CardDescription>待处理事项</CardDescription>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-rose-100 rounded-lg flex items-center justify-center">
                <Clock className="h-5 w-5 text-rose-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{issuerPendingCount}</p>
                <p className="text-sm text-gray-500">待审核</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <RoleTaskCenter role="issuer" titleBadge={<PhaseGoalBadge>一期</PhaseGoalBadge>} />
        <DocumentCenterPanel limit={3} viewerRole="issuer" titleBadge={<PhaseGoalBadge>一期</PhaseGoalBadge>} />
      </div>

      {/* Quick Actions */}
        <Card className="border-0 shadow-lg">
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base">快捷操作</CardTitle>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            <Link href="/issuer/assets/new" className="block">
              <div className="flex items-center justify-between p-3 rounded-lg border hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                    <Plus className="h-4 w-4 text-indigo-600" />
                  </div>
                  <span className="font-medium">发行新产品</span>
                </div>
                <ArrowRight className="h-4 w-4 text-gray-400" />
              </div>
            </Link>
            <Link href="/issuer/reports" className="block">
              <div className="flex items-center justify-between p-3 rounded-lg border hover:bg-gray-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 bg-amber-100 rounded-lg flex items-center justify-center">
                    <BarChart3 className="h-4 w-4 text-amber-600" />
                  </div>
                  <span className="font-medium">数据报表</span>
                </div>
                <ArrowRight className="h-4 w-4 text-gray-400" />
              </div>
            </Link>
          </CardContent>
        </Card>

      {/* Assets List */}
      <Card className="border-0 shadow-lg">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>我的资产</CardTitle>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <Link href="/issuer/assets">
              <Button variant="ghost" size="sm" className="gap-1">
                查看全部 <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {assets.map((asset) => (
              <Link key={asset.id} href={`/issuer/assets/${asset.id}`}>
                <div className="flex items-center justify-between p-4 rounded-lg border hover:bg-gray-50 transition-colors cursor-pointer">
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center text-white font-bold text-sm">
                      {asset.code.substring(0, 3)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{asset.code}</p>
                        <Badge variant={asset.status === 'active' ? 'default' : 'secondary'} className={asset.status === 'active' ? 'bg-green-100 text-green-700' : ''}>
                          {asset.status === 'active' ? '活跃' : '待审核'}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-500">{asset.name}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">${asset.marketCap.toLocaleString()}</p>
                    <p className="text-sm text-gray-500">{asset.investorCount} 投资者</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function IssuerDashboardPage() {
  // Always show content - no redirect needed for demo
  return <IssuerDashboardContent />;
}
