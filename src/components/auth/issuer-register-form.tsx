'use client';

import { EmailCodeRegisterForm } from '@/components/auth/email-code-register-form';
import { useAuth } from '@/contexts/auth-context';

export function IssuerRegisterForm({ className }: { className?: string }) {
  const { registerIssuer } = useAuth();

  return (
    <EmailCodeRegisterForm
      className={className}
      source="issuer"
      title="发行方邮箱注册"
      description="先创建发行方登录账户，企业证照和发行主体资料将在首次登录后补充。"
      defaultEmail="demo-new-issuer@rwa-platform.com"
      defaultPassword="Demo@2026"
      accentClassName="bg-indigo-600 hover:bg-indigo-700"
      loginHref="/auth/issuer/login"
      submitLabel="完成发行方注册"
      successTitle="发行方账户已创建"
      successDescription="请使用邮箱和密码登录。首次登录后系统会引导上传企业证照并补充发行方资料。"
      onRegister={async ({ email, password }) => {
        const prefix = email.split('@')[0];
        const result = await registerIssuer({
          companyName: '待补充发行主体',
          registrationNumber: '待补充',
          jurisdiction: '待补充',
          registrationDate: '',
          country: '待补充',
          city: '待补充',
          address: '待补充',
          contactName: prefix,
          contactEmail: email,
          contactPhone: '',
          password,
        });
        if (!result.success) {
          throw new Error(result.message || '发行方注册失败，请稍后重试。');
        }
      }}
    />
  );
}
