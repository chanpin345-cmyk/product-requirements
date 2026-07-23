'use client';

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Megaphone,
  Send,
  Users,
  AlertTriangle,
  Info,
  CheckCircle2,
  Bell,
  Clock,
  Eye,
  History,
  Target,
  Search,
  X,
  Landmark,
  Scale,
  Building2,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';

type MessageType = 'info' | 'announcement' | 'warning' | 'urgent';
type TargetScope =
  | 'all-users'
  | 'all-investors'
  | 'all-issuers'
  | 'all-intermediaries'
  | 'project-investors'
  | 'project-issuers'
  | 'project-intermediaries'
  | 'specific-issuers'
  | 'specific-intermediaries';

interface SentMessage {
  id: string;
  type: MessageType;
  title: string;
  content: string;
  targetScope: TargetScope;
  targetProject: string;
  specificTargets: string[];
  sentAt: string;
  recipientCount: number;
}

const TYPE_CONFIG: Record<MessageType, { icon: typeof Info; color: string; bg: string; label: string }> = {
  info: { icon: Info, color: 'text-blue-500', bg: 'bg-blue-50', label: '通知' },
  announcement: { icon: Megaphone, color: 'text-violet-500', bg: 'bg-violet-50', label: '公告' },
  warning: { icon: AlertTriangle, color: 'text-amber-500', bg: 'bg-amber-50', label: '预警' },
  urgent: { icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-50', label: '紧急' },
};

const TARGET_LABELS: Record<TargetScope, string> = {
  'all-users': '全部注册用户',
  'all-investors': '全部投资者',
  'all-issuers': '全部发行方',
  'all-intermediaries': '全部中介机构',
  'project-investors': '指定项目-投资者',
  'project-issuers': '指定项目-发行方',
  'project-intermediaries': '指定项目-中介机构',
  'specific-issuers': '指定发行方',
  'specific-intermediaries': '指定中介机构',
};

const TARGET_GROUPS: { label: string; items: { value: TargetScope; label: string }[] }[] = [
  {
    label: '平台范围',
    items: [
      { value: 'all-users', label: '全部注册用户' },
      { value: 'all-investors', label: '全部投资者' },
      { value: 'all-issuers', label: '全部发行方' },
      { value: 'all-intermediaries', label: '全部中介机构' },
    ],
  },
  {
    label: '按项目范围',
    items: [
      { value: 'project-investors', label: '指定项目-投资者' },
      { value: 'project-issuers', label: '指定项目-发行方' },
      { value: 'project-intermediaries', label: '指定项目-中介机构' },
    ],
  },
  {
    label: '指定机构',
    items: [
      { value: 'specific-issuers', label: '指定发行方' },
      { value: 'specific-intermediaries', label: '指定中介机构' },
    ],
  },
];

const MOCK_PROJECTS = [
  { value: 'all', label: '全部项目' },
  { value: 'fund-usd', label: '全球美元货币市场基金' },
  { value: 'fund-asia-tech', label: '亚洲科技股权基金' },
  { value: 'fund-em-bond', label: '新兴市场本币债基金' },
];

const MOCK_ISSUERS = [
  { id: 'iss-1', name: 'Starrysea AMC', type: '基金管理人' },
  { id: 'iss-2', name: '环球资本管理', type: '基金管理人' },
  { id: 'iss-3', name: '新兴市场投资集团', type: '基金管理人' },
  { id: 'iss-4', name: '绿色能源基建', type: '项目方' },
];

const MOCK_INTERMEDIARIES = [
  { id: 'int-1', name: '香港虚拟资产服务有限公司', type: '持牌券商' },
  { id: 'int-2', name: '新加坡虚拟资产管理有限公司', type: '持牌券商' },
  { id: 'int-3', name: '维港基金秘书服务有限公司', type: '基金秘书' },
  { id: 'int-4', name: '环球律师事务所', type: '律所' },
  { id: 'int-5', name: '毕马威会计事务所', type: '会计师事务所' },
  { id: 'int-6', name: '安全链审计公司', type: '技术审计机构' },
];

const RECIPIENT_COUNTS: Record<TargetScope, number> = {
  'all-users': 15234,
  'all-investors': 12847,
  'all-issuers': 23,
  'all-intermediaries': 18,
  'project-investors': 3210,
  'project-issuers': 3,
  'project-intermediaries': 5,
  'specific-issuers': 1,
  'specific-intermediaries': 1,
};

const MOCK_HISTORY: SentMessage[] = [
  {
    id: 'hist-1',
    type: 'announcement',
    title: '平台 V2.0 升级公告',
    content: 'Starrysea RWA 平台将于本周六凌晨进行 V2.0 升级，升级期间预计暂停服务 2 小时，请各门户提前做好安排。',
    targetScope: 'all-users',
    targetProject: 'all',
    specificTargets: [],
    sentAt: '2026-07-20 18:00',
    recipientCount: 15234,
  },
  {
    id: 'hist-2',
    type: 'warning',
    title: '链上预言机异常风险提醒',
    content: '监测到 Polygon 链上净值预言机数据源出现短暂异常，已触发熔断机制，请相关项目发行方关注资产估值更新。',
    targetScope: 'project-issuers',
    targetProject: 'fund-em-bond',
    specificTargets: [],
    sentAt: '2026-07-18 14:30',
    recipientCount: 3,
  },
  {
    id: 'hist-3',
    type: 'info',
    title: '合规材料提交截止提醒',
    content: '请各中介机构于本月 25 日前完成季度合规材料更新提交，逾期将影响任务承接资格。',
    targetScope: 'all-intermediaries',
    targetProject: 'all',
    specificTargets: [],
    sentAt: '2026-07-15 09:00',
    recipientCount: 18,
  },
];

export default function AdminBroadcastPage() {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [messageType, setMessageType] = useState<MessageType>('info');
  const [targetScope, setTargetScope] = useState<TargetScope>('all-users');
  const [targetProject, setTargetProject] = useState('all');
  const [selectedIssuers, setSelectedIssuers] = useState<string[]>([]);
  const [selectedIntermediaries, setSelectedIntermediaries] = useState<string[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [history, setHistory] = useState<SentMessage[]>(MOCK_HISTORY);

  const isProjectScoped =
    targetScope === 'project-investors' ||
    targetScope === 'project-issuers' ||
    targetScope === 'project-intermediaries';
  const isSpecificIssuer = targetScope === 'specific-issuers';
  const isSpecificIntermediary = targetScope === 'specific-intermediaries';
  const needsPicker = isSpecificIssuer || isSpecificIntermediary;

  const selectedList = isSpecificIssuer ? selectedIssuers : selectedIntermediaries;
  const mockList = isSpecificIssuer ? MOCK_ISSUERS : MOCK_INTERMEDIARIES;

  const recipientCount = useMemo(() => {
    const base = RECIPIENT_COUNTS[targetScope];
    if (isProjectScoped && targetProject !== 'all') return Math.floor(base * 0.45);
    if (isSpecificIssuer) return selectedIssuers.length;
    if (isSpecificIntermediary) return selectedIntermediaries.length;
    return base;
  }, [targetScope, targetProject, selectedIssuers, selectedIntermediaries, isProjectScoped, isSpecificIssuer, isSpecificIntermediary]);

  const canSend = () => {
    if (!title.trim() || !content.trim()) return false;
    if (needsPicker && selectedList.length === 0) return false;
    return true;
  };

  const handleToggleTarget = (id: string) => {
    if (isSpecificIssuer) {
      setSelectedIssuers(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    } else {
      setSelectedIntermediaries(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    }
  };

  const filteredMockList = mockList.filter(item =>
    item.name.toLowerCase().includes(pickerSearch.toLowerCase()) ||
    item.type.toLowerCase().includes(pickerSearch.toLowerCase())
  );

  const handleSend = () => {
    if (!canSend()) {
      toast.error(needsPicker && selectedList.length === 0
        ? '请至少选择一个目标机构'
        : '请填写消息标题和内容');
      return;
    }
    const now = new Date();
    const sentAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newMessage: SentMessage = {
      id: `sent-${Date.now()}`,
      type: messageType,
      title: title.trim(),
      content: content.trim(),
      targetScope,
      targetProject,
      specificTargets: isSpecificIssuer ? selectedIssuers : isSpecificIntermediary ? selectedIntermediaries : [],
      sentAt,
      recipientCount,
    };
    setHistory(prev => [newMessage, ...prev]);
    toast.success(`消息已推送至 ${recipientCount.toLocaleString()} 个接收对象`, {
      description: `${TARGET_LABELS[targetScope]}${isProjectScoped && targetProject !== 'all' ? '（指定项目）' : ''}`,
    });
    setTitle('');
    setContent('');
    setMessageType('info');
    setTargetScope('all-users');
    setTargetProject('all');
    setSelectedIssuers([]);
    setSelectedIntermediaries([]);
  };

  const previewConfig = TYPE_CONFIG[messageType];
  const PreviewIcon = previewConfig.icon;

  const getScopeLabel = (msg: SentMessage) => {
    let label = TARGET_LABELS[msg.targetScope];
    if ((msg.targetScope === 'project-investors' || msg.targetScope === 'project-issuers' || msg.targetScope === 'project-intermediaries') && msg.targetProject !== 'all') {
      const proj = MOCK_PROJECTS.find(p => p.value === msg.targetProject);
      label += `（${proj?.label || ''}）`;
    }
    if (msg.specificTargets.length > 0) {
      const pool = msg.targetScope === 'specific-issuers' ? MOCK_ISSUERS : MOCK_INTERMEDIARIES;
      const names = msg.specificTargets.map(id => pool.find(i => i.id === id)?.name).filter(Boolean);
      label += `（${names.join('、')}）`;
    }
    return label;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-blue-600" />
            消息推送
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            向发行方、中介机构、投资者及平台注册用户推送公告、通知与风险提示，发送后即时到达对应门户消息中心
          </p>
        </div>
        <Badge variant="secondary" className="gap-1">
          <Users className="h-3.5 w-3.5" />
          平台运营方
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Send className="h-4 w-4 text-blue-600" />
                编辑推送消息
              </CardTitle>
              <CardDescription>填写消息内容并选择目标接收范围</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label>消息类型</Label>
                <RadioGroup
                  value={messageType}
                  onValueChange={(v) => setMessageType(v as MessageType)}
                  className="grid grid-cols-4 gap-2"
                >
                  {(Object.keys(TYPE_CONFIG) as MessageType[]).map(key => {
                    const cfg = TYPE_CONFIG[key];
                    const Icon = cfg.icon;
                    return (
                      <div key={key}>
                        <RadioGroupItem value={key} id={`type-${key}`} className="peer sr-only" />
                        <Label
                          htmlFor={`type-${key}`}
                          className="flex flex-col items-center gap-1.5 rounded-lg border-2 border-muted p-3 cursor-pointer hover:bg-gray-50 peer-data-[state=checked]:border-blue-500 peer-data-[state=checked]:bg-blue-50/50 transition-colors"
                        >
                          <Icon className={`h-5 w-5 ${cfg.color}`} />
                          <span className="text-xs font-medium">{cfg.label}</span>
                        </Label>
                      </div>
                    );
                  })}
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label htmlFor="msg-title">消息标题</Label>
                <Input
                  id="msg-title"
                  placeholder="例如：平台 V2.0 升级公告"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={60}
                />
                <p className="text-xs text-gray-400">{title.length}/60</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="msg-content">消息内容</Label>
                <Textarea
                  id="msg-content"
                  placeholder="输入要推送的消息正文..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={5}
                  maxLength={500}
                />
                <p className="text-xs text-gray-400">{content.length}/500</p>
              </div>

              <div className="space-y-2">
                <Label>目标范围</Label>
                <Select value={targetScope} onValueChange={(v) => setTargetScope(v as TargetScope)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TARGET_GROUPS.map(group => (
                      <div key={group.label}>
                        <p className="px-2 py-1 text-xs font-semibold text-gray-400">{group.label}</p>
                        {group.items.map(item => (
                          <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                        ))}
                      </div>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {isProjectScoped && (
                <div className="space-y-2">
                  <Label>关联项目</Label>
                  <Select value={targetProject} onValueChange={setTargetProject}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MOCK_PROJECTS.map(p => (
                        <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {needsPicker && (
                <div className="space-y-2">
                  <Label>{isSpecificIssuer ? '指定发行方' : '指定中介机构'}</Label>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" onClick={() => setShowPicker(true)} className="gap-2 flex-1 justify-start">
                      <Search className="h-4 w-4 text-gray-400" />
                      <span className="text-gray-400">
                        {selectedList.length > 0
                          ? `已选 ${selectedList.length} 个机构`
                          : `点击选择${isSpecificIssuer ? '发行方' : '中介机构'}`}
                      </span>
                    </Button>
                    {selectedList.length > 0 && (
                      <Button variant="ghost" size="sm" onClick={() => isSpecificIssuer ? setSelectedIssuers([]) : setSelectedIntermediaries([])}>
                        清空
                      </Button>
                    )}
                  </div>
                  {selectedList.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {selectedList.map(id => {
                        const item = mockList.find(i => i.id === id);
                        if (!item) return null;
                        return (
                          <Badge key={id} variant="secondary" className="gap-1">
                            {item.name}
                            <button onClick={() => handleToggleTarget(id)} className="ml-0.5 hover:text-red-500">
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between rounded-lg bg-blue-50/60 border border-blue-100 px-4 py-3">
                <div className="flex items-center gap-2 text-sm text-blue-700">
                  <Target className="h-4 w-4" />
                  <span>预计送达：<strong className="font-semibold">{recipientCount.toLocaleString()}</strong> 个接收对象</span>
                </div>
                <Button onClick={handleSend} disabled={!canSend()} className="gap-2">
                  <Send className="h-4 w-4" />
                  立即推送
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="sticky top-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Eye className="h-4 w-4 text-gray-500" />
                接收端预览
              </CardTitle>
              <CardDescription>接收方门户消息中心收到此消息的展示效果</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border bg-white p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${previewConfig.bg}`}>
                    <PreviewIcon className={`h-5 w-5 ${previewConfig.color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-red-500" />
                      <p className="text-sm font-semibold text-gray-900 truncate">
                        {title || '消息标题预览'}
                      </p>
                    </div>
                    <Badge variant="outline" className="mt-1 text-[10px] h-4 font-normal">
                      {previewConfig.label}
                    </Badge>
                    <p className="text-sm text-gray-600 mt-2 leading-relaxed line-clamp-3">
                      {content || '消息正文将在这里展示，接收方点击后可跳转到关联页面查看详情。'}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <p className="text-xs text-gray-400">刚刚</p>
                      <span className="text-xs font-medium text-blue-600 flex items-center gap-1">
                        查看详情
                        <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-md bg-gray-50 px-3 py-2">
                {isSpecificIssuer ? <Landmark className="h-3.5 w-3.5 text-gray-400" /> : isSpecificIntermediary ? <Scale className="h-3.5 w-3.5 text-gray-400" /> : <Users className="h-3.5 w-3.5 text-gray-400" />}
                <p className="text-xs text-gray-500">送达至：{TARGET_LABELS[targetScope]}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="h-4 w-4 text-gray-500" />
            发送历史
          </CardTitle>
          <CardDescription>最近推送的消息记录</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {history.length === 0 ? (
            <div className="p-12 text-center">
              <Bell className="h-10 w-10 mx-auto mb-3 text-gray-300" />
              <p className="text-gray-500">暂无发送记录</p>
            </div>
          ) : (
            <div className="divide-y">
              {history.map(msg => {
                const cfg = TYPE_CONFIG[msg.type];
                const Icon = cfg.icon;
                return (
                  <div key={msg.id} className="flex items-start gap-4 p-4 hover:bg-gray-50 transition-colors">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${cfg.bg}`}>
                      <Icon className={`h-5 w-5 ${cfg.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-gray-900">{msg.title}</p>
                        <Badge variant="outline" className="text-[10px] h-4 font-normal">{cfg.label}</Badge>
                      </div>
                      <p className="text-sm text-gray-600 mt-1 leading-relaxed line-clamp-2">{msg.content}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-400">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {msg.sentAt}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          送达 {msg.recipientCount.toLocaleString()} 个对象
                        </span>
                        <span>范围：{getScopeLabel(msg)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {showPicker && needsPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setShowPicker(false)}>
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h3 className="font-semibold flex items-center gap-2">
                {isSpecificIssuer ? <Landmark className="h-4 w-4" /> : <Scale className="h-4 w-4" />}
                选择{isSpecificIssuer ? '发行方' : '中介机构'}
              </h3>
              <button onClick={() => setShowPicker(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4 border-b">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder={`搜索${isSpecificIssuer ? '发行方' : '中介机构'}名称或类型...`}
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              {filteredMockList.length === 0 ? (
                <div className="p-8 text-center text-gray-400 text-sm">未找到匹配的机构</div>
              ) : (
                filteredMockList.map(item => {
                  const selected = selectedList.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleToggleTarget(item.id)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 cursor-pointer transition-colors ${selected ? 'bg-blue-50' : 'hover:bg-gray-50'}`}
                    >
                      <div className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 ${selected ? 'border-blue-500 bg-blue-500' : 'border-gray-300'}`}>
                        {selected && <CheckCircle2 className="h-3 w-3 text-white" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{item.name}</p>
                        <p className="text-xs text-gray-400">{item.type}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="flex items-center justify-between border-t px-5 py-3">
              <p className="text-sm text-gray-500">已选 {selectedList.length} 个机构</p>
              <Button onClick={() => setShowPicker(false)}>确定</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
