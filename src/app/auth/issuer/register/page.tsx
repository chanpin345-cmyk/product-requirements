import { Suspense } from 'react';
import { IssuerRegisterForm } from '@/components/auth/issuer-register-form';
import { Layers } from 'lucide-react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';

function RegisterFormSkeleton() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
    </div>
  );
}

export default function IssuerRegisterPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-indigo-50">
      {/* Header */}
      <header className="p-4">
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="h-8 w-8 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-lg flex items-center justify-center">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <span className="font-bold text-lg text-gray-900">Starrysea</span>
        </Link>
      </header>

      {/* Main Content */}
      <main className="flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <Suspense fallback={<RegisterFormSkeleton />}>
            <IssuerRegisterForm />
          </Suspense>
          
          {/* Quick Login Link */}
          <div className="text-center mt-4">
            <span className="text-sm text-gray-500">已有账户？</span>
            <Link href="/auth/issuer/login" className="text-sm text-indigo-600 hover:text-indigo-700 font-medium ml-1">
              去登录
            </Link>
          </div>

          {/* Back to Home */}
          <div className="text-center mt-6">
            <Link href="/" className="text-sm text-gray-500 hover:text-indigo-600">
              返回首页
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
