'use client';

// Subscription records page - no redemption data
import {
  ArrowUpRight,
  ArrowDownRight,
  Download,
  Search,
  Clock,
  CheckCircle2,
  XCircle,
  RefreshCw,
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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  getSubscriptions,
  formatCurrency,
  formatNumber,
  formatDateTime,
} from '@/lib/mock-data';
import {
  getRecordForSubscription,
  getSubscriptionAgreementRecords,
  toSubscription,
} from '@/lib/subscription-agreements';
import type { Subscription } from '@/types';

import { useI18n } from '@/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { DataPagination } from '@/components/common/data-pagination';
import { DocumentPreviewDialog } from '@/components/common/document-preview-dialog';
import type { DocumentPreviewData } from '@/components/common/document-preview-dialog';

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

function getStepIndex(status: string): number {
  const idx = subscriptionFlowSteps.findIndex(s => s.key === status);
  if (idx >= 0) return idx;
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
  const currentStep = getStepIndex(subscription.status);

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

export default function SubscriptionsPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const previewUrlRef = useRef<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const subData = await getSubscriptions();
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

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);

  const paginatedSubscriptions = useMemo(
    () => filteredSubscriptions.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filteredSubscriptions, currentPage],
  );

  const totalSubscribed = subscriptions
    .filter((s) => s.status === 'completed')
    .reduce((sum, s) => sum + s.amount, 0);

  const handleViewSubscription = (sub: Subscription) => {
    router.push(`/investor/subscriptions/${sub.id}`);
  };

  const generateAgreementHtml = (
    sub: Subscription,
    type: 'subscription' | 'confirmation',
    record: ReturnType<typeof getRecordForSubscription>
  ): string => {
    const isConfirmation = type === 'confirmation';
    const title = isConfirmation ? '份额确认书' : '认购协议书';
    const docId = isConfirmation
      ? (record?.shareAgreementId || `SHA-${sub.assetCode}-${sub.id}`)
      : (record?.preAgreementId || `PRE-${sub.assetCode}-${sub.id}`);
    const investorName = record?.investorName || user?.name || '投资者';
    const walletAddress = record?.walletAddress || '0x****...****';
    const txHash = record?.txHash || sub.txHash || '待确认';
    const signatoryName = record?.investorSignatoryName || investorName;
    const signedAt = record?.signedAt || sub.createdAt;
    const completedAt = record?.completedAt || sub.createdAt;

    const agreementBody = record?.agreementBody || (
      isConfirmation
        ? `投资者 ${investorName} 确认已完成 ${sub.assetName}（${sub.assetCode}）的认购，认购金额 ${sub.currency} ${sub.amount.toLocaleString()}，确认份额 ${sub.shares.toLocaleString()}。本确认书依据链上交易结果生成，用于持仓确认与合规审计。`
        : `投资者 ${investorName} 确认已充分阅读 ${sub.assetName}（${sub.assetCode}）的产品说明书、风险披露、锁仓安排及赎回规则，同意认购金额 ${sub.currency} ${sub.amount.toLocaleString()}。平台、持牌机构和管理后台对本协议进行合规留存。`
    );

    const signatureImg = record?.investorSignatureDataUrl
      ? `<img src="${record.investorSignatureDataUrl}" style="max-height:72px;max-width:100%;object-fit:contain;" />`
      : `<div style="font-size:13px;color:#6b7280;font-family:serif;">签字：${signatoryName}</div>`;

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;background:#f1f5f9;padding:16px;display:flex;justify-content:center}
.page{width:210mm;min-height:297mm;background:#fff;padding:48px;box-shadow:0 4px 6px -1px rgba(0,0,0,0.1);position:relative;margin:0 auto}
.watermark{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-30deg);font-size:64px;font-weight:bold;color:rgba(0,0,0,0.03);pointer-events:none;white-space:nowrap}
.header{text-align:center;margin-bottom:28px;border-bottom:2px solid #1e293b;padding-bottom:14px}
.header h1{font-size:20px;font-weight:bold;color:#111827}
.header .doc-id{font-size:11px;color:#6b7280;margin-top:4px}
.content{font-size:13px;line-height:1.8;color:#374151}
.content p{margin-bottom:12px;text-align:justify}
.meta-table{width:100%;border-collapse:collapse;margin:18px 0;font-size:12px}
.meta-table td{padding:7px 10px;border:1px solid #e5e7eb}
.meta-table td:first-child{background:#f9fafb;width:28%;font-weight:600;color:#4b5563}
.signature-section{margin-top:40px;display:flex;justify-content:space-between;align-items:flex-end}
.signature-box{text-align:center}
.signature-box .label{font-size:12px;font-weight:600;color:#374151;margin-bottom:6px}
.signature-box .area{width:180px;height:72px;border:1px dashed #d1d5db;border-radius:6px;display:flex;align-items:center;justify-content:center;background:#f9fafb;padding:4px}
.footer-info{margin-top:28px;padding-top:12px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;display:flex;justify-content:space-between}
</style>
</head>
<body>
<div class="page">
<div class="watermark">CONFIDENTIAL</div>
<div class="header">
<h1>${title}</h1>
<div class="doc-id">文档编号：${docId}</div>
</div>
<div class="content">
<p>${agreementBody}</p>
<table class="meta-table">
<tr><td>项目</td><td>${sub.assetName}（${sub.assetCode}）</td></tr>
<tr><td>认购金额</td><td>${sub.currency} ${sub.amount.toLocaleString()}</td></tr>
<tr><td>确认份额</td><td>${sub.shares.toLocaleString()}</td></tr>
<tr><td>净值（NAV）</td><td>${sub.nav}</td></tr>
<tr><td>钱包地址</td><td>${walletAddress}</td></tr>
<tr><td>交易哈希</td><td>${txHash}</td></tr>
<tr><td>链</td><td>${chainNames[sub.chainId] || sub.chainId}</td></tr>
</table>
</div>
<div class="signature-section">
<div class="signature-box">
<div class="label">投资者签字</div>
<div class="area">${signatureImg}</div>
<div style="font-size:11px;color:#6b7280;margin-top:6px;line-height:1.5">
签署人：${signatoryName}<br/>
签署时间：${signedAt}
</div>
</div>
<div class="signature-box">
<div class="label">持牌机构盖章</div>
<div class="area" style="font-size:12px;color:#6b7280;">电子签章</div>
<div style="font-size:11px;color:#6b7280;margin-top:6px;line-height:1.5">
${record?.licensedInstitution || '香港虚拟资产服务有限公司'}<br/>
确认时间：${completedAt}
</div>
</div>
</div>
<div class="footer-info">
<span>生成时间：${completedAt}</span>
<span>文档编号：${docId}</span>
</div>
</div>
</body>
</html>`;
  };

  const buildSubscriptionPreview = (sub: Subscription, type: 'subscription' | 'confirmation'): DocumentPreviewData => {
    const record = getRecordForSubscription(sub.id);
    const isConfirmation = type === 'confirmation';
    const name = isConfirmation ? `${sub.assetCode} 份额确认书` : `${sub.assetCode} 认购协议书`;
    const html = generateAgreementHtml(sub, type, record);
    const blob = new Blob([html], { type: 'text/html' });
    const previewUrl = URL.createObjectURL(blob);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = previewUrl;

    const hashBase = `${sub.id}-${type}-${sub.createdAt}`;
    const hash = 'Qm' + Array.from(hashBase).map(c => c.charCodeAt(0).toString(16)).join('').slice(0, 44).padEnd(44, '0');

    return {
      id: `${sub.id}-${type}`,
      name,
      typeLabel: isConfirmation ? '确认文件' : '协议文件',
      source: record?.licensedInstitution || '持牌机构',
      updatedAt: sub.createdAt,
      status: 'approved',
      statusLabel: '已归档',
      previewUrl,
      hash,
    };
  };

  if (loading) {
    return <SubscriptionsPageSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t.investor.subscriptions}</h1>
          <p className="text-muted-foreground mt-1">
            {t.investor.viewSubscriptionsRedemptions || '查看您的认购记录'}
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
            <CardDescription>待支付</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-yellow-100 rounded-lg flex items-center justify-center">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-xl font-bold">
                  {formatCurrency(subscriptions.filter(s => s.status === 'pending_payment').reduce((sum, s) => sum + s.amount, 0))}
                </p>
                <p className="text-sm text-muted-foreground">
                  {subscriptions.filter(s => s.status === 'pending_payment').length} 笔
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>进行中</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <RefreshCw className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-xl font-bold">
                  {subscriptions.filter(s => ['confirming', 'pending_mint', 'minting'].includes(s.status)).length}
                </p>
                <p className="text-sm text-muted-foreground">笔认购处理中</p>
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
                <SelectItem value="pending_payment">待支付</SelectItem>
                <SelectItem value="confirming">确认中</SelectItem>
                <SelectItem value="completed">已完成</SelectItem>
                <SelectItem value="cancelled">已取消</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle>{t.investor.subscriptions}</CardTitle>
        </CardHeader>
        <CardContent>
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
                <TableHead>协议文件</TableHead>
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
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1"
                            onClick={(event) => {
                              event.stopPropagation();
                              setPreviewDoc(buildSubscriptionPreview(sub, 'subscription'));
                              setPreviewOpen(true);
                            }}
                          >
                            <FileText className="h-3.5 w-3.5" />
                            认购协议书
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 gap-1"
                            onClick={(event) => {
                              event.stopPropagation();
                              setPreviewDoc(buildSubscriptionPreview(sub, 'confirmation'));
                              setPreviewOpen(true);
                            }}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            份额确认书
                          </Button>
                        </div>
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
            currentPage={currentPage}
            pageSize={pageSize}
            totalItems={filteredSubscriptions.length}
            onPageChange={(page) => setCurrentPage(page)}
          />
        </CardContent>
      </Card>

      <DocumentPreviewDialog
        open={previewOpen}
        onOpenChange={(open) => {
          if (!open && previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current);
            previewUrlRef.current = null;
          }
          setPreviewOpen(open);
        }}
        document={previewDoc}
      />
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
