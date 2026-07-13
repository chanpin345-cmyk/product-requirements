'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Wallet,
  FileText,
  RotateCcw,
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
  Layers,
  CircleDollarSign,
  Clock,
  ShoppingBag,
  BarChart3,
  PieChart,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  CheckCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useInvestorData } from '@/contexts/investor-data-context';
import { useAuth } from '@/contexts/auth-context';
import { formatCurrency } from '@/lib/mock-data';
import { RoleTaskCenter } from '@/components/common/role-task-center';
import { DocumentCenterPanel } from '@/components/common/document-center-panel';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';
import { buildInvestorKycHref } from '@/lib/investor-certification-flow';

function getInvestorReviewState(user: ReturnType<typeof useAuth>['user']) {
  if (!user || user.role !== 'investor') return null;
  if (user.kycStatus === 'rejected') {
    return {
      tone: 'red',
      title: '合格投资者认证已驳回',
      statusLabel: '已驳回',
      description: '管理后台已退回您的升级认证申请。当前个人持仓、认购、赎回和分红数据保持为空，补正通过后才会开放交易能力。',
      reason: user.kycRejectionReason || '资产认证不通过：资产证明文件不完整或账户归属无法确认，请更新银行资产或投资账户证明后重新提交。',
      actionLabel: `更新${user.kycRejectedStep || '资产认证'}材料`,
      actionHref: buildInvestorKycHref({ target: 'accredited', status: 'rejected', step: 'asset', redirect: '/investor' }),
    };
  }
  if (user.kycStatus === 'accredited_pending' || user.kycStatus === 'kyb_pending' || user.kycStatus === 'basic_pending') {
    return {
      tone: 'amber',
      title: '认证审核中',
      statusLabel: '待后台审核',
      description: '您的认证资料已提交管理后台审核。审核完成前，个人持仓、认购、赎回和分红数据保持为空。',
      reason: null,
      actionLabel: '查看认证状态',
      actionHref: '/investor/settings?tab=certification',
    };
  }
  if (user.kycStatus === 'none') {
    return {
      tone: 'blue',
      title: '尚未完成合格投资者认证',
      statusLabel: '未认证',
      description: '新注册账户默认暂无个人资产数据。您可以浏览产品，发起认购前需要升级为合格个人或机构投资者。',
      reason: null,
      actionLabel: '去升级认证',
      actionHref: '/auth/investor/upgrade?redirect=%2Finvestor',
    };
  }
  return null;
}

function hasActiveQualifiedCertification(user: ReturnType<typeof useAuth>['user']) {
  if (!user || user.role !== 'investor') return false;
  return user.kycStatus === 'accredited_verified' || user.kycStatus === 'kyb_verified';
}

export default function InvestorHomePage() {
  const {
    positions,
    subscriptions,
    redemptions,
    dividendBatches,
    totalAssets,
    totalInvested,
    totalReturns,
    returnRate,
    refresh,
  } = useInvestorData();
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  if (!mounted) return null;

  const pendingSubscriptions = subscriptions.filter(s => ['pending_payment', 'pending_confirmation'].includes(s.status));
  const pendingRedemptions = redemptions.filter(r => ['submitted', 'reviewing', 'approved'].includes(r.status));
  const pendingDividends = dividendBatches.filter(d => d.status === 'ready');
  const investorReviewState = getInvestorReviewState(user);

  const recentTransactions = [
    ...subscriptions.slice(0, 3).map(s => ({
      id: s.id,
      type: 'subscribe' as const,
      assetName: s.assetName,
      amount: s.amount,
      date: s.createdAt,
      status: s.status,
    })),
    ...redemptions.slice(0, 3).map(r => ({
      id: r.id,
      type: 'redeem' as const,
      assetName: r.assetName,
      amount: r.grossAmount,
      date: r.createdAt,
      status: r.status,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5);

  const getStatusBadge = (status: string) => {
    const config: Record<string, { label: string; className: string }> = {
      completed: { label: '已完成', className: 'bg-emerald-100 text-emerald-700' },
      pending_payment: { label: '待支付', className: 'bg-amber-100 text-amber-700' },
      pending_confirmation: { label: '待确认', className: 'bg-blue-100 text-blue-700' },
      token_minted: { label: '已铸造', className: 'bg-violet-100 text-violet-700' },
      submitted: { label: '已提交', className: 'bg-blue-100 text-blue-700' },
      reviewing: { label: '审核中', className: 'bg-amber-100 text-amber-700' },
      approved: { label: '已批准', className: 'bg-emerald-100 text-emerald-700' },
    };
    const c = config[status] || { label: status, className: 'bg-gray-100 text-gray-700' };
    return <Badge className={c.className}>{c.label}</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">我的仪表盘</h1>
            <PhaseGoalBadge>一期</PhaseGoalBadge>
          </div>
          <p className="text-gray-500 mt-1">资产概览与投资数据</p>
        </div>
        <Button variant="outline" size="sm" onClick={refresh} className="gap-2">
          <RefreshCw className="h-4 w-4" />
          刷新数据
        </Button>
      </div>

      {investorReviewState && (
        <div className={
          investorReviewState.tone === 'red'
            ? 'rounded-xl border border-red-200 bg-red-50 p-4'
            : investorReviewState.tone === 'amber'
              ? 'rounded-xl border border-amber-200 bg-amber-50 p-4'
              : 'rounded-xl border border-blue-200 bg-blue-50 p-4'
        }>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex gap-3">
              <div className={
                investorReviewState.tone === 'red'
                  ? 'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-100'
                  : investorReviewState.tone === 'amber'
                    ? 'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-100'
                    : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100'
              }>
                {investorReviewState.tone === 'red' ? (
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                ) : investorReviewState.tone === 'amber' ? (
                  <Clock className="h-5 w-5 text-amber-600" />
                ) : (
                  <ShieldAlert className="h-5 w-5 text-blue-600" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className={
                    investorReviewState.tone === 'red'
                      ? 'font-semibold text-red-900'
                      : investorReviewState.tone === 'amber'
                        ? 'font-semibold text-amber-900'
                        : 'font-semibold text-blue-900'
                  }>{investorReviewState.title}</h3>
                  <Badge className={
                    investorReviewState.tone === 'red'
                      ? 'bg-white text-red-700'
                      : investorReviewState.tone === 'amber'
                        ? 'bg-white text-amber-700'
                        : 'bg-white text-blue-700'
                  }>{investorReviewState.statusLabel}</Badge>
                </div>
                <p className={
                  investorReviewState.tone === 'red'
                    ? 'mt-1 text-sm text-red-700'
                    : investorReviewState.tone === 'amber'
                      ? 'mt-1 text-sm text-amber-700'
                      : 'mt-1 text-sm text-blue-700'
                }>{investorReviewState.description}</p>
                {investorReviewState.reason && (
                  <p className="mt-3 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700">
                    <span className="font-semibold">驳回原因：</span>{investorReviewState.reason}
                  </p>
                )}
              </div>
            </div>
            <Button asChild size="sm" className={
              investorReviewState.tone === 'red'
                ? 'bg-red-600 text-white hover:bg-red-700'
                : investorReviewState.tone === 'amber'
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
            }>
              <Link href={investorReviewState.actionHref}>{investorReviewState.actionLabel}</Link>
            </Button>
          </div>
        </div>
      )}

      {/* Certification Expiry Alert */}
      {(() => {
        if (investorReviewState) return null;

        if (!hasActiveQualifiedCertification(user)) return null;

        const isVerifiedAccredited = user?.kycStatus === 'accredited_verified';
        const isVerifiedInstitutional = user?.kycStatus === 'kyb_verified';

        const now = new Date();
        const kycExpiry = isVerifiedAccredited ? new Date(user?.kycExpiresAt || '2025-08-15') : null;
        const kybExpiry = isVerifiedInstitutional ? new Date(user?.kybExpiresAt || '2025-06-01') : null;
        const riskExpiry = new Date(user?.riskAssessmentExpiresAt || '2025-07-01');
        const expiredItems: { label: string; expiry: Date; href: string }[] = [];
        const expiringItems: { label: string; expiry: Date; daysLeft: number; href: string }[] = [];

        if (kycExpiry && kycExpiry < now) {
          expiredItems.push({ label: 'KYC 认证', expiry: kycExpiry, href: buildInvestorKycHref({ target: 'accredited', status: 'expired', step: 'kyc', redirect: '/investor' }) });
        } else if (kycExpiry && (kycExpiry.getTime() - now.getTime()) < 30 * 24 * 60 * 60 * 1000) {
          expiringItems.push({ label: 'KYC 认证', expiry: kycExpiry, daysLeft: Math.ceil((kycExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)), href: buildInvestorKycHref({ target: 'accredited', status: 'expired', step: 'kyc', redirect: '/investor' }) });
        }

        if (kybExpiry && kybExpiry < now) {
          expiredItems.push({ label: 'KYB 企业认证', expiry: kybExpiry, href: buildInvestorKycHref({ target: 'institutional', status: 'expired', step: 'kyb', redirect: '/investor' }) });
        } else if (kybExpiry && (kybExpiry.getTime() - now.getTime()) < 30 * 24 * 60 * 60 * 1000) {
          expiringItems.push({ label: 'KYB 企业认证', expiry: kybExpiry, daysLeft: Math.ceil((kybExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)), href: buildInvestorKycHref({ target: 'institutional', status: 'expired', step: 'kyb', redirect: '/investor' }) });
        }

        if (riskExpiry < now) {
          expiredItems.push({ label: '风险测评', expiry: riskExpiry, href: '/auth/investor/risk-assessment' });
        } else if ((riskExpiry.getTime() - now.getTime()) < 30 * 24 * 60 * 60 * 1000) {
          expiringItems.push({ label: '风险测评', expiry: riskExpiry, daysLeft: Math.ceil((riskExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)), href: '/auth/investor/risk-assessment' });
        }

        if (expiredItems.length > 0) {
          return (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center shrink-0">
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-red-800 text-sm">认证已过期</h3>
                  <p className="text-red-700 text-sm mt-1">
                    您的 {expiredItems.map(i => i.label).join('、')} 已过期，过期期间将无法进行认购、赎回等交易操作。
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {expiredItems.map((item) => (
                      <Link key={item.label} href={item.href}>
                        <Button size="sm" className="bg-red-600 hover:bg-red-700 h-8 text-xs">
                          <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
                          更新{item.label}
                        </Button>
                      </Link>
                    ))}
                    <Link href="/investor/settings">
                      <Button size="sm" variant="outline" className="border-red-200 text-red-700 hover:bg-red-50 h-8 text-xs">
                        查看全部认证
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        if (expiringItems.length > 0) {
          return (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
                  <Clock className="h-5 w-5 text-amber-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-amber-800 text-sm">认证即将过期</h3>
                  <p className="text-amber-700 text-sm mt-1">
                    {expiringItems.map(i => `${i.label}（剩余 ${i.daysLeft} 天）`).join('，')}，请提前安排更新以免影响投资操作。
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {expiringItems.map((item) => (
                      <Link key={item.label} href={item.href}>
                        <Button size="sm" variant="outline" className="border-amber-300 text-amber-700 hover:bg-amber-50 h-8 text-xs">
                          <ShieldAlert className="h-3.5 w-3.5 mr-1.5" />
                          更新{item.label}
                        </Button>
                      </Link>
                    ))}
                    <Link href="/investor/settings">
                      <Button size="sm" variant="outline" className="border-amber-200 text-amber-700 hover:bg-amber-50 h-8 text-xs">
                        查看全部认证
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        return null;
      })()}

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-gray-500">总资产</span>
              <div className="h-8 w-8 bg-blue-100 rounded-lg flex items-center justify-center">
                <PieChart className="h-4 w-4 text-blue-600" />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalAssets)}</p>
            <p className="text-xs text-gray-500 mt-1">包含已实现收益</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-gray-500">累计投入</span>
              <div className="h-8 w-8 bg-violet-100 rounded-lg flex items-center justify-center">
                <BarChart3 className="h-4 w-4 text-violet-600" />
              </div>
            </div>
            <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalInvested)}</p>
            <p className="text-xs text-gray-500 mt-1">历史投入总额</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-gray-500">累计收益</span>
              <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${totalReturns >= 0 ? 'bg-emerald-100' : 'bg-red-100'}`}>
                {totalReturns >= 0 ? <TrendingUp className="h-4 w-4 text-emerald-600" /> : <ArrowDownRight className="h-4 w-4 text-red-600" />}
              </div>
            </div>
            <p className={`text-2xl font-bold ${totalReturns >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {totalReturns >= 0 ? '+' : ''}{formatCurrency(totalReturns)}
            </p>
            <p className="text-xs text-gray-500 mt-1">未实现 + 已实现</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-gray-500">收益率</span>
              <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${returnRate >= 0 ? 'bg-emerald-100' : 'bg-red-100'}`}>
                {returnRate >= 0 ? <ArrowUpRight className="h-4 w-4 text-emerald-600" /> : <ArrowDownRight className="h-4 w-4 text-red-600" />}
              </div>
            </div>
            <p className={`text-2xl font-bold ${returnRate >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {returnRate >= 0 ? '+' : ''}{returnRate.toFixed(2)}%
            </p>
            <p className="text-xs text-gray-500 mt-1">基于投入成本</p>
          </CardContent>
        </Card>
      </div>

      {/* Module Entry Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link href="/investor/portfolio" className="group">
          <Card className="border-0 shadow-sm hover:shadow-md transition-all cursor-pointer h-full">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="h-10 w-10 bg-blue-100 rounded-xl flex items-center justify-center group-hover:bg-blue-200 transition-colors">
                  <Layers className="h-5 w-5 text-blue-600" />
                </div>
                <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-blue-600 transition-colors" />
              </div>
              <h3 className="font-semibold text-gray-900">资产持仓</h3>
              <p className="text-2xl font-bold text-blue-600 mt-1">{positions.length}</p>
              <p className="text-xs text-gray-500 mt-1">持有产品数</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/investor/subscriptions" className="group">
          <Card className="border-0 shadow-sm hover:shadow-md transition-all cursor-pointer h-full">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="h-10 w-10 bg-emerald-100 rounded-xl flex items-center justify-center group-hover:bg-emerald-200 transition-colors">
                  <TrendingUp className="h-5 w-5 text-emerald-600" />
                </div>
                <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-emerald-600 transition-colors" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-gray-900">认购记录</h3>
                <PhaseGoalBadge>一期</PhaseGoalBadge>
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <p className="text-2xl font-bold text-emerald-600">{subscriptions.length}</p>
                {pendingSubscriptions.length > 0 && (
                  <Badge className="bg-amber-100 text-amber-700 text-xs">{pendingSubscriptions.length} 处理中</Badge>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-1">历史认购</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/investor/redemptions" className="group">
          <Card className="border-0 shadow-sm hover:shadow-md transition-all cursor-pointer h-full">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="h-10 w-10 bg-orange-100 rounded-xl flex items-center justify-center group-hover:bg-orange-200 transition-colors">
                  <RotateCcw className="h-5 w-5 text-orange-600" />
                </div>
                <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-orange-600 transition-colors" />
              </div>
              <h3 className="font-semibold text-gray-900">赎回记录</h3>
              <div className="flex items-baseline gap-2 mt-1">
                <p className="text-2xl font-bold text-orange-600">{redemptions.length}</p>
                {pendingRedemptions.length > 0 && (
                  <Badge className="bg-amber-100 text-amber-700 text-xs">{pendingRedemptions.length} 处理中</Badge>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-1">历史赎回</p>
            </CardContent>
          </Card>
        </Link>
        <Link href="/investor/dividends" className="group">
          <Card className="border-0 shadow-sm hover:shadow-md transition-all cursor-pointer h-full">
            <CardContent className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="h-10 w-10 bg-violet-100 rounded-xl flex items-center justify-center group-hover:bg-violet-200 transition-colors">
                  <CircleDollarSign className="h-5 w-5 text-violet-600" />
                </div>
                <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-violet-600 transition-colors" />
              </div>
              <h3 className="font-semibold text-gray-900">收益分红</h3>
              <div className="flex items-baseline gap-2 mt-1">
                <p className="text-2xl font-bold text-violet-600">{dividendBatches.length}</p>
                {pendingDividends.length > 0 && (
                  <Badge className="bg-emerald-100 text-emerald-700 text-xs">{pendingDividends.length} 待领取</Badge>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-1">分红批次</p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Recent Transactions + Position Overview + Todo Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Transactions */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base font-semibold">最近交易</CardTitle>
                <PhaseGoalBadge>一期</PhaseGoalBadge>
              </div>
              <Link href="/investor/subscriptions" className="text-sm text-blue-600 hover:underline">查看全部</Link>
            </div>
          </CardHeader>
          <CardContent>
            {recentTransactions.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <FileText className="h-8 w-8 mx-auto mb-2" />
                <p className="text-sm">暂无交易记录</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentTransactions.map(tx => (
                  <div key={tx.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                    <div className="flex items-center gap-3">
                      <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${tx.type === 'subscribe' ? 'bg-emerald-100' : 'bg-orange-100'}`}>
                        {tx.type === 'subscribe' ? <TrendingUp className="h-4 w-4 text-emerald-600" /> : <RotateCcw className="h-4 w-4 text-orange-600" />}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{tx.assetName}</p>
                        <p className="text-xs text-gray-500">{tx.type === 'subscribe' ? '认购' : '赎回'} · {new Date(tx.date).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-semibold ${tx.type === 'subscribe' ? 'text-emerald-600' : 'text-orange-600'}`}>
                        {tx.type === 'subscribe' ? '-' : '+'}{formatCurrency(tx.amount)}
                      </p>
                      {getStatusBadge(tx.status)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Position Overview */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold">持仓概览</CardTitle>
              <Link href="/investor/portfolio" className="text-sm text-blue-600 hover:underline">查看详情</Link>
            </div>
          </CardHeader>
          <CardContent>
            {positions.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <Layers className="h-8 w-8 mx-auto mb-2" />
                <p className="text-sm">暂无持仓</p>
                <Link href="/investor/assets">
                  <Button variant="outline" size="sm" className="mt-3">浏览产品</Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {positions.slice(0, 5).map(pos => (
                  <Link key={pos.id} href={`/investor/holdings/${pos.id}`} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0 hover:bg-gray-50 -mx-2 px-2 rounded transition-colors">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{pos.assetName}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="secondary" className="text-xs">{pos.assetCode}</Badge>
                        <span className="text-xs text-gray-500">{pos.chains.length} 条链</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-gray-900">{formatCurrency(pos.currentValue)}</p>
                      <p className={`text-xs ${pos.unrealizedPnL >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {pos.unrealizedPnL >= 0 ? '+' : ''}{pos.unrealizedPnLPercent.toFixed(2)}%
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Todo Reminders */}
        <Card className="border-0 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base font-semibold">待办提醒</CardTitle>
                {pendingSubscriptions.length > 0 || pendingRedemptions.length > 0 || pendingDividends.length > 0 ? (
                  <Badge className="bg-red-100 text-red-700">
                    {pendingSubscriptions.length + pendingRedemptions.length + pendingDividends.length}
                  </Badge>
                ) : null}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {pendingSubscriptions.length === 0 && pendingRedemptions.length === 0 && pendingDividends.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <CheckCircle className="h-8 w-8 mx-auto mb-2 text-emerald-500" />
                <p className="text-sm">暂无待办事项</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingDividends.map(div => (
                  <Link key={div.id} href="/investor/dividends" className="flex items-center gap-3 p-3 rounded-lg bg-violet-50 hover:bg-violet-100 transition-colors">
                    <div className="h-8 w-8 rounded-lg bg-violet-100 flex items-center justify-center shrink-0">
                      <CircleDollarSign className="h-4 w-4 text-violet-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{div.assetName || div.assetCode}</p>
                      <p className="text-xs text-gray-500">待领取分红 · {formatCurrency(div.totalAmount)}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-violet-500 shrink-0" />
                  </Link>
                ))}
                {pendingSubscriptions.map(sub => (
                  <Link key={sub.id} href={`/investor/subscriptions/${sub.id}`} className="flex items-center gap-3 p-3 rounded-lg bg-amber-50 hover:bg-amber-100 transition-colors">
                    <div className="h-8 w-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
                      <Clock className="h-4 w-4 text-amber-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{sub.assetName}</p>
                      <p className="text-xs text-gray-500">{sub.status === 'pending_payment' ? '待支付' : '待确认'} · {formatCurrency(sub.amount)}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-amber-500 shrink-0" />
                  </Link>
                ))}
                {pendingRedemptions.map(red => (
                  <Link key={red.id} href={`/investor/redemptions/${red.id}`} className="flex items-center gap-3 p-3 rounded-lg bg-orange-50 hover:bg-orange-100 transition-colors">
                    <div className="h-8 w-8 rounded-lg bg-orange-100 flex items-center justify-center shrink-0">
                      <RotateCcw className="h-4 w-4 text-orange-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{red.assetName}</p>
                      <p className="text-xs text-gray-500">{red.status === 'submitted' ? '已提交' : red.status === 'reviewing' ? '审核中' : '已批准'} · {formatCurrency(red.grossAmount)}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-orange-500 shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-6">
          <RoleTaskCenter role="investor" titleBadge={<PhaseGoalBadge>一期</PhaseGoalBadge>} />

          {/* Quick Actions */}
          <Card className="border-0 shadow-sm">
            <CardContent className="p-5">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-gray-900">快捷操作</h3>
                <PhaseGoalBadge>一期</PhaseGoalBadge>
              </div>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-2">
                <Link href="/investor/assets" className="min-w-0">
                  <Button variant="outline" className="h-auto w-full justify-start gap-2 py-3">
                    <ShoppingBag className="h-4 w-4 shrink-0" />
                    <span className="truncate">浏览产品</span>
                  </Button>
                </Link>
                <Link href="/investor/settings" className="min-w-0">
                  <Button variant="outline" className="h-auto w-full justify-start gap-2 py-3">
                    <Wallet className="h-4 w-4 shrink-0" />
                    <span className="truncate">管理钱包</span>
                  </Button>
                </Link>
                <Link href="/investor/dividends" className="min-w-0">
                  <Button variant="outline" className="h-auto w-full justify-start gap-2 py-3">
                    <CircleDollarSign className="h-4 w-4 shrink-0" />
                    <span className="truncate">领取分红</span>
                  </Button>
                </Link>
                <Link href="/investor/subscriptions" className="min-w-0">
                  <Button variant="outline" className="h-auto w-full justify-start gap-2 py-3">
                    <FileText className="h-4 w-4 shrink-0" />
                    <span className="truncate">交易记录</span>
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>

        <DocumentCenterPanel
          limit={3}
          viewerRole="investor"
          titleBadge={<PhaseGoalBadge>一期</PhaseGoalBadge>}
          className="xl:max-h-[640px] xl:overflow-hidden"
          contentClassName="xl:max-h-[520px] xl:overflow-y-auto xl:pr-3"
        />
      </div>
    </div>
  );
}
