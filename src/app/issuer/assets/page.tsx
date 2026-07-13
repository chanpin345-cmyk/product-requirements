'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  MoreHorizontal,
  ExternalLink,
  RefreshCw,
  Edit,
  History,
  AlertCircle,
  FileCheck2,
  ClipboardCheck,
  Scale,
  CheckCircle2,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useI18n } from '@/i18n';
import { getStoredProducts, saveStoredProducts, type Product } from '@/lib/product-utils';
import {
  getReviewFeedbacksForAudience,
  markReviewFeedbackResubmitted,
  type ReviewFeedback,
} from '@/lib/review-feedback';
import { cn } from '@/lib/utils';
import { SHARED_RWA_ASSETS } from '@/lib/rwa-demo-shared';
import { getStoredIssuerTaskAssignments } from '@/lib/intermediary-task-assignments';
import { buildRwaAssetView } from '@/lib/rwa-asset-view';
import { getRwaWorkflowState } from '@/lib/rwa-workflow-state';
import { DataPagination } from '@/components/common/data-pagination';
import { useAuth, type IssuerUser } from '@/contexts/auth-context';
import { PendingActivationEmptyState } from '@/components/common/pending-activation-empty-state';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';

interface Asset {
  id: string;
  name: string;
  code: string;
  type: string;
  status: 'active' | 'pending_launch' | 'suspended' | 'closed' | 'draft' | 'pending_review' | 'approved' | 'rejected';
  auditStatus?: string;
  totalShares: number;
  nav: number;
  marketCap: number;
  investorCount: number;
  chainId: string;
  createdAt: string;
  pendingTaskCount?: number;
}

function formatIssuerAssetType(type: string) {
  return {
    money_market_fund: '货币市场基金',
    fixed_income_fund: '固定收益/债券基金',
    equity_fund: '股票基金及ETF',
    equity_token: '公司股权',
    finance_lease: '融资租赁资产',
    private_equity: '其他非标准化资产',
    private_credit: '私募信贷',
    real_estate_fund: '不动产基金',
    private_company_equity: '非上市公司股权',
    private_fund_equity: '私募基金股权',
  }[type] || type;
}

export default function IssuerAssetsPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const issuerUser = user?.role === 'issuer' ? (user as IssuerUser) : null;
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [reviewFeedbacks, setReviewFeedbacks] = useState<ReviewFeedback[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const filteredAssets = assets.filter(asset => {
    const matchesSearch = asset.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          asset.code.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || asset.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);

  const paginatedAssets = useMemo(
    () => filteredAssets.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filteredAssets, currentPage],
  );

  const statusConfig: Record<string, { label: string; color: string }> = {
    active: { label: '交易中', color: 'bg-green-100 text-green-700' },
    pending_launch: { label: '待上线', color: 'bg-yellow-100 text-yellow-700' },
    suspended: { label: '已暂停', color: 'bg-red-100 text-red-700' },
    closed: { label: '已结束', color: 'bg-gray-100 text-gray-700' },
    draft: { label: '草稿', color: 'bg-gray-100 text-gray-700' },
    pending_review: { label: '审核中', color: 'bg-blue-100 text-blue-700' },
    approved: { label: '已通过', color: 'bg-green-100 text-green-700' },
    rejected: { label: '已驳回', color: 'bg-red-100 text-red-700' },
  };

  const auditStatusConfig: Record<string, { label: string; color: string }> = {
    draft: { label: '草稿', color: 'bg-gray-100 text-gray-700' },
    pending_platform_review: { label: '待持牌券商复核', color: 'bg-blue-100 text-blue-700' },
    platform_approved: { label: '待持牌券商复核', color: 'bg-cyan-100 text-cyan-700' },
    platform_rejected: { label: '发行方退回补正', color: 'bg-orange-100 text-orange-700' },
    pending_sfc_review: { label: '持牌券商复核中', color: 'bg-indigo-100 text-indigo-700' },
    sfc_approved: { label: '待管理后台首发审核', color: 'bg-green-100 text-green-700' },
    sfc_rejected: { label: '持牌券商退回补正', color: 'bg-red-100 text-red-700' },
    approved: { label: '首发审核通过', color: 'bg-green-100 text-green-700' },
    rejected: { label: '已拒绝', color: 'bg-red-100 text-red-700' },
    revision: { label: '待修改', color: 'bg-amber-100 text-amber-700' },
    minting: { label: 'RWA代币化中', color: 'bg-purple-100 text-purple-700' },
    trading: { label: '已上线投资者门户', color: 'bg-green-100 text-green-700' },
  };

  useEffect(() => {
    setMounted(true);
    const loadAssets = async () => {
      await new Promise(resolve => setTimeout(resolve, 500));
      const sharedAssets = SHARED_RWA_ASSETS.map((asset) => ({
          id: asset.id,
          name: asset.name,
          code: asset.code,
          type: asset.type,
          status: asset.issuerStatus,
          auditStatus: asset.auditStatus,
          totalShares: asset.totalShares,
          nav: asset.nav,
          marketCap: asset.marketCap,
          investorCount: asset.investorCount,
          chainId: asset.chainId,
          createdAt: asset.createdAt,
        }));
      const sharedIds = new Set(sharedAssets.map((asset) => asset.id));
      const dynamicAssets = getStoredProducts()
        .filter((product) => !sharedIds.has(product.id))
        .map((product) => {
          const assetView = buildRwaAssetView(product);
          return {
            id: product.id,
            name: product.name,
            code: product.code,
            type: formatIssuerAssetType(product.type),
            status: assetView.issuerStatus,
            auditStatus: assetView.auditStatus,
            totalShares: assetView.totalShares,
            nav: assetView.nav,
            marketCap: assetView.marketCap,
            investorCount: assetView.investorCount,
            chainId: assetView.chainId,
            createdAt: assetView.createdAt,
          pendingTaskCount: getStoredIssuerTaskAssignments().filter((assignment) => assignment.assetId === product.id && assignment.status !== 'completed').length,
          };
        });
      setAssets([...dynamicAssets, ...sharedAssets]);
      setReviewFeedbacks(getReviewFeedbacksForAudience('issuer'));
      setLoading(false);
    };
    loadAssets();
  }, []);

  const handleResubmitFeedback = (feedback: ReviewFeedback) => {
    markReviewFeedbackResubmitted(feedback.id);
    const products = getStoredProducts();
    const nextProducts: Product[] = products.map(product => product.code === feedback.assetCode
      ? { ...product, status: 'pending_review', updatedAt: new Date().toISOString() }
      : product);
    saveStoredProducts(nextProducts);
    setReviewFeedbacks(getReviewFeedbacksForAudience('issuer'));
    setAssets(prev => prev.map(asset => asset.code === feedback.assetCode
      ? { ...asset, status: 'pending_review', auditStatus: 'pending_platform_review' }
      : asset));
  };

  // Show loading during SSR or while data is loading
  if (!mounted || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center">
        <div className="text-center">
          <div className="h-12 w-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-500">加载中...</p>
        </div>
      </div>
    );
  }

  if (issuerUser && issuerUser.approvalStatus !== 'kyb_approved') {
    return (
      <PendingActivationEmptyState
        title="资产管理"
        description="待生效发行方账号暂不展示资产列表。审核通过后，你在平台内创建和参与的 RWA 资产会展示在这里。"
        statusLabel={issuerUser.approvalStatus === 'kyb_pending_review' ? '审核中' : '待生效'}
        actionHref="/auth/issuer/onboarding?redirect=%2Fissuer%2Fassets"
        steps={[
          '先补齐企业材料并提交审核。',
          '审核通过后开始创建首个 RWA 资产发行申请。',
          '提交后可在此查看各资产状态、详情与后续流程。',
        ]}
      />
    );
  }

  const hasRejectedMaterial = reviewFeedbacks.length > 0;
  const workflowStates = assets.map((asset) => ({
    asset,
    workflow: getRwaWorkflowState(asset.id),
  }));
  const assetsWaitingIssuerSubmission = workflowStates.filter(({ workflow }) =>
    workflow.collaborationStatus === 'materials_in_progress' || workflow.collaborationStatus === 'broker_review_pending',
  ).length;
  const assetsWaitingBrokerReview = workflowStates.filter(({ workflow }) =>
    workflow.issuerSubmissionStage === 'submitted_to_broker',
  ).length;
  const assetsWaitingAdminReview = workflowStates.filter(({ workflow }) =>
    workflow.issuerSubmissionStage === 'submitted_to_admin' ||
    (workflow.adminInitialReviewStatus === 'approved' && workflow.tokenizationStatus === 'pending_tokenization'),
  ).length;
  const assetsInTokenizationOrListing = workflowStates.filter(({ workflow }) =>
    workflow.tokenizationStatus === 'tokenizing' ||
    workflow.investorListingStatus === 'ready_to_apply' ||
    workflow.investorListingStatus === 'pending_admin_review' ||
    workflow.investorListingStatus === 'approved',
  ).length;
  const hasPendingReview =
    assetsWaitingIssuerSubmission > 0 ||
    assetsWaitingBrokerReview > 0 ||
    assetsWaitingAdminReview > 0;
  const hasApprovedAsset = workflowStates.some(({ workflow }) => workflow.investorListingStatus === 'approved');
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t.issuer.assetManagement}</h1>
          <p className="text-gray-500 mt-1">{t.issuer.manageDescription || 'Monitor and manage your issued RWA assets'}</p>
        </div>
        <Link href="/issuer/assets/new">
          <Button className="gap-2 bg-gradient-to-r from-indigo-600 to-purple-600">
            <Plus className="h-4 w-4" />
            {t.issuer.launchNewAsset}
          </Button>
        </Link>
      </div>

      {reviewFeedbacks.length > 0 && (
        <Card className="border-red-200 bg-red-50/70">
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-red-600" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-red-900">待补正的资产发行资料</p>
                    <PhaseGoalBadge>一期</PhaseGoalBadge>
                  </div>
                  <p className="text-xs text-red-700">管理后台驳回后会同步到这里，发行方可修改资料并重新提交审核。</p>
                </div>
              </div>
              <Badge className="bg-red-100 text-red-700">{reviewFeedbacks.length} 项待处理</Badge>
            </div>
            <div className="space-y-2">
              {reviewFeedbacks.map(feedback => (
                <div key={feedback.id} className="flex flex-col gap-3 rounded-lg border border-red-100 bg-white p-3 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{feedback.assetCode} · {feedback.assetName}</p>
                    <p className="mt-1 text-xs text-red-700"><span className="font-semibold">驳回原因：</span>{feedback.reason}</p>
                  </div>
                  <Button size="sm" className="gap-1" onClick={() => handleResubmitFeedback(feedback)}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    重新提交审核
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card className="border-0 shadow-lg">
          <CardContent className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-gray-500">待中介协作 / 待补正</p>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <p className="mt-2 text-2xl font-bold text-amber-600">{assets.filter((asset) => asset.pendingTaskCount || asset.auditStatus === 'revision').length}</p>
            <p className="mt-1 text-xs text-gray-500">发行方需继续跟进各参与方交付与内部复核</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-lg">
          <CardContent className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-gray-500">待持牌券商复核</p>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <p className="mt-2 text-2xl font-bold text-cyan-600">{assetsWaitingBrokerReview}</p>
            <p className="mt-1 text-xs text-gray-500">发行方已完成内部复核，等待持牌券商处理</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-lg">
          <CardContent className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-gray-500">待管理后台首发审核</p>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <p className="mt-2 text-2xl font-bold text-violet-600">{assetsWaitingAdminReview}</p>
            <p className="mt-1 text-xs text-gray-500">含待后台首发审核与待券商发起代币化两类项目</p>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-lg">
          <CardContent className="p-5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-gray-500">代币化 / 上线阶段</p>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <p className="mt-2 text-2xl font-bold text-emerald-600">{assetsInTokenizationOrListing}</p>
            <p className="mt-1 text-xs text-gray-500">已进入 RWA代币化、待上线或已上线投资者门户</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="border-0 shadow-lg">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder={t.issuer.searchPlaceholder || 'Search assets by name or code...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant={statusFilter === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter('all')}
              >
                {t.common.all}
              </Button>
              <Button
                variant={statusFilter === 'active' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter('active')}
              >
                {t.admin.active}
              </Button>
              <Button
                variant={statusFilter === 'pending_launch' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter('pending_launch')}
              >
                {t.admin.pendingApproval}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Assets Table */}
      <Card className="border-0 shadow-lg">
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <span>{t.issuer.myAssets} ({filteredAssets.length})</span>
            <PhaseGoalBadge>一期</PhaseGoalBadge>
          </CardTitle>
          <CardDescription>{t.issuer.totalAUM || 'Total AUM'}: ${assets.reduce((sum, a) => sum + a.marketCap, 0).toLocaleString()}</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.issuer.assetManagement}</TableHead>
                <TableHead>{t.common.type}</TableHead>
                <TableHead>{t.common.status}</TableHead>
                <TableHead className="text-right">{t.landing.totalAUM || 'AUM'}</TableHead>
                <TableHead className="text-right">{t.investor.nav || 'NAV'}</TableHead>
                <TableHead className="text-right">{t.investor.investors}</TableHead>
                <TableHead>{t.investor.chain || 'Chain'}</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedAssets.map((asset) => {
                const status = statusConfig[asset.status];
                return (
                  <TableRow key={asset.id}>
                    <TableCell>
                      <Link href={`/issuer/assets/${asset.id}`}>
                        <div className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 -m-2 p-2 rounded">
                          <div className="h-10 w-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center text-white font-bold text-xs">
                            {asset.code.substring(0, 3)}
                          </div>
                          <div>
                            <p className="font-medium">{asset.code}</p>
                            <p className="text-xs text-gray-500">{asset.name}</p>
                            {typeof asset.pendingTaskCount === 'number' && asset.pendingTaskCount > 0 && (
                              <Badge className="mt-1 bg-amber-100 text-amber-700">待协作任务 {asset.pendingTaskCount}</Badge>
                            )}
                          </div>
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-gray-600">{asset.type}</span>
                    </TableCell>
                    <TableCell>
                      <Badge className={status.color}>{status.label}</Badge>
                      {asset.auditStatus && asset.auditStatus !== asset.status && (
                        <Badge className={cn("ml-1", auditStatusConfig[asset.auditStatus]?.color || 'bg-gray-100 text-gray-700')}>
                          {auditStatusConfig[asset.auditStatus]?.label || asset.auditStatus}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      ${asset.marketCap.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      ${asset.nav.toFixed(4)}
                    </TableCell>
                    <TableCell className="text-right">
                      {asset.investorCount.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {asset.chainId}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>
                            <Link href={`/issuer/assets/${asset.id}`} className="flex items-center gap-2 w-full">
                              <ExternalLink className="h-4 w-4" />
                              {t.common.viewDetails}
                            </Link>
                          </DropdownMenuItem>
                          {asset.auditStatus && (
                            <DropdownMenuItem>
                              <Link href={`/issuer/assets/${asset.id}/audit-progress`} className="flex items-center gap-2 w-full">
                                <History className="h-4 w-4" />
                                审核进度
                              </Link>
                            </DropdownMenuItem>
                          )}
                          {(asset.auditStatus === 'revision' || asset.auditStatus === 'platform_rejected') && (
                            <DropdownMenuItem>
                              <Link href={`/issuer/assets/${asset.id}/edit`} className="flex items-center gap-2 w-full text-blue-600">
                                <Edit className="h-4 w-4" />
                                修改并重新提交
                              </Link>
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <DataPagination
            currentPage={currentPage}
            pageSize={pageSize}
            totalItems={filteredAssets.length}
            onPageChange={setCurrentPage}
          />
        </CardContent>
      </Card>
    </div>
  );
}
