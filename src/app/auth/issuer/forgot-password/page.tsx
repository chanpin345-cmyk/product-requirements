'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Layers, Mail, ArrowLeft, Loader2, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function IssuerForgotPasswordPage() {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('issuer-approved@rwa-platform.com');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 800));
    setSuccess(true);
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-indigo-50">
      <header className="p-4">
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-indigo-700">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold text-gray-900">Starrysea</span>
        </Link>
      </header>

      <main className="flex items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md border-0 shadow-xl">
          <CardHeader className="space-y-2 text-center">
            <CardTitle className="text-2xl font-bold">忘记密码</CardTitle>
            <CardDescription>输入您的注册邮箱，我们将发送密码重置链接。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {success ? (
              <div className="space-y-4 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100">
                  <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                </div>
                <div>
                  <p className="text-lg font-semibold text-gray-900">邮件已发送</p>
                  <p className="mt-1 text-sm text-gray-500">
                    请检查您的邮箱 <span className="font-medium">{email}</span>，按照邮件指引重置密码。
                  </p>
                </div>
                <Button className="h-12 w-full bg-indigo-600 hover:bg-indigo-700" onClick={() => setSuccess(false)}>
                  重新发送
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">注册邮箱</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      className="h-12 pl-10"
                      placeholder="contact@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>
                <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-800">
                  如果该邮箱已注册，您将收到密码重置指引邮件。邮件有效期为30分钟。
                </div>
                <Button type="submit" className="h-12 w-full bg-indigo-600 hover:bg-indigo-700" disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : '发送重置邮件'}
                </Button>
              </form>
            )}

            <div className="text-center text-sm text-gray-500">
              <Link href="/auth/issuer/login" className="inline-flex items-center gap-1 text-indigo-600 hover:underline">
                <ArrowLeft className="h-4 w-4" />
                返回发行方登录
              </Link>
              <span className="mx-2">|</span>
              <Link href="/auth/issuer/change-password" className="text-indigo-600 hover:underline">修改密码</Link>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
