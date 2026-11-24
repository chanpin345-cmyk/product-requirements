'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ChevronDown, Eye, EyeOff, Loader2, Lock, Mail, ArrowRight, Building2, User } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useDemoMode } from '@/contexts/demo-mode-context';
import {
  INVITE_WHITELIST_EMAILS, isWhitelistedEmail, whitelistedRolesFor, registerOrgAccount,
  POSITION_LABELS, type ScfPosition,
} from '@/lib/scf-roles';
import { signFeeAgreement } from '@/lib/platform-fees';
import { requestWalletVerificationCode, validateWalletVerificationCode } from '@/lib/mpc-wallet';

/**
 * 汇银供应链金融后台 · 白名单邀请注册（V9.113 · V9.111 修订一：结构对齐注册页参考稿）
 * 居中白卡 + 顶部图标：岗位（下拉）→ 邮箱 → 邮箱验证码 → 密码/确认密码（8-20 位四类字符）→
 * 平台协议勾选（灰底条，严禁默认勾选）→ 全宽绿色提交钮「注册后台账号」。
 * 机构注册制：合作企业邮箱在白名单内 → 自助注册；汇银侧付费协议注册时签署一次永久有效。
 */
export default function ScfRegisterPage() {
  const router = useRouter();
  const { demoModeEnabled, switchRole, toggleDemoMode } = useDemoMode();
  const [role, setRole] = useState<ScfPosition>('ops_specialist');
  const [email, setEmail] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [emailCodeSent, setEmailCodeSent] = useState<{ code: string; cooldown: number } | null>(null);
  const [sendingCode, setSendingCode] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  // V9.113 注册协议：勾选式（用户自己勾、严禁默认勾）
  const [registerAgreement, setRegisterAgreement] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const whitelist = email.trim() ? isWhitelistedEmail(email) : { ok: false as const };
  const roles = whitelistedRolesFor('huiyin');

  /** V9.111 修订一：发送邮箱验证码（演示回显；发送前校验白名单） */
  const handleSendCode = async () => {
    setError(null);
    if (!email.trim()) { setError('请输入白名单内的企业邮箱'); return; }
    const wl = isWhitelistedEmail(email);
    if (!wl.ok) { setError('该邮箱不在合作企业白名单内——请联系汇银合作对接人将企业邮箱加入白名单后重试'); return; }
    if (wl.org !== 'huiyin') { setError('该邮箱属于仓库后台白名单，请前往仓库后台注册页注册'); return; }
    setSendingCode(true);
    try {
      const result = requestWalletVerificationCode('starrysea', email);
      if (result.success && result.code) {
        setEmailCodeSent({ code: result.code, cooldown: 60 });
        // 60 秒冷却倒计时
        let left = 60;
        const timer = setInterval(() => {
          left -= 1;
          if (left <= 0) { clearInterval(timer); setEmailCodeSent((prev) => (prev ? { ...prev, cooldown: 0 } : prev)); }
          else setEmailCodeSent((prev) => (prev ? { ...prev, cooldown: left } : prev));
        }, 1000);
      } else {
        setError(result.message);
      }
    } finally {
      setSendingCode(false);
    }
  };

  /** V9.111 修订一：密码规则——8-20 位，同时包含大写字母、小写字母、数字和特殊字符 */
  const isValidPassword = (v: string) => /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/.test(v);

  const handleRegister = async () => {
    setError(null);
    if (!email.trim()) { setError('请输入白名单内的企业邮箱'); return; }
    const wl = isWhitelistedEmail(email);
    if (!wl.ok) { setError('该邮箱不在合作企业白名单内——请联系汇银合作对接人将企业邮箱加入白名单后重试'); return; }
    if (wl.org !== 'huiyin') { setError('该邮箱属于仓库后台白名单，请前往仓库后台注册页注册'); return; }
    if (!emailCode.trim() || emailCode.trim().length !== 6) { setError('请输入 6 位邮箱验证码'); return; }
    const codeCheck = validateWalletVerificationCode('starrysea', email, emailCode);
    if (!codeCheck.valid) { setError(codeCheck.message); return; }
    if (!isValidPassword(password)) { setError('密码需为 8-20 位，且同时包含大写字母、小写字母、数字和特殊字符'); return; }
    if (password !== confirmPassword) { setError('两次输入的密码不一致'); return; }
    if (!registerAgreement) { setError('请阅读并勾选同意平台服务协议、隐私政策与电子签署授权条款（勾选即视为电子签字，不可默认勾选）'); return; }
    setLoading(true);
    try {
      await new Promise((r) => setTimeout(r, 600));
      const result = registerOrgAccount({ email, password, org: 'huiyin', role, agreementSigned: registerAgreement });
      if (!result.ok) { setError(result.message); return; }
      // V9.112 汇银付费协议签署留痕（注册时签一次永久有效；随注册协议一并勾选成立）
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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-emerald-950 via-emerald-900 to-slate-900 px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-8 pt-10 pb-2 text-center">
          {/* 顶部图标（参考稿：绿色圆角方块 + 信封） */}
          <div className="mx-auto mb-5 h-14 w-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/30">
            <Mail className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">金融机构供应链金融后台注册</h1>
          <p className="text-sm text-gray-500 mt-2">凭邮箱验证码完成后台账号自助注册，需持有平台邀请（白名单）</p>
        </div>

        <div className="px-8 py-6 space-y-5">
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
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</div>
              )}

              {/* 岗位（下拉 · 两岗四角色配满） */}
              <div className="space-y-1.5">
                <Label htmlFor="scf-reg-role">岗位</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <select
                    id="scf-reg-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as ScfPosition)}
                    className="h-11 w-full rounded-md border border-gray-200 bg-white pl-10 pr-9 text-sm text-gray-900 appearance-none focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  >
                    {roles.map((r) => (
                      <option key={r.key} value={r.key}>{r.label}（{r.line === 'business' ? '业务线' : '财务线'} · {r.desc}）</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                </div>
              </div>

              {/* 邮箱（白名单校验） */}
              <div className="space-y-1.5">
                <Label htmlFor="scf-reg-email">邮箱</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="scf-reg-email"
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

              {/* 邮箱验证码 */}
              <div className="space-y-1.5">
                <Label htmlFor="scf-reg-code">邮箱验证码</Label>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <Input
                    id="scf-reg-code"
                    value={emailCode}
                    onChange={(e) => { setEmailCode(e.target.value); if (error) setError(null); }}
                    placeholder="6 位验证码"
                    className="h-11"
                    inputMode="numeric"
                    maxLength={6}
                  />
                  <button
                    type="button"
                    onClick={handleSendCode}
                    disabled={sendingCode || (emailCodeSent?.cooldown ?? 0) > 0}
                    className="h-11 px-4 rounded-md border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {sendingCode ? '发送中…' : (emailCodeSent?.cooldown ?? 0) > 0 ? `重新发送（${emailCodeSent!.cooldown}s）` : '发送验证码'}
                  </button>
                </div>
                {emailCodeSent && (
                  <p className="text-[11px] text-emerald-600">验证码：{emailCodeSent.code}（演示环境回显）</p>
                )}
              </div>

              {/* 密码 */}
              <div className="space-y-1.5">
                <Label htmlFor="scf-reg-password">密码</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="scf-reg-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); if (error) setError(null); }}
                    placeholder="输入密码"
                    className="pl-10 pr-10 h-11"
                  />
                  <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setShowPassword(!showPassword)}>
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-xs text-gray-500">密码需为 8-20 位，且同时包含大写字母、小写字母、数字和特殊字符。</p>
              </div>

              {/* 确认密码 */}
              <div className="space-y-1.5">
                <Label htmlFor="scf-reg-confirm">确认密码</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="scf-reg-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => { setConfirmPassword(e.target.value); if (error) setError(null); }}
                    placeholder="输入密码"
                    className="pl-10 pr-10 h-11"
                  />
                  <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setShowConfirm(!showConfirm)}>
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* 平台协议勾选（灰底条 · 严禁默认勾选） */}
              <label className="flex items-start gap-2.5 text-sm cursor-pointer rounded-lg bg-gray-50 border border-gray-100 px-4 py-3.5">
                <Checkbox checked={registerAgreement} onCheckedChange={(v) => setRegisterAgreement(v === true)} className="mt-0.5" />
                <span className="flex-1 text-xs text-gray-600 leading-relaxed">
                  我已阅读并同意 <b className="text-gray-800">Starrysea 平台服务协议、隐私政策与电子签署授权条款</b>——机构注册制：注册成功即建立平台服务关系；含《平台付费服务协议》（汇银侧签署一次、永久有效，放款服务费千三等收费标准/封顶/明细以协议为准；勾选即视为电子签字，具有法律效力）
                </span>
              </label>

              {/* 全宽绿色提交钮 */}
              <button
                type="button"
                className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                onClick={handleRegister}
                disabled={loading}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                注册后台账号
                {!loading && <ArrowRight className="h-4 w-4 ml-2" />}
              </button>

              <div className="text-center text-sm">
                <span className="text-gray-500">已有账户？</span>
                <Link href="/auth/scf/login" className="text-emerald-700 hover:underline font-medium ml-1">去登录</Link>
              </div>
            </>
          )}
        </div>

        <div className="pb-6 text-center">
          <Link href="/auth" className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600">
            <Building2 className="h-3.5 w-3.5" /> 已有账号？返回登录
          </Link>
        </div>
      </div>
    </div>
  );
}
