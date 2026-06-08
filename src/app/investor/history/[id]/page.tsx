'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  ArrowLeft, 
  CheckCircle, 
  Clock, 
  XCircle, 
  Wallet,
  Hash,
  Coins,
  Calendar,
  ExternalLink,
  AlertCircle,
  FileText
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

interface WhitelistWallet {
  id: string;
  address: string;
  chain: string;
  chainName: string;
  status: 'verified' | 'pending';
}

interface Transaction {
  id: string;
  fundName: string;
  ticker: string;
  type: 'subscribe' | 'redeem' | 'dividend';
  amount: number;
  shares?: number;
  nav: number;
  date: string;
  time: string;
  status: 'pending' | 'confirmed' | 'failed';
  txHash?: string;
  wallet: WhitelistWallet;
}

const mockTransactions: Transaction[] = [
  { id: '1', fundName: 'Global Money Market Fund', ticker: 'ybGMMF', type: 'subscribe', amount: 10000, shares: 1000, nav: 10.00, date: '2024-03-15', time: '14:32:18', status: 'confirmed', txHash: '0x7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b', wallet: { id: 'wallet_1', address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F', chain: 'ethereum', chainName: 'Ethereum', status: 'verified' } },
  { id: '2', fundName: 'Global Money Market Fund', ticker: 'ybGMMF', type: 'dividend', amount: 125.50, shares: 0, nav: 0, date: '2024-03-01', time: '00:00:00', status: 'confirmed', wallet: { id: 'wallet_1', address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F', chain: 'ethereum', chainName: 'Ethereum', status: 'verified' } },
  { id: '3', fundName: 'Global Money Market Fund', ticker: 'ybGMMF', type: 'redeem', amount: 5000, shares: 500, nav: 10.00, date: '2024-03-20', time: '09:15:42', status: 'pending', txHash: '0x1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b', wallet: { id: 'wallet_1', address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F', chain: 'ethereum', chainName: 'Ethereum', status: 'verified' } },
  { id: '4', fundName: 'US Treasury Bond Fund', ticker: 'ybUSTB', type: 'dividend', amount: 320.50, shares: 0, nav: 0, date: '2024-03-01', time: '00:00:00', status: 'confirmed', wallet: { id: 'wallet_2', address: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199', chain: 'polygon', chainName: 'Polygon', status: 'verified' } },
  { id: '5', fundName: 'US Treasury Bond Fund', ticker: 'ybUSTB', type: 'subscribe', amount: 15000, shares: 1485.15, nav: 10.10, date: '2024-02-20', time: '16:45:33', status: 'confirmed', txHash: '0x9f8e7d6c5b4a3f2e1d0c9b8a7f6e5d4c3b2a1f0e', wallet: { id: 'wallet_2', address: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199', chain: 'polygon', chainName: 'Polygon', status: 'verified' } },
];

export default function TransactionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      const tx = mockTransactions.find(t => t.id === params.id);
      setTransaction(tx || null);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [params.id]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'confirmed':
      case 'paid':
        return <Badge className="bg-green-100 text-green-700 gap-1"><CheckCircle className="h-3 w-3" />已完成</Badge>;
      case 'pending':
        return <Badge className="bg-amber-100 text-amber-700 gap-1"><Clock className="h-3 w-3" />处理中</Badge>;
      case 'failed':
        return <Badge className="bg-red-100 text-red-700 gap-1"><XCircle className="h-3 w-3" />失败</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'subscribe': return '认购';
      case 'redeem': return '赎回';
      case 'dividend': return '分红';
      default: return type;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'subscribe': return { bg: 'bg-emerald-100', text: 'text-emerald-600', icon: Coins };
      case 'redeem': return { bg: 'bg-red-100', text: 'text-red-600', icon: Coins };
      case 'dividend': return { bg: 'bg-blue-100', text: 'text-blue-600', icon: Coins };
      default: return { bg: 'bg-gray-100', text: 'text-gray-600', icon: Coins };
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!transaction) {
    return (
      <div className="space-y-6">
        <Link href="/investor/history">
          <Button variant="ghost" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            返回交易记录
          </Button>
        </Link>
        <Card className="border-0 shadow-lg">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <AlertCircle className="h-16 w-16 text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">交易记录不存在</h3>
            <p className="text-gray-500 mb-4">该交易记录可能被删除或不存在</p>
            <Link href="/investor/history">
              <Button>返回交易记录</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const typeStyle = getTypeColor(transaction.type);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link href="/investor/history">
          <Button variant="ghost" className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            返回交易记录
          </Button>
        </Link>
        {getStatusBadge(transaction.status)}
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Transaction Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Transaction Summary */}
          <Card className="border-0 shadow-lg">
            <CardHeader className="border-b border-gray-100 pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center", typeStyle.bg)}>
                  <typeStyle.icon className={cn("h-4 w-4", typeStyle.text)} />
                </div>
                交易详情
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              {/* Amount Display */}
              <div className="text-center py-6 bg-gradient-to-b from-gray-50 to-white rounded-xl">
                <p className="text-sm text-gray-500 mb-2">{getTypeLabel(transaction.type)}金额</p>
                <p className={cn(
                  "text-4xl font-bold",
                  transaction.type === 'subscribe' ? 'text-emerald-600' :
                  transaction.type === 'redeem' ? 'text-red-600' : 'text-blue-600'
                )}>
                  {transaction.type === 'subscribe' ? '-' : transaction.type === 'redeem' ? '-' : '+'}$
                  {transaction.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </p>
                {transaction.shares && (
                  <p className="text-lg text-gray-600 mt-2">
                    {transaction.shares.toLocaleString()} 份额
                  </p>
                )}
              </div>

              <Separator />

              {/* Transaction Info Grid */}
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-1">
                  <p className="text-sm text-gray-500">产品名称</p>
                  <p className="font-medium text-gray-900">{transaction.fundName}</p>
                  <p className="text-sm text-gray-500">{transaction.ticker}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-gray-500">交易类型</p>
                  <p className="font-medium text-gray-900">{getTypeLabel(transaction.type)}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-gray-500">交易时间</p>
                  <p className="font-medium text-gray-900">{transaction.date}</p>
                  <p className="text-sm text-gray-500">{transaction.time}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-gray-500">净值 (NAV)</p>
                  <p className="font-medium text-gray-900">
                    {transaction.nav > 0 ? `$${transaction.nav.toFixed(4)}` : '-'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-gray-500">交易状态</p>
                  <div className="mt-1">{getStatusBadge(transaction.status)}</div>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-gray-500">交易编号</p>
                  <p className="font-medium text-gray-900 font-mono text-sm">{transaction.id}</p>
                </div>
              </div>

              {/* Transaction Hash */}
              {transaction.txHash && (
                <>
                  <Separator />
                  <div className="space-y-3">
                    <p className="text-sm text-gray-500">区块链交易哈希</p>
                    <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                      <Hash className="h-4 w-4 text-gray-400 flex-shrink-0" />
                      <code className="flex-1 text-sm font-mono text-gray-700 break-all">
                        {transaction.txHash}
                      </code>
                      <Button variant="ghost" size="sm" className="gap-1 flex-shrink-0">
                        <ExternalLink className="h-3 w-3" />
                        浏览器查看
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Timeline */}
          <Card className="border-0 shadow-lg">
            <CardHeader className="border-b border-gray-100 pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Calendar className="h-5 w-5 text-blue-600" />
                处理进度
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="space-y-6">
                {/* Step 1 - Submitted */}
                <div className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    </div>
                    <div className="w-0.5 h-full bg-green-200 mt-2"></div>
                  </div>
                  <div className="flex-1 pb-6">
                    <p className="font-medium text-gray-900">交易已提交</p>
                    <p className="text-sm text-gray-500">{transaction.date} {transaction.time}</p>
                    <p className="text-sm text-gray-400 mt-1">您的交易请求已成功提交到区块链网络</p>
                  </div>
                </div>

                {/* Step 2 - Processing */}
                <div className="flex gap-4">
                  <div className="flex flex-col items-center">
                    {transaction.status === 'confirmed' ? (
                      <div className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      </div>
                    ) : transaction.status === 'failed' ? (
                      <div className="h-8 w-8 rounded-full bg-red-100 flex items-center justify-center">
                        <XCircle className="h-4 w-4 text-red-600" />
                      </div>
                    ) : (
                      <div className="h-8 w-8 rounded-full bg-amber-100 flex items-center justify-center">
                        <Clock className="h-4 w-4 text-amber-600 animate-pulse" />
                      </div>
                    )}
                    {transaction.status !== 'confirmed' && transaction.status !== 'failed' && (
                      <div className="w-0.5 h-full bg-amber-200 mt-2"></div>
                    )}
                  </div>
                  <div className="flex-1 pb-6">
                    <p className="font-medium text-gray-900">
                      {transaction.status === 'confirmed' ? '处理完成' : 
                       transaction.status === 'failed' ? '处理失败' : '处理中'}
                    </p>
                    <p className="text-sm text-gray-400 mt-1">
                      {transaction.status === 'confirmed' ? '代币已成功铸造/赎回到您的钱包' :
                       transaction.status === 'failed' ? '交易被拒绝，请联系客服' :
                       '正在等待区块链确认...'}
                    </p>
                  </div>
                </div>

                {/* Step 3 - Final (only for confirmed) */}
                {transaction.status === 'confirmed' && (
                  <div className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      </div>
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">交易完成</p>
                      <p className="text-sm text-gray-400 mt-1">
                        {transaction.type === 'subscribe' ? '代币份额已添加到您的持仓' :
                         transaction.type === 'redeem' ? '代币份额已从您的持仓中扣除' :
                         '分红已发放到您的钱包'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Wallet & Product Info */}
        <div className="space-y-6">
          {/* Wallet Info */}
          <Card className="border-0 shadow-lg">
            <CardHeader className="border-b border-gray-100 pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Wallet className="h-5 w-5 text-blue-600" />
                交易钱包
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-6">
              <div className="flex items-center gap-2">
                <Badge className="bg-violet-100 text-violet-700">
                  {transaction.wallet.chainName}
                </Badge>
                {transaction.wallet.status === 'verified' ? (
                  <Badge className="bg-green-100 text-green-700 gap-1">
                    <CheckCircle className="h-3 w-3" />
                    已认证
                  </Badge>
                ) : (
                  <Badge className="bg-amber-100 text-amber-700 gap-1">
                    <Clock className="h-3 w-3" />
                    审核中
                  </Badge>
                )}
              </div>
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-500 mb-1">钱包地址</p>
                <code className="text-sm font-mono text-gray-700 break-all">
                  {transaction.wallet.address}
                </code>
              </div>
            </CardContent>
          </Card>

          {/* Product Info */}
          <Card className="border-0 shadow-lg">
            <CardHeader className="border-b border-gray-100 pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-600" />
                相关产品
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-6">
              <div>
                <p className="text-sm text-gray-500">产品名称</p>
                <p className="font-medium text-gray-900">{transaction.fundName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">产品代码</p>
                <p className="font-mono text-gray-700">{transaction.ticker}</p>
              </div>
              <Separator />
              <Link href={`/investor/assets/${transaction.ticker}`}>
                <Button variant="outline" className="w-full gap-2">
                  查看产品详情
                  <ExternalLink className="h-4 w-4" />
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Help */}
          <Card className="border-0 shadow-lg bg-blue-50">
            <CardContent className="pt-6">
              <div className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <p className="text-sm font-medium text-blue-900">需要帮助？</p>
                  <p className="text-sm text-blue-700">
                    如果您对这笔交易有任何疑问，请联系我们的客服团队。
                  </p>
                  <Button variant="outline" size="sm" className="mt-2 border-blue-300 text-blue-700 hover:bg-blue-100">
                    联系客服
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
