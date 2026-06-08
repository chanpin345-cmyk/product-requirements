'use client';

import Link from 'next/link';
import { Layers, ArrowLeft, KeyRound, Shield, BriefcaseBusiness } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function ForgotPasswordHubPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-blue-50">
      <header className="p-4">
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-blue-700">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold text-gray-900">Starrysea</span>
        </Link>
      </header>

      <main className="mx-auto flex max-w-3xl items-center justify-center px-4 py-12">
        <Card className="w-full border-0 shadow-xl">
          <CardHeader className="space-y-2 text-center">
            <CardTitle className="text-2xl font-bold">找回密码</CardTitle>
            <CardDescription>请选择你要找回密码的门户入口。</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <Button asChild variant="outline" className="h-14 justify-start gap-3">
              <Link href="/auth/investor/forgot-password">
                <KeyRound className="h-5 w-5 text-blue-600" />
                <span>投资者找回密码</span>
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-14 justify-start gap-3">
              <Link href="/auth/issuer/forgot-password">
                <Shield className="h-5 w-5 text-indigo-600" />
                <span>发行方找回密码</span>
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-14 justify-start gap-3">
              <Link href="/auth/intermediary/forgot-password">
                <BriefcaseBusiness className="h-5 w-5 text-amber-600" />
                <span>中介机构找回密码</span>
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-14 justify-start gap-3">
              <Link href="/auth/admin/forgot-password">
                <Layers className="h-5 w-5 text-slate-700" />
                <span>管理后台找回密码</span>
              </Link>
            </Button>

            <div className="md:col-span-2 pt-2 text-center text-sm text-gray-500">
              <Link href="/" className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                <ArrowLeft className="h-4 w-4" />
                返回官网首页
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

