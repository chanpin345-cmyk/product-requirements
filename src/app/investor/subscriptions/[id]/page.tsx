'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  ArrowUpFromLine,
  Loader2,
  Shield,
  Wallet,
  XCircle,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  DocumentPreviewDialog,
  type DocumentPreviewData,
} from '@/components/common/document-preview-dialog';
import type { Subscription, SubscriptionStatus } from '@/types';
import type { SubscriptionAgreementRecord } from '@/lib/subscription-agreements';

const STATUS_CONFIG: Record<SubscriptionStatus, { label: string; color: string; icon: React.ReactNode }> = {
  pending_payment: { label: '待支付', color: 'bg-yellow-100 text-yellow-800', icon: <Clock className="h-4 w-4" /> },
  confirming: { label: '支付确认中', color: 'bg-blue-100 text-blue-800', icon: <Loader2 className="h-4 w-4 animate-spin" /> },
  confirmed: { label: '支付已确认', color: 'bg-indigo-100 text-indigo-800', icon: <CheckCircle2 className="h-4 w-4" /> },
  pending_mint: { label: '等待铸造', color: 'bg-purple-100 text-purple-800', icon: <Clock className="h-4 w-4" /> },
  minting: { label: '铸造中', color: 'bg-purple-100 text-purple-800', icon: <Loader2 className="h-4 w-4 animate-spin" /> },
  completed: { label: '已完成', color: 'bg-green-100 text-green-800', icon: <CheckCircle2 className="h-4 w-4" /> },
  confirm_failed: { label: '确认失败', color: 'bg-red-100 text-red-800', icon: <XCircle className="h-4 w-4" /> },
  mint_failed: { label: '铸造失败', color: 'bg-red-100 text-red-800', icon: <XCircle className="h-4 w-4" /> },
  rejected: { label: '已驳回', color: 'bg-red-100 text-red-800', icon: <XCircle className="h-4 w-4" /> },
  cancelled: { label: '已取消', color: 'bg-gray-100 text-gray-800', icon: <XCircle className="h-4 w-4" /> },
};

const CHAIN_NAMES: Record<string, string> = {
  ethereum: 'Ethereum',
  arbitrum: 'Arbitrum',
  optimism: 'Optimism',
  base: 'Base',
  polygon: 'Polygon',
};

const MOCK_WALLETS = {
  whitelist: {
    fullAddress: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb9',
  },
  investor: {
    fullAddress: '0x1b2C3d4E5f6A7b8C9d0E1f2A3b4C5d6E7f8A9b0C',
  },
  issuer: {
    fullAddress: '0x9f8E7d6C5b4A3f2E1d0C9b8A7f6E5d4C3b2A1f0E',
  },
};

const FLOW_STEPS: SubscriptionStatus[] = ['pending_payment', 'confirming', 'confirmed', 'completed'];

export default function SubscriptionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const mockSub: Subscription = {
        id: String(params.id),
        investorId: 'inv-001',
        assetId: 'p1',
        assetCode: 'MMF-USD',
        assetName: '货币市场基金 USD',
        status: params.id === 'sub-2' ? 'confirming' : 'completed',
        amount: 50000,
        currency: 'USD',
        nav: 1.0234,
        shares: 48857,
        chainId: 'ethereum',
        txHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        paymentTxHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        paymentTxTime: '2026-04-25T10:32:14Z',
        mintTxHash: '0xfedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321',
        mintTxTime: '2026-04-25T10:34:47Z',
        quoteId: 'QT-2026APR25',
        quoteExpiresAt: '2026-04-25T11:30:00Z',
        createdAt: '2026-04-25T10:30:00Z',
        updatedAt: '2026-04-25T10:35:00Z',
      };

      setSubscription(mockSub);
      setLoading(false);
    }, 500);

    return () => window.clearTimeout(timer);
  }, [params.id]);

  const copyToClipboard = (text: string) => {
    void navigator.clipboard.writeText(text);
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!subscription) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">未找到该认购记录</p>
        <Button variant="outline" onClick={() => router.back()}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          返回
        </Button>
      </div>
    );
  }

  const statusConfig = STATUS_CONFIG[subscription.status];
  const isCompleted = subscription.status === 'completed';
  const subscriptionAgreementRecord: SubscriptionAgreementRecord = {
    id: `agreement-${subscription.id}`,
    subscriptionId: subscription.id,
    assetId: subscription.assetId,
    assetName: subscription.assetName,
    assetCode: subscription.assetCode,
    investorId: subscription.investorId,
    investorName: '周悦宁',
    investorType: '合格投资者',
    walletAddress: MOCK_WALLETS.investor.fullAddress,
    chainId: subscription.chainId,
    amount: subscription.amount,
    currency: subscription.currency,
    nav: subscription.nav,
    shares: subscription.shares,
    txHash: subscription.txHash || '-',
    signedAt: new Date(subscription.createdAt).toLocaleString('zh-CN'),
    completedAt: new Date(subscription.updatedAt).toLocaleString('zh-CN'),
    preAgreementId: `PRE-${subscription.assetCode}-${subscription.id}`,
    shareAgreementId: `SHA-${subscription.assetCode}-${subscription.id}`,
    agreementBody:
      '投资者确认已充分阅读产品说明书、风险披露、锁仓安排及赎回规则，同意平台、持牌机构和管理后台对本协议进行合规留存，并接受链上交易结果作为份额确认依据。',
    investorSignatureDataUrl: '',
    investorSignatoryName: '周悦宁',
    paymentMethod: 'extension',
    licensedInstitution: '香港虚拟资产服务有限公司',
    adminVisible: true,
  };

  const documents: Array<{
    name: '认购协议书' | '份额确认书';
    type: 'subscription' | 'confirmation';
    status: string;
    canView: boolean;
  }> = [
    { name: '认购协议书', type: 'subscription', status: isCompleted ? '已生成' : '待生成', canView: isCompleted },
    { name: '份额确认书', type: 'confirmation', status: isCompleted ? '已生成' : '待生成', canView: isCompleted },
  ];

  const generateAgreementHtml = (
    sub: Subscription,
    type: 'subscription' | 'confirmation',
    record: SubscriptionAgreementRecord
  ): string => {
    const isConfirmation = type === 'confirmation';
    const title = isConfirmation ? '份额确认书' : '认购协议书';
    const docId = isConfirmation ? record.shareAgreementId : record.preAgreementId;

    const signatureImg = record.investorSignatureDataUrl
      ? `<img src="${record.investorSignatureDataUrl}" style="max-height:72px;max-width:100%;object-fit:contain;" />`
      : `<div style="font-size:13px;color:#6b7280;font-family:serif;">签字：${record.investorSignatoryName || record.investorName}</div>`;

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
<p>${record.agreementBody}</p>
<table class="meta-table">
<tr><td>项目</td><td>${record.assetName}（${record.assetCode}）</td></tr>
<tr><td>认购金额</td><td>${record.currency} ${record.amount.toLocaleString()}</td></tr>
<tr><td>确认份额</td><td>${record.shares.toLocaleString()}</td></tr>
<tr><td>净值（NAV）</td><td>${record.nav}</td></tr>
<tr><td>钱包地址</td><td>${record.walletAddress}</td></tr>
<tr><td>交易哈希</td><td>${record.txHash}</td></tr>
<tr><td>链</td><td>${CHAIN_NAMES[record.chainId] || record.chainId}</td></tr>
</table>
</div>
<div class="signature-section">
<div class="signature-box">
<div class="label">投资者签字</div>
<div class="area">${signatureImg}</div>
<div style="font-size:11px;color:#6b7280;margin-top:6px;line-height:1.5">
签署人：${record.investorSignatoryName || record.investorName}<br/>
签署时间：${record.signedAt}
</div>
</div>
<div class="signature-box">
<div class="label">持牌机构盖章</div>
<div class="area" style="font-size:12px;color:#6b7280;">电子签章</div>
<div style="font-size:11px;color:#6b7280;margin-top:6px;line-height:1.5">
${record.licensedInstitution}<br/>
确认时间：${record.completedAt}
</div>
</div>
</div>
<div class="footer-info">
<span>生成时间：${record.completedAt}</span>
<span>文档编号：${docId}</span>
</div>
</div>
</body>
</html>`;
  };

  const handleViewDocument = (type: 'subscription' | 'confirmation') => {
    const html = generateAgreementHtml(subscription, type, subscriptionAgreementRecord);
    const blob = new Blob([html], { type: 'text/html' });
    const previewUrl = URL.createObjectURL(blob);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = previewUrl;
    const name = type === 'confirmation' ? `${subscriptionAgreementRecord.assetCode} 份额确认书` : `${subscriptionAgreementRecord.assetCode} 认购协议书`;
    const hashBase = `${subscriptionAgreementRecord.id}-${type}-${subscriptionAgreementRecord.completedAt}`;
    const hash = 'Qm' + Array.from(hashBase).map(c => c.charCodeAt(0).toString(16)).join('').slice(0, 44).padEnd(44, '0');
    setPreviewDoc({
      id: `${subscriptionAgreementRecord.id}-${type}`,
      name,
      typeLabel: type === 'confirmation' ? '确认文件' : '协议文件',
      source: subscriptionAgreementRecord.licensedInstitution,
      updatedAt: subscriptionAgreementRecord.completedAt,
      status: 'approved',
      statusLabel: '已归档',
      previewUrl,
      hash,
    });
    setPreviewOpen(true);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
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

      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="mr-1 h-4 w-4" />
          返回
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">认购详情</h1>
          <p className="mt-1 text-muted-foreground">订单号：{subscription.id}</p>
        </div>
        <Badge className={statusConfig.color}>
          {statusConfig.icon}
          <span className="ml-1">{statusConfig.label}</span>
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">认购进度</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            {FLOW_STEPS.map((step, index) => {
              const config = STATUS_CONFIG[step];
              const isActive = subscription.status === step;
              const isDone = FLOW_STEPS.indexOf(subscription.status) > index;

              return (
                <div key={step} className="flex flex-1 items-center gap-2">
                  <div
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${
                      isDone ? 'bg-green-100 text-green-800' : isActive ? config.color : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : config.icon}
                    {config.label}
                  </div>
                  {index < FLOW_STEPS.length - 1 && (
                    <div className={`h-0.5 flex-1 ${isDone ? 'bg-green-300' : 'bg-muted'}`} />
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">产品信息</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <InfoRow label="产品名称" value={subscription.assetName} />
          <InfoRow label="产品代码" value={subscription.assetCode} valueClassName="font-mono" />
          <Separator />
          <InfoRow label="认购金额" value={`$${subscription.amount.toLocaleString()}`} valueClassName="text-lg font-semibold" />
          <InfoRow label="认购净值 (NAV)" value={`$${subscription.nav.toFixed(4)}`} />
          <InfoRow label="获得份额" value={`${subscription.shares.toLocaleString()} 份`} valueClassName="font-semibold" />
          <InfoRow label="币种" value={subscription.currency} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wallet className="h-4 w-4" />
            钱包与合约信息
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <WalletCard
            icon={<Shield className="h-4 w-4 text-blue-600" />}
            title="RWA产品白名单合约"
            badge="白名单"
            description="仅白名单内的地址可持有该RWA代币，确保合规性"
            address={MOCK_WALLETS.whitelist.fullAddress}
            meta={`链：${CHAIN_NAMES[subscription.chainId]} | 合约类型：ERC-1400 白名单模块`}
            tone="blue"
            onCopy={copyToClipboard}
          />
          <WalletCard
            icon={<Wallet className="h-4 w-4 text-green-600" />}
            title="投资者支付钱包"
            badge="付款方"
            description="投资者用于支付稳定币的钱包地址"
            address={MOCK_WALLETS.investor.fullAddress}
            meta={`链：${CHAIN_NAMES[subscription.chainId]} | 支付代币：USDC | KYC状态：已认证`}
            tone="green"
            onCopy={copyToClipboard}
          />
          <WalletCard
            icon={<Building2 className="h-4 w-4 text-purple-600" />}
            title="项目方发行管理合约"
            badge="收款方"
            description="投资者支付的稳定币将转入此管理合约，由合约控制空投与释放"
            address={MOCK_WALLETS.issuer.fullAddress}
            meta={`链：${CHAIN_NAMES[subscription.chainId]} | 合约类型：发行管理合约 | 多签控制：3/5`}
            tone="purple"
            onCopy={copyToClipboard}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">链上交易信息</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <InfoRow label="部署链" value={CHAIN_NAMES[subscription.chainId] || subscription.chainId} />

          {/* 认购资金转出交易 */}
          {subscription.paymentTxHash && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-800 dark:bg-blue-950/20">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ArrowUpFromLine className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-medium">认购资金转出交易</span>
                </div>
                <Badge variant="outline" className="border-blue-300 text-xs text-blue-700">资金转出</Badge>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="shrink-0 text-xs text-muted-foreground">交易哈希</span>
                  <div className="flex min-w-0 items-center gap-2">
                    <code className="max-w-[260px] truncate rounded border bg-background px-2 py-1 font-mono text-xs">{subscription.paymentTxHash}</code>
                    <Button variant="ghost" size="sm" className="h-7 w-7 shrink-0 p-0" onClick={() => copyToClipboard(subscription.paymentTxHash!)}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 w-7 shrink-0 p-0" asChild>
                      <a href={`https://etherscan.io/tx/${subscription.paymentTxHash}`} target="_blank" rel="noopener noreferrer" title="在 Etherscan 查看">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="shrink-0 text-xs text-muted-foreground">交易时间</span>
                  <span className="text-xs font-medium">
                    {subscription.paymentTxTime ? new Date(subscription.paymentTxTime).toLocaleString('zh-CN') : '待确认'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* RWA 代币到账交易 */}
          {subscription.mintTxHash && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-800 dark:bg-emerald-950/20">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Coins className="h-4 w-4 text-emerald-600" />
                  <span className="text-sm font-medium">RWA 代币到账交易</span>
                </div>
                <Badge variant="outline" className="border-emerald-300 text-xs text-emerald-700">代币到账</Badge>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="shrink-0 text-xs text-muted-foreground">交易哈希</span>
                  <div className="flex min-w-0 items-center gap-2">
                    <code className="max-w-[260px] truncate rounded border bg-background px-2 py-1 font-mono text-xs">{subscription.mintTxHash}</code>
                    <Button variant="ghost" size="sm" className="h-7 w-7 shrink-0 p-0" onClick={() => copyToClipboard(subscription.mintTxHash!)}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 w-7 shrink-0 p-0" asChild>
                      <a href={`https://etherscan.io/tx/${subscription.mintTxHash}`} target="_blank" rel="noopener noreferrer" title="在 Etherscan 查看">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="shrink-0 text-xs text-muted-foreground">交易时间</span>
                  <span className="text-xs font-medium">
                    {subscription.mintTxTime ? new Date(subscription.mintTxTime).toLocaleString('zh-CN') : '待确认'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">相关文档</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {documents.map((doc) => (
              <button
                key={doc.name}
                type="button"
                disabled={!doc.canView}
                className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left ${
                  doc.canView ? 'bg-background hover:bg-muted/50' : 'cursor-not-allowed bg-muted/30'
                }`}
                onClick={() => handleViewDocument(doc.type)}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                      doc.canView ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    <FileText className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-sm font-medium">{doc.name}</span>
                    <p className="text-xs text-muted-foreground">{doc.canView ? '点击查看文档内容' : '认购完成后自动生成'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={doc.canView ? 'default' : 'secondary'} className="text-xs">
                    {doc.status}
                  </Badge>
                  {doc.canView && (
                    <span className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground">
                      <Eye className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function InfoRow({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: React.ReactNode;
  valueClassName?: string;
}) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className={valueClassName}>{value}</span>
    </div>
  );
}

function WalletCard({
  icon,
  title,
  badge,
  description,
  address,
  meta,
  tone,
  onCopy,
}: {
  icon: React.ReactNode;
  title: string;
  badge: string;
  description: string;
  address: string;
  meta: string;
  tone: 'blue' | 'green' | 'purple';
  onCopy: (value: string) => void;
}) {
  const toneClasses = {
    blue: 'border-blue-200 bg-blue-50/50 dark:border-blue-800 dark:bg-blue-950/20 border-blue-300 text-blue-700',
    green: 'border-green-200 bg-green-50/50 dark:border-green-800 dark:bg-green-950/20 border-green-300 text-green-700',
    purple: 'border-purple-200 bg-purple-50/50 dark:border-purple-800 dark:bg-purple-950/20 border-purple-300 text-purple-700',
  }[tone];

  return (
    <div className={`rounded-lg border p-4 ${toneClasses}`}>
      <div className="mb-2 flex items-center gap-2">
        {icon}
        <span className="text-sm font-medium text-foreground">{title}</span>
        <Badge variant="outline" className="text-xs">
          {badge}
        </Badge>
      </div>
      <p className="mb-2 text-xs text-muted-foreground">{description}</p>
      <div className="flex items-center gap-2">
        <code className="rounded border bg-background px-2 py-1 font-mono text-xs text-foreground">{address}</code>
        <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => onCopy(address)}>
          <Copy className="h-3 w-3" />
        </Button>
        <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
          <ExternalLink className="h-3 w-3" />
        </Button>
      </div>
      <div className="mt-1 text-xs text-muted-foreground">{meta}</div>
    </div>
  );
}
