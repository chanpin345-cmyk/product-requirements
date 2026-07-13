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
  Clock,
  Search,
  Edit,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react';
import { toast } from 'sonner';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  ADMIN_ROLE_CONFIGS,
  ADMIN_PERMISSION_DEFINITIONS,
  ADMIN_PERMISSION_CATEGORIES,
  getAdminRoleLabel,
} from '@/lib/admin-role-config';
import { saveAdminUserAccount, validatePlatformPassword, PLATFORM_PASSWORD_RULE_HINT } from '@/lib/platform-auth';

interface AdminAccount {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
  status: 'active' | 'suspended';
  createdAt: string;
  lastLogin: string;
  createdBy?: string;
}

const ROLES = ADMIN_ROLE_CONFIGS;

const mockAccounts: AdminAccount[] = [
  { id: '1', name: '王建国', email: 'wang.jg@rwa-platform.com', role: 'ceo', permissions: ['all'], status: 'active', createdAt: '2024-01-01', lastLogin: '2024-08-28 14:30', createdBy: '系统' },
  { id: '2', name: '刘芳', email: 'liu.fang@rwa-platform.com', role: 'compliance_manager', permissions: ['kyc_review', 'kyc_approve', 'compliance_manage', 'risk_manage', 'report_generate'], status: 'active', createdAt: '2024-02-15', lastLogin: '2024-08-28 10:15', createdBy: '王建国' },
  { id: '3', name: '陈伟', email: 'chen.wei@rwa-platform.com', role: 'ops_manager', permissions: ['kyc_review', 'kyc_approve', 'whitelist_manage', 'asset_review'], status: 'active', createdAt: '2024-03-01', lastLogin: '2024-08-27 16:45', createdBy: '王建国' },
  { id: '4', name: '赵丽', email: 'zhao.li@rwa-platform.com', role: 'ops_specialist', permissions: ['kyc_review', 'whitelist_view'], status: 'active', createdAt: '2024-04-10', lastLogin: '2024-08-28 09:00', createdBy: '陈伟' },
  { id: '5', name: '孙磊', email: 'sun.lei@rwa-platform.com', role: 'compliance_specialist', permissions: ['kyc_review', 'compliance_view', 'risk_view'], status: 'active', createdAt: '2024-05-20', lastLogin: '2024-08-26 11:30', createdBy: '刘芳' },
  { id: '6', name: '周洋', email: 'zhou.yang@rwa-platform.com', role: 'cco', permissions: ['kyc_review', 'kyc_approve', 'compliance_manage', 'risk_manage', 'report_generate', 'approval_flow'], status: 'active', createdAt: '2024-01-15', lastLogin: '2024-08-28 08:00', createdBy: '王建国' },
  { id: '7', name: '郑浩', email: 'zheng.hao@rwa-platform.com', role: 'compliance_specialist', permissions: ['kyc_review', 'compliance_view', 'risk_view'], status: 'suspended', createdAt: '2024-06-01', lastLogin: '2024-07-15 10:00', createdBy: '刘芳' },
];

export default function AdminAccountsPage() {
  const [accounts, setAccounts] = useState<AdminAccount[]>(mockAccounts);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<AdminAccount | null>(null);
  const [showRoleDialog, setShowRoleDialog] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AdminAccount | null>(null);
  const [newRole, setNewRole] = useState('');
  const [addName, setAddName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addRole, setAddRole] = useState('ops_specialist');
  const [addPassword, setAddPassword] = useState('');
  const [addConfirmPassword, setAddConfirmPassword] = useState('');
  const [addShowPassword, setAddShowPassword] = useState(false);
  const [addShowConfirmPassword, setAddShowConfirmPassword] = useState(false);
  const [editingPermissions, setEditingPermissions] = useState<string[]>([]);

  const filtered = accounts.filter(a => {
    if (roleFilter !== 'all' && a.role !== roleFilter) return false;
    if (searchTerm && !a.name.includes(searchTerm) && !a.email.includes(searchTerm)) return false;
    return true;
  });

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
    const nextPermissions = editingPermissions.includes('all') ? ['all'] : [...editingPermissions];
    setAccounts(prev => prev.map(a => a.id === editingAccount.id ? { ...a, role: newRole, permissions: nextPermissions } : a));
    setShowRoleDialog(false);
    toast.success('管理员角色权限已更新', {
      description: `${editingAccount.name} 已调整为 ${roleConfig?.label || newRole}。`,
    });
    setEditingAccount(null);
    setEditingPermissions([]);
  };

  const handleAddAdmin = () => {
    if (!addName.trim()) {
      toast.error('请填写管理员姓名');
      return;
    }
    if (!addEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addEmail)) {
      toast.error('请填写有效邮箱');
      return;
    }
    if (accounts.some(account => account.email.toLowerCase() === addEmail.trim().toLowerCase())) {
      toast.error('该邮箱已存在');
      return;
    }
    if (!addPassword) {
      toast.error('请填写登录密码');
      return;
    }
    const passwordCheck = validatePlatformPassword(addPassword);
    if (!passwordCheck.valid) {
      toast.error(passwordCheck.message);
      return;
    }
    if (addPassword !== addConfirmPassword) {
      toast.error('两次输入的密码不一致');
      return;
    }
    const roleConfig = ROLES.find(role => role.id === addRole);
    const trimmedEmail = addEmail.trim();
    const trimmedName = addName.trim();
    setAccounts(prev => [{
      id: String(Date.now()),
      name: trimmedName,
      email: trimmedEmail,
      role: addRole,
      permissions: roleConfig?.permissions || [],
      status: 'active',
      createdAt: new Date().toLocaleDateString('zh-CN'),
      lastLogin: '-',
      createdBy: '当前管理员',
    }, ...prev]);
    saveAdminUserAccount({
      email: trimmedEmail,
      name: trimmedName,
      password: addPassword,
    });
    setShowAddDialog(false);
    setAddName('');
    setAddEmail('');
    setAddRole('ops_specialist');
    setAddPassword('');
    setAddConfirmPassword('');
    setAddShowPassword(false);
    setAddShowConfirmPassword(false);
    toast.success('管理员账户已创建', {
      description: `${trimmedName} 已成功创建，可立即使用管理后台。`,
    });
  };

  const roleLabel = (roleId: string) => getAdminRoleLabel(roleId);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">管理员账户管理</h1>
          <p className="text-gray-500 mt-1">管理后台管理员账户创建与权限分配</p>
        </div>
        <Button onClick={() => setShowAddDialog(true)} className="gap-2">
          <UserPlus className="h-4 w-4" />新增管理员
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-4">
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
            <p className="text-sm text-gray-500">已停用</p>
            <p className="text-2xl font-bold text-red-600">{accounts.filter(a => a.status === 'suspended').length}</p>
          </CardContent>
        </Card>
      </div>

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
                      {account.status === 'suspended' && <Badge className="bg-red-100 text-red-700"><Lock className="h-3 w-3 mr-1" />已停用</Badge>}
                      {account.status === 'active' && <Badge className="bg-green-100 text-green-700"><CheckCircle2 className="h-3 w-3 mr-1" />活跃</Badge>}
                    </div>
                    <p className="text-sm text-gray-500">{account.email}</p>
                    <p className="text-xs text-gray-400">注册: {account.createdAt} | 最近登录: {account.lastLogin}{account.createdBy && ` | 创建: ${account.createdBy}`}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => { setSelectedAccount(account); setShowDetailDialog(true); }} className="gap-1">
                    <Eye className="h-3 w-3" />详情
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { setEditingAccount(account); setNewRole(account.role); setEditingPermissions(account.permissions.includes('all') ? ['all'] : account.permissions); setShowRoleDialog(true); }} className="gap-1">
                    <Edit className="h-3 w-3" />权限
                  </Button>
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

      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>新增管理员账户</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">姓名</label>
              <Input placeholder="输入姓名" id="add-name" value={addName} onChange={(event) => setAddName(event.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium">邮箱</label>
              <Input placeholder="输入邮箱" type="email" id="add-email" value={addEmail} onChange={(event) => setAddEmail(event.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium">角色</label>
              <Select value={addRole} onValueChange={setAddRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLES.map(r => (
                    <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="add-password" className="text-sm font-medium">登录密码</Label>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  id="add-password"
                  type={addShowPassword ? 'text' : 'password'}
                  placeholder="输入登录密码"
                  className="pl-10 pr-10"
                  value={addPassword}
                  onChange={(event) => setAddPassword(event.target.value)}
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  onClick={() => setAddShowPassword(!addShowPassword)}
                >
                  {addShowPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-1">{PLATFORM_PASSWORD_RULE_HINT}</p>
            </div>
            <div>
              <Label htmlFor="add-confirm-password" className="text-sm font-medium">确认密码</Label>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  id="add-confirm-password"
                  type={addShowConfirmPassword ? 'text' : 'password'}
                  placeholder="再次输入登录密码"
                  className="pl-10 pr-10"
                  value={addConfirmPassword}
                  onChange={(event) => setAddConfirmPassword(event.target.value)}
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  onClick={() => setAddShowConfirmPassword(!addShowConfirmPassword)}
                >
                  {addShowConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-700">创建后管理员可立即使用邮箱和密码登录管理后台</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>取消</Button>
            <Button onClick={handleAddAdmin}>确认创建</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
                <div><p className="text-xs text-gray-400">状态</p><p className="font-medium">{selectedAccount.status === 'active' ? '活跃' : '已停用'}</p></div>
                <div><p className="text-xs text-gray-400">注册时间</p><p className="font-medium">{selectedAccount.createdAt}</p></div>
                <div><p className="text-xs text-gray-400">最近登录</p><p className="font-medium">{selectedAccount.lastLogin}</p></div>
              </div>
              <div>
                <p className="text-xs text-gray-400 mb-2">权限列表</p>
                <div className="flex flex-wrap gap-1">
                  {selectedAccount.permissions.includes('all') ? (
                    <Badge className="bg-purple-100 text-purple-700">全部权限</Badge>
                  ) : (
                    selectedAccount.permissions.map(p => {
                      const def = ADMIN_PERMISSION_DEFINITIONS.find(d => d.id === p);
                      return <Badge key={p} variant="outline" className="text-xs">{def?.label || p}</Badge>;
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showRoleDialog} onOpenChange={setShowRoleDialog}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>配置角色权限 - {editingAccount?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">当前角色</label>
              <p className="font-medium">{editingAccount && roleLabel(editingAccount.role)}</p>
            </div>
            <div>
              <label className="text-sm font-medium">角色模板</label>
              <Select
                value={newRole}
                onValueChange={(value) => {
                  setNewRole(value);
                  const roleConfig = ROLES.find(r => r.id === value);
                  setEditingPermissions(roleConfig?.permissions.includes('all') ? ['all'] : (roleConfig?.permissions || []));
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLES.map(r => (
                    <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-500 mt-1">选择角色模板后，可继续自定义勾选下方权限。</p>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium">权限配置</p>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="perm-all"
                    checked={editingPermissions.includes('all')}
                    onCheckedChange={(checked) => {
                      setEditingPermissions(checked ? ['all'] : []);
                    }}
                  />
                  <Label htmlFor="perm-all" className="text-sm font-medium">全部权限</Label>
                </div>
              </div>
              {!editingPermissions.includes('all') && (
                <div className="space-y-3 border rounded-lg p-3">
                  {ADMIN_PERMISSION_CATEGORIES.map(category => {
                    const categoryPermissions = ADMIN_PERMISSION_DEFINITIONS.filter(p => p.category === category.id && p.id !== 'all');
                    if (categoryPermissions.length === 0) return null;
                    return (
                      <div key={category.id}>
                        <p className="text-xs text-gray-500 mb-2">{category.label}</p>
                        <div className="grid grid-cols-2 gap-2">
                          {categoryPermissions.map(permission => (
                            <div key={permission.id} className="flex items-start gap-2">
                              <Checkbox
                                id={`perm-${permission.id}`}
                                checked={editingPermissions.includes(permission.id)}
                                onCheckedChange={(checked) => {
                                  setEditingPermissions(prev =>
                                    checked
                                      ? [...prev, permission.id]
                                      : prev.filter(id => id !== permission.id)
                                  );
                                }}
                              />
                              <Label htmlFor={`perm-${permission.id}`} className="text-sm leading-tight cursor-pointer">{permission.label}</Label>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-2">已选权限</p>
              <div className="flex flex-wrap gap-1">
                {editingPermissions.includes('all') ? (
                  <Badge className="bg-purple-100 text-purple-700">全部权限</Badge>
                ) : editingPermissions.length === 0 ? (
                  <span className="text-xs text-gray-400">未选择任何权限</span>
                ) : (
                  editingPermissions.map(p => {
                    const def = ADMIN_PERMISSION_DEFINITIONS.find(d => d.id === p);
                    return <Badge key={p} variant="outline" className="text-xs">{def?.label || p}</Badge>;
                  })
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowRoleDialog(false); setEditingPermissions([]); }}>取消</Button>
            <Button onClick={handleRoleChange}>确认修改</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
