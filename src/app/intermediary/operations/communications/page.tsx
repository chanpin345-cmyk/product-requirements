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
import { getCurrentIntermediaryRecord } from '@/lib/intermediary-session';

type MessageType = 'info' | 'success' | 'warning' | 'error';
type TargetScope = 'all' | 'qualified' | 'holders';

interface SentMessage {
  id: string;
  type: MessageType;
  title: string;
  content: string;
  targetScope: TargetScope;
  targetAsset: string;
  sentAt: string;
  recipientCount: number;
}

const TYPE_CONFIG: Record<MessageType, { icon: typeof Info; color: string; bg: string; label: string }> = {
  info: { icon: Info, color: 'text-blue-500', bg: 'bg-blue-50', label: '通知' },
  success: { icon: CheckCircle2, color: 'text-emerald-500', bg: 'bg-emerald-50', label: '利好' },
  warning: { icon: AlertTriangle, color: 'text-amber-500', bg: 'bg-amber-50', label: '预警' },
  error: { icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-50', label: '紧急' },
};

const TARGET_LABELS: Record<TargetScope, string> = {
  all: '全部投资者',
  qualified: '合格投资者',
  holders: '持仓投资者',
};

const MOCK_ASSETS = [
  { value: 'all', label: '全部资产' },
  { value: 'fund-usd', label: '全球美元货币市场基金' },
  { value: 'fund-asia-tech', label: '亚洲科技股权基金' },
  { value: 'fund-em-bond', label: '新兴市场本币债基金' },
];

const RECIPIENT_COUNTS: Record<TargetScope, number> = {
  all: 12847,
  qualified: 4882,
  holders: 3210,
};

const MOCK_HISTORY: SentMessage[] = [
  {
    id: 'hist-1',
    type: 'info',
    title: '月度运营报告发布通知',
    content: '全球美元货币市场基金 2026 年 6 月运营月报已发布，请前往产品详情页查看资产规模、NAV 与收益分配说明。',
    targetScope: 'holders',
    targetAsset: 'fund-usd',
    sentAt: '2026-07-15 10:30',
    recipientCount: 2156,
  },
  {
    id: 'hist-2',
    type: 'warning',
    title: '赎回窗口即将开启提醒',
    content: '绿色能源基础设施基金下一期赎回窗口将在 3 个工作日后开启，请提前确认持仓和钱包状态。',
    targetScope: 'holders',
    targetAsset: 'fund-em-bond',
    sentAt: '2026-07-12 14:00',
    recipientCount: 1054,
  },
  {
    id: 'hist-3',
    type: 'success',
    title: '分红到账通知',
    content: '亚洲科技股权基金 Q2 分红已到账，请注意查收并核对分红记录。',
    targetScope: 'holders',
    targetAsset: 'fund-asia-tech',
    sentAt: '2026-07-08 09:15',
    recipientCount: 873,
  },
];

export default function InvestorCommunicationsPage() {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [messageType, setMessageType] = useState<MessageType>('info');
  const [targetScope, setTargetScope] = useState<TargetScope>('all');
  const [targetAsset, setTargetAsset] = useState('all');
  const [history, setHistory] = useState<SentMessage[]>(MOCK_HISTORY);

  const intermediary = getCurrentIntermediaryRecord();
  const senderName = intermediary?.displayName || '持牌券商运营团队';

  const recipientCount = useMemo(() => {
    const base = RECIPIENT_COUNTS[targetScope];
    if (targetAsset === 'all') return base;
    return Math.floor(base * 0.45);
  }, [targetScope, targetAsset]);

  const canSend = title.trim() && content.trim();

  const handleSend = () => {
    if (!canSend) {
      toast.error('请填写消息标题和内容');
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
      targetAsset,
      sentAt,
      recipientCount,
    };
    setHistory(prev => [newMessage, ...prev]);
    toast.success(`消息已推送至 ${recipientCount.toLocaleString()} 位${TARGET_LABELS[targetScope]}`, {
      description: '投资者将在其消息中心收到此通知',
    });
    setTitle('');
    setContent('');
    setMessageType('info');
    setTargetScope('all');
    setTargetAsset('all');
  };

  const previewConfig = TYPE_CONFIG[messageType];
  const PreviewIcon = previewConfig.icon;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-blue-600" />
            投资者沟通
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            向投资者推送公告、运营通知与风险提示，发送后即时到达投资者消息中心
          </p>
        </div>
        <Badge variant="secondary" className="gap-1">
          <Users className="h-3.5 w-3.5" />
          {senderName}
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
              <CardDescription>填写消息内容并选择目标投资者范围</CardDescription>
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
                  placeholder="例如：月度运营报告发布通知"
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
                  placeholder="输入要推送给投资者的消息正文..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={5}
                  maxLength={500}
                />
                <p className="text-xs text-gray-400">{content.length}/500</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>目标投资者</Label>
                  <Select value={targetScope} onValueChange={(v) => setTargetScope(v as TargetScope)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部投资者</SelectItem>
                      <SelectItem value="holders">持仓投资者</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>关联资产</Label>
                  <Select value={targetAsset} onValueChange={setTargetAsset}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MOCK_ASSETS.map(a => (
                        <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-blue-50/60 border border-blue-100 px-4 py-3">
                <div className="flex items-center gap-2 text-sm text-blue-700">
                  <Target className="h-4 w-4" />
                  <span>预计送达：<strong className="font-semibold">{recipientCount.toLocaleString()}</strong> 位{TARGET_LABELS[targetScope]}</span>
                </div>
                <Button onClick={handleSend} disabled={!canSend} className="gap-2">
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
                投资者端预览
              </CardTitle>
              <CardDescription>投资者消息中心收到此消息的展示效果</CardDescription>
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
                      {content || '消息正文将在这里展示，投资者点击后可跳转到关联页面查看详情。'}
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
              <p className="mt-3 text-xs text-gray-400 text-center">
                此为投资者消息中心的展示效果预览
              </p>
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
                const assetLabel = MOCK_ASSETS.find(a => a.value === msg.targetAsset)?.label || '全部资产';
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
                          送达 {msg.recipientCount.toLocaleString()} 位{TARGET_LABELS[msg.targetScope]}
                        </span>
                        <span>关联资产：{assetLabel}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
