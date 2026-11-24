'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, User, Warehouse, AlertCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useDemoMode } from '@/contexts/demo-mode-context';
import {
  INVITE_WHITELIST_EMAILS, isWhitelistedEmail, whitelistedRolesFor, registerOrgAccount,
  POSITION_LABELS, type ScfPosition,
} from '@/lib/scf-roles';
import { signFeeAgreement } from '@/lib/platform-fees';
import { FeeAgreementPreviewDialog } from '@/components/common/platform-fee-agreement';
import { FileText } from 'lucide-react';

/**
 * 汇银供应链金融后台 · 白名单邀请注册（V9.113）
 * 机构注册制：合作企业邮箱在白名单内 → 自助设密码 → 角色自选（两岗四角色配满）→ 勾选注册协议（不默认勾）→ 注册成功登录。
 * 汇银侧付费协议：注册时签署一次、永久有效（勾选式，严禁默认勾选）。
 */
export default function ScfRegisterPage() {
  const router = useRouter();
  const { demoModeEnabled, switchRole, toggleDemoMode } = useDemoMode();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState<ScfPosition>('ops_specialist');
  const [showPassword, setShowPassword] = useState(false);
  // V9.113 注册协议：勾选式（用户自己勾、严禁默认勾）
  const [registerAgreement, setRegisterAgreement] = useState(false);
  // V9.112 汇银付费协议：注册时签署一次永久有效
  const [feeAgreement, setFeeAgreement] = useState(false);
  const [feePreviewOpen, setFeePreviewOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const whitelist = email.trim() ? isWhitelistedEmail(email) : { ok: false as const };
  const roles = whitelist.ok && whitelist.org === 'huiyin' ? whitelistedRolesFor('huiyin') : [];

  const handleRegister = async () => {
    setError(null);
    if (!email.trim()) { setError('请输入白名单内邮箱'); return; }
    const wl = isWhitelistedEmail(email);
    if (!wl.ok) { setError('该邮箱不在合作企业白名单内——请联系汇银合作对接人将企业邮箱加入白名单后重试'); return; }
    if (wl.org !== 'huiyin') { setError('该邮箱属于仓库后台白名单，请前往仓库后台注册页注册'); return; }
    if (password !== confirmPassword) { setError('两次输入的密码不一致'); return; }
    if (!registerAgreement) { setError('请阅读并勾选同意《机构注册服务协议》（勾选即视为电子签字，不可默认勾选）'); return; }
    if (!feeAgreement) { setError('请阅读并勾选同意《平台付费服务协议》（汇银侧签署一次永久有效）'); return; }
    setLoading(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const result = registerOrgAccount({ email, password, org: 'huiyin', role, agreementSigned: registerAgreement });
      if (!result.ok) { setError(result.message); return; }
      // V9.112 汇银付费协议签署留痕（注册时签一次永久有效）
      signFeeAgreement({ party: 'huiyin', signedBy: email.trim().toLowerCase(), source: 'scf_register' });
      setSuccess(true);
      // 注册即登录（同登录页链路：sessionStorage 岗位 + 演示控制台角色）
      const { setScfLoginRole } = await import('@/lib/scf-roles');
      setScfLoginRole(role);
      if (!demoModeEnabled) toggleDemoMode();
      switchRole('scf_huiyin');
      setTimeout(() => router.push('/scf/dashboard'), 1100);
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
                <h1 className="text-lg font-bold text-gray-900">白名单邀请注册</h1>
                <p className="text-xs text-emerald-700 mt-0.5">Huiyin SCF Console · 合作企业邮箱自助注册（机构注册制）</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {success ? (
              <div className="py-8 text-center">
                <div className="mx-auto mb-4 h-16 w-16 bg-emerald-100 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                </div>
                <p className="text-base font-bold text-gray-900">注册成功</p>
                <p className="text-sm text-gray-500 mt-1">正在进入 汇银供应链金融后台（{POSITION_LABELS[role]}）…</p>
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

                {/* 白名单提示 */}
                <div className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-3 text-xs text-emerald-800 space-y-1">
                  <div className="font-medium flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> 白名单邀请注册</div>
                  <div>仅合作企业白名单邮箱可自助注册（机构=注册制才有服务关系）。演示白名单：{INVITE_WHITELIST_EMAILS.filter((w) => w.org === 'huiyin').map((w) => w.email).join(' / ')}</div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-email">企业邮箱（白名单校验）</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="reg-email"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); if (error) setError(null); }}
                      placeholder="name@huiyin-warehouse.com"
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
                  <Label htmlFor="reg-password">设置密码</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="reg-password"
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
                  <Label htmlFor="reg-password-confirm">确认密码</Label>
                  <Input
                    id="reg-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => { setConfirmPassword(e.target.value); if (error) setError(null); }}
                    placeholder="再次输入密码"
                    className="h-11"
                  />
                </div>

                {/* 角色自选（两岗四角色配满） */}
                <div className="space-y-2">
                  <Label>选择岗位角色（业务线两岗 / 财务线两岗 · 自选配满）</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {roles.map((r) => (
                      <button
                        key={r.key}
                        type="button"
                        onClick={() => setRole(r.key as ScfPosition)}
                        className={`text-left rounded-lg border p-3 transition-colors ${role === r.key ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 bg-white hover:border-emerald-300'}`}
                      >
                        <div className="text-sm font-medium text-gray-900">{r.label}</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">{r.desc}</div>
                        <div className="text-[10px] text-gray-400 mt-0.5">{r.line === 'business' ? '业务线' : '财务线'}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* V9.113 注册协议：勾选式（用户自己勾、严禁默认勾） */}
                <label className="flex items-start gap-2 text-sm cursor-pointer rounded border border-emerald-100 bg-emerald-50/40 px-3 py-2.5">
                  <Checkbox checked={registerAgreement} onCheckedChange={(v) => setRegisterAgreement(v === true)} className="mt-0.5" />
                  <span className="flex-1 text-xs text-gray-600">
                    我已阅读并同意 <b className="text-gray-800">《机构注册服务协议》</b>——机构注册制：注册成功即建立平台服务关系；注册账号仅限本人使用，岗位权限与机构授权绑定（勾选即视为电子签字，具有法律效力）
                  </span>
                </label>

                {/* V9.112 汇银付费协议：注册时签署一次永久有效（严禁默认勾选） */}
                <label className="flex items-start gap-2 text-sm cursor-pointer rounded border border-violet-100 bg-violet-50/50 px-3 py-2.5">
                  <Checkbox checked={feeAgreement} onCheckedChange={(v) => setFeeAgreement(v === true)} className="mt-0.5" />
                  <span className="flex-1 text-xs text-gray-600">
                    <button type="button" className="text-violet-700 hover:underline font-medium inline-flex items-center gap-1" onClick={(e) => { e.preventDefault(); setFeePreviewOpen(true); }}>
                      <FileText className="h-3 w-3" /> 《平台付费服务协议》
                    </button>
                    ——汇银侧签署一次、永久有效（放款服务费千三等收费标准/封顶/明细以协议为准；勾选即视为电子签字）
                  </span>
                </label>
                <FeeAgreementPreviewDialog open={feePreviewOpen} onOpenChange={setFeePreviewOpen} party="huiyin" />

                <button
                  type="button"
                  className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                  onClick={handleRegister}
                  disabled={loading}
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <User className="h-4 w-4 mr-2" />}
                  注册并登录
                </button>

                <div className="flex items-center justify-between text-xs">
                  <Link href="/auth/scf/login" className="text-emerald-700 hover:underline">已有账户？返回登录</Link>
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
