'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, Warehouse } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { INVITE_WHITELIST_EMAILS, isWhitelistedEmail, whitelistedRolesFor, registerOrgAccount } from '@/lib/scf-roles';

/**
 * 汇银无锡仓 · 仓库管理系统（WMS）· 白名单邀请注册（V9.113）
 * 机构注册制：仓库合作白名单邮箱 → 自助设密码 → 仓库管理员角色 → 勾选注册协议（不默认勾）→ 注册成功登录。
 * 与 SCF 白名单注册同构（数据层共享 registerOrgAccount，org='wms'）。
 */
export default function WmsRegisterPage() {
  const router = useRouter();
  const { demoModeEnabled, switchRole, toggleDemoMode } = useDemoMode();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  // V9.113 注册协议：勾选式（严禁默认勾）
  const [registerAgreement, setRegisterAgreement] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const whitelist = email.trim() ? isWhitelistedEmail(email) : { ok: false as const };
  const roles = whitelist.ok && whitelist.org === 'wms' ? whitelistedRolesFor('wms') : whitelistedRolesFor('wms');
  const selectedRole = roles[0]?.key ?? 'warehouse_keeper';

  const handleRegister = async () => {
    setError(null);
    if (!email.trim()) { setError('请输入白名单内邮箱'); return; }
    const wl = isWhitelistedEmail(email);
    if (!wl.ok) { setError('该邮箱不在仓库合作白名单内——请联系仓单合作对接人将企业邮箱加入白名单后重试'); return; }
    if (wl.org !== 'wms') { setError('该邮箱属于汇银后台白名单，请前往汇银后台注册页注册'); return; }
    if (password !== confirmPassword) { setError('两次输入的密码不一致'); return; }
    if (!registerAgreement) { setError('请阅读并勾选同意《机构注册服务协议》（勾选即视为电子签字，不可默认勾选）'); return; }
    setLoading(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const result = registerOrgAccount({ email, password, org: 'wms', role: selectedRole, agreementSigned: registerAgreement });
      if (!result.ok) { setError(result.message); return; }
      setSuccess(true);
      // 注册即登录（与 wms/login 同链路）
      sessionStorage.setItem('wmsWarehouseSession', '1');
      if (!demoModeEnabled) toggleDemoMode();
      switchRole('wms_warehouse');
      setTimeout(() => router.push('/wms'), 1100);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-amber-950 via-amber-900 to-slate-900 px-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="bg-amber-50 border-b border-amber-100 p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/20">
                <Warehouse className="h-6 w-6 text-amber-950" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900">白名单邀请注册</h1>
                <p className="text-xs text-amber-700 mt-0.5">WMS · 合作仓单企业邮箱自助注册（机构注册制）</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {success ? (
              <div className="py-8 text-center">
                <div className="mx-auto mb-4 h-16 w-16 bg-amber-100 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="h-8 w-8 text-amber-600" />
                </div>
                <p className="text-base font-bold text-gray-900">注册成功</p>
                <p className="text-sm text-gray-500 mt-1">正在进入 仓库管理系统（仓库管理员）…</p>
                <Loader2 className="h-5 w-5 animate-spin text-amber-600 mx-auto mt-4" />
              </div>
            ) : (
              <>
                {error && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2 text-red-700 text-sm">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    {error}
                  </div>
                )}

                <div className="rounded-lg border border-amber-100 bg-amber-50/60 p-3 text-xs text-amber-800 space-y-1">
                  <div className="font-medium flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> 白名单邀请注册</div>
                  <div>仅合作白名单邮箱可自助注册。演示白名单：{INVITE_WHITELIST_EMAILS.filter((w) => w.org === 'wms').map((w) => w.email).join(' / ')}</div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="wms-reg-email">企业邮箱（白名单校验）</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="wms-reg-email"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); if (error) setError(null); }}
                      placeholder="name@wuxi-warehouse.com"
                      className="pl-10 h-11"
                    />
                  </div>
                  {email.trim() && !whitelist.ok && (
                    <p className="text-[11px] text-amber-600">该邮箱不在白名单内——注册将被拒绝</p>
                  )}
                  {whitelist.ok && whitelist.note && (
                    <p className="text-[11px] text-emerald-600">✓ 白名单命中：{whitelist.note}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="wms-reg-password">设置密码</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="wms-reg-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => { setPassword(e.target.value); if (error) setError(null); }}
                      placeholder="字母+数字组合 ≥8 位"
                      className="pl-10 pr-10 h-11"
                    />
                    <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setShowPassword(!showPassword)}>
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="wms-reg-password-confirm">确认密码</Label>
                  <Input
                    id="wms-reg-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => { setConfirmPassword(e.target.value); if (error) setError(null); }}
                    placeholder="再次输入密码"
                    className="h-11"
                  />
                </div>

                {/* 注册角色（仓库后台固定仓库管理员；展示角色说明） */}
                <div className="space-y-2">
                  <Label>注册角色</Label>
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <div className="text-sm font-medium text-gray-900">{roles[0]?.label ?? '仓库管理员'}</div>
                    <div className="text-[11px] text-gray-500 mt-0.5">{roles[0]?.desc ?? '锁仓凭证 · 解锁仓凭证'}</div>
                  </div>
                </div>

                {/* V9.113 注册协议：勾选式（用户自己勾、严禁默认勾） */}
                <label className="flex items-start gap-2 text-sm cursor-pointer rounded border border-amber-100 bg-amber-50/40 px-3 py-2.5">
                  <Checkbox checked={registerAgreement} onCheckedChange={(v) => setRegisterAgreement(v === true)} className="mt-0.5" />
                  <span className="flex-1 text-xs text-gray-600">
                    我已阅读并同意 <b className="text-gray-800">《机构注册服务协议》</b>——机构注册制：注册成功即建立平台服务关系；仓库凭证操作与仓单锁定状态联动（勾选即视为电子签字，具有法律效力）
                  </span>
                </label>

                <button
                  type="button"
                  className="w-full h-12 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                  onClick={handleRegister}
                  disabled={loading}
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  注册并登录
                </button>

                <div className="flex items-center justify-between text-xs">
                  <Link href="/auth/wms/login" className="text-amber-700 hover:underline">已有账户？返回登录</Link>
                  <span className="text-gray-400">机构注册制 · 白名单邀请</span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
