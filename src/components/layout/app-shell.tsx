'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  Users,
  Settings,
  Wallet,
  FileText,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Shield,
  Search,
  Layers,
  User,
  LogIn,
  UserPlus,
  Home,
  ShoppingBag,
  Briefcase,
  BarChart3,
  ClipboardCheck,
  ChevronLeft,
  ScrollText,
  Snowflake,
  Scale,
  AlertTriangle,
  FileCheck,
  GitBranch,
  Gauge,
  Landmark,
  Megaphone,
  CalendarClock,
  ListChecks,
  FileOutput,
  Activity,
  ShieldAlert,
  FolderOpen,
  DollarSign,
  Sparkles,
  MessageSquare,
  Key,
  PenTool,
  BookOpen,
  Coins,
  Vote,
  Globe,
  ClipboardList,
  CircleAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';
import { useI18n } from '@/i18n';
import { useAuth } from '@/contexts/auth-context';
import {
  useDemoMode,
  DEMO_ROLE_CONFIGS,
  getIntermediaryType,
  isLicensedIntermediary,
  isAnyIntermediary,
  isFundSecretary,
  type DemoRole,
  type IntermediaryType,
} from '@/contexts/demo-mode-context';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { NotificationCenter } from '@/components/common/notification-center';
import { ThemeToggle } from '@/components/common/theme-toggle';
import { getReviewFeedbacksForAudience } from '@/lib/review-feedback';
import { getStoredIssuerTaskAssignments } from '@/lib/intermediary-task-assignments';
import {
  hasCompletedEnterpriseOnboarding,
} from '@/lib/enterprise-onboarding';
import { getIntermediaryByEmail } from '@/lib/intermediary-utils';
import {
  clearCurrentIntermediarySession,
  getCurrentIntermediarySession,
  isCustomRegisteredIntermediary,
  mapIntermediaryTypeToDemoRole,
  saveCurrentIntermediarySession,
} from '@/lib/intermediary-session';

type NavItemConfig = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  phase1?: boolean;
};

type NavSectionConfig = {
  title?: string;
  items: NavItemConfig[];
};

// Navigation items for different user types
const getInvestorNavItems = (_t: ReturnType<typeof useI18n>['t']) => [
  { href: '/', label: '首页', icon: Home },
  { href: '/investor/assets', label: '投资广场', icon: ShoppingBag, phase1: true },
  { href: '/investor', label: '我的仪表盘', icon: LayoutDashboard },
  { href: '/investor/smart-advisor', label: '智能投顾', icon: Sparkles },
  { href: '/investor/community', label: '投资者社区', icon: MessageSquare },
];

const getIssuerNavSections = (
  _t: ReturnType<typeof useI18n>['t'],
  options?: { licensedBrokerMode?: boolean },
): NavSectionConfig[] => [
  {
    title: '总览',
    items: [
      { href: '/issuer', label: '工作台', icon: LayoutDashboard },
    ],
  },
  {
    title: '发行主线',
    items: [
      { href: '/issuer/assets', label: '资产管理', icon: Building2, phase1: true },
      { href: '/issuer/intermediaries', label: '中介协作', icon: Scale, phase1: true },
    ],
  },
  {
    title: '发行运营',
    items: [
      {
        href: options?.licensedBrokerMode ? '/intermediary/operations/communications' : '/issuer/communications',
        label: '投资者沟通',
        icon: Megaphone,
      },
      {
        href: options?.licensedBrokerMode ? '/intermediary/operations/compliance-reminders' : '/issuer/compliance-reminders',
        label: '合规提醒',
        icon: CalendarClock,
      },
      {
        href: options?.licensedBrokerMode ? '/intermediary/operations/batch' : '/issuer/batch-operations',
        label: '批量操作',
        icon: ListChecks,
      },
      {
        href: options?.licensedBrokerMode ? '/intermediary/operations/risk-alerts' : '/issuer/risk-alerts',
        label: '风险预警',
        icon: AlertTriangle,
      },
      {
        href: options?.licensedBrokerMode ? '/intermediary/operations/token-economics' : '/issuer/token-economics',
        label: '代币经济学',
        icon: Coins,
      },
      {
        href: options?.licensedBrokerMode ? '/intermediary/operations/dao-governance' : '/issuer/dao-governance',
        label: 'DAO治理',
        icon: Vote,
      },
      {
        href: options?.licensedBrokerMode ? '/intermediary/operations/cross-chain' : '/issuer/cross-chain',
        label: '跨链部署',
        icon: Globe,
      },
    ],
  },
  {
    title: '资料归档',
    items: [
      { href: options?.licensedBrokerMode ? '/intermediary/files' : '/issuer/reports', label: '资料交付', icon: FolderOpen },
      { href: options?.licensedBrokerMode ? '/intermediary/e-signature' : '/issuer/e-signature', label: '电子签章', icon: PenTool },
    ],
  },
];

const getIntermediaryNavSections = (_t: ReturnType<typeof useI18n>['t']): NavSectionConfig[] => [
  {
    title: '项目协作',
    items: [
      { href: '/intermediary/workbench', label: '工作台', icon: LayoutDashboard },
      { href: '/intermediary/projects', label: '项目协作', icon: Briefcase, phase1: true },
    ],
  },
  {
    title: '资料归档',
    items: [
      { href: '/intermediary/files', label: '资料交付', icon: FolderOpen, phase1: true },
      { href: '/intermediary/e-signature', label: '电子签章', icon: PenTool },
    ],
  },
  {
    title: '支持能力',
    items: [
      { href: '/intermediary/due-diligence', label: '尽调模板', icon: ClipboardList },
      { href: '/intermediary/knowledge-base', label: '知识库', icon: BookOpen },
      { href: '/intermediary/revenue', label: '收入统计', icon: DollarSign },
      { href: '/intermediary/profile', label: '我的资料', icon: FileText },
    ],
  },
];

// 持牌券商 — 额外接管运营功能
const getLicensedEntityNavSections = (_t: ReturnType<typeof useI18n>['t']): NavSectionConfig[] => [
  {
    title: '项目协作',
    items: [
      { href: '/intermediary/workbench', label: '工作台', icon: LayoutDashboard },
      { href: '/intermediary/projects', label: '项目协作', icon: Briefcase, phase1: true },
    ],
  },
  {
    title: '运营执行',
    items: [
      { href: '/intermediary/operations/operations-dashboard', label: '运营数据仪表', icon: BarChart3 },
      { href: '/intermediary/operations/fundraising-wallets', label: '项目管理', icon: Wallet, phase1: true },
      { href: '/intermediary/operations/whitelist', label: '白名单管理', icon: Snowflake, phase1: true },
      { href: '/intermediary/operations/investors', label: '投资者管理', icon: Users, phase1: true },
      { href: '/intermediary/operations/communications', label: '投资者沟通', icon: Megaphone },
      { href: '/intermediary/operations/compliance-reminders', label: '合规提醒', icon: CalendarClock },
      { href: '/intermediary/operations/batch', label: '批量操作', icon: ListChecks },
      { href: '/intermediary/operations/risk-alerts', label: '风险预警', icon: AlertTriangle },
      { href: '/intermediary/operations/token-economics', label: '代币经济学', icon: Coins },
      { href: '/intermediary/operations/dao-governance', label: 'DAO治理', icon: Vote },
      { href: '/intermediary/operations/cross-chain', label: '跨链部署', icon: Globe },
    ],
  },
  {
    title: '资料归档',
    items: [
      { href: '/intermediary/files', label: '资料交付', icon: FolderOpen },
      { href: '/intermediary/e-signature', label: '电子签章', icon: PenTool },
      { href: '/intermediary/revenue', label: '收入统计', icon: DollarSign },
      { href: '/intermediary/profile', label: '我的资料', icon: FileText },
    ],
  },
];

const getFundSecretaryNavSections = (_t: ReturnType<typeof useI18n>['t']): NavSectionConfig[] => [
  {
    title: '秘书总览',
    items: [
      { href: '/intermediary/workbench', label: '工作台', icon: LayoutDashboard },
      { href: '/intermediary/secretary-ops', label: '基金秘书总览', icon: ClipboardList, phase1: true },
      { href: '/intermediary/projects', label: '项目全景', icon: Briefcase, phase1: true },
    ],
  },
  {
    title: '治理与归档',
    items: [
      { href: '/intermediary/files', label: '会议与档案', icon: FolderOpen },
      { href: '/intermediary/e-signature', label: '决议签章', icon: PenTool },
      { href: '/intermediary/knowledge-base', label: '法规知识库', icon: BookOpen },
    ],
  },
];

const INTERMEDIARY_ROLE_LINK_META: Record<IntermediaryType, { slug: string; label: string; shortLabel: string }> = {
  licensed_entity: { slug: 'licensed-broker', label: '持牌券商', shortLabel: '券商' },
  law_firm: { slug: 'law-firm', label: '律师事务所', shortLabel: '律所' },
  accounting_firm: { slug: 'accounting-firm', label: '会计事务所', shortLabel: '会计' },
  security_audit_firm: { slug: 'security-audit', label: '技术审计机构', shortLabel: '技审' },
  fund_secretary: { slug: 'fund-secretary', label: '基金秘书', shortLabel: '秘书' },
};

const ROLE_BY_INTERMEDIARY_SLUG: Record<string, DemoRole> = {
  'licensed-broker': 'intermediary_licensed',
  'law-firm': 'intermediary_law',
  'accounting-firm': 'intermediary_accounting',
  'security-audit': 'intermediary_security',
  'fund-secretary': 'intermediary_secretary',
};

const DEMO_INTERMEDIARY_EMAIL_BY_ROLE: Partial<Record<DemoRole, string>> = {
  intermediary_licensed: 'ops@hkvasp.com',
  intermediary_law: 'partner@globallaw.com',
  intermediary_accounting: 'audit@kpmg.com',
  intermediary_security: 'security@securechain.io',
  intermediary_secretary: 'secretary@victoriafund.hk',
};

function getIntermediaryRoleMeta(role: DemoRole | null) {
  const type = getIntermediaryType(role) || 'accounting_firm';
  return INTERMEDIARY_ROLE_LINK_META[type];
}

function withIntermediaryRoleParam(href: string, role: DemoRole | null) {
  if (!href.startsWith('/intermediary')) return href;
  const [path, query = ''] = href.split('?');
  const params = new URLSearchParams(query);
  params.set('role', getIntermediaryRoleMeta(role).slug);
  const nextQuery = params.toString();
  return nextQuery ? `${path}?${nextQuery}` : path;
}

const getAdminNavSections = (_t: ReturnType<typeof useI18n>['t']): NavSectionConfig[] => [
  {
    title: '总览与资产',
    items: [
      { href: '/admin', label: '管理总览', icon: LayoutDashboard },
      { href: '/admin/dashboard', label: '数据分析台', icon: BarChart3 },
      { href: '/admin/assets', label: '资产中心', icon: Building2, phase1: true },
      { href: '/admin/reviews', label: '审核工作台', icon: ClipboardCheck },
    ],
  },
  {
    title: '准入审核',
    items: [
      { href: '/admin/kyc', label: '合格投资者审核', icon: Shield, phase1: true },
      { href: '/admin/issuers', label: '发行方审核', icon: Landmark, phase1: true },
      { href: '/admin/intermediaries', label: '中介机构审核', icon: Scale, phase1: true },
      { href: '/admin/approval-flow', label: '审批流程', icon: GitBranch },
      { href: '/admin/ai-review', label: 'AI辅助审核', icon: Sparkles },
    ],
  },
  {
    title: '合规与风控',
    items: [
      { href: '/admin/compliance', label: '合规数据中心', icon: FileCheck },
      { href: '/admin/asset-attributes', label: '资产属性配置', icon: Layers, phase1: true },
      { href: '/admin/audit-log', label: '操作日志', icon: ScrollText },
      { href: '/admin/risk-alerts', label: '风险预警', icon: AlertTriangle },
      { href: '/admin/risk-rules', label: '风控规则', icon: ShieldAlert },
      { href: '/admin/regulatory-reports', label: '监管报告', icon: FileOutput },
      { href: '/admin/on-chain-monitor', label: '链上监控', icon: Activity },
    ],
  },
  {
    title: '平台运营',
    items: [
      { href: '/admin/users', label: '用户管理', icon: Users, phase1: true },
      { href: '/admin/admin-accounts', label: '管理员账户', icon: Shield },
      { href: '/admin/performance', label: '性能监控', icon: Gauge },
      { href: '/admin/health', label: '平台健康度', icon: Activity },
      { href: '/admin/api-gateway', label: 'API网关', icon: Key },
    ],
  },
];

interface NavItemProps {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive?: boolean;
  onClick?: (event?: React.MouseEvent<HTMLAnchorElement>) => void;
  collapsed?: boolean;
  hasPending?: boolean;
  phase1?: boolean;
}

function NavItem({ href, label, icon: Icon, isActive, onClick, collapsed, hasPending, phase1 }: NavItemProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        'relative flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-all duration-150',
        isActive
          ? 'bg-primary/10 text-primary'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        collapsed && 'justify-center px-2'
      )}
      title={collapsed ? label : undefined}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {!collapsed && (
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="truncate">{label}</span>
          {phase1 ? <PhaseGoalBadge>一期</PhaseGoalBadge> : null}
        </div>
      )}
      {hasPending && (
        <span
          aria-label={`${label}有待处理内容`}
          className={cn(
            'absolute h-2 w-2 rounded-full bg-red-500 ring-2 ring-card',
            collapsed ? 'right-2 top-2' : 'right-3 top-2.5'
          )}
        />
      )}
    </Link>
  );
}

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [issuerPendingCount, setIssuerPendingCount] = useState(0);
  const [intermediaryPendingCount, setIntermediaryPendingCount] = useState(0);
  const [currentIntermediaryEmail, setCurrentIntermediaryEmail] = useState<string | null>(() => getCurrentIntermediarySession()?.email || null);
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useI18n();
  const { user, isAuthenticated, logout } = useAuth();
  const { wallet, isWalletConnected, connectWallet, disconnectWallet, currentRole, demoModeEnabled, switchRole } = useDemoMode();
  const isIntermediaryPath = pathname.startsWith('/intermediary');
  const isBackendLayout = pathname.startsWith('/admin') || pathname.startsWith('/issuer') || isIntermediaryPath;
  const isIssuerPath = pathname.startsWith('/issuer');
  const isAdminPath = pathname.startsWith('/admin');

  const syncIntermediarySession = () => {
    setCurrentIntermediaryEmail(getCurrentIntermediarySession()?.email || null);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    syncIntermediarySession();
    window.addEventListener('storage', syncIntermediarySession);
    window.addEventListener('focus', syncIntermediarySession);
    return () => {
      window.removeEventListener('storage', syncIntermediarySession);
      window.removeEventListener('focus', syncIntermediarySession);
    };
  }, []);

  useEffect(() => {
    if (!isIntermediaryPath) return;
    syncIntermediarySession();
  }, [isIntermediaryPath, pathname, currentRole]);

  useEffect(() => {
    if (!isIntermediaryPath || !currentIntermediaryEmail) return;
    const intermediary = getIntermediaryByEmail(currentIntermediaryEmail);
    if (!intermediary) return;
    const expectedRole = mapIntermediaryTypeToDemoRole(intermediary.type);
    if (currentRole !== expectedRole) {
      switchRole(expectedRole);
    }
  }, [currentIntermediaryEmail, currentRole, isIntermediaryPath, switchRole]);

  // Determine layout type and navigation
  const isIssuerPendingActivation = Boolean(
    isIssuerPath &&
      user &&
      user.role === 'issuer' &&
      'approvalStatus' in user &&
      (user.approvalStatus === 'pending_kyb' || user.approvalStatus === 'kyb_pending_review'),
  );
  const effectiveIntermediaryEmail = isIntermediaryPath ? currentIntermediaryEmail || null : null;
  const intermediaryRecord = effectiveIntermediaryEmail ? getIntermediaryByEmail(effectiveIntermediaryEmail) : null;
  const effectiveIntermediaryRole = intermediaryRecord ? mapIntermediaryTypeToDemoRole(intermediaryRecord.type) : currentRole;
  const currentIntermediaryRoleMeta = isIntermediaryPath ? getIntermediaryRoleMeta(effectiveIntermediaryRole) : null;

  useEffect(() => {
    if (!isIntermediaryPath || typeof window === 'undefined') return;
    if (currentIntermediaryEmail && isCustomRegisteredIntermediary(currentIntermediaryEmail)) return;
    const queryRole = new URLSearchParams(window.location.search).get('role');
    const nextRole = queryRole ? ROLE_BY_INTERMEDIARY_SLUG[queryRole] : null;
    if (!nextRole) return;
    const nextEmail = DEMO_INTERMEDIARY_EMAIL_BY_ROLE[nextRole];
    if (nextEmail && currentIntermediaryEmail !== nextEmail) {
      saveCurrentIntermediarySession(nextEmail);
      syncIntermediarySession();
    }
    if (currentRole !== nextRole) {
      switchRole(nextRole);
    }
  }, [currentIntermediaryEmail, currentRole, isIntermediaryPath, pathname, switchRole]);

  useEffect(() => {
    if (!isIntermediaryPath || typeof window === 'undefined') return;
    const currentUrl = new URL(window.location.href);
    const currentRoleSlug = currentUrl.searchParams.get('role');
    if (
      currentRoleSlug &&
      ROLE_BY_INTERMEDIARY_SLUG[currentRoleSlug] &&
      (!currentIntermediaryEmail || !isCustomRegisteredIntermediary(currentIntermediaryEmail))
    ) {
      return;
    }
    if (!effectiveIntermediaryRole && currentRoleSlug && ROLE_BY_INTERMEDIARY_SLUG[currentRoleSlug]) return;
    const roleMeta = getIntermediaryRoleMeta(effectiveIntermediaryRole);
    if (currentUrl.searchParams.get('role') === roleMeta.slug) return;
    currentUrl.searchParams.set('role', roleMeta.slug);
    router.replace(`${currentUrl.pathname}${currentUrl.search}`, { scroll: false });
  }, [effectiveIntermediaryRole, isIntermediaryPath, pathname, router]);

  const backendIdentity = isIntermediaryPath
    ? intermediaryRecord
      ? {
          name: intermediaryRecord.contactPerson,
          email: intermediaryRecord.contactEmail,
        }
      : null
    : isAuthenticated && user
      ? {
          name: user.name,
          email: user.email,
        }
      : null;
  const isIntermediaryPendingActivation = Boolean(
    isIntermediaryPath && intermediaryRecord && (intermediaryRecord.status === 'pending' || intermediaryRecord.status === 'rejected'),
  );
  const activationPendingReview = Boolean(
    (isIssuerPendingActivation && user && 'approvalStatus' in user && user.approvalStatus === 'kyb_pending_review') ||
      (
        isIntermediaryPendingActivation &&
        intermediaryRecord?.status === 'pending' &&
        hasCompletedEnterpriseOnboarding('intermediary', effectiveIntermediaryEmail || '')
      ),
  );
  const shouldGatePortalActions = isIssuerPendingActivation || isIntermediaryPendingActivation;
  const activationGuardMessage = isIssuerPendingActivation
    ? '当前发行方账户为待生效状态，请先补齐企业证照、公司授权书、被授权人身份证并等待管理员审核通过。'
    : '当前机构账户为待生效状态，请先补齐企业证照、公司授权书、被授权人身份证并等待管理员审核通过。';

  const getNavSections = (): NavSectionConfig[] => {
    if (isAdminPath) return getAdminNavSections(t);
    if (isIssuerPath) {
      return getIssuerNavSections(t);
    }
    if (isIntermediaryPath) {
      if (isLicensedIntermediary(currentRole)) return getLicensedEntityNavSections(t);
      if (isFundSecretary(currentRole)) return getFundSecretaryNavSections(t);
      return getIntermediaryNavSections(t);
    }
    return [{ title: undefined, items: getInvestorNavItems(t) }];
  };

  const navSections = getNavSections();
  const navItems = navSections.flatMap((section) => section.items);
  const canShowPendingDots = isAuthenticated || demoModeEnabled;
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const refreshPending = () => {
      setIssuerPendingCount(getReviewFeedbacksForAudience('issuer').length);

      if (isIntermediaryPath) {
        const roleType = isLicensedIntermediary(currentRole)
          ? 'licensed_entity'
          : isFundSecretary(currentRole)
            ? 'fund_secretary'
          : currentRole === 'intermediary_law'
            ? 'law_firm'
            : currentRole === 'intermediary_security'
              ? 'security_audit_firm'
              : 'accounting_firm';
        const pendingAssignments = getStoredIssuerTaskAssignments().filter(
          (assignment) => assignment.intermediaryType === roleType && assignment.status !== 'completed',
        ).length;
        setIntermediaryPendingCount(pendingAssignments + getReviewFeedbacksForAudience(roleType).length);
      } else {
        setIntermediaryPendingCount(0);
      }
    };

    refreshPending();
    window.addEventListener('storage', refreshPending);
    return () => window.removeEventListener('storage', refreshPending);
  }, [currentRole, isIntermediaryPath]);

  const pendingNavHrefs = useMemo(() => {
    if (!canShowPendingDots) return new Set<string>();

    if (isAdminPath) {
      return new Set([
        '/admin/reviews',
        '/admin/assets',
        '/admin/kyc',
        '/admin/issuers',
        '/admin/intermediaries',
        '/admin/risk-alerts',
        '/admin/ai-review',
      ]);
    }

    if (isIntermediaryPath) {
      const base = new Set<string>();
      if (intermediaryPendingCount > 0) {
        base.add('/intermediary/workbench');
        base.add('/intermediary/projects');
        base.add('/intermediary/files');
      }
      if (isFundSecretary(currentRole)) {
        base.add('/intermediary/secretary-ops');
        base.add('/intermediary/files');
      }
      if (isLicensedIntermediary(currentRole)) {
        base.add('/intermediary/operations/operations-dashboard');
        base.add('/intermediary/operations/fundraising-wallets');
        base.add('/intermediary/operations/investors');
        base.add('/intermediary/operations/compliance-reminders');
        base.add('/intermediary/operations/risk-alerts');
      }
      return base;
    }

    if (isIssuerPath) {
      const base = new Set<string>();
      if (issuerPendingCount > 0) {
        base.add('/issuer');
        base.add('/issuer/assets');
        base.add('/issuer/intermediaries');
      }
      return base;
    }

    return new Set<string>();
  }, [canShowPendingDots, currentRole, intermediaryPendingCount, isAdminPath, isIntermediaryPath, isIssuerPath, issuerPendingCount]);

  // Get section title for sidebar layout
  const getSectionTitle = () => {
    if (isAdminPath) return '管理后台';
    if (isIssuerPath) return '发行方门户';
    if (isIntermediaryPath || isAnyIntermediary(currentRole)) return '中介机构';
    return '发行方门户';
  };

  const handleLogout = () => {
    clearCurrentIntermediarySession();
    logout();
    router.push('/');
  };

  const openActivationDialog = () => {
    if (!shouldGatePortalActions) return;
    const redirect = encodeURIComponent(pathname);
    let nextHref = '';
    if (isIssuerPendingActivation) {
      nextHref = `/auth/issuer/onboarding?redirect=${redirect}`;
    }
    if (!nextHref && isIntermediaryPendingActivation) {
      const email = encodeURIComponent(effectiveIntermediaryEmail || '');
      const role = encodeURIComponent(currentRole || 'intermediary_licensed');
      nextHref = `/auth/intermediary/onboarding?email=${email}&role=${role}&redirect=${redirect}`;
    }
    if (!nextHref) return;
    if (typeof window !== 'undefined') {
      window.location.href = nextHref;
    } else {
      router.push(nextHref);
    }
  };

  const getUserInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  // ────────────────────────────────────────────
  // Sidebar Layout (Issuer / Admin)
  // ────────────────────────────────────────────
  if (isBackendLayout) {
    return (
      <div className="min-h-screen bg-background flex">
        {/* Sidebar */}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-40 flex flex-col bg-card border-r border-border transition-all duration-200',
            sidebarCollapsed ? 'w-[68px]' : 'w-[240px]',
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          )}
        >
          {/* Sidebar Header: Logo */}
          <div className={cn(
            'flex items-center h-16 px-4 border-b border-border shrink-0',
            sidebarCollapsed ? 'justify-center' : 'gap-3'
          )}>
            <div className="h-8 w-8 bg-primary rounded-lg flex items-center justify-center shrink-0">
              <Layers className="h-5 w-5 text-primary-foreground" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="font-bold text-sm text-foreground truncate">RWA 平台</p>
                <p className="text-xs text-muted-foreground truncate">{getSectionTitle()}</p>
              </div>
            )}
          </div>

          {/* Sidebar Navigation */}
          <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-4">
            {navSections.map((section, index) => (
              <div key={`${section.title || 'section'}-${index}`} className="space-y-1">
                {!sidebarCollapsed && section.title && (
                  <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/80">
                    {section.title}
                  </p>
                )}
                {section.items.map((item) => (
                  <NavItem
                    key={item.href}
                    href={isIntermediaryPath ? withIntermediaryRoleParam(item.href, effectiveIntermediaryRole) : item.href}
                    label={item.label}
                    icon={item.icon}
                    isActive={pathname === item.href || (item.href !== '/issuer' && item.href !== '/admin' && pathname.startsWith(item.href + '/'))}
                    onClick={(event) => {
                      if (shouldGatePortalActions) {
                        event?.preventDefault();
                        openActivationDialog();
                        return;
                      }
                      setMobileMenuOpen(false);
                    }}
                    collapsed={sidebarCollapsed}
                    hasPending={pendingNavHrefs.has(item.href)}
                    phase1={item.phase1}
                  />
                ))}
              </div>
            ))}
          </nav>

          {/* Sidebar Footer: User + Collapse Toggle */}
          <div className="border-t border-border p-3 space-y-2 shrink-0">
            {/* Demo Mode Indicator */}
            {demoModeEnabled && !isAuthenticated && currentRole && (
              <div className={cn(
                'flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary/5',
                sidebarCollapsed && 'justify-center px-2'
              )}>
                <Badge variant="secondary" className="text-xs gap-1 bg-primary/10 text-primary shrink-0">
                  {DEMO_ROLE_CONFIGS.find(r => r.key === currentRole)?.icon}
                </Badge>
                {!sidebarCollapsed && (
                  <span className="text-xs text-muted-foreground truncate">
                    {DEMO_ROLE_CONFIGS.find(r => r.key === currentRole)?.label}
                  </span>
                )}
              </div>
            )}

            {currentIntermediaryRoleMeta && (
              <div
                className={cn(
                  'flex items-center gap-2 rounded-lg border border-primary/15 bg-primary/5 px-3 py-2',
                  sidebarCollapsed && 'justify-center px-2',
                )}
                title={`当前中介角色：${currentIntermediaryRoleMeta.label} · role=${currentIntermediaryRoleMeta.slug}`}
              >
                <Badge variant="outline" className="shrink-0 border-primary/20 bg-background text-[10px] text-primary">
                  {currentIntermediaryRoleMeta.shortLabel}
                </Badge>
                {!sidebarCollapsed && (
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">当前角色：{currentIntermediaryRoleMeta.label}</p>
                    <p className="truncate text-[11px] text-muted-foreground">role={currentIntermediaryRoleMeta.slug}</p>
                  </div>
                )}
              </div>
            )}

            {/* Wallet Indicator */}
            {demoModeEnabled && !isAuthenticated && (
              <div className={cn('flex', sidebarCollapsed ? 'justify-center' : '')}>
                {isWalletConnected && wallet ? (
                  <button
                    onClick={disconnectWallet}
                    className={cn(
                      'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition-colors',
                      sidebarCollapsed && 'px-1.5'
                    )}
                    title={wallet.address}
                  >
                    <div className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                    {!sidebarCollapsed && (
                      <span className="text-xs font-mono text-emerald-700 truncate">{wallet.address}</span>
                    )}
                  </button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={connectWallet}
                    className={cn('gap-1.5 text-xs border-dashed', sidebarCollapsed && 'px-2')}
                    title="连接钱包"
                  >
                    <Wallet className="h-3.5 w-3.5 shrink-0" />
                    {!sidebarCollapsed && '连接钱包'}
                  </Button>
                )}
              </div>
            )}

            {/* User Info */}
            {backendIdentity ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className={cn(
                    'flex items-center gap-3 w-full px-3 py-2 rounded-lg hover:bg-muted transition-colors',
                    sidebarCollapsed && 'justify-center px-2'
                  )}>
                    <Avatar className="h-8 w-8 shrink-0">
                      <AvatarImage src="" />
                      <AvatarFallback className="bg-primary/10 text-primary text-xs">
                        {getUserInitials(backendIdentity.name || '机构用户')}
                      </AvatarFallback>
                    </Avatar>
                    {!sidebarCollapsed && (
                      <div className="min-w-0 text-left flex-1">
                        <p className="text-sm font-medium text-foreground truncate">
                          {backendIdentity.name}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {backendIdentity.email}
                        </p>
                      </div>
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
                  <DropdownMenuLabel>{backendIdentity.name || '当前账户'}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href={isIntermediaryPath ? withIntermediaryRoleParam('/intermediary/profile', effectiveIntermediaryRole) : isIssuerPath ? '/issuer/settings' : isAdminPath ? '/admin/profile' : '/investor/settings'}>
                      <Settings className="mr-2 h-4 w-4" />个人资料
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem className="text-red-600 cursor-pointer" onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />退出登录
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : !demoModeEnabled || isIntermediaryPath || isIssuerPath ? (
              <div className={cn('flex gap-2', sidebarCollapsed && 'flex-col')}>
                <Link href={isIntermediaryPath ? '/auth/intermediary/login' : isIssuerPath ? '/auth/issuer/login' : '/admin/login'} className="flex-1">
                  <Button variant="outline" size="sm" className={cn('w-full gap-1.5 text-xs', sidebarCollapsed && 'px-2')}>
                    <LogIn className="h-3.5 w-3.5" />
                    {!sidebarCollapsed && '登录'}
                  </Button>
                </Link>
                {!sidebarCollapsed && (isIssuerPath || isIntermediaryPath) && (
                  <Link href={isIntermediaryPath ? '/auth/intermediary/register' : '/auth/issuer/register'} className="flex-1">
                    <Button size="sm" className="w-full gap-1.5 text-xs">
                      <UserPlus className="h-3.5 w-3.5" />注册
                    </Button>
                  </Link>
                )}
              </div>
            ) : null}

            {/* Collapse Toggle (desktop only) */}
            <Button
              variant="ghost"
              size="icon"
              className="hidden lg:flex w-full h-8"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            >
              <ChevronLeft className={cn('h-4 w-4 transition-transform', sidebarCollapsed && 'rotate-180')} />
            </Button>
          </div>
        </aside>

        {/* Mobile Sidebar Overlay */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/50 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Main Area */}
        <div className={cn(
          'flex-1 flex flex-col min-h-screen transition-all duration-200',
          sidebarCollapsed ? 'lg:ml-[68px]' : 'lg:ml-[240px]'
        )}>
          {/* Top Bar */}
          <header className="sticky top-0 z-20 bg-card border-b border-border h-14 flex items-center px-4 sm:px-6 gap-4">
            {/* Mobile Menu Button */}
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden shrink-0"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>

            {/* Page Title / Breadcrumb */}
            <div className="flex-1 min-w-0">
              <h1 className="text-base font-semibold text-foreground truncate">
                {navItems.find(i => pathname === i.href || pathname.startsWith(i.href + '/'))?.label || '仪表盘'}
              </h1>
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-3 shrink-0">
              {/* Search */}
              <div className="hidden md:flex items-center">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="搜索..."
                    className="pl-9 pr-4 py-1.5 text-sm bg-muted border-0 rounded-lg focus:ring-2 focus:ring-primary/30 focus:bg-card w-52 transition-all"
                  />
                </div>
              </div>

              <LanguageSwitcher />

              {/* Notifications */}
              <NotificationCenter />
              <ThemeToggle />
            </div>
          </header>

          {/* Content */}
          <main className="flex-1 p-4 sm:p-6">
            {shouldGatePortalActions && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  <CircleAlert className="h-4 w-4 mt-0.5" />
                  <span>{activationGuardMessage}</span>
                </div>
                {!activationPendingReview && (
                  <Button size="sm" variant="outline" className="border-amber-300 text-amber-800 hover:bg-amber-100" onClick={openActivationDialog}>
                    上传证照
                  </Button>
                )}
              </div>
            )}
            {children}
          </main>
        </div>
      </div>
    );
  }

  // ────────────────────────────────────────────
  // Top Navigation Layout (Investor / Public)
  // ────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-50 bg-card border-b border-border shadow-sm">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            {/* Logo & Brand */}
            <div className="flex items-center gap-8">
              <Link href={isAuthenticated ? "/investor" : "/investor/assets"} className="flex items-center gap-2">
                <div className="h-8 w-8 bg-primary rounded-lg flex items-center justify-center">
                  <Layers className="h-5 w-5 text-primary-foreground" />
                </div>
                <span className="font-bold text-lg text-foreground">Starrysea</span>
              </Link>

              {/* Desktop Navigation */}
              <nav className="hidden md:flex items-center gap-1">
                {navItems.map((item) => {
                  if (!isAuthenticated && item.href === '/investor') {
                    return null;
                  }
                  return (
                    <NavItem
                      key={item.href}
                      href={item.href}
                      label={item.label}
                      icon={item.icon}
                      isActive={pathname === item.href || pathname.startsWith(item.href + '/')}
                    />
                  );
                })}
              </nav>
            </div>

            {/* Right Side Actions */}
            <div className="flex items-center gap-3">
              {/* Search */}
              <div className="hidden lg:flex items-center">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder={t.common.search + '...'}
                    className="pl-9 pr-4 py-2 text-sm bg-muted border-0 rounded-lg focus:ring-2 focus:ring-primary/30 focus:bg-card w-64 transition-all"
                  />
                </div>
              </div>

              <LanguageSwitcher />

              {/* Auth Section */}
              {isAuthenticated && user ? (
                <>
                  <NotificationCenter />
              <ThemeToggle />

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="flex items-center gap-2 px-2">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src="" />
                          <AvatarFallback className="bg-primary/10 text-primary">
                            {getUserInitials(user.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="hidden lg:block text-left">
                          <p className="text-sm font-medium text-foreground">{user.name}</p>
                          <div className="flex items-center gap-1">
                            {user.kycStatus && user.kycStatus.includes('verified') ? (
                              <Badge variant="secondary" className="text-xs bg-emerald-100 text-emerald-700">已认证</Badge>
                            ) : (
                              <Badge variant="secondary" className="text-xs bg-amber-100 text-amber-700">待认证</Badge>
                            )}
                          </div>
                        </div>
                        <ChevronDown className="h-4 w-4 text-muted-foreground hidden lg:block" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuLabel>
                        <div className="flex flex-col">
                          <span>{user.name}</span>
                          <span className="text-xs font-normal text-muted-foreground">{user.email}</span>
                        </div>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild>
                        <Link href="/investor/portfolio"><Wallet className="mr-2 h-4 w-4" />{t.common.portfolio}</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/investor/settings"><User className="mr-2 h-4 w-4" />个人资料</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/investor/settings"><Settings className="mr-2 h-4 w-4" />{t.common.settings}</Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-red-600 cursor-pointer" onClick={handleLogout}>
                        <LogOut className="mr-2 h-4 w-4" />退出登录
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <Link href="/auth/investor/login">
                    <Button variant="ghost" size="sm" className="gap-2">
                      <LogIn className="h-4 w-4" />
                      <span className="hidden sm:inline">登录</span>
                    </Button>
                  </Link>
                  <Link href="/auth/investor/register">
                    <Button size="sm" className="gap-2">
                      <UserPlus className="h-4 w-4" />
                      <span className="hidden sm:inline">注册</span>
                    </Button>
                  </Link>
                </div>
              )}

              {/* Mobile Menu Button */}
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </Button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-border bg-card px-4 py-3">
            <nav className="flex flex-col gap-1">
              {navItems.map((item) => {
                if (!isAuthenticated && item.href === '/investor') {
                  return null;
                }
                return (
                  <NavItem
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    icon={item.icon}
                    isActive={pathname === item.href}
                    onClick={(event) => {
                      if (shouldGatePortalActions) {
                        event?.preventDefault();
                        openActivationDialog();
                        return;
                      }
                      setMobileMenuOpen(false);
                    }}
                  />
                );
              })}
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 py-6">
        <div className="px-4 sm:px-6 lg:px-8">
          {shouldGatePortalActions && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <CircleAlert className="h-4 w-4 mt-0.5" />
                <span>{activationGuardMessage}</span>
              </div>
              {!activationPendingReview && (
                <Button size="sm" variant="outline" className="border-amber-300 text-amber-800 hover:bg-amber-100" onClick={openActivationDialog}>
                  上传证照
                </Button>
              )}
            </div>
          )}
          <div className="relative">
            {children}
            {shouldGatePortalActions && !activationPendingReview && (
              <button
                type="button"
                onClick={openActivationDialog}
                className="absolute inset-0 z-20 rounded-xl bg-white/55 backdrop-blur-[1px] text-left"
                aria-label="补齐企业材料后使用后台功能"
              >
                <div className="pointer-events-none flex h-full items-center justify-center p-6">
                  <div className="max-w-md rounded-xl border border-amber-200 bg-white p-5 shadow-lg">
                    <p className="text-sm font-semibold text-amber-900">当前账户尚未生效</p>
                    <p className="mt-2 text-sm text-amber-800">
                      请先补齐企业证照、公司授权书、被授权人身份证。提交后等待管理员审核，审核通过后即可使用后台功能。
                    </p>
                    <div className="mt-3 inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs text-amber-700">
                      点击任意功能区将再次引导补齐材料
                    </div>
                  </div>
                </div>
              </button>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card mt-auto">
        <div className="px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              © 2026 RWA Asset Platform. All rights reserved.
            </p>
            <div className="flex items-center gap-6">
              <Link href="/terms" className="text-sm text-muted-foreground hover:text-foreground">Terms</Link>
              <Link href="/privacy" className="text-sm text-muted-foreground hover:text-foreground">Privacy</Link>
              <Link href="/compliance" className="text-sm text-muted-foreground hover:text-foreground">Compliance</Link>
            </div>
          </div>
        </div>
      </footer>

      {shouldGatePortalActions && activationPendingReview && typeof window !== 'undefined'
        ? createPortal(
            <div className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-4">
              <div className="w-full max-w-md rounded-xl border border-amber-300 bg-white p-5 shadow-2xl">
                <div className="flex items-start gap-3">
                  <CircleAlert className="h-5 w-5 text-amber-600 mt-0.5" />
                  <div className="space-y-2">
                    <p className="text-base font-semibold text-amber-900">账户待后台审核</p>
                    <p className="text-sm text-amber-800">您已提交企业证照，请等待管理员审核通过后再使用后台功能。</p>
                  </div>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
