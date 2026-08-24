'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Landmark, LayoutDashboard, Percent, Lock, Unlock, Package, Flame, Menu, X, Warehouse,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * 汇银供应链金融后台布局（独立门户 /scf）
 * 演示直进（无登录门槛）；汇银品牌翡翠绿侧边栏，区别于平台 admin/intermediary。
 */
const NAV_SECTIONS = [
  {
    title: '总览',
    items: [
      { href: '/scf/dashboard', label: '业务总览', icon: LayoutDashboard },
    ],
  },
  {
    title: '质押池管理',
    items: [
      { href: '/scf/pledge-pool', label: '质押池配置', icon: Percent },
      { href: '/scf/pledges', label: '质押信息', icon: Lock },
      { href: '/scf/redemptions', label: '解质押信息', icon: Unlock },
    ],
  },
  {
    title: '仓单资产',
    items: [
      { href: '/scf/receipts', label: '持有的未锁定仓单', icon: Package },
      { href: '/scf/burns', label: '销毁信息', icon: Flame },
    ],
  },
];

export default function ScfLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const nav = (
    <div className="flex flex-col h-full">
      {/* 品牌区 */}
      <div className="flex items-center gap-2.5 px-4 h-16 border-b border-emerald-800/40 flex-shrink-0">
        <div className="h-9 w-9 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <Warehouse className="h-5 w-5 text-emerald-950" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="font-bold text-white text-sm leading-tight truncate">汇银供应链金融</div>
            <div className="text-[10px] text-emerald-300/70">Huiyin SCF Console</div>
          </div>
        )}
      </div>

      {/* 导航 */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            {!collapsed && (
              <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300/50">
                {section.title}
              </div>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active = pathname === item.href || (item.href !== '/scf/dashboard' && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors',
                      active
                        ? 'bg-emerald-500/20 text-white font-medium'
                        : 'text-emerald-100/70 hover:bg-emerald-500/10 hover:text-emerald-50',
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

      {/* 底部标识 */}
      <div className="border-t border-emerald-800/40 p-3 flex-shrink-0">
        {collapsed ? (
          <div className="flex justify-center">
            <Landmark className="h-5 w-5 text-emerald-400" />
          </div>
        ) : (
          <div className="flex items-center gap-2 px-1">
            <div className="h-7 w-7 bg-emerald-500/20 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-bold text-emerald-300">汇</span>
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-emerald-50 truncate">汇银供应链金融部</div>
              <div className="text-[10px] text-emerald-300/60">演示直进 · 池管理员</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 桌面侧边栏 */}
      <aside
        className={cn(
          'hidden lg:flex fixed inset-y-0 left-0 z-40 bg-gradient-to-b from-emerald-950 to-slate-900 transition-all duration-200 flex-col',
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
          <div className="w-64 bg-gradient-to-b from-emerald-950 to-slate-900">{nav}</div>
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
              <Landmark className="h-4 w-4 text-emerald-600" />
              <span>汇银供应链金融后台</span>
              <span className="text-gray-300">/</span>
              <span className="text-gray-900 font-medium">
                {NAV_SECTIONS.flatMap((s) => s.items).find((i) => pathname.startsWith(i.href))?.label || '总览'}
              </span>
            </div>
          </div>
          <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            仓单代币化 · 演示环境
          </span>
        </header>
        <main className="p-4 lg:p-6 max-w-7xl mx-auto">{children}</main>
      </div>
    </div>
  );
}
