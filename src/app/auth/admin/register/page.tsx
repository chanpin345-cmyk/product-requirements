'use client';

import Link from 'next/link';
import { Layers, Shield } from 'lucide-react';
import { EmailCodeRegisterForm } from '@/components/auth/email-code-register-form';
import { saveAdminUserAccount } from '@/lib/platform-auth';

export default function AdminRegisterPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100">
      <header className="p-4">
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-slate-700 to-slate-900">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold text-gray-900">Starrysea</span>
        </Link>
      </header>

      <main className="flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <EmailCodeRegisterForm
            source="admin"
            title="管理后台邮箱注册"
            description="先创建管理后台登录账户，部门和权限可在账号管理中继续配置。"
            defaultEmail="demo-new-admin@rwa-platform.com"
            defaultPassword="Admin@2026"
            accentClassName="bg-slate-800 hover:bg-slate-900"
            loginHref="/auth/admin/login"
            submitLabel="完成管理员注册"
            successTitle="管理员账户已创建"
            successDescription="请使用邮箱和密码登录。默认账号可进入后台，后续可在账号管理中细分部门与权限。"
            onRegister={({ email, password }) => {
              saveAdminUserAccount({
                email,
                name: email.split('@')[0],
                password,
              });
            }}
          />

          <div className="mt-6 text-center">
            <Link href="/" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-slate-900">
              <Shield className="h-4 w-4" />
              返回首页
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
