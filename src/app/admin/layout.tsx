'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Users, Building2, Shield, LayoutDashboard, ShieldCheck, ChevronLeft, LogIn, LogOut, Globe } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { getAdminSessionInfo, clearAdminLogin } from '@/lib/admin-auth';
import { cn } from '@/lib/utils';

/**
 * 平台管理后台布局（V9.132，violet 深色侧栏——独立门户布局，不用 AppShell）
 * 结构仿 scf/layout.tsx 裁剪版：去掉钱包守卫与岗位分权；不放 NotificationCenter（其 isAdminPortal
 * 分支会路由到不存在的 /admin/notifications）；无强制登录守卫（跟随演示直进惯例）。
 */

const NAV_SECTIONS = [
  {
    title: '运营管理',
    items: [
      { href: '/admin', label: '运营看板', icon: LayoutDashboard },
      { href: '/admin/org-config', label: '机构配置', icon: Building2 },
      { href: '/admin/users', label: '用户管理', icon: Users },
      { href: '/admin/whitelist', label: '入驻白名单', icon: ShieldCheck },
    ],
  },
] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const [collapsed, setCollapsed] = useState(false);
  const [session, setSession] = useState({ loggedIn: false, label: '演示直进' });

  useEffect(() => {
    setSession(getAdminSessionInfo());
  }, [pathname]);

  const currentLabel =
    NAV_SECTIONS.flatMap((s) => s.items).find((item) => item.href === pathname || (item.href !== '/admin' && pathname.startsWith(item.href)))?.label ?? '运营看板';

  const handleLogout = () => {
    clearAdminLogin();
    window.location.href = '/auth/admin/login';
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* 深色侧栏（violet） */}
      <aside
        className={cn(
          'hidden md:flex flex-col bg-gradient-to-b from-violet-950 to-slate-900 text-white transition-all duration-200 relative shrink-0',
          collapsed ? 'w-16' : 'w-60',
        )}
      >
        {/* 品牌区 */}
        <div className={cn('flex items-center gap-3 px-4 py-5 border-b border-white/10', collapsed && 'justify-center px-2')}>
          <div className="h-9 w-9 shrink-0 rounded-xl bg-gradient-to-br from-violet-400 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-500/20">
            <Shield className="h-5 w-5 text-white" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-bold text-white text-sm leading-tight truncate">Starrysea 仓单系统</div>
              <div className="text-[11px] text-violet-300/80 truncate">平台管理后台</div>
            </div>
          )}
        </div>

        {/* 导航 */}
        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {NAV_SECTIONS.map((section) => (
            <div key={section.title}>
              {!collapsed && <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-violet-300/60">{section.title}</div>}
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || (item.href !== '/admin' && pathname.startsWith(item.href));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        'relative flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-all duration-150',
                        active ? 'bg-white/15 text-white' : 'text-violet-100/80 hover:bg-white/10 hover:text-white',
                        collapsed && 'justify-center px-2',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* 底栏：语言切换 + 登录态 */}
        <div className="px-3 pb-4 space-y-2 border-t border-white/10 pt-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className={cn('w-full flex items-center gap-2 px-3 py-2 text-xs text-violet-100/70 hover:bg-white/10 rounded-lg transition-colors', collapsed && 'justify-center px-2')} title="语言">
                <Globe className="h-3.5 w-3.5" />
                {!collapsed && <span>简体中文</span>}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="start" className="w-32">
              <DropdownMenuItem>简体中文</DropdownMenuItem>
              <DropdownMenuItem>繁體中文</DropdownMenuItem>
              <DropdownMenuItem>English</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {session.loggedIn ? (
            <div className="flex items-center gap-2 px-1">
              <div className="h-8 w-8 rounded-full bg-gradient-to-br from-violet-400 to-purple-600 flex items-center justify-center text-xs font-bold shrink-0">管</div>
              {!collapsed && (
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-white truncate">{session.label}</div>
                  <button onClick={handleLogout} className="text-[11px] text-violet-300/70 hover:text-white inline-flex items-center gap-1">
                    <LogOut className="h-3 w-3" /> 退出登录
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/auth/admin/login"
              className={cn('flex items-center gap-2 px-3 py-2 text-xs text-violet-100/80 hover:bg-white/10 rounded-lg transition-colors', collapsed && 'justify-center px-2')}
            >
              <LogIn className="h-3.5 w-3.5" />
              {!collapsed && <span>前往登录</span>}
            </Link>
          )}
        </div>

        {/* 折叠按钮 */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-3 top-20 h-6 w-6 rounded-full bg-violet-600 text-white shadow-lg flex items-center justify-center hover:bg-violet-500 transition-colors z-10"
          aria-label={collapsed ? '展开侧栏' : '折叠侧栏'}
        >
          <ChevronLeft className={cn('h-3.5 w-3.5 transition-transform', collapsed && 'rotate-180')} />
        </button>
      </aside>

      {/* 主内容区 */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* 顶栏 */}
        <header className="sticky top-0 z-20 h-14 bg-white border-b flex items-center justify-between px-4 lg:px-6 shrink-0">
          <div className="flex items-center gap-1.5 text-sm">
            <Shield className="h-4 w-4 text-violet-600" />
            <span className="text-gray-500 hidden sm:inline">平台管理后台</span>
            <span className="text-gray-300 hidden sm:inline">/</span>
            <span className="font-medium text-gray-900">{currentLabel}</span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
