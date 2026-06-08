'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { 
  Users, 
  Building2, 
  FileCheck, 
  TrendingUp,
  Clock,
  CheckCircle,
  ArrowRight
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getAllIssuers, getPendingIssuers } from '@/contexts/auth-context';
import type { IssuerUser } from '@/contexts/auth-context';
import { RoleTaskCenter } from '@/components/common/role-task-center';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';
import { ADMIN_ASSET_OVERVIEW } from '@/lib/admin-asset-overview';

interface StatCardProps {
  title: string;
  value: string | number;
  description: string;
  icon: React.ReactNode;
  color: string;
  href?: string;
}

function StatCard({ title, value, description, icon, color, href }: StatCardProps) {
  const content = (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium text-gray-500">{title}</p>
            <p className="text-3xl font-bold">{value}</p>
            <p className="text-xs text-gray-400">{description}</p>
          </div>
          <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${color}`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
  
  if (href) {
    return (
      <Link href={href}>
        {content}
      </Link>
    );
  }
  return content;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalIssuers: 0,
    pendingIssuers: 0,
    totalProducts: 0,
    pendingProducts: 0,
  });
  const [recentIssuers, setRecentIssuers] = useState<IssuerUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      const allIssuers = await getAllIssuers();
      const pendingIssuers = await getPendingIssuers();
      const totalProducts = ADMIN_ASSET_OVERVIEW.length;
      const pendingProducts = ADMIN_ASSET_OVERVIEW.filter((asset) => asset.status === 'pending_launch' || asset.status === 'suspended').length;
      
      setStats({
        totalIssuers: allIssuers.length,
        pendingIssuers: pendingIssuers.length,
        totalProducts,
        pendingProducts,
      });
      
      // Get 5 most recent issuers
      const recent = allIssuers
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 5);
      setRecentIssuers(recent);
      
      setLoading(false);
    };
    
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="h-8 w-8 border-4 border-purple-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">管理总览</h1>
            <PhaseGoalBadge>一期</PhaseGoalBadge>
          </div>
          <p className="text-gray-500">查看平台全局状态、待办分布与关键运营入口</p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="发行方总数"
          value={stats.totalIssuers}
          description="已注册的发行方"
          icon={<Building2 className="h-6 w-6 text-indigo-600" />}
          color="bg-indigo-100"
          href="/admin/issuers"
        />
        <StatCard
          title="待审核发行方"
          value={stats.pendingIssuers}
          description="发行方准入待审核"
          icon={<Clock className="h-6 w-6 text-amber-600" />}
          color="bg-amber-100"
          href="/admin/issuers?status=pending"
        />
        <StatCard
          title="资产产品总数"
          value={stats.totalProducts}
          description="已建主记录"
          icon={<FileCheck className="h-6 w-6 text-green-600" />}
          color="bg-green-100"
          href="/admin/assets?tab=registry"
        />
        <StatCard
          title="待审核资产"
          value={stats.pendingProducts}
          description="首发上架待审核"
          icon={<TrendingUp className="h-6 w-6 text-purple-600" />}
          color="bg-purple-100"
          href="/admin/assets?tab=initial-review&status=pending_launch"
        />
      </div>

      {/* Quick Access Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link href="/admin/reviews">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-5">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-amber-100 flex items-center justify-center">
                  <Clock className="h-6 w-6 text-amber-600" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-gray-900">审核工作台</p>
                    <PhaseGoalBadge>一期</PhaseGoalBadge>
                  </div>
                  <p className="text-sm text-gray-500">集中处理合格投资者、发行方准入和中介机构准入</p>
                </div>
                <ArrowRight className="h-5 w-5 text-gray-400 ml-auto" />
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/admin/assets?tab=initial-review">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-5">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-emerald-100 flex items-center justify-center">
                  <FileCheck className="h-6 w-6 text-emerald-600" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-gray-900">资产中心</p>
                    <PhaseGoalBadge>一期</PhaseGoalBadge>
                  </div>
                  <p className="text-sm text-gray-500">处理发行方产品首发审核、代币化衔接和资产台账</p>
                </div>
                <ArrowRight className="h-5 w-5 text-gray-400 ml-auto" />
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/admin/dashboard">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-5">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-blue-100 flex items-center justify-center">
                  <TrendingUp className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">数据分析台</p>
                  <p className="text-sm text-gray-500">查看 AUM、交易、链上分布与投资者结构趋势</p>
                </div>
                <ArrowRight className="h-5 w-5 text-gray-400 ml-auto" />
              </div>
            </CardContent>
          </Card>
        </Link>
        <Link href="/admin/audit-log">
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="p-5">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-green-100 flex items-center justify-center">
                  <FileCheck className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">操作日志</p>
                  <p className="text-sm text-gray-500">追踪审核、补件与状态变更留痕</p>
                </div>
                <ArrowRight className="h-5 w-5 text-gray-400 ml-auto" />
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      <RoleTaskCenter role="admin" title="当前最需要处理的待办" titleBadge={<PhaseGoalBadge>一期</PhaseGoalBadge>} />

      {/* Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Issuers */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>待审核发行方</CardTitle>
                <PhaseGoalBadge>一期</PhaseGoalBadge>
              </div>
              <CardDescription>需要审核发行方准入资料的主体</CardDescription>
            </div>
            <Link href="/admin/issuers?status=pending">
              <Button variant="outline" size="sm" className="gap-2">
                查看全部 <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {recentIssuers.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <CheckCircle className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                <p>暂无待审核发行方</p>
              </div>
            ) : (
              <div className="space-y-4">
                {recentIssuers.slice(0, 5).map((issuer) => (
                  <div key={issuer.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-indigo-100 rounded-full flex items-center justify-center">
                        <Building2 className="h-5 w-5 text-indigo-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{issuer.companyName}</p>
                        <p className="text-sm text-gray-500">{issuer.email}</p>
                      </div>
                    </div>
                    <Badge className={
                      issuer.approvalStatus === 'kyb_pending_review' ? 'bg-amber-100 text-amber-700' :
                      issuer.approvalStatus === 'kyb_approved' ? 'bg-green-100 text-green-700' :
                      issuer.approvalStatus === 'kyb_rejected' ? 'bg-red-100 text-red-700' :
                      'bg-gray-100 text-gray-700'
                    }>
                      {issuer.approvalStatus === 'kyb_pending_review' ? '待审核' :
                       issuer.approvalStatus === 'kyb_approved' ? '已通过' :
                       issuer.approvalStatus === 'kyb_rejected' ? '已拒绝' : '待提交'}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* System Info */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle>平台状态摘要</CardTitle>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <CardDescription>总览页只保留需要第一眼看到的运行与规模信息。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 bg-green-100 rounded-full flex items-center justify-center">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">系统状态</p>
                  <p className="text-sm text-gray-500">运行正常</p>
                </div>
              </div>
              <Badge className="bg-green-100 text-green-700">在线</Badge>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 bg-blue-100 rounded-full flex items-center justify-center">
                  <Users className="h-4 w-4 text-blue-600" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">投资者总数</p>
                  <p className="text-sm text-gray-500">平台注册用户</p>
                </div>
              </div>
              <p className="font-bold text-gray-900">0</p>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 bg-purple-100 rounded-full flex items-center justify-center">
                  <FileCheck className="h-4 w-4 text-purple-600" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">已上线资产</p>
                  <p className="text-sm text-gray-500">通过审核的资产产品</p>
                </div>
              </div>
              <p className="font-bold text-gray-900">0</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
