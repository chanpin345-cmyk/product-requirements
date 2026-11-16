import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Users, Shield, Building2, BriefcaseBusiness, Warehouse, Vault, Wallet, Factory } from 'lucide-react';

const portalItems = [
  { title: '投资者入口', href: '/auth/investor/login', desc: '登录、注册、找回密码、KYC/KYB 与升级认证', icon: Users },
  { title: '发行方入口', href: '/auth/issuer/login', desc: '登录、注册、企业证照上传、金融机构无锡仓联合登录', icon: Shield },
  { title: '中介机构入口', href: '/auth/intermediary/login', desc: '持牌券商、基金秘书、律所等中介机构登录', icon: BriefcaseBusiness },
  { title: '管理后台入口', href: '/auth/admin/login', desc: '平台管理员登录、审核与配置入口', icon: Building2 },
  { title: '金融机构供应链金融后台入口', href: '/auth/scf/login', desc: '金融机构内部池管理员登录：质押池配置、质押审批与放款', icon: Warehouse, accent: 'emerald' as const },
  { title: 'RWA 代币托管钱包系统入口', href: '/auth/custody/login', desc: '托管系统登录：三类托管地址管理、商家代币台账、质押池与逾期地址流水', icon: Vault, accent: 'indigo' as const },
  { title: 'Starrysea 钱包后台入口', href: '/auth/wallet/login', desc: '独立钱包后台登录：纯钱包模块（激活/恢复 MPC 钱包、资产、转账、记录、安全），不开放自助注册', icon: Wallet, accent: 'sky' as const },
  { title: '金融机构无锡仓 · 保税仓管理系统入口', href: '/auth/wms/login', desc: '仓库管理员登录：质押锁仓凭证与解押解锁仓凭证上传（WMS），不开放自助注册', icon: Factory, accent: 'amber' as const },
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
            const isEmerald = 'accent' in item && item.accent === 'emerald';
            const isIndigo = 'accent' in item && item.accent === 'indigo';
            const isSky = 'accent' in item && item.accent === 'sky';
            const isAmber = 'accent' in item && item.accent === 'amber';
            const iconBg = isEmerald ? 'bg-emerald-100' : isIndigo ? 'bg-indigo-100' : isSky ? 'bg-sky-100' : isAmber ? 'bg-amber-100' : 'bg-blue-100';
            const iconColor = isEmerald ? 'text-emerald-600' : isIndigo ? 'text-indigo-600' : isSky ? 'text-sky-600' : isAmber ? 'text-amber-600' : 'text-blue-600';
            const btnClass = isEmerald ? 'bg-emerald-600 hover:bg-emerald-700' : isIndigo ? 'bg-indigo-600 hover:bg-indigo-700' : isSky ? 'bg-sky-600 hover:bg-sky-700' : isAmber ? 'bg-amber-600 hover:bg-amber-700' : 'bg-blue-600 hover:bg-blue-700';
            return (
              <Card key={item.href} className="border-0 shadow-lg">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconBg}`}>
                      <Icon className={`h-5 w-5 ${iconColor}`} />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{item.title}</CardTitle>
                      <CardDescription>{item.desc}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <Button asChild className={`w-full ${btnClass}`}>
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
