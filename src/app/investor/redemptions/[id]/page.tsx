'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  ArrowLeft,
  ArrowDownToLine,
  CheckCircle2,
  Clock,
  Loader2,
  XCircle,
  ExternalLink,
  Copy,
  FileText,
  Wallet,
  Shield,
  Building2,
  Eye,
  Flame,
} from 'lucide-react';
import { DocumentPreviewDialog } from '@/components/common/document-preview-dialog';
import type { DocumentPreviewData } from '@/components/common/document-preview-dialog';
import type { Redemption, RedemptionStatus } from '@/types';

const STATUS_CONFIG: Record<RedemptionStatus, { label: string; color: string; icon: React.ReactNode }> = {
  pending_review: { label: '待审核', color: 'bg-yellow-100 text-yellow-800', icon: <Clock className="h-4 w-4" /> },
  burning: { label: '代币销毁中', color: 'bg-orange-100 text-orange-800', icon: <Flame className="h-4 w-4" /> },
  payout_pending: { label: '等待支付', color: 'bg-blue-100 text-blue-800', icon: <Clock className="h-4 w-4" /> },
  paying: { label: '支付处理中', color: 'bg-indigo-100 text-indigo-800', icon: <Loader2 className="h-4 w-4 animate-spin" /> },
  completed: { label: '已完成', color: 'bg-green-100 text-green-800', icon: <CheckCircle2 className="h-4 w-4" /> },
  burn_failed: { label: '销毁失败', color: 'bg-red-100 text-red-800', icon: <XCircle className="h-4 w-4" /> },
  payout_failed: { label: '支付失败', color: 'bg-red-100 text-red-800', icon: <XCircle className="h-4 w-4" /> },
  rejected: { label: '已拒绝', color: 'bg-red-100 text-red-800', icon: <XCircle className="h-4 w-4" /> },
  cancelled: { label: '已取消', color: 'bg-gray-100 text-gray-800', icon: <XCircle className="h-4 w-4" /> },
};

const CHAIN_NAMES: Record<string, string> = {
  ethereum: 'Ethereum',
  polygon: 'Polygon',
  bsc: 'BNB Chain',
  arbitrum: 'Arbitrum',
  optimism: 'Optimism',
  avalanche: 'Avalanche',
};

const MOCK_WALLETS = {
  whitelist: {
    fullAddress: '0x7a3B4c5D6e7F8a9B0c1D2e3F4a5B6c7D8e9F2a3B',
    label: 'RWA产品白名单合约',
  },
  investor: {
    fullAddress: '0x1b2C3d4E5f6A7b8C9d0E1f2A3b4C5d6E7f8A9b0C',
    label: '投资者接收钱包',
  },
  issuer: {
    fullAddress: '0x8f9A0b1C2d3E4f5A6b7C8d9E0f1A2b3C4d5E6f7A',
    label: '项目方发行管理合约',
  },
};

export default function RedemptionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [redemption, setRedemption] = useState<Redemption | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewDoc, setPreviewDoc] = useState<DocumentPreviewData | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    setTimeout(() => {
      const mockRedemption: Redemption = {
        id: params.id as string,
        investorId: 'inv-001',
        assetId: 'p1',
        assetCode: 'MMF-USD',
        assetName: '货币市场基金 USD',
        status: (params.id === 'red-2' ? 'burning' : 'completed') as RedemptionStatus,
        shares: 20000,
        nav: 1.0256,
        grossAmount: 20512,
        fee: 102.56,
        netAmount: 20409.44,
        currency: 'USD',
        chainId: 'ethereum',
        burnTxHash: '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
        payoutTxHash: '0x9876543210fedcba9876543210fedcba9876543210fedcba9876543210fedcba',
        burnTxTime: '2026-04-26T09:42:17Z',
        payoutTxTime: '2026-04-26T10:03:51Z',
        createdAt: '2026-04-26T09:00:00Z',
        updatedAt: '2026-04-26T10:15:00Z',
      };
      setRedemption(mockRedemption);
      setLoading(false);
    }, 500);
  }, [params.id]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!redemption) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <p className="text-muted-foreground">未找到该赎回记录</p>
        <Button variant="outline" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4 mr-2" />返回
        </Button>
      </div>
    );
  }

  const statusConfig = STATUS_CONFIG[redemption.status];
  const isCompleted = redemption.status === 'completed';

  const generateRedemptionHtml = (docName: string) => {
    const isConfirmation = docName === '赎回确认书';
    const title = isConfirmation ? '赎回确认书' : '资金到账证明';
    const docId = isConfirmation
      ? `RED-${redemption.assetCode}-${redemption.id}`
      : `PAY-${redemption.assetCode}-${redemption.id}`;
    
    const content = isConfirmation
      ? `投资者 周悦宁 确认已完成 ${redemption.assetName}（${redemption.assetCode}）的赎回。本确认书依据链上交易结果生成，用于赎回确认与合规审计。`
      : `资金到账证明：已将 ${redemption.currency} ${redemption.netAmount.toLocaleString()}（扣除手续费 ${redemption.currency} ${redemption.fee.toFixed(2)} 后净额）通过 USDC 转入投资者钱包。本证明依据链上支付交易结果生成。`;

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
<p>${content}</p>
<table class="meta-table">
<tr><td>项目</td><td>${redemption.assetName}（${redemption.assetCode}）</td></tr>
<tr><td>赎回份额</td><td>${redemption.shares.toLocaleString()} 份</td></tr>
<tr><td>赎回净值（NAV）</td><td>${redemption.nav}</td></tr>
<tr><td>总金额</td><td>${redemption.currency} ${redemption.grossAmount.toLocaleString()}</td></tr>
<tr><td>手续费</td><td>${redemption.currency} ${redemption.fee.toFixed(2)}</td></tr>
<tr><td>净到账金额</td><td>${redemption.currency} ${redemption.netAmount.toLocaleString()}</td></tr>
${isConfirmation ? `<tr><td>销毁交易哈希</td><td>${redemption.burnTxHash || '待确认'}</td></tr>` : `<tr><td>支付交易哈希</td><td>${redemption.payoutTxHash || '待确认'}</td></tr>`}
<tr><td>链</td><td>${CHAIN_NAMES[redemption.chainId] || redemption.chainId}</td></tr>
</table>
</div>
<div class="signature-section">
<div class="signature-box">
<div class="label">投资者签字</div>
<div class="area" style="font-size:13px;color:#6b7280;font-family:serif;">签字：周悦宁</div>
<div style="font-size:11px;color:#6b7280;margin-top:6px;line-height:1.5">
签署人：周悦宁<br/>
签署时间：${new Date(redemption.updatedAt).toLocaleString('zh-CN')}
</div>
</div>
<div class="signature-box">
<div class="label">持牌机构盖章</div>
<div class="area" style="font-size:12px;color:#6b7280;">电子签章</div>
<div style="font-size:11px;color:#6b7280;margin-top:6px;line-height:1.5">
星海证券（Starrysea Securities）<br/>
确认时间：${new Date(redemption.updatedAt).toLocaleString('zh-CN')}
</div>
</div>
</div>
<div class="footer-info">
<span>生成时间：${new Date(redemption.updatedAt).toLocaleString('zh-CN')}</span>
<span>文档编号：${docId}</span>
</div>
</div>
</body>
</html>`;
  };

  const handleViewDocument = (docName: string) => {
    const html = generateRedemptionHtml(docName);
    const blob = new Blob([html], { type: 'text/html' });
    const previewUrl = URL.createObjectURL(blob);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = previewUrl;

    const isConfirmation = docName === '赎回确认书';
    const hashBase = `${redemption.id}-${docName}-${redemption.updatedAt}`;
    const hash = 'Qm' + Array.from(hashBase).map(c => c.charCodeAt(0).toString(16)).join('').slice(0, 44).padEnd(44, '0');
    setPreviewDoc({
      id: `${redemption.id}-${docName}`,
      name: `${redemption.assetCode} ${docName}`,
      typeLabel: isConfirmation ? '确认文件' : '证明文件',
      source: '星海证券（Starrysea Securities）',
      updatedAt: new Date(redemption.updatedAt).toLocaleString('zh-CN'),
      status: 'approved',
      statusLabel: '已归档',
      previewUrl,
      hash,
    });
    setPreviewOpen(true);
  };

  const documents = [
    {
      name: '赎回确认书',
      status: isCompleted ? '已生成' : '待生成',
      canView: isCompleted,
      content: '本确认书证明投资者已成功赎回「货币市场基金 USD」20,000 份，赎回净值 1.0256，总金额 USD 20,512.00，手续费 USD 102.56，净到账 USD 20,409.44。代币已在 Ethereum 链上销毁。',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <DocumentPreviewDialog
        open={previewOpen}
        onOpenChange={(open) => {
          setPreviewOpen(open);
          if (!open && previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current);
            previewUrlRef.current = null;
          }
        }}
        document={previewDoc}
        description="查看该文件的详细内容与历史版本。"
      />

      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4 mr-1" />返回
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">赎回详情</h1>
          <p className="text-muted-foreground mt-1">订单号：{redemption.id}</p>
        </div>
        <Badge className={statusConfig.color}>
          {statusConfig.icon}
          <span className="ml-1">{statusConfig.label}</span>
        </Badge>
      </div>

      {/* Timeline */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">赎回进度</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            {(['pending_review', 'burning', 'payout_pending', 'completed'] as RedemptionStatus[]).map((s, i) => {
              const config = STATUS_CONFIG[s];
              const isActive = redemption.status === s;
              const isDone = ['pending_review', 'burning', 'payout_pending', 'completed'].indexOf(redemption.status) > i;
              return (
                <div key={s} className="flex items-center gap-2 flex-1">
                  <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${
                    isDone ? 'bg-green-100 text-green-800' : isActive ? config.color : 'bg-muted text-muted-foreground'
                  }`}>
                    {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : config.icon}
                    {config.label}
                  </div>
                  {i < 3 && <div className={`flex-1 h-0.5 ${isDone ? 'bg-green-300' : 'bg-muted'}`} />}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Redemption Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">赎回信息</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between">
            <span className="text-muted-foreground">产品名称</span>
            <span className="font-medium">{redemption.assetName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">产品代码</span>
            <span className="font-mono">{redemption.assetCode}</span>
          </div>
          <Separator />
          <div className="flex justify-between">
            <span className="text-muted-foreground">赎回份额</span>
            <span className="font-semibold">{redemption.shares.toLocaleString()} 份</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">赎回净值 (NAV)</span>
            <span>${redemption.nav.toFixed(4)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">总金额</span>
            <span>${redemption.grossAmount.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">手续费 (0.5%)</span>
            <span className="text-red-600">-${redemption.fee.toFixed(2)}</span>
          </div>
          <Separator />
          <div className="flex justify-between">
            <span className="text-muted-foreground font-medium">净到账金额</span>
            <span className="font-semibold text-lg text-green-600">${redemption.netAmount.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">币种</span>
            <span>{redemption.currency}</span>
          </div>
        </CardContent>
      </Card>

      {/* Wallet Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Wallet className="h-4 w-4" />
            钱包与合约信息
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Whitelist Contract */}
          <div className="rounded-lg border border-blue-200 bg-blue-50/50 dark:border-blue-800 dark:bg-blue-950/20 p-4">
            <div className="flex items-center gap-2 mb-2">
              <Shield className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-sm">RWA产品白名单合约</span>
              <Badge variant="outline" className="text-xs border-blue-300 text-blue-700">白名单</Badge>
            </div>
            <p className="text-xs text-muted-foreground mb-2">赎回后代币从此合约中销毁，移除持有权限</p>
            <div className="flex items-center gap-2">
              <code className="text-xs bg-background px-2 py-1 rounded font-mono border">
                {MOCK_WALLETS.whitelist.fullAddress}
              </code>
              <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => copyToClipboard(MOCK_WALLETS.whitelist.fullAddress)}>
                <Copy className="h-3 w-3" />
              </Button>
              <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                <ExternalLink className="h-3 w-3" />
              </Button>
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              链：{CHAIN_NAMES[redemption.chainId]} | 操作：代币销毁
            </div>
          </div>

          {/* Issuer Management Contract */}
          <div className="rounded-lg border border-purple-200 bg-purple-50/50 dark:border-purple-800 dark:bg-purple-950/20 p-4">
            <div className="flex items-center gap-2 mb-2">
              <Building2 className="h-4 w-4 text-purple-600" />
              <span className="font-medium text-sm">项目方发行管理合约</span>
              <Badge variant="outline" className="text-xs border-purple-300 text-purple-700">付款方</Badge>
            </div>
            <p className="text-xs text-muted-foreground mb-2">赎回资金从管理合约中转出，通过 USDC 支付给投资者</p>
            <div className="flex items-center gap-2">
              <code className="text-xs bg-background px-2 py-1 rounded font-mono border">
                {MOCK_WALLETS.issuer.fullAddress}
              </code>
              <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => copyToClipboard(MOCK_WALLETS.issuer.fullAddress)}>
                <Copy className="h-3 w-3" />
              </Button>
              <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                <ExternalLink className="h-3 w-3" />
              </Button>
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              链：{CHAIN_NAMES[redemption.chainId]} | 支付代币：USDC | 多签控制：3/5
            </div>
          </div>

          {/* Investor Receiving Wallet */}
          <div className="rounded-lg border border-green-200 bg-green-50/50 dark:border-green-800 dark:bg-green-950/20 p-4">
            <div className="flex items-center gap-2 mb-2">
              <Wallet className="h-4 w-4 text-green-600" />
              <span className="font-medium text-sm">投资者接收钱包</span>
              <Badge variant="outline" className="text-xs border-green-300 text-green-700">收款方</Badge>
            </div>
            <p className="text-xs text-muted-foreground mb-2">赎回资金将转入此钱包地址</p>
            <div className="flex items-center gap-2">
              <code className="text-xs bg-background px-2 py-1 rounded font-mono border">
                {MOCK_WALLETS.investor.fullAddress}
              </code>
              <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => copyToClipboard(MOCK_WALLETS.investor.fullAddress)}>
                <Copy className="h-3 w-3" />
              </Button>
              <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                <ExternalLink className="h-3 w-3" />
              </Button>
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              链：{CHAIN_NAMES[redemption.chainId]} | 接收代币：USDC | KYC状态：已认证
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Chain & Transaction */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">链上交易信息</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-between">
            <span className="text-muted-foreground">部署链</span>
            <span>{CHAIN_NAMES[redemption.chainId] || redemption.chainId}</span>
          </div>

          {/* RWA 代币转出（销毁）交易 */}
          {redemption.burnTxHash && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20 p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-amber-600" />
                  <span className="font-medium text-sm">RWA 代币转出（销毁）交易</span>
                </div>
                <Badge variant="outline" className="text-xs border-amber-300 text-amber-700">代币销毁</Badge>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground shrink-0">交易哈希</span>
                  <div className="flex items-center gap-2 min-w-0">
                    <code className="text-xs bg-background px-2 py-1 rounded font-mono border max-w-[260px] truncate">
                      {redemption.burnTxHash}
                    </code>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0 shrink-0" onClick={() => copyToClipboard(redemption.burnTxHash!)}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0 shrink-0" title="在 Etherscan 查看">
                      <a href={`https://etherscan.io/tx/${redemption.burnTxHash}`} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground shrink-0">交易时间</span>
                  <span className="text-xs font-medium">
                    {redemption.burnTxTime ? new Date(redemption.burnTxTime).toLocaleString('zh-CN') : '待确认'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 赎回资金到账交易 */}
          {redemption.payoutTxHash && (
            <div className="rounded-lg border border-green-200 bg-green-50/50 dark:border-green-800 dark:bg-green-950/20 p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <ArrowDownToLine className="h-4 w-4 text-green-600" />
                  <span className="font-medium text-sm">赎回资金到账交易</span>
                </div>
                <Badge variant="outline" className="text-xs border-green-300 text-green-700">资金到账</Badge>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground shrink-0">交易哈希</span>
                  <div className="flex items-center gap-2 min-w-0">
                    <code className="text-xs bg-background px-2 py-1 rounded font-mono border max-w-[260px] truncate">
                      {redemption.payoutTxHash}
                    </code>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0 shrink-0" onClick={() => copyToClipboard(redemption.payoutTxHash!)}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0 shrink-0" title="在 Etherscan 查看">
                      <a href={`https://etherscan.io/tx/${redemption.payoutTxHash}`} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground shrink-0">交易时间</span>
                  <span className="text-xs font-medium">
                    {redemption.payoutTxTime ? new Date(redemption.payoutTxTime).toLocaleString('zh-CN') : '待确认'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Documents */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">相关文档</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {documents.map((doc) => (
              <div
                key={doc.name}
                className={`flex items-center justify-between py-3 px-4 rounded-lg border ${
                  doc.canView ? 'bg-background hover:bg-muted/50 cursor-pointer' : 'bg-muted/30'
                }`}
                onClick={() => doc.canView && handleViewDocument(doc.name)}
              >
                <div className="flex items-center gap-3">
                  <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${
                    doc.canView ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                  }`}>
                    <FileText className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-sm font-medium">{doc.name}</span>
                    <p className="text-xs text-muted-foreground">
                      {doc.canView ? '点击查看文档内容' : '赎回完成后自动生成'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={doc.canView ? 'default' : 'secondary'} className="text-xs">
                    {doc.status}
                  </Badge>
                  {doc.canView && (
                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                      <Eye className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
