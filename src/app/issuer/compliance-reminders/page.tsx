'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertTriangle,
  Clock,
  Calendar,
  FileCheck,
  Shield,
  Bell,
  BellRing,
  CheckCircle2,
  XCircle,
  Plus,
  FileText,
  ChevronDown,
  Mail,
  Phone,
  Trash2,
} from 'lucide-react';

interface Reminder {
  id: string;
  type: 'audit' | 'license' | 'compliance' | 'report';
  title: string;
  assetName: string;
  dueDate: string;
  daysLeft: number;
  description: string;
  status: 'upcoming' | 'due_soon' | 'overdue' | 'completed';
}

interface ReportCycle {
  id: string;
  assetName: string;
  reportType: string;
  cycleDays: number;
  remindDaysBefore: number;
  notifyEmail: boolean;
  notifySms: boolean;
  notifyInApp: boolean;
  enabled: boolean;
  lastReportDate: string;
  nextReportDate: string;
}

const mockReportCycles: ReportCycle[] = [
  { id: 'rc1', assetName: '全球美元货币市场基金', reportType: '月度运营报告', cycleDays: 30, remindDaysBefore: 5, notifyEmail: true, notifySms: true, notifyInApp: true, enabled: true, lastReportDate: '2024-07-01', nextReportDate: '2024-08-01' },
  { id: 'rc2', assetName: '全球美元货币市场基金', reportType: '季度审计报告', cycleDays: 90, remindDaysBefore: 15, notifyEmail: true, notifySms: false, notifyInApp: true, enabled: true, lastReportDate: '2024-04-01', nextReportDate: '2024-07-01' },
  { id: 'rc3', assetName: '亚太投资级债券基金', reportType: '月度运营报告', cycleDays: 30, remindDaysBefore: 5, notifyEmail: true, notifySms: true, notifyInApp: true, enabled: true, lastReportDate: '2024-07-01', nextReportDate: '2024-08-01' },
  { id: 'rc4', assetName: '亚太投资级债券基金', reportType: '半年度审计报告', cycleDays: 180, remindDaysBefore: 30, notifyEmail: true, notifySms: true, notifyInApp: true, enabled: true, lastReportDate: '2024-01-01', nextReportDate: '2024-07-01' },
  { id: 'rc5', assetName: '标普500指数ETF', reportType: '季度NAV报告', cycleDays: 90, remindDaysBefore: 10, notifyEmail: true, notifySms: false, notifyInApp: true, enabled: false, lastReportDate: '2024-04-01', nextReportDate: '2024-07-01' },
  { id: 'rc6', assetName: '绿色能源基础设施基金', reportType: '年度合规审计', cycleDays: 365, remindDaysBefore: 30, notifyEmail: true, notifySms: true, notifyInApp: true, enabled: true, lastReportDate: '2023-08-01', nextReportDate: '2024-08-01' },
  { id: 'rc7', assetName: '科技创新股权基金', reportType: '季度财务报告', cycleDays: 90, remindDaysBefore: 7, notifyEmail: true, notifySms: false, notifyInApp: true, enabled: true, lastReportDate: '2024-04-01', nextReportDate: '2024-07-01' },
  { id: 'rc8', assetName: '星辰科技 Pre-IPO 股权', reportType: '半年度估值报告', cycleDays: 180, remindDaysBefore: 15, notifyEmail: true, notifySms: true, notifyInApp: true, enabled: true, lastReportDate: '2024-01-15', nextReportDate: '2024-07-15' },
];

const mockReminders: Reminder[] = [
  {
    id: '1', type: 'audit', title: '年度审计报告到期', assetName: '全球美元货币市场基金',
    dueDate: '2024-09-15', daysLeft: 5, description: '需提交2024年度审计报告，由持牌审计师出具', status: 'due_soon',
  },
  {
    id: '2', type: 'license', title: 'SFC牌照续期', assetName: '全部资产',
    dueDate: '2024-10-01', daysLeft: 21, description: 'SFC第1类及第9类受规管活动牌照到期需续期', status: 'upcoming',
  },
  {
    id: '3', type: 'compliance', title: '合规审查到期', assetName: '亚太投资级债券基金',
    dueDate: '2024-08-10', daysLeft: -10, description: '季度合规审查报告逾期未提交', status: 'overdue',
  },
  {
    id: '4', type: 'report', title: '季度运营报告', assetName: '标普500指数ETF',
    dueDate: '2024-09-30', daysLeft: 20, description: 'Q3季度运营报告需提交SFC', status: 'upcoming',
  },
  {
    id: '5', type: 'audit', title: '反洗钱审计', assetName: '全部资产',
    dueDate: '2024-11-30', daysLeft: 81, description: '年度反洗钱合规审计', status: 'upcoming',
  },
  {
    id: '6', type: 'compliance', title: '投资者适当性审查', assetName: '科技创新股权基金',
    dueDate: '2024-09-05', daysLeft: -5, description: '年度投资者适当性评估逾期', status: 'overdue',
  },
  {
    id: '7', type: 'audit', title: '智能合约安全审计', assetName: '绿色能源基础设施基金',
    dueDate: '2024-08-20', daysLeft: 10, description: '合约升级后需重新进行安全审计', status: 'due_soon',
  },
  {
    id: '8', type: 'license', title: '跨境运营许可更新', assetName: '全球美元货币市场基金',
    dueDate: '2024-08-25', daysLeft: 15, description: '新加坡MAS跨境运营许可需更新', status: 'due_soon',
  },
  {
    id: '9', type: 'report', title: '半年度财务报告', assetName: '全部资产',
    dueDate: '2024-08-01', daysLeft: -19, description: 'H1半年度财务报告已完成提交', status: 'completed',
  },
];

export default function IssuerComplianceRemindersPage() {
  const [reminders, setReminders] = useState<Reminder[]>(mockReminders);
  const [tab, setTab] = useState('all');
  const [reportCycles, setReportCycles] = useState<ReportCycle[]>(mockReportCycles);
  const [editCycle, setEditCycle] = useState<ReportCycle | null>(null);

  const filtered = tab === 'all' ? reminders : reminders.filter(r => r.status === tab);

  const overdue = reminders.filter(r => r.status === 'overdue');
  const dueSoon = reminders.filter(r => r.status === 'due_soon');
  const upcoming = reminders.filter(r => r.status === 'upcoming');

  const handleMarkComplete = (id: string) => {
    setReminders(prev => prev.map(r => r.id === id ? { ...r, status: 'completed' as const } : r));
  };

  const handleDismiss = (id: string) => {
    setReminders(prev => prev.map(r => r.id === id ? { ...r, status: 'upcoming' as const, daysLeft: r.daysLeft + 30 } : r));
  };

  const typeIcon = (type: string) => {
    switch (type) {
      case 'audit': return <FileCheck className="h-4 w-4" />;
      case 'license': return <Shield className="h-4 w-4" />;
      case 'compliance': return <AlertTriangle className="h-4 w-4" />;
      case 'report': return <Calendar className="h-4 w-4" />;
      default: return <Bell className="h-4 w-4" />;
    }
  };

  const typeLabel = (type: string) => {
    switch (type) {
      case 'audit': return '审计报告';
      case 'license': return '牌照续期';
      case 'compliance': return '合规审查';
      case 'report': return '运营报告';
      default: return '其他';
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'overdue': return <Badge className="bg-red-100 text-red-700"><XCircle className="h-3 w-3 mr-1" />已逾期</Badge>;
      case 'due_soon': return <Badge className="bg-amber-100 text-amber-700"><BellRing className="h-3 w-3 mr-1" />即将到期</Badge>;
      case 'upcoming': return <Badge className="bg-blue-100 text-blue-700"><Clock className="h-3 w-3 mr-1" >待处理</Clock></Badge>;
      case 'completed': return <Badge className="bg-green-100 text-green-700"><CheckCircle2 className="h-3 w-3 mr-1" />已完成</Badge>;
      default: return null;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">合规到期提醒</h1>
        <p className="text-gray-500 mt-1">审计报告到期、牌照续期、报告更新周期管理等关键日期提醒</p>
      </div>

      <Tabs defaultValue="reminders" className="space-y-6">
        <TabsList>
          <TabsTrigger value="reminders">到期提醒</TabsTrigger>
          <TabsTrigger value="report-cycles">报告更新周期</TabsTrigger>
        </TabsList>
        <TabsContent value="reminders" className="space-y-6">

      {/* Alert Cards */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="border-red-200">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-lg"><XCircle className="h-6 w-6 text-red-600" /></div>
            <div><p className="text-sm text-gray-500">已逾期</p><p className="text-2xl font-bold text-red-600">{overdue.length}</p></div>
          </CardContent>
        </Card>
        <Card className="border-amber-200">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-amber-100 rounded-lg"><BellRing className="h-6 w-6 text-amber-600" /></div>
            <div><p className="text-sm text-gray-500">即将到期</p><p className="text-2xl font-bold text-amber-600">{dueSoon.length}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg"><Clock className="h-6 w-6 text-blue-600" /></div>
            <div><p className="text-sm text-gray-500">待处理</p><p className="text-2xl font-bold">{upcoming.length}</p></div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">全部 ({reminders.length})</TabsTrigger>
          <TabsTrigger value="overdue">已逾期 ({overdue.length})</TabsTrigger>
          <TabsTrigger value="due_soon">即将到期 ({dueSoon.length})</TabsTrigger>
          <TabsTrigger value="upcoming">待处理 ({upcoming.length})</TabsTrigger>
          <TabsTrigger value="completed">已完成</TabsTrigger>
        </TabsList>
        <TabsContent value={tab} className="mt-4 space-y-3">
          {filtered.map(r => (
            <Card key={r.id} className={r.status === 'overdue' ? 'border-red-200' : r.status === 'due_soon' ? 'border-amber-200' : ''}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3 flex-1">
                    <div className={`p-2 rounded-lg ${r.status === 'overdue' ? 'bg-red-100 text-red-600' : r.status === 'due_soon' ? 'bg-amber-100 text-amber-600' : 'bg-gray-100 text-gray-600'}`}>
                      {typeIcon(r.type)}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        {statusBadge(r.status)}
                        <Badge variant="outline">{typeLabel(r.type)}</Badge>
                      </div>
                      <h3 className="font-semibold text-gray-900">{r.title}</h3>
                      <p className="text-sm text-gray-600 mt-1">{r.description}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                        <span>关联资产: {r.assetName}</span>
                        <span>到期日: {r.dueDate}</span>
                        {r.daysLeft > 0 ? (
                          <span className="text-amber-600 font-medium">剩余 {r.daysLeft} 天</span>
                        ) : r.daysLeft < 0 && r.status !== 'completed' ? (
                          <span className="text-red-600 font-medium">已逾期 {Math.abs(r.daysLeft)} 天</span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    {r.status !== 'completed' && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => handleMarkComplete(r.id)} className="gap-1 text-green-600 hover:text-green-700">
                          <CheckCircle2 className="h-3 w-3" />标记完成
                        </Button>
                        {r.status === 'due_soon' && (
                          <Button size="sm" variant="ghost" onClick={() => handleDismiss(r.id)} className="gap-1 text-gray-500">
                            延后提醒
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
        </TabsContent>
        <TabsContent value="report-cycles" className="space-y-6">
          <ReportCycleSettings />
        </TabsContent>
      </Tabs>
    </div>
  );
}


function ReportCycleSettings() {
  const [reportCycles, setReportCycles] = useState([
    { id: 1, assetName: '全球美元货币市场基金', assetCode: 'MMF-001', reportTypes: [
      { type: '季度审计报告', cycleMonths: 3, nextDue: '2025-06-30', remindDaysBefore: 5, notifyEmail: true, notifySms: true, status: 'active' },
      { type: '年度合规报告', cycleMonths: 12, nextDue: '2025-12-31', remindDaysBefore: 10, notifyEmail: true, notifySms: false, status: 'active' },
      { type: 'NAV报告', cycleMonths: 1, nextDue: '2025-05-31', remindDaysBefore: 3, notifyEmail: true, notifySms: false, status: 'active' },
    ]},
    { id: 2, assetName: '亚太投资级债券基金', assetCode: 'BDF-002', reportTypes: [
      { type: '季度审计报告', cycleMonths: 3, nextDue: '2025-06-30', remindDaysBefore: 5, notifyEmail: true, notifySms: true, status: 'active' },
      { type: '年度合规报告', cycleMonths: 12, nextDue: '2025-12-31', remindDaysBefore: 10, notifyEmail: true, notifySms: true, status: 'active' },
    ]},
    { id: 3, assetName: '标普500指数ETF', assetCode: 'ETF-003', reportTypes: [
      { type: '季度审计报告', cycleMonths: 3, nextDue: '2025-06-30', remindDaysBefore: 5, notifyEmail: true, notifySms: false, status: 'active' },
      { type: '半年度投资者报告', cycleMonths: 6, nextDue: '2025-09-30', remindDaysBefore: 7, notifyEmail: true, notifySms: true, status: 'active' },
      { type: '年度合规报告', cycleMonths: 12, nextDue: '2025-12-31', remindDaysBefore: 10, notifyEmail: true, notifySms: false, status: 'paused' },
    ]},
    { id: 4, assetName: '绿色能源基础设施基金', assetCode: 'INF-004', reportTypes: [
      { type: '季度运营报告', cycleMonths: 3, nextDue: '2025-06-30', remindDaysBefore: 5, notifyEmail: true, notifySms: true, status: 'active' },
      { type: '年度审计报告', cycleMonths: 12, nextDue: '2025-12-31', remindDaysBefore: 15, notifyEmail: true, notifySms: true, status: 'active' },
    ]},
    { id: 5, assetName: '星辰科技 Pre-IPO 股权', assetCode: 'PEQ-007', reportTypes: [
      { type: '季度估值报告', cycleMonths: 3, nextDue: '2025-06-30', remindDaysBefore: 5, notifyEmail: true, notifySms: true, status: 'active' },
      { type: '年度审计报告', cycleMonths: 12, nextDue: '2025-12-31', remindDaysBefore: 10, notifyEmail: true, notifySms: false, status: 'active' },
    ]},
  ]);
  const [expandedAsset, setExpandedAsset] = useState<number | null>(null);
  const [editCycle, setEditCycle] = useState<any>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState('');
  const [newReport, setNewReport] = useState({ type: '', cycleMonths: 3, remindDaysBefore: 5, notifyEmail: true, notifySms: false });

  const handleToggleStatus = (assetId: number, reportIdx: number) => {
    setReportCycles(prev => prev.map(a => {
      if (a.id !== assetId) return a;
      const newTypes = [...a.reportTypes];
      newTypes[reportIdx] = { ...newTypes[reportIdx], status: newTypes[reportIdx].status === 'active' ? 'paused' : 'active' };
      return { ...a, reportTypes: newTypes };
    }));
  };

  const handleUpdateCycle = (assetId: number, reportIdx: number, field: string, value: any) => {
    setReportCycles(prev => prev.map(a => {
      if (a.id !== assetId) return a;
      const newTypes = [...a.reportTypes];
      newTypes[reportIdx] = { ...newTypes[reportIdx], [field]: value };
      return { ...a, reportTypes: newTypes };
    }));
  };

  const handleAddReport = () => {
    if (!selectedAsset || !newReport.type) return;
    const assetId = parseInt(selectedAsset);
    setReportCycles(prev => prev.map(a => {
      if (a.id !== assetId) return a;
      return { ...a, reportTypes: [...a.reportTypes, { ...newReport, nextDue: new Date(Date.now() + newReport.cycleMonths * 30 * 86400000).toISOString().split('T')[0], status: 'active' }] };
    }));
    setShowAddDialog(false);
    setNewReport({ type: '', cycleMonths: 3, remindDaysBefore: 5, notifyEmail: true, notifySms: false });
    setSelectedAsset('');
  };

  const handleDeleteReport = (assetId: number, reportIdx: number) => {
    setReportCycles(prev => prev.map(a => {
      if (a.id !== assetId) return a;
      const newTypes = a.reportTypes.filter((_: any, i: number) => i !== reportIdx);
      return { ...a, reportTypes: newTypes };
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">报告更新周期设置</h3>
          <p className="text-sm text-gray-500">为每个RWA资产设定报告更新周期和提醒方式</p>
        </div>
        <Button onClick={() => setShowAddDialog(true)}><Plus className="h-4 w-4 mr-1" />新增报告类型</Button>
      </div>

      {reportCycles.map(asset => (
        <Card key={asset.id}>
          <CardContent className="p-0">
            <div className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50" onClick={() => setExpandedAsset(expandedAsset === asset.id ? null : asset.id)}>
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="font-medium">{asset.assetName}</p>
                  <p className="text-sm text-gray-500">{asset.assetCode} · {asset.reportTypes.length} 种报告周期</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge className="bg-blue-100 text-blue-700">{asset.reportTypes.filter(r => r.status === 'active').length} 启用</Badge>
                {asset.reportTypes.filter(r => r.status === 'paused').length > 0 && <Badge className="bg-gray-100 text-gray-600">{asset.reportTypes.filter(r => r.status === 'paused').length} 暂停</Badge>}
                <ChevronDown className={"h-4 w-4 transition-transform " + (expandedAsset === asset.id ? 'rotate-180' : '')} />
              </div>
            </div>
            {expandedAsset === asset.id && (
              <div className="border-t">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-left py-2 px-4 text-sm font-medium text-gray-500">报告类型</th>
                      <th className="text-left py-2 px-4 text-sm font-medium text-gray-500">更新周期</th>
                      <th className="text-left py-2 px-4 text-sm font-medium text-gray-500">下次到期</th>
                      <th className="text-left py-2 px-4 text-sm font-medium text-gray-500">提前提醒</th>
                      <th className="text-left py-2 px-4 text-sm font-medium text-gray-500">通知方式</th>
                      <th className="text-left py-2 px-4 text-sm font-medium text-gray-500">状态</th>
                      <th className="text-right py-2 px-4 text-sm font-medium text-gray-500">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {asset.reportTypes.map((report, idx) => {
                      const daysUntilDue = Math.ceil((new Date(report.nextDue).getTime() - Date.now()) / 86400000);
                      return (
                        <tr key={idx} className="border-t hover:bg-gray-50">
                          <td className="py-3 px-4 text-sm font-medium">{report.type}</td>
                          <td className="py-3 px-4 text-sm">每 {report.cycleMonths} 个月</td>
                          <td className="py-3 px-4 text-sm">
                            <span className={daysUntilDue <= report.remindDaysBefore ? 'text-red-600 font-medium' : daysUntilDue <= 30 ? 'text-amber-600' : ''}>{report.nextDue}</span>
                            {daysUntilDue <= report.remindDaysBefore && <Badge className="bg-red-100 text-red-700 ml-1 text-xs">即将到期</Badge>}
                            {daysUntilDue <= 30 && daysUntilDue > report.remindDaysBefore && <Badge className="bg-amber-100 text-amber-700 ml-1 text-xs">{daysUntilDue}天后</Badge>}
                          </td>
                          <td className="py-3 px-4 text-sm">
                            {editCycle?.assetId === asset.id && editCycle?.idx === idx ? (
                              <input type="number" className="w-16 border rounded px-2 py-1 text-sm" value={report.remindDaysBefore} onChange={(e) => handleUpdateCycle(asset.id, idx, 'remindDaysBefore', parseInt(e.target.value) || 0)} onBlur={() => setEditCycle(null)} />
                            ) : (
                              <span className="cursor-pointer hover:text-blue-600" onClick={() => setEditCycle({ assetId: asset.id, idx })}>到期前 {report.remindDaysBefore} 天</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-sm">
                            <div className="flex items-center gap-2">
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input type="checkbox" checked={report.notifyEmail} onChange={(e) => handleUpdateCycle(asset.id, idx, 'notifyEmail', e.target.checked)} className="rounded" />
                                <Mail className="h-3 w-3" />邮箱
                              </label>
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input type="checkbox" checked={report.notifySms} onChange={(e) => handleUpdateCycle(asset.id, idx, 'notifySms', e.target.checked)} className="rounded" />
                                <Phone className="h-3 w-3" />短信
                              </label>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <button onClick={() => handleToggleStatus(asset.id, idx)} className={"text-xs px-2 py-1 rounded-full " + (report.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600')}>
                              {report.status === 'active' ? '启用' : '暂停'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Button variant="ghost" size="sm" className="text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => handleDeleteReport(asset.id, idx)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      ))}

      {showAddDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowAddDialog(false)}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold mb-4">新增报告更新周期</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">选择RWA资产</label>
                <select className="w-full border rounded-md px-3 py-2" value={selectedAsset} onChange={(e) => setSelectedAsset(e.target.value)}>
                  <option value="">请选择资产</option>
                  {reportCycles.map(a => <option key={a.id} value={a.id}>{a.assetName}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">报告类型</label>
                <input type="text" className="w-full border rounded-md px-3 py-2" placeholder="如：季度审计报告" value={newReport.type} onChange={(e) => setNewReport(prev => ({ ...prev, type: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">更新周期（月）</label>
                  <input type="number" className="w-full border rounded-md px-3 py-2" value={newReport.cycleMonths} onChange={(e) => setNewReport(prev => ({ ...prev, cycleMonths: parseInt(e.target.value) || 1 }))} />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">提前提醒（天）</label>
                  <input type="number" className="w-full border rounded-md px-3 py-2" value={newReport.remindDaysBefore} onChange={(e) => setNewReport(prev => ({ ...prev, remindDaysBefore: parseInt(e.target.value) || 1 }))} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">通知方式</label>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1"><input type="checkbox" checked={newReport.notifyEmail} onChange={(e) => setNewReport(prev => ({ ...prev, notifyEmail: e.target.checked }))} /> 邮箱</label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={newReport.notifySms} onChange={(e) => setNewReport(prev => ({ ...prev, notifySms: e.target.checked }))} /> 手机短信</label>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <Button variant="outline" onClick={() => setShowAddDialog(false)}>取消</Button>
              <Button onClick={handleAddReport}>确认添加</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
