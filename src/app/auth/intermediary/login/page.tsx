'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Briefcase, KeyRound, Mail, UserCheck, AlertCircle } from 'lucide-react';
import { useDemoMode, type DemoRole } from '@/contexts/demo-mode-context';
import { getIntermediaryCredentialByEmail } from '@/lib/intermediary-auth';
import { getIntermediaryByEmail, getStoredIntermediaries, type IntermediaryType } from '@/lib/intermediary-utils';
import {
  isCustomRegisteredIntermediary,
  mapIntermediaryTypeToDemoRole,
  saveCurrentIntermediarySession,
} from '@/lib/intermediary-session';

const DEMO_ACCOUNTS: Array<{
  role: DemoRole;
  label: string;
  email: string;
  password: string;
  description: string;
}> = [
  {
    role: 'intermediary_licensed',
    label: '持牌券商',
    email: 'ops@hkvasp.com',
    password: 'Demo@123456',
    description: '查看募资钱包、白名单、投资者沟通等代币运营能力。',
  },
  {
    role: 'intermediary_law',
    label: '律师事务所',
    email: 'partner@globallaw.com',
    password: 'Demo@123456',
    description: '查看法律意见书、合规审查与补正任务。',
  },
  {
    role: 'intermediary_accounting',
    label: '会计师事务所',
    email: 'audit@kpmg.com',
    password: 'Demo@123456',
    description: '查看审计报告、估值复核与财务鉴证任务。',
  },
  {
    role: 'intermediary_secretary',
    label: '基金秘书',
    email: 'secretary@victoriafund.hk',
    password: 'Demo@123456',
    description: '查看项目全量档案、投资者摘要，并维护 NAV 与年化收益。',
  },
  {
    role: 'intermediary_security',
    label: '技术审计机构',
    email: 'security@securechain.io',
    password: 'Demo@123456',
    description: '查看智能合约审计、漏洞复测与上线前检查任务。',
  },
];

export default function IntermediaryLoginPage() {
  const router = useRouter();
  const { switchRole, demoModeEnabled, toggleDemoMode } = useDemoMode();
  const [selectedRole, setSelectedRole] = useState<DemoRole>('intermediary_licensed');
  const selectedAccount = useMemo(
    () => DEMO_ACCOUNTS.find((item) => item.role === selectedRole) || DEMO_ACCOUNTS[0],
    [selectedRole],
  );
  const [email, setEmail] = useState(selectedAccount.email);
  const [password, setPassword] = useState(
    getIntermediaryCredentialByEmail(selectedAccount.email)?.password || selectedAccount.password,
  );
  const [error, setError] = useState<string | null>(null);

  const applyAccount = (role: DemoRole) => {
    const account = DEMO_ACCOUNTS.find((item) => item.role === role) || DEMO_ACCOUNTS[0];
    setSelectedRole(role);
    setEmail(account.email);
    setPassword(getIntermediaryCredentialByEmail(account.email)?.password || account.password);
    setError(null);
  };

  const resolveRoleFromEmail = (normalizedEmail: string): DemoRole => {
    const demo = DEMO_ACCOUNTS.find((item) => item.email.trim().toLowerCase() === normalizedEmail);
    if (demo) return demo.role;
    const stored = getStoredIntermediaries().find((item) => item.contactEmail.trim().toLowerCase() === normalizedEmail);
    return stored ? mapIntermediaryTypeToDemoRole(stored.type) : selectedRole;
  };

  const handleLogin = () => {
    setError(null);
    const normalizedEmail = email.trim().toLowerCase();
    const credential = getIntermediaryCredentialByEmail(normalizedEmail);
    if (!credential) {
      setError('未找到对应中介机构账户，请使用演示账号登录或先完成注册。');
      return;
    }
    if (credential.password !== password) {
      setError('邮箱或密码不正确，请重试。');
      return;
    }

    if (!demoModeEnabled) toggleDemoMode();

    const role = resolveRoleFromEmail(normalizedEmail);
    const roleRedirect = role === 'intermediary_secretary' ? '/intermediary/secretary-ops' : '/intermediary/workbench';
    const intermediary = getIntermediaryByEmail(normalizedEmail);
    if (intermediary?.status === 'suspended') {
      setError('账户已被停用，请联系管理员处理。');
      return;
    }
    saveCurrentIntermediarySession(normalizedEmail);
    switchRole(role);
    router.push(isCustomRegisteredIntermediary(normalizedEmail) ? '/intermediary/workbench' : roleRedirect);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white px-4 py-12">
      <div className="mx-auto max-w-5xl">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Card className="border-0 shadow-xl">
            <CardHeader className="space-y-3">
              <Badge variant="outline" className="w-fit border-amber-200 bg-amber-50 text-amber-700">中介机构门户</Badge>
              <CardTitle className="text-2xl">中介机构登录</CardTitle>
              <CardDescription>支持持牌券商、律师事务所、会计师事务所、基金秘书、技术审计机构的演示登录。</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
                演示说明：登录后会自动切换到对应机构身份。若首次登录无业务数据，将先引导上传企业证照后再进入后台。
              </div>

              <div className="space-y-3">
                <Label>快捷选择演示账号</Label>
                <div className="grid gap-2 md:grid-cols-2">
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.role}
                      type="button"
                      onClick={() => applyAccount(account.role)}
                      className={`rounded-lg border p-3 text-left transition ${selectedRole === account.role ? 'border-amber-400 bg-amber-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-gray-900">{account.label}</p>
                        {selectedRole === account.role && <Badge className="bg-amber-100 text-amber-700">当前</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-gray-500">{account.email}</p>
                      <p className="mt-2 text-xs text-gray-600">{account.description}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">登录邮箱</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <Input id="email" value={email} onChange={(e) => { setEmail(e.target.value); if (error) setError(null); }} className="pl-9" />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">密码</Label>
                  <Link href="/auth/intermediary/forgot-password" className="text-sm text-amber-600 hover:underline">
                    忘记密码？
                  </Link>
                </div>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <Input id="password" type="password" value={password} onChange={(e) => { setPassword(e.target.value); if (error) setError(null); }} className="pl-9" />
                </div>
              </div>
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <Button onClick={handleLogin} className="w-full bg-amber-600 hover:bg-amber-700">
                <Briefcase className="mr-2 h-4 w-4" />
                登录并进入中介机构后台
              </Button>
              <div className="text-center text-sm text-gray-500">
                还不是合作机构？
                <Link href="/auth/intermediary/register" className="ml-1 text-amber-600 hover:underline">注册成为合作机构</Link>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <UserCheck className="h-5 w-5 text-amber-600" />
                本轮新增的基金秘书能力
              </CardTitle>
              <CardDescription>作为香港基金秘书，后台展示侧重法定合规、基金治理与运营支持。</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-gray-600">
              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="font-medium text-gray-900">可查看</p>
                <p className="mt-2">其参与的 RWA 项目全量档案、项目状态、投资者摘要、会议档案、法定申报与监管来函。</p>
              </div>
              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="font-medium text-gray-900">可维护</p>
                <p className="mt-2">项目净值、年化收益、信息披露日程、法定申报节点、董事会/股东会纪要归档。</p>
              </div>
              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="font-medium text-gray-900">只读范围</p>
                <p className="mt-2">项目所有信息与投资者信息默认只读展示，不直接操作认购、白名单和资金流转。</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
