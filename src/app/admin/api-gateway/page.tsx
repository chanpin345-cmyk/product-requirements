'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { DataPagination } from '@/components/common/data-pagination';
import { Key, Plus, Trash2, Copy, Loader2, AlertTriangle, CheckCircle, Clock, Zap, Users, BarChart3 } from 'lucide-react';
import { toast } from 'sonner';

interface APIKey {
  id: string;
  name: string;
  key: string;
  developer: string;
  email: string;
  createdAt: string;
  lastUsed: string;
  quota: { used: number; limit: number };
  rateLimit: string;
  status: 'active' | 'suspended' | 'expired';
  permissions: string[];
}

const MOCK_KEYS: APIKey[] = [
  { id: 'k1', name: '生产环境密钥', key: 'pk_live_4eC39HqLyjWDarjtT1zdp7dc', developer: 'Web3 Analytics Inc.', email: 'dev@web3analytics.com', createdAt: '2026-01-15', lastUsed: '2分钟前', quota: { used: 45200, limit: 100000 }, rateLimit: '1000 req/min', status: 'active', permissions: ['read:assets', 'read:transactions', 'read:chains'] },
  { id: 'k2', name: '测试环境密钥', key: 'pk_test_T1zdp7dc4eC39HqLyjWDarjt', developer: 'DeFi Dashboard', email: 'api@defidash.io', createdAt: '2026-02-20', lastUsed: '1小时前', quota: { used: 8900, limit: 50000 }, rateLimit: '500 req/min', status: 'active', permissions: ['read:assets', 'read:prices'] },
  { id: 'k3', name: '数据同步密钥', key: 'pk_sync_7dc4eC39HqLyjWDarjtT1zdp', developer: 'ChainSync Solutions', email: 'tech@chainsync.com', createdAt: '2026-03-01', lastUsed: '3天前', quota: { used: 128000, limit: 200000 }, rateLimit: '2000 req/min', status: 'active', permissions: ['read:all', 'write:webhooks'] },
  { id: 'k4', name: '已过期密钥', key: 'pk_old_C39HqLyjWDarjtT1zdp7dc4e', developer: 'CryptoTracker', email: 'api@cryptotracker.co', createdAt: '2025-06-01', lastUsed: '30天前', quota: { used: 0, limit: 10000 }, rateLimit: '100 req/min', status: 'expired', permissions: ['read:assets'] },
];

export default function APIGatewayPage() {
  const PAGE_SIZE = 5;
  const [keys, setKeys] = useState(MOCK_KEYS);
  const [showCreate, setShowCreate] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedKey, setSelectedKey] = useState<APIKey | null>(null);
  const [creating, setCreating] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyDeveloper, setNewKeyDeveloper] = useState('');
  const [newKeyQuota, setNewKeyQuota] = useState('100000');
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>(['read:assets', 'read:transactions']);
  const [currentPage, setCurrentPage] = useState(1);

  const permissionOptions = ['read:assets', 'read:transactions', 'read:chains', 'read:prices', 'write:webhooks'];

  const resetCreateForm = () => {
    setNewKeyName('');
    setNewKeyDeveloper('');
    setNewKeyQuota('100000');
    setSelectedPermissions(['read:assets', 'read:transactions']);
  };

  const handleCreate = () => {
    if (!newKeyName.trim()) {
      toast.error('请填写密钥名称');
      return;
    }
    if (!newKeyDeveloper.trim()) {
      toast.error('请填写开发者名称');
      return;
    }
    if (selectedPermissions.length === 0) {
      toast.error('请至少选择一个权限范围');
      return;
    }

    setCreating(true);
    setTimeout(() => {
      setCreating(false);
      setShowCreate(false);
      resetCreateForm();
      toast.success('API密钥创建成功', {
        description: '演示环境已生成新密钥，请妥善保管密钥信息。',
      });
    }, 1500);
  };

  const handleToggleKeyStatus = (key: APIKey, status: 'active' | 'suspended') => {
    setKeys(prev => prev.map(item => item.id === key.id ? { ...item, status } : item));
    toast.success(status === 'active' ? 'API密钥已恢复' : 'API密钥已暂停', {
      description: `${key.name} 当前状态已更新为${status === 'active' ? '活跃' : '暂停'}。`,
    });
  };

  const handleDeleteKey = (key: APIKey) => {
    setKeys(prev => prev.filter(item => item.id !== key.id));
    toast.success('API密钥已删除', {
      description: `${key.name} 已从演示列表移除。`,
    });
  };

  const togglePermission = (permission: string, checked: boolean) => {
    setSelectedPermissions(prev => checked ? [...prev, permission] : prev.filter(item => item !== permission));
  };

  const totalQuotaUsed = keys.filter(k => k.status === 'active').reduce((sum, k) => sum + k.quota.used, 0);
  const totalQuotaLimit = keys.filter(k => k.status === 'active').reduce((sum, k) => sum + k.quota.limit, 0);
  const paginatedKeys = useMemo(
    () => keys.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [currentPage, keys]
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Key className="h-6 w-6 text-primary" />API网关管理</h1>
          <p className="text-muted-foreground mt-1">开放API给第三方开发者，管理调用配额</p>
        </div>
        <Button className="gap-1" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" />创建密钥</Button>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Key className="h-5 w-5 text-primary" /><div><p className="text-xs text-muted-foreground">活跃密钥</p><p className="font-bold">{keys.filter(k => k.status === 'active').length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><BarChart3 className="h-5 w-5 text-blue-500" /><div><p className="text-xs text-muted-foreground">总调用量</p><p className="font-bold">{(totalQuotaUsed / 1000).toFixed(1)}K</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Zap className="h-5 w-5 text-amber-500" /><div><p className="text-xs text-muted-foreground">配额使用率</p><p className="font-bold">{(totalQuotaUsed / totalQuotaLimit * 100).toFixed(1)}%</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Users className="h-5 w-5 text-green-500" /><div><p className="text-xs text-muted-foreground">开发者</p><p className="font-bold">{keys.length}</p></div></div></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">API密钥列表</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full">
            <thead><tr className="border-b">
              <th className="text-left py-3 text-sm font-medium text-muted-foreground">名称</th>
              <th className="text-left py-3 text-sm font-medium text-muted-foreground">开发者</th>
              <th className="text-left py-3 text-sm font-medium text-muted-foreground">API Key</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">配额</th>
              <th className="text-center py-3 text-sm font-medium text-muted-foreground">状态</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">操作</th>
            </tr></thead>
            <tbody>
              {paginatedKeys.map(k => (
                <tr key={k.id} className="border-b hover:bg-muted/50">
                  <td className="py-3 text-sm font-medium">{k.name}</td>
                  <td className="py-3 text-sm">{k.developer}</td>
                  <td className="py-3 text-xs font-mono">{k.key.slice(0, 20)}...</td>
                  <td className="py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <span className="text-sm">{(k.quota.used / 1000).toFixed(1)}K / {(k.quota.limit / 1000).toFixed(0)}K</span>
                      <div className="w-16 h-1.5 bg-gray-200 rounded-full"><div className={`h-full rounded-full ${k.quota.used / k.quota.limit > 0.8 ? 'bg-red-500' : k.quota.used / k.quota.limit > 0.5 ? 'bg-amber-500' : 'bg-green-500'}`} style={{ width: `${(k.quota.used / k.quota.limit * 100).toFixed(0)}%` }} /></div>
                    </div>
                  </td>
                  <td className="py-3 text-center">
                    {k.status === 'active' && <Badge className="bg-green-100 text-green-700 gap-1"><CheckCircle className="h-3 w-3" />活跃</Badge>}
                    {k.status === 'suspended' && <Badge className="bg-red-100 text-red-700 gap-1"><AlertTriangle className="h-3 w-3" />暂停</Badge>}
                    {k.status === 'expired' && <Badge className="bg-gray-100 text-gray-600 gap-1"><Clock className="h-3 w-3" />过期</Badge>}
                  </td>
                  <td className="py-3 text-right flex gap-1 justify-end">
                    <Button size="sm" variant="outline" onClick={() => { setSelectedKey(k); setShowDetail(true); }}>详情</Button>
                    {k.status === 'active' && <Button size="sm" variant="outline" className="text-amber-600" onClick={() => handleToggleKeyStatus(k, 'suspended')}>暂停</Button>}
                    {k.status === 'suspended' && <Button size="sm" variant="outline" className="text-green-600" onClick={() => handleToggleKeyStatus(k, 'active')}>恢复</Button>}
                    <Button size="sm" variant="outline" className="text-red-600" onClick={() => handleDeleteKey(k)}><Trash2 className="h-3 w-3" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <DataPagination
            currentPage={currentPage}
            pageSize={PAGE_SIZE}
            totalItems={keys.length}
            onPageChange={setCurrentPage}
          />
        </CardContent>
      </Card>

      <Dialog open={showCreate} onOpenChange={(open) => { setShowCreate(open); if (!open) resetCreateForm(); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>创建API密钥</DialogTitle><DialogDescription>为第三方开发者创建新的API访问密钥</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div><label className="text-sm font-medium">密钥名称</label><Input className="mt-1 text-sm" placeholder="例如：生产环境密钥" value={newKeyName} onChange={(event) => setNewKeyName(event.target.value)} /></div>
            <div><label className="text-sm font-medium">开发者名称</label><Input className="mt-1 text-sm" placeholder="公司或团队名称" value={newKeyDeveloper} onChange={(event) => setNewKeyDeveloper(event.target.value)} /></div>
            <div><label className="text-sm font-medium">调用配额</label><select className="w-full mt-1 p-2 border rounded-md text-sm" value={newKeyQuota} onChange={(event) => setNewKeyQuota(event.target.value)}><option value="10000">10,000 次/月</option><option value="50000">50,000 次/月</option><option value="100000">100,000 次/月</option></select></div>
            <div><label className="text-sm font-medium">权限范围</label><div className="space-y-1 mt-1">{permissionOptions.map(p => (<label key={p} className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-primary" checked={selectedPermissions.includes(p)} onChange={(event) => togglePermission(p, event.target.checked)} />{p}</label>))}</div></div>
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setShowCreate(false)}>取消</Button><Button onClick={handleCreate} disabled={creating}>{creating ? '创建中...' : '创建'}</Button></div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>密钥详情 - {selectedKey?.name}</DialogTitle></DialogHeader>
          {selectedKey && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-muted-foreground">开发者:</span> {selectedKey.developer}</div>
                <div><span className="text-muted-foreground">邮箱:</span> {selectedKey.email}</div>
                <div><span className="text-muted-foreground">创建时间:</span> {selectedKey.createdAt}</div>
                <div><span className="text-muted-foreground">最近使用:</span> {selectedKey.lastUsed}</div>
              </div>
              <div><span className="text-sm text-muted-foreground">API Key:</span><div className="flex items-center gap-2 mt-1 p-2 bg-muted rounded text-xs font-mono">{selectedKey.key}<Button size="sm" variant="ghost" className="h-5 w-5 p-0" onClick={() => { navigator.clipboard?.writeText(selectedKey.key); toast.success('API密钥已复制'); }}><Copy className="h-3 w-3" /></Button></div></div>
              <div><span className="text-sm text-muted-foreground">权限范围:</span><div className="flex flex-wrap gap-1 mt-1">{selectedKey.permissions.map(p => <Badge key={p} variant="outline" className="text-xs">{p}</Badge>)}</div></div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
