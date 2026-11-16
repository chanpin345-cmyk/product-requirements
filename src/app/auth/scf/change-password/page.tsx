'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Warehouse, Lock, Eye, EyeOff, ArrowLeft, Loader2, CheckCircle2, AlertCircle, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PLATFORM_PASSWORD_RULE_HINT, validatePlatformPassword } from '@/lib/platform-auth';

/** SCF 演示账户默认凭证（与登录页共享；修改密码写入 localStorage 覆盖） */
export const SCF_DEFAULT_ACCOUNT = { username: 'scf@huiyin-warehouse.com', password: 'Huiyin@2026' };
const SCF_ACCOUNT_KEY = 'scfHuiyinAccount';

export function getScfAccount(): { username: string; password: string } {
  if (typeof window === 'undefined') return SCF_DEFAULT_ACCOUNT;
  try {
    const raw = localStorage.getItem(SCF_ACCOUNT_KEY);
    return raw ? JSON.parse(raw) : SCF_DEFAULT_ACCOUNT;
  } catch {
    return SCF_DEFAULT_ACCOUNT;
  }
}

/**
 * 金融机构供应链金融后台 · 修改密码（轻量演示版）
 * 演示账户凭证存 localStorage（默认 scf@huiyin-warehouse.com / Huiyin@2026，可被本页修改覆盖）；
 * 登录页校验实际凭证——修改后旧密码登录失败、新密码成功，演示闭环完整。
 */
export default function ScfChangePasswordPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [account, setAccount] = useState(SCF_DEFAULT_ACCOUNT.username);
  const [formData, setFormData] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      // 模拟内部系统处理耗时
      await new Promise((resolve) => setTimeout(resolve, 800));
      const stored = getScfAccount();
      if (account.trim() !== stored.username) {
        setError('账号不存在（演示账户：scf@huiyin-warehouse.com）');
        return;
      }
      if (formData.oldPassword !== stored.password) {
        setError('当前密码不正确');
        return;
      }
      const check = validatePlatformPassword(formData.newPassword);
      if (!check.valid) {
        setError(check.message || '新密码不符合规则，请重新设置。');
        return;
      }
      if (formData.newPassword !== formData.confirmPassword) {
        setError('两次输入的新密码不一致。');
        return;
      }
      if (formData.oldPassword === formData.newPassword) {
        setError('新密码不能与当前密码相同。');
        return;
      }
      localStorage.setItem(SCF_ACCOUNT_KEY, JSON.stringify({ username: stored.username, password: formData.newPassword }));
      // 密码已变更 → 清除既有会话，要求重新登录
      sessionStorage.removeItem('scfHuiyinSession');
      setSuccess(true);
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
                <h1 className="text-lg font-bold text-gray-900">修改密码</h1>
                <p className="text-xs text-emerald-700 mt-0.5">Huiyin SCF Console · 池管理员</p>
              </div>
            </div>
          </div>

          <div className="p-6">
            {success ? (
              <div className="space-y-4 py-4 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
                  <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                </div>
                <div>
                  <p className="text-base font-semibold text-gray-900">密码修改成功</p>
                  <p className="mt-1 text-sm text-gray-500">您的密码已更新，请使用新密码重新登录。</p>
                </div>
                <Button className="h-11 w-full bg-emerald-600 hover:bg-emerald-700" onClick={() => router.push('/auth/scf/login')}>
                  返回登录
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="scf-cp-account">内部邮箱</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="scf-cp-account"
                      value={account}
                      onChange={(e) => setAccount(e.target.value)}
                      className="pl-10 h-11"
                      placeholder="scf@huiyin-warehouse.com"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="scf-cp-old">当前密码</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="scf-cp-old"
                      type={showOld ? 'text' : 'password'}
                      className="h-11 pl-10 pr-10"
                      value={formData.oldPassword}
                      onChange={(e) => setFormData({ ...formData, oldPassword: e.target.value })}
                    />
                    <button type="button" onClick={() => setShowOld(!showOld)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      {showOld ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="scf-cp-new">新密码</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="scf-cp-new"
                      type={showNew ? 'text' : 'password'}
                      className="h-11 pl-10 pr-10"
                      value={formData.newPassword}
                      onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                    />
                    <button type="button" onClick={() => setShowNew(!showNew)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-gray-500">{PLATFORM_PASSWORD_RULE_HINT}</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="scf-cp-confirm">确认新密码</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      id="scf-cp-confirm"
                      type={showConfirm ? 'text' : 'password'}
                      className="h-11 pl-10 pr-10"
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                    />
                    <button type="button" onClick={() => setShowConfirm(!showConfirm)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    {error}
                  </div>
                )}
                <div className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-3 text-xs text-gray-500">
                  演示账户凭证本地存储；修改成功后将清除当前登录会话，需用新密码重新登录。
                </div>
                <Button type="submit" className="h-12 w-full bg-emerald-600 hover:bg-emerald-700" disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      正在提交…
                    </>
                  ) : (
                    '确认修改密码'
                  )}
                </Button>
              </form>
            )}

            <div className="mt-5 flex items-center justify-center gap-2 text-center text-sm">
              <Link href="/auth/scf/login" className="inline-flex items-center gap-1 text-emerald-700 hover:underline">
                <ArrowLeft className="h-4 w-4" />
                返回登录
              </Link>
              <span className="text-gray-300">|</span>
              <Link href="/auth/scf/forgot-password" className="text-emerald-700 hover:underline">忘记密码？</Link>
            </div>
          </div>
        </div>

        <p className="mt-4 text-center text-[11px] text-emerald-200/40">
          金融机构供应链金融部 · 仅限内部授权人员访问
        </p>
      </div>
    </div>
  );
}
