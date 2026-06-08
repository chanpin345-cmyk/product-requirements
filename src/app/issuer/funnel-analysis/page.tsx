'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataPagination } from '@/components/common/data-pagination';
import { TrendingUp, Users, FileCheck, Wallet, ArrowRight, ArrowDown, Eye, UserCheck, ShieldCheck } from 'lucide-react';

const FUNNEL_DATA = [
  { stage: '浏览资产列表', count: 12500, rate: 100, color: 'bg-blue-500', icon: Eye },
  { stage: '查看资产详情', count: 6800, rate: 54.4, color: 'bg-indigo-500', icon: TrendingUp },
  { stage: '注册账户', count: 3200, rate: 25.6, color: 'bg-purple-500', icon: Users },
  { stage: '完成KYC认证', count: 1850, rate: 14.8, color: 'bg-amber-500', icon: ShieldCheck },
  { stage: '首次申购', count: 920, rate: 7.4, color: 'bg-green-500', icon: Wallet },
  { stage: '复投用户', count: 410, rate: 3.3, color: 'bg-emerald-500', icon: UserCheck },
];

const ASSET_FUNNELS = [
  { name: '全球美元货币市场基金', views: 3500, details: 1800, registered: 850, kyc: 520, subscribed: 310, reinvest: 180 },
  { name: '亚太投资级债券基金', views: 2800, details: 1500, registered: 720, kyc: 430, subscribed: 240, reinvest: 110 },
  { name: '标普500指数ETF', views: 4200, details: 2200, registered: 1050, kyc: 580, subscribed: 280, reinvest: 95 },
];

export default function FunnelAnalysisPage() {
  const PAGE_SIZE = 2;
  const [currentPage, setCurrentPage] = useState(1);
  const paginatedAssetFunnels = useMemo(
    () => ASSET_FUNNELS.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [currentPage]
  );
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><TrendingUp className="h-6 w-6 text-primary" />投资者漏斗分析</h1>
        <p className="text-muted-foreground mt-1">从浏览到申购的完整转化率分析</p>
      </div>

      {/* Overall Funnel */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">整体转化漏斗</CardTitle>
          <CardDescription>最近30天数据</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {FUNNEL_DATA.map((step, i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="w-32 text-sm font-medium text-right">{step.stage}</div>
                <div className="flex-1 flex items-center gap-2">
                  <div className={`h-10 ${step.color} rounded-md flex items-center px-3 text-white text-sm font-medium transition-all`} style={{ width: `${step.rate}%` }}>
                    {step.count.toLocaleString()}
                  </div>
                  <span className="text-sm text-muted-foreground w-16">{step.rate}%</span>
                  {i > 0 && <ArrowDown className="h-3 w-3 text-muted-foreground" />}
                </div>
                <div className="w-20 text-right">
                  {i > 0 && <Badge variant="outline" className="text-xs">{((step.count / FUNNEL_DATA[i - 1].count) * 100).toFixed(1)}%</Badge>}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 p-3 bg-amber-50 rounded-lg text-sm text-amber-700">
            <strong>关键洞察：</strong>KYC认证是最大流失环节（42.2%流失率），建议优化认证流程或增加引导提示。
          </div>
        </CardContent>
      </Card>

      {/* Per-Asset Funnel */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">各资产转化对比</CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full">
            <thead><tr className="border-b">
              <th className="text-left py-3 text-sm font-medium text-muted-foreground">资产</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">浏览</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">详情</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">注册</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">KYC</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">申购</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">复投</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">总转化率</th>
            </tr></thead>
            <tbody>
              {paginatedAssetFunnels.map((a, i) => (
                <tr key={i} className="border-b hover:bg-muted/50">
                  <td className="py-3 text-sm font-medium">{a.name}</td>
                  <td className="py-3 text-right text-sm">{a.views.toLocaleString()}</td>
                  <td className="py-3 text-right text-sm">{a.details.toLocaleString()}</td>
                  <td className="py-3 text-right text-sm">{a.registered.toLocaleString()}</td>
                  <td className="py-3 text-right text-sm">{a.kyc.toLocaleString()}</td>
                  <td className="py-3 text-right text-sm">{a.subscribed.toLocaleString()}</td>
                  <td className="py-3 text-right text-sm">{a.reinvest.toLocaleString()}</td>
                  <td className="py-3 text-right"><Badge className="bg-green-100 text-green-700">{((a.subscribed / a.views) * 100).toFixed(1)}%</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
          <DataPagination
            currentPage={currentPage}
            pageSize={PAGE_SIZE}
            totalItems={ASSET_FUNNELS.length}
            onPageChange={setCurrentPage}
          />
        </CardContent>
      </Card>
    </div>
  );
}
