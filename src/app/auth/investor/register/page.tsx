import { InvestorRegisterForm } from '@/components/auth/investor-register-form';
import { Layers } from 'lucide-react';
import Link from 'next/link';

export default function InvestorRegisterPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-blue-50">
      {/* Header */}
      <header className="p-4">
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="h-8 w-8 bg-gradient-to-br from-blue-600 to-blue-700 rounded-lg flex items-center justify-center">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <span className="font-bold text-lg text-gray-900">Starrysea</span>
        </Link>
      </header>

      {/* Main Content */}
      <main className="flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <InvestorRegisterForm />
          
          {/* Back to Home */}
          <div className="text-center mt-6">
            <Link href="/" className="text-sm text-gray-500 hover:text-blue-600">
              返回首页
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
