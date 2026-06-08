'use client';

import Link from 'next/link';
import {
  Layers,
  Shield,
  Globe,
  Zap,
  ArrowRight,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

// Public Landing Page for unauthenticated users
function PublicLanding() {
  const pathname = '/issuer';
  
  const navItems = [
    { href: '/issuer', label: '首页', active: true },
    { href: '/#features', label: '平台优势', active: false },
    { href: '/#products', label: '产品类型', active: false },
  ];
  
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Navigation Bar */}
      <header className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            {/* Logo */}
            <Link href="/issuer" className="flex items-center gap-2">
              <div className="h-9 w-9 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/30">
                <Layers className="h-5 w-5 text-white" />
              </div>
              <span className="font-bold text-xl text-gray-900">Starrysea</span>
            </Link>
            
            {/* Desktop Nav */}
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    item.active
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            
            {/* Auth Buttons */}
            <div className="flex items-center gap-3">
              <Link href="/auth/issuer/login">
                <Button variant="ghost" size="sm" className="text-gray-600 hover:text-gray-900">
                  登录
                </Button>
              </Link>
              <Link href="/auth/issuer/register">
                <Button size="sm" className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 shadow-lg shadow-indigo-500/30">
                  注册
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </header>
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-16">
          <h1 className="text-4xl lg:text-5xl font-bold text-gray-900 mb-6">
            在 Starrysea 发起 RWA 资产发行
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto mb-8">
            提交发行申请、协同服务机构完善资料，并跟踪项目审核与上线进度
          </p>
          <Link href="/auth/issuer/login">
            <Button size="lg" className="bg-indigo-600 hover:bg-indigo-700 gap-2">
              开始发行
              <ArrowRight className="h-5 w-5" />
            </Button>
          </Link>
        </div>
        
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <div className="h-12 w-12 bg-indigo-100 rounded-xl flex items-center justify-center mb-4">
              <Shield className="h-6 w-6 text-indigo-600" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">合规代币化</h3>
            <p className="text-gray-600">以合规审核和跨机构协作为核心，稳步推进 RWA 发行流程</p>
          </div>
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <div className="h-12 w-12 bg-emerald-100 rounded-xl flex items-center justify-center mb-4">
              <Globe className="h-6 w-6 text-emerald-600" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">全球投资者</h3>
            <p className="text-gray-600">面向投资者门户完成披露与上线后，触达全球合格投资者</p>
          </div>
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <div className="h-12 w-12 bg-amber-100 rounded-xl flex items-center justify-center mb-4">
              <Zap className="h-6 w-6 text-amber-600" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">高效结算</h3>
            <p className="text-gray-600">通过持牌券商与中介协作缩短发行准备周期，提高上线效率</p>
          </div>
        </div>
        
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-2xl p-8 text-center text-white">
          <h2 className="text-2xl font-bold mb-4">准备好开始了吗？</h2>
          <p className="text-indigo-100 mb-6">注册成为发行方，开始创建项目并指派协作机构</p>
          <Link href="/auth/issuer/register">
            <Button size="lg" className="bg-white text-indigo-600 hover:bg-indigo-50">
              立即注册
            </Button>
          </Link>
        </div>
      </main>
      
      <footer className="border-t border-gray-200 py-8">
        <div className="max-w-7xl mx-auto px-4 text-center text-gray-500">
          <Link href="/" className="hover:text-gray-700">返回首页</Link>
        </div>
      </footer>
    </div>
  );
}

// Main page component - always show public landing
export default function IssuerDashboardPage() {
  return <PublicLanding />;
}
