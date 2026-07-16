'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Mail, ShieldCheck, User2, Key } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { getAdminRoleConfig, getAdminRoleIdByEmail } from '@/lib/admin-role-config';
import { TwoFactorAuthSettings } from '@/components/common/two-factor-auth-settings';

export default function AdminProfilePage() {
  const { user } = useAuth();
  const [twoFAEnabled, setTwoFAEnabled] = useState(false);
  const adminUser = user?.role === 'admin' ? user : null;

  if (!adminUser) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">管理员资料</h1>
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            暂未识别到当前管理员账号，请先登录后再查看资料。
          </CardContent>
        </Card>
      </div>
    );
  }

  const roleConfig = getAdminRoleConfig(getAdminRoleIdByEmail(adminUser.email));
  const roleLabel = roleConfig?.label || '基础运营角色（待配置）';
  const permissionSummary = roleConfig?.permissionLabels || ['管理后台访问', '审核工作台操作', '平台数据查看'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">管理员资料</h1>
          <p className="mt-1 text-gray-500">邮箱注册后先创建管理后台账户，部门与细分权限可在账号管理中继续配置。</p>
        </div>
        <Badge className="bg-emerald-100 text-emerald-700">已生效</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">账户基础信息</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <User2 className="h-4 w-4" />
              管理员姓名
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{adminUser.name}</p>
          </div>
          <div className="rounded-lg border p-4">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <ShieldCheck className="h-4 w-4" />
              当前角色
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{roleLabel}</p>
          </div>
          <div className="rounded-lg border p-4 md:col-span-2">
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Mail className="h-4 w-4" />
              登录邮箱
            </div>
            <p className="mt-2 text-sm font-medium text-gray-900">{adminUser.email}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">职责范围</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!roleConfig && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-medium text-amber-900">待完成权限配置</p>
              <p className="mt-1 text-sm text-amber-800">当前账号已具备基础登录能力，正式部门、角色和审批权限应由超级管理员在账号管理中分配。</p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {permissionSummary.map((item) => (
              <div
                key={item}
                className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-sm font-medium text-gray-700"
              >
                {item}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">安全设置</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100">
                <Key className="h-5 w-5 text-slate-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">账户密码</p>
                <p className="text-xs text-gray-500">定期修改密码以保障账户安全</p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm">
              <a href="/auth/admin/change-password">修改密码</a>
            </Button>
          </div>
          <TwoFactorAuthSettings
            enabled={twoFAEnabled}
            onEnabledChange={setTwoFAEnabled}
            email={adminUser.email}
          />
        </CardContent>
      </Card>
    </div>
  );
}
