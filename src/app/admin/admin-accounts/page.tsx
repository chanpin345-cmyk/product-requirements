'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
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
  UserPlus,
  Shield,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Edit,
  Eye,
  Lock,
} from 'lucide-react';
import { toast } from 'sonner';

interface AdminAccount {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
  status: 'active' | 'suspended' | 'pending';
  createdAt: string;
  lastLogin: string;
  approvedBy?: string;
}

const ROLES = [
  { id: 'ops_specialist', label: '运营专员', permissions: ['kyc_review', 'whitelist_view'] },
  { id: 'ops_manager', label: '运营经理', permissions: ['kyc_review', 'kyc_approve', 'whitelist_manage', 'asset_review'] },
  { id: 'compliance_specialist', label: '合规专员', permissions: ['kyc_review', 'compliance_view', 'risk_view'] },
  { id: 'compliance_manager', label: '合规经理', permissions: ['kyc_review', 'kyc_approve', 'compliance_manage', 'risk_manage', 'report_generate'] },
  { id: 'cco', label: '首席合规官', permissions: ['kyc_review', 'kyc_approve', 'compliance_manage', 'risk_manage', 'report_generate', 'approval_flow'] },
  { id: 'ceo', label: 'CEO', permissions: ['all'] },
];

const mockAccounts: AdminAccount[] = [
  { id: '1', name: '王建国', email: 'wang.jg@rwa-platform.com', role: 'ceo', permissions: ['all'], status: 'active', createdAt: '2024-01-01', lastLogin: '2024-08-28 14:30', approvedBy: '系统' },
  { id: '2', name: '刘芳', email: 'liu.fang@rwa-platform.com', role: 'compliance_manager', permissions: ['kyc_review', 'kyc_approve', 'compliance_manage', 'risk_manage', 'report_generate'], status: 'active', createdAt: '2024-02-15', lastLogin: '2024-08-28 10:15', approvedBy: '王建国' },
  { id: '3', name: '陈伟', email: 'chen.wei@rwa-platform.com', role: 'ops_manager', permissions: ['kyc_review', 'kyc_approve', 'whitelist_manage', 'asset_review'], status: 'active', createdAt: '2024-03-01', lastLogin: '2024-08-27 16:45', approvedBy: '王建国' },
  { id: '4', name: '赵丽', email: 'zhao.li@rwa-platform.com', role: 'ops_specialist', permissions: ['kyc_review', 'whitelist_view'], status: 'active', createdAt: '2024-04-10', lastLogin: '2024-08-28 09:00', approvedBy: '陈伟' },
  { id: '5', name: '孙磊', email: 'sun.lei@rwa-platform.com', role: 'compliance_specialist', permissions: ['kyc_review', 'compliance_view', 'risk_view'], status: 'active', createdAt: '2024-05-20', lastLogin: '2024-08-26 11:30', approvedBy: '刘芳' },
  { id: '6', name: '周洋', email: 'zhou.yang@rwa-platform.com', role: 'cco', permissions: ['kyc_review', 'kyc_approve', 'compliance_manage', 'risk_manage', 'report_generate', 'approval_flow'], status: 'active', createdAt: '2024-01-15', lastLogin: '2024-08-28 08:00', approvedBy: '王建国' },
  { id: '7', name: '吴敏', email: 'wu.min@rwa-platform.com', role: 'ops_specialist', permissions: ['kyc_review', 'whitelist_view'], status: 'pending', createdAt: '2024-08-25', lastLogin: '-', approvedBy: undefined },
  { id: '8', name: '郑浩', email: 'zheng.hao@rwa-platform.com', role: 'compliance_specialist', permissions: ['kyc_review', 'compliance_view', 'risk_view'], status: 'suspended', createdAt: '2024-06-01', lastLogin: '2024-07-15 10:00', approvedBy: '刘芳' },
];

export default function AdminAccountsPage() {
  const [accounts, setAccounts] = useState<AdminAccount[]>(mockAccounts);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [showRegisterDialog, setShowRegisterDialog] = useState(false);
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<AdminAccount | null>(null);
  const [showRoleDialog, setShowRoleDialog] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AdminAccount | null>(null);
  const [newRole, setNewRole] = useState('');
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerRole, setRegisterRole] = useState('ops_specialist');

  const filtered = accounts.filter(a => {
    if (roleFilter !== 'all' && a.role !== roleFilter) return false;
    if (searchTerm && !a.name.includes(searchTerm) && !a.email.includes(searchTerm)) return false;
    return true;
  });

  const handleApprove = (id: string) => {
    setAccounts(prev => prev.map(a => a.id === id ? { ...a, status: 'active' as const, approvedBy: '当前管理员' } : a));
    const target = accounts.find(account => account.id === id);
    toast.success('管理员账户已审核通过', {
      description: `${target?.name || '该账户'} 已可使用管理后台。`,
    });
  };

  const handleSuspend = (id: string) => {
    setAccounts(prev => prev.map(a => a.id === id ? { ...a, status: 'suspended' as const } : a));
    const target = accounts.find(account => account.id === id);
    toast.success('管理员账户已停用', {
      description: `${target?.name || '该账户'} 的后台权限已暂停。`,
    });
  };

  const handleActivate = (id: string) => {
    setAccounts(prev => prev.map(a => a.id === id ? { ...a, status: 'active' as const } : a));
    const target = accounts.find(account => account.id === id);
    toast.success('管理员账户已启用', {
      description: `${target?.name || '该账户'} 已恢复后台访问权限。`,
    });
  };

  const handleRoleChange = () => {
    if (!editingAccount || !newRole) {
      toast.error('请先选择目标角色');
      return;
    }
    const roleConfig = ROLES.find(r => r.id === newRole);
    setAccounts(prev => prev.map(a => a.id === editingAccount.id ? { ...a, role: newRole, permissions: roleConfig?.permissions || [] } : a));
    setShowRoleDialog(false);
    toast.success('管理员角色已更新', {
      description: `${editingAccount.name} 已调整为 ${roleConfig?.label || newRole}。`,
    });
    setEditingAccount(null);
  };

  const handleRegisterAdmin = () => {
    if (!registerName.trim()) {
      toast.error('请填写管理员姓名');
      return;
    }
    if (!registerEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registerEmail)) {
      toast.error('请填写有效邮箱');
      return;
    }
    if (accounts.some(account => account.email.toLowerCase() === registerEmail.trim().toLowerCase())) {
      toast.error('该邮箱已存在');
      return;
    }
    const roleConfig = ROLES.find(role => role.id === registerRole);
    setAccounts(prev => [{
      id: String(Date.now()),
      name: registerName.trim(),
      email: registerEmail.trim(),
      role: registerRole,
      permissions: roleConfig?.permissions || [],
      status: 'pending',
      createdAt: new Date().toLocaleDateString('zh-CN'),
      lastLogin: '-',
    }, ...prev]);
    setShowRegisterDialog(false);
    setRegisterName('');
    setRegisterEmail('');
    setRegisterRole('ops_specialist');
    toast.success('管理员注册申请已提交', {
      description: '新账户已进入待审核状态，待超级管理员审批后生效。',
    });
  };

  const roleLabel = (roleId: string) => ROLES.find(r => r.id === roleId)?.label || roleId;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">管理员账户管理</h1>
          <p className="text-gray-500 mt-1">管理后台管理员注册审核与权限分配</p>
        </div>
        <Button onClick={() => setShowRegisterDialog(true)} className="gap-2">
          <UserPlus className="h-4 w-4" />注册管理员
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-500">总管理员</p>
            <p className="text-2xl font-bold">{accounts.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-500">活跃</p>
            <p className="text-2xl font-bold text-green-600">{accounts.filter(a => a.status === 'active').length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-500">待审核</p>
            <p className="text-2xl font-bold text-amber-600">{accounts.filter(a => a.status === 'pending').length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-500">已停用</p>
            <p className="text-2xl font-bold text-red-600">{accounts.filter(a => a.status === 'suspended').length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input placeholder="搜索姓名或邮箱..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-9" />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="角色筛选" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部角色</SelectItem>
            {ROLES.map(r => (
              <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Account List */}
      <div className="space-y-3">
        {filtered.map(account => (
          <Card key={account.id} className={account.status === 'suspended' ? 'opacity-60' : ''}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 font-semibold">
                    {account.name[0]}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{account.name}</p>
                      <Badge variant="outline" className="text-xs">{roleLabel(account.role)}</Badge>
                      {account.status === 'pending' && <Badge className="bg-amber-100 text-amber-700"><Clock className="h-3 w-3 mr-1" />待审核</Badge>}
                      {account.status === 'suspended' && <Badge className="bg-red-100 text-red-700"><Lock className="h-3 w-3 mr-1" />已停用</Badge>}
                      {account.status === 'active' && <Badge className="bg-green-100 text-green-700"><CheckCircle2 className="h-3 w-3 mr-1" />活跃</Badge>}
                    </div>
                    <p className="text-sm text-gray-500">{account.email}</p>
                    <p className="text-xs text-gray-400">注册: {account.createdAt} | 最近登录: {account.lastLogin}{account.approvedBy && ` | 审批: ${account.approvedBy}`}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => { setSelectedAccount(account); setShowDetailDialog(true); }} className="gap-1">
                    <Eye className="h-3 w-3" />详情
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setEditingAccount(account); setNewRole(account.role); setShowRoleDialog(true); }} className="gap-1">
                    <Edit className="h-3 w-3" />权限
                  </Button>
                  {account.status === 'pending' && (
                    <Button size="sm" onClick={() => handleApprove(account.id)} className="gap-1 bg-green-600 hover:bg-green-700">
                      <CheckCircle2 className="h-3 w-3" />审核通过
                    </Button>
                  )}
                  {account.status === 'active' && (
                    <Button size="sm" variant="outline" onClick={() => handleSuspend(account.id)} className="gap-1 text-red-600 hover:text-red-700">
                      <Lock className="h-3 w-3" />停用
                    </Button>
                  )}
                  {account.status === 'suspended' && (
                    <Button size="sm" onClick={() => handleActivate(account.id)} className="gap-1">
                      <CheckCircle2 className="h-3 w-3" />启用
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Register Dialog */}
      <Dialog open={showRegisterDialog} onOpenChange={setShowRegisterDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>注册管理员账户</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">姓名</label>
              <Input placeholder="输入姓名" id="reg-name" value={registerName} onChange={(event) => setRegisterName(event.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium">邮箱</label>
              <Input placeholder="输入邮箱" type="email" id="reg-email" value={registerEmail} onChange={(event) => setRegisterEmail(event.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium">申请角色</label>
              <Select value={registerRole} onValueChange={setRegisterRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLES.map(r => (
                    <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
              <p className="text-sm text-amber-700">注册后需超级管理员审核通过后方可使用管理后台</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRegisterDialog(false)}>取消</Button>
            <Button onClick={handleRegisterAdmin}>提交注册</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>管理员详情</DialogTitle>
          </DialogHeader>
          {selectedAccount && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-400">姓名</p><p className="font-medium">{selectedAccount.name}</p></div>
                <div><p className="text-xs text-gray-400">邮箱</p><p className="font-medium">{selectedAccount.email}</p></div>
                <div><p className="text-xs text-gray-400">角色</p><p className="font-medium">{roleLabel(selectedAccount.role)}</p></div>
                <div><p className="text-xs text-gray-400">状态</p><p className="font-medium">{selectedAccount.status === 'active' ? '活跃' : selectedAccount.status === 'suspended' ? '已停用' : '待审核'}</p></div>
                <div><p className="text-xs text-gray-400">注册时间</p><p className="font-medium">{selectedAccount.createdAt}</p></div>
                <div><p className="text-xs text-gray-400">最近登录</p><p className="font-medium">{selectedAccount.lastLogin}</p></div>
              </div>
              <div>
                <p className="text-xs text-gray-400 mb-2">权限列表</p>
                <div className="flex flex-wrap gap-1">
                  {selectedAccount.permissions.includes('all') ? (
                    <Badge className="bg-purple-100 text-purple-700">全部权限</Badge>
                  ) : (
                    selectedAccount.permissions.map(p => (
                      <Badge key={p} variant="outline" className="text-xs">{p}</Badge>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Role Change Dialog */}
      <Dialog open={showRoleDialog} onOpenChange={setShowRoleDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>修改权限角色 - {editingAccount?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">当前角色</label>
              <p className="font-medium">{editingAccount && roleLabel(editingAccount.role)}</p>
            </div>
            <div>
              <label className="text-sm font-medium">新角色</label>
              <Select value={newRole} onValueChange={setNewRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLES.map(r => (
                    <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-2">新角色权限</p>
              <div className="flex flex-wrap gap-1">
                {(ROLES.find(r => r.id === newRole)?.permissions || []).map(p => (
                  <Badge key={p} variant="outline" className="text-xs">{p === 'all' ? '全部权限' : p}</Badge>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRoleDialog(false)}>取消</Button>
            <Button onClick={handleRoleChange}>确认修改</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
