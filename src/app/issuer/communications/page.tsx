'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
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
import {
  Megaphone,
  Send,
  Bell,
  DollarSign,
  Search,
  CheckCircle2,
  Clock,
  Eye,
  Plus,
} from 'lucide-react';
import { toast } from 'sonner';

interface Announcement {
  id: string;
  title: string;
  content: string;
  type: 'announcement' | 'dividend';
  assetName: string;
  assetId: string;
  sentAt: string;
  recipients: number;
  readCount: number;
  status: 'sent' | 'scheduled' | 'draft';
}

const mockAnnouncements: Announcement[] = [
  {
    id: '1', title: '全球美元货币市场基金 - Q2分红通知', content: '尊敬的投资者，全球美元货币市场基金2024年Q2分红已到账，每份分红0.015 USDC，请及时查看您的钱包余额。', type: 'dividend', assetName: '全球美元货币市场基金', assetId: '1', sentAt: '2024-08-15 10:00', recipients: 156, readCount: 132, status: 'sent',
  },
  {
    id: '2', title: '亚太投资级债券基金 - 提前赎回窗口开放通知', content: '尊敬的投资者，亚太投资级债券基金将于2024年9月1日-15日开放提前赎回窗口，请在规定时间内提交赎回申请。', type: 'announcement', assetName: '亚太投资级债券基金', assetId: '2', sentAt: '2024-08-20 14:00', recipients: 98, readCount: 67, status: 'sent',
  },
  {
    id: '3', title: '标普500指数ETF - 新增Polygon链支持', content: '尊敬的投资者，标普500指数ETF现已支持Polygon链，您可以使用Polygon钱包进行申购。', type: 'announcement', assetName: '标普500指数ETF', assetId: '3', sentAt: '2024-08-25 09:00', recipients: 234, readCount: 189, status: 'sent',
  },
  {
    id: '4', title: '绿色能源基础设施基金 - Q3分红预告', content: '尊敬的投资者，绿色能源基础设施基金2024年Q3分红预计将于10月15日发放，预计每份分红0.022 USDC。', type: 'dividend', assetName: '绿色能源基础设施基金', assetId: '4', sentAt: '2024-09-01 10:00', recipients: 45, readCount: 0, status: 'scheduled',
  },
  {
    id: '5', title: '科技创新股权基金 - 产品更新通知', content: '尊敬的投资者，科技创新股权基金已完成产品信息更新，包括新的审计报告和合规文件，请查看产品详情页。', type: 'announcement', assetName: '科技创新股权基金', assetId: '5', sentAt: '', recipients: 0, readCount: 0, status: 'draft',
  },
];

export default function IssuerCommunicationsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>(mockAnnouncements);
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [newMsg, setNewMsg] = useState<{ title: string; content: string; type: 'announcement' | 'dividend'; assetId: string }>({ title: '', content: '', type: 'announcement', assetId: '1' });
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  const assetOptions = [
    { id: '1', name: '全球美元货币市场基金' },
    { id: '2', name: '亚太投资级债券基金' },
    { id: '3', name: '标普500指数ETF' },
    { id: '4', name: '绿色能源基础设施基金' },
    { id: '5', name: '科技创新股权基金' },
  ];

  const filtered = announcements.filter(a => {
    if (typeFilter !== 'all' && a.type !== typeFilter) return false;
    if (searchTerm && !a.title.includes(searchTerm) && !a.assetName.includes(searchTerm)) return false;
    return true;
  });

  const handleSend = () => {
    if (!newMsg.assetId) {
      toast.error('请选择关联RWA资产');
      return;
    }
    if (!newMsg.title.trim()) {
      toast.error('请填写通知标题');
      return;
    }
    if (!newMsg.content.trim()) {
      toast.error('请填写通知内容');
      return;
    }
    const asset = assetOptions.find(o => o.id === newMsg.assetId);
    const newAnnouncement: Announcement = {
      id: String(Date.now()),
      title: newMsg.title.trim(),
      content: newMsg.content.trim(),
      type: newMsg.type,
      assetName: asset?.name || '',
      assetId: newMsg.assetId,
      sentAt: new Date().toLocaleString('zh-CN'),
      recipients: Math.floor(Math.random() * 100 + 50),
      readCount: 0,
      status: 'sent',
    };
    setAnnouncements(prev => [newAnnouncement, ...prev]);
    toast.success('通知已发送', {
      description: `${asset?.name || '当前资产'} 的投资者通知已同步到对应投资者消息中心。`,
    });
    setShowNewDialog(false);
    setNewMsg({ title: '', content: '', type: 'announcement', assetId: '1' });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">投资者沟通工具</h1>
          <p className="text-gray-500 mt-1">向白名单投资者发送公告、分红通知</p>
        </div>
        <Button onClick={() => setShowNewDialog(true)} className="gap-2">
          <Plus className="h-4 w-4" />新建通知
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg"><Megaphone className="h-5 w-5 text-blue-600" /></div>
            <div><p className="text-sm text-gray-500">已发送公告</p><p className="text-xl font-bold">{announcements.filter(a => a.type === 'announcement' && a.status === 'sent').length}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-emerald-100 rounded-lg"><DollarSign className="h-5 w-5 text-emerald-600" /></div>
            <div><p className="text-sm text-gray-500">分红通知</p><p className="text-xl font-bold">{announcements.filter(a => a.type === 'dividend' && a.status === 'sent').length}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-amber-100 rounded-lg"><Eye className="h-5 w-5 text-amber-600" /></div>
            <div><p className="text-sm text-gray-500">平均阅读率</p><p className="text-xl font-bold">{Math.round(announcements.filter(a => a.status === 'sent').reduce((s, a) => s + (a.readCount / a.recipients), 0) / announcements.filter(a => a.status === 'sent').length * 100)}%</p></div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input placeholder="搜索通知..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-9" />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部类型</SelectItem>
            <SelectItem value="announcement">公告</SelectItem>
            <SelectItem value="dividend">分红通知</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Announcement List */}
      <div className="space-y-3">
        {filtered.map(a => (
          <Card key={a.id}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {a.type === 'dividend' ? (
                      <Badge className="bg-emerald-100 text-emerald-700"><DollarSign className="h-3 w-3 mr-1" />分红通知</Badge>
                    ) : (
                      <Badge className="bg-blue-100 text-blue-700"><Megaphone className="h-3 w-3 mr-1" />公告</Badge>
                    )}
                    {a.status === 'scheduled' && <Badge className="bg-amber-100 text-amber-700"><Clock className="h-3 w-3 mr-1" />定时发送</Badge>}
                    {a.status === 'draft' && <Badge variant="outline">草稿</Badge>}
                    {a.status === 'sent' && <Badge className="bg-green-100 text-green-700"><CheckCircle2 className="h-3 w-3 mr-1" />已发送</Badge>}
                  </div>
                  <h3 className="font-semibold text-gray-900">{a.title}</h3>
                  <p className="text-sm text-gray-600 mt-1">{a.content}</p>
                  <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                    <span>资产: {a.assetName}</span>
                    {a.sentAt && <span>发送时间: {a.sentAt}</span>}
                    {a.status === 'sent' && <span>接收: {a.recipients} | 已读: {a.readCount} ({Math.round(a.readCount / a.recipients * 100)}%)</span>}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* New Message Dialog */}
      <Dialog open={showNewDialog} onOpenChange={setShowNewDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>新建通知</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">通知类型</label>
              <Select value={newMsg.type} onValueChange={v => setNewMsg(prev => ({ ...prev, type: v as 'announcement' | 'dividend' }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="announcement">公告</SelectItem>
                  <SelectItem value="dividend">分红通知</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">关联RWA资产</label>
              <Select value={newMsg.assetId} onValueChange={v => setNewMsg(prev => ({ ...prev, assetId: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {assetOptions.map(o => (
                    <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">标题</label>
              <Input value={newMsg.title} onChange={e => setNewMsg(prev => ({ ...prev, title: e.target.value }))} placeholder="输入通知标题" />
            </div>
            <div>
              <label className="text-sm font-medium">内容</label>
              <Textarea value={newMsg.content} onChange={e => setNewMsg(prev => ({ ...prev, content: e.target.value }))} placeholder="输入通知内容" rows={4} />
            </div>
            <p className="text-xs text-gray-400">通知将发送至该RWA资产的所有白名单投资者</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewDialog(false)}>取消</Button>
            <Button onClick={handleSend} className="gap-2">
              <Send className="h-4 w-4" />立即发送
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
