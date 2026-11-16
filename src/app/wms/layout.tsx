'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Globe } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import {
  Warehouse, Menu, X, LogIn, LogOut, Lock, Unlock,
} from 'lucide-react';
import { getWmsSessionInfo, clearWmsLogin, type WmsSessionInfo } from '@/lib/wms-auth';
import { NotificationCenter } from '@/components/common/notification-center';
import { cn } from '@/lib/utils';

/**
 * 金融机构无锡仓 · 保税仓管理系统布局（独立门户 /wms，V9.29）
 * 仓库方琥珀主题侧边栏，区别于金融机构 SCF（翡翠绿）与托管系统（靛蓝）。
 * V9.30：菜单拆为「锁仓凭证」「解锁仓凭证」两页（/wms 根路径重定向至锁仓凭证）。
 * 演示直进兼容（无强制登录守卫）。
 */
const NAV_SECTIONS = [
  {
    title: '凭证管理',
    items: [
      { href: '/wms/lock-vouchers', label: '锁仓凭证', icon: Lock },
      { href: '/wms/unlock-vouchers', label: '解锁仓凭证', icon: Unlock },
    ],
  },
];

export default function WmsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // 登录态（演示身份）：经 /auth/wms/login 登录后为 true；演示直进时保持 false
  const [session, setSession] = useState<WmsSessionInfo>({ loggedIn: false, label: '演示直进' });
  // V9.109：语言下拉切换器（简/繁/EN，仅 UI 展示）
  const [language, setLanguage] = useState('zh');

  useEffect(() => {
    setSession(getWmsSessionInfo());
  }, []);

  /** 前往登录 */
  const handleGoLogin = () => {
    window.location.href = '/auth/wms/login';
  };

  /** 退出登录 */
  const handleLogout = () => {
    clearWmsLogin();
    setSession({ loggedIn: false, label: '演示直进' });
    window.location.href = '/auth/wms/login';
  };

  const nav = (
    <div className="flex flex-col h-full">
      {/* 品牌区 */}
      <div className="flex items-center gap-2.5 px-4 h-16 border-b border-amber-800/40 flex-shrink-0">
        <div className="h-9 w-9 bg-gradient-to-br from-amber-400 to-orange-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <Warehouse className="h-5 w-5 text-amber-950" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="font-bold text-white text-sm leading-tight truncate">金融机构无锡仓 · 保税仓管理</div>
            <div className="text-[10px] text-amber-300/70">WMS · Warehouse Management</div>
          </div>
        )}
      </div>

      {/* 导航 */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            {!collapsed && (
              <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300/50">
                {section.title}
              </div>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active = pathname === item.href || (item.href !== '/wms' && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors',
                      active
                        ? 'bg-amber-500/20 text-white font-medium'
                        : 'text-amber-100/70 hover:bg-amber-500/10 hover:text-amber-50',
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

      {/* 底部标识 + 语言切换 + 登录态操作 */}
      <div className="border-t border-amber-800/40 p-3 flex-shrink-0 space-y-2">
        {/* V9.109：语言下拉切换器 */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className={cn('w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-amber-100/70 hover:bg-amber-500/10 hover:text-amber-50 transition-colors', collapsed && 'px-2')}>
              <Globe className="h-3.5 w-3.5" />
              {!collapsed && <span>{language === 'zh' ? '简体中文' : language === 'zh-Hant' ? '繁體中文' : 'English'}</span>}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top">
            <DropdownMenuItem onClick={() => setLanguage('zh')} className={language === 'zh' ? 'bg-accent' : ''}>
              <span className="mr-2">🇨🇳</span> 简体中文
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLanguage('zh-Hant')} className={language === 'zh-Hant' ? 'bg-accent' : ''}>
              <span className="mr-2">🇹🇼</span> 繁體中文
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setLanguage('en')} className={language === 'en' ? 'bg-accent' : ''}>
              <span className="mr-2">🇺🇸</span> English
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="flex items-center gap-2 px-1">
          <div className="h-7 w-7 bg-amber-500/20 rounded-full flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-bold text-amber-300">仓</span>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-amber-50 truncate">保税仓管理员</div>
            <div className="text-[10px] text-amber-300/60">{session.loggedIn ? `${session.label} · 已登录` : '演示直进 · 仓库方视角'}</div>
          </div>
        </div>
        {session.loggedIn ? (
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-amber-100/70 hover:bg-amber-500/10 hover:text-amber-50 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            退出登录
          </button>
        ) : (
          <button
            onClick={handleGoLogin}
            className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-amber-100/70 hover:bg-amber-500/10 hover:text-amber-50 transition-colors"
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
          'hidden lg:flex fixed inset-y-0 left-0 z-40 bg-gradient-to-b from-amber-950 to-slate-900 transition-all duration-200 flex-col',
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
          <div className="w-64 bg-gradient-to-b from-amber-950 to-slate-900">{nav}</div>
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
              <Warehouse className="h-4 w-4 text-amber-600" />
              <span>金融机构无锡仓 · 保税仓管理系统</span>
              <span className="text-gray-300">/</span>
              <span className="text-gray-900 font-medium">
                {pathname === '/wms/notifications' ? '消息中心' : NAV_SECTIONS.flatMap((s) => s.items).find((i) => i.href === pathname || (i.href !== '/wms' && pathname.startsWith(i.href)))?.label || '锁仓凭证'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <NotificationCenter />
            <span className="text-xs px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              金融机构无锡仓 · 演示环境
            </span>
          </div>
        </header>
        <main className="p-4 lg:p-6 max-w-7xl mx-auto">{children}</main>
      </div>
    </div>
  );
}
