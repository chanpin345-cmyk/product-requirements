'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  FileText,
  Download,
  Trash2,
  Plus,
  CheckCircle2,
  Clock,
  AlertCircle,
  File,
  Eye,
  Calendar,
  ChevronRight,
  Search,
  Filter,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useI18n } from '@/i18n';
import { toast } from 'sonner';

// 模拟数据 - 已发行的资产及其审计报告状态
const MOCK_ASSETS = [
  {
    id: '1',
    name: '全球美元货币市场基金',
    ticker: 'ybUSDC',
    reportsCount: 5,
    pendingCount: 1,
    approvedCount: 4,
    lastUpdate: '2025-01-15',
  },
  {
    id: '2',
    name: '亚洲科技股权基金',
    ticker: 'ybASF',
    reportsCount: 3,
    pendingCount: 0,
    approvedCount: 3,
    lastUpdate: '2024-12-20',
  },
];

interface Report {
  id: string;
  assetId: string;
  assetName: string;
  assetTicker: string;
  typeLabel: string;
  name: string;
  uploadDate: string;
  size: string;
  status: 'approved' | 'pending' | 'rejected';
}

const MOCK_REPORTS: Report[] = [
  {
    id: 'r1',
    assetId: '1',
    assetName: '全球美元货币市场基金',
    assetTicker: 'ybUSDC',
    typeLabel: '年度审计报告',
    name: '2024年度财务审计报告.pdf',
    uploadDate: '2024-12-15',
    size: '2.4 MB',
    status: 'approved',
  },
  {
    id: 'r2',
    assetId: '1',
    assetName: '全球美元货币市场基金',
    assetTicker: 'ybUSDC',
    typeLabel: '资产估值报告',
    name: '2024Q4资产估值报告.pdf',
    uploadDate: '2024-10-15',
    size: '1.8 MB',
    status: 'approved',
  },
  {
    id: 'r3',
    assetId: '1',
    assetName: '全球美元货币市场基金',
    assetTicker: 'ybUSDC',
    typeLabel: '季度报告',
    name: '2025Q1运营报告.pdf',
    uploadDate: '2025-01-15',
    size: '1.2 MB',
    status: 'pending',
  },
  {
    id: 'r4',
    assetId: '2',
    assetName: '亚洲科技股权基金',
    assetTicker: 'ybASF',
    typeLabel: '年度审计报告',
    name: '2024年度审计报告.pdf',
    uploadDate: '2024-12-20',
    size: '3.1 MB',
    status: 'approved',
  },
];

export default function IssuerReportsPage() {
  const { t } = useI18n();
  const router = useRouter();
  const [reports, setReports] = useState<Report[]>(MOCK_REPORTS);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAsset, setSelectedAsset] = useState<string>('all');

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-100 text-emerald-700 text-xs font-medium rounded-full">
            <CheckCircle2 className="h-3 w-3" />
            已通过
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-amber-100 text-amber-700 text-xs font-medium rounded-full">
            <Clock className="h-3 w-3" />
            审核中
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-700 text-xs font-medium rounded-full">
            <AlertCircle className="h-3 w-3" />
            已拒绝
          </span>
        );
      default:
        return null;
    }
  };

  // Filter reports
  const filteredReports = reports.filter((report) => {
    const matchesSearch =
      report.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      report.assetName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      report.typeLabel.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesAsset = selectedAsset === 'all' || report.assetId === selectedAsset;

    return matchesSearch && matchesAsset;
  });

  const approvedReports = filteredReports.filter((r) => r.status === 'approved');
  const pendingReports = filteredReports.filter((r) => r.status === 'pending');

  const handleDeleteReport = (reportId: string) => {
    const target = reports.find((r) => r.id === reportId);
    if (!target) {
      toast.error('未找到待删除的审计报告');
      return;
    }
    setReports(reports.filter((r) => r.id !== reportId));
    toast.success('审计报告已删除', {
      description: `${target.name} 已从当前列表移除。`,
    });
  };

  // Calculate stats
  const totalReports = MOCK_ASSETS.reduce((acc, asset) => acc + asset.reportsCount, 0);
  const totalPending = MOCK_ASSETS.reduce((acc, asset) => acc + asset.pendingCount, 0);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/issuer">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-900">审计报告管理</h1>
            <p className="text-gray-500 mt-1">
              查看并管理所有已发行资产的审计报告
            </p>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card className="border border-gray-200">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center">
                  <FileText className="h-5 w-5 text-indigo-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">{MOCK_ASSETS.length}</p>
                  <p className="text-sm text-gray-500">产品数量</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border border-gray-200">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                  <File className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-gray-900">{totalReports}</p>
                  <p className="text-sm text-gray-500">总报告数</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border border-amber-200 bg-amber-50/50">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center">
                  <Clock className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-amber-700">{totalPending}</p>
                  <p className="text-sm text-amber-600">待审核</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="border border-indigo-200 bg-indigo-50/50">
            <CardContent className="p-4 flex items-center justify-center">
              <p className="text-sm text-indigo-600 text-center">
                点击下方产品进入<br />管理其审计报告
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Assets List */}
        <Card className="border border-gray-200 shadow-sm mb-8">
          <CardHeader>
            <CardTitle>产品列表</CardTitle>
            <CardDescription>选择产品以管理其审计报告</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {MOCK_ASSETS.map((asset) => (
                <Link
                  key={asset.id}
                  href={`/issuer/assets/${asset.id}/reports`}
                  className="group p-4 border border-gray-200 rounded-xl hover:border-indigo-300 hover:bg-indigo-50/50 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center group-hover:bg-indigo-200">
                        <FileText className="h-6 w-6 text-indigo-600" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-gray-900">{asset.name}</p>
                          <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded font-mono">
                            {asset.ticker}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                          <span>{asset.reportsCount} 份报告</span>
                          {asset.pendingCount > 0 && (
                            <span className="text-amber-600 flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {asset.pendingCount} 待审核
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 text-gray-400 group-hover:text-indigo-600" />
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* All Reports */}
        <Card className="border border-gray-200 shadow-sm">
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <CardTitle>全部审计报告</CardTitle>
                <CardDescription>所有已上传的审计报告列表</CardDescription>
              </div>
              <div className="flex items-center gap-3">
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="搜索报告..."
                    className="pl-9 w-48"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                {/* Asset Filter */}
                <select
                  className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  value={selectedAsset}
                  onChange={(e) => setSelectedAsset(e.target.value)}
                >
                  <option value="all">全部产品</option>
                  {MOCK_ASSETS.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="all" className="w-full">
              <TabsList className="mb-6">
                <TabsTrigger value="all">全部 ({filteredReports.length})</TabsTrigger>
                <TabsTrigger value="approved">
                  已通过 ({approvedReports.length})
                </TabsTrigger>
                <TabsTrigger value="pending">
                  审核中 ({pendingReports.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="all">
                <ReportsList
                  reports={filteredReports}
                  onDelete={handleDeleteReport}
                  getStatusBadge={getStatusBadge}
                />
              </TabsContent>

              <TabsContent value="approved">
                <ReportsList
                  reports={approvedReports}
                  onDelete={handleDeleteReport}
                  getStatusBadge={getStatusBadge}
                />
              </TabsContent>

              <TabsContent value="pending">
                <ReportsList
                  reports={pendingReports}
                  onDelete={handleDeleteReport}
                  getStatusBadge={getStatusBadge}
                />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Help Text */}
        <div className="mt-6 text-center text-sm text-gray-500">
          <p>审计报告审核通常在 1-3 个工作日内完成</p>
          <Link
            href="/help/audit-reports"
            className="text-indigo-600 hover:underline mt-1 inline-block"
          >
            了解更多关于审计报告的要求
          </Link>
        </div>
      </div>
    </div>
  );
}

// Reports List Component
interface ReportsListProps {
  reports: Report[];
  onDelete: (id: string) => void;
  getStatusBadge: (status: string) => React.ReactNode;
}

function ReportsList({ reports, onDelete, getStatusBadge }: ReportsListProps) {
  if (reports.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <FileText className="h-12 w-12 mx-auto mb-4 text-gray-300" />
        <p>暂无审计报告</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {reports.map((report) => (
        <div
          key={report.id}
          className="flex items-center justify-between p-4 border border-gray-200 rounded-xl hover:border-gray-300 transition-colors"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center">
              <FileText className="h-6 w-6 text-indigo-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="font-medium text-gray-900">{report.name}</p>
                {getStatusBadge(report.status)}
              </div>
              <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                <span className="flex items-center gap-1">
                  <span className="font-mono text-xs bg-gray-100 px-1.5 py-0.5 rounded">
                    {report.assetTicker}
                  </span>
                  {report.assetName}
                </span>
                <span>{report.typeLabel}</span>
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {report.uploadDate}
                </span>
                <span>{report.size}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {report.status === 'approved' && (
              <Button variant="ghost" size="icon" className="h-9 w-9">
                <Download className="h-4 w-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 text-red-500 hover:text-red-600 hover:bg-red-50"
              onClick={() => onDelete(report.id)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
