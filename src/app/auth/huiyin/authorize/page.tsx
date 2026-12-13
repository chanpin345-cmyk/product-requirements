'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Warehouse, ShieldCheck, Loader2, ArrowLeft, FileCheck, Building2, ChevronRight, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/auth-context';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { PlatformFeeAgreementCheckbox } from '@/components/common/platform-fee-agreement';
import { signFeeAgreement } from '@/lib/platform-fees';

/**
 * 金融机构南通仓 · 保税仓系统授权页（模拟外部系统独立视觉——翡翠绿主题，区别于平台 indigo）
 * 授权成功 → 以「南通仓商户」联合登录发行方门户，直达仓单凭证数字化工作台
 */
function HuiyinAuthorizeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams?.get('redirect') || '/issuer/warehouse';
  // V9.94：从仓单官网 CTA 进入（?from=warehouse）→ 停留展示授权页，不执行「已登录直进工作台」短路（官网语义是重新走一遍授权）
  const { huiyinJointLogin, isAuthenticated, user } = useAuth();
  const { demoModeEnabled, switchRole, toggleDemoMode } = useDemoMode();
  const [authorizing, setAuthorizing] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [account, setAccount] = useState({ username: 'wuxi-merchant', password: 'Huiyin@2026' });
  // V9.112 平台付费协议：联合登录时勾选签署（严禁默认勾选；签署留痕随授权落库）
  const [feeAgreementSigned, setFeeAgreementSigned] = useState(false);

  // 已登录且是南通仓商户 → 直接进工作台（官网入口除外——官网要求停留展示授权页）
  const fromWarehouseLanding = searchParams?.get('from') === 'warehouse';
  useEffect(() => {
    if (fromWarehouseLanding) return;
    if (isAuthenticated && user?.email === 'wuxi-merchant@huiyin-warehouse.com') {
      router.replace('/issuer/warehouse');
    }
  }, [isAuthenticated, user, router, fromWarehouseLanding]);

  const handleAuthorize = async () => {
    setAuthorizing(true);
    setError(null);
    try {
      // V9.112 付费协议签署留痕（勾选=签字；未勾选已被按钮禁用拦截，此处兜底）
      if (!feeAgreementSigned) {
        setError('请先阅读并勾选同意《平台付费服务协议》（勾选即视为电子签字）');
        return;
      }
      signFeeAgreement({ party: 'merchant', signedBy: account.username, source: 'joint_login' });
      // 模拟保税仓系统鉴权耗时
      await new Promise((resolve) => setTimeout(resolve, 800));
      const result = await huiyinJointLogin();
      if (!result.success) {
        setError(result.message || '授权失败，请重试');
        return;
      }
      setAuthorized(true);
      if (!demoModeEnabled) {
        toggleDemoMode();
      }
      switchRole('issuer_project');
      // 展示授权成功态后回跳发行方门户
      setTimeout(() => router.push(redirectUrl), 1200);
    } finally {
      setAuthorizing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-950 via-emerald-900 to-slate-900">
      {/* 保税仓系统顶栏 */}
      <header className="p-4 border-b border-emerald-800/40">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-lg flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Warehouse className="h-5 w-5 text-emerald-950" />
            </div>
            <div>
              <div className="font-bold text-white leading-tight">金融机构南通仓</div>
              <div className="text-[11px] text-emerald-300/80">仓储管理系统 · WMS</div>
            </div>
          </div>
          <span className="text-xs text-emerald-300/70 border border-emerald-700/50 rounded-full px-3 py-1">
            第三方联合登录授权
          </span>
        </div>
      </header>

      <main className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
            {authorized ? (
              /* 授权成功态 */
              <div className="p-10 text-center">
                <div className="mx-auto mb-4 h-16 w-16 bg-emerald-100 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="h-9 w-9 text-emerald-600" />
                </div>
                <h1 className="text-xl font-bold text-gray-900 mb-2">授权成功</h1>
                <p className="text-sm text-gray-500 mb-6">
                  已确认企业身份与仓单数据访问权限，正在返回
                  <span className="font-medium text-emerald-700"> Starrysea 发行方门户</span>…
                </p>
                <Loader2 className="h-5 w-5 animate-spin text-emerald-600 mx-auto" />
              </div>
            ) : (
              <>
                {/* 授权信息头 */}
                <div className="bg-emerald-50 border-b border-emerald-100 p-6">
                  <div className="flex items-start gap-3">
                    <div className="h-11 w-11 bg-emerald-600 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Building2 className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h1 className="text-lg font-bold text-gray-900">联合登录授权</h1>
                      <p className="text-sm text-gray-500 mt-0.5">
                        <span className="text-emerald-700 font-medium">无锡德汇贸易有限公司</span>
                        （金融机构南通仓商户）
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-6 space-y-5">
                  {error && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm">
                      {error}
                    </div>
                  )}

                  {/* 授权范围 */}
                  <div className="border border-gray-200 rounded-lg overflow-hidden">
                    <div className="bg-gray-50 px-4 py-2.5 text-xs font-medium text-gray-500 border-b border-gray-200">
                      授权后 Starrysea 发行方门户将获得以下权限
                    </div>
                    <ul className="divide-y divide-gray-100">
                      {[
                        { icon: ShieldCheck, text: '验证企业身份（企业主体 ↔ 仓单账户 ↔ 钱包地址三方一致性校验）' },
                        { icon: FileCheck, text: '读取您名下的仓单数据（项目目录 / 效期 / 数量 / 报关价）' },
                        { icon: Warehouse, text: '发起仓单凭证数字化数字凭证创建申请（整仓数字化 · 1 仓单 = 1 数字凭证）' },
                      ].map((item, i) => (
                        <li key={i} className="flex items-center gap-3 px-4 py-3">
                          <item.icon className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                          <span className="text-sm text-gray-700">{item.text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* 保税仓系统账户 */}
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label className="text-gray-700">保税仓系统账号</Label>
                      <Input
                        value={account.username}
                        onChange={(e) => setAccount({ ...account, username: e.target.value })}
                        className="h-11"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-gray-700">密码</Label>
                      <Input
                        type="password"
                        value={account.password}
                        onChange={(e) => setAccount({ ...account, password: e.target.value })}
                        className="h-11"
                      />
                    </div>
                    <p className="text-xs text-gray-400">演示环境：账号密码已预填，点击下方按钮即可完成授权</p>
                  </div>

                  {/* V9.112 平台付费协议：联合登录时勾选签署（严禁默认勾选；未勾选不能授权登录） */}
                  <PlatformFeeAgreementCheckbox
                    party="merchant"
                    checked={feeAgreementSigned}
                    onSigned={(v) => setFeeAgreementSigned(v)}
                  />

                  <Button
                    className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={handleAuthorize}
                    disabled={authorizing || !feeAgreementSigned}
                    title={!feeAgreementSigned ? '请先阅读并勾选同意《平台付费服务协议》' : undefined}
                  >
                    {authorizing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        正在授权…
                      </>
                    ) : (
                      <>
                        确认授权并登录发行方门户
                        <ChevronRight className="h-4 w-4 ml-1" />
                      </>
                    )}
                  </Button>
                </div>
              </>
            )}
          </div>

          <div className="mt-6 text-center">
            <Link
              href="/auth/issuer/login"
              className="inline-flex items-center gap-1.5 text-sm text-emerald-300/80 hover:text-emerald-200"
            >
              <ArrowLeft className="h-4 w-4" />
              返回发行方登录
            </Link>
          </div>

          <p className="mt-4 text-center text-[11px] text-emerald-200/40 leading-relaxed">
            金融机构南通仓 · 仓储管理系统<br />
            联合登录遵循最小授权原则，仓单数据仅用于数字化发行校验
          </p>
        </div>
      </main>
    </div>
  );
}

export default function HuiyinAuthorizePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-emerald-950 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
        </div>
      }
    >
      <HuiyinAuthorizeContent />
    </Suspense>
  );
}
