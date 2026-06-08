'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertTriangle, Bell, CheckCircle2, Settings, Plus, Edit2, Trash2, Clock, ShieldAlert, ShieldCheck, FileCheck, XCircle, Eye, ChevronDown, ChevronUp, Mail, MessageSquare, Smartphone } from 'lucide-react';

// ============ Types ============

interface RiskControlConfig {
  productId: string;
  productName: string;
  largeRedemptionEnabled: boolean;
  largeRedemptionThreshold: number;
  largeRedemptionUnit: 'amount' | 'percent';
  largeSubscriptionEnabled: boolean;
  largeSubscriptionThreshold: number;
  largeSubscriptionUnit: 'amount' | 'percent';
  dailyRedemptionLimitEnabled: boolean;
  dailyRedemptionLimitPercent: number;
  singleWalletLimitEnabled: boolean;
  singleWalletDailyLimit: number;
  cooldownPeriodEnabled: boolean;
  cooldownPeriodHours: number;
  autoFreezeEnabled: boolean;
  autoFreezeThreshold: number;
  notificationEmail: boolean;
  notificationSms: boolean;
  notificationInApp: boolean;
  notificationEmailAddr: string;
}

interface PendingReview {
  id: string;
  type: 'redemption' | 'subscription';
  productName: string;
  productId: string;
  investorName: string;
  investorEmail: string;
  investorType: string;
  amount: number;
  shares: number;
  chain: string;
  walletAddress: string;
  submittedAt: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
}

interface AlertRule {
  id: string;
  name: string;
  product: string;
  productId: string;
  metric: string;
  metricLabel: string;
  threshold: number;
  unit: string;
  enabled: boolean;
  triggered: boolean;
  lastTriggered?: string;
  createdAt: string;
}

interface AlertEvent {
  id: string;
  ruleId: string;
  ruleName: string;
  product: string;
  severity: 'critical' | 'warning';
  message: string;
  timestamp: string;
  resolved: boolean;
}

// ============ Demo Data ============

const DEMO_RISK_CONTROLS: RiskControlConfig[] = [
  {
    productId: 'p1', productName: '全球美元货币市场基金',
    largeRedemptionEnabled: true, largeRedemptionThreshold: 100000, largeRedemptionUnit: 'amount',
    largeSubscriptionEnabled: true, largeSubscriptionThreshold: 100000, largeSubscriptionUnit: 'amount',
    dailyRedemptionLimitEnabled: true, dailyRedemptionLimitPercent: 5,
    singleWalletLimitEnabled: true, singleWalletDailyLimit: 50000,
    cooldownPeriodEnabled: false, cooldownPeriodHours: 24,
    autoFreezeEnabled: true, autoFreezeThreshold: 10,
    notificationEmail: true, notificationSms: false, notificationInApp: true,
    notificationEmailAddr: 'risk@globalfund.com',
  },
  {
    productId: 'p2', productName: '亚太投资级债券基金',
    largeRedemptionEnabled: true, largeRedemptionThreshold: 5, largeRedemptionUnit: 'percent',
    largeSubscriptionEnabled: true, largeSubscriptionThreshold: 200000, largeSubscriptionUnit: 'amount',
    dailyRedemptionLimitEnabled: true, dailyRedemptionLimitPercent: 3,
    singleWalletLimitEnabled: true, singleWalletDailyLimit: 80000,
    cooldownPeriodEnabled: true, cooldownPeriodHours: 48,
    autoFreezeEnabled: true, autoFreezeThreshold: 8,
    notificationEmail: true, notificationSms: true, notificationInApp: true,
    notificationEmailAddr: 'compliance@asiabond.com',
  },
  {
    productId: 'p3', productName: '标普500指数ETF',
    largeRedemptionEnabled: true, largeRedemptionThreshold: 500000, largeRedemptionUnit: 'amount',
    largeSubscriptionEnabled: true, largeSubscriptionThreshold: 500000, largeSubscriptionUnit: 'amount',
    dailyRedemptionLimitEnabled: false, dailyRedemptionLimitPercent: 5,
    singleWalletLimitEnabled: false, singleWalletDailyLimit: 200000,
    cooldownPeriodEnabled: false, cooldownPeriodHours: 24,
    autoFreezeEnabled: false, autoFreezeThreshold: 15,
    notificationEmail: true, notificationSms: false, notificationInApp: true,
    notificationEmailAddr: 'ops@sp500etf.com',
  },
  {
    productId: 'p7', productName: '星辰科技 Pre-IPO 股权',
    largeRedemptionEnabled: true, largeRedemptionThreshold: 2, largeRedemptionUnit: 'percent',
    largeSubscriptionEnabled: true, largeSubscriptionThreshold: 50000, largeSubscriptionUnit: 'amount',
    dailyRedemptionLimitEnabled: true, dailyRedemptionLimitPercent: 2,
    singleWalletLimitEnabled: true, singleWalletDailyLimit: 30000,
    cooldownPeriodEnabled: true, cooldownPeriodHours: 72,
    autoFreezeEnabled: true, autoFreezeThreshold: 5,
    notificationEmail: true, notificationSms: true, notificationInApp: true,
    notificationEmailAddr: 'risk@xingchen.com',
  },
  {
    productId: 'p8', productName: '鼎盛全球私募股权基金 I',
    largeRedemptionEnabled: true, largeRedemptionThreshold: 1, largeRedemptionUnit: 'percent',
    largeSubscriptionEnabled: true, largeSubscriptionThreshold: 100000, largeSubscriptionUnit: 'amount',
    dailyRedemptionLimitEnabled: true, dailyRedemptionLimitPercent: 1,
    singleWalletLimitEnabled: true, singleWalletDailyLimit: 50000,
    cooldownPeriodEnabled: true, cooldownPeriodHours: 96,
    autoFreezeEnabled: true, autoFreezeThreshold: 3,
    notificationEmail: true, notificationSms: true, notificationInApp: true,
    notificationEmailAddr: 'compliance@dingsheng.com',
  },
];

const DEMO_PENDING_REVIEWS: PendingReview[] = [
  { id: 'pr1', type: 'redemption', productName: '全球美元货币市场基金', productId: 'p1', investorName: '张伟', investorEmail: 'zhangwei@example.com', investorType: '合格个人', amount: 150000, shares: 150000, chain: 'Ethereum', walletAddress: '0x742d...3a1f', submittedAt: '2025-01-15 14:30', reason: '触发大额赎回审核阈值(>$100,000)', status: 'pending' },
  { id: 'pr2', type: 'subscription', productName: '亚太投资级债券基金', productId: 'p2', investorName: '李明', investorEmail: 'liming@example.com', investorType: '合格个人', amount: 250000, shares: 2500, chain: 'Ethereum', walletAddress: '0x8f3e...7b2c', submittedAt: '2025-01-15 11:20', reason: '触发大额申购审核阈值(>$200,000)', status: 'pending' },
  { id: 'pr3', type: 'redemption', productName: '星辰科技 Pre-IPO 股权', productId: 'p7', investorName: '华信资产管理有限公司', investorEmail: 'huaxin@corp.com', investorType: '合格机构', amount: 80000, shares: 8000, chain: 'Ethereum', walletAddress: '0x5a9c...4d8e', submittedAt: '2025-01-15 09:15', reason: '触发大额赎回审核阈值(>2%流通量)', status: 'pending' },
  { id: 'pr4', type: 'subscription', productName: '鼎盛全球私募股权基金 I', productId: 'p8', investorName: '鼎盛基金管理公司', investorEmail: 'dingsheng@fund.com', investorType: '合格机构', amount: 500000, shares: 5000, chain: 'Ethereum', walletAddress: '0x2b7f...9e3a', submittedAt: '2025-01-14 16:45', reason: '触发大额申购审核阈值(>$100,000)', status: 'pending' },
  { id: 'pr5', type: 'redemption', productName: '亚太投资级债券基金', productId: 'p2', investorName: '陈静', investorEmail: 'chenjing@example.com', investorType: '普通个人', amount: 120000, shares: 1200, chain: 'Arbitrum', walletAddress: '0x4d2a...1c5f', submittedAt: '2025-01-14 10:30', reason: '触发大额赎回审核阈值(>5%流通量)', status: 'approved' },
  { id: 'pr6', type: 'subscription', productName: '全球美元货币市场基金', productId: 'p1', investorName: '赵磊', investorEmail: 'zhaolei@example.com', investorType: '合格个人', amount: 200000, shares: 200000, chain: 'Polygon', walletAddress: '0x6e8b...2a7d', submittedAt: '2025-01-13 15:20', reason: '触发大额申购审核阈值(>$100,000)', status: 'rejected' },
];

const DEMO_RULES: AlertRule[] = [
  { id: 'r1', name: '货币基金赎回率预警', product: '全球美元货币市场基金', productId: 'p1', metric: 'redemption_circulation', metricLabel: '赎回占流通量比', threshold: 10, unit: '%', enabled: true, triggered: false, createdAt: '2025-01-01' },
  { id: 'r2', name: '债券基金赎回率预警', product: '亚太投资级债券基金', productId: 'p2', metric: 'redemption_circulation', metricLabel: '赎回占流通量比', threshold: 8, unit: '%', enabled: true, triggered: true, lastTriggered: '2025-01-12', createdAt: '2025-01-01' },
  { id: 'r3', name: 'ETF净值波动预警', product: '标普500指数ETF', productId: 'p3', metric: 'nav_drop', metricLabel: 'NAV日跌幅', threshold: 5, unit: '%', enabled: true, triggered: false, createdAt: '2025-01-02' },
  { id: 'r4', name: 'Pre-IPO赎回预警', product: '星辰科技 Pre-IPO 股权', productId: 'p7', metric: 'redemption_total', metricLabel: '赎回占总发行量比', threshold: 5, unit: '%', enabled: true, triggered: false, createdAt: '2025-01-05' },
  { id: 'r5', name: '私募基金赎回预警', product: '鼎盛全球私募股权基金 I', productId: 'p8', metric: 'redemption_total', metricLabel: '赎回占总发行量比', threshold: 3, unit: '%', enabled: true, triggered: true, lastTriggered: '2025-01-14', createdAt: '2025-01-06' },
];

const DEMO_EVENTS: AlertEvent[] = [
  { id: 'e1', ruleId: 'r2', ruleName: '债券基金赎回率预警', product: '亚太投资级债券基金', severity: 'critical', message: '赎回占流通量比例达到 9.2%，超过阈值 8%', timestamp: '2025-01-12T10:30:00Z', resolved: false },
  { id: 'e2', ruleId: 'r5', ruleName: '私募基金赎回预警', product: '鼎盛全球私募股权基金 I', severity: 'warning', message: '赎回占总发行量比例达到 3.5%，超过阈值 3%', timestamp: '2025-01-14T15:20:00Z', resolved: false },
  { id: 'e3', ruleId: 'r1', ruleName: '货币基金赎回率预警', product: '全球美元货币市场基金', severity: 'warning', message: '赎回占流通量比例达到 7.8%，接近阈值 10%', timestamp: '2025-01-10T08:15:00Z', resolved: true },
];

const METRIC_OPTIONS = [
  { value: 'redemption_circulation', label: '赎回占流通量比', unit: '%' },
  { value: 'redemption_total', label: '赎回占总发行量比', unit: '%' },
  { value: 'nav_drop', label: 'NAV日跌幅', unit: '%' },
  { value: 'subscription_surge', label: '申购激增(日环比)', unit: '%' },
  { value: 'holder_drop', label: '持有人数减少', unit: '%' },
];

// ============ Component ============

export default function IssuerRiskManagementPage() {
  const [riskControls, setRiskControls] = useState<RiskControlConfig[]>(DEMO_RISK_CONTROLS);
  const [pendingReviews, setPendingReviews] = useState<PendingReview[]>(DEMO_PENDING_REVIEWS);
  const [rules, setRules] = useState<AlertRule[]>(DEMO_RULES);
  const [events, setEvents] = useState<AlertEvent[]>(DEMO_EVENTS);
  const [activeTab, setActiveTab] = useState('risk-control');

  // Risk control state
  const [editingControl, setEditingControl] = useState<RiskControlConfig | null>(null);
  const [expandedProduct, setExpandedProduct] = useState<string | null>(null);

  // Alert rule state
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingRule, setEditingRule] = useState<AlertRule | null>(null);
  const [newRule, setNewRule] = useState({ name: '', product: '', metric: 'redemption_circulation', threshold: 10 });
  const [selectedEvent, setSelectedEvent] = useState<AlertEvent | null>(null);

  // Review state
  const [reviewingItem, setReviewingItem] = useState<PendingReview | null>(null);
  const [reviewAction, setReviewAction] = useState<'approve' | 'reject' | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // ============ Risk Control Handlers ============

  const updateRiskControl = (productId: string, updates: Partial<RiskControlConfig>) => {
    setRiskControls(prev => prev.map(rc => rc.productId === productId ? { ...rc, ...updates } : rc));
    if (editingControl && editingControl.productId === productId) {
      setEditingControl(prev => prev ? { ...prev, ...updates } : null);
    }
  };

  // ============ Alert Rule Handlers ============

  const handleToggleRule = (ruleId: string) => {
    setRules(prev => prev.map(r => r.id === ruleId ? { ...r, enabled: !r.enabled } : r));
  };

  const handleDeleteRule = (ruleId: string) => {
    setRules(prev => prev.filter(r => r.id !== ruleId));
  };

  const handleAddRule = () => {
    const metricOption = METRIC_OPTIONS.find(m => m.value === newRule.metric);
    const rule: AlertRule = {
      id: `r${Date.now()}`, name: newRule.name, product: newRule.product, productId: '',
      metric: newRule.metric as AlertRule['metric'], metricLabel: metricOption?.label || '',
      threshold: newRule.threshold, unit: metricOption?.unit || '%',
      enabled: true, triggered: false, createdAt: new Date().toISOString().split('T')[0],
    };
    setRules(prev => [...prev, rule]);
    setShowAddDialog(false);
    setNewRule({ name: '', product: '', metric: 'redemption_circulation', threshold: 10 });
  };

  const handleResolveEvent = (eventId: string) => {
    setEvents(prev => prev.map(e => e.id === eventId ? { ...e, resolved: true } : e));
  };

  // ============ Review Handlers ============

  const handleReviewAction = (item: PendingReview, action: 'approve' | 'reject') => {
    setReviewingItem(item);
    setReviewAction(action);
    setRejectReason('');
  };

  const confirmReviewAction = () => {
    if (!reviewingItem || !reviewAction) return;
    setPendingReviews(prev => prev.map(pr =>
      pr.id === reviewingItem.id ? { ...pr, status: reviewAction === 'approve' ? 'approved' : 'rejected' } : pr
    ));
    setReviewingItem(null);
    setReviewAction(null);
    setRejectReason('');
  };

  const pendingCount = pendingReviews.filter(r => r.status === 'pending').length;
  const approvedCount = pendingReviews.filter(r => r.status === 'approved').length;
  const rejectedCount = pendingReviews.filter(r => r.status === 'rejected').length;
  const activeAlerts = events.filter(e => !e.resolved);
  const triggeredRules = rules.filter(r => r.triggered);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">风控与预警管理</h1>
          <p className="text-sm text-muted-foreground mt-1">对发行的RWA资产进行风控管理、大额审核和预警配置</p>
        </div>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-50"><Settings className="h-5 w-5 text-blue-600" /></div>
              <div><p className="text-sm text-muted-foreground">风控产品</p><p className="text-2xl font-bold">{riskControls.length}</p></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-50"><FileCheck className="h-5 w-5 text-orange-600" /></div>
              <div><p className="text-sm text-muted-foreground">待审核</p><p className="text-2xl font-bold text-orange-600">{pendingCount}</p></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-50"><AlertTriangle className="h-5 w-5 text-red-600" /></div>
              <div><p className="text-sm text-muted-foreground">已触发规则</p><p className="text-2xl font-bold text-red-600">{triggeredRules.length}</p></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-50"><Bell className="h-5 w-5 text-amber-600" /></div>
              <div><p className="text-sm text-muted-foreground">活跃预警</p><p className="text-2xl font-bold text-amber-600">{activeAlerts.length}</p></div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-50"><CheckCircle2 className="h-5 w-5 text-green-600" /></div>
              <div><p className="text-sm text-muted-foreground">已审核通过</p><p className="text-2xl font-bold">{approvedCount}</p></div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tab 页签 */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="risk-control" className="gap-1"><ShieldCheck className="h-4 w-4" />风控配置</TabsTrigger>
          <TabsTrigger value="pending-review" className="gap-1"><FileCheck className="h-4 w-4" />大额审核{pendingCount > 0 && <Badge className="ml-1 bg-orange-100 text-orange-700 text-xs">{pendingCount}</Badge>}</TabsTrigger>
          <TabsTrigger value="alert-rules" className="gap-1"><Bell className="h-4 w-4" />预警规则</TabsTrigger>
          <TabsTrigger value="alert-events" className="gap-1"><AlertTriangle className="h-4 w-4" />预警事件{activeAlerts.length > 0 && <Badge className="ml-1 bg-red-100 text-red-700 text-xs">{activeAlerts.length}</Badge>}</TabsTrigger>
          <TabsTrigger value="notification" className="gap-1"><Mail className="h-4 w-4" />通知设置</TabsTrigger>
        </TabsList>

        {/* ========== Tab 1: 风控配置 ========== */}
        <TabsContent value="risk-control" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>RWA资产风控配置</CardTitle>
              <CardDescription>对每个RWA资产设定大额审核阈值、日赎回限额、单钱包限额等风控规则</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {riskControls.map(rc => {
                  const isExpanded = expandedProduct === rc.productId;
                  return (
                    <div key={rc.productId} className="border rounded-lg">
                      <div className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/30" onClick={() => setExpandedProduct(isExpanded ? null : rc.productId)}>
                        <div className="flex items-center gap-3">
                          <ShieldAlert className="h-5 w-5 text-blue-600" />
                          <div>
                            <span className="font-medium">{rc.productName}</span>
                            <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                              {rc.largeRedemptionEnabled && <Badge variant="outline" className="text-xs">大额赎回审核: {rc.largeRedemptionThreshold}{rc.largeRedemptionUnit === 'percent' ? '%' : '份'}</Badge>}
                              {rc.largeSubscriptionEnabled && <Badge variant="outline" className="text-xs">大额申购审核: {rc.largeSubscriptionThreshold}{rc.largeSubscriptionUnit === 'percent' ? '%' : '份'}</Badge>}
                              {rc.dailyRedemptionLimitEnabled && <Badge variant="outline" className="text-xs">日赎回上限: {rc.dailyRedemptionLimitPercent}%</Badge>}
                              {rc.autoFreezeEnabled && <Badge variant="outline" className="text-xs text-red-600">自动冻结: {rc.autoFreezeThreshold}%</Badge>}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setEditingControl(rc); }}>
                            <Edit2 className="h-4 w-4 mr-1" />编辑
                          </Button>
                          {isExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                        </div>
                      </div>
                      {isExpanded && (
                        <div className="border-t p-4 bg-muted/10">
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-3">
                              <h4 className="font-medium text-sm flex items-center gap-1"><Settings className="h-4 w-4" />赎回风控</h4>
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-muted-foreground">大额赎回审核</span>
                                <div className="flex items-center gap-2">
                                  <Switch checked={rc.largeRedemptionEnabled} onCheckedChange={(v) => updateRiskControl(rc.productId, { largeRedemptionEnabled: v })} />
                                  {rc.largeRedemptionEnabled && <span className="font-medium">{rc.largeRedemptionThreshold} {rc.largeRedemptionUnit === 'percent' ? '% 流通量' : '份'}</span>}
                                </div>
                              </div>
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-muted-foreground">日赎回总量限制</span>
                                <div className="flex items-center gap-2">
                                  <Switch checked={rc.dailyRedemptionLimitEnabled} onCheckedChange={(v) => updateRiskControl(rc.productId, { dailyRedemptionLimitEnabled: v })} />
                                  {rc.dailyRedemptionLimitEnabled && <span className="font-medium">{rc.dailyRedemptionLimitPercent}% 流通量/天</span>}
                                </div>
                              </div>
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-muted-foreground">单钱包日限额</span>
                                <div className="flex items-center gap-2">
                                  <Switch checked={rc.singleWalletLimitEnabled} onCheckedChange={(v) => updateRiskControl(rc.productId, { singleWalletLimitEnabled: v })} />
                                  {rc.singleWalletLimitEnabled && <span className="font-medium">{rc.singleWalletDailyLimit.toLocaleString()} 份/天</span>}
                                </div>
                              </div>
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-muted-foreground">赎回冷却期</span>
                                <div className="flex items-center gap-2">
                                  <Switch checked={rc.cooldownPeriodEnabled} onCheckedChange={(v) => updateRiskControl(rc.productId, { cooldownPeriodEnabled: v })} />
                                  {rc.cooldownPeriodEnabled && <span className="font-medium">{rc.cooldownPeriodHours} 小时</span>}
                                </div>
                              </div>
                            </div>
                            <div className="space-y-3">
                              <h4 className="font-medium text-sm flex items-center gap-1"><ShieldAlert className="h-4 w-4" />申购风控 &amp; 自动化</h4>
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-muted-foreground">大额申购审核</span>
                                <div className="flex items-center gap-2">
                                  <Switch checked={rc.largeSubscriptionEnabled} onCheckedChange={(v) => updateRiskControl(rc.productId, { largeSubscriptionEnabled: v })} />
                                  {rc.largeSubscriptionEnabled && <span className="font-medium">{rc.largeSubscriptionThreshold} {rc.largeSubscriptionUnit === 'percent' ? '% 流通量' : '份'}</span>}
                                </div>
                              </div>
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-muted-foreground text-red-600">自动冻结触发</span>
                                <div className="flex items-center gap-2">
                                  <Switch checked={rc.autoFreezeEnabled} onCheckedChange={(v) => updateRiskControl(rc.productId, { autoFreezeEnabled: v })} />
                                  {rc.autoFreezeEnabled && <span className="font-medium text-red-600">赎回达 {rc.autoFreezeThreshold}% 自动冻结</span>}
                                </div>
                              </div>
                              <div className="mt-4 pt-3 border-t">
                                <h4 className="font-medium text-sm flex items-center gap-1 mb-2"><Bell className="h-4 w-4" />通知方式</h4>
                                <div className="flex items-center gap-3 text-sm">
                                  <span className={`flex items-center gap-1 ${rc.notificationEmail ? 'text-green-600' : 'text-muted-foreground'}`}><Mail className="h-3 w-3" />邮件</span>
                                  <span className={`flex items-center gap-1 ${rc.notificationSms ? 'text-green-600' : 'text-muted-foreground'}`}><Smartphone className="h-3 w-3" />短信</span>
                                  <span className={`flex items-center gap-1 ${rc.notificationInApp ? 'text-green-600' : 'text-muted-foreground'}`}><MessageSquare className="h-3 w-3" />站内信</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ========== Tab 2: 大额审核 ========== */}
        <TabsContent value="pending-review" className="space-y-4">
          <div className="flex items-center gap-3">
            <Badge className="bg-orange-100 text-orange-700">待审核 {pendingCount}</Badge>
            <Badge className="bg-green-100 text-green-700">已通过 {approvedCount}</Badge>
            <Badge className="bg-red-100 text-red-700">已拒绝 {rejectedCount}</Badge>
          </div>
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-3">
                {pendingReviews.map(item => (
                  <div key={item.id} className={`flex items-center justify-between p-4 rounded-lg border ${
                    item.status === 'pending' ? 'border-orange-200 bg-orange-50/30' :
                    item.status === 'approved' ? 'border-green-200 bg-green-50/30 opacity-70' :
                    'border-red-200 bg-red-50/30 opacity-70'
                  }`}>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <Badge className={item.type === 'redemption' ? 'bg-red-100 text-red-700 text-xs' : 'bg-blue-100 text-blue-700 text-xs'}>
                          {item.type === 'redemption' ? '大额赎回' : '大额申购'}
                        </Badge>
                        <span className="font-medium">{item.productName}</span>
                        {item.status === 'pending' && <Badge className="bg-orange-100 text-orange-700 text-xs">待审核</Badge>}
                        {item.status === 'approved' && <Badge className="bg-green-100 text-green-700 text-xs">已通过</Badge>}
                        {item.status === 'rejected' && <Badge className="bg-red-100 text-red-700 text-xs">已拒绝</Badge>}
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 mt-2 text-sm text-muted-foreground">
                        <span>投资者: {item.investorName} ({item.investorType})</span>
                        <span>金额: <strong className="text-foreground">{item.amount.toLocaleString()}</strong> 份</span>
                        <span>链: {item.chain} · {item.walletAddress}</span>
                        <span>提交: {item.submittedAt}</span>
                      </div>
                      <p className="text-xs text-orange-600 mt-1">触发原因: {item.reason}</p>
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      {item.status === 'pending' ? (
                        <>
                          <Button size="sm" variant="outline" className="gap-1" onClick={() => setReviewingItem(item)}><Eye className="h-3 w-3" />详情</Button>
                          <Button size="sm" className="gap-1 bg-green-600 hover:bg-green-700" onClick={() => handleReviewAction(item, 'approve')}><CheckCircle2 className="h-3 w-3" />通过</Button>
                          <Button size="sm" variant="outline" className="gap-1 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => handleReviewAction(item, 'reject')}><XCircle className="h-3 w-3" />拒绝</Button>
                        </>
                      ) : (
                        <Button size="sm" variant="ghost" className="gap-1" onClick={() => setReviewingItem(item)}><Eye className="h-3 w-3" />查看</Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ========== Tab 3: 预警规则 ========== */}
        <TabsContent value="alert-rules" className="space-y-4">
          <div className="flex items-center justify-end">
            <Button className="gap-2" onClick={() => setShowAddDialog(true)}><Plus className="h-4 w-4" />新增规则</Button>
          </div>
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-3">
                {rules.map(rule => (
                  <div key={rule.id} className={`flex items-center justify-between p-4 rounded-lg border ${rule.triggered ? 'border-red-200 bg-red-50/50' : rule.enabled ? 'border-border' : 'border-border bg-muted/30 opacity-60'}`}>
                    <div className="flex items-center gap-4 flex-1">
                      <Switch checked={rule.enabled} onCheckedChange={() => handleToggleRule(rule.id)} />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{rule.name}</span>
                          {rule.triggered && <Badge className="bg-red-100 text-red-700 text-xs">已触发</Badge>}
                          {!rule.enabled && <Badge className="bg-gray-100 text-gray-500 text-xs">已禁用</Badge>}
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
                          <span>{rule.product}</span><span>|</span>
                          <span>{rule.metricLabel} ≥ {rule.threshold}{rule.unit}</span>
                          {rule.lastTriggered && <><span>|</span><span className="text-red-500">上次触发: {rule.lastTriggered}</span></>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setEditingRule(rule)}><Edit2 className="h-4 w-4" /></Button>
                      <Button size="sm" variant="ghost" className="text-red-500 hover:text-red-700" onClick={() => handleDeleteRule(rule.id)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ========== Tab 4: 预警事件 ========== */}
        <TabsContent value="alert-events" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Bell className="h-5 w-5" />预警事件</CardTitle>
            </CardHeader>
            <CardContent>
              {events.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">暂无预警事件</p>
              ) : (
                <div className="space-y-3">
                  {events.map(event => (
                    <div key={event.id} className={`flex items-center justify-between p-4 rounded-lg border ${event.resolved ? 'border-border bg-muted/30 opacity-60' : event.severity === 'critical' ? 'border-red-200 bg-red-50/50' : 'border-orange-200 bg-orange-50/50'}`}>
                      <div className="flex items-center gap-3 flex-1">
                        {event.severity === 'critical' ? <AlertTriangle className="h-5 w-5 text-red-500 shrink-0" /> : <Bell className="h-5 w-5 text-orange-500 shrink-0" />}
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{event.ruleName}</span>
                            <Badge className={event.severity === 'critical' ? 'bg-red-100 text-red-700 text-xs' : 'bg-orange-100 text-orange-700 text-xs'}>{event.severity === 'critical' ? '严重' : '警告'}</Badge>
                            {event.resolved && <Badge className="bg-green-100 text-green-700 text-xs">已处理</Badge>}
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">{event.message}</p>
                          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(event.timestamp).toLocaleString('zh-CN')}</p>
                        </div>
                      </div>
                      {!event.resolved && (
                        <div className="flex items-center gap-2 ml-4">
                          <Button size="sm" variant="outline" onClick={() => setSelectedEvent(event)}>查看详情</Button>
                          <Button size="sm" onClick={() => handleResolveEvent(event.id)}>标记已处理</Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ========== Tab 5: 通知设置 ========== */}
        <TabsContent value="notification" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>预警通知方式配置</CardTitle>
              <CardDescription>设定各RWA产品触发预警时的通知方式</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {riskControls.map(rc => (
                  <div key={rc.productId} className="flex items-center justify-between p-4 rounded-lg border">
                    <div className="flex-1">
                      <span className="font-medium">{rc.productName}</span>
                      <p className="text-sm text-muted-foreground mt-1">通知邮箱: {rc.notificationEmailAddr}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <Mail className="h-4 w-4 text-muted-foreground" />
                        <span>邮件</span>
                        <Switch checked={rc.notificationEmail} onCheckedChange={(v) => updateRiskControl(rc.productId, { notificationEmail: v })} />
                      </label>
                      <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <Smartphone className="h-4 w-4 text-muted-foreground" />
                        <span>短信</span>
                        <Switch checked={rc.notificationSms} onCheckedChange={(v) => updateRiskControl(rc.productId, { notificationSms: v })} />
                      </label>
                      <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <MessageSquare className="h-4 w-4 text-muted-foreground" />
                        <span>站内信</span>
                        <Switch checked={rc.notificationInApp} onCheckedChange={(v) => updateRiskControl(rc.productId, { notificationInApp: v })} />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ========== Dialogs ========== */}

      {/* 风控编辑对话框 */}
      <Dialog open={!!editingControl} onOpenChange={() => setEditingControl(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>编辑风控配置 - {editingControl?.productName}</DialogTitle>
            <DialogDescription>调整该RWA资产的风控规则和审核阈值</DialogDescription>
          </DialogHeader>
          {editingControl && (
            <div className="space-y-6">
              <div>
                <h4 className="font-medium mb-3 flex items-center gap-1"><Settings className="h-4 w-4" />大额赎回审核</h4>
                <div className="flex items-center gap-3 mb-3">
                  <Switch checked={editingControl.largeRedemptionEnabled} onCheckedChange={(v) => setEditingControl(prev => prev ? { ...prev, largeRedemptionEnabled: v } : null)} />
                  <span className="text-sm">{editingControl.largeRedemptionEnabled ? '已启用' : '已关闭'}</span>
                </div>
                {editingControl.largeRedemptionEnabled && (
                  <div className="grid grid-cols-3 gap-3 items-end">
                    <div>
                      <label className="text-xs text-muted-foreground">阈值类型</label>
                      <select className="w-full p-2 border rounded-md bg-background text-sm" value={editingControl.largeRedemptionUnit} onChange={e => setEditingControl(prev => prev ? { ...prev, largeRedemptionUnit: e.target.value as 'amount' | 'percent' } : null)}>
                        <option value="amount">固定份额</option>
                        <option value="percent">流通量百分比</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">阈值</label>
                      <Input type="number" value={editingControl.largeRedemptionThreshold} onChange={e => setEditingControl(prev => prev ? { ...prev, largeRedemptionThreshold: Number(e.target.value) } : null)} />
                    </div>
                    <p className="text-sm text-muted-foreground pb-2">{editingControl.largeRedemptionUnit === 'percent' ? '% 流通量' : '份'}</p>
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-medium mb-3 flex items-center gap-1"><Settings className="h-4 w-4" />大额申购审核</h4>
                <div className="flex items-center gap-3 mb-3">
                  <Switch checked={editingControl.largeSubscriptionEnabled} onCheckedChange={(v) => setEditingControl(prev => prev ? { ...prev, largeSubscriptionEnabled: v } : null)} />
                  <span className="text-sm">{editingControl.largeSubscriptionEnabled ? '已启用' : '已关闭'}</span>
                </div>
                {editingControl.largeSubscriptionEnabled && (
                  <div className="grid grid-cols-3 gap-3 items-end">
                    <div>
                      <label className="text-xs text-muted-foreground">阈值类型</label>
                      <select className="w-full p-2 border rounded-md bg-background text-sm" value={editingControl.largeSubscriptionUnit} onChange={e => setEditingControl(prev => prev ? { ...prev, largeSubscriptionUnit: e.target.value as 'amount' | 'percent' } : null)}>
                        <option value="amount">固定份额</option>
                        <option value="percent">流通量百分比</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">阈值</label>
                      <Input type="number" value={editingControl.largeSubscriptionThreshold} onChange={e => setEditingControl(prev => prev ? { ...prev, largeSubscriptionThreshold: Number(e.target.value) } : null)} />
                    </div>
                    <p className="text-sm text-muted-foreground pb-2">{editingControl.largeSubscriptionUnit === 'percent' ? '% 流通量' : '份'}</p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="font-medium mb-2 text-sm">日赎回总量限制</h4>
                  <div className="flex items-center gap-2">
                    <Switch checked={editingControl.dailyRedemptionLimitEnabled} onCheckedChange={(v) => setEditingControl(prev => prev ? { ...prev, dailyRedemptionLimitEnabled: v } : null)} />
                    {editingControl.dailyRedemptionLimitEnabled && (
                      <div className="flex items-center gap-1">
                        <Input type="number" className="w-20" value={editingControl.dailyRedemptionLimitPercent} onChange={e => setEditingControl(prev => prev ? { ...prev, dailyRedemptionLimitPercent: Number(e.target.value) } : null)} />
                        <span className="text-sm">% 流通量/天</span>
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <h4 className="font-medium mb-2 text-sm">单钱包日限额</h4>
                  <div className="flex items-center gap-2">
                    <Switch checked={editingControl.singleWalletLimitEnabled} onCheckedChange={(v) => setEditingControl(prev => prev ? { ...prev, singleWalletLimitEnabled: v } : null)} />
                    {editingControl.singleWalletLimitEnabled && (
                      <div className="flex items-center gap-1">
                        <Input type="number" className="w-28" value={editingControl.singleWalletDailyLimit} onChange={e => setEditingControl(prev => prev ? { ...prev, singleWalletDailyLimit: Number(e.target.value) } : null)} />
                        <span className="text-sm">份/天</span>
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <h4 className="font-medium mb-2 text-sm">赎回冷却期</h4>
                  <div className="flex items-center gap-2">
                    <Switch checked={editingControl.cooldownPeriodEnabled} onCheckedChange={(v) => setEditingControl(prev => prev ? { ...prev, cooldownPeriodEnabled: v } : null)} />
                    {editingControl.cooldownPeriodEnabled && (
                      <div className="flex items-center gap-1">
                        <Input type="number" className="w-20" value={editingControl.cooldownPeriodHours} onChange={e => setEditingControl(prev => prev ? { ...prev, cooldownPeriodHours: Number(e.target.value) } : null)} />
                        <span className="text-sm">小时</span>
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <h4 className="font-medium mb-2 text-sm text-red-600">自动冻结触发</h4>
                  <div className="flex items-center gap-2">
                    <Switch checked={editingControl.autoFreezeEnabled} onCheckedChange={(v) => setEditingControl(prev => prev ? { ...prev, autoFreezeEnabled: v } : null)} />
                    {editingControl.autoFreezeEnabled && (
                      <div className="flex items-center gap-1">
                        <span className="text-sm">赎回达</span>
                        <Input type="number" className="w-20" value={editingControl.autoFreezeThreshold} onChange={e => setEditingControl(prev => prev ? { ...prev, autoFreezeThreshold: Number(e.target.value) } : null)} />
                        <span className="text-sm text-red-600">% 自动冻结</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="border-t pt-4">
                <h4 className="font-medium mb-3 text-sm flex items-center gap-1"><Mail className="h-4 w-4" />通知设置</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-sm cursor-pointer"><Mail className="h-4 w-4" />邮件通知</label>
                    <Switch checked={editingControl.notificationEmail} onCheckedChange={(v) => setEditingControl(prev => prev ? { ...prev, notificationEmail: v } : null)} />
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-sm cursor-pointer"><Smartphone className="h-4 w-4" />短信通知</label>
                    <Switch checked={editingControl.notificationSms} onCheckedChange={(v) => setEditingControl(prev => prev ? { ...prev, notificationSms: v } : null)} />
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-sm cursor-pointer"><MessageSquare className="h-4 w-4" />站内信通知</label>
                    <Switch checked={editingControl.notificationInApp} onCheckedChange={(v) => setEditingControl(prev => prev ? { ...prev, notificationInApp: v } : null)} />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">通知邮箱</label>
                    <Input value={editingControl.notificationEmailAddr} onChange={e => setEditingControl(prev => prev ? { ...prev, notificationEmailAddr: e.target.value } : null)} />
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingControl(null)}>取消</Button>
            <Button onClick={() => {
              if (editingControl) {
                setRiskControls(prev => prev.map(rc => rc.productId === editingControl.productId ? editingControl : rc));
                setEditingControl(null);
              }
            }}>保存配置</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 大额审核详情对话框 */}
      <Dialog open={!!reviewingItem && !reviewAction} onOpenChange={() => setReviewingItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{reviewingItem?.type === 'redemption' ? '大额赎回' : '大额申购'}审核详情</DialogTitle>
          </DialogHeader>
          {reviewingItem && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-muted-foreground">产品:</span> {reviewingItem.productName}</div>
                <div><span className="text-muted-foreground">类型:</span> <Badge className={reviewingItem.type === 'redemption' ? 'bg-red-100 text-red-700 text-xs' : 'bg-blue-100 text-blue-700 text-xs'}>{reviewingItem.type === 'redemption' ? '赎回' : '申购'}</Badge></div>
                <div><span className="text-muted-foreground">投资者:</span> {reviewingItem.investorName}</div>
                <div><span className="text-muted-foreground">投资者类型:</span> {reviewingItem.investorType}</div>
                <div><span className="text-muted-foreground">金额:</span> <strong>{reviewingItem.amount.toLocaleString()}</strong> 份</div>
                <div><span className="text-muted-foreground">份额:</span> {reviewingItem.shares.toLocaleString()}</div>
                <div><span className="text-muted-foreground">链:</span> {reviewingItem.chain}</div>
                <div><span className="text-muted-foreground">钱包:</span> {reviewingItem.walletAddress}</div>
                <div className="col-span-2"><span className="text-muted-foreground">提交时间:</span> {reviewingItem.submittedAt}</div>
                <div className="col-span-2"><span className="text-muted-foreground">触发原因:</span> <span className="text-orange-600">{reviewingItem.reason}</span></div>
                <div className="col-span-2"><span className="text-muted-foreground">邮箱:</span> {reviewingItem.investorEmail}</div>
              </div>
              {reviewingItem.status === 'pending' && (
                <div className="flex gap-2 pt-3 border-t">
                  <Button className="flex-1 gap-1 bg-green-600 hover:bg-green-700" onClick={() => handleReviewAction(reviewingItem, 'approve')}><CheckCircle2 className="h-4 w-4" />通过</Button>
                  <Button className="flex-1 gap-1" variant="outline" onClick={() => handleReviewAction(reviewingItem, 'reject')}><XCircle className="h-4 w-4 text-red-500" />拒绝</Button>
                </div>
              )}
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => setReviewingItem(null)}>关闭</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 审核确认对话框 */}
      <Dialog open={!!reviewAction} onOpenChange={() => { setReviewAction(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{reviewAction === 'approve' ? '确认通过' : '确认拒绝'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm">
              {reviewAction === 'approve'
                ? `确认通过该${reviewingItem?.type === 'redemption' ? '赎回' : '申购'}申请？通过后将执行链上操作。`
                : `确认拒绝该${reviewingItem?.type === 'redemption' ? '赎回' : '申购'}申请？拒绝后投资者将收到通知。`}
            </p>
            <p className="text-sm text-muted-foreground">投资者: {reviewingItem?.investorName} | 金额: {reviewingItem?.amount.toLocaleString()} 份</p>
            {reviewAction === 'reject' && (
              <div>
                <label className="text-sm font-medium">拒绝原因</label>
                <Input value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="请输入拒绝原因..." />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewAction(null)}>取消</Button>
            <Button onClick={confirmReviewAction} className={reviewAction === 'approve' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'} disabled={reviewAction === 'reject' && !rejectReason}>
              {reviewAction === 'approve' ? '确认通过' : '确认拒绝'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 新增规则对话框 */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新增预警规则</DialogTitle>
            <DialogDescription>配置RWA产品的风险预警规则，当指标超过阈值时触发预警</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">规则名称</label>
              <Input value={newRule.name} onChange={e => setNewRule(prev => ({ ...prev, name: e.target.value }))} placeholder="如：货币基金赎回预警" />
            </div>
            <div>
              <label className="text-sm font-medium">关联产品</label>
              <Input value={newRule.product} onChange={e => setNewRule(prev => ({ ...prev, product: e.target.value }))} placeholder="如：全球美元货币市场基金" />
            </div>
            <div>
              <label className="text-sm font-medium">监控指标</label>
              <select className="w-full p-2 border rounded-md bg-background" value={newRule.metric} onChange={e => setNewRule(prev => ({ ...prev, metric: e.target.value }))}>
                {METRIC_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">预警阈值</label>
              <div className="flex items-center gap-2">
                <Input type="number" value={newRule.threshold} onChange={e => setNewRule(prev => ({ ...prev, threshold: Number(e.target.value) }))} />
                <span className="text-sm text-muted-foreground whitespace-nowrap">{METRIC_OPTIONS.find(m => m.value === newRule.metric)?.unit || '%'}</span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>取消</Button>
            <Button onClick={handleAddRule}>确认添加</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 编辑规则对话框 */}
      <Dialog open={!!editingRule} onOpenChange={() => setEditingRule(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑预警规则</DialogTitle>
            <DialogDescription>修改预警规则的阈值和配置</DialogDescription>
          </DialogHeader>
          {editingRule && (
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">规则名称</label>
                <Input value={editingRule.name} onChange={e => setEditingRule(prev => prev ? { ...prev, name: e.target.value } : null)} />
              </div>
              <div>
                <label className="text-sm font-medium">监控指标</label>
                <select className="w-full p-2 border rounded-md bg-background" value={editingRule.metric} onChange={e => {
                  const opt = METRIC_OPTIONS.find(m => m.value === e.target.value);
                  setEditingRule(prev => prev ? { ...prev, metric: e.target.value, metricLabel: opt?.label || '', unit: opt?.unit || '%' } : null);
                }}>
                  {METRIC_OPTIONS.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">预警阈值</label>
                <div className="flex items-center gap-2">
                  <Input type="number" value={editingRule.threshold} onChange={e => setEditingRule(prev => prev ? { ...prev, threshold: Number(e.target.value) } : null)} />
                  <span className="text-sm text-muted-foreground">{editingRule.unit}</span>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingRule(null)}>取消</Button>
            <Button onClick={() => {
              if (editingRule) {
                setRules(prev => prev.map(r => r.id === editingRule.id ? editingRule : r));
                setEditingRule(null);
              }
            }}>保存修改</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 事件详情对话框 */}
      <Dialog open={!!selectedEvent} onOpenChange={() => setSelectedEvent(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>预警事件详情</DialogTitle></DialogHeader>
          {selectedEvent && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge className={selectedEvent.severity === 'critical' ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}>
                  {selectedEvent.severity === 'critical' ? '严重' : '警告'}
                </Badge>
                <span className="font-medium">{selectedEvent.ruleName}</span>
              </div>
              <p>{selectedEvent.message}</p>
              <p className="text-sm text-muted-foreground">关联产品: {selectedEvent.product}</p>
              <p className="text-sm text-muted-foreground">触发时间: {new Date(selectedEvent.timestamp).toLocaleString('zh-CN')}</p>
              <div className="pt-4 border-t">
                <p className="text-sm font-medium mb-2">建议操作:</p>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>1. 检查该产品最近的赎回申请和交易记录</li>
                  <li>2. 联系相关投资者确认赎回原因</li>
                  <li>3. 评估是否需要暂停赎回或调整产品参数</li>
                  <li>4. 如确认无风险，标记已处理</li>
                </ul>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedEvent(null)}>关闭</Button>
            {selectedEvent && !selectedEvent.resolved && (
              <Button onClick={() => { handleResolveEvent(selectedEvent.id); setSelectedEvent(null); }}>标记已处理</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
