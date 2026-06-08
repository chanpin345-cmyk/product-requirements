'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  AlertTriangle,
  Shield,
  Bell,
  Settings,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  TrendingUp,
  ArrowUpRight,
  Zap,
  Filter,
  MessageSquare,
} from 'lucide-react';

interface RiskAlert {
  id: string;
  type: 'large_inflow' | 'rapid_redemption' | 'suspicious_pattern' | 'kyc_mismatch' | 'volume_spike';
  severity: 'high' | 'medium' | 'low';
  investor: string;
  description: string;
  amount?: number;
  timestamp: string;
  status: 'pending' | 'investigating' | 'resolved' | 'dismissed';
  actionNote?: string;
}

const MOCK_ALERTS: RiskAlert[] = [
  { id: '1', type: 'rapid_redemption', severity: 'high', investor: '张三 (0x742d...f2bD)', description: '30分钟内连续赎回3笔，总金额 $85,000', amount: 85000, timestamp: '5分钟前', status: 'pending' },
  { id: '2', type: 'large_inflow', severity: 'medium', investor: 'ABC Capital (0x8ba1...DBA7)', description: '单笔申购金额 $500,000，超出该投资者历史平均10倍', amount: 500000, timestamp: '15分钟前', status: 'pending' },
  { id: '3', type: 'suspicious_pattern', severity: 'high', investor: '李四 (0xAB58...eC9B)', description: '申购后1小时内立即赎回，可能存在洗钱风险', amount: 120000, timestamp: '1小时前', status: 'investigating' },
  { id: '4', type: 'volume_spike', severity: 'medium', investor: '系统检测', description: '全球AI算力ETF今日交易量较30日均量增长350%', timestamp: '2小时前', status: 'pending' },
  { id: '5', type: 'kyc_mismatch', severity: 'low', investor: '王五 (0x1234...5678)', description: 'KYC地址与钱包地址IP归属地不一致', timestamp: '3小时前', status: 'resolved' },
  { id: '6', type: 'rapid_redemption', severity: 'medium', investor: 'DEF Fund (0x9999...aaaa)', description: '24小时内赎回总金额 $200,000', amount: 200000, timestamp: '5小时前', status: 'dismissed' },
];

const SEVERITY_CONFIG = {
  high: { label: '高风险', color: 'bg-red-100 text-red-700 border-red-200' },
  medium: { label: '中风险', color: 'bg-amber-100 text-amber-700 border-amber-200' },
  low: { label: '低风险', color: 'bg-blue-100 text-blue-700 border-blue-200' },
};

const STATUS_CONFIG = {
  pending: { label: '待处理', icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' },
  investigating: { label: '调查中', icon: Eye, color: 'text-blue-600', bg: 'bg-blue-50 border-blue-200' },
  resolved: { label: '已解决', icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-200' },
  dismissed: { label: '已忽略', icon: XCircle, color: 'text-gray-500', bg: 'bg-gray-50 border-gray-200' },
};

export default function RiskAlertsPage() {
  const [alerts, setAlerts] = useState<RiskAlert[]>(MOCK_ALERTS);
  const [filterSeverity, setFilterSeverity] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [autoRulesEnabled, setAutoRulesEnabled] = useState(true);
  const [actionFeedback, setActionFeedback] = useState<{ id: string; message: string } | null>(null);

  const filteredAlerts = alerts.filter(a => {
    const matchSev = filterSeverity === 'all' || a.severity === filterSeverity;
    const matchStatus = filterStatus === 'all' || a.status === filterStatus;
    return matchSev && matchStatus;
  });
  const pendingCount = alerts.filter(a => a.status === 'pending').length;
  const investigatingCount = alerts.filter(a => a.status === 'investigating').length;

  const handleAction = (id: string, action: 'investigating' | 'resolved' | 'dismissed' | 'pending') => {
    const actionLabels: Record<string, string> = {
      pending: '已重新打开',
      investigating: '已开始调查',
      resolved: '已标记为解决',
      dismissed: '已忽略该预警',
    };
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, status: action } : a));
    setActionFeedback({ id, message: actionLabels[action] });
    setTimeout(() => setActionFeedback(null), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Shield className="h-6 w-6 text-red-600" />
            风险预警系统
          </h1>
          <p className="text-gray-500 mt-1">基于交易模式分析，自动识别可疑交易行为</p>
        </div>
        <div className="flex items-center gap-3">
          {pendingCount > 0 && (
            <Badge variant="destructive" className="gap-1">
              <Bell className="h-3 w-3" /> {pendingCount} 条待处理
            </Badge>
          )}
          {investigatingCount > 0 && (
            <Badge className="bg-blue-100 text-blue-700 gap-1">
              <Eye className="h-3 w-3" /> {investigatingCount} 条调查中
            </Badge>
          )}
        </div>
      </div>

      {/* Action Feedback Toast */}
      {actionFeedback && (
        <div className="fixed top-4 right-4 z-50 bg-emerald-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 animate-in fade-in slide-in-from-right">
          <CheckCircle2 className="h-5 w-5" />
          <span>{actionFeedback.message}</span>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="p-4 text-center"><p className="text-xs text-gray-500 mb-1">今日预警</p><p className="text-2xl font-bold text-red-600">{alerts.length}</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-xs text-gray-500 mb-1">高风险</p><p className="text-2xl font-bold text-red-600">{alerts.filter(a => a.severity === 'high').length}</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-xs text-gray-500 mb-1">已解决</p><p className="text-2xl font-bold text-emerald-600">{alerts.filter(a => a.status === 'resolved').length}</p></CardContent></Card>
        <Card><CardContent className="p-4 text-center"><p className="text-xs text-gray-500 mb-1">误报率</p><p className="text-2xl font-bold text-gray-900">12%</p></CardContent></Card>
      </div>

      {/* Auto Rules */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Settings className="h-4 w-4" />
            自动预警规则
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              { rule: '短时间内大量申购后赎回', desc: '30分钟内申购后赎回 > $50,000', enabled: true },
              { rule: '单笔超额交易', desc: '单笔交易超过投资者历史均值5倍', enabled: true },
              { rule: 'IP地址异常', desc: 'KYC地址与交易IP归属地不一致', enabled: true },
              { rule: '交易量异常飙升', desc: '24小时交易量超过30日均量200%', enabled: false },
            ].map((item, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-gray-900">{item.rule}</p>
                  <p className="text-xs text-gray-500">{item.desc}</p>
                </div>
                <Switch checked={idx < 3 ? autoRulesEnabled : !autoRulesEnabled} onCheckedChange={setAutoRulesEnabled} />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <Filter className="h-4 w-4 text-gray-400" />
        <span className="text-sm text-gray-500">风险等级:</span>
        {['all', 'high', 'medium', 'low'].map(s => (
          <Button key={s} variant={filterSeverity === s ? 'default' : 'outline'} size="sm"
            onClick={() => setFilterSeverity(s)}>
            {s === 'all' ? '全部' : SEVERITY_CONFIG[s as keyof typeof SEVERITY_CONFIG].label}
          </Button>
        ))}
        <span className="text-sm text-gray-500 ml-2">状态:</span>
        {['all', 'pending', 'investigating', 'resolved', 'dismissed'].map(s => (
          <Button key={s} variant={filterStatus === s ? 'default' : 'outline'} size="sm"
            onClick={() => setFilterStatus(s)}>
            {s === 'all' ? '全部' : STATUS_CONFIG[s as keyof typeof STATUS_CONFIG].label}
          </Button>
        ))}
      </div>

      {/* Alert List */}
      <div className="space-y-3">
        {filteredAlerts.map(alert => {
          const severity = SEVERITY_CONFIG[alert.severity];
          const status = STATUS_CONFIG[alert.status];
          const StatusIcon = status.icon;
          return (
            <Card key={alert.id} className={`overflow-hidden border ${status.bg}`}>
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <AlertTriangle className={`h-4 w-4 ${alert.severity === 'high' ? 'text-red-500' : alert.severity === 'medium' ? 'text-amber-500' : 'text-blue-500'}`} />
                      <Badge className={severity.color}>{severity.label}</Badge>
                      <span className="flex items-center gap-1 text-xs font-medium">
                        <StatusIcon className={`h-3.5 w-3.5 ${status.color}`} />
                        <span className={status.color}>{status.label}</span>
                      </span>
                    </div>
                    <p className="text-sm font-medium text-gray-900">{alert.description}</p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                      <span>{alert.investor}</span>
                      {alert.amount && <span>${alert.amount.toLocaleString()}</span>}
                      <span>{alert.timestamp}</span>
                    </div>
                    {alert.actionNote && (
                      <div className="mt-2 text-xs text-gray-500 bg-white/50 p-2 rounded border">
                        <MessageSquare className="h-3 w-3 inline mr-1" />
                        {alert.actionNote}
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    {alert.status === 'pending' && (
                      <>
                        <Button size="sm" variant="outline" className="gap-1 text-blue-600 hover:bg-blue-50" onClick={() => handleAction(alert.id, 'investigating')}>
                          <Eye className="h-3 w-3" /> 开始调查
                        </Button>
                        <Button size="sm" variant="outline" className="gap-1 text-emerald-600 hover:bg-emerald-50" onClick={() => handleAction(alert.id, 'resolved')}>
                          <CheckCircle2 className="h-3 w-3" /> 解决
                        </Button>
                        <Button size="sm" variant="outline" className="gap-1 text-gray-500 hover:bg-gray-50" onClick={() => handleAction(alert.id, 'dismissed')}>
                          <XCircle className="h-3 w-3" /> 忽略
                        </Button>
                      </>
                    )}
                    {alert.status === 'investigating' && (
                      <>
                        <Button size="sm" variant="outline" className="gap-1 text-emerald-600 hover:bg-emerald-50" onClick={() => handleAction(alert.id, 'resolved')}>
                          <CheckCircle2 className="h-3 w-3" /> 标记解决
                        </Button>
                        <Button size="sm" variant="outline" className="gap-1 text-gray-500 hover:bg-gray-50" onClick={() => handleAction(alert.id, 'dismissed')}>
                          <XCircle className="h-3 w-3" /> 忽略
                        </Button>
                      </>
                    )}
                    {(alert.status === 'resolved' || alert.status === 'dismissed') && (
                      <Button size="sm" variant="ghost" className="gap-1 text-amber-600 hover:bg-amber-50" onClick={() => handleAction(alert.id, 'pending')}>
                        <Clock className="h-3 w-3" /> 重新打开
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}

        {filteredAlerts.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <Shield className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p className="text-lg font-medium">无匹配的预警记录</p>
            <p className="text-sm mt-1">调整筛选条件查看更多预警</p>
          </div>
        )}
      </div>
    </div>
  );
}
