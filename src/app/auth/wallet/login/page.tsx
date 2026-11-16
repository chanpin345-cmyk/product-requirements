'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Wallet, Eye, EyeOff, LogIn, AlertCircle, Lock, Loader2, User, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { getWalletConsoleAccount, WALLET_CONSOLE_DEFAULT_ACCOUNT } from '@/lib/wallet-console-auth';

/**
 * Starrysea 钱包后台 · 登录页（V9.23）
 * 独立门户视觉（天蓝主题，区别于发行方翡翠绿 / 金融机构翡翠绿 / 托管靛蓝）。
 * 单一角色（钱包后台运营员），无需岗位选择；**不提供注册入口**——账号由平台内部开通。
 * 演示直进兼容：/wallet 页面本身无登录门槛，本页仅做演示身份登录，不强制路由守卫。
 */
export default function WalletConsoleLoginPage() {
  const router = useRouter();
  const { demoModeEnabled, switchRole, toggleDemoMode } = useDemoMode();
  const [mounted, setMounted] = useState(false);
  const [account, setAccount] = useState(WALLET_CONSOLE_DEFAULT_ACCOUNT);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => setMounted(true), []);

  // 已有会话 → 直接进钱包后台
  useEffect(() => {
    if (mounted && sessionStorage.getItem('starryseaWalletConsoleSession') === '1') {
      router.replace('/wallet');
    }
  }, [mounted, router]);

  // 预填演示账户凭证
  useEffect(() => {
    if (mounted) setAccount(getWalletConsoleAccount());
  }, [mounted]);

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      // 模拟后台鉴权耗时
      await new Promise((resolve) => setTimeout(resolve, 800));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.username.trim())) {
        setError('请输入有效的邮箱地址');
        return;
      }
      const stored = getWalletConsoleAccount();
      if (account.username.trim() !== stored.username || account.password !== stored.password) {
        setError('邮箱或密码不正确（演示账户：wallet@starrysea.io，初始密码 Wallet@2026）');
        return;
      }
      sessionStorage.setItem('starryseaWalletConsoleSession', '1');
      // 同步演示控制台角色，便于浮窗身份联动
      if (!demoModeEnabled) toggleDemoMode();
      switchRole('wallet_console');
      setSuccess(true);
      setTimeout(() => router.push('/wallet'), 900);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-sky-950 via-sky-900 to-slate-900 px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="bg-sky-50 border-b border-sky-100 p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 bg-gradient-to-br from-sky-400 to-teal-500 rounded-xl flex items-center justify-center shadow-lg shadow-sky-500/20">
                <Wallet className="h-6 w-6 text-sky-950" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900">Starrysea 钱包后台</h1>
                <p className="text-xs text-sky-700 mt-0.5">Starrysea Wallet Console · 运营登录</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {success ? (
              /* 登录成功态 */
              <div className="py-8 text-center">
                <div className="mx-auto mb-4 h-16 w-16 bg-sky-100 rounded-full flex items-center justify-center">
                  <LogIn className="h-8 w-8 text-sky-600" />
                </div>
                <p className="text-base font-bold text-gray-900">登录成功</p>
                <p className="text-sm text-gray-500 mt-1">正在进入 Starrysea 钱包后台（钱包后台运营员）…</p>
                <Loader2 className="h-5 w-5 animate-spin text-sky-600 mx-auto mt-4" />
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
                  <Label htmlFor="wallet-console-username">运营邮箱</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="wallet-console-username"
                      value={account.username}
                      onChange={(e) => { setAccount({ ...account, username: e.target.value }); if (error) setError(null); }}
                      placeholder="wallet@starrysea.io"
                      className="pl-10 h-11"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="wallet-console-password">密码</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="wallet-console-password"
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

                <div className="flex items-start gap-2 bg-sky-50/60 border border-sky-100 rounded-lg p-3">
                  <Wallet className="h-4 w-4 text-sky-600 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-gray-500 leading-relaxed">
                    Starrysea 平台钱包后台：激活与恢复 MPC 钱包、资产与收款地址、转账与流水记录、联系人与安全设置，功能与各门户内置的钱包模块完全一致。
                  </p>
                </div>

                <Button
                  className="w-full h-12 bg-sky-600 hover:bg-sky-700 text-white"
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
                      登录钱包后台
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
            className="inline-flex items-center gap-1.5 text-sm text-sky-300/80 hover:text-sky-200"
          >
            返回账户入口
          </Link>
          <p className="text-[11px] text-sky-200/40 leading-relaxed">
            Starrysea 钱包后台 · 账号由平台内部开通，不开放自助注册
          </p>
        </div>
      </div>
    </div>
  );
}
