'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Warehouse, Mail, ArrowLeft, Loader2, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * 金融机构供应链金融后台 · 忘记密码（轻量演示版）
 * 模拟发送内部邮箱重置链接——SCF 账户由金融机构内部开通，无自助注册，重置走内部邮箱。
 */
export default function ScfForgotPasswordPage() {
  const [loading, setLoading] = useState(false);
  const [account, setAccount] = useState('huiyin-scf@huiyin-warehouse.com');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    // 模拟发送重置邮件耗时
    await new Promise((resolve) => setTimeout(resolve, 800));
    setSuccess(true);
    setLoading(false);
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
                <h1 className="text-lg font-bold text-gray-900">忘记密码</h1>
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
                  <p className="text-base font-semibold text-gray-900">重置邮件已发送</p>
                  <p className="mt-1 text-sm text-gray-500">
                    已发送至金融机构内部邮箱 <span className="font-medium">{account}</span>，请按邮件指引重置密码（30 分钟内有效）。
                  </p>
                </div>
                <Button className="h-11 w-full bg-emerald-600 hover:bg-emerald-700" onClick={() => setSuccess(false)}>
                  重新发送
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="scf-forgot-account">内部邮箱 / 账号</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <Input
                      id="scf-forgot-account"
                      className="h-11 pl-10"
                      placeholder="huiyin-scf@huiyin-warehouse.com"
                      value={account}
                      onChange={(e) => setAccount(e.target.value)}
                    />
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-3 text-xs text-gray-500 leading-relaxed">
                  SCF 后台账户由金融机构内部统一开通（无自助注册）。如果该账号存在，密码重置指引将发送至对应内部邮箱。
                </div>
                <Button type="submit" className="h-12 w-full bg-emerald-600 hover:bg-emerald-700" disabled={loading}>
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      正在发送…
                    </>
                  ) : (
                    '发送重置邮件'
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
              <Link href="/auth/scf/change-password" className="text-emerald-700 hover:underline">修改密码</Link>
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
