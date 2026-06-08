'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  ArrowLeft,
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
  const [viewingDoc, setViewingDoc] = useState<string | null>(null);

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

  const documents = [
    {
      name: '赎回确认书',
      status: isCompleted ? '已生成' : '待生成',
      canView: isCompleted,
      content: '本确认书证明投资者已成功赎回「货币市场基金 USD」20,000 份，赎回净值 1.0256，总金额 USD 20,512.00，手续费 USD 102.56，净到账 USD 20,409.44。代币已在 Ethereum 链上销毁。',
    },
    {
      name: '代币销毁凭证',
      status: isCompleted ? '已生成' : '待生成',
      canView: isCompleted,
      content: '代币销毁凭证确认：已在 Ethereum 链上成功销毁 20,000 份 RWA 代币。销毁交易哈希：0xabcdef1234567890...，区块确认数：32。代币已从白名单合约中移除。',
    },
    {
      name: '资金到账证明',
      status: isCompleted ? '已生成' : '待生成',
      canView: isCompleted,
      content: '资金到账证明：已将 USD 20,409.44（扣除手续费 USD 102.56 后净额）通过 USDC 转入投资者钱包 0x1b2C...4dE5。支付交易哈希：0x9876543210fedcba...，转账确认数：12。',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Document Viewer Modal */}
      {viewingDoc && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setViewingDoc(null)}>
          <div className="bg-background rounded-lg max-w-2xl w-full max-h-[80vh] overflow-auto p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">{viewingDoc}</h2>
              <Button variant="ghost" size="sm" onClick={() => setViewingDoc(null)}>关闭</Button>
            </div>
            <Separator className="mb-4" />
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-sm leading-relaxed">{documents.find(d => d.name === viewingDoc)?.content}</p>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>生成时间：{new Date(redemption.updatedAt).toLocaleString('zh-CN')}</span>
                <span>文档编号：DOC-{redemption.id}-{Date.now().toString(36).toUpperCase()}</span>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="gap-1">
                  <FileText className="h-3.5 w-3.5" />下载PDF
                </Button>
                <Button variant="outline" size="sm" className="gap-1">
                  <ExternalLink className="h-3.5 w-3.5" />链上验证
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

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
        <CardContent className="space-y-3">
          <div className="flex justify-between">
            <span className="text-muted-foreground">部署链</span>
            <span>{CHAIN_NAMES[redemption.chainId] || redemption.chainId}</span>
          </div>
          {redemption.burnTxHash && (
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">代币销毁交易</span>
              <div className="flex items-center gap-2">
                <code className="text-xs bg-muted px-2 py-1 rounded font-mono max-w-[280px] truncate">
                  {redemption.burnTxHash}
                </code>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => copyToClipboard(redemption.burnTxHash!)}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0" title="在 Etherscan 查看">
                  <a href={`https://etherscan.io/tx/${redemption.burnTxHash}`} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>
            </div>
          )}
          {redemption.payoutTxHash && (
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">资金支付交易</span>
              <div className="flex items-center gap-2">
                <code className="text-xs bg-muted px-2 py-1 rounded font-mono max-w-[280px] truncate">
                  {redemption.payoutTxHash}
                </code>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => copyToClipboard(redemption.payoutTxHash!)}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0" title="在 Etherscan 查看">
                  <a href={`https://etherscan.io/tx/${redemption.payoutTxHash}`} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Time Info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">时间记录</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between">
            <span className="text-muted-foreground">创建时间</span>
            <span>{new Date(redemption.createdAt).toLocaleString('zh-CN')}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">更新时间</span>
            <span>{new Date(redemption.updatedAt).toLocaleString('zh-CN')}</span>
          </div>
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
                onClick={() => doc.canView && setViewingDoc(doc.name)}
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
