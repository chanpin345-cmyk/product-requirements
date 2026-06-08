'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  Briefcase,
  Wallet,
  ShieldCheck,
  Home,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Scale,
  Calculator,
  Shield,
  Landmark,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDemoMode, type DemoRole } from '@/contexts/demo-mode-context';

interface PortalEntry {
  key: string;
  label: string;
  desc: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix: string;
  gradient: string;
  ring: string;
}

const PORTALS: PortalEntry[] = [
  {
    key: 'home',
    label: '平台首页',
    desc: '产品介绍 / 角色入口',
    href: '/',
    icon: Home,
    matchPrefix: '__home__',
    gradient: 'from-slate-500 to-slate-700',
    ring: 'ring-slate-400/40',
  },
  {
    key: 'issuer',
    label: '发行方门户',
    desc: '资产发行 / 协作跟进 / 审核进度',
    href: '/issuer/dashboard',
    icon: Building2,
    matchPrefix: '/issuer',
    gradient: 'from-blue-500 to-indigo-600',
    ring: 'ring-blue-400/40',
  },
  {
    key: 'intermediary',
    label: '中介机构门户',
    desc: '审计 / 法务 / 估值',
    href: '/intermediary/workbench',
    icon: Briefcase,
    matchPrefix: '/intermediary',
    gradient: 'from-emerald-500 to-teal-600',
    ring: 'ring-emerald-400/40',
  },
  {
    key: 'investor',
    label: '投资者门户',
    desc: '认购 / 持仓 / 分红',
    href: '/investor/dashboard',
    icon: Wallet,
    matchPrefix: '/investor',
    gradient: 'from-amber-500 to-orange-600',
    ring: 'ring-amber-400/40',
  },
  {
    key: 'admin',
    label: '管理后台',
    desc: '合格投资者审核 / 资产审核 / 监控',
    href: '/admin/dashboard',
    icon: ShieldCheck,
    matchPrefix: '/admin',
    gradient: 'from-rose-500 to-pink-600',
    ring: 'ring-rose-400/40',
  },
];

const INTERMEDIARY_ROLE_ENTRIES: Array<{
  role: DemoRole;
  label: string;
  desc: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  gradient: string;
}> = [
  {
    role: 'intermediary_law',
    label: '律师事务所',
    desc: '法律意见 / 合规咨询',
    href: '/intermediary/projects',
    icon: Scale,
    gradient: 'from-blue-500 to-indigo-600',
  },
  {
    role: 'intermediary_accounting',
    label: '会计师事务所',
    desc: '审计 / 估值 / 财务鉴证',
    href: '/intermediary/projects',
    icon: Calculator,
    gradient: 'from-amber-500 to-orange-600',
  },
  {
    role: 'intermediary_security',
    label: '技术审计机构',
    desc: '合约审计 / 渗透测试',
    href: '/intermediary/projects',
    icon: Shield,
    gradient: 'from-violet-500 to-purple-600',
  },
  {
    role: 'intermediary_secretary',
    label: '基金秘书',
    desc: 'NAV / 预估年化 / 分红维护',
    href: '/intermediary/secretary-ops',
    icon: Briefcase,
    gradient: 'from-cyan-500 to-sky-600',
  },
  {
    role: 'intermediary_licensed',
    label: '持牌券商',
    desc: '项目审核 / RWA代币化 / 运营',
    href: '/intermediary/workbench',
    icon: Landmark,
    gradient: 'from-emerald-500 to-teal-600',
  },
];

export function PortalSwitcher() {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const [intermediaryOpen, setIntermediaryOpen] = useState(pathname.startsWith('/intermediary'));
  const { currentRole, switchRole, demoModeEnabled, toggleDemoMode } = useDemoMode();

  // 当前所处门户
  const activeKey =
    pathname === '/'
      ? 'home'
      : PORTALS.find(p => p.matchPrefix !== '__home__' && pathname.startsWith(p.matchPrefix))?.key ?? '';

  const go = (href: string) => {
    router.push(href);
    setOpen(false);
  };

  const goIntermediaryRole = (role: DemoRole, href: string) => {
    if (!demoModeEnabled) {
      toggleDemoMode();
    }
    switchRole(role);
    router.push(href);
    setOpen(false);
  };

  return (
    <div className="fixed right-4 top-1/2 -translate-y-1/2 z-[90] flex items-center gap-2">
      {/* 展开面板 */}
      {open && (
        <div className="bg-white border border-gray-200 rounded-2xl shadow-2xl w-72 overflow-hidden animate-in slide-in-from-right-2 duration-200">
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-slate-50 to-gray-50 border-b border-gray-200">
            <div className="flex items-center gap-2">
              <LayoutGrid className="h-4 w-4 text-slate-600" />
              <span className="font-semibold text-sm text-slate-800">门户快速切换</span>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="h-6 w-6 rounded-md hover:bg-gray-200 flex items-center justify-center text-gray-500"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="p-2 space-y-1 max-h-[60vh] overflow-y-auto">
            {PORTALS.map(p => {
              const Icon = p.icon;
              const active = p.key === activeKey;
              if (p.key === 'intermediary') {
                return (
                  <div key={p.key} className="space-y-1">
                    <button
                      onClick={() => setIntermediaryOpen(prev => !prev)}
                      className={cn(
                        'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all group',
                        active
                          ? 'bg-gradient-to-br ' + p.gradient + ' text-white shadow-md ring-2 ' + p.ring
                          : 'hover:bg-gray-50 text-gray-800'
                      )}
                    >
                      <div
                        className={cn(
                          'h-9 w-9 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-105',
                          active
                            ? 'bg-white/20 backdrop-blur-sm'
                            : 'bg-gradient-to-br ' + p.gradient + ' text-white'
                        )}
                      >
                        <Icon className="h-4.5 w-4.5 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className={cn('text-sm font-semibold truncate', active ? 'text-white' : 'text-gray-900')}>
                            {p.label}
                          </p>
                          {active && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-white font-medium">
                              当前
                            </span>
                          )}
                        </div>
                        <p className={cn('text-xs truncate', active ? 'text-white/80' : 'text-gray-500')}>
                          {p.desc}
                        </p>
                      </div>
                      <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform', intermediaryOpen && 'rotate-180')} />
                    </button>

                    {intermediaryOpen && (
                      <div className="ml-3 pl-3 border-l border-gray-200 space-y-1">
                        {INTERMEDIARY_ROLE_ENTRIES.map(entry => {
                          const EntryIcon = entry.icon;
                          const roleActive = currentRole === entry.role;
                          return (
                            <button
                              key={entry.role}
                              onClick={() => goIntermediaryRole(entry.role, entry.href)}
                              className={cn(
                                'w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-all',
                                roleActive ? 'bg-emerald-50 ring-1 ring-emerald-200' : 'hover:bg-gray-50'
                              )}
                            >
                              <div className={cn('h-7 w-7 rounded-md bg-gradient-to-br flex items-center justify-center text-white', entry.gradient)}>
                                <EntryIcon className="h-3.5 w-3.5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-gray-900">{entry.label}</p>
                                <p className="truncate text-[11px] text-gray-500">{entry.desc}</p>
                              </div>
                              {roleActive && <span className="h-2 w-2 rounded-full bg-emerald-500" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <button
                  key={p.key}
                  onClick={() => go(p.href)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all group',
                    active
                      ? 'bg-gradient-to-br ' + p.gradient + ' text-white shadow-md ring-2 ' + p.ring
                      : 'hover:bg-gray-50 text-gray-800'
                  )}
                >
                  <div
                    className={cn(
                      'h-9 w-9 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-105',
                      active
                        ? 'bg-white/20 backdrop-blur-sm'
                        : 'bg-gradient-to-br ' + p.gradient + ' text-white'
                    )}
                  >
                    <Icon className={cn('h-4.5 w-4.5', active ? 'text-white' : 'text-white')} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className={cn('text-sm font-semibold truncate', active ? 'text-white' : 'text-gray-900')}>
                        {p.label}
                      </p>
                      {active && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm text-white font-medium">
                          当前
                        </span>
                      )}
                    </div>
                    <p className={cn('text-xs truncate', active ? 'text-white/80' : 'text-gray-500')}>
                      {p.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="px-3 py-2 border-t border-gray-100 bg-gray-50/50">
            <p className="text-[11px] text-gray-400 leading-relaxed">
              用于原型演示在多个角色门户间快速跳转,实际生产中由 SSO/角色权限控制访问。
            </p>
          </div>
        </div>
      )}

      {/* 折叠按钮 */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="group relative h-12 w-12 rounded-full bg-white border border-gray-200 shadow-lg hover:shadow-xl transition-all flex items-center justify-center"
          title="门户快速切换"
        >
          <LayoutGrid className="h-5 w-5 text-slate-700" />
          {activeKey && (
            <span
              className={cn(
                'absolute -top-1 -right-1 h-4 w-4 rounded-full ring-2 ring-white bg-gradient-to-br',
                PORTALS.find(p => p.key === activeKey)?.gradient
              )}
            />
          )}
          <ChevronLeft className="absolute -left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity" />
        </button>
      )}
    </div>
  );
}
