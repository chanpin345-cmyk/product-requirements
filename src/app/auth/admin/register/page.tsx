'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Shield, UserPlus, Eye, EyeOff } from 'lucide-react';
import {
  PLATFORM_PASSWORD_RULE_HINT,
  findPlatformEmailOwner,
  getPlatformSourceLabel,
  saveAdminRegistration,
  validatePlatformPassword,
} from '@/lib/platform-auth';

export default function AdminRegisterPage() {
  const [form, setForm] = useState({
    name: '李志强',
    email: 'lizhiqiang@rwa-platform.com',
    password: 'Demo@2026',
    confirmPassword: 'Demo@2026',
    department: 'compliance',
    role: 'compliance_manager',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = () => {
    const normalizedEmail = form.email.trim().toLowerCase();
    const existing = findPlatformEmailOwner(normalizedEmail);
    if (existing) {
      setError(`该邮箱已被${getPlatformSourceLabel(existing.source)}使用，请更换邮箱。`);
      return;
    }

    const passwordCheck = validatePlatformPassword(form.password);
    if (!passwordCheck.valid) {
      setError(passwordCheck.message);
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError('两次输入的密码不一致，请重新确认。');
      return;
    }

    setError(null);
    setLoading(true);
    setTimeout(() => {
      saveAdminRegistration({
        name: form.name.trim(),
        email: normalizedEmail,
        department: form.department,
        role: form.role,
        createdAt: new Date().toISOString(),
      });
      setSubmitted(true);
      setLoading(false);
    }, 1500);
  };

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-8 text-center">
            <div className="mx-auto mb-4 p-3 bg-green-100 rounded-full w-fit">
              <Shield className="h-8 w-8 text-green-600" />
            </div>
            <h2 className="text-xl font-bold mb-2">注册申请已提交</h2>
            <p className="text-gray-500 text-sm mb-4">您的注册申请已提交，等待超级管理员审核通过后即可登录。</p>
            <Button variant="outline" onClick={() => window.location.href = '/auth/admin/login'}>返回登录</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 p-3 bg-blue-100 rounded-full w-fit">
            <Shield className="h-8 w-8 text-blue-600" />
          </div>
          <CardTitle className="text-2xl">管理后台注册</CardTitle>
          <p className="text-sm text-gray-500 mt-1">注册申请需经超级管理员审核</p>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">姓名</label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="输入真实姓名" />
            </div>
            <div>
              <label className="text-sm font-medium">邮箱</label>
              <Input type="email" value={form.email} onChange={e => { setForm({ ...form, email: e.target.value }); setError(null); }} placeholder="输入工作邮箱" />
            </div>
            <div>
              <label className="text-sm font-medium">密码</label>
              <div className="relative">
                <Input type={showPassword ? 'text' : 'password'} value={form.password} onChange={e => { setForm({ ...form, password: e.target.value }); setError(null); }} placeholder="设置密码" />
                <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1 text-xs text-gray-500">{PLATFORM_PASSWORD_RULE_HINT}</p>
            </div>
            <div>
              <label className="text-sm font-medium">确认密码</label>
              <Input type="password" value={form.confirmPassword} onChange={e => { setForm({ ...form, confirmPassword: e.target.value }); setError(null); }} placeholder="再次输入密码" />
            </div>
            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}
            <div>
              <label className="text-sm font-medium">部门</label>
              <Select value={form.department} onValueChange={v => setForm({ ...form, department: v })}>
                <SelectTrigger><SelectValue placeholder="选择部门" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="operations">运营部</SelectItem>
                  <SelectItem value="compliance">合规部</SelectItem>
                  <SelectItem value="risk">风控部</SelectItem>
                  <SelectItem value="tech">技术部</SelectItem>
                  <SelectItem value="management">管理层</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">申请角色</label>
              <Select value={form.role} onValueChange={v => setForm({ ...form, role: v })}>
                <SelectTrigger><SelectValue placeholder="选择申请角色" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ops_specialist">运营专员</SelectItem>
                  <SelectItem value="ops_manager">运营经理</SelectItem>
                  <SelectItem value="compliance_specialist">合规专员</SelectItem>
                  <SelectItem value="compliance_manager">合规经理</SelectItem>
                  <SelectItem value="cco">首席合规官</SelectItem>
                  <SelectItem value="ceo">CEO</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full" onClick={handleSubmit} disabled={loading}>
              <UserPlus className="h-4 w-4 mr-2" />{loading ? '提交中...' : '提交注册申请'}
            </Button>
            <div className="text-center">
              <p className="text-sm text-gray-500">
                已有账户？{' '}
                <a href="/auth/admin/login" className="text-blue-600 hover:underline">立即登录</a>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
