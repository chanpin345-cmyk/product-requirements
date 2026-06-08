'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Wallet,
  BarChart3,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  ChevronRight,
  Plus,
  Activity,
  PieChart,
  FileText,
  Gift,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/i18n';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { cn } from '@/lib/utils';

interface Holding {
  id: string;
  fundId: string;
  fundName: string;
  ticker: string;
  shares: number;
  value: number;
  nav: number;
  apy: number;
  earnings: number;
  chain: string;
}

interface Transaction {
  id: string;
  type: 'subscribe' | 'redeem' | 'yield';
  fundName: string;
  ticker: string;
  amount: number;
  shares?: number;
  date: string;
  status: 'confirmed' | 'pending' | 'failed';
}

interface Dividend {
  id: string;
  fundName: string;
  ticker: string;
  amount: number;
  recordDate: string;
  paymentDate: string;
  distributionYield: number;
}

const mockHoldings: Holding[] = [
  {
    id: '1',
    fundId: '1',
    fundName: '全球美元货币市场基金',
    ticker: 'ybUSDC',
    shares: 48523.5,
    value: 49651.20,
    nav: 1.0234,
    apy: 5.2,
    earnings: 428.50,
    chain: 'ethereum',
  },
  {
    id: '2',
    fundId: '2',
    fundName: '亚洲科技股权基金',
    ticker: 'ybASF',
    shares: 32100.0,
    value: 50326.10,
    nav: 1.5678,
    apy: 8.5,
    earnings: 512.30,
    chain: 'polygon',
  },
  {
    id: '3',
    fundId: '4',
    fundName: '全球不动产收益基金',
    ticker: 'ybRE',
    shares: 15000.0,
    value: 28384.50,
    nav: 1.8923,
    apy: 7.2,
    earnings: 198.20,
    chain: 'ethereum',
  },
];

const mockTransactions: Transaction[] = [
  { id: '1', type: 'subscribe', fundName: '全球美元货币市场基金', ticker: 'ybUSDC', amount: 10000, shares: 9756.2, date: '2026-03-15', status: 'confirmed' },
  { id: '2', type: 'subscribe', fundName: '亚洲科技股权基金', ticker: 'ybASF', amount: 5000, shares: 3188.9, date: '2026-03-14', status: 'confirmed' },
  { id: '3', type: 'yield', fundName: '亚洲科技股权基金', ticker: 'ybASF', amount: 89.50, date: '2026-03-14', status: 'confirmed' },
  { id: '4', type: 'redeem', fundName: '全球美元货币市场基金', ticker: 'ybUSDC', amount: 5000, shares: 4876.5, date: '2026-03-12', status: 'confirmed' },
  { id: '5', type: 'yield', fundName: '全球美元货币市场基金', ticker: 'ybUSDC', amount: 45.20, date: '2026-03-13', status: 'confirmed' },
  { id: '6', type: 'subscribe', fundName: '全球不动产收益基金', ticker: 'ybRE', amount: 8000, shares: 4229.5, date: '2026-03-10', status: 'pending' },
  { id: '7', type: 'yield', fundName: '全球不动产收益基金', ticker: 'ybRE', amount: 63.40, date: '2026-03-12', status: 'confirmed' },
];

const mockDividends: Dividend[] = [
  { id: '1', fundName: '全球美元货币市场基金', ticker: 'ybUSDC', amount: 45.20, recordDate: '2026-03-01', paymentDate: '2026-03-15', distributionYield: 4.8 },
  { id: '2', fundName: '亚洲科技股权基金', ticker: 'ybASF', amount: 89.50, recordDate: '2026-03-01', paymentDate: '2026-03-14', distributionYield: 5.2 },
  { id: '3', fundName: '全球不动产收益基金', ticker: 'ybRE', amount: 63.40, recordDate: '2026-03-01', paymentDate: '2026-03-12', distributionYield: 6.8 },
  { id: '4', fundName: '全球美元货币市场基金', ticker: 'ybUSDC', amount: 42.30, recordDate: '2026-02-01', paymentDate: '2026-02-15', distributionYield: 4.7 },
  { id: '5', fundName: '亚洲科技股权基金', ticker: 'ybASF', amount: 78.20, recordDate: '2026-02-01', paymentDate: '2026-02-14', distributionYield: 5.1 },
];

export default function InvestmentManagementPage() {
  const { t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [dividends, setDividends] = useState<Dividend[]>([]);

  useEffect(() => {
    const loadData = async () => {
      await new Promise(resolve => setTimeout(resolve, 500));
      setHoldings(mockHoldings);
      setTransactions(mockTransactions);
      setDividends(mockDividends);
      setLoading(false);
    };
    loadData();
  }, []);

  const totalValue = holdings.reduce((sum, h) => sum + h.value, 0);
  const totalEarnings = holdings.reduce((sum, h) => sum + h.earnings, 0);
  const avgApy = holdings.length > 0 
    ? holdings.reduce((sum, h) => sum + h.apy, 0) / holdings.length 
    : 0;
  const pendingCount = transactions.filter(t => t.status === 'pending').length;

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="space-y-6">
          <Skeleton className="h-12 w-64" />
          <div className="grid grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <Card key={i}>
                <CardContent className="p-6">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-8 w-32 mt-2" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
        <div className="container mx-auto px-4 py-8 max-w-7xl">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">投资管理</h1>
              <p className="text-gray-500">一站式管理您的投资组合、交易和收益</p>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="secondary" className="bg-emerald-100 text-emerald-700">
                合格投资者
              </Badge>
              <Link href="/investor/assets">
                <Button className="bg-blue-600 hover:bg-blue-700 gap-2">
                  <Plus className="h-4 w-4" />
                  浏览产品
                </Button>
              </Link>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <Card className="border border-gray-100 shadow-sm">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm text-gray-500">总资产</p>
                  <Wallet className="h-5 w-5 text-blue-600" />
                </div>
                <p className="text-2xl lg:text-3xl font-bold text-gray-900">
                  ${totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p className="text-sm text-gray-500 mt-1">{holdings.length} 个持仓</p>
              </CardContent>
            </Card>

            <Card className="border border-gray-100 shadow-sm">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm text-gray-500">本月收益</p>
                  <DollarSign className="h-5 w-5 text-emerald-600" />
                </div>
                <p className="text-2xl lg:text-3xl font-bold text-emerald-600">
                  ${totalEarnings.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p className="text-sm text-emerald-600 mt-1">已入账</p>
              </CardContent>
            </Card>

            <Card className="border border-gray-100 shadow-sm">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm text-gray-500">平均年化</p>
                  <TrendingUp className="h-5 w-5 text-purple-600" />
                </div>
                <p className="text-2xl lg:text-3xl font-bold text-purple-600">
                  {avgApy.toFixed(1)}%
                </p>
                <p className="text-sm text-gray-500 mt-1">加权平均</p>
              </CardContent>
            </Card>

            <Card className="border border-gray-100 shadow-sm">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm text-gray-500">待处理</p>
                  <Clock className="h-5 w-5 text-amber-600" />
                </div>
                <p className="text-2xl lg:text-3xl font-bold text-gray-900">
                  {pendingCount}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  {pendingCount > 0 ? '笔交易待确认' : '无待处理'}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Main Tabs */}
          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="mb-6">
              <TabsTrigger value="overview" className="gap-2">
                <BarChart3 className="h-4 w-4" />
                总览
              </TabsTrigger>
              <TabsTrigger value="holdings" className="gap-2">
                <PieChart className="h-4 w-4" />
                持仓
              </TabsTrigger>
              <TabsTrigger value="transactions" className="gap-2">
                <FileText className="h-4 w-4" />
                交易
              </TabsTrigger>
              <TabsTrigger value="dividends" className="gap-2">
                <Gift className="h-4 w-4" />
                分红
              </TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-6">
              <div className="grid lg:grid-cols-2 gap-6">
                {/* Holdings Summary */}
                <Card className="border border-gray-100 shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-lg">我的持仓</CardTitle>
                    <Link href="/investor/investment?tab=holdings">
                      <Button variant="ghost" size="sm" className="gap-1">
                        查看全部 <ChevronRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {holdings.slice(0, 3).map((holding) => (
                        <div 
                          key={holding.id} 
                          className="flex items-center justify-between p-4 bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl hover:from-blue-50 hover:to-indigo-50 transition-colors"
                        >
                          <Link 
                            href={`/investor/assets/${holding.fundId}`}
                            className="flex items-center gap-4 flex-1"
                          >
                            <div className="h-12 w-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center text-white font-bold text-sm">
                              {holding.ticker.substring(0, 4)}
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900">{holding.fundName}</p>
                              <p className="text-sm text-gray-500">{holding.shares.toLocaleString()} 份额</p>
                            </div>
                          </Link>
                          <div className="flex items-center gap-3">
                            <div className="text-right mr-2">
                              <p className="font-semibold text-gray-900">
                                ${holding.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </p>
                              <p className="text-sm text-emerald-600">
                                +${holding.earnings.toFixed(2)}
                              </p>
                            </div>
                            <Badge variant="secondary" className="bg-emerald-100 text-emerald-700">
                              {holding.apy}%
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Recent Transactions */}
                <Card className="border border-gray-100 shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-lg">最近交易</CardTitle>
                    <Link href="/investor/investment?tab=transactions">
                      <Button variant="ghost" size="sm" className="gap-1">
                        查看全部 <ChevronRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {transactions.slice(0, 4).map((tx) => (
                        <div 
                          key={tx.id} 
                          className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 transition-colors"
                        >
                          <div className={cn(
                            'h-10 w-10 rounded-full flex items-center justify-center',
                            tx.type === 'subscribe' ? 'bg-emerald-100' :
                            tx.type === 'redeem' ? 'bg-red-100' : 'bg-blue-100'
                          )}>
                            {tx.type === 'subscribe' ? (
                              <ArrowDownRight className="h-5 w-5 text-emerald-600" />
                            ) : tx.type === 'redeem' ? (
                              <ArrowUpRight className="h-5 w-5 text-red-600" />
                            ) : (
                              <DollarSign className="h-5 w-5 text-blue-600" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-gray-900 text-sm truncate">
                                {tx.type === 'subscribe' ? '认购' : 
                                 tx.type === 'redeem' ? '赎回' : '收益'} - {tx.fundName}
                              </p>
                              {tx.status === 'pending' && (
                                <Badge variant="secondary" className="text-xs bg-amber-100 text-amber-700">
                                  待确认
                                </Badge>
                              )}
                              {tx.status === 'confirmed' && (
                                <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                              )}
                            </div>
                            <p className="text-xs text-gray-500">{tx.date}</p>
                          </div>
                          <div className="text-right">
                            <p className={cn(
                              'font-semibold',
                              tx.type === 'subscribe' ? 'text-emerald-600' :
                              tx.type === 'redeem' ? 'text-red-600' : 'text-blue-600'
                            )}>
                              {tx.type === 'subscribe' ? '+' : tx.type === 'redeem' ? '-' : '+'}$
                              {tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Holdings Tab */}
            <TabsContent value="holdings" className="space-y-6">
              <Card className="border border-gray-100 shadow-sm">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>我的持仓</CardTitle>
                    <Link href="/investor/assets">
                      <Button variant="outline" size="sm" className="gap-2">
                        <TrendingUp className="h-4 w-4" />
                        认购新产品
                      </Button>
                    </Link>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {holdings.map((holding) => (
                      <div 
                        key={holding.id} 
                        className="p-6 border border-gray-100 rounded-xl hover:border-blue-200 hover:bg-blue-50/30 transition-all"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                          <Link 
                            href={`/investor/assets/${holding.fundId}`}
                            className="flex items-center gap-4 flex-1"
                          >
                            <div className="h-14 w-14 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center text-white font-bold text-lg">
                              {holding.ticker.substring(0, 4)}
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900 text-lg">{holding.fundName}</p>
                              <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                                <span className="font-mono bg-gray-100 px-2 py-0.5 rounded">{holding.ticker}</span>
                                <span>净值 {holding.nav.toFixed(4)}</span>
                                <Badge variant="outline" className="text-xs">{holding.chain}</Badge>
                              </div>
                            </div>
                          </Link>
                          
                          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                            <div className="text-right min-w-[160px]">
                              <p className="text-2xl font-bold text-gray-900">
                                ${holding.value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </p>
                              <div className="flex items-center gap-2 mt-1 justify-end">
                                <span className="text-emerald-600 font-medium">+${holding.earnings.toFixed(2)}</span>
                                <Badge variant="secondary" className="bg-emerald-100 text-emerald-700">
                                  <TrendingUp className="h-3 w-3 mr-1" />
                                  {holding.apy}%
                                </Badge>
                              </div>
                            </div>
                            
                            <div className="text-sm text-gray-500 min-w-[100px]">
                              <p>{holding.shares.toLocaleString()} 份额</p>
                            </div>
                            
                            <div className="flex gap-2">
                              <Link href={`/investor/subscribe/${holding.fundId}`}>
                                <Button size="sm" className="bg-blue-600 hover:bg-blue-700 gap-1">
                                  <Plus className="h-4 w-4" />
                                  认购
                                </Button>
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Transactions Tab */}
            <TabsContent value="transactions" className="space-y-6">
              <Card className="border border-gray-100 shadow-sm">
                <CardHeader>
                  <CardTitle>交易记录</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {transactions.map((tx) => (
                      <div 
                        key={tx.id} 
                        className="flex items-center gap-4 p-4 border border-gray-100 rounded-xl hover:bg-slate-50 transition-colors"
                      >
                        <div className={cn(
                          'h-12 w-12 rounded-full flex items-center justify-center',
                          tx.type === 'subscribe' ? 'bg-emerald-100' :
                          tx.type === 'redeem' ? 'bg-red-100' : 'bg-blue-100'
                        )}>
                          {tx.type === 'subscribe' ? (
                            <ArrowDownRight className="h-6 w-6 text-emerald-600" />
                          ) : tx.type === 'redeem' ? (
                            <ArrowUpRight className="h-6 w-6 text-red-600" />
                          ) : (
                            <DollarSign className="h-6 w-6 text-blue-600" />
                          )}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-gray-900">
                              {tx.type === 'subscribe' ? '认购' : tx.type === 'redeem' ? '赎回' : '收益发放'}
                            </p>
                            <span className="font-mono text-sm bg-gray-100 px-2 py-0.5 rounded">{tx.ticker}</span>
                          </div>
                          <p className="text-sm text-gray-500 mt-1">{tx.fundName}</p>
                          {tx.shares && (
                            <p className="text-xs text-gray-400 mt-1">
                              {tx.type === 'subscribe' ? '认购份额' : '赎回份额'}: {tx.shares.toLocaleString()}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className={cn(
                            'text-lg font-bold',
                            tx.type === 'subscribe' ? 'text-emerald-600' :
                            tx.type === 'redeem' ? 'text-red-600' : 'text-blue-600'
                          )}>
                            {tx.type === 'subscribe' ? '+' : tx.type === 'redeem' ? '-' : '+'}$
                            {tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </p>
                          <div className="flex items-center gap-2 mt-1 justify-end">
                            {tx.status === 'pending' ? (
                              <Badge variant="secondary" className="bg-amber-100 text-amber-700">
                                <Clock className="h-3 w-3 mr-1" />
                                待确认
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="bg-emerald-100 text-emerald-700">
                                <CheckCircle2 className="h-3 w-3 mr-1" />
                                已确认
                              </Badge>
                            )}
                            <span className="text-sm text-gray-500">{tx.date}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Dividends Tab */}
            <TabsContent value="dividends" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <Card className="border border-gray-100 shadow-sm bg-gradient-to-br from-emerald-50 to-teal-50">
                  <CardContent className="p-6 text-center">
                    <Gift className="h-8 w-8 text-emerald-600 mx-auto mb-2" />
                    <p className="text-3xl font-bold text-emerald-700">
                      ${dividends.reduce((sum, d) => sum + d.amount, 0).toFixed(2)}
                    </p>
                    <p className="text-sm text-emerald-600 mt-1">累计分红</p>
                  </CardContent>
                </Card>
                <Card className="border border-gray-100 shadow-sm bg-gradient-to-br from-blue-50 to-indigo-50">
                  <CardContent className="p-6 text-center">
                    <Activity className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                    <p className="text-3xl font-bold text-blue-700">
                      {dividends.length}
                    </p>
                    <p className="text-sm text-blue-600 mt-1">分红次数</p>
                  </CardContent>
                </Card>
                <Card className="border border-gray-100 shadow-sm bg-gradient-to-br from-purple-50 to-pink-50">
                  <CardContent className="p-6 text-center">
                    <TrendingUp className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                    <p className="text-3xl font-bold text-purple-700">
                      {(dividends.reduce((sum, d) => sum + d.distributionYield, 0) / dividends.length).toFixed(1)}%
                    </p>
                    <p className="text-sm text-purple-600 mt-1">平均收益率</p>
                  </CardContent>
                </Card>
              </div>

              <Card className="border border-gray-100 shadow-sm">
                <CardHeader>
                  <CardTitle>分红记录</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {dividends.map((dividend) => (
                      <div 
                        key={dividend.id} 
                        className="flex items-center gap-4 p-4 border border-gray-100 rounded-xl hover:bg-slate-50 transition-colors"
                      >
                        <div className="h-12 w-12 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center text-white">
                          <Gift className="h-6 w-6" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-gray-900">{dividend.fundName}</p>
                            <span className="font-mono text-sm bg-gray-100 px-2 py-0.5 rounded">{dividend.ticker}</span>
                          </div>
                          <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                            <span>登记日: {dividend.recordDate}</span>
                            <span>发放日: {dividend.paymentDate}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-bold text-emerald-600">
                            +${dividend.amount.toFixed(2)}
                          </p>
                          <p className="text-sm text-gray-500 mt-1">
                            派息率 {dividend.distributionYield}%
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </ProtectedRoute>
  );
}
