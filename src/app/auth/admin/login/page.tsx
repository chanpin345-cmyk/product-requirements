'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shield, Eye, EyeOff, LogIn, AlertCircle, Lock, Loader2, User, Building2, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { getAdminAccount, ADMIN_DEFAULT_ACCOUNT, setAdminLogin } from '@/lib/admin-auth';

/**
 * 平台管理后台 · 登录页（V9.132，violet 主题——区别于 SCF emerald / WMS amber / 托管 indigo）
 * 纯账号密码 + 演示账户预填（admin@rwa-platform.com / Admin123!@#），轻量会话（adminPlatformSession）。
 * 管理后台页面无强制登录守卫（跟随演示直进惯例），本页仅做演示身份登录联动。
 */
export default function AdminLoginPage() {
  const router = useRouter();
  const { demoModeEnabled, switchRole, toggleDemoMode } = useDemoMode();
  const [mounted, setMounted] = useState(false);
  const [account, setAccount] = useState(ADMIN_DEFAULT_ACCOUNT);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => setMounted(true), []);

  // 已有管理后台会话 → 直接进看板
  useEffect(() => {
    if (mounted && sessionStorage.getItem('adminPlatformSession') === '1') {
      router.replace('/admin');
    }
  }, [mounted, router]);

  // 预填演示账户的当前凭证
  useEffect(() => {
    if (mounted) setAccount(getAdminAccount());
  }, [mounted]);

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      // 模拟平台内部鉴权耗时
      await new Promise((resolve) => setTimeout(resolve, 800));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.username.trim())) {
        setError('请输入有效的邮箱地址');
        return;
      }
      const stored = getAdminAccount();
      if (account.username.trim() !== stored.username || account.password !== stored.password) {
        setError('邮箱或密码不正确（演示账户：admin@rwa-platform.com，初始密码 Admin123!@#）');
        return;
      }
      setAdminLogin(account.username.trim());
      // 同步演示控制台角色，便于浮窗身份联动
      if (!demoModeEnabled) toggleDemoMode();
      switchRole('platform_admin');
      setSuccess(true);
      setTimeout(() => router.push('/admin'), 900);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-violet-950 via-violet-900 to-slate-900 px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="bg-violet-50 border-b border-violet-100 p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 bg-gradient-to-br from-violet-400 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-violet-500/20">
                <Shield className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900">平台管理后台</h1>
                <p className="text-xs text-violet-700 mt-0.5">Platform Admin Console · 运营管理登录</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {success ? (
              /* 登录成功态 */
              <div className="py-8 text-center">
                <div className="mx-auto mb-4 h-16 w-16 bg-violet-100 rounded-full flex items-center justify-center">
                  <LogIn className="h-8 w-8 text-violet-600" />
                </div>
                <p className="text-base font-bold text-gray-900">登录成功</p>
                <p className="text-sm text-gray-500 mt-1">正在进入 平台管理后台…</p>
                <Loader2 className="h-5 w-5 animate-spin text-violet-600 mx-auto mt-4" />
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
                  <Label htmlFor="admin-username">管理员邮箱</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="admin-username"
                      value={account.username}
                      onChange={(e) => { setAccount({ ...account, username: e.target.value }); if (error) setError(null); }}
                      placeholder="admin@rwa-platform.com"
                      className="pl-10 h-11"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="admin-password">密码</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="admin-password"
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

                <div className="flex items-start gap-2 bg-violet-50/60 border border-violet-100 rounded-lg p-3">
                  <Building2 className="h-4 w-4 text-violet-600 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-gray-500 leading-relaxed">
                    平台运营管理端：合作机构入驻白名单管理（运营机构 / 保税仓，增删冻结锁定）与 B 端运营数据看板（授信申请 · 质押 · 机构维度）。
                  </p>
                </div>

                <Button
                  className="w-full h-12 bg-violet-600 hover:bg-violet-700 text-white"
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
                      登录平台管理后台
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
