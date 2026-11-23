'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Landmark, LayoutDashboard, Lock, Unlock, Package, Flame, Menu, X, Warehouse, LogOut, LogIn, KeyRound, Wallet, CircleAlert, CreditCard, Globe, ReceiptText,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { NotificationCenter } from '@/components/common/notification-center';
import { isWalletActivated, useMpcWalletSignal } from '@/lib/mpc-wallet';
import { getScfRoleInfo, can, clearScfLogin, isBusinessLine, isFinanceLine, type ScfRoleInfo } from '@/lib/scf-roles';

/**
 * 汇银供应链金融后台布局（独立门户 /scf）
 * 登录入口 /auth/scf/login（演示身份登录）；未登录仍可演示直进（无强制门槛）。
 * 汇银品牌翡翠绿侧边栏，区别于平台 admin/intermediary。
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
      { href: '/scf/pool-wallets', label: '质押池钱包地址', icon: Landmark, financeOnly: true },
      { href: '/scf/credits', label: '授信管理', icon: CreditCard, businessOnly: true },
      { href: '/scf/pledges', label: '质押信息', icon: Lock },
      { href: '/scf/redemptions', label: '解质押信息', icon: Unlock },
      // V9.110 债权凭证：放款自动铸造，汇银必看（商户不可见）
      { href: '/scf/debt-certificates', label: '债权凭证', icon: ReceiptText },
    ],
  },
  {
    title: '用户钱包',
    items: [
      // V9.55：仅财务管理员（及演示直进）可见——业务管理员不可见用户钱包入口（整组隐藏）
      { href: '/scf/wallet', label: '用户钱包', icon: Wallet, walletEntry: true },
    ],
  },
  {
    title: '仓单资产',
    items: [
      { href: '/scf/receipts', label: '逾期待处置', icon: Package },
      { href: '/scf/burns', label: '销毁信息', icon: Flame },
    ],
  },
];

export default function ScfLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const router = useRouter();
  // V9.49：钱包激活态订阅——创建 / 恢复钱包后即时放行全部业务菜单
  useMpcWalletSignal();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  // V9.109：语言下拉切换器（简/繁/EN，仅 UI 展示）
  const [language, setLanguage] = useState('zh');
  // 登录态（演示身份）：经 /auth/scf/login 登录后为 true；演示直进时保持 false（全权限）
  const [roleInfo, setRoleInfo] = useState<ScfRoleInfo>({ role: 'both', loggedIn: false, label: '演示直进' });

  useEffect(() => {
    setRoleInfo(getScfRoleInfo());
    setMounted(true);
  }, []);

  /**
   * V9.49：钱包创建第一优先——汇银管理员钱包未创建前不能进行任何业务操作。
   * V9.55 按岗位分权：
   * ① 财务管理员 / 演示直进（可创建钱包的角色）——未创建时点非钱包菜单/直达业务页 → 提醒并引导跳「用户钱包」；
   * ② 业务管理员——「用户钱包」入口不可见（菜单整组隐藏），未创建钱包时点任何业务菜单/直达业务页 →
   *    提示「该功能暂未开启，开启需请财务管理岗完成钱包创建」，不跳转。
   */
  const walletBlocked = mounted && !isWalletActivated('huiyin');
  const isWalletPage = pathname === '/scf/wallet' || pathname.startsWith('/scf/wallet/');
  // V9.57：钱包创建能力归属财务管理岗（或演示直进）；业务线两岗不可见钱包入口
  const canManageWallet = roleInfo.role === 'both' || can(roleInfo.role, 'wallet.manage');
  // 业务线岗位视角：钱包未创建 = 全后台功能暂未开启（提醒请财务管理岗开启），且无钱包页可去
  const businessFeatureLocked = walletBlocked && isBusinessLine(roleInfo.role);

  useEffect(() => {
    if (!walletBlocked || isWalletPage) return;
    if (businessFeatureLocked) {
      toast.warning('该功能暂未开启', {
        description: '开启需请财务管理岗完成钱包创建——财务管理员创建汇银管理员钱包后，业务功能将自动开放。',
      });
      router.replace('/scf/dashboard');
      return;
    }
    toast.warning('请先完成钱包创建', {
      description: '汇银管理员钱包是开展审批、放款、处置等业务的前提——已为你跳转到「用户钱包」',
    });
    router.replace('/scf/wallet');
  }, [walletBlocked, isWalletPage, businessFeatureLocked, router]);

  /** 菜单点击拦截：未创建钱包时——财务管理员/演示直进引导去创建；业务管理员提示功能未开启（不跳转） */
  const handleNavClick = (href: string) => (e: React.MouseEvent) => {
    setMobileOpen(false);
    if (!walletBlocked || href === '/scf/wallet') return;
    e.preventDefault();
    if (isBusinessLine(roleInfo.role)) {
      toast.warning('该功能暂未开启', {
        description: '开启需请财务管理岗完成钱包创建——财务管理员创建汇银管理员钱包后，业务功能将自动开放。',
      });
      return;
    }
    toast.warning('请先完成钱包创建', {
      description: '汇银管理员钱包是开展审批、放款、处置等业务的前提——正在跳转到「用户钱包」',
    });
    router.push('/scf/wallet');
  };

  /** 退出登录：清除演示会话，返回 SCF 登录页 */
  const handleLogout = () => {
    clearScfLogin();
    setRoleInfo({ role: 'both', loggedIn: false, label: '演示直进' });
    router.push('/auth/scf/login');
  };

  /** 前往登录：演示直进状态下从侧边栏进入 SCF 登录页 */
  const handleGoLogin = () => {
    router.push('/auth/scf/login');
  };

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
        {NAV_SECTIONS.map((section) => ({ ...section, items: section.items.filter((i) => (!('financeOnly' in i && i.financeOnly) || isFinanceLine(roleInfo.role) || roleInfo.role === 'both') && (!('walletEntry' in i && i.walletEntry) || canManageWallet) && (!('businessOnly' in i && i.businessOnly) || isBusinessLine(roleInfo.role) || roleInfo.role === 'both')) })).filter((s) => s.items.length > 0).map((section) => (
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
                    onClick={handleNavClick(item.href)}
                    className={cn(
                      'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors',
                      active
                        ? 'bg-emerald-500/20 text-white font-medium'
                        : 'text-emerald-100/70 hover:bg-emerald-500/10 hover:text-emerald-50',
                    )}
                    title={collapsed ? item.label : undefined}
                  >
                    <item.icon className="h-4 w-4 flex-shrink-0" />
                    {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                    {/* V9.49：钱包未创建时，「用户钱包」项高亮为待办第一项 */}
                    {!collapsed && walletBlocked && item.href === '/scf/wallet' && (
                      <span className="shrink-0 text-[9px] px-1.5 py-0.5 rounded-full bg-amber-400/90 text-amber-950 font-semibold">
                        待创建
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      {/* 底部标识 + 语言切换 + 登录态操作（已登录=退出登录；演示直进=前往登录） */}
      <div className="border-t border-emerald-800/40 p-3 flex-shrink-0 space-y-2">
        {/* V9.109：语言下拉切换器 */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className={cn('w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-emerald-100/70 hover:bg-emerald-500/10 hover:text-emerald-50 transition-colors', collapsed && 'px-2')}>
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
        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <div className="h-7 w-7 bg-emerald-500/20 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-xs font-bold text-emerald-300">汇</span>
            </div>
            <button
              onClick={roleInfo.loggedIn ? handleLogout : handleGoLogin}
              className="h-7 w-7 rounded-md hover:bg-emerald-500/10 flex items-center justify-center text-emerald-300/70 hover:text-emerald-100"
              title={roleInfo.loggedIn ? '退出登录' : '前往登录'}
            >
              {roleInfo.loggedIn ? <LogOut className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 px-1">
              <div className="h-7 w-7 bg-emerald-500/20 rounded-full flex items-center justify-center flex-shrink-0">
                <span className="text-xs font-bold text-emerald-300">汇</span>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-emerald-50 truncate">汇银供应链金融部</div>
                <div className="text-[10px] text-emerald-300/60">{roleInfo.loggedIn ? `${roleInfo.label} · 已登录` : '演示直进 · 全权限'}</div>
              </div>
            </div>
            {roleInfo.loggedIn ? (
              <div className="space-y-0.5">
                <Link
                  href="/auth/scf/change-password"
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-emerald-100/70 hover:bg-emerald-500/10 hover:text-emerald-50 transition-colors"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  修改密码
                </Link>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-emerald-100/70 hover:bg-emerald-500/10 hover:text-emerald-50 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  退出登录
                </button>
              </div>
            ) : (
              <button
                onClick={handleGoLogin}
                className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-emerald-100/70 hover:bg-emerald-500/10 hover:text-emerald-50 transition-colors"
              >
                <LogIn className="h-3.5 w-3.5" />
                前往登录
              </button>
            )}
          </>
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
          <div className="flex items-center gap-3">
            <NotificationCenter />
            <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              仓单代币化 · 演示环境
            </span>
          </div>
        </header>
        <main className="p-4 lg:p-6 max-w-7xl mx-auto">{children}</main>
      </div>
    </div>
  );
}
