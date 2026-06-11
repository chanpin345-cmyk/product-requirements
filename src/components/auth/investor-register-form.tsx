'use client';

import { EmailCodeRegisterForm } from '@/components/auth/email-code-register-form';
import { useAuth } from '@/contexts/auth-context';

interface RegisterFormProps {
  className?: string;
}

export function InvestorRegisterForm({ className }: RegisterFormProps) {
  const { register } = useAuth();

  return (
    <EmailCodeRegisterForm
      className={className}
      source="investor"
      title="投资者邮箱注册"
      description="仅创建普通投资者登录账户，KYC 与合格投资者升级会在认购前继续完成。"
      defaultEmail="demo-new-investor@starrysea.com"
      defaultPassword="Demo@2026"
      accentClassName="bg-blue-600 hover:bg-blue-700"
      loginHref="/auth/investor/login"
      submitLabel="完成投资者注册"
      successTitle="投资者账户已创建"
      successDescription="请使用邮箱和密码登录。登录后可在个人中心维护资料，并在认购前完成 KYC 与资产认证。"
      onRegister={async ({ email, password }) => {
        await register({
          email,
          password,
          name: email.split('@')[0],
          investorType: 'retail',
        });
      }}
    />
  );
}
