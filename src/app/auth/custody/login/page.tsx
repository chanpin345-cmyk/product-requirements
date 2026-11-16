'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Vault, Eye, EyeOff, LogIn, AlertCircle, Lock, Loader2, User, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { getCustodyAccount, CUSTODY_DEFAULT_ACCOUNT } from '@/lib/custody-auth';

/**
 * 数字化凭证托管钱包系统 · 登录页（托管系统独立视觉——靛蓝主题，区别于金融机构翡翠绿）
 * 单一托管方角色（托管运营专员），无需岗位选择。
 * 保持演示直进兼容：/custody 页面本身无登录门槛，本页仅做演示身份登录，不强制路由守卫。
 * 账号密码校验演示账户凭证（localStorage 存储；默认 custody@rwa-custody.io / Custody@2026 预填）。
 */
export default function CustodyLoginPage() {
  const router = useRouter();
  const { demoModeEnabled, switchRole, toggleDemoMode } = useDemoMode();
  const [mounted, setMounted] = useState(false);
  const [account, setAccount] = useState(CUSTODY_DEFAULT_ACCOUNT);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => setMounted(true), []);

  // 已有托管系统会话 → 直接进总览
  useEffect(() => {
    if (mounted && sessionStorage.getItem('custodySystemSession') === '1') {
      router.replace('/custody');
    }
  }, [mounted, router]);

  // 预填演示账户凭证
  useEffect(() => {
    if (mounted) setAccount(getCustodyAccount());
  }, [mounted]);

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      // 模拟托管系统鉴权耗时
      await new Promise((resolve) => setTimeout(resolve, 800));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.username.trim())) {
        setError('请输入有效的邮箱地址');
        return;
      }
      const stored = getCustodyAccount();
      if (account.username.trim() !== stored.username || account.password !== stored.password) {
        setError('邮箱或密码不正确（演示账户：custody@rwa-custody.io，初始密码 Custody@2026）');
        return;
      }
      sessionStorage.setItem('custodySystemSession', '1');
      // 同步演示控制台角色，便于浮窗身份联动
      if (!demoModeEnabled) toggleDemoMode();
      switchRole('custody_system');
      setSuccess(true);
      setTimeout(() => router.push('/custody'), 900);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-indigo-950 via-indigo-900 to-slate-900 px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="bg-indigo-50 border-b border-indigo-100 p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 bg-gradient-to-br from-indigo-400 to-violet-500 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <Vault className="h-6 w-6 text-indigo-950" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900">数字化凭证托管钱包系统</h1>
                <p className="text-xs text-indigo-700 mt-0.5">Digital Warrant Custody Console · 托管方登录</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {success ? (
              /* 登录成功态 */
              <div className="py-8 text-center">
                <div className="mx-auto mb-4 h-16 w-16 bg-indigo-100 rounded-full flex items-center justify-center">
                  <LogIn className="h-8 w-8 text-indigo-600" />
                </div>
                <p className="text-base font-bold text-gray-900">登录成功</p>
                <p className="text-sm text-gray-500 mt-1">正在进入 数字化凭证托管钱包系统（托管运营专员）…</p>
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mt-4" />
              </div>
            ) : (
              <>
                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2 text-red-700 text-sm">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    {error}
                    <button type="button" onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600">×</button>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="custody-username">托管方邮箱</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="custody-username"
                      value={account.username}
                      onChange={(e) => { setAccount({ ...account, username: e.target.value }); if (error) setError(null); }}
                      placeholder="custody@rwa-custody.io"
                      className="pl-10 h-11"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="custody-password">密码</Label>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="custody-password"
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

                <div className="flex items-start gap-2 bg-indigo-50/60 border border-indigo-100 rounded-lg p-3">
                  <Vault className="h-4 w-4 text-indigo-600 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-gray-500 leading-relaxed">
                    仓单 仓单数字化凭证托管系统：三类托管地址（商家共用地址 A / 质押池接收 B / 逾期接收 C）统一管理，链上转账与销毁动作由托管系统按各门户页面确认指令执行，全程留痕可审计。
                  </p>
                </div>

                <Button
                  className="w-full h-12 bg-indigo-600 hover:bg-indigo-700 text-white"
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
                      登录托管钱包系统
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </>
                  )}
                </Button>
                <p className="text-xs text-gray-400 text-center">演示环境：邮箱与密码已预填，点击登录即可</p>
              </>
            )}
          </div>
        </div>

        <div className="mt-6 text-center space-y-1">
          <Link
            href="/auth"
            className="inline-flex items-center gap-1.5 text-sm text-indigo-300/80 hover:text-indigo-200"
          >
            返回账户入口
          </Link>
          <p className="text-[11px] text-indigo-200/40 leading-relaxed">
            数字化凭证托管钱包系统 · 仅限授权托管方访问<br />
            全部链上动作（转账/销毁）由托管系统执行并留痕
          </p>
        </div>
      </div>
    </div>
  );
}
