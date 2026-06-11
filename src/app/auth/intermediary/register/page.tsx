'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Building2, Layers } from 'lucide-react';
import { EmailCodeRegisterForm } from '@/components/auth/email-code-register-form';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { INTERMEDIARY_TYPE_CONFIG, registerIntermediary, type IntermediaryType } from '@/lib/intermediary-utils';
import { upsertIntermediaryCredential } from '@/lib/intermediary-auth';

const INTERMEDIARY_REGISTER_TYPES: IntermediaryType[] = [
  'licensed_entity',
  'law_firm',
  'fund_secretary',
  'accounting_firm',
  'security_audit_firm',
  'rating_agency',
  'valuation_agency',
];

export default function IntermediaryRegisterPage() {
  const [intermediaryType, setIntermediaryType] = useState<IntermediaryType>('licensed_entity');
  const selectedTypeConfig = INTERMEDIARY_TYPE_CONFIG[intermediaryType];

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
            description="注册时先选择机构类型并创建登录账户，机构名称、联系人和企业证照将在登录后补齐。"
            defaultEmail="demo-new-intermediary@starrysea.com"
            defaultPassword="Demo@123456"
            accentClassName="bg-amber-600 hover:bg-amber-700"
            loginHref="/auth/intermediary/login"
            submitLabel="完成中介机构注册"
            successTitle="中介机构账户已创建"
            successDescription={`已记录机构类型：${selectedTypeConfig.label}。请使用邮箱和密码登录，首次登录后继续补齐企业材料。`}
            additionalFieldsPlacement="beforeEmail"
            additionalFields={
              <div className="space-y-2">
                <Label htmlFor="intermediary-type">机构类型</Label>
                <Select value={intermediaryType} onValueChange={(value) => setIntermediaryType(value as IntermediaryType)}>
                  <SelectTrigger id="intermediary-type" className="h-12 w-full bg-white">
                    <SelectValue placeholder="请选择要注册的机构类型" />
                  </SelectTrigger>
                  <SelectContent position="popper" className="w-[var(--radix-select-trigger-width)]">
                    {INTERMEDIARY_REGISTER_TYPES.map((type) => {
                      const config = INTERMEDIARY_TYPE_CONFIG[type];
                      return (
                        <SelectItem key={type} value={type}>
                          {config.label}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                <div className="min-h-11 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
                  {selectedTypeConfig.desc}
                </div>
              </div>
            }
            onRegister={({ email, password }) => {
              const prefix = email.split('@')[0];
              registerIntermediary({
                name: '待补充合作机构',
                type: intermediaryType,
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
