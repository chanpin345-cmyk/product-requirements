import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Users, Shield, Building2, BriefcaseBusiness } from 'lucide-react';

const portalItems = [
  { title: '投资者入口', href: '/auth/investor/login', desc: '登录、注册、找回密码、KYC/KYB 与升级认证', icon: Users },
  { title: '发行方入口', href: '/auth/issuer/login', desc: '登录、注册、企业证照上传与发行方后台入口', icon: Shield },
  { title: '中介机构入口', href: '/auth/intermediary/login', desc: '持牌券商、基金秘书、律所等中介机构登录', icon: BriefcaseBusiness },
  { title: '管理后台入口', href: '/auth/admin/login', desc: '平台管理员登录、审核与配置入口', icon: Building2 },
];

export default function AuthRootPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-blue-50 px-4 py-12">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">账户入口</h1>
          <p className="mt-2 text-sm text-gray-500">选择对应门户进入登录、注册或认证流程。</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {portalItems.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.href} className="border-0 shadow-lg">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100">
                      <Icon className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{item.title}</CardTitle>
                      <CardDescription>{item.desc}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <Button asChild className="w-full bg-blue-600 hover:bg-blue-700">
                    <Link href={item.href}>进入 {item.title}</Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
