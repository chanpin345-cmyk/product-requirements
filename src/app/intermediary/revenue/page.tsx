'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Calendar,
  Download,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';

interface RevenueRecord {
  id: string;
  project: string;
  client: string;
  type: 'audit' | 'legal_opinion' | 'valuation' | 'compliance' | 'contract_development';
  amount: number;
  currency: string;
  status: 'pending' | 'invoiced' | 'paid' | 'overdue';
  date: string;
  dueDate: string;
}

interface MonthlyStats {
  month: string;
  revenue: number;
  expenses: number;
  projects: number;
}

const mockRevenues: RevenueRecord[] = [
  { id: '1', project: '亚太绿色债券基金审计', client: 'Green Finance Ltd.', type: 'audit', amount: 180000, currency: 'HKD', status: 'paid', date: '2024-08-15', dueDate: '2024-08-30' },
  { id: '2', project: '全球货币市场基金合规审查', client: 'Global Asset Management', type: 'legal_opinion', amount: 250000, currency: 'HKD', status: 'invoiced', date: '2024-08-20', dueDate: '2024-09-20' },
  { id: '3', project: '科技创新股权基金估值', client: 'TechVenture Capital', type: 'valuation', amount: 320000, currency: 'HKD', status: 'pending', date: '2024-09-01', dueDate: '2024-10-01' },
  { id: '4', project: '绿色能源基础设施基金ESG认证', client: 'Green Finance Ltd.', type: 'compliance', amount: 150000, currency: 'HKD', status: 'paid', date: '2024-07-15', dueDate: '2024-08-15' },
  { id: '5', project: '标普500指数ETF合规审查', client: 'Index Fund Partners', type: 'legal_opinion', amount: 200000, currency: 'HKD', status: 'overdue', date: '2024-06-01', dueDate: '2024-07-01' },
  { id: '6', project: '亚太投资级债券基金审计', client: 'Asia Bond Partners', type: 'audit', amount: 160000, currency: 'HKD', status: 'invoiced', date: '2024-08-25', dueDate: '2024-09-25' },
  { id: '7', project: '亚太投资级债券基金代币合约开发', client: '环球资本', type: 'contract_development', amount: 380000, currency: 'HKD', status: 'paid', date: '2026-04-12', dueDate: '2026-04-30' },
  { id: '8', project: '全球美元货币市场基金资金池合约部署', client: 'Global Asset Management', type: 'contract_development', amount: 420000, currency: 'HKD', status: 'invoiced', date: '2026-03-20', dueDate: '2026-04-20' },
  { id: '9', project: '绿色能源基础设施基金白名单合约升级', client: '绿源资本', type: 'contract_development', amount: 180000, currency: 'HKD', status: 'paid', date: '2026-05-20', dueDate: '2026-06-05' },
  { id: '10', project: '科技创新股权基金治理合约部署', client: 'TechVenture Capital', type: 'contract_development', amount: 350000, currency: 'HKD', status: 'pending', date: '2026-05-15', dueDate: '2026-06-15' },
  { id: '11', project: '标普500指数ETF NAV预言机合约', client: '富通资管', type: 'contract_development', amount: 280000, currency: 'HKD', status: 'invoiced', date: '2026-06-05', dueDate: '2026-07-05' },
  { id: '12', project: '亚太投资级债券基金代币合约升级 v2.2', client: '环球资本', type: 'contract_development', amount: 120000, currency: 'HKD', status: 'pending', date: '2026-06-28', dueDate: '2026-07-28' },
  { id: '13', project: '全球不动产收益基金收益分配合约', client: '基金秘书', type: 'contract_development', amount: 240000, currency: 'HKD', status: 'invoiced', date: '2026-06-18', dueDate: '2026-08-18' },
];

const mockMonthly: MonthlyStats[] = [
  { month: '2024-03', revenue: 280000, expenses: 120000, projects: 2 },
  { month: '2024-04', revenue: 350000, expenses: 130000, projects: 3 },
  { month: '2024-05', revenue: 420000, expenses: 140000, projects: 3 },
  { month: '2024-06', revenue: 380000, expenses: 125000, projects: 2 },
  { month: '2024-07', revenue: 510000, expenses: 150000, projects: 4 },
  { month: '2024-08', revenue: 630000, expenses: 160000, projects: 5 },
  { month: '2026-03', revenue: 420000, expenses: 140000, projects: 2 },
  { month: '2026-04', revenue: 580000, expenses: 160000, projects: 3 },
  { month: '2026-05', revenue: 730000, expenses: 180000, projects: 4 },
  { month: '2026-06', revenue: 920000, expenses: 210000, projects: 5 },
];

export default function IntermediaryRevenuePage() {
  const [revenues] = useState<RevenueRecord[]>(mockRevenues);
  const [monthly] = useState<MonthlyStats[]>(mockMonthly);
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = statusFilter === 'all' ? revenues : revenues.filter(r => r.status === statusFilter);

  const totalRevenue = revenues.reduce((sum, r) => sum + r.amount, 0);
  const paidRevenue = revenues.filter(r => r.status === 'paid').reduce((sum, r) => sum + r.amount, 0);
  const pendingRevenue = revenues.filter(r => r.status === 'pending' || r.status === 'invoiced').reduce((sum, r) => sum + r.amount, 0);
  const overdueRevenue = revenues.filter(r => r.status === 'overdue').reduce((sum, r) => sum + r.amount, 0);

  const statusLabel = (s: string) => {
    switch (s) {
      case 'pending': return '待开票';
      case 'invoiced': return '已开票';
      case 'paid': return '已收款';
      case 'overdue': return '逾期';
      default: return s;
    }
  };

  const statusColor = (s: string) => {
    switch (s) {
      case 'pending': return 'bg-gray-100 text-gray-700';
      case 'invoiced': return 'bg-blue-100 text-blue-700';
      case 'paid': return 'bg-green-100 text-green-700';
      case 'overdue': return 'bg-red-100 text-red-700';
      default: return '';
    }
  };

  const typeLabel = (t: string) => {
    switch (t) {
      case 'audit': return '审计';
      case 'legal_opinion': return '法律意见书';
      case 'valuation': return '估值';
      case 'compliance': return '合规';
      case 'contract_development': return '合约开发';
      default: return t;
    }
  };

  const maxRevenue = Math.max(...monthly.map(m => m.revenue));

  const handleExportCsv = () => {
    const csv = '项目,客户,类型,金额,状态,日期\n' + revenues.map(r => `${r.project},${r.client},${typeLabel(r.type)},${r.amount},${statusLabel(r.status)},${r.date}`).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'revenue.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('收入报表已导出', {
      description: `已导出 ${revenues.length} 条收入记录。`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">收入统计</h1>
          <p className="text-gray-500 mt-1">服务费用统计和结算管理</p>
        </div>
        <Button variant="outline" className="gap-2" onClick={handleExportCsv}>
          <Download className="h-4 w-4" />导出CSV
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg"><DollarSign className="h-5 w-5 text-blue-600" /></div>
            <div><p className="text-sm text-gray-500">总营收</p><p className="text-xl font-bold">HK${(totalRevenue / 1000).toFixed(0)}K</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg"><TrendingUp className="h-5 w-5 text-green-600" /></div>
            <div><p className="text-sm text-gray-500">已收款</p><p className="text-xl font-bold">HK${(paidRevenue / 1000).toFixed(0)}K</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-amber-100 rounded-lg"><Wallet className="h-5 w-5 text-amber-600" /></div>
            <div><p className="text-sm text-gray-500">待收款</p><p className="text-xl font-bold">HK${(pendingRevenue / 1000).toFixed(0)}K</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-lg"><TrendingDown className="h-5 w-5 text-red-600" /></div>
            <div><p className="text-sm text-gray-500">逾期</p><p className="text-xl font-bold">HK${(overdueRevenue / 1000).toFixed(0)}K</p></div>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">月度营收趋势</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-4 h-48">
            {monthly.map(m => (
              <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full flex flex-col items-center gap-1">
                  <span className="text-xs text-gray-500">${(m.revenue / 1000).toFixed(0)}K</span>
                  <div className="w-full bg-green-500 rounded-t" style={{ height: `${(m.revenue / maxRevenue) * 140}px` }} />
                  <div className="w-full bg-gray-300 rounded-t" style={{ height: `${(m.expenses / maxRevenue) * 140}px` }} />
                </div>
                <span className="text-xs text-gray-400">{m.month.slice(5)}月</span>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-4 mt-3 text-xs">
            <div className="flex items-center gap-1"><div className="w-3 h-3 bg-green-500 rounded" />营收</div>
            <div className="flex items-center gap-1"><div className="w-3 h-3 bg-gray-300 rounded" />支出</div>
          </div>
        </CardContent>
      </Card>

      {/* Revenue Records */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">收入记录</CardTitle>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                <SelectItem value="pending">待开票</SelectItem>
                <SelectItem value="invoiced">已开票</SelectItem>
                <SelectItem value="paid">已收款</SelectItem>
                <SelectItem value="overdue">逾期</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {filtered.map(record => (
              <div key={record.id} className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-sm">{record.project}</p>
                    <Badge variant="outline" className="text-xs">{typeLabel(record.type)}</Badge>
                  </div>
                  <p className="text-xs text-gray-500">{record.client} | {record.date} | 到期: {record.dueDate}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="font-semibold">HK${record.amount.toLocaleString()}</p>
                  </div>
                  <Badge className={statusColor(record.status)}>{statusLabel(record.status)}</Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
