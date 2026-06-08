'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Users,
  AlertTriangle,
  DollarSign,
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
} from 'lucide-react';

// Mock AUM trend data
const aumTrend = [
  { month: '2024-01', aum: 45000000, change: 0 },
  { month: '2024-02', aum: 47200000, change: 4.9 },
  { month: '2024-03', aum: 49800000, change: 5.5 },
  { month: '2024-04', aum: 48500000, change: -2.6 },
  { month: '2024-05', aum: 52300000, change: 7.8 },
  { month: '2024-06', aum: 55100000, change: 5.4 },
  { month: '2024-07', aum: 56800000, change: 3.1 },
  { month: '2024-08', aum: 58900000, change: 3.7 },
];

// Mock per-asset operational data
const assetOperations = [
  {
    id: '1',
    name: '全球美元货币市场基金',
    type: '货币市场基金',
    aum: 18500000,
    aumChange: 3.2,
    investorCount: 156,
    activeInvestors: 89,
    redemptionPressure: 12,
    redemptionPressureTrend: 'down' as const,
    weeklySubscription: 520000,
    weeklyRedemption: 180000,
    avgHoldDays: 45,
  },
  {
    id: '2',
    name: '亚太投资级债券基金',
    type: '债券基金',
    aum: 12800000,
    aumChange: 1.8,
    investorCount: 98,
    activeInvestors: 52,
    redemptionPressure: 28,
    redemptionPressureTrend: 'up' as const,
    weeklySubscription: 310000,
    weeklyRedemption: 420000,
    avgHoldDays: 120,
  },
  {
    id: '3',
    name: '标普500指数ETF',
    type: '股票ETF',
    aum: 9500000,
    aumChange: 5.6,
    investorCount: 234,
    activeInvestors: 178,
    redemptionPressure: 8,
    redemptionPressureTrend: 'down' as const,
    weeklySubscription: 890000,
    weeklyRedemption: 350000,
    avgHoldDays: 90,
  },
  {
    id: '4',
    name: '绿色能源基础设施基金',
    type: '基础设施基金',
    aum: 6800000,
    aumChange: -0.5,
    investorCount: 45,
    activeInvestors: 28,
    redemptionPressure: 35,
    redemptionPressureTrend: 'up' as const,
    weeklySubscription: 120000,
    weeklyRedemption: 280000,
    avgHoldDays: 180,
  },
  {
    id: '5',
    name: '科技创新股权基金',
    type: '股权基金',
    aum: 7500000,
    aumChange: 8.2,
    investorCount: 67,
    activeInvestors: 41,
    redemptionPressure: 15,
    redemptionPressureTrend: 'stable' as const,
    weeklySubscription: 650000,
    weeklyRedemption: 220000,
    avgHoldDays: 60,
  },
];

export default function IssuerOperationsPage() {
  const [selectedAsset, setSelectedAsset] = useState('all');

  const filteredAssets = selectedAsset === 'all' ? assetOperations : assetOperations.filter(a => a.id === selectedAsset);

  const totalAum = assetOperations.reduce((s, a) => s + a.aum, 0);
  const totalInvestors = assetOperations.reduce((s, a) => s + a.investorCount, 0);
  const avgRedemptionPressure = Math.round(assetOperations.reduce((s, a) => s + a.redemptionPressure, 0) / assetOperations.length);
  const highPressureAssets = assetOperations.filter(a => a.redemptionPressure > 25);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">资产运营仪表盘</h1>
          <p className="text-gray-500 mt-1">实时监控每个RWA产品的AUM变化、投资者活跃度和赎回压力指标</p>
        </div>
        <Select value={selectedAsset} onValueChange={setSelectedAsset}>
          <SelectTrigger className="w-[200px]"><SelectValue placeholder="选择资产" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部资产</SelectItem>
            {assetOperations.map(a => (
              <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Overall KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">总 AUM</p>
                <p className="text-2xl font-bold">${(totalAum / 1000000).toFixed(1)}M</p>
              </div>
              <DollarSign className="h-8 w-8 text-emerald-400" />
            </div>
            <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1"><ArrowUpRight className="h-3 w-3" />+3.8% 本月</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">总投资者数</p>
                <p className="text-2xl font-bold">{totalInvestors}</p>
              </div>
              <Users className="h-8 w-8 text-blue-400" />
            </div>
            <p className="text-xs text-blue-600 mt-1">活跃率 {Math.round(assetOperations.reduce((s, a) => s + a.activeInvestors, 0) / totalInvestors * 100)}%</p>
          </CardContent>
        </Card>
        <Card className={avgRedemptionPressure > 25 ? 'border-red-200' : ''}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">平均赎回压力</p>
                <p className="text-2xl font-bold">{avgRedemptionPressure}%</p>
              </div>
              <Activity className={`h-8 w-8 ${avgRedemptionPressure > 25 ? 'text-red-400' : 'text-amber-400'}`} />
            </div>
            <p className="text-xs text-red-600 mt-1">{highPressureAssets.length} 个资产高压力</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">本周净流入</p>
                <p className="text-2xl font-bold">${((assetOperations.reduce((s, a) => s + a.weeklySubscription, 0) - assetOperations.reduce((s, a) => s + a.weeklyRedemption, 0)) / 1000).toFixed(0)}K</p>
              </div>
              <TrendingUp className="h-8 w-8 text-green-400" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AUM Trend Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">AUM 变化趋势</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-2 h-48">
            {aumTrend.map((item, idx) => {
              const maxAum = Math.max(...aumTrend.map(t => t.aum));
              const height = (item.aum / maxAum) * 100;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-xs text-gray-500">${(item.aum / 1000000).toFixed(1)}M</span>
                  <div
                    className={`w-full rounded-t transition-all ${item.change >= 0 ? 'bg-emerald-400' : 'bg-red-400'}`}
                    style={{ height: `${height}%` }}
                  />
                  <span className="text-xs text-gray-400">{item.month.split('-')[1]}月</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Per-Asset Operations Detail */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">各资产运营详情</h2>
        {filteredAssets.map((asset) => (
          <Card key={asset.id} className={asset.redemptionPressure > 25 ? 'border-red-200' : ''}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-gray-900">{asset.name}</h3>
                    <Badge variant="outline">{asset.type}</Badge>
                    {asset.redemptionPressure > 25 && (
                      <Badge className="bg-red-100 text-red-700"><AlertTriangle className="h-3 w-3 mr-1" />赎回压力高</Badge>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-400">AUM</p>
                  <p className="text-xl font-bold">${(asset.aum / 1000000).toFixed(2)}M</p>
                  <p className={`text-xs flex items-center gap-1 justify-end ${asset.aumChange >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {asset.aumChange >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    {asset.aumChange >= 0 ? '+' : ''}{asset.aumChange}%
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="bg-blue-50 p-3 rounded-lg">
                  <p className="text-xs text-blue-600">投资者总数</p>
                  <p className="text-lg font-bold text-blue-700">{asset.investorCount}</p>
                  <p className="text-xs text-blue-500">活跃 {asset.activeInvestors}</p>
                </div>
                <div className="bg-amber-50 p-3 rounded-lg">
                  <p className="text-xs text-amber-600">赎回压力指数</p>
                  <p className={`text-lg font-bold ${asset.redemptionPressure > 25 ? 'text-red-600' : 'text-amber-700'}`}>{asset.redemptionPressure}%</p>
                  <p className="text-xs text-amber-500 flex items-center gap-1">
                    {asset.redemptionPressureTrend === 'up' && <><ArrowUpRight className="h-3 w-3" />上升</>}
                    {asset.redemptionPressureTrend === 'down' && <><ArrowDownRight className="h-3 w-3" />下降</>}
                    {asset.redemptionPressureTrend === 'stable' && <><Clock className="h-3 w-3" />稳定</>}
                  </p>
                </div>
                <div className="bg-emerald-50 p-3 rounded-lg">
                  <p className="text-xs text-emerald-600">本周申购</p>
                  <p className="text-lg font-bold text-emerald-700">${(asset.weeklySubscription / 1000).toFixed(0)}K</p>
                </div>
                <div className="bg-orange-50 p-3 rounded-lg">
                  <p className="text-xs text-orange-600">本周赎回</p>
                  <p className="text-lg font-bold text-orange-700">${(asset.weeklyRedemption / 1000).toFixed(0)}K</p>
                </div>
                <div className="bg-indigo-50 p-3 rounded-lg">
                  <p className="text-xs text-indigo-600">平均持有天数</p>
                  <p className="text-lg font-bold text-indigo-700">{asset.avgHoldDays}</p>
                </div>
              </div>

              {/* Redemption Pressure Bar */}
              <div className="mt-4">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-gray-500">赎回压力指标</span>
                  <span className={`text-xs font-medium ${asset.redemptionPressure > 25 ? 'text-red-600' : 'text-gray-600'}`}>{asset.redemptionPressure}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${asset.redemptionPressure > 25 ? 'bg-red-500' : asset.redemptionPressure > 15 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                    style={{ width: `${asset.redemptionPressure}%` }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
