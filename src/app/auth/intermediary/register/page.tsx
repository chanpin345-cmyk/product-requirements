'use client';

import Link from 'next/link';
import { Building2, Layers } from 'lucide-react';
import { EmailCodeRegisterForm } from '@/components/auth/email-code-register-form';
import { registerIntermediary } from '@/lib/intermediary-utils';
import { upsertIntermediaryCredential } from '@/lib/intermediary-auth';

export default function IntermediaryRegisterPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-amber-50">
      <header className="p-4">
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-600 to-amber-700">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold text-gray-900">Starrysea</span>
        </Link>
      </header>

      <main className="flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <EmailCodeRegisterForm
            source="intermediary"
            title="中介机构邮箱注册"
            description="先创建合作机构登录账户，机构类型、联系人和企业证照将在登录后补充。"
            defaultEmail="demo-new-intermediary@starrysea.com"
            defaultPassword="Demo@123456"
            accentClassName="bg-amber-600 hover:bg-amber-700"
            loginHref="/auth/intermediary/login"
            submitLabel="完成中介机构注册"
            successTitle="中介机构账户已创建"
            successDescription="请使用邮箱和密码登录。首次登录后可补充机构资料，并根据资料进入对应中介角色工作台。"
            onRegister={({ email, password }) => {
              const prefix = email.split('@')[0];
              registerIntermediary({
                name: '待补充合作机构',
                type: 'licensed_entity',
                licenseNumber: '待补充',
                contactPerson: prefix,
                contactEmail: email,
                address: '待补充',
                description: '待补充机构资料',
                documents: [],
                registeredBy: email,
              });
              upsertIntermediaryCredential(email, password);
            }}
          />

          <div className="mt-6 text-center">
            <Link href="/" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-amber-700">
              <Building2 className="h-4 w-4" />
              返回首页
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
