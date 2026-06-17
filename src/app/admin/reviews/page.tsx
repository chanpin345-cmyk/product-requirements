'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ClipboardCheck,
  Users,
  Building2,
  FileText,
  Shield,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  RotateCcw,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DataPagination } from '@/components/common/data-pagination';
import { toast } from 'sonner';
import { getPendingAdminAssetReviewItems } from '@/lib/admin-asset-overview';
import { buildInvestorKycHref } from '@/lib/investor-certification-flow';

// Mock pending items
const ASSET_PENDING_ITEMS = getPendingAdminAssetReviewItems();

const MOCK_PENDING = {
  kyc: [
    { id: 'k1', name: '张明', type: 'Retail KYC', submitted: '2025-01-15', status: 'pending' },
    { id: 'k2', name: '李华', type: 'Accredited KYC', submitted: '2025-01-14', status: 'pending' },
    { id: 'k3', name: '王强', type: 'Retail KYC', submitted: '2025-01-13', status: 'pending' },
  ],
  intermediaries: [
    { id: 'i1', name: '金诚律师事务所', type: 'law_firm', submitted: '2025-01-10', status: 'pending' },
    { id: 'i2', name: '大华会计师事务所', type: 'accounting_firm', submitted: '2025-01-09', status: 'pending' },
  ],
  products: ASSET_PENDING_ITEMS,
  issuers: [
    { id: 'iss1', name: '华泰资产管理有限公司', type: 'RWA项目方', submitted: '2025-01-07', status: 'pending' },
  ],
};

function ensurePendingItemsDemo() {
  const fallbackProduct = {
    id: 'demo_product_pending_1',
    name: '全球美元货币市场基金',
    type: '货币市场基金',
    submitted: '2025-01-08',
    status: 'pending',
  };

  return {
    kyc: MOCK_PENDING.kyc.length > 0 ? MOCK_PENDING.kyc : [
      { id: 'demo_kyc_pending_1', name: '演示投资者A', type: 'Retail KYC', submitted: '2025-01-12', status: 'pending' },
    ],
    intermediaries: MOCK_PENDING.intermediaries.length > 0 ? MOCK_PENDING.intermediaries : [
      { id: 'demo_intermediary_pending_1', name: '演示律师事务所', type: 'law_firm', submitted: '2025-01-11', status: 'pending' },
    ],
    products: MOCK_PENDING.products.length > 0 ? MOCK_PENDING.products : [fallbackProduct],
    issuers: MOCK_PENDING.issuers.length > 0 ? MOCK_PENDING.issuers : [
      { id: 'demo_issuer_pending_1', name: '演示发行方', type: 'RWA项目方', submitted: '2025-01-10', status: 'pending' },
    ],
  };
}

const TYPE_LABELS: Record<string, string> = {
  law_firm: '律所',
  accounting_firm: '会计审计',
  licensed_institution: '持牌机构',
  security_audit: '安全审计',
  money_market_fund: '货币市场基金',
  fixed_income: '固定收益基金',
  equity: '股权',
  '货币市场基金': '货币市场基金',
  '固定收益基金': '固定收益基金',
  '房地产信托': '房地产信托',
  '股票基金': '股票基金',
};

const DEMO_REVIEW_FLOWS = [
  {
    actor: '投资者门户',
    scenario: '合格个人投资者升级认证',
    registerHref: '/auth/investor/register',
    portalHref: '/investor',
    adminHref: '/admin/kyc',
    resubmitHref: buildInvestorKycHref({ target: 'accredited', status: 'rejected', step: 'asset', redirect: '/investor' }),
    queueLabel: '合格投资者审核',
    statuses: ['新注册未认证', '合格认证中', '资产认证驳回', '驳回后重提', '合格已认证'],
    rejectionReason: '资产证明过期，收入证明缺少签章页。',
    resubmitAction: '投资者登录后在“我的仪表盘”看到驳回原因，点击“更新资产认证材料”重新提交。',
  },
  {
    actor: '发行方门户',
    scenario: '发行方 KYB 准入与补正',
    registerHref: '/auth/issuer/register',
    portalHref: '/issuer/dashboard',
    adminHref: '/admin/issuers',
    resubmitHref: '/issuer/settings',
    queueLabel: '发行方注册审核',
    statuses: ['待上传证照', '待后台审核', 'KYB 驳回', '补正后重提', '已认证'],
    rejectionReason: '董事会授权文件缺失，授权签字人身份证明不清晰。',
    resubmitAction: '发行方登录后业务数据为空，首页提示后台驳回原因，点击“按原因重新提交材料”补齐证照。',
  },
  {
    actor: '中介机构门户',
    scenario: '合作机构注册与资质审核',
    registerHref: '/auth/intermediary/register',
    portalHref: '/intermediary/workbench',
    adminHref: '/admin/intermediaries',
    resubmitHref: '/intermediary/profile',
    queueLabel: '中介机构审核',
    statuses: ['注册待补资料', '资质待审核', '资质驳回', '补充执业材料后重提', '已准入'],
    rejectionReason: '执业资质证书缺少有效期页，近三年项目清单未上传。',
    resubmitAction: '中介机构登录后工作台为空，资料页展示驳回原因，点击“重新提交机构资料”回到后台审核队列。',
  },
];

type ReviewQueueMode = 'priority' | 'object' | 'sla';
type PendingReviewItem = {
  id: string;
  name: string;
  type: string;
  submitted: string;
  status: string;
  category: string;
  deadlineStatus?: 'normal' | 'warning' | 'overdue';
  resubmitted?: boolean;
  resubmittedAt?: string;
  rejectReason?: string;
};

function getRiskProfile(item: { category?: string; type: string }) {
  if (item.category === '资产首发' || item.category === '发行方') {
    return { label: '高', chip: 'bg-rose-100 text-rose-700', sla: '4h 内', priorityRank: 3, slaRank: 3 };
  }
  if (item.category === '中介机构') {
    return { label: '中', chip: 'bg-amber-100 text-amber-700', sla: '1 天内', priorityRank: 2, slaRank: 2 };
  }
  return { label: '低', chip: 'bg-blue-100 text-blue-700', sla: '2 天内', priorityRank: 1, slaRank: 1 };
}

function getViewHref(item: { category?: string }) {
  if (item.category === '资产首发') return '/admin/assets?tab=initial-review';
  if (item.category === '中介机构') return '/admin/intermediaries';
  if (item.category === '发行方') return '/admin/issuers';
  if (item.category === '合格投资者') return '/admin/kyc';
  return '/admin/reviews';
}

function getDeadlineMeta(item: PendingReviewItem) {
  if (item.deadlineStatus === 'overdue') {
    return { label: '已超时', className: 'bg-red-100 text-red-700', rank: 3 };
  }
  if (item.deadlineStatus === 'warning') {
    return { label: '临近超时', className: 'bg-amber-100 text-amber-700', rank: 2 };
  }
  return { label: '时限正常', className: 'bg-slate-100 text-slate-700', rank: 1 };
}

export default function AdminReviewPage() {
  const pendingQueues = ensurePendingItemsDemo();
  const [activeTab, setActiveTab] = useState('all');
  const [queueMode, setQueueMode] = useState<ReviewQueueMode>('priority');
  const totalPending = pendingQueues.kyc.length + pendingQueues.intermediaries.length + pendingQueues.products.length + pendingQueues.issuers.length;
  const highPriorityCount = pendingQueues.products.length + pendingQueues.issuers.length;
  const allItems: PendingReviewItem[] = [
    ...pendingQueues.kyc.map((i, index) => ({
      ...i,
      category: '合格投资者',
      deadlineStatus: (index === 0 ? 'warning' : 'normal') as PendingReviewItem['deadlineStatus'],
      resubmitted: index === 2,
      resubmittedAt: index === 2 ? '2025-01-14 18:20' : undefined,
      rejectReason: index === 2 ? '地址证明不清晰，已按要求补传。' : undefined,
    })),
    ...pendingQueues.intermediaries.map((i, index) => ({
      ...i,
      category: '中介机构',
      deadlineStatus: (index === 0 ? 'warning' : 'overdue') as PendingReviewItem['deadlineStatus'],
      resubmitted: index === 1,
      resubmittedAt: index === 1 ? '2025-01-09 16:10' : undefined,
      rejectReason: index === 1 ? '补充执业资质和近三年项目清单后重新进入队列。' : undefined,
    })),
    ...pendingQueues.products.map((i, index) => ({
      ...i,
      category: '资产首发',
      deadlineStatus: (index < 2 ? 'overdue' : 'warning') as PendingReviewItem['deadlineStatus'],
      resubmitted: index === 1,
      resubmittedAt: index === 1 ? '2025-01-08 09:40' : undefined,
      rejectReason: index === 1 ? '需补充销售限制条款与投资者通知方案。' : undefined,
    })),
    ...pendingQueues.issuers.map((i) => ({
      ...i,
      category: '发行方',
      deadlineStatus: 'overdue' as PendingReviewItem['deadlineStatus'],
      resubmitted: true,
      resubmittedAt: '2025-01-08 15:30',
      rejectReason: '董事会授权文件已补充，等待再次复核。'
    })),
  ];
  const priorityQueue = {
    high: allItems.filter((item) => getRiskProfile(item).priorityRank === 3),
    medium: allItems.filter((item) => getRiskProfile(item).priorityRank === 2),
    low: allItems.filter((item) => getRiskProfile(item).priorityRank === 1),
  };
  const objectQueue = [
    { key: 'asset', title: '资产首发与发行方', description: '优先处理直接影响资产上线的准入与首发事项。', items: allItems.filter((item) => item.category === '资产首发' || item.category === '发行方') },
    { key: 'institution', title: '机构准入与持续资质', description: '聚焦中介机构执业资格复核。', items: allItems.filter((item) => item.category === '中介机构') },
    { key: 'investor', title: '投资者适当性', description: '处理普通投资者升级为合格投资者的认证与补正。', items: allItems.filter((item) => item.category === '合格投资者') },
  ];
  const slaQueue = [
    { key: 'urgent', title: '4 小时内处理', description: '直接影响资产首发排期与发行方准入。', items: allItems.filter((item) => getRiskProfile(item).slaRank === 3) },
    { key: 'today', title: '1 天内处理', description: '关系到机构准入与合规链路完整性。', items: allItems.filter((item) => getRiskProfile(item).slaRank === 2) },
    { key: 'normal', title: '2 天内处理', description: '标准投资者准入事项，可按批次推进。', items: allItems.filter((item) => getRiskProfile(item).slaRank === 1) },
  ];
  const overdueItems = allItems.filter((item) => getDeadlineMeta(item).rank === 3);
  const warningItems = allItems.filter((item) => getDeadlineMeta(item).rank === 2);
  const resubmittedItems = allItems.filter((item) => item.resubmitted);

  const handleApprove = (name: string) => {
    toast.success('审核已通过', {
      description: `${name} 已审核通过，对应用户或机构将收到通知。`,
    });
  };

  const handleReject = (name: string) => {
    toast.error('审核已拒绝', {
      description: `${name} 已被拒绝，对应用户或机构将收到拒绝原因通知。`,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">审核工作台</h1>
        <p className="text-muted-foreground mt-1">专注处理用户与机构准入待办。发行方产品首发审核、募资钱包和代币化衔接请前往资产中心。</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">合格投资者审核</p>
                <p className="text-xl font-bold">{pendingQueues.kyc.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <Shield className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">中介机构</p>
                <p className="text-xl font-bold">{pendingQueues.intermediaries.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                <FileText className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">资产首发审核</p>
                <p className="text-xl font-bold">{pendingQueues.products.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                <Building2 className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">发行方注册</p>
                <p className="text-xl font-bold">{pendingQueues.issuers.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Batch Actions */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-primary" />
              <span className="font-medium">待审核项目共 {totalPending} 项</span>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => toast.success('已批量通过所有待审核项')}>
                <CheckCircle2 className="h-4 w-4 mr-1" /> 批量通过
              </Button>
              <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700" onClick={() => toast.error('已批量拒绝所有待审核项')}>
                <XCircle className="h-4 w-4 mr-1" /> 批量拒绝
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <ReviewFlowDemoPanel />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">高优先级积压</p>
            <p className="mt-2 text-2xl font-bold text-rose-600">{priorityQueue.high.length}</p>
            <p className="mt-1 text-xs text-muted-foreground">资产首发审核、发行方准入</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">临近超时</p>
            <p className="mt-2 text-2xl font-bold text-amber-600">{warningItems.length}</p>
            <p className="mt-1 text-xs text-muted-foreground">需在 SLA 截止前优先消化</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">已超时事项</p>
            <p className="mt-2 text-2xl font-bold text-red-600">{overdueItems.length}</p>
            <p className="mt-1 text-xs text-muted-foreground">需要立即处理并说明原因</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">驳回后重提</p>
            <p className="mt-2 text-2xl font-bold text-emerald-600">{resubmittedItems.length}</p>
            <p className="mt-1 text-xs text-muted-foreground">需要重点核对补件质量与整改说明</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="font-semibold text-gray-900">审核处理视角</p>
              <p className="mt-1 text-sm text-muted-foreground">按优先级、审核对象或 SLA 查看当前积压，同时关注临近超时、已超时和驳回后重提事项。</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'priority', label: '按优先级' },
                { key: 'object', label: '按审核对象' },
                { key: 'sla', label: '按 SLA' },
              ].map((mode) => (
                <Button
                  key={mode.key}
                  variant={queueMode === mode.key ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setQueueMode(mode.key as ReviewQueueMode)}
                >
                  {mode.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {queueMode === 'priority' && [
              { key: 'high', title: '高优先级', description: '影响资产上线、发行方准入或重大审核时点。', items: priorityQueue.high, badgeClassName: 'bg-rose-100 text-rose-700' },
              { key: 'medium', title: '中优先级', description: '机构准入与执业资质事项，通常需要 1 天内关闭。', items: priorityQueue.medium, badgeClassName: 'bg-amber-100 text-amber-700' },
              { key: 'low', title: '低优先级', description: '合格投资者认证与批量适当性事项，可按批次消化。', items: priorityQueue.low, badgeClassName: 'bg-blue-100 text-blue-700' },
            ].map((group) => (
              <QueueBucketCard key={group.key} title={group.title} description={group.description} items={group.items} badgeClassName={group.badgeClassName} />
            ))}

            {queueMode === 'object' && objectQueue.map((group) => (
              <QueueBucketCard key={group.key} title={group.title} description={group.description} items={group.items} badgeClassName="bg-slate-100 text-slate-700" />
            ))}

            {queueMode === 'sla' && slaQueue.map((group, index) => (
              <QueueBucketCard
                key={group.key}
                title={group.title}
                description={group.description}
                items={group.items}
                badgeClassName={index === 0 ? 'bg-rose-100 text-rose-700' : index === 1 ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Tabs for different categories */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="all">全部 ({totalPending})</TabsTrigger>
          <TabsTrigger value="kyc">合格投资者 ({pendingQueues.kyc.length})</TabsTrigger>
          <TabsTrigger value="intermediary">中介机构 ({pendingQueues.intermediaries.length})</TabsTrigger>
          <TabsTrigger value="product">资产首发 ({pendingQueues.products.length})</TabsTrigger>
          <TabsTrigger value="issuer">发行方 ({pendingQueues.issuers.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="mt-4">
          <AllPendingList
            items={allItems}
            onApprove={handleApprove}
            onReject={handleReject}
          />
        </TabsContent>

        {[
          { tab: 'kyc', key: 'kyc' as const, label: '合格投资者' },
          { tab: 'intermediary', key: 'intermediaries' as const, label: '中介机构' },
          { tab: 'product', key: 'products' as const, label: '资产首发' },
          { tab: 'issuer', key: 'issuers' as const, label: '发行方' },
        ].map(({ tab, key, label }) => (
            <TabsContent key={tab} value={tab} className="mt-4">
              <AllPendingList
                items={(pendingQueues[key] ?? []).map(i => ({ ...i, category: label }))}
                onApprove={handleApprove}
                onReject={handleReject}
              />
            </TabsContent>
          ))}
      </Tabs>
    </div>
  );
}

function ReviewFlowDemoPanel() {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="font-semibold text-gray-900">注册、认证、审核与补正演示闭环</p>
            <p className="mt-1 text-sm text-muted-foreground">
              用于给开发联调三类门户和管理后台：每条路径都覆盖注册提交、后台审核、驳回原因同步、门户空数据状态、按原因重新提交和再次进入审核队列。
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="gap-2">
            <Link href="/admin/audit-log">
              <ClipboardCheck className="h-4 w-4" />
              查看审核日志
            </Link>
          </Button>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          {DEMO_REVIEW_FLOWS.map((flow) => (
            <div key={flow.actor} className="rounded-xl border p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge variant="outline">{flow.actor}</Badge>
                  <h3 className="mt-3 font-semibold text-gray-900">{flow.scenario}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{flow.resubmitAction}</p>
                </div>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100">
                  {flow.actor === '投资者门户' ? (
                    <Users className="h-5 w-5 text-blue-600" />
                  ) : flow.actor === '发行方门户' ? (
                    <Building2 className="h-5 w-5 text-violet-600" />
                  ) : (
                    <Shield className="h-5 w-5 text-amber-600" />
                  )}
                </div>
              </div>

              <div className="mt-4 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-700">
                <span className="font-semibold">驳回原因样例：</span>{flow.rejectionReason}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {flow.statuses.map((status, index) => (
                  <div key={status} className="flex items-center gap-2">
                    <Badge
                      className={
                        status.includes('驳回')
                          ? 'bg-red-100 text-red-700'
                          : status.includes('重提')
                            ? 'bg-emerald-100 text-emerald-700'
                            : status.includes('审核') || status.includes('待')
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-blue-100 text-blue-700'
                      }
                    >
                      {status}
                    </Badge>
                    {index < flow.statuses.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />}
                  </div>
                ))}
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <Button asChild size="sm" variant="outline" className="justify-start gap-2">
                  <Link href={flow.registerHref}>
                    <FileText className="h-3.5 w-3.5" />
                    注册入口
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="justify-start gap-2">
                  <Link href={flow.adminHref}>
                    <Eye className="h-3.5 w-3.5" />
                    {flow.queueLabel}
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="justify-start gap-2">
                  <Link href={flow.portalHref}>
                    <Clock className="h-3.5 w-3.5" />
                    门户状态页
                  </Link>
                </Button>
                <Button asChild size="sm" className="justify-start gap-2">
                  <Link href={flow.resubmitHref}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    重新提交入口
                  </Link>
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function AllPendingList({ items, onApprove, onReject }: {
  items: PendingReviewItem[];
  onApprove: (name: string) => void;
  onReject: (name: string) => void;
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;
  const sortedItems = [...items].sort((a, b) => {
    const deadlineDelta = getDeadlineMeta(b).rank - getDeadlineMeta(a).rank;
    if (deadlineDelta !== 0) return deadlineDelta;
    const riskDelta = getRiskProfile(b).priorityRank - getRiskProfile(a).priorityRank;
    if (riskDelta !== 0) return riskDelta;
    return a.submitted.localeCompare(b.submitted);
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [items]);

  const paginatedItems = sortedItems.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>名称</TableHead>
              <TableHead>类型</TableHead>
              <TableHead>分类</TableHead>
              <TableHead>风险</TableHead>
              <TableHead>SLA</TableHead>
              <TableHead>提交日期</TableHead>
              <TableHead>状态</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                  暂无待审核项目
                </TableCell>
              </TableRow>
            ) : (
              paginatedItems.map(item => {
                const risk = getRiskProfile(item);
                const deadline = getDeadlineMeta(item);
                return (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{TYPE_LABELS[item.type] || item.type}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge className={
                      item.category === '合格投资者' ? 'bg-blue-100 text-blue-700' :
                      item.category === '中介机构' ? 'bg-amber-100 text-amber-700' :
                      item.category === '资产首发' ? 'bg-green-100 text-green-700' :
                      'bg-gray-100 text-gray-700'
                    }>
                      {item.category}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge className={risk.chip}>{risk.label}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{risk.sla}</TableCell>
                  <TableCell className="text-muted-foreground">{item.submitted}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-2">
                      <Badge className="bg-amber-100 text-amber-700">
                        <Clock className="h-3 w-3 mr-1" /> 待审核
                      </Badge>
                      <Badge className={deadline.className}>{deadline.label}</Badge>
                      {item.resubmitted && <Badge className="bg-emerald-100 text-emerald-700">驳回后重提</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button asChild variant="ghost" size="sm" className="gap-1">
                        <Link href={getViewHref(item)}>
                          <Eye className="h-3.5 w-3.5" /> 进入处理台
                        </Link>
                      </Button>
                      <Button size="sm" variant="outline" className="gap-1 text-green-600 hover:text-green-700 hover:bg-green-50" onClick={() => onApprove(item.name)}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> 通过
                      </Button>
                      <Button size="sm" variant="outline" className="gap-1 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => onReject(item.name)}>
                        <XCircle className="h-3.5 w-3.5" /> 拒绝
                      </Button>
                    </div>
                    {item.resubmitted && item.rejectReason && (
                      <p className="mt-2 max-w-xs text-right text-xs text-muted-foreground">
                        上次驳回：{item.rejectReason}
                      </p>
                    )}
                  </TableCell>
                </TableRow>
              );
              })
            )}
          </TableBody>
        </Table>
        <DataPagination
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={sortedItems.length}
          onPageChange={setCurrentPage}
        />
      </CardContent>
    </Card>
  );
}

function QueueBucketCard({
  title,
  description,
  items,
  badgeClassName,
}: {
  title: string;
  description: string;
  items: PendingReviewItem[];
  badgeClassName: string;
}) {
  return (
    <div className="rounded-xl border p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p className="font-semibold text-gray-900">{title}</p>
            <Badge className={badgeClassName}>{items.length}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="mt-4 space-y-2">
        {items.length === 0 ? (
          <div className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
            当前没有该视角下的待处理事项
          </div>
        ) : (
          items.slice(0, 4).map((item) => (
            <div key={item.id} className="rounded-lg bg-slate-50 p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-gray-900">{item.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{item.category} · {TYPE_LABELS[item.type] || item.type}</p>
                  <p className="mt-1 text-xs text-muted-foreground">提交时间：{item.submitted}</p>
                  {item.resubmitted && item.resubmittedAt ? (
                    <p className="mt-1 text-xs text-emerald-700">已于 {item.resubmittedAt} 重提</p>
                  ) : null}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Badge variant="outline">{getRiskProfile(item).sla}</Badge>
                  <Badge className={getDeadlineMeta(item).className}>{getDeadlineMeta(item).label}</Badge>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
