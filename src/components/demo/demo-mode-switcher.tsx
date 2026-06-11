'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  useDemoMode,
  DEMO_ROLE_CONFIGS,
  DemoRole,
} from '@/contexts/demo-mode-context';
import {
  Wallet,
  Unplug,
  Zap,
  X,
  Shield,
  ChevronRight,
  MapPin,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/auth-context';

interface FlowStep {
  label: string;
  path: string;
}

const INTERMEDIARY_ROLE_QUERY: Partial<Record<DemoRole, string>> = {
  intermediary_licensed: 'licensed-broker',
  intermediary_law: 'law-firm',
  intermediary_accounting: 'accounting-firm',
  intermediary_security: 'security-audit',
  intermediary_secretary: 'fund-secretary',
};

function withIntermediaryRole(path: string, role: DemoRole) {
  const roleQuery = INTERMEDIARY_ROLE_QUERY[role];
  if (!roleQuery) return path;
  const [base, query = ''] = path.split('?');
  const params = new URLSearchParams(query);
  params.set('role', roleQuery);
  return `${base}?${params.toString()}`;
}

function getFlowSteps(role: string): FlowStep[] {
  switch (role) {
    case 'investor_retail':
    case 'investor_accredited':
    case 'investor_institutional':
      return [
        { label: '浏览资产列表', path: '/investor/assets' },
        { label: '查看资产详情', path: '/investor/assets/1' },
        { label: '完成合格投资者认证', path: '/auth/investor/upgrade' },
        { label: '进入认购流程', path: '/investor/subscribe/1' },
        { label: '查看认购记录', path: '/investor/subscriptions' },
        { label: '查看持仓', path: '/investor' },
        { label: '查看分红', path: '/investor/dividends' },
        { label: '查看个人中心', path: '/investor/settings' },
      ];
    case 'issuer_project':
      return [
        { label: '发行方仪表盘', path: '/issuer/dashboard' },
        { label: '发行新资产', path: '/issuer/assets/new' },
        { label: '查看审核进度', path: '/issuer/assets' },
        { label: '查看中介协作状态', path: '/issuer/intermediaries' },
        { label: '审核并提交持牌券商', path: '/issuer/assets/1b' },
      ];
    case 'intermediary_licensed':
      return [
        { label: '运营工作台', path: withIntermediaryRole('/intermediary/workbench', 'intermediary_licensed') },
        { label: '运营数据仪表', path: withIntermediaryRole('/intermediary/operations/operations-dashboard', 'intermediary_licensed') },
        { label: '项目管理', path: withIntermediaryRole('/intermediary/operations/fundraising-wallets', 'intermediary_licensed') },
        { label: '资料交付', path: withIntermediaryRole('/intermediary/files', 'intermediary_licensed') },
        { label: '白名单管理', path: withIntermediaryRole('/intermediary/operations/whitelist', 'intermediary_licensed') },
        { label: '投资者管理', path: withIntermediaryRole('/intermediary/operations/investors', 'intermediary_licensed') },
      ];
    case 'intermediary_law':
      return [
        { label: '机构工作台', path: withIntermediaryRole('/intermediary/workbench', 'intermediary_law') },
        { label: '项目协作', path: withIntermediaryRole('/intermediary/projects', 'intermediary_law') },
        { label: '资料交付', path: withIntermediaryRole('/intermediary/files', 'intermediary_law') },
        { label: '法律意见书任务', path: withIntermediaryRole('/intermediary/projects', 'intermediary_law') },
      ];
    case 'intermediary_accounting':
      return [
        { label: '机构工作台', path: withIntermediaryRole('/intermediary/workbench', 'intermediary_accounting') },
        { label: '项目协作', path: withIntermediaryRole('/intermediary/projects', 'intermediary_accounting') },
        { label: '资料交付', path: withIntermediaryRole('/intermediary/files', 'intermediary_accounting') },
        { label: '审计与估值任务', path: withIntermediaryRole('/intermediary/projects', 'intermediary_accounting') },
      ];
    case 'intermediary_security':
      return [
        { label: '机构工作台', path: withIntermediaryRole('/intermediary/workbench', 'intermediary_security') },
        { label: '项目协作', path: withIntermediaryRole('/intermediary/projects', 'intermediary_security') },
        { label: '资料交付', path: withIntermediaryRole('/intermediary/files', 'intermediary_security') },
        { label: '技术审计任务', path: withIntermediaryRole('/intermediary/projects', 'intermediary_security') },
      ];
    case 'intermediary_secretary':
      return [
        { label: '基金秘书工作台', path: withIntermediaryRole('/intermediary/workbench', 'intermediary_secretary') },
        { label: '项目全景总览', path: withIntermediaryRole('/intermediary/secretary-ops', 'intermediary_secretary') },
        { label: '查看项目与投资者信息', path: withIntermediaryRole('/intermediary/projects', 'intermediary_secretary') },
        { label: '维护 NAV / 年化收益', path: withIntermediaryRole('/intermediary/secretary-ops', 'intermediary_secretary') },
        { label: '法定申报与会议档案', path: withIntermediaryRole('/intermediary/secretary-ops', 'intermediary_secretary') },
      ];
    case 'admin':
      return [
        { label: '管理后台首页', path: '/admin' },
        { label: '数据统计', path: '/admin/dashboard' },
        { label: '审核工作台', path: '/admin/reviews' },
        { label: '资产中心', path: '/admin/assets?tab=initial-review' },
        { label: '审核发行方注册', path: '/admin/issuers' },
        { label: '审核中介机构', path: '/admin/intermediaries' },
        { label: '合格投资者审核', path: '/admin/kyc' },
        { label: '操作日志', path: '/admin/audit-log' },
      ];
    default:
      return [];
  }
}

function getRoleDemoSummary(role: DemoRole | null) {
  switch (role) {
    case 'investor_retail':
      return '普通投资者可演示产品浏览、注册后个人中心空数据、点击认购时进入合格投资者升级引导。';
    case 'investor_accredited':
      return '合格投资者可演示产品详情、协议签署、钱包白名单、认购提交与持仓记录。';
    case 'investor_institutional':
      return '机构投资者可演示 KYB 后的大额认购、多签授权、份额协议和机构持仓。';
    case 'issuer_project':
      return '发行方可演示企业准入、创建资产、选择五类中介、资料复核和提交券商审核。';
    case 'intermediary_licensed':
      return '持牌券商可演示募资钱包维护、项目复核、首发审核提交、RWA 代币化和上线申请。';
    case 'intermediary_law':
      return '律师事务所可演示法律意见书、合规审查、资料补正和电子签章。';
    case 'intermediary_accounting':
      return '会计事务所可演示审计报告、估值复核、财务鉴证和资料中心交付。';
    case 'intermediary_security':
      return '技术审计机构可演示合约审计、漏洞复测、权限检查和审计报告提交。';
    case 'intermediary_secretary':
      return '基金秘书可演示 NAV 维护、法定申报、会议纪要、分红维护和投资者只读摘要。';
    case 'admin':
      return '管理员可演示准入审核、资产首发审核、代币化审核、上线审核和审计日志。';
    default:
      return '请选择一个演示角色，系统会展示该角色的推荐路径和可演示内容。';
  }
}

function getCurrentStepIndex(role: string): number {
  switch (role) {
    case 'investor_retail':
    case 'investor_accredited':
    case 'investor_institutional':
      return 1;
    case 'issuer_project':
      return 0;
    case 'intermediary_licensed':
      return 0;
    case 'intermediary_secretary':
      return 1;
    case 'admin':
      return 0;
    default:
      return 0;
  }
}

export function DemoModeSwitcher() {
  const { isAuthenticated } = useAuth();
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

  const [panelOpen, setPanelOpen] = useState(false);
  const router = useRouter();

  if (isAuthenticated) {
    return null;
  }

  // Role-based default routes
  const ROLE_DEFAULT_ROUTES: Record<DemoRole, string> = {
    investor_retail: '/investor',
    investor_accredited: '/investor',
    investor_institutional: '/investor',
    issuer_project: '/issuer/dashboard',
    issuer_intermediary: '/intermediary/workbench',
    intermediary_law: withIntermediaryRole('/intermediary/workbench', 'intermediary_law'),
    intermediary_accounting: withIntermediaryRole('/intermediary/workbench', 'intermediary_accounting'),
    intermediary_security: withIntermediaryRole('/intermediary/workbench', 'intermediary_security'),
    intermediary_secretary: withIntermediaryRole('/intermediary/workbench', 'intermediary_secretary'),
    intermediary_licensed: withIntermediaryRole('/intermediary/workbench', 'intermediary_licensed'),
    admin: '/admin',
  };

  const handleSwitchRole = (role: DemoRole) => {
    switchRole(role);
    router.push(ROLE_DEFAULT_ROUTES[role]);
    setPanelOpen(false);
  };

  if (!demoModeEnabled) {
    // 只显示一个小按钮开启演示模式
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={toggleDemoMode}
        className="fixed bottom-4 right-4 z-[100] gap-1.5 border-dashed border-amber-400 bg-white text-xs text-amber-600 shadow-lg hover:bg-amber-50"
      >
        <Zap className="h-3.5 w-3.5" />
        演示模式
      </Button>
    );
  }

  return (
    <>
      {/* 浮动入口 */}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col items-end gap-2">
        {/* 面板 */}
        {panelOpen && (
          <div className="bg-white border border-gray-200 rounded-xl shadow-2xl w-[min(380px,calc(100vw-32px))] overflow-hidden">
            {/* 标题 */}
            <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-200">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-600" />
                <span className="font-semibold text-sm text-amber-800">演示控制台</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => setPanelOpen(false)}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>

            {/* 角色选择 */}
            <div className="p-3 border-b border-gray-100 max-h-[420px] overflow-y-auto">
              <p className="text-xs font-medium text-gray-500 mb-2">切换角色</p>

              {/* 投资者 */}
              <div className="mb-2">
                <p className="text-[10px] uppercase tracking-wider text-gray-400 mb-1.5 px-0.5">投资者</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {DEMO_ROLE_CONFIGS.filter(c => c.key.startsWith('investor_')).map((config) => (
                    <button
                      key={config.key}
                      onClick={() => handleSwitchRole(config.key)}
                      className={cn(
                        'flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-left transition-all text-xs',
                        currentRole === config.key
                          ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-400'
                          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                      )}
                    >
                      <span className="text-base">{config.icon}</span>
                      <span className="font-medium text-gray-800 truncate">{config.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 发行方 */}
              <div className="mb-2">
                <p className="text-[10px] uppercase tracking-wider text-gray-400 mb-1.5 px-0.5">发行方</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {DEMO_ROLE_CONFIGS.filter(c => c.key === 'issuer_project').map((config) => (
                    <button
                      key={config.key}
                      onClick={() => handleSwitchRole(config.key)}
                      className={cn(
                        'flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-left transition-all text-xs',
                        currentRole === config.key
                          ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-400'
                          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                      )}
                    >
                      <span className="text-base">{config.icon}</span>
                      <span className="font-medium text-gray-800 truncate">{config.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 中介机构 */}
              <div className="mb-2">
                <p className="text-[10px] uppercase tracking-wider text-gray-400 mb-1.5 px-0.5">中介机构（5 种演示身份）</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {DEMO_ROLE_CONFIGS.filter(c => c.key.startsWith('intermediary_') && !c.hidden).map((config) => (
                    <button
                      key={config.key}
                      onClick={() => handleSwitchRole(config.key)}
                      className={cn(
                        'flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-left transition-all text-xs',
                        currentRole === config.key
                          ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-400'
                          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                      )}
                    >
                      <span className="text-base">{config.icon}</span>
                      <span className="font-medium text-gray-800 truncate">{config.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 平台 */}
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-400 mb-1.5 px-0.5">平台</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {DEMO_ROLE_CONFIGS.filter(c => c.key === 'admin').map((config) => (
                    <button
                      key={config.key}
                      onClick={() => handleSwitchRole(config.key)}
                      className={cn(
                        'flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-left transition-all text-xs',
                        currentRole === config.key
                          ? 'border-amber-400 bg-amber-50 ring-1 ring-amber-400'
                          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                      )}
                    >
                      <span className="text-base">{config.icon}</span>
                      <span className="font-medium text-gray-800 truncate">{config.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 钱包状态 */}
            {currentRole && (
              <div className="p-3 border-b border-gray-100">
                <p className="text-xs font-medium text-gray-500 mb-2">钱包连接</p>
                <div className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2">
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      'h-2 w-2 rounded-full',
                      isWalletConnected ? 'bg-emerald-500' : 'bg-gray-300'
                    )} />
                    <div>
                      {wallet && (
                        <p className="text-xs font-mono text-gray-700">{wallet.address}</p>
                      )}
                      <p className="text-xs text-gray-400">
                        {isWalletConnected ? '已连接' : '未连接'}
                      </p>
                    </div>
                  </div>
                  <Button
                    variant={isWalletConnected ? 'outline' : 'default'}
                    size="sm"
                    className={cn(
                      'h-7 text-xs gap-1',
                      isWalletConnected
                        ? 'text-red-600 border-red-200 hover:bg-red-50'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    )}
                    onClick={isWalletConnected ? disconnectWallet : connectWallet}
                  >
                    {isWalletConnected ? (
                      <>
                        <Unplug className="h-3 w-3" />
                        断开
                      </>
                    ) : (
                      <>
                        <Wallet className="h-3 w-3" />
                        连接
                      </>
                    )}
                  </Button>
                </div>
                {isWalletConnected && wallet && (
                  <div className="mt-2 flex items-center justify-between px-1">
                    <span className="text-xs text-gray-400">余额</span>
                    <span className="text-xs font-medium text-gray-700">{wallet.balance}</span>
                  </div>
                )}
              </div>
            )}

            {/* 当前状态 */}
            {currentRole && roleConfig && (
              <div className="p-3">
                <p className="text-xs font-medium text-gray-500 mb-2">当前状态</p>
                <div className={cn('rounded-lg border px-3 py-2', roleConfig.bgClass)}>
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{roleConfig.icon}</span>
                    <div>
                      <p className={cn('font-semibold text-sm', roleConfig.color)}>{roleConfig.label}</p>
                      <p className="text-xs text-gray-500">{roleConfig.description}</p>
                    </div>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <Shield className="h-3 w-3 text-gray-400" />
                  <span className="text-xs text-gray-400">点击角色可即时切换身份与数据</span>
                </div>
              </div>
            )}

            {currentRole && (
              <div className="px-3 pb-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <p className="text-xs font-medium text-slate-700">当前角色可演示内容</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{getRoleDemoSummary(currentRole)}</p>
                </div>
              </div>
            )}

            {/* 演示流程指引 */}
            {currentRole && (
              <div className="px-3 pb-2 border-t border-gray-100 pt-3">
                <div className="flex items-center gap-1.5 mb-2">
                  <MapPin className="h-3 w-3 text-gray-400" />
                  <p className="text-xs font-medium text-gray-500">推荐演示路径</p>
                </div>
                <div className="space-y-1">
                  {getFlowSteps(currentRole).map((step, i) => (
                    <button
                      key={i}
                      onClick={() => router.push(step.path)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-gray-50 transition-colors text-left group"
                    >
                      <span className={cn(
                        'flex items-center justify-center h-5 w-5 rounded-full text-xs font-bold shrink-0',
                        i < getCurrentStepIndex(currentRole) ? 'bg-emerald-100 text-emerald-700' :
                        i === getCurrentStepIndex(currentRole) ? 'bg-amber-100 text-amber-700' :
                        'bg-gray-100 text-gray-400'
                      )}>
                        {i < getCurrentStepIndex(currentRole) ? '✓' : i + 1}
                      </span>
                      <span className={cn(
                        'text-xs flex-1',
                        i <= getCurrentStepIndex(currentRole) ? 'text-gray-800' : 'text-gray-400'
                      )}>
                        {step.label}
                      </span>
                      <ChevronRight className="h-3 w-3 text-gray-300 group-hover:text-gray-500 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 底部操作 */}
            <div className="px-3 pb-3 flex items-center justify-between">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-gray-500"
                onClick={clearRole}
              >
                重置
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-red-500 hover:text-red-600"
                onClick={toggleDemoMode}
              >
                退出演示模式
              </Button>
            </div>
          </div>
        )}

        {/* 浮动按钮 */}
        <button
          onClick={() => setPanelOpen(!panelOpen)}
          className={cn(
            'h-12 w-12 rounded-full shadow-lg flex items-center justify-center transition-all',
            currentRole
              ? 'bg-gradient-to-br from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600'
              : 'bg-gradient-to-br from-amber-400 to-orange-400 hover:from-amber-500 hover:to-orange-500'
          )}
        >
          {currentRole ? (
            <span className="text-lg">{roleConfig?.icon}</span>
          ) : (
            <Zap className="h-5 w-5 text-white" />
          )}
        </button>

        {/* 简短状态标签 */}
        {currentRole && roleConfig && (
          <div className="absolute -top-1 -left-1">
            <Badge className={cn('text-xs px-1.5 py-0 h-5', roleConfig.bgClass, roleConfig.color, 'border')}>
              {roleConfig.label}
            </Badge>
          </div>
        )}
      </div>
    </>
  );
}
