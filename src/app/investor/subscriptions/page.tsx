'use client';

import {
  ArrowUpRight,
  ArrowDownRight,
  Download,
  Search,
  Clock,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Flame,
  Eye,
  ExternalLink,
  Copy,
  FileText,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  getSubscriptions,
  getRedemptions,
  formatCurrency,
  formatNumber,
  formatDateTime,
} from '@/lib/mock-data';
import {
  getRecordForSubscription,
  getSubscriptionAgreementRecords,
  printSubscriptionAgreement,
  toSubscription,
  type SubscriptionAgreementRecord,
} from '@/lib/subscription-agreements';
import type { Subscription, Redemption } from '@/types';

import { useI18n } from '@/i18n';
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { DataPagination } from '@/components/common/data-pagination';

type TabType = 'subscriptions' | 'redemptions';

const subscriptionStatusConfig: Record<string, { label: string; icon: typeof Clock; color: string }> = {
  pending_payment: { label: '待支付', icon: Clock, color: 'text-yellow-600 bg-yellow-100' },
  confirming: { label: '确认中', icon: Clock, color: 'text-blue-600 bg-blue-100' },
  confirmed: { label: '已确认', icon: CheckCircle2, color: 'text-green-600 bg-green-100' },
  pending_mint: { label: '待铸造', icon: Clock, color: 'text-purple-600 bg-purple-100' },
  minting: { label: '铸造中', icon: RefreshCw, color: 'text-purple-600 bg-purple-100' },
  completed: { label: '已完成', icon: CheckCircle2, color: 'text-green-600 bg-green-100' },
  confirm_failed: { label: '确认失败', icon: XCircle, color: 'text-red-600 bg-red-100' },
  mint_failed: { label: '铸造失败', icon: XCircle, color: 'text-red-600 bg-red-100' },
  rejected: { label: '已拒绝', icon: XCircle, color: 'text-red-600 bg-red-100' },
  cancelled: { label: '已取消', icon: XCircle, color: 'text-gray-600 bg-gray-100' },
};

const redemptionStatusConfig: Record<string, { label: string; icon: typeof Clock; color: string }> = {
  pending_review: { label: '待审核', icon: Clock, color: 'text-yellow-600 bg-yellow-100' },
  burning: { label: '销毁中', icon: Flame, color: 'text-orange-600 bg-orange-100' },
  payout_pending: { label: '待支付', icon: Clock, color: 'text-blue-600 bg-blue-100' },
  paying: { label: '支付中', icon: RefreshCw, color: 'text-purple-600 bg-purple-100' },
  completed: { label: '已完成', icon: CheckCircle2, color: 'text-green-600 bg-green-100' },
  burn_failed: { label: '销毁失败', icon: XCircle, color: 'text-red-600 bg-red-100' },
  payout_failed: { label: '支付失败', icon: XCircle, color: 'text-red-600 bg-red-100' },
  rejected: { label: '已拒绝', icon: XCircle, color: 'text-red-600 bg-red-100' },
  cancelled: { label: '已取消', icon: XCircle, color: 'text-gray-600 bg-gray-100' },
};

const chainNames: Record<string, string> = {
  ethereum: 'Ethereum',
  polygon: 'Polygon',
  bsc: 'BNB Chain',
  arbitrum: 'Arbitrum',
  avalanche: 'Avalanche',
};

// 认购流程步骤定义
const subscriptionFlowSteps = [
  { key: 'pending_payment', label: '提交订单', desc: '投资者提交认购订单' },
  { key: 'confirming', label: '支付确认', desc: '链上支付确认中' },
  { key: 'confirmed', label: '支付完成', desc: '稳定币支付已确认' },
  { key: 'pending_mint', label: '等待铸造', desc: '等待管理合约铸造代币' },
  { key: 'minting', label: '代币铸造', desc: '管理合约执行代币铸造' },
  { key: 'completed', label: '认购完成', desc: '代币已到账' },
];

// 赎回流程步骤定义
const redemptionFlowSteps = [
  { key: 'pending_review', label: '提交赎回', desc: '投资者提交赎回申请' },
  { key: 'burning', label: '代币销毁', desc: '管理合约销毁代币' },
  { key: 'payout_pending', label: '等待支付', desc: '等待稳定币支付' },
  { key: 'paying', label: '支付处理', desc: '稳定币支付处理中' },
  { key: 'completed', label: '赎回完成', desc: '资金已到账' },
];

function getStepIndex(status: string, isSubscription: boolean): number {
  const steps = isSubscription ? subscriptionFlowSteps : redemptionFlowSteps;
  const idx = steps.findIndex(s => s.key === status);
  if (idx >= 0) return idx;
  // error states
  if (status.includes('failed')) return -1;
  if (status === 'rejected' || status === 'cancelled') return -2;
  return 0;
}

function _SubscriptionDetailDialog({ subscription, open, onClose }: {
  subscription: Subscription | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!subscription) return null;
  const statusConfig = subscriptionStatusConfig[subscription.status];
  const StatusIcon = statusConfig?.icon || Clock;
  const currentStep = getStepIndex(subscription.status, true);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <ArrowUpRight className="h-5 w-5 text-green-600" />
            认购详情
            <Badge className={statusConfig?.color}>
              <StatusIcon className="h-3 w-3 mr-1" />
              {statusConfig?.label}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* 流程进度 */}
          <div className="space-y-3">
            <h4 className="font-semibold text-sm text-muted-foreground">认购流程进度</h4>
            <div className="relative">
              <div className="flex items-center justify-between">
                {subscriptionFlowSteps.map((step, idx) => {
                  const isCompleted = currentStep >= idx && currentStep >= 0;
                  const isCurrent = currentStep === idx;
                  const isFailed = currentStep === -1 && idx === Math.max(0, subscriptionFlowSteps.length - 2);
                  const isCancelled = currentStep === -2;
                  return (
                    <div key={step.key} className="flex flex-col items-center relative z-10" style={{ flex: 1 }}>
                      <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
                        isCompleted ? 'bg-green-500 border-green-500 text-white' :
                        isCurrent ? 'bg-blue-500 border-blue-500 text-white' :
                        isFailed ? 'bg-red-500 border-red-500 text-white' :
                        isCancelled ? 'bg-gray-300 border-gray-300 text-gray-500' :
                        'bg-white border-gray-300 text-gray-400'
                      }`}>
                        {isCompleted ? <CheckCircle2 className="h-4 w-4" /> :
                         isFailed ? <XCircle className="h-4 w-4" /> :
                         idx + 1}
                      </div>
                      <p className={`text-xs mt-1 text-center ${isCompleted || isCurrent ? 'font-medium' : 'text-gray-400'}`}>
                        {step.label}
                      </p>
                    </div>
                  );
                })}
              </div>
              {/* 连接线 */}
              <div className="absolute top-4 left-[8%] right-[8%] h-0.5 bg-gray-200 -z-0" />
              <div className="absolute top-4 left-[8%] h-0.5 bg-green-500 -z-0" style={{
                width: currentStep >= 0 ? `${(currentStep / (subscriptionFlowSteps.length - 1)) * 84}%` : '0%'
              }} />
            </div>
          </div>

          {/* 基本信息 */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">订单编号</p>
              <p className="font-mono text-sm">{subscription.id}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">创建时间</p>
              <p className="text-sm">{formatDateTime(subscription.createdAt)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">资产代码</p>
              <p className="text-sm font-medium">{subscription.assetCode}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">资产名称</p>
              <p className="text-sm">{subscription.assetName}</p>
            </div>
          </div>

          {/* 金额信息 */}
          <Card className="bg-muted/30">
            <CardContent className="pt-4 pb-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">认购金额</p>
                  <p className="text-xl font-bold text-green-600">+{formatCurrency(subscription.amount)}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">获得份额</p>
                  <p className="text-xl font-bold">{formatNumber(subscription.shares, 4)}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">认购净值 (NAV)</p>
                  <p className="text-sm font-medium">{formatCurrency(subscription.nav)}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">支付币种</p>
                  <p className="text-sm font-medium">{subscription.currency}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 链上信息 */}
          <div className="space-y-3">
            <h4 className="font-semibold text-sm text-muted-foreground">链上交易信息</h4>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">部署链</p>
                <Badge variant="outline">{chainNames[subscription.chainId] || subscription.chainId}</Badge>
              </div>
              {subscription.txHash && (
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">交易哈希</p>
                  <div className="flex items-center gap-2">
                    <code className="text-xs bg-muted px-2 py-1 rounded font-mono flex-1 truncate">{subscription.txHash}</code>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => navigator.clipboard?.writeText(subscription.txHash || '')}>
                      <Copy className="h-3 w-3" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                      <ExternalLink className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              )}
              {subscription.quoteId && (
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">报价编号</p>
                  <code className="text-xs bg-muted px-2 py-1 rounded font-mono">{subscription.quoteId}</code>
                </div>
              )}
            </div>
          </div>

          {/* 时间线 */}
          <div className="space-y-3">
            <h4 className="font-semibold text-sm text-muted-foreground">操作时间线</h4>
            <div className="space-y-2">
              <div className="flex items-center gap-3 text-sm">
                <div className="h-2 w-2 rounded-full bg-green-500" />
                <span className="text-muted-foreground">订单创建</span>
                <span className="ml-auto font-mono text-xs">{formatDateTime(subscription.createdAt)}</span>
              </div>
              {subscription.status !== 'pending_payment' && (
                <div className="flex items-center gap-3 text-sm">
                  <div className="h-2 w-2 rounded-full bg-green-500" />
                  <span className="text-muted-foreground">支付确认</span>
                  <span className="ml-auto font-mono text-xs">{formatDateTime(subscription.createdAt)}</span>
                </div>
              )}
              {(subscription.status === 'completed' || subscription.status === 'minting' || subscription.status === 'pending_mint') && (
                <div className="flex items-center gap-3 text-sm">
                  <div className="h-2 w-2 rounded-full bg-green-500" />
                  <span className="text-muted-foreground">代币铸造</span>
                  <span className="ml-auto font-mono text-xs">{formatDateTime(subscription.createdAt)}</span>
                </div>
              )}
              {subscription.status === 'completed' && (
                <div className="flex items-center gap-3 text-sm">
                  <div className="h-2 w-2 rounded-full bg-green-500" />
                  <span className="text-muted-foreground">认购完成</span>
                  <span className="ml-auto font-mono text-xs">{formatDateTime(subscription.createdAt)}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function _RedemptionDetailDialog({ redemption, open, onClose }: {
  redemption: Redemption | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!redemption) return null;
  const statusConfig = redemptionStatusConfig[redemption.status];
  const StatusIcon = statusConfig?.icon || Clock;
  const currentStep = getStepIndex(redemption.status, false);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <ArrowDownRight className="h-5 w-5 text-purple-600" />
            赎回详情
            <Badge className={statusConfig?.color}>
              <StatusIcon className="h-3 w-3 mr-1" />
              {statusConfig?.label}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* 流程进度 */}
          <div className="space-y-3">
            <h4 className="font-semibold text-sm text-muted-foreground">赎回流程进度</h4>
            <div className="relative">
              <div className="flex items-center justify-between">
                {redemptionFlowSteps.map((step, idx) => {
                  const isCompleted = currentStep >= idx && currentStep >= 0;
                  const isCurrent = currentStep === idx;
                  const isFailed = currentStep === -1;
                  const isCancelled = currentStep === -2;
                  return (
                    <div key={step.key} className="flex flex-col items-center relative z-10" style={{ flex: 1 }}>
                      <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
                        isCompleted ? 'bg-green-500 border-green-500 text-white' :
                        isCurrent ? 'bg-purple-500 border-purple-500 text-white' :
                        isFailed ? 'bg-red-500 border-red-500 text-white' :
                        isCancelled ? 'bg-gray-300 border-gray-300 text-gray-500' :
                        'bg-white border-gray-300 text-gray-400'
                      }`}>
                        {isCompleted ? <CheckCircle2 className="h-4 w-4" /> :
                         isFailed ? <XCircle className="h-4 w-4" /> :
                         idx + 1}
                      </div>
                      <p className={`text-xs mt-1 text-center ${isCompleted || isCurrent ? 'font-medium' : 'text-gray-400'}`}>
                        {step.label}
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className="absolute top-4 left-[10%] right-[10%] h-0.5 bg-gray-200 -z-0" />
              <div className="absolute top-4 left-[10%] h-0.5 bg-green-500 -z-0" style={{
                width: currentStep >= 0 ? `${(currentStep / (redemptionFlowSteps.length - 1)) * 80}%` : '0%'
              }} />
            </div>
          </div>

          {/* 基本信息 */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">订单编号</p>
              <p className="font-mono text-sm">{redemption.id}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">创建时间</p>
              <p className="text-sm">{formatDateTime(redemption.createdAt)}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">资产代码</p>
              <p className="text-sm font-medium">{redemption.assetCode}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">资产名称</p>
              <p className="text-sm">{redemption.assetName}</p>
            </div>
          </div>

          {/* 金额信息 */}
          <Card className="bg-muted/30">
            <CardContent className="pt-4 pb-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">赎回份额</p>
                  <p className="text-xl font-bold">{formatNumber(redemption.shares, 4)}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">赎回净值 (NAV)</p>
                  <p className="text-sm font-medium">{formatCurrency(redemption.nav)}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">总金额</p>
                  <p className="text-sm">{formatCurrency(redemption.grossAmount)}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">手续费</p>
                  <p className="text-sm text-red-600">-{formatCurrency(redemption.fee)}</p>
                </div>
                <div className="space-y-1 col-span-2">
                  <p className="text-sm text-muted-foreground">实际到账金额</p>
                  <p className="text-xl font-bold text-purple-600">-{formatCurrency(redemption.netAmount)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 链上信息 */}
          <div className="space-y-3">
            <h4 className="font-semibold text-sm text-muted-foreground">链上交易信息</h4>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">部署链</p>
                <Badge variant="outline">{chainNames[redemption.chainId] || redemption.chainId}</Badge>
              </div>
              {redemption.burnTxHash && (
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">销毁交易哈希</p>
                  <div className="flex items-center gap-2">
                    <code className="text-xs bg-muted px-2 py-1 rounded font-mono flex-1 truncate">{redemption.burnTxHash}</code>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => navigator.clipboard?.writeText(redemption.burnTxHash || '')}>
                      <Copy className="h-3 w-3" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                      <ExternalLink className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              )}
              {redemption.payoutTxHash && (
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">支付交易哈希</p>
                  <div className="flex items-center gap-2">
                    <code className="text-xs bg-muted px-2 py-1 rounded font-mono flex-1 truncate">{redemption.payoutTxHash}</code>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => navigator.clipboard?.writeText(redemption.payoutTxHash || '')}>
                      <Copy className="h-3 w-3" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                      <ExternalLink className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 时间线 */}
          <div className="space-y-3">
            <h4 className="font-semibold text-sm text-muted-foreground">操作时间线</h4>
            <div className="space-y-2">
              <div className="flex items-center gap-3 text-sm">
                <div className="h-2 w-2 rounded-full bg-purple-500" />
                <span className="text-muted-foreground">赎回申请提交</span>
                <span className="ml-auto font-mono text-xs">{formatDateTime(redemption.createdAt)}</span>
              </div>
              {redemption.status !== 'pending_review' && (
                <div className="flex items-center gap-3 text-sm">
                  <div className="h-2 w-2 rounded-full bg-orange-500" />
                  <span className="text-muted-foreground">代币销毁</span>
                  <span className="ml-auto font-mono text-xs">{formatDateTime(redemption.createdAt)}</span>
                </div>
              )}
              {(redemption.status === 'completed' || redemption.status === 'paying' || redemption.status === 'payout_pending') && (
                <div className="flex items-center gap-3 text-sm">
                  <div className="h-2 w-2 rounded-full bg-blue-500" />
                  <span className="text-muted-foreground">稳定币支付</span>
                  <span className="ml-auto font-mono text-xs">{formatDateTime(redemption.createdAt)}</span>
                </div>
              )}
              {redemption.status === 'completed' && (
                <div className="flex items-center gap-3 text-sm">
                  <div className="h-2 w-2 rounded-full bg-green-500" />
                  <span className="text-muted-foreground">赎回完成</span>
                  <span className="ml-auto font-mono text-xs">{formatDateTime(redemption.createdAt)}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function SubscriptionsPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabType>('subscriptions');
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedAgreement, setSelectedAgreement] = useState<SubscriptionAgreementRecord | null>(null);
  const [pageByTab, setPageByTab] = useState<Record<TabType, number>>({ subscriptions: 1, redemptions: 1 });
  const pageSize = 8;

  // Detail dialog state


  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [subData, redeemData] = await Promise.all([
          getSubscriptions(),
          getRedemptions(),
        ]);
        const currentInvestorId = user?.id?.trim().toLowerCase();
        const currentInvestorName = user?.name?.trim().toLowerCase();
        const currentInvestorEmailPrefix = user?.email?.split('@')[0]?.trim().toLowerCase();
        const agreementSubscriptions = getSubscriptionAgreementRecords()
          .filter((record) => {
            const recordInvestorId = record.investorId.trim().toLowerCase();
            const recordInvestorName = record.investorName.trim().toLowerCase();
            if (currentInvestorId && recordInvestorId === currentInvestorId) return true;
            if (currentInvestorName && recordInvestorName === currentInvestorName) return true;
            if (currentInvestorEmailPrefix && recordInvestorName === currentInvestorEmailPrefix) return true;
            return false;
          })
          .map(toSubscription);
        const mergedSubscriptions = [
          ...agreementSubscriptions,
          ...subData.filter(sub => !agreementSubscriptions.some(item => item.id === sub.id)),
        ];
        setSubscriptions(mergedSubscriptions);
        setRedemptions(redeemData);
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [user?.email, user?.id, user?.name]);

  const filteredSubscriptions = subscriptions.filter((sub) => {
    const matchesSearch = sub.assetCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sub.assetName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || sub.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredRedemptions = redemptions.filter((redeem) => {
    const matchesSearch = redeem.assetCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
      redeem.assetName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || redeem.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  useEffect(() => {
    setPageByTab((prev) => ({ ...prev, [activeTab]: 1 }));
  }, [activeTab, searchQuery, statusFilter]);

  const paginatedSubscriptions = useMemo(
    () => filteredSubscriptions.slice((pageByTab.subscriptions - 1) * pageSize, pageByTab.subscriptions * pageSize),
    [filteredSubscriptions, pageByTab.subscriptions],
  );
  const paginatedRedemptions = useMemo(
    () => filteredRedemptions.slice((pageByTab.redemptions - 1) * pageSize, pageByTab.redemptions * pageSize),
    [filteredRedemptions, pageByTab.redemptions],
  );

  const totalSubscribed = subscriptions
    .filter((s) => s.status === 'completed')
    .reduce((sum, s) => sum + s.amount, 0);
  
  const totalRedeemed = redemptions
    .filter((r) => r.status === 'completed')
    .reduce((sum, r) => sum + r.netAmount, 0);

  const handleViewSubscription = (sub: Subscription) => {
    router.push(`/investor/subscriptions/${sub.id}`);
  };

  const handleViewRedemption = (redeem: Redemption) => {
    router.push(`/investor/redemptions/${redeem.id}`);
  };

  if (loading) {
    return <SubscriptionsPageSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t.investor.transactionHistory}</h1>
          <p className="text-muted-foreground mt-1">
            {t.investor.viewSubscriptionsRedemptions}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="gap-2">
            <Download className="h-4 w-4" />
            导出
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{t.investor.totalSubscribed || '累计认购'}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-green-100 rounded-lg flex items-center justify-center">
                <ArrowUpRight className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-xl font-bold">{formatCurrency(totalSubscribed)}</p>
                <p className="text-sm text-muted-foreground">{subscriptions.length} 笔</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{t.investor.totalRedeemed || '累计赎回'}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-purple-100 rounded-lg flex items-center justify-center">
                <ArrowDownRight className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-xl font-bold">{formatCurrency(totalRedeemed)}</p>
                <p className="text-sm text-muted-foreground">{redemptions.length} 笔</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{t.investor.netInvestment || '净投资额'}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <RefreshCw className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xl font-bold">{formatCurrency(totalSubscribed - totalRedeemed)}</p>
                <p className="text-sm text-muted-foreground">当前持仓</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t.investor.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="按状态筛选" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                {activeTab === 'subscriptions' ? (
                  <>
                    <SelectItem value="pending_payment">待支付</SelectItem>
                    <SelectItem value="confirming">确认中</SelectItem>
                    <SelectItem value="completed">已完成</SelectItem>
                    <SelectItem value="cancelled">已取消</SelectItem>
                  </>
                ) : (
                  <>
                    <SelectItem value="pending_review">待审核</SelectItem>
                    <SelectItem value="burning">销毁中</SelectItem>
                    <SelectItem value="completed">已完成</SelectItem>
                    <SelectItem value="cancelled">已取消</SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Tabs & Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <CardTitle>{t.investor.transactionHistory}</CardTitle>
            <div className="flex gap-1">
              <Button
                variant={activeTab === 'subscriptions' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setActiveTab('subscriptions')}
              >
                {t.investor.subscriptions} ({subscriptions.length})
              </Button>
              <Button
                variant={activeTab === 'redemptions' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setActiveTab('redemptions')}
              >
                {t.investor.redemptions} ({redemptions.length})
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {activeTab === 'subscriptions' ? (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.investor.assets}</TableHead>
                    <TableHead className="text-right">{t.common.amount}</TableHead>
                    <TableHead className="text-right">{t.investor.shares}</TableHead>
                    <TableHead className="text-right">{t.investor.price || 'NAV'}</TableHead>
                    <TableHead>{t.common.status}</TableHead>
                    <TableHead>{t.common.date}</TableHead>
                    <TableHead>{t.investor.txHash || 'TX'}</TableHead>
                    <TableHead>协议书</TableHead>
                    <TableHead className="w-16">详情</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSubscriptions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                        {t.common.noData}
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedSubscriptions.map((sub) => {
                      const status = subscriptionStatusConfig[sub.status];
                      const StatusIcon = status.icon;
                      return (
                        <TableRow key={sub.id} className="cursor-pointer hover:bg-muted/50" onClick={() => handleViewSubscription(sub)}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="h-8 w-8 bg-green-100 rounded-lg flex items-center justify-center text-green-700 font-bold text-xs">
                                {sub.assetCode.substring(0, 2)}
                              </div>
                              <div>
                                <p className="font-medium">{sub.assetCode}</p>
                                <p className="text-xs text-muted-foreground">{sub.assetName}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-medium text-green-600">
                            +{formatCurrency(sub.amount)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatNumber(sub.shares, 4)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatCurrency(sub.nav)}
                          </TableCell>
                          <TableCell>
                            <Badge className={status.color}>
                              <StatusIcon className="h-3 w-3 mr-1" />
                              {status.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {formatDateTime(sub.createdAt)}
                          </TableCell>
                          <TableCell>
                            {sub.txHash ? (
                              <span className="font-mono text-xs text-primary cursor-pointer hover:underline">
                                {sub.txHash.substring(0, 6)}...{sub.txHash.substring(sub.txHash.length - 4)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {getRecordForSubscription(sub.id) ? (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 gap-1"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setSelectedAgreement(getRecordForSubscription(sub.id));
                                }}
                              >
                                <FileText className="h-3.5 w-3.5" />
                                查看
                              </Button>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
              <DataPagination
                currentPage={pageByTab.subscriptions}
                pageSize={pageSize}
                totalItems={filteredSubscriptions.length}
                onPageChange={(page) => setPageByTab((prev) => ({ ...prev, subscriptions: page }))}
              />
            </>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.investor.assets}</TableHead>
                    <TableHead className="text-right">{t.common.amount}</TableHead>
                    <TableHead className="text-right">{t.investor.shares}</TableHead>
                    <TableHead className="text-right">{t.investor.price || 'NAV'}</TableHead>
                    <TableHead>{t.common.status}</TableHead>
                    <TableHead>{t.common.date}</TableHead>
                    <TableHead>{t.investor.txHash || 'TX'}</TableHead>
                    <TableHead className="w-16">详情</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRedemptions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        {t.common.noData}
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedRedemptions.map((redeem) => {
                      const status = redemptionStatusConfig[redeem.status];
                      const StatusIcon = status.icon;
                      return (
                        <TableRow key={redeem.id} className="cursor-pointer hover:bg-muted/50" onClick={() => handleViewRedemption(redeem)}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="h-8 w-8 bg-purple-100 rounded-lg flex items-center justify-center text-purple-700 font-bold text-xs">
                                {redeem.assetCode.substring(0, 2)}
                              </div>
                              <div>
                                <p className="font-medium">{redeem.assetCode}</p>
                                <p className="text-xs text-muted-foreground">{redeem.assetName}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-medium text-purple-600">
                            -{formatCurrency(redeem.netAmount)}
                          </TableCell>
                          <TableCell className="text-right">
                            {formatNumber(redeem.shares, 4)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {formatCurrency(redeem.nav)}
                          </TableCell>
                          <TableCell>
                            <Badge className={status.color}>
                              <StatusIcon className="h-3 w-3 mr-1" />
                              {status.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {formatDateTime(redeem.createdAt)}
                          </TableCell>
                          <TableCell>
                            {redeem.burnTxHash ? (
                              <span className="font-mono text-xs text-primary cursor-pointer hover:underline">
                                {redeem.burnTxHash.substring(0, 6)}...{redeem.burnTxHash.substring(redeem.burnTxHash.length - 4)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
              <DataPagination
                currentPage={pageByTab.redemptions}
                pageSize={pageSize}
                totalItems={filteredRedemptions.length}
                onPageChange={(page) => setPageByTab((prev) => ({ ...prev, redemptions: page }))}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selectedAgreement} onOpenChange={(open) => { if (!open) setSelectedAgreement(null); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-600" />
              认购份额协议书
            </DialogTitle>
          </DialogHeader>
          {selectedAgreement && (
            <div className="space-y-4">
              <div className="rounded-lg border bg-slate-50 p-4 text-sm leading-relaxed text-gray-600">
                <p className="font-semibold text-gray-900">{selectedAgreement.shareAgreementId}</p>
                <p className="mt-2">投资者 {selectedAgreement.investorName} 已完成 {selectedAgreement.assetName} 的认购，平台根据链上支付结果生成本认购份额协议书。</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><p className="text-gray-500">认购金额</p><p className="font-semibold">${selectedAgreement.amount.toLocaleString()}</p></div>
                <div><p className="text-gray-500">认购份额</p><p className="font-semibold">{selectedAgreement.shares.toFixed(4)} {selectedAgreement.assetCode}</p></div>
                <div><p className="text-gray-500">签署时间</p><p className="font-semibold">{selectedAgreement.signedAt}</p></div>
                <div><p className="text-gray-500">完成时间</p><p className="font-semibold">{selectedAgreement.completedAt}</p></div>
                <div><p className="text-gray-500">持牌券商</p><p className="font-semibold">{selectedAgreement.licensedInstitution}</p></div>
                <div><p className="text-gray-500">支付方式</p><p className="font-semibold">{selectedAgreement.paymentMethod === 'extension' ? '插件钱包' : '手机App钱包'}</p></div>
              </div>
              <div className="rounded-lg border p-3 text-xs font-mono text-gray-600 break-all">
                TX: {selectedAgreement.txHash}
              </div>
              <div className="rounded-lg border bg-white p-4 text-sm leading-relaxed text-gray-700 space-y-2">
                <p className="font-semibold text-gray-900">协议正文</p>
                <p>{selectedAgreement.agreementBody || '投资者确认已阅读并接受本次认购相关条款与风险披露，平台根据链上交易结果生成认购份额协议书。'}</p>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm font-semibold text-gray-900 mb-2">投资者签名</p>
                {selectedAgreement.investorSignatureDataUrl ? (
                  <img
                    src={selectedAgreement.investorSignatureDataUrl}
                    alt="投资者签名"
                    className="h-28 w-full rounded border object-contain bg-slate-50"
                  />
                ) : (
                  <div className="h-28 w-full rounded border bg-slate-50 flex items-center justify-center text-xs text-gray-400">
                    暂无签名图（历史记录）
                  </div>
                )}
                <p className="mt-2 text-xs text-gray-500">签署人：{selectedAgreement.investorSignatoryName || selectedAgreement.investorName}</p>
              </div>
              <div className="flex justify-end">
                <Button variant="outline" className="gap-2" onClick={() => printSubscriptionAgreement(selectedAgreement)}>
                  <Download className="h-4 w-4" />
                  导出 PDF（演示）
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

    </div>
  );
}

function SubscriptionsPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between">
        <div>
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-4 w-48 mt-2" />
        </div>
        <Skeleton className="h-10 w-32" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <Skeleton className="h-16 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-6">
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
