'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Warehouse, Eye, EyeOff, LogIn, AlertCircle, Lock, Loader2, User, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { getWmsAccount, WMS_DEFAULT_ACCOUNT } from '@/lib/wms-auth';
import { verifyOrgAccount } from '@/lib/scf-roles';

/**
 * 金融机构无锡仓 · 保税仓管理系统（WMS）· 登录页（V9.29，仓库方独立视觉——琥珀主题，
 * 区别于金融机构 SCF 翡翠绿与托管系统靛蓝）
 * 单一保税仓管理员角色，无需岗位选择。
 * 保持演示直进兼容：/wms 页面本身无登录门槛，本页仅做演示身份登录，不强制路由守卫。
 * 账号密码校验演示账户凭证（localStorage 存储；默认 wms@huiyin-warehouse.com / Wms@2026 预填）。
 */
export default function WmsLoginPage() {
  const router = useRouter();
  const { demoModeEnabled, switchRole, toggleDemoMode } = useDemoMode();
  const [mounted, setMounted] = useState(false);
  const [account, setAccount] = useState(WMS_DEFAULT_ACCOUNT);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => setMounted(true), []);

  // 已有 WMS 会话 → 直接进凭证工作台
  useEffect(() => {
    if (mounted && sessionStorage.getItem('wmsWarehouseSession') === '1') {
      router.replace('/wms');
    }
  }, [mounted, router]);

  // 预填演示账户凭证
  useEffect(() => {
    if (mounted) setAccount(getWmsAccount());
  }, [mounted]);

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      // 模拟保税仓系统鉴权耗时
      await new Promise((resolve) => setTimeout(resolve, 800));
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.username.trim())) {
        setError('请输入有效的邮箱地址');
        return;
      }
      const stored = getWmsAccount();
      // V9.113 白名单注册账户优先校验（注册制账户与演示账户并存）
      const orgAccount = verifyOrgAccount(account.username, account.password);
      if (!orgAccount && (account.username.trim() !== stored.username || account.password !== stored.password)) {
        setError('邮箱或密码不正确（演示账户：wms@huiyin-warehouse.com，初始密码 Wms@2026）');
        return;
      }
      sessionStorage.setItem('wmsWarehouseSession', '1');
      // 同步演示控制台角色，便于浮窗身份联动（V9.29）
      if (!demoModeEnabled) toggleDemoMode();
      switchRole('wms_warehouse');
      setSuccess(true);
      setTimeout(() => router.push('/wms'), 900);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-amber-950 via-orange-950 to-slate-900 px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="bg-amber-50 border-b border-amber-100 p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/20">
                <Warehouse className="h-6 w-6 text-amber-950" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900">金融机构无锡仓 · 保税仓管理系统</h1>
                <p className="text-xs text-amber-700 mt-0.5">Warehouse Management System · WMS</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {success ? (
              /* 登录成功态 */
              <div className="py-8 text-center">
                <div className="mx-auto mb-4 h-16 w-16 bg-amber-100 rounded-full flex items-center justify-center">
                  <LogIn className="h-8 w-8 text-amber-600" />
                </div>
                <p className="text-base font-bold text-gray-900">登录成功</p>
                <p className="text-sm text-gray-500 mt-1">正在进入金融机构无锡仓保税仓管理系统（保税仓管理员）…</p>
                <Loader2 className="h-5 w-5 animate-spin text-amber-600 mx-auto mt-4" />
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
                  <Label htmlFor="wms-username">保税仓管理员邮箱</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="wms-username"
                      value={account.username}
                      onChange={(e) => { setAccount({ ...account, username: e.target.value }); if (error) setError(null); }}
                      placeholder="wms@huiyin-warehouse.com"
                      className="pl-10 h-11"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="wms-password">密码</Label>
                    {/* V9.113 白名单邀请注册入口（机构注册制） */}
                    <Link href="/auth/wms/register" className="text-xs text-amber-700 hover:underline">白名单邀请注册</Link>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="wms-password"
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

                <div className="flex items-start gap-2 bg-amber-50/60 border border-amber-100 rounded-lg p-3">
                  <Warehouse className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-gray-500 leading-relaxed">
                    保税仓管理方授权范围：质押锁仓指令接收与锁仓凭证上传 / 解押释放指令接收与解锁仓凭证上传 / 本仓库存货物出入库记录。锁仓凭证上传后，该质押申请方进入金融机构审批。
                  </p>
                </div>

                <Button
                  className="w-full h-12 bg-amber-600 hover:bg-amber-700 text-white"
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
                      登录保税仓管理系统
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="mt-6 text-center space-y-1.5">
          {/* V9.113 白名单邀请注册入口（机构注册制） */}
          <Link
            href="/auth/wms/register"
            className="inline-flex items-center gap-1.5 text-sm text-amber-300/90 hover:text-amber-200"
          >
            <User className="h-3.5 w-3.5" /> 白名单邀请注册
          </Link>
          <Link
            href="/auth"
            className="inline-flex items-center gap-1.5 text-sm text-amber-300/80 hover:text-amber-200"
          >
            ← 返回账户入口
          </Link>
          <p className="text-[11px] text-amber-200/40 leading-relaxed">
            金融机构无锡仓 · 保税仓管理系统 · 仅限授权保税仓管理员访问<br />
            锁仓 / 解锁仓凭证由仓库方上传并全程留痕
          </p>

        </div>
      </div>
    </div>
  );
}
