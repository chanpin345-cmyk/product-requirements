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
  Upload,
  Plus,
  Send,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Users,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';

const assetOptions = [
  { id: '1', name: '全球美元货币市场基金' },
  { id: '2', name: '亚太投资级债券基金' },
  { id: '3', name: '标普500指数ETF' },
  { id: '4', name: '绿色能源基础设施基金' },
  { id: '5', name: '科技创新股权基金' },
];

interface BatchJob {
  id: string;
  type: 'whitelist' | 'notification';
  assetName: string;
  assetId: string;
  count: number;
  successCount: number;
  failCount: number;
  status: 'processing' | 'completed' | 'failed';
  createdAt: string;
}

const mockBatchJobs: BatchJob[] = [
  { id: '1', type: 'whitelist', assetName: '全球美元货币市场基金', assetId: '1', count: 50, successCount: 48, failCount: 2, status: 'completed', createdAt: '2024-08-15 10:00' },
  { id: '2', type: 'notification', assetName: '标普500指数ETF', assetId: '3', count: 234, successCount: 230, failCount: 4, status: 'completed', createdAt: '2024-08-20 14:00' },
  { id: '3', type: 'whitelist', assetName: '亚太投资级债券基金', assetId: '2', count: 30, successCount: 22, failCount: 8, status: 'completed', createdAt: '2024-08-25 09:00' },
];

export default function IssuerBatchOperationsPage() {
  const [tab, setTab] = useState('whitelist');
  const [batchJobs, setBatchJobs] = useState<BatchJob[]>(mockBatchJobs);
  const [showWhitelistDialog, setShowWhitelistDialog] = useState(false);
  const [showNotifyDialog, setShowNotifyDialog] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState('1');
  const [csvText, setCsvText] = useState('');
  const [notifyTitle, setNotifyTitle] = useState('');
  const [notifyContent, setNotifyContent] = useState('');
  const [notifyType, setNotifyType] = useState<'announcement' | 'dividend'>('announcement');

  const handleBatchWhitelist = () => {
    const lines = csvText.split('\n').map(line => line.trim()).filter(Boolean);
    if (lines.length === 0) {
      toast.error('请先录入钱包地址');
      return;
    }
    const validLines = lines.filter(line => /^0x[a-fA-F0-9]{40}$/.test(line));
    if (validLines.length === 0) {
      toast.error('未识别到有效钱包地址', {
        description: '请按每行一个 0x 开头地址的格式录入。',
      });
      return;
    }
    const asset = assetOptions.find(o => o.id === selectedAsset);
    const newJob: BatchJob = {
      id: String(Date.now()),
      type: 'whitelist',
      assetName: asset?.name || '',
      assetId: selectedAsset,
      count: lines.length,
      successCount: validLines.length,
      failCount: lines.length - validLines.length,
      status: 'completed',
      createdAt: new Date().toLocaleString('zh-CN'),
    };
    setBatchJobs(prev => [newJob, ...prev]);
    setShowWhitelistDialog(false);
    setCsvText('');
    toast.success('批量白名单任务已提交', {
      description: `${asset?.name || '当前资产'} 共处理 ${lines.length} 条地址，成功 ${validLines.length} 条。`,
    });
  };

  const handleBatchNotify = () => {
    if (!notifyTitle.trim()) {
      toast.error('请填写通知标题');
      return;
    }
    if (!notifyContent.trim()) {
      toast.error('请填写通知内容');
      return;
    }
    const asset = assetOptions.find(o => o.id === selectedAsset);
    const recipientCount = Math.floor(Math.random() * 100 + 50);
    const successCount = recipientCount - 3;
    const newJob: BatchJob = {
      id: String(Date.now()),
      type: 'notification',
      assetName: asset?.name || '',
      assetId: selectedAsset,
      count: recipientCount,
      successCount,
      failCount: 3,
      status: 'completed',
      createdAt: new Date().toLocaleString('zh-CN'),
    };
    setBatchJobs(prev => [newJob, ...prev]);
    setShowNotifyDialog(false);
    setNotifyTitle('');
    setNotifyContent('');
    toast.success('批量通知已发送', {
      description: `${notifyType === 'announcement' ? '公告通知' : '分红通知'}已发送给 ${successCount} 位投资者。`,
    });
  };

  const handleMockCsvUpload = () => {
    setCsvText(prev => `${prev}${prev ? '\n' : ''}0xaaaa567890abcdef1234567890abcdef12345678\n0xbbbb567890abcdef1234567890abcdef12345678`);
    setShowWhitelistDialog(false);
    toast.success('CSV 文件已导入', {
      description: '已向文本框补充 2 条示例钱包地址。',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">批量操作工具</h1>
        <p className="text-gray-500 mt-1">批量添加白名单、批量发送通知</p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="whitelist" className="gap-2"><Users className="h-4 w-4" />批量白名单</TabsTrigger>
          <TabsTrigger value="notification" className="gap-2"><Send className="h-4 w-4" />批量通知</TabsTrigger>
          <TabsTrigger value="history" className="gap-2"><FileText className="h-4 w-4" />操作记录</TabsTrigger>
        </TabsList>

        <TabsContent value="whitelist" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">批量添加白名单钱包</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">选择RWA资产</label>
                <Select value={selectedAsset} onValueChange={setSelectedAsset}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {assetOptions.map(o => (
                      <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">钱包地址列表</label>
                <p className="text-xs text-gray-400 mb-2">每行一个钱包地址（0x开头，42位十六进制），也可粘贴CSV内容</p>
                <Textarea
                  value={csvText}
                  onChange={e => setCsvText(e.target.value)}
                  placeholder={"0x1234567890abcdef1234567890abcdef12345678\n0xabcdefabcdefabcdefabcdefabcdefabcdefabcd\n0x9876543210fedcba9876543210fedcba98765432"}
                  rows={8}
                />
                <p className="text-xs text-gray-400 mt-1">已输入 {csvText.split('\n').filter(l => l.trim()).length} 个地址</p>
              </div>
              <div className="flex items-center gap-3">
                <Button onClick={handleBatchWhitelist} className="gap-2">
                  <Upload className="h-4 w-4" />提交批量添加
                </Button>
                <Button variant="outline" onClick={() => setShowWhitelistDialog(true)} className="gap-2">
                  <FileSpreadsheet className="h-4 w-4" />上传CSV文件
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notification" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">批量发送通知</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">选择RWA资产</label>
                <Select value={selectedAsset} onValueChange={setSelectedAsset}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {assetOptions.map(o => (
                      <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">通知类型</label>
                <Select value={notifyType} onValueChange={v => setNotifyType(v as 'announcement' | 'dividend')}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="announcement">公告通知</SelectItem>
                    <SelectItem value="dividend">分红通知</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">通知标题</label>
                <Input value={notifyTitle} onChange={e => setNotifyTitle(e.target.value)} placeholder="输入通知标题" />
              </div>
              <div>
                <label className="text-sm font-medium">通知内容</label>
                <Textarea value={notifyContent} onChange={e => setNotifyContent(e.target.value)} placeholder="输入通知内容" rows={4} />
              </div>
              <Button onClick={handleBatchNotify} className="gap-2">
                <Send className="h-4 w-4" />发送至所有白名单投资者
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="mt-4 space-y-3">
          {batchJobs.map(job => (
            <Card key={job.id}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {job.type === 'whitelist' ? (
                      <div className="p-2 bg-blue-100 rounded-lg"><Users className="h-4 w-4 text-blue-600" /></div>
                    ) : (
                      <div className="p-2 bg-emerald-100 rounded-lg"><Send className="h-4 w-4 text-emerald-600" /></div>
                    )}
                    <div>
                      <p className="font-medium">{job.type === 'whitelist' ? '批量添加白名单' : '批量发送通知'}</p>
                      <p className="text-sm text-gray-500">{job.assetName} | {job.createdAt}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge className={job.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}>
                      {job.status === 'completed' ? <><CheckCircle2 className="h-3 w-3 mr-1" />已完成</> : <><AlertCircle className="h-3 w-3 mr-1" />失败</>}
                    </Badge>
                    <p className="text-xs text-gray-400 mt-1">
                      总计 {job.count} | 成功 {job.successCount} | 失败 {job.failCount}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      {/* CSV Upload Dialog (simulated) */}
      <Dialog open={showWhitelistDialog} onOpenChange={setShowWhitelistDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>上传CSV文件</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
              <FileSpreadsheet className="h-10 w-10 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-500">点击或拖拽CSV文件至此处</p>
              <p className="text-xs text-gray-400 mt-1">格式：每行一个钱包地址，或 CSV 含 address 列</p>
            </div>
            <Button className="w-full" onClick={handleMockCsvUpload}>模拟上传CSV</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
