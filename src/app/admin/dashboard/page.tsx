'use client';

import Link from 'next/link';
import {
  DollarSign,
  Users,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Globe,
  Wallet,
  Building2,
  CheckCircle2,
  Shield,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

const AUM_DATA = [
  { date: '2024-07', aum: 12500000 },
  { date: '2024-08', aum: 14200000 },
  { date: '2024-09', aum: 15800000 },
  { date: '2024-10', aum: 18300000 },
  { date: '2024-11', aum: 21500000 },
  { date: '2024-12', aum: 24800000 },
  { date: '2025-01', aum: 28500000 },
];

const CHAIN_DATA = [
  { name: 'Ethereum', value: 55, color: '#627EEA' },
  { name: 'Polygon', value: 25, color: '#8247E5' },
  { name: 'Arbitrum', value: 15, color: '#28A0F0' },
  { name: 'Others', value: 5, color: '#94A3B8' },
];

const WEEKLY_STATS = {
  newSubscriptions: 128,
  subscriptionAmount: 2450000,
  newRedemptions: 42,
  redemptionAmount: 890000,
  chainTransactions: 312,
};

const REVIEW_ENTRIES = [
  { label: '合格投资者审核', count: 17, icon: Users, href: '/admin/kyc', cardClassName: 'bg-blue-50', iconClassName: 'bg-blue-100 text-blue-600' },
  { label: '中介机构', count: 3, icon: Shield, href: '/admin/intermediaries', cardClassName: 'bg-amber-50', iconClassName: 'bg-amber-100 text-amber-600' },
  { label: '资产首发审核', count: 7, icon: Layers, href: '/admin/assets?tab=initial-review', cardClassName: 'bg-emerald-50', iconClassName: 'bg-emerald-100 text-emerald-600' },
  { label: '发行方审核', count: 2, icon: CheckCircle2, href: '/admin/issuers', cardClassName: 'bg-rose-50', iconClassName: 'bg-rose-100 text-rose-600' },
] as const;

export default function AdminDashboardPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold">数据分析台</h1>
          <p className="text-muted-foreground mt-1">聚焦平台经营指标、资产走势、交易活跃度与投资者结构分析。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin">
            <div className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted">
              管理总览
            </div>
          </Link>
          <Link href="/admin/reviews">
            <div className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted">
              审核工作台
            </div>
          </Link>
          <Link href="/admin/assets?tab=initial-review">
            <div className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted">
              资产中心
            </div>
          </Link>
        </div>
      </div>

      {/* Core Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">总 AUM</p>
                <p className="text-2xl font-bold mt-1">$28.5M</p>
              </div>
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <DollarSign className="h-6 w-6 text-primary" />
              </div>
            </div>
            <div className="flex items-center gap-1 mt-2">
              <ArrowUpRight className="h-4 w-4 text-green-600" />
              <span className="text-sm text-green-600 font-medium">+18.6%</span>
              <span className="text-xs text-muted-foreground ml-1">较上月</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">投资者总数</p>
                <p className="text-2xl font-bold mt-1">3,842</p>
              </div>
              <div className="h-12 w-12 rounded-xl bg-blue-500/10 flex items-center justify-center">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
            </div>
            <div className="flex items-center gap-1 mt-2">
              <ArrowUpRight className="h-4 w-4 text-green-600" />
              <span className="text-sm text-green-600 font-medium">+126</span>
              <span className="text-xs text-muted-foreground ml-1">本周新增</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">已建资产产品</p>
                <p className="text-2xl font-bold mt-1">47</p>
              </div>
              <div className="h-12 w-12 rounded-xl bg-green-500/10 flex items-center justify-center">
                <Layers className="h-6 w-6 text-green-600" />
              </div>
            </div>
            <div className="flex items-center gap-1 mt-2">
              <ArrowUpRight className="h-4 w-4 text-green-600" />
              <span className="text-sm text-green-600 font-medium">+3</span>
              <span className="text-xs text-muted-foreground ml-1">本月新发行</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">链上交易总量</p>
                <p className="text-2xl font-bold mt-1">12,580</p>
              </div>
              <div className="h-12 w-12 rounded-xl bg-amber-500/10 flex items-center justify-center">
                <Globe className="h-6 w-6 text-amber-600" />
              </div>
            </div>
            <div className="flex items-center gap-1 mt-2">
              <ArrowUpRight className="h-4 w-4 text-green-600" />
              <span className="text-sm text-green-600 font-medium">+312</span>
              <span className="text-xs text-muted-foreground ml-1">本周</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Weekly Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">本周新增认购</p>
                <p className="text-lg font-bold">{WEEKLY_STATS.newSubscriptions} 笔</p>
                <p className="text-xs text-green-600">总额 ${WEEKLY_STATS.subscriptionAmount.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-red-500/10 flex items-center justify-center">
                <ArrowDownRight className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">本周新增赎回</p>
                <p className="text-lg font-bold">{WEEKLY_STATS.newRedemptions} 笔</p>
                <p className="text-xs text-red-600">总额 ${WEEKLY_STATS.redemptionAmount.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Wallet className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">链上交易</p>
                <p className="text-lg font-bold">{WEEKLY_STATS.chainTransactions} 笔</p>
                <p className="text-xs text-blue-600">跨 3 条链</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">AUM 增长趋势</CardTitle>
            <CardDescription>平台管理资产总规模变化</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={AUM_DATA}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" fontSize={12} />
                  <YAxis fontSize={12} tickFormatter={(v) => `$${(v / 1000000).toFixed(0)}M`} />
                  <Tooltip formatter={(value: number) => [`$${(value / 1000000).toFixed(2)}M`, 'AUM']} />
                  <Area type="monotone" dataKey="aum" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.1} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">链上分布</CardTitle>
            <CardDescription>资产在各公链的分布</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={CHAIN_DATA} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value">
                    {CHAIN_DATA.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => [`${value}%`, '占比']} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2 mt-2">
              {CHAIN_DATA.map(chain => (
                <div key={chain.name} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full" style={{ backgroundColor: chain.color }} />
                    <span>{chain.name}</span>
                  </div>
                  <span className="font-medium">{chain.value}%</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pending Reviews Quick Access */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">审核数据入口</CardTitle>
              <CardDescription>从分析台回到具体审核处理台，定位待办来源与处理压力。</CardDescription>
            </div>
            <Link href="/admin/reviews" className="text-sm text-primary hover:underline">前往审核工作台 →</Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {REVIEW_ENTRIES.map((item) => (
              <Link key={item.label} href={item.href} className="block">
                <div className={`rounded-lg border p-4 text-center transition-all hover:shadow-md ${item.cardClassName}`}>
                  <div className={`mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-lg ${item.iconClassName}`}>
                    <item.icon className="h-5 w-5" />
                  </div>
                  <p className="text-2xl font-bold">{item.count}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{item.label}</p>
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Investor Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">投资者结构</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-gray-100 flex items-center justify-center"><Users className="h-4 w-4 text-gray-600" /></div>
                <div>
                  <p className="font-medium">普通投资者</p>
                  <p className="text-sm text-muted-foreground">2,840 人</p>
                </div>
              </div>
              <div className="h-2 bg-gray-100 rounded-full"><div className="h-2 bg-gray-400 rounded-full" style={{ width: '73.9%' }} /></div>
              <p className="text-xs text-muted-foreground">占比 73.9% | AUM $4.2M</p>
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-green-100 flex items-center justify-center"><Shield className="h-4 w-4 text-green-600" /></div>
                <div>
                  <p className="font-medium">合格投资者</p>
                  <p className="text-sm text-muted-foreground">856 人</p>
                </div>
              </div>
              <div className="h-2 bg-green-100 rounded-full"><div className="h-2 bg-green-500 rounded-full" style={{ width: '22.3%' }} /></div>
              <p className="text-xs text-muted-foreground">占比 22.3% | AUM $8.6M</p>
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-blue-100 flex items-center justify-center"><Building2 className="h-4 w-4 text-blue-600" /></div>
                <div>
                  <p className="font-medium">机构投资者</p>
                  <p className="text-sm text-muted-foreground">146 家</p>
                </div>
              </div>
              <div className="h-2 bg-blue-100 rounded-full"><div className="h-2 bg-blue-500 rounded-full" style={{ width: '3.8%' }} /></div>
              <p className="text-xs text-muted-foreground">占比 3.8% | AUM $15.7M</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
