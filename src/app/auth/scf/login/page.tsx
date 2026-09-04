'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Warehouse, Eye, EyeOff, LogIn, AlertCircle, Lock, Loader2, User, Building2, ChevronRight, Briefcase, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { getScfAccount, SCF_DEFAULT_ACCOUNT } from '../change-password/page';
import { setScfLoginRole, type ScfRole } from '@/lib/scf-roles';

/**
 * 汇银供应链金融后台 · 登录页（模拟汇银内部系统独立视觉——翡翠绿主题，区别于平台 indigo/blue）
 * 登录时选择内部角色：业务管理员（审批/核算/参数）或 财务管理员（放款/回款/链上凭证）——审批与放款分离内控。
 * 保持演示直进兼容：SCF 后台页面本身无登录门槛，本页仅做演示身份登录，不强制路由守卫（未登录默认全权限）。
 * 账号密码校验演示账户凭证（localStorage 存储，修改密码页可覆盖；默认 scf@huiyin-warehouse.com / Huiyin@2026 预填）。
 */
export default function ScfLoginPage() {
  const router = useRouter();
  const { demoModeEnabled, switchRole, toggleDemoMode } = useDemoMode();
  const [mounted, setMounted] = useState(false);
  const [account, setAccount] = useState(SCF_DEFAULT_ACCOUNT);
  const [role, setRole] = useState<Exclude<ScfRole, 'both'>>('business');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => setMounted(true), []);

  // 已有 SCF 会话 → 直接进总览
  useEffect(() => {
    if (mounted && sessionStorage.getItem('scfHuiyinSession') === '1') {
      router.replace('/scf/dashboard');
    }
  }, [mounted, router]);

  // 预填演示账户的当前凭证（修改密码后预填新密码，避免演示时误用旧密码）
  useEffect(() => {
    if (mounted) setAccount(getScfAccount());
  }, [mounted]);

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      // 模拟汇银内部系统鉴权耗时
      await new Promise((resolve) => setTimeout(resolve, 800));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.username.trim())) {
        setError('请输入有效的邮箱地址（内部邮箱格式）');
        return;
      }
      const stored = getScfAccount();
      if (account.username.trim() !== stored.username || account.password !== stored.password) {
        setError('邮箱或密码不正确（演示账户：scf@huiyin-warehouse.com，初始密码 Huiyin@2026）');
        return;
      }
      setScfLoginRole(role);
      // 同步演示控制台角色，便于浮窗身份联动
      if (!demoModeEnabled) toggleDemoMode();
      switchRole('scf_huiyin');
      setSuccess(true);
      // 展示登录成功态后进入后台
      setTimeout(() => router.push('/scf/dashboard'), 900);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-emerald-950 via-emerald-900 to-slate-900 px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="bg-emerald-50 border-b border-emerald-100 p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <Warehouse className="h-6 w-6 text-emerald-950" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900">汇银供应链金融后台</h1>
                <p className="text-xs text-emerald-700 mt-0.5">Huiyin SCF Console · 内部员工登录</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {success ? (
              /* 登录成功态 */
              <div className="py-8 text-center">
                <div className="mx-auto mb-4 h-16 w-16 bg-emerald-100 rounded-full flex items-center justify-center">
                  <LogIn className="h-8 w-8 text-emerald-600" />
                </div>
                <p className="text-base font-bold text-gray-900">登录成功</p>
                <p className="text-sm text-gray-500 mt-1">
                  正在进入 汇银供应链金融后台（{role === 'finance' ? '财务管理员' : '业务管理员'}）…
                </p>
                <Loader2 className="h-5 w-5 animate-spin text-emerald-600 mx-auto mt-4" />
              </div>
            ) : (
              <>
                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2 text-red-700 text-sm">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    {error}
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="scf-username">内部邮箱</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="scf-username"
                      value={account.username}
                      onChange={(e) => { setAccount({ ...account, username: e.target.value }); if (error) setError(null); }}
                      placeholder="scf@huiyin-warehouse.com"
                      className="pl-10 h-11"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="scf-password">密码</Label>
                    <Link href="/auth/scf/forgot-password" className="text-xs text-emerald-700 hover:underline">忘记密码？</Link>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="scf-password"
                      type={showPassword ? 'text' : 'password'}
                      value={account.password}
                      onChange={(e) => { setAccount({ ...account, password: e.target.value }); if (error) setError(null); }}
                      placeholder="输入密码"
                      className="pl-10 pr-10 h-11"
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {/* 角色选择（内部岗位） */}
                <div className="space-y-2">
                  <Label>登录身份（岗位角色）</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { key: 'business' as const, icon: Briefcase, title: '业务管理员', desc: '审批 · 核算 · 参数配置' },
                      { key: 'finance' as const, icon: Wallet, title: '财务管理员', desc: '放款 · 回款 · 链上凭证' },
                    ]).map(({ key, icon: Icon, title, desc }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setRole(key)}
                        className={`text-left rounded-xl border-2 p-3 transition-colors ${role === key ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 hover:border-gray-300'}`}
                      >
                        <Icon className={`h-5 w-5 mb-1.5 ${role === key ? 'text-emerald-600' : 'text-gray-400'}`} />
                        <div className={`text-sm font-semibold ${role === key ? 'text-emerald-800' : 'text-gray-700'}`}>{title}</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">{desc}</div>
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-gray-400 leading-relaxed">
                    审批与放款分离（双人制衡）：业务管理员负责质押审批/解押核算/池参数，财务管理员负责 HKDAP 放款/确认回款/代币销毁。
                  </p>
                </div>

                <div className="flex items-start gap-2 bg-emerald-50/60 border border-emerald-100 rounded-lg p-3">
                  <Building2 className="h-4 w-4 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-gray-500 leading-relaxed">
                    仓单代币化质押融资池运营端：质押池参数配置、质押审批与 HKDAP 放款、解质押核算与回款确认、逾期待处置与销毁记录管理。
                  </p>
                </div>

                <Button
                  className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={handleLogin}
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      正在登录…
                    </>
                  ) : (
                    <>
                      登录汇银供应链金融后台
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </>
                  )}
                </Button>
                <p className="text-xs text-gray-400 text-center">演示环境：内部邮箱与密码已预填，选择身份后点击登录即可</p>
              </>
            )}
          </div>
        </div>

        <div className="mt-6 text-center space-y-1">
          <Link
            href="/auth/issuer/login"
            className="inline-flex items-center gap-1.5 text-sm text-emerald-300/80 hover:text-emerald-200"
          >
            前往发行方门户（汇银无锡仓商户联合登录）
          </Link>
          <p className="text-[11px] text-emerald-200/40 leading-relaxed">
            汇银供应链金融部 · 仅限内部授权人员访问<br />
            质押融资业务操作全程留痕可审计
          </p>
        </div>
      </div>
    </div>
  );
}
