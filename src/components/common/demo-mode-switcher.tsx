'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Settings,
  ChevronUp,
  ChevronDown,
  X,
  Wallet,
  User,
  Building2,
  Shield,
  Briefcase,
  Scale,
  Calculator,
  Lock,
  Landmark,
  FileText,
  CheckCircle2,
  Cog,
  RotateCcw,
  Warehouse,
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useDemoMode, DEMO_ROLE_CONFIGS, type DemoRole } from '@/contexts/demo-mode-context';
import { resetWarehouseDemoData } from '@/lib/warehouse-demo-reset';
import { toast } from 'sonner';

/** 仓单系统快捷跳转清单（右下角演示控制台 · 不切角色仅跳页） */
const WAREHOUSE_SYSTEM_LINKS: Array<{ label: string; href: string; desc: string; icon: typeof Building2 }> = [
  { label: '仓单官网', href: '/warehouse', desc: '仓单数字化 · 质押借款业务介绍', icon: Warehouse },
  { label: '发行方门户', href: '/issuer/warehouse', desc: '商户：仓单资产 · 质押借款 · 还款解押 · 授信', icon: Building2 },
  { label: '金融机构后台', href: '/scf/pledges', desc: 'SCF：质押审核 · 放款 · 债权凭证 · 授信', icon: Landmark },
  { label: '托管系统', href: '/custody', desc: '三类托管地址总览 · 债权凭证托管钱包（D）', icon: Lock },
  { label: '南通仓 WMS', href: '/wms/lock-vouchers', desc: '锁仓凭证 · 电子仓单凭证 · 解锁仓凭证', icon: Warehouse },
  { label: '钱包后台', href: '/wallet', desc: 'MPC 钱包 · 资产 · 转账 · 2FA', icon: Wallet },
  { label: '中介任务中心', href: '/intermediary/workbench', desc: '仓单铸币任务 · 债权凭证铸造任务（自动化部署）', icon: Cog },
  { label: '合约工作台', href: '/intermediary/contract-projects', desc: 'WHR/DC 合约部署与升级记录', icon: Cog },
  { label: '债权凭证', href: '/scf/debt-certificates', desc: '债权收益权数字凭证 · 持仓与生命周期', icon: FileText },
  { label: '仓单 PRD', href: '/prd/warehouse-tokenization-prd', desc: '仓单需求文档（产品需求总纲）', icon: FileText },
];

export function DemoModeSwitcher() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const {
    currentRole,
    roleConfig,
    switchRole,
    clearRole,
    wallet,
    isWalletConnected,
    connectWallet,
    disconnectWallet,
    demoModeEnabled,
    toggleDemoMode,
  } = useDemoMode();

  // 角色对应门户路由
  const getRoleRoute = (role: DemoRole): string => {
    if (role === 'issuer_project') return '/issuer/warehouse';
    if (role === 'intermediary_contract_tech') return '/intermediary/workbench';
    if (role === 'scf_huiyin') return '/scf/dashboard';
    if (role === 'custody_system') return '/custody';
    if (role === 'wallet_console') return '/wallet';
    if (role === 'wms_warehouse') return '/wms';
    if (role === 'platform_admin') return '/admin';
    return '/warehouse';
  };

  // 获取角色对应的图标
  const getRoleIcon = (role: DemoRole) => {
    switch (role) {
      case 'issuer_project':
        return Building2;
      case 'intermediary_contract_tech':
        return Cog;
      case 'scf_huiyin':
        return Landmark;
      case 'custody_system':
        return Lock;
      case 'wallet_console':
        return Wallet;
      case 'wms_warehouse':
        return Building2;
      default:
        return Briefcase;
    }
  };

  return (
    <div className="fixed right-4 bottom-4 z-[100] flex flex-col items-end gap-2">
      {/* 展开面板 */}
      {open && demoModeEnabled && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-80 overflow-hidden animate-in slide-in-from-bottom-2 duration-200">
          {/* 头部 */}
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-slate-50 to-gray-50 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-slate-600" />
              <span className="font-semibold text-sm text-slate-800">演示控制台</span>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="h-6 w-6 rounded-md hover:bg-slate-200 flex items-center justify-center text-slate-500"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 当前角色显示 */}
          {currentRole && roleConfig && (
            <div className="px-4 py-3 border-b border-slate-100 bg-gradient-to-r from-slate-50/50 to-transparent">
              <div className="flex items-center gap-3">
                <div className={cn('h-10 w-10 rounded-xl flex items-center justify-center text-lg', roleConfig.bgClass)}>
                  {roleConfig.icon}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900">{roleConfig.label}</span>
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">当前</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{roleConfig.description}</p>
                </div>
              </div>

              {/* 钱包状态 */}
              <div className="mt-3 flex items-center gap-2">
                <Wallet className="h-4 w-4 text-slate-400" />
                <span className="text-xs text-slate-500">
                  {wallet ? wallet.address : '未连接'}
                </span>
                {wallet && (
                  <span className="text-xs text-slate-400">• {wallet.balance}</span>
                )}
                <button
                  onClick={isWalletConnected ? disconnectWallet : connectWallet}
                  className={cn(
                    'ml-auto px-2 py-1 rounded-md text-xs font-medium transition-colors',
                    isWalletConnected
                      ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  )}
                >
                  {isWalletConnected ? '已连接' : '连接'}
                </button>
              </div>
            </div>
          )}

          {/* 角色选择列表 */}
          <div className="p-2 space-y-1 max-h-[50vh] overflow-y-auto">
            <p className="text-xs text-slate-400 px-2 py-1 font-medium">切换演示角色</p>
            {DEMO_ROLE_CONFIGS.filter(r => !r.hidden).map(config => {
              const Icon = getRoleIcon(config.key);
              const isActive = currentRole === config.key;
              return (
                <button
                  key={config.key}
                  onClick={() => {
                    if (!demoModeEnabled) toggleDemoMode();
                    switchRole(config.key);
                    router.push(getRoleRoute(config.key));
                    setOpen(false);
                  }}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all group',
                    isActive
                      ? cn('bg-gradient-to-r', config.bgClass, ' ring-1 ring-slate-200')
                      : 'hover:bg-slate-50 text-slate-800'
                  )}
                >
                  <div
                    className={cn(
                      'h-8 w-8 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-105',
                      isActive
                        ? 'bg-white/80 shadow-sm'
                        : cn('bg-gradient-to-br', config.bgClass)
                    )}
                  >
                    <Icon className={cn('h-4 w-4', isActive ? config.color : 'text-white')} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={cn('text-sm font-semibold truncate', isActive ? 'text-slate-900' : 'text-slate-800')}>
                        {config.label}
                      </span>
                      {isActive && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      )}
                    </div>
                    <p className={cn('text-xs truncate', isActive ? 'text-slate-500' : 'text-slate-500')}>
                      {config.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* 仓单系统快捷跳转（不切角色、仅跳页） */}
          <div className="px-2 pb-2 border-t border-slate-100 pt-2">
            <p className="text-xs text-slate-400 px-2 pb-1 font-medium">仓单系统快捷跳转</p>
            <div className="grid grid-cols-2 gap-1.5">
              {WAREHOUSE_SYSTEM_LINKS.map(link => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    title={link.desc}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{link.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* 底部操作 */}
          <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 space-y-2">
            {/* V9.92：仓单官网快捷入口 */}
            <Link
              href="/warehouse"
              onClick={() => setOpen(false)}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
            >
              <Warehouse className="h-3.5 w-3.5" />
              仓单官网
            </Link>
            {resetConfirmOpen ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5">
                <p className="text-xs text-amber-800 leading-relaxed">将清除仓单凭证数字化全部演示数据（状态机/质押池配置/数字凭证创建任务/合约记录），恢复到初始种子态。确定吗？</p>
                <div className="mt-2 flex items-center justify-end gap-2">
                  <button
                    onClick={() => setResetConfirmOpen(false)}
                    className="px-2.5 py-1 rounded-md text-xs text-slate-500 hover:bg-slate-200/60 transition-colors"
                  >
                    取消
                  </button>
                  <button
                    onClick={() => {
                      const result = resetWarehouseDemoData();
                      setResetConfirmOpen(false);
                      toast.success('演示数据已重置', { description: `已清除 ${result.clearedCount} 项数据，各页面将恢复为初始种子态` });
                    }}
                    className="px-2.5 py-1 rounded-md text-xs font-medium bg-amber-600 text-white hover:bg-amber-700 transition-colors"
                  >
                    确认重置
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setResetConfirmOpen(true)}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:text-amber-700 hover:bg-amber-50 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                重置仓单凭证数字化演示数据
              </button>
            )}
            <div className="flex items-center justify-between">
              <button
                onClick={clearRole}
                className="text-xs text-slate-500 hover:text-slate-700 transition-colors"
              >
                清除角色
              </button>
              <button
                onClick={toggleDemoMode}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-200 text-slate-700 hover:bg-slate-300 transition-colors"
              >
                关闭演示模式
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 折叠按钮 - 右下角 */}
      <button
        onClick={() => {
          if (!demoModeEnabled && !open) {
            toggleDemoMode();
          }
          setOpen(!open);
        }}
        className={cn(
          'group relative h-12 w-12 rounded-full shadow-lg hover:shadow-xl transition-all flex items-center justify-center',
          demoModeEnabled
            ? 'bg-gradient-to-br from-emerald-500 to-teal-600 ring-2 ring-emerald-400/40'
            : 'bg-white border border-slate-200'
        )}
        title="演示控制台"
      >
        <Settings className={cn('h-5 w-5', demoModeEnabled ? 'text-white' : 'text-slate-600')} />
        
        {/* 演示模式开启标识 */}
        {demoModeEnabled && currentRole && (
          <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-white shadow-md flex items-center justify-center text-xs">
            {roleConfig?.icon || '👤'}
          </span>
        )}

        {/* 展开/收起指示 */}
        {open ? (
          <ChevronDown className={cn('absolute -top-1 left-1/2 -translate-x-1/2 h-3.5 w-3.5', demoModeEnabled ? 'text-white/70' : 'text-slate-400')} />
        ) : (
          <ChevronUp className={cn('absolute -bottom-1 left-1/2 -translate-x-1/2 h-3.5 w-3.5', demoModeEnabled ? 'text-white/70' : 'text-slate-400')} />
        )}
      </button>

      {/* 未开启演示模式时的提示 */}
      {!demoModeEnabled && open && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xl p-4 w-72 animate-in slide-in-from-bottom-2 duration-200">
          <div className="flex items-center gap-3 mb-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-100 to-teal-100 flex items-center justify-center">
              <Settings className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="font-semibold text-sm text-slate-900">演示控制台</p>
              <p className="text-xs text-slate-500">切换角色快速体验不同门户功能</p>
            </div>
          </div>
          <button
            onClick={() => {
              toggleDemoMode();
              setOpen(true);
            }}
            className="w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-medium text-sm hover:opacity-90 transition-opacity"
          >
            开启演示模式
          </button>
          <p className="text-xs text-slate-400 text-center mt-2">
            点击按钮后可选择不同角色体验
          </p>
        </div>
      )}
    </div>
  );
}