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
import { DocumentPreviewDialog } from '@/components/common/document-preview-dialog';
import {
  FileText,
  Download,
  Calendar,
  CheckCircle2,
  Clock,
  BarChart3,
  Building2,
  Users,
  TrendingUp,
  Shield,
} from 'lucide-react';

interface Report {
  id: string;
  title: string;
  type: 'quarterly' | 'annual' | 'ad_hoc';
  period: string;
  status: 'generated' | 'generating' | 'scheduled';
  generatedAt?: string;
  fileSize?: string;
}

const mockReports: Report[] = [
  { id: '1', title: '2024年Q2季度合规报告', type: 'quarterly', period: '2024-Q2', status: 'generated', generatedAt: '2024-07-15', fileSize: '2.4 MB' },
  { id: '2', title: '2024年Q1季度合规报告', type: 'quarterly', period: '2024-Q1', status: 'generated', generatedAt: '2024-04-15', fileSize: '2.1 MB' },
  { id: '3', title: '2023年度合规报告', type: 'annual', period: '2023', status: 'generated', generatedAt: '2024-01-30', fileSize: '5.8 MB' },
  { id: '4', title: '2024年Q3季度合规报告', type: 'quarterly', period: '2024-Q3', status: 'scheduled' },
  { id: '5', title: '投资者适当性专项报告', type: 'ad_hoc', period: '2024-H1', status: 'generated', generatedAt: '2024-06-30', fileSize: '1.2 MB' },
];

export default function AdminRegulatoryReportsPage() {
  const [reports, setReports] = useState<Report[]>(mockReports);
  const [showPreviewDialog, setShowPreviewDialog] = useState(false);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [periodFilter, setPeriodFilter] = useState('all');

  const filtered = periodFilter === 'all' ? reports : reports.filter(r => r.type === periodFilter);

  const handleGenerate = (type: 'quarterly' | 'annual') => {
    const newReport: Report = {
      id: String(Date.now()),
      title: type === 'quarterly' ? '2024年Q3季度合规报告' : '2024年度合规报告',
      type,
      period: type === 'quarterly' ? '2024-Q3' : '2024',
      status: 'generating',
    };
    setReports(prev => [newReport, ...prev]);
    setTimeout(() => {
      setReports(prev => prev.map(r => r.id === newReport.id ? { ...r, status: 'generated' as const, generatedAt: new Date().toLocaleDateString('zh-CN'), fileSize: '2.6 MB' } : r));
    }, 2000);
  };

  const handleDownload = (report: Report) => {
    const blob = new Blob([`SFC Regulatory Report - ${report.title}\n\nThis is a simulated regulatory report.`], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.title}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">监管报告自动生成</h1>
          <p className="text-gray-500 mt-1">按SFC监管要求格式生成季度/年度合规报告</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => handleGenerate('quarterly')} className="gap-2">
            <FileText className="h-4 w-4" />生成季度报告
          </Button>
          <Button variant="outline" onClick={() => handleGenerate('annual')} className="gap-2">
            <Calendar className="h-4 w-4" />生成年度报告
          </Button>
        </div>
      </div>

      {/* Report Content Preview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg"><BarChart3 className="h-5 w-5 text-blue-600" /></div>
            <div><p className="text-sm text-gray-500">总AUM</p><p className="text-xl font-bold">$55.1M</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-emerald-100 rounded-lg"><Users className="h-5 w-5 text-emerald-600" /></div>
            <div><p className="text-sm text-gray-500">投资者总数</p><p className="text-xl font-bold">600</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-amber-100 rounded-lg"><Building2 className="h-5 w-5 text-amber-600" /></div>
            <div><p className="text-sm text-gray-500">发行方</p><p className="text-xl font-bold">12</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-lg"><Shield className="h-5 w-5 text-purple-600" /></div>
            <div><p className="text-sm text-gray-500">链上交易</p><p className="text-xl font-bold">4,521</p></div>
          </CardContent>
        </Card>
      </div>

      {/* SFC Report Format Preview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">SFC合规报告格式预览</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900">1. 基金概况</h3>
              <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
                <p>基金名称: RWA Tokenization Platform SFC Licensed Funds</p>
                <p>牌照类型: 第1类 & 第9类受规管活动</p>
                <p>报告期间: 2024年Q2 (4月1日 - 6月30日)</p>
                <p>基金规模: US$55.1M</p>
                <p>基金数量: 5</p>
              </div>
              <h3 className="font-semibold text-gray-900">2. 投资者统计</h3>
              <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
                <p>投资者总数: 600</p>
                <p>普通投资者: 420 (70%) | 合格投资者: 135 (22.5%) | 机构: 45 (7.5%)</p>
                <p>新增投资者: 85 | 流失投资者: 12</p>
                <p>平均投资额: US$91,833</p>
              </div>
              <h3 className="font-semibold text-gray-900">3. 交易统计</h3>
              <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
                <p>总认购: US$12.5M (326笔)</p>
                <p>总赎回: US$4.2M (142笔)</p>
                <p>净流入: US$8.3M</p>
                <p>交易成功率: 99.2%</p>
              </div>
            </div>
            <div className="space-y-4">
              <h3 className="font-semibold text-gray-900">4. 链上审计摘要</h3>
              <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
                <p>智能合约审计: 全部通过 (最近审计: 2024-05-15)</p>
                <p>链上资产验证: 100% 链上资产与链下记录一致</p>
                <p>异常交易: 3笔 (已调查并关闭)</p>
                <p>Gas总消耗: 2.8 ETH</p>
              </div>
              <h3 className="font-semibold text-gray-900">5. 合规事项</h3>
              <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
                <p>合格投资者审核: 293件通过 / 13件拒绝 / 3件待审</p>
                <p>合规事件: 0起重大合规事件</p>
                <p>监管函件: 0封</p>
              </div>
              <h3 className="font-semibold text-gray-900">6. 风险评估</h3>
              <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1">
                <p>赎回压力: 低 (平均8.3%)</p>
                <p>流动性风险: 低</p>
                <p>对手方风险: 低</p>
                <p>操作风险: 低 (错误率0.8%)</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Report History */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">报告历史</CardTitle>
            <Select value={periodFilter} onValueChange={setPeriodFilter}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部类型</SelectItem>
                <SelectItem value="quarterly">季度报告</SelectItem>
                <SelectItem value="annual">年度报告</SelectItem>
                <SelectItem value="ad_hoc">专项报告</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {filtered.map(report => (
              <div key={report.id} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-gray-400" />
                  <div>
                    <p className="font-medium text-sm">{report.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline">{report.type === 'quarterly' ? '季度' : report.type === 'annual' ? '年度' : '专项'}</Badge>
                      {report.status === 'generated' && <Badge className="bg-green-100 text-green-700"><CheckCircle2 className="h-3 w-3 mr-1" />已生成</Badge>}
                      {report.status === 'generating' && <Badge className="bg-blue-100 text-blue-700"><Clock className="h-3 w-3 mr-1" />生成中...</Badge>}
                      {report.status === 'scheduled' && <Badge className="bg-gray-100 text-gray-700"><Calendar className="h-3 w-3 mr-1" />已排期</Badge>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {report.generatedAt && <span className="text-xs text-gray-400">{report.generatedAt} | {report.fileSize}</span>}
                  {report.status === 'generated' && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => { setSelectedReport(report); setShowPreviewDialog(true); }}>预览</Button>
                      <Button size="sm" variant="outline" onClick={() => handleDownload(report)} className="gap-1">
                        <Download className="h-3 w-3" />PDF
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <DocumentPreviewDialog
        open={showPreviewDialog}
        onOpenChange={setShowPreviewDialog}
        document={selectedReport ? {
          id: selectedReport.id,
          name: selectedReport.title,
          typeLabel: selectedReport.type === 'quarterly' ? '季度报告' : selectedReport.type === 'annual' ? '年度报告' : '专项报告',
          source: '香港证券及期货事务监察委员会',
          updatedAt: selectedReport.generatedAt,
          statusLabel: selectedReport.status === 'generated' ? '已生成' : selectedReport.status === 'generating' ? '生成中' : '已排期',
          summary: `本报告根据《证券及期货条例》及SFC相关指引编制，涵盖报告期间内平台的所有受规管活动。\n\n报告期间: ${selectedReport.period}`,
          previewUrl: '/documents/sample-asset-document.pdf',
        } : null}
        description="SFC监管报告预览"
        showDownload={true}
        onDownload={() => selectedReport && handleDownload(selectedReport)}
      />
    </div>
  );
}
