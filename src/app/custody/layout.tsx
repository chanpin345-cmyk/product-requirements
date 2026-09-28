'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Vault, Building2, ArrowLeftRight, Menu, X, LogIn, LogOut, ScrollText, Coins,
} from 'lucide-react';
import { getCustodySessionInfo, clearCustodyLogin, type CustodySessionInfo } from '@/lib/custody-auth';
import { cn } from '@/lib/utils';

/**
 * RWA 代币托管钱包系统布局（独立门户 /custody，V8.0）
 * 托管系统品牌靛蓝侧边栏，区别于发行方/中介/汇银后台。
 * 演示直进兼容（无强制登录守卫）。
 */
const NAV_SECTIONS = [
  {
    title: '托管系统',
    items: [
      { href: '/custody', label: '代币总览', icon: Vault },
      { href: '/custody/merchant-tokens', label: '商家代币台账', icon: Building2 },
      { href: '/custody/holdings', label: '地址持仓', icon: Coins },
      { href: '/custody/address-flows', label: '地址流水', icon: ArrowLeftRight },
      { href: '/custody/audit-log', label: '操作日志', icon: ScrollText },
    ],
  },
];

export default function CustodyLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // 登录态（演示身份）：经 /auth/custody/login 登录后为 true；演示直进时保持 false
  const [session, setSession] = useState<CustodySessionInfo>({ loggedIn: false, label: '演示直进' });

  useEffect(() => {
    setSession(getCustodySessionInfo());
  }, []);

  /** 前往登录 */
  const handleGoLogin = () => {
    window.location.href = '/auth/custody/login';
  };

  /** 退出登录 */
  const handleLogout = () => {
    clearCustodyLogin();
    setSession({ loggedIn: false, label: '演示直进' });
    window.location.href = '/auth/custody/login';
  };

  const nav = (
    <div className="flex flex-col h-full">
      {/* 品牌区 */}
      <div className="flex items-center gap-2.5 px-4 h-16 border-b border-indigo-800/40 flex-shrink-0">
        <div className="h-9 w-9 bg-gradient-to-br from-indigo-400 to-violet-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <Vault className="h-5 w-5 text-indigo-950" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="font-bold text-white text-sm leading-tight truncate">RWA 代币托管钱包系统</div>
            <div className="text-[10px] text-indigo-300/70">RWA Custody Console</div>
          </div>
        )}
      </div>

      {/* 导航 */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            {!collapsed && (
              <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300/50">
                {section.title}
              </div>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active = pathname === item.href || (item.href !== '/custody' && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors',
                      active
                        ? 'bg-indigo-500/20 text-white font-medium'
                        : 'text-indigo-100/70 hover:bg-indigo-500/10 hover:text-indigo-50',
                    )}
                    title={collapsed ? item.label : undefined}
                  >
                    <item.icon className="h-4 w-4 flex-shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* 底部标识 + 登录态操作 */}
      <div className="border-t border-indigo-800/40 p-3 flex-shrink-0 space-y-2">
        <div className="flex items-center gap-2 px-1">
          <div className="h-7 w-7 bg-indigo-500/20 rounded-full flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-bold text-indigo-300">托</span>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-indigo-50 truncate">RWA 托管系统</div>
            <div className="text-[10px] text-indigo-300/60">{session.loggedIn ? `${session.label} · 已登录` : '演示直进 · 托管方视角'}</div>
          </div>
        </div>
        {session.loggedIn ? (
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-indigo-100/70 hover:bg-indigo-500/10 hover:text-indigo-50 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            退出登录
          </button>
        ) : (
          <button
            onClick={handleGoLogin}
            className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-indigo-100/70 hover:bg-indigo-500/10 hover:text-indigo-50 transition-colors"
          >
            <LogIn className="h-3.5 w-3.5" />
            前往登录
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 桌面侧边栏 */}
      <aside
        className={cn(
          'hidden lg:flex fixed inset-y-0 left-0 z-40 bg-gradient-to-b from-indigo-950 to-slate-900 transition-all duration-200 flex-col',
          collapsed ? 'w-16' : 'w-60',
        )}
      >
        {nav}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-3 top-20 h-6 w-6 rounded-full bg-white border shadow flex items-center justify-center text-gray-500 hover:text-gray-700"
          aria-label="切换侧边栏"
        >
          {collapsed ? <Menu className="h-3 w-3" /> : <X className="h-3 w-3" />}
        </button>
      </aside>

      {/* 移动端抽屉 */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-64 bg-gradient-to-b from-indigo-950 to-slate-900">{nav}</div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* 顶栏 + 内容 */}
      <div className={cn('transition-all duration-200', collapsed ? 'lg:pl-16' : 'lg:pl-60')}>
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-gray-200 flex items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="打开导航">
              <Menu className="h-5 w-5 text-gray-600" />
            </button>
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Vault className="h-4 w-4 text-indigo-600" />
              <span>RWA 代币托管钱包系统</span>
              <span className="text-gray-300">/</span>
              <span className="text-gray-900 font-medium">
                {NAV_SECTIONS.flatMap((s) => s.items).find((i) => i.href === pathname || (i.href !== '/custody' && pathname.startsWith(i.href)))?.label || '总览'}
              </span>
            </div>
          </div>
          <span className="text-xs px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            仓单代币化 · 演示环境
          </span>
        </header>
        <main className="p-4 lg:p-6 max-w-7xl mx-auto">{children}</main>
      </div>
    </div>
  );
}
