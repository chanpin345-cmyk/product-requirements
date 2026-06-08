'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import {
  Shield,
  Plus,
  Edit,
  Trash2,
  AlertTriangle,
  Zap,
  TrendingUp,
  ArrowUpDown,
  Clock,
  CheckCircle2,
} from 'lucide-react';

interface RiskRule {
  id: string;
  name: string;
  description: string;
  category: 'transaction' | 'kyc' | 'whitelist' | 'compliance';
  conditions: string;
  action: 'flag' | 'block' | 'auto_approve' | 'notify';
  severity: 'low' | 'medium' | 'high' | 'critical';
  enabled: boolean;
  triggerCount: number;
  lastTriggered?: string;
}

const mockRules: RiskRule[] = [
  { id: '1', name: '大额交易审核', description: '单笔交易超过投资者类型限额时自动触发审核', category: 'transaction', conditions: '交易金额 > 投资者类型限额', action: 'block', severity: 'high', enabled: true, triggerCount: 23, lastTriggered: '2024-08-28 14:30' },
  { id: '2', name: '短时频繁交易', description: '同一投资者24小时内多次申购后赎回', category: 'transaction', conditions: '24h内申购+赎回 >= 3次', action: 'flag', severity: 'medium', enabled: true, triggerCount: 8, lastTriggered: '2024-08-27 09:15' },
  { id: '3', name: 'KYC基础自动通过', description: '身份OCR验证通过+活体检测通过自动审批', category: 'kyc', conditions: 'OCR置信度>95% & 活体通过', action: 'auto_approve', severity: 'low', enabled: true, triggerCount: 156, lastTriggered: '2024-08-28 11:00' },
  { id: '4', name: '高风险国家交易', description: '来自FATF黑名单国家/地区的交易', category: 'compliance', conditions: 'IP/地址在高风险名单', action: 'block', severity: 'critical', enabled: true, triggerCount: 2, lastTriggered: '2024-08-20 16:45' },
  { id: '5', name: '白名单异常添加', description: '同一发行方短时间内添加大量白名单', category: 'whitelist', conditions: '1h内添加>50个地址', action: 'flag', severity: 'medium', enabled: true, triggerCount: 1, lastTriggered: '2024-08-15 10:30' },
  { id: '6', name: '赎回压力预警', description: '单一产品赎回比例超过阈值', category: 'transaction', conditions: '24h赎回/总AUM > 15%', action: 'notify', severity: 'high', enabled: false, triggerCount: 0 },
  { id: '7', name: '同一设备多账户', description: '同一设备指纹关联多个投资者账户', category: 'kyc', conditions: '设备指纹关联>=3个账户', action: 'flag', severity: 'high', enabled: true, triggerCount: 5, lastTriggered: '2024-08-25 08:20' },
];

export default function AdminRiskRulesPage() {
  const [rules, setRules] = useState<RiskRule[]>(mockRules);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [selectedRule, setSelectedRule] = useState<RiskRule | null>(null);
  const [newRule, setNewRule] = useState({ name: '', category: 'transaction', action: 'flag', severity: 'medium', conditions: '', description: '' });

  const filtered = categoryFilter === 'all' ? rules : rules.filter(r => r.category === categoryFilter);

  const handleToggle = (id: string) => {
    let nextEnabled = false;
    setRules(prev => prev.map(r => {
      if (r.id !== id) return r;
      nextEnabled = !r.enabled;
      return { ...r, enabled: nextEnabled };
    }));
    toast.success(nextEnabled ? '规则已启用' : '规则已停用');
  };

  const handleDelete = (id: string) => {
    const target = rules.find((r) => r.id === id);
    setRules(prev => prev.filter(r => r.id !== id));
    toast.success('风控规则已删除', {
      description: target?.name || '已删除所选规则',
    });
  };

  const handleAdd = () => {
    if (!newRule.name.trim()) {
      toast.error('请填写规则名称');
      return;
    }
    const rule: RiskRule = {
      id: String(Date.now()),
      ...newRule,
      name: newRule.name.trim(),
      conditions: newRule.conditions.trim(),
      description: newRule.description.trim(),
      enabled: true,
      triggerCount: 0,
    } as RiskRule;
    setRules(prev => [rule, ...prev]);
    setShowAddDialog(false);
    setNewRule({ name: '', category: 'transaction', action: 'flag', severity: 'medium', conditions: '', description: '' });
    toast.success('风控规则已添加', {
      description: `${rule.name} 已加入当前规则集。`,
    });
  };

  const categoryLabel = (c: string) => {
    switch (c) {
      case 'transaction': return '交易监控';
      case 'kyc': return '合格投资者审核';
      case 'whitelist': return '白名单';
      case 'compliance': return '合规';
      default: return c;
    }
  };

  const actionLabel = (a: string) => {
    switch (a) {
      case 'flag': return '标记';
      case 'block': return '拦截';
      case 'auto_approve': return '自动通过';
      case 'notify': return '通知';
      default: return a;
    }
  };

  const severityColor = (s: string) => {
    switch (s) {
      case 'low': return 'bg-green-100 text-green-700';
      case 'medium': return 'bg-amber-100 text-amber-700';
      case 'high': return 'bg-orange-100 text-orange-700';
      case 'critical': return 'bg-red-100 text-red-700';
      default: return '';
    }
  };

  const severityLabel = (s: string) => {
    switch (s) {
      case 'low': return '低';
      case 'medium': return '中';
      case 'high': return '高';
      case 'critical': return '严重';
      default: return s;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">风控规则引擎</h1>
          <p className="text-gray-500 mt-1">可配置的自动化风控规则管理</p>
        </div>
        <Button onClick={() => setShowAddDialog(true)} className="gap-2">
          <Plus className="h-4 w-4" />添加规则
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg"><Shield className="h-5 w-5 text-blue-600" /></div>
            <div><p className="text-sm text-gray-500">总规则</p><p className="text-xl font-bold">{rules.length}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg"><CheckCircle2 className="h-5 w-5 text-green-600" /></div>
            <div><p className="text-sm text-gray-500">已启用</p><p className="text-xl font-bold">{rules.filter(r => r.enabled).length}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-amber-100 rounded-lg"><Zap className="h-5 w-5 text-amber-600" /></div>
            <div><p className="text-sm text-gray-500">今日触发</p><p className="text-xl font-bold">{rules.reduce((sum, r) => sum + r.triggerCount, 0)}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-lg"><AlertTriangle className="h-5 w-5 text-red-600" /></div>
            <div><p className="text-sm text-gray-500">严重级别</p><p className="text-xl font-bold">{rules.filter(r => r.severity === 'critical' && r.enabled).length}</p></div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="规则分类" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部分类</SelectItem>
            <SelectItem value="transaction">交易监控</SelectItem>
            <SelectItem value="kyc">合格投资者审核</SelectItem>
            <SelectItem value="whitelist">白名单</SelectItem>
            <SelectItem value="compliance">合规</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Rules List */}
      <div className="space-y-3">
        {filtered.map(rule => (
          <Card key={rule.id} className={!rule.enabled ? 'opacity-60' : ''}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Switch checked={rule.enabled} onCheckedChange={() => handleToggle(rule.id)} />
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{rule.name}</p>
                      <Badge variant="outline" className="text-xs">{categoryLabel(rule.category)}</Badge>
                      <Badge className={severityColor(rule.severity)}>{severityLabel(rule.severity)}</Badge>
                      <Badge variant="outline" className="text-xs">{actionLabel(rule.action)}</Badge>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">{rule.description}</p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                      <span>触发条件: {rule.conditions}</span>
                      <span>触发次数: {rule.triggerCount}</span>
                      {rule.lastTriggered && <span>最近触发: {rule.lastTriggered}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => { setSelectedRule(rule); setShowDetailDialog(true); }}>详情</Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(rule.id)} className="text-red-500 hover:text-red-700">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Add Rule Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>添加风控规则</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">规则名称</label>
              <Input value={newRule.name} onChange={e => setNewRule({ ...newRule, name: e.target.value })} placeholder="输入规则名称" />
            </div>
            <div>
              <label className="text-sm font-medium">规则描述</label>
              <Input value={newRule.description} onChange={e => setNewRule({ ...newRule, description: e.target.value })} placeholder="输入规则描述" />
            </div>
            <div>
              <label className="text-sm font-medium">触发条件</label>
              <Input value={newRule.conditions} onChange={e => setNewRule({ ...newRule, conditions: e.target.value })} placeholder="例: 交易金额 > $100,000" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-sm font-medium">分类</label>
                <Select value={newRule.category} onValueChange={v => setNewRule({ ...newRule, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="transaction">交易监控</SelectItem>
                    <SelectItem value="kyc">合格投资者审核</SelectItem>
                    <SelectItem value="whitelist">白名单</SelectItem>
                    <SelectItem value="compliance">合规</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">动作</label>
                <Select value={newRule.action} onValueChange={v => setNewRule({ ...newRule, action: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="flag">标记</SelectItem>
                    <SelectItem value="block">拦截</SelectItem>
                    <SelectItem value="auto_approve">自动通过</SelectItem>
                    <SelectItem value="notify">通知</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">严重级别</label>
                <Select value={newRule.severity} onValueChange={v => setNewRule({ ...newRule, severity: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">低</SelectItem>
                    <SelectItem value="medium">中</SelectItem>
                    <SelectItem value="high">高</SelectItem>
                    <SelectItem value="critical">严重</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>取消</Button>
            <Button onClick={handleAdd}>添加</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>规则详情</DialogTitle>
          </DialogHeader>
          {selectedRule && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-400">规则名称</p><p className="font-medium">{selectedRule.name}</p></div>
                <div><p className="text-xs text-gray-400">分类</p><p className="font-medium">{categoryLabel(selectedRule.category)}</p></div>
                <div><p className="text-xs text-gray-400">严重级别</p><Badge className={severityColor(selectedRule.severity)}>{severityLabel(selectedRule.severity)}</Badge></div>
                <div><p className="text-xs text-gray-400">动作</p><p className="font-medium">{actionLabel(selectedRule.action)}</p></div>
                <div><p className="text-xs text-gray-400">触发次数</p><p className="font-medium">{selectedRule.triggerCount}</p></div>
                <div><p className="text-xs text-gray-400">最近触发</p><p className="font-medium">{selectedRule.lastTriggered || '从未触发'}</p></div>
              </div>
              <div><p className="text-xs text-gray-400">描述</p><p className="font-medium">{selectedRule.description}</p></div>
              <div><p className="text-xs text-gray-400">触发条件</p><p className="font-mono text-sm bg-gray-50 p-2 rounded">{selectedRule.conditions}</p></div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
