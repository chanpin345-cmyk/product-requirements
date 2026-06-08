'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Users,
  Building2,
  Shield,
  DollarSign,
  BarChart3,
  Clock,
  CheckCircle2,
  Globe,
  Lock,
  Activity,
  Layers,
  TrendingUp,
  ChevronRight,
  FileText,
  LogIn,
  UserPlus,
  Mail,
  Phone,
  MapPin,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useAuth } from '@/contexts/auth-context';
import { INTERMEDIARY_TYPE_CONFIG, getAllApprovedIntermediaries, IntermediaryType } from '@/lib/intermediary-utils';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';

const heroHighlights = [
  { step: '01', label: '一期闭环目标', value: '发行 → 审核 → 代币化 → 上线 → 申购', caption: '核心演示主线', tone: 'from-blue-400/20 via-blue-300/10 to-transparent', accent: 'text-cyan-100' },
  { step: '02', label: '覆盖门户', value: '投资者 / 发行方 / 中介机构 / 管理后台', caption: '四端统一协作', tone: 'from-violet-400/20 via-violet-300/10 to-transparent', accent: 'text-violet-100' },
  { step: '03', label: '准入机制', value: '登录校验 + 合格投资者认证 + 申购流转', caption: '申购前置校验', tone: 'from-emerald-400/20 via-emerald-300/10 to-transparent', accent: 'text-emerald-100' },
];

const platformMetricCards = [
  {
    label: '管理资产总额',
    value: '$287.5M',
    icon: DollarSign,
    accent: 'text-blue-300',
    bg: 'bg-blue-500/10',
    trend: '+18.4%',
    status: '本月新增 6 个项目',
    bars: ['52%', '68%', '74%', '90%', '84%'],
  },
  {
    label: '注册投资者',
    value: '12,847',
    icon: Users,
    accent: 'text-cyan-300',
    bg: 'bg-cyan-500/10',
    trend: '+9.2%',
    status: '合格投资者占比 38%',
    bars: ['38%', '56%', '49%', '72%', '78%'],
  },
  {
    label: '活跃发行方',
    value: '23',
    icon: Building2,
    accent: 'text-emerald-300',
    bg: 'bg-emerald-500/10',
    trend: '+3',
    status: '本周新增 2 个发行申请',
    bars: ['28%', '42%', '64%', '58%', '80%'],
  },
  {
    label: 'RWA 资产',
    value: '45',
    icon: BarChart3,
    accent: 'text-violet-300',
    bg: 'bg-violet-500/10',
    trend: '7 条链上同步',
    status: '待上线资产 5 个',
    bars: ['36%', '48%', '66%', '74%', '88%'],
  },
] as const;

const portalSignals = {
  investor: {
    focus: '当前演示焦点',
    focusValue: '登录校验 / 合格投资者认证 / 申购闭环',
    stats: [
      { label: '可浏览资产', value: '45' },
      { label: '待认证步骤', value: '3' },
      { label: '最快路径', value: '2 min' },
    ],
  },
  issuer: {
    focus: '当前演示焦点',
    focusValue: '资产建档 / 中介协作 / 首发提审',
    stats: [
      { label: '待协作任务', value: '12' },
      { label: '在途项目', value: '8' },
      { label: '待复核资料', value: '27' },
    ],
  },
  intermediary: {
    focus: '当前演示焦点',
    focusValue: '任务接收 / 钱包录入 / 项目审核台',
    stats: [
      { label: '待办任务', value: '16' },
      { label: '代币化项目', value: '5' },
      { label: '待上传资料', value: '21' },
    ],
  },
  admin: {
    focus: '当前演示焦点',
    focusValue: '首发审核 / 代币化申请 / 上线审批',
    stats: [
      { label: '待首发审核', value: '6' },
      { label: '待上线审核', value: '4' },
      { label: '今日处理', value: '19' },
    ],
  },
} as const;

const phaseOnePillars = [
  {
    title: '发行协作主线',
    detail: '发行方提交资产资料、指派中介并汇总协作结果',
    accent: 'from-cyan-300/25 to-blue-400/5',
  },
  {
    title: 'RWA 代币化主线',
    detail: '持牌券商完成钱包维护、审核项目资料并发起代币化申请',
    accent: 'from-violet-300/25 to-indigo-400/5',
  },
  {
    title: '投资者申购主线',
    detail: '投资者登录、升级认证、查看产品并完成申购闭环',
    accent: 'from-emerald-300/25 to-teal-400/5',
  },
] as const;

// Chain Icon Component
const ChainIcon = ({ chain, size = 'h-4 w-4' }: { chain: string; size?: string }) => {
  if (chain === 'ethereum') {
    return (
      <svg className={size} viewBox="0 0 256 417" fill="none">
        <path fill="#8c8c8c" d="M127.961 0l-2.795 9.5v275.668l2.795 2.79 127.962-75.638z"/>
        <path fill="#d1d1d1" d="M127.962 0L0 212.32l127.962 75.639V154.158z"/>
      </svg>
    );
  }
  if (chain === 'polygon') {
    return (
      <svg className={size} viewBox="0 0 256 256" fill="none">
        <circle cx="128" cy="128" r="128" fill="#8247E5"/>
        <path d="M169.5 106.5l-36-20.8a6.5 6.5 0 00-6 0l-36 20.8a6.5 6.5 0 00-3.25 5.6v41.6a6.5 6.5 0 003.25 5.6l36 20.8a6.5 6.5 0 006 0l36-20.8a6.5 6.5 0 003.25-5.6v-41.6a6.5 6.5 0 00-3.25-5.6z" fill="#fff"/>
      </svg>
    );
  }
  if (chain === 'arbitrum') {
    return (
      <svg className={size} viewBox="0 0 256 256" fill="none">
        <circle cx="128" cy="128" r="128" fill="#28A0F0"/>
        <path fill="#fff" d="M128 80l-48 48 48 48 48-48-48-48zm48 36l-36 36-36-36 36-36 36 36z"/>
      </svg>
    );
  }
  if (chain === 'optimism') {
    return (
      <svg className={size} viewBox="0 0 256 256" fill="none">
        <circle cx="128" cy="128" r="128" fill="#FF0420"/>
        <circle cx="128" cy="128" r="40" fill="#fff"/>
      </svg>
    );
  }
  if (chain === 'base') {
    return (
      <svg className={size} viewBox="0 0 256 256" fill="none">
        <circle cx="128" cy="128" r="128" fill="#0052FF"/>
        <path fill="#fff" d="M168 108c-8 0-15 7-15 15s7 15 15 15c0 16-15 28-32 28h-16v-26h16c8 0 15-7 15-15s-7-17-15-17h-32v-16h48c16 0 30 12 30 28 0 8-4 16-14 16zm-80-16h16v58h-16v-58zm48 32h16v26h-16v-26z"/>
      </svg>
    );
  }
  return null;
};

export default function HomePage() {
  const { t } = useI18n();
  const { isAuthenticated } = useAuth();
  const [intermediaries, setIntermediaries] = useState<ReturnType<typeof getAllApprovedIntermediaries>>([]);
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    // Fetch intermediaries on client side only to avoid hydration mismatch
    setIntermediaries(getAllApprovedIntermediaries());
    setMounted(true);
  }, []);

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#ecf5ff_0%,#eef8ff_8%,#f7f5ff_22%,#ffffff_42%,#f6fbf8_68%,#f5f8ff_100%)] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/50 bg-white/78 shadow-[0_12px_40px_rgba(15,23,42,0.08)] backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#0f172a_0%,#1e3a8a_58%,#0f766e_100%)] text-white shadow-[0_14px_34px_rgba(30,64,175,0.18)]">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-900">Starrysea</p>
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.18em] text-blue-700">
                  Demo
                </span>
              </div>
              <p className="text-xs text-slate-500">RWA 资产发行平台</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 rounded-full border border-slate-200/70 bg-white/88 px-2 py-1.5 shadow-[0_8px_28px_rgba(15,23,42,0.08)] backdrop-blur md:flex">
            <a href="#portals" className="rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900">
              门户入口
            </a>
            <a href="#products" className="rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900">
              精选产品
            </a>
            <a href="#partners" className="rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900">
              中介生态
            </a>
            <a href="#contact" className="rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900">
              联系我们
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <a href="#contact" className="hidden sm:block">
              <Button variant="outline" className="border-slate-200 bg-white/90 text-slate-700 shadow-sm hover:bg-white">
                联系我们
              </Button>
            </a>
          </div>
        </div>
        <div className="border-t border-slate-100 bg-white/90 md:hidden">
          <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-2 sm:px-6">
            <a href="#portals" className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
              门户入口
            </a>
            <a href="#products" className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
              精选产品
            </a>
            <a href="#partners" className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
              中介生态
            </a>
            <a href="#contact" className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600">
              联系我们
            </a>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-slate-200/70 bg-[linear-gradient(135deg,#081225_0%,#10285b_28%,#124e78_55%,#15735f_100%)] text-white">
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.04)_0%,rgba(255,255,255,0)_24%,rgba(4,10,24,0.18)_100%)]" />
        <div className="absolute inset-0 opacity-[0.10]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.65) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.65) 1px, transparent 1px)', backgroundSize: '34px 34px' }} />
        <div className="relative mx-auto max-w-6xl px-4 py-14 text-center sm:px-6 lg:px-8 lg:py-24">
          <Badge variant="outline" className="mb-6 border-white/20 bg-white/10 px-4 py-1.5 text-sm text-white shadow-sm backdrop-blur">
            Starrysea 平台入口
          </Badge>
          <div className="mb-5 flex justify-center">
            <span className="inline-flex items-center rounded-full border border-cyan-300/25 bg-cyan-300/10 px-3 py-1 text-[11px] font-medium tracking-[0.22em] text-cyan-100 uppercase">
              Phase 1 Demo Scope
            </span>
          </div>
          <h1 className="mx-auto max-w-4xl text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Starrysea RWA 资产发行与投资门户
          </h1>
          <p className="mx-auto mt-5 max-w-3xl text-sm leading-7 text-blue-50/90 sm:text-lg">
            面向投资者、发行方、持牌券商、基金秘书及平台管理员，统一承接 RWA 资产发行、跨机构协作、RWA 代币化、投资者门户上线与申购闭环。
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/investor/assets">
              <Button className="h-11 rounded-xl border border-white/10 bg-[linear-gradient(135deg,#ffffff_0%,#dbeafe_22%,#a7f3d0_100%)] px-5 text-slate-900 shadow-[0_22px_48px_rgba(6,182,212,0.28)] hover:opacity-95">
                投资者浏览产品
              </Button>
            </Link>
            <Link href="/investor">
              <Button variant="outline" className="h-11 rounded-xl border-white/20 bg-white/10 px-5 text-white shadow-sm hover:bg-white/15">
                进入投资者门户
              </Button>
            </Link>
          </div>

          <div className="mt-8 grid gap-3 text-left sm:mt-10 sm:grid-cols-3">
            {heroHighlights.map((item) => (
              <div key={item.label} className="relative overflow-hidden rounded-2xl border border-white/12 bg-white/10 p-4 shadow-[0_18px_46px_rgba(2,6,23,0.18)] backdrop-blur-xl">
                <div className={`absolute inset-x-0 top-0 h-16 bg-gradient-to-r ${item.tone}`} />
                <div className="relative flex items-start justify-between gap-3">
                  <div>
                    <p className={`text-xs font-medium ${item.accent}`}>{item.label}</p>
                    <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-white/45">{item.caption}</p>
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-white/10 text-xs font-semibold text-white/90 shadow-sm">
                    {item.step}
                  </div>
                </div>
                <p className="mt-3 text-sm font-semibold leading-6 text-white">{item.value}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-2 lg:grid-cols-4">
            {platformMetricCards.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="relative overflow-hidden rounded-2xl border border-white/12 bg-white/12 p-4 text-left shadow-[0_18px_50px_rgba(2,6,23,0.18)] backdrop-blur-xl">
                  <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent" />
                  <div className="absolute -right-6 -top-8 h-20 w-20 rounded-full bg-white/10 blur-2xl" />
                  <div className="flex items-center justify-between">
                    <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.bg}`}>
                      <Icon className={`h-5 w-5 ${item.accent}`} />
                    </div>
                    <span className="text-[11px] text-white/55">演示数据</span>
                  </div>
                  <p className="mt-5 text-2xl font-semibold tracking-tight text-white">{item.value}</p>
                  <p className="mt-1 text-sm text-white/72">{item.label}</p>
                  <div className="mt-4 flex items-center justify-between text-[11px]">
                    <span className="rounded-full border border-white/12 bg-white/10 px-2 py-1 font-medium text-white/88">
                      {item.trend}
                    </span>
                    <span className="text-white/55">Live Signal</span>
                  </div>
                  <div className="mt-3 flex h-9 items-end gap-1.5">
                    {item.bars.map((height, index) => (
                      <div key={`${item.label}-${index}`} className="flex-1 rounded-full bg-white/8 p-[1px]">
                        <div
                          className="w-full rounded-full bg-[linear-gradient(180deg,rgba(255,255,255,0.92)_0%,rgba(125,211,252,0.72)_58%,rgba(16,185,129,0.78)_100%)]"
                          style={{ height }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 border-t border-white/10 pt-3 text-[11px] text-white/62">
                    {item.status}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Portal Selection */}
      <section id="portals" className="relative -mt-8 overflow-hidden bg-[linear-gradient(135deg,#e8f1ff_0%,#f5f8ff_30%,#fff8fb_66%,#f0fff9_100%)] py-16 scroll-mt-24 lg:py-18">
        <div className="absolute inset-0 opacity-70">
          <div className="absolute left-[-8%] top-8 h-48 w-48 rounded-full bg-blue-200/45 blur-3xl" />
          <div className="absolute right-[8%] top-10 h-56 w-56 rounded-full bg-violet-200/40 blur-3xl" />
          <div className="absolute bottom-10 left-[35%] h-52 w-52 rounded-full bg-emerald-200/35 blur-3xl" />
        </div>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative mb-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <Badge variant="outline" className="mb-4 border-slate-200/70 bg-white/80 px-4 py-1.5 text-sm text-slate-700 shadow-sm backdrop-blur">
                四端门户
              </Badge>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900">{t.landing.selectPortal}</h2>
              <p className="mt-2 max-w-2xl text-base text-slate-700">{t.landing.chooseRole}</p>
            </div>
            <Link
              href="/prd/platform-summary-prd"
              className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/80 px-4 py-2 text-sm font-medium text-slate-700 shadow-sm backdrop-blur transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
            >
              <FileText className="h-4 w-4" />
              平台汇总 PRD
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </Link>
          </div>

          <div className="relative grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {/* Investor Portal */}
            <div className="flex flex-col">
              <div className="group flex-1">
                <Card className="relative h-full overflow-hidden border border-blue-200/80 bg-[linear-gradient(180deg,#ffffff_0%,#eff6ff_100%)] shadow-[0_22px_52px_rgba(59,130,246,0.16)] transition-all duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-[0_28px_64px_rgba(37,99,235,0.22)]">
                  <div className="h-1 w-full bg-[linear-gradient(90deg,#2563eb_0%,#38bdf8_100%)]" />
                  <div className="absolute right-0 top-0 h-24 w-24 rounded-full bg-blue-200/30 blur-3xl" />
                  <CardHeader className="pb-3">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700">投资与申购</span>
                      <span className="rounded-full border border-blue-100 bg-white/80 px-2 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">Demo Flow</span>
                    </div>
                    <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#eff6ff_0%,#dbeafe_100%)] text-blue-700 shadow-sm transition-transform group-hover:scale-105">
                      <Users className="h-8 w-8 text-blue-700" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-[28px] leading-none">{t.investor.portal}</CardTitle>
                      <PhaseGoalBadge>一期</PhaseGoalBadge>
                    </div>
                    <CardDescription className="text-sm leading-6 text-slate-600">
                      {t.landing.investorDesc}
                    </CardDescription>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-full border border-blue-100 bg-white/75 px-2.5 py-1 text-[11px] text-slate-600">目标角色: 投资者</span>
                      <span className="rounded-full border border-blue-100 bg-white/75 px-2.5 py-1 text-[11px] text-slate-600">重点: 准入与申购</span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2.5 text-sm text-slate-600">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        {t.landing.assetDiscovery}
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        {t.landing.subscriptionRedemption}
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        {t.landing.dividendTracking}
                      </li>
                    </ul>
                    <div className="mt-5 rounded-2xl border border-blue-100/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.92)_0%,rgba(239,246,255,0.92)_100%)] p-3 shadow-sm">
                      <div className="mb-3 rounded-2xl border border-blue-100/80 bg-white/80 p-3">
                        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-blue-500">{portalSignals.investor.focus}</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">{portalSignals.investor.focusValue}</p>
                        <div className="mt-3 grid grid-cols-3 gap-2">
                          {portalSignals.investor.stats.map((item) => (
                            <div key={item.label} className="rounded-xl border border-blue-100 bg-blue-50/60 px-2.5 py-2">
                              <p className="text-[10px] text-slate-500">{item.label}</p>
                              <p className="mt-1 text-sm font-semibold text-slate-900">{item.value}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="mb-3 flex items-center justify-between border-b border-blue-100/80 pb-3">
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-blue-500">关键路径</p>
                          <p className="mt-1 text-sm font-semibold text-slate-800">浏览产品 {'→'} 登录/注册 {'→'} 合格认证 {'→'} 申购</p>
                        </div>
                        <div className="rounded-full border border-blue-100 bg-white px-2.5 py-1 text-[11px] text-slate-500">最快入口</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <PhaseGoalBadge>一期入口</PhaseGoalBadge>
                        <span className="rounded-full bg-white/85 px-2.5 py-1 text-[11px] text-slate-500 ring-1 ring-slate-200">浏览 + 认证 + 申购</span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-2.5">
                        <Link href="/auth/investor/login">
                          <Button variant="outline" className="h-10 w-full gap-2 rounded-xl border-blue-200 text-blue-700 hover:bg-blue-50">
                            <LogIn className="h-4 w-4" />
                            登录
                          </Button>
                        </Link>
                        <Link href="/auth/investor/register">
                          <Button className="h-10 w-full gap-2 rounded-xl bg-[linear-gradient(135deg,#1d4ed8_0%,#2563eb_52%,#06b6d4_100%)] text-white shadow-[0_14px_32px_rgba(37,99,235,0.24)] hover:opacity-95">
                            <UserPlus className="h-4 w-4" />
                            注册
                          </Button>
                        </Link>
                      </div>
                      <Link href={isAuthenticated ? "/investor" : "/investor/assets"} className="mt-4 inline-flex items-center text-sm font-medium text-blue-700 transition-colors group-hover:text-blue-800">
                          {t.landing.enterPortal}
                          <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </Link>
                      <div className="mt-4 border-t border-blue-100/80 pt-4">
                        <Link href="/prd/investor-prd" className="inline-flex items-center gap-1 text-xs font-medium text-blue-500 transition-colors hover:text-blue-700 hover:underline">
                          <FileText className="h-3 w-3" />
                          投资者门户 PRD 需求文档
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Issuer Portal */}
            <div className="flex flex-col">
              <div className="group flex-1">
                <Card className="relative h-full overflow-hidden border border-indigo-200/80 bg-[linear-gradient(180deg,#ffffff_0%,#f5f3ff_100%)] shadow-[0_22px_52px_rgba(99,102,241,0.16)] transition-all duration-300 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-[0_28px_64px_rgba(99,102,241,0.22)]">
                  <div className="h-1 w-full bg-[linear-gradient(90deg,#4f46e5_0%,#8b5cf6_100%)]" />
                  <div className="absolute right-0 top-0 h-24 w-24 rounded-full bg-indigo-200/30 blur-3xl" />
                  <CardHeader className="pb-3">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700">发行与协作</span>
                      <span className="rounded-full border border-indigo-100 bg-white/80 px-2 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">Demo Flow</span>
                    </div>
                    <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#eef2ff_0%,#e0e7ff_100%)] text-indigo-700 shadow-sm transition-transform group-hover:scale-105">
                      <Building2 className="h-8 w-8 text-indigo-700" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-[28px] leading-none">{t.issuer.portal}</CardTitle>
                      <PhaseGoalBadge>一期</PhaseGoalBadge>
                    </div>
                    <CardDescription className="text-sm leading-6 text-slate-600">
                      {t.landing.issuerDesc}
                    </CardDescription>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-full border border-indigo-100 bg-white/75 px-2.5 py-1 text-[11px] text-slate-600">目标角色: 发行方</span>
                      <span className="rounded-full border border-indigo-100 bg-white/75 px-2.5 py-1 text-[11px] text-slate-600">重点: 发行与协作</span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2.5 text-sm text-slate-600">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        {t.landing.assetIssuance}
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        {t.landing.investorRelations}
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        {t.landing.navManagement}
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        {t.landing.dividendDistribution}
                      </li>
                    </ul>
                    <div className="mt-5 rounded-2xl border border-indigo-100/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.92)_0%,rgba(245,243,255,0.92)_100%)] p-3 shadow-sm">
                      <div className="mb-3 rounded-2xl border border-indigo-100/80 bg-white/80 p-3">
                        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-indigo-500">{portalSignals.issuer.focus}</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">{portalSignals.issuer.focusValue}</p>
                        <div className="mt-3 grid grid-cols-3 gap-2">
                          {portalSignals.issuer.stats.map((item) => (
                            <div key={item.label} className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-2.5 py-2">
                              <p className="text-[10px] text-slate-500">{item.label}</p>
                              <p className="mt-1 text-sm font-semibold text-slate-900">{item.value}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="mb-3 flex items-center justify-between border-b border-indigo-100/80 pb-3">
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-indigo-500">关键路径</p>
                          <p className="mt-1 text-sm font-semibold text-slate-800">提交资产资料 {'→'} 指派中介 {'→'} 汇总审核 {'→'} 提交首发审核</p>
                        </div>
                        <div className="rounded-full border border-indigo-100 bg-white px-2.5 py-1 text-[11px] text-slate-500">协作中心</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <PhaseGoalBadge>一期入口</PhaseGoalBadge>
                        <span className="rounded-full bg-white/85 px-2.5 py-1 text-[11px] text-slate-500 ring-1 ring-slate-200">资产发行主线</span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-2.5">
                        <Link href="/auth/issuer/login">
                          <Button variant="outline" className="h-10 w-full gap-2 rounded-xl border-indigo-200 text-indigo-700 hover:bg-indigo-50">
                            <LogIn className="h-4 w-4" />
                            登录
                          </Button>
                        </Link>
                        <Link href="/auth/issuer/register">
                          <Button className="h-10 w-full gap-2 rounded-xl bg-[linear-gradient(135deg,#4338ca_0%,#4f46e5_55%,#7c3aed_100%)] text-white shadow-[0_14px_32px_rgba(99,102,241,0.24)] hover:opacity-95">
                            <UserPlus className="h-4 w-4" />
                            注册
                          </Button>
                        </Link>
                      </div>
                      <Link href="/issuer" className="mt-4 inline-flex items-center text-sm font-medium text-indigo-700 transition-colors group-hover:text-indigo-800">
                        {t.landing.enterPortal}
                        <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </Link>
                      <div className="mt-4 border-t border-indigo-100/80 pt-4">
                        <Link href="/prd/issuer-prd" className="inline-flex items-center gap-1 text-xs font-medium text-indigo-500 transition-colors hover:text-indigo-700 hover:underline">
                          <FileText className="h-3 w-3" />
                          发行方门户 PRD 需求文档
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Intermediary Portal */}
            <div className="flex flex-col">
              <div className="group flex-1">
                <Card className="relative h-full overflow-hidden border border-amber-200/80 bg-[linear-gradient(180deg,#ffffff_0%,#fff7ed_100%)] shadow-[0_22px_52px_rgba(245,158,11,0.16)] transition-all duration-300 hover:-translate-y-1 hover:border-amber-300 hover:shadow-[0_28px_64px_rgba(245,158,11,0.22)]">
                  <div className="h-1 w-full bg-[linear-gradient(90deg,#d97706_0%,#f59e0b_100%)]" />
                  <div className="absolute right-0 top-0 h-24 w-24 rounded-full bg-amber-200/30 blur-3xl" />
                  <CardHeader className="pb-3">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700">中介任务中心</span>
                      <span className="rounded-full border border-amber-100 bg-white/80 px-2 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">Demo Flow</span>
                    </div>
                    <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#fffbeb_0%,#fef3c7_100%)] text-amber-700 shadow-sm transition-transform group-hover:scale-105">
                      <Layers className="h-8 w-8 text-amber-700" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-[28px] leading-none">中介机构</CardTitle>
                      <PhaseGoalBadge>一期</PhaseGoalBadge>
                    </div>
                    <CardDescription className="text-sm leading-6 text-slate-600">
                      持牌券商、基金秘书及其他专业中介机构为 RWA 资产提供代币化、治理、审计与合规服务
                    </CardDescription>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-full border border-amber-100 bg-white/75 px-2.5 py-1 text-[11px] text-slate-600">目标角色: 中介机构</span>
                      <span className="rounded-full border border-amber-100 bg-white/75 px-2.5 py-1 text-[11px] text-slate-600">重点: 任务与交付</span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2.5 text-sm text-slate-600">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        法律意见书出具
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        审计报告编制
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        智能合约安全审计
                      </li>
                    </ul>
                    <div className="mt-5 rounded-2xl border border-amber-100/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.92)_0%,rgba(255,247,237,0.92)_100%)] p-3 shadow-sm">
                      <div className="mb-3 rounded-2xl border border-amber-100/80 bg-white/80 p-3">
                        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-amber-500">{portalSignals.intermediary.focus}</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">{portalSignals.intermediary.focusValue}</p>
                        <div className="mt-3 grid grid-cols-3 gap-2">
                          {portalSignals.intermediary.stats.map((item) => (
                            <div key={item.label} className="rounded-xl border border-amber-100 bg-amber-50/60 px-2.5 py-2">
                              <p className="text-[10px] text-slate-500">{item.label}</p>
                              <p className="mt-1 text-sm font-semibold text-slate-900">{item.value}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="mb-3 flex items-center justify-between border-b border-amber-100/80 pb-3">
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-amber-500">关键路径</p>
                          <p className="mt-1 text-sm font-semibold text-slate-800">接收任务 {'→'} 上传交付 {'→'} 待发行方复核 {'→'} 进入后续审核</p>
                        </div>
                        <div className="rounded-full border border-amber-100 bg-white px-2.5 py-1 text-[11px] text-slate-500">任务台</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <PhaseGoalBadge>一期入口</PhaseGoalBadge>
                        <span className="rounded-full bg-white/85 px-2.5 py-1 text-[11px] text-slate-500 ring-1 ring-slate-200">任务上传 + 审核协作</span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-2.5">
                        <Link href="/auth/intermediary/login">
                          <Button variant="outline" className="h-10 w-full gap-2 rounded-xl border-amber-200 text-amber-700 hover:bg-amber-50">
                            <LogIn className="h-4 w-4" />
                            登录
                          </Button>
                        </Link>
                        <Link href="/auth/intermediary/register">
                          <Button className="h-10 w-full gap-2 rounded-xl bg-[linear-gradient(135deg,#d97706_0%,#f59e0b_58%,#fbbf24_100%)] text-white shadow-[0_14px_32px_rgba(245,158,11,0.26)] hover:opacity-95">
                            <UserPlus className="h-4 w-4" />
                            注册
                          </Button>
                        </Link>
                      </div>
                      <Link href="/intermediary" className="mt-4 inline-flex items-center text-sm font-medium text-amber-700 transition-colors group-hover:text-amber-800">
                        进入中介机构门户
                        <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </Link>
                      <div className="mt-4 border-t border-amber-100/80 pt-4">
                        <Link href="/prd/intermediary-prd" className="inline-flex items-center gap-1 text-xs font-medium text-amber-500 transition-colors hover:text-amber-700 hover:underline">
                          <FileText className="h-3 w-3" />
                          中介机构 PRD 需求文档
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Admin Portal */}
            <div className="flex flex-col">
              <div className="group flex-1">
                <Card className="relative h-full overflow-hidden border border-emerald-200/80 bg-[linear-gradient(180deg,#ffffff_0%,#ecfdf5_100%)] shadow-[0_22px_52px_rgba(16,185,129,0.16)] transition-all duration-300 hover:-translate-y-1 hover:border-emerald-300 hover:shadow-[0_28px_64px_rgba(16,185,129,0.22)]">
                  <div className="h-1 w-full bg-[linear-gradient(90deg,#059669_0%,#14b8a6_100%)]" />
                  <div className="absolute right-0 top-0 h-24 w-24 rounded-full bg-emerald-200/30 blur-3xl" />
                  <CardHeader className="pb-3">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">平台审核中枢</span>
                      <span className="rounded-full border border-emerald-100 bg-white/80 px-2 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">Demo Flow</span>
                    </div>
                    <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#ecfdf5_0%,#d1fae5_100%)] text-emerald-700 shadow-sm transition-transform group-hover:scale-105">
                      <Shield className="h-8 w-8 text-emerald-700" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-[28px] leading-none">{t.admin.portal}</CardTitle>
                      <PhaseGoalBadge>一期</PhaseGoalBadge>
                    </div>
                    <CardDescription className="text-sm leading-6 text-slate-600">
                      {t.landing.adminDesc}
                    </CardDescription>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-full border border-emerald-100 bg-white/75 px-2.5 py-1 text-[11px] text-slate-600">目标角色: 管理后台</span>
                      <span className="rounded-full border border-emerald-100 bg-white/75 px-2.5 py-1 text-[11px] text-slate-600">重点: 首发与上线审核</span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2.5 text-sm text-slate-600">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        {t.admin.userManagement}
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        {t.landing.assetApproval}
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        {t.admin.kycCenter}
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                        {t.landing.platformAnalytics}
                      </li>
                    </ul>
                    <div className="mt-5 rounded-2xl border border-emerald-100/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.92)_0%,rgba(236,253,245,0.92)_100%)] p-3 shadow-sm">
                      <div className="mb-3 rounded-2xl border border-emerald-100/80 bg-white/80 p-3">
                        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-500">{portalSignals.admin.focus}</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">{portalSignals.admin.focusValue}</p>
                        <div className="mt-3 grid grid-cols-3 gap-2">
                          {portalSignals.admin.stats.map((item) => (
                            <div key={item.label} className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-2.5 py-2">
                              <p className="text-[10px] text-slate-500">{item.label}</p>
                              <p className="mt-1 text-sm font-semibold text-slate-900">{item.value}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="mb-3 flex items-center justify-between border-b border-emerald-100/80 pb-3">
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-500">关键路径</p>
                          <p className="mt-1 text-sm font-semibold text-slate-800">首发审核 {'→'} 代币化申请审核 {'→'} 上线审核</p>
                        </div>
                        <div className="rounded-full border border-emerald-100 bg-white px-2.5 py-1 text-[11px] text-slate-500">审核台</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <PhaseGoalBadge>一期入口</PhaseGoalBadge>
                        <span className="rounded-full bg-white/85 px-2.5 py-1 text-[11px] text-slate-500 ring-1 ring-slate-200">首发审核 + 上线审核</span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-2.5">
                        <Link href="/auth/admin/login">
                          <Button variant="outline" className="h-10 w-full gap-2 rounded-xl border-emerald-200 text-emerald-700 hover:bg-emerald-50">
                            <LogIn className="h-4 w-4" />
                            登录
                          </Button>
                        </Link>
                        <Link href="/auth/admin/register">
                          <Button className="h-10 w-full gap-2 rounded-xl bg-[linear-gradient(135deg,#059669_0%,#10b981_55%,#14b8a6_100%)] text-white shadow-[0_14px_32px_rgba(16,185,129,0.24)] hover:opacity-95">
                            <UserPlus className="h-4 w-4" />
                            注册
                          </Button>
                        </Link>
                      </div>
                      <Link href="/admin" className="mt-4 inline-flex items-center text-sm font-medium text-emerald-700 transition-colors group-hover:text-emerald-800">
                        {t.landing.enterPortal}
                        <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </Link>
                      <div className="mt-4 border-t border-emerald-100/80 pt-4">
                        <Link href="/prd/admin-prd" className="inline-flex items-center gap-1 text-xs font-medium text-emerald-500 transition-colors hover:text-emerald-700 hover:underline">
                          <FileText className="h-3 w-3" />
                          管理后台 PRD 需求文档
                        </Link>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Stats */}
      <section className="relative overflow-hidden border-y border-slate-200/40 bg-[linear-gradient(135deg,#050b18_0%,#172554_30%,#1d4ed8_62%,#0f766e_100%)] py-16 text-white">
        <div className="absolute inset-0 opacity-[0.08]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.65) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.65) 1px, transparent 1px)', backgroundSize: '36px 36px' }} />
        <div className="absolute left-[4%] top-10 h-52 w-52 rounded-full bg-cyan-300/18 blur-3xl" />
        <div className="absolute right-[8%] bottom-0 h-60 w-60 rounded-full bg-emerald-300/16 blur-3xl" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative mb-12 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <Badge variant="outline" className="border-white/20 bg-white/10 px-4 py-1.5 text-sm text-white">
                平台概览
              </Badge>
              <h2 className="mt-4 text-3xl font-bold text-white">{t.landing.platformOverview}</h2>
              <p className="mt-2 text-blue-50/80">{t.landing.realtimeStats}</p>
            </div>
            <div className="rounded-2xl border border-white/12 bg-white/10 px-4 py-3 text-sm text-white/80 shadow-sm backdrop-blur">
              当前首页重点展示一期协作闭环所需的关键经营信号与规模数据。
            </div>
          </div>

          <div className="relative grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {platformMetricCards.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="rounded-2xl border border-white/12 bg-white/10 p-5 shadow-[0_18px_50px_rgba(2,6,23,0.18)] backdrop-blur">
                  <div className="flex items-center justify-between">
                    <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${item.bg}`}>
                      <Icon className={`h-5 w-5 ${item.accent}`} />
                    </div>
                    <span className="text-[11px] text-white/50">演示数据</span>
                  </div>
                  <p className="mt-6 text-4xl font-semibold tracking-tight text-white">{item.value}</p>
                  <p className="mt-2 text-sm text-white/74">{item.label}</p>
                  <div className="mt-4 flex items-center justify-between text-[11px]">
                    <span className="rounded-full border border-white/12 bg-white/10 px-2 py-1 font-medium text-white/88">
                      {item.trend}
                    </span>
                    <span className="text-right text-white/55">{item.status}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="relative mt-6 grid gap-4 lg:grid-cols-3">
            {phaseOnePillars.map((item) => (
              <div key={item.title} className="overflow-hidden rounded-2xl border border-white/12 bg-white/10 shadow-[0_18px_50px_rgba(2,6,23,0.18)] backdrop-blur">
                <div className={`h-16 bg-gradient-to-r ${item.accent}`} />
                <div className="p-5">
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-2 text-sm leading-6 text-white/72">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Platform Advantages - Enhanced Section */}
      <section className="relative overflow-hidden bg-[linear-gradient(135deg,#0f172a_0%,#1e1b4b_38%,#1d4ed8_72%,#0f766e_100%)] py-20 text-white">
        <div className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.7) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.7) 1px, transparent 1px)', backgroundSize: '42px 42px' }} />
        <div className="absolute left-[-4%] top-12 h-56 w-56 rounded-full bg-cyan-300/25 blur-3xl" />
        <div className="absolute bottom-10 right-[8%] h-64 w-64 rounded-full bg-fuchsia-300/18 blur-3xl" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="relative mb-16 text-center">
            <Badge variant="outline" className="mb-4 border-white/20 bg-white/10 px-4 py-1.5 text-sm text-white backdrop-blur">
              为什么选择我们
            </Badge>
            <h2 className="mb-4 text-3xl font-bold text-white lg:text-4xl">
              专业、合规、透明的
              <span className="text-cyan-200"> RWA 投资平台</span>
            </h2>
            <p className="mx-auto max-w-2xl text-lg text-blue-50/82">
              我们致力于为投资者提供安全、高效的合规化 RWA 资产投资渠道
            </p>
          </div>

          {/* Advantages Grid - Larger Cards */}
          <div className="relative grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {/* Advantage 1 */}
            <div className="group rounded-2xl border border-white/12 bg-white/10 p-8 shadow-[0_18px_48px_rgba(2,6,23,0.18)] backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-cyan-300/50 hover:shadow-[0_24px_58px_rgba(34,211,238,0.18)]">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-300/15 transition-transform group-hover:scale-105">
                <Shield className="h-8 w-8 text-cyan-200" />
              </div>
              <h3 className="mb-3 text-xl font-bold text-white">{t.landing.ercCompliance}</h3>
              <p className="leading-relaxed text-white/76">
                {t.landing.ercComplianceDesc}
              </p>
              <div className="mt-4 border-t border-white/10 pt-4">
                <p className="text-sm font-medium text-cyan-100">合规代币化证券标准</p>
              </div>
            </div>

            {/* Advantage 2 */}
            <div className="group rounded-2xl border border-white/12 bg-white/10 p-8 shadow-[0_18px_48px_rgba(2,6,23,0.18)] backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-indigo-300/50 hover:shadow-[0_24px_58px_rgba(129,140,248,0.18)]">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-300/15 transition-transform group-hover:scale-105">
                <Globe className="h-8 w-8 text-indigo-200" />
              </div>
              <h3 className="mb-3 text-xl font-bold text-white">{t.landing.multiChain}</h3>
              <p className="leading-relaxed text-white/76">
                {t.landing.multiChainDesc}
              </p>
              <div className="mt-4 border-t border-white/10 pt-4">
                <p className="text-sm font-medium text-indigo-100">多链部署、跨链互通</p>
              </div>
            </div>

            {/* Advantage 3 */}
            <div className="group rounded-2xl border border-white/12 bg-white/10 p-8 shadow-[0_18px_48px_rgba(2,6,23,0.18)] backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-emerald-300/50 hover:shadow-[0_24px_58px_rgba(52,211,153,0.18)]">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-300/15 transition-transform group-hover:scale-105">
                <Lock className="h-8 w-8 text-emerald-200" />
              </div>
              <h3 className="mb-3 text-xl font-bold text-white">{t.landing.kycAml}</h3>
              <p className="leading-relaxed text-white/76">
                {t.landing.kycAmlDesc}
              </p>
              <div className="mt-4 border-t border-white/10 pt-4">
                <p className="text-sm font-medium text-emerald-100">严格的投资者认证体系</p>
              </div>
            </div>

            {/* Advantage 4 */}
            <div className="group rounded-2xl border border-white/12 bg-white/10 p-8 shadow-[0_18px_48px_rgba(2,6,23,0.18)] backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-amber-300/50 hover:shadow-[0_24px_58px_rgba(251,191,36,0.18)]">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-300/15 transition-transform group-hover:scale-105">
                <TrendingUp className="h-8 w-8 text-amber-200" />
              </div>
              <h3 className="mb-3 text-xl font-bold text-white">{t.landing.navOracle}</h3>
              <p className="leading-relaxed text-white/76">
                {t.landing.navOracleDesc}
              </p>
              <div className="mt-4 border-t border-white/10 pt-4">
                <p className="text-sm font-medium text-amber-100">实时净值、权威数据</p>
              </div>
            </div>

            {/* Advantage 5 */}
            <div className="group rounded-2xl border border-white/12 bg-white/10 p-8 shadow-[0_18px_48px_rgba(2,6,23,0.18)] backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-violet-300/50 hover:shadow-[0_24px_58px_rgba(167,139,250,0.18)]">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-300/15 transition-transform group-hover:scale-105">
                <Activity className="h-8 w-8 text-violet-200" />
              </div>
              <h3 className="mb-3 text-xl font-bold text-white">{t.landing.settlement}</h3>
              <p className="leading-relaxed text-white/76">
                {t.landing.settlementDesc}
              </p>
              <div className="mt-4 border-t border-white/10 pt-4">
                <p className="text-sm font-medium text-violet-100">T+0 结算、高效流转</p>
              </div>
            </div>

            {/* Advantage 6 */}
            <div className="group rounded-2xl border border-white/12 bg-white/10 p-8 shadow-[0_18px_48px_rgba(2,6,23,0.18)] backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-rose-300/50 hover:shadow-[0_24px_58px_rgba(251,113,133,0.18)]">
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-300/15 transition-transform group-hover:scale-105">
                <Clock className="h-8 w-8 text-rose-200" />
              </div>
              <h3 className="mb-3 text-xl font-bold text-white">{t.landing.auditTrail}</h3>
              <p className="leading-relaxed text-white/76">
                {t.landing.auditTrailDesc}
              </p>
              <div className="mt-4 border-t border-white/10 pt-4">
                <p className="text-sm font-medium text-rose-100">完整审计、全程可追溯</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Products Section */}
      <section id="products" className="bg-[linear-gradient(135deg,#111827_0%,#1e293b_26%,#312e81_60%,#0f766e_100%)] py-20 scroll-mt-24 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-12">
            <div>
              <Badge variant="outline" className="mb-4 border-white/20 bg-white/10 px-4 py-1.5 text-sm text-white shadow-sm">
                精选产品
              </Badge>
              <h2 className="mb-2 text-3xl font-bold text-white lg:text-4xl">
                探索优质 RWA 资产
              </h2>
              <p className="text-blue-50/80">由专业机构发行，严格审核把关</p>
            </div>
            <Link href="/investor/assets">
              <Button variant="outline" className="gap-2 border-white/20 bg-white/10 text-white hover:bg-white/15">
                查看全部产品
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          {/* Products Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Product 1 */}
            <div className="group overflow-hidden rounded-2xl border border-blue-200/70 bg-[linear-gradient(180deg,#ffffff_0%,#ecfeff_100%)] transition-all duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-[0_22px_54px_rgba(34,211,238,0.20)]">
              <div className="p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 font-bold text-blue-700">
                      ybUSDC
                    </div>
                    <div className="flex items-center gap-1.5 rounded-full bg-white px-2 py-1">
                      <ChainIcon chain="ethereum" size="h-3.5 w-3.5" />
                      <span className="text-xs capitalize text-slate-500">Ethereum</span>
                    </div>
                  </div>
                  <Badge variant="secondary" className="border border-emerald-200 bg-emerald-50 text-emerald-700">
                    低风险
                  </Badge>
                </div>
                <h3 className="mb-2 text-xl font-bold text-slate-900">全球美元货币市场基金</h3>
                <p className="mb-4 text-sm text-slate-500">投资于高质量短期美元资产，安全稳定</p>
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">预期年化收益</span>
                    <span className="font-bold text-emerald-600">5.2%</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">最低投资</span>
                    <span className="text-slate-900">$100</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">已发行规模</span>
                    <span className="text-slate-900">$125.5M</span>
                  </div>
                </div>
              </div>
              <div className="px-6 pb-6">
                <Link href="/investor/assets/1" className="block">
                  <Button className="w-full gap-2 bg-slate-900 hover:bg-slate-800">
                    查看详情
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>

            {/* Product 2 */}
            <div className="group overflow-hidden rounded-2xl border border-indigo-200/70 bg-[linear-gradient(180deg,#ffffff_0%,#eef2ff_100%)] transition-all duration-300 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-[0_22px_54px_rgba(99,102,241,0.20)]">
              <div className="p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 font-bold text-indigo-700">
                      ybASF
                    </div>
                    <div className="flex items-center gap-1.5 rounded-full bg-white px-2 py-1">
                      <ChainIcon chain="polygon" size="h-3.5 w-3.5" />
                      <span className="text-xs capitalize text-slate-500">Polygon</span>
                    </div>
                  </div>
                  <Badge variant="secondary" className="border border-amber-200 bg-amber-50 text-amber-700">
                    中风险
                  </Badge>
                </div>
                <h3 className="mb-2 text-xl font-bold text-slate-900">亚洲科技股权基金</h3>
                <p className="mb-4 text-sm text-slate-500">配置亚洲优质科技公司股权，分享成长红利</p>
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">历史年化收益</span>
                    <span className="font-bold text-indigo-600">12.8%</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">最低投资</span>
                    <span className="text-slate-900">$10,000</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">已发行规模</span>
                    <span className="text-slate-900">$87.3M</span>
                  </div>
                </div>
              </div>
              <div className="px-6 pb-6">
                <Link href="/investor/assets/2" className="block">
                  <Button className="w-full gap-2 bg-slate-900 hover:bg-slate-800">
                    查看详情
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>

            {/* Product 3 */}
            <div className="group overflow-hidden rounded-2xl border border-rose-200/70 bg-[linear-gradient(180deg,#ffffff_0%,#fff1f2_100%)] transition-all duration-300 hover:-translate-y-1 hover:border-rose-300 hover:shadow-[0_22px_54px_rgba(244,63,94,0.20)]">
              <div className="p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100 font-bold text-rose-700">
                      ybEML
                    </div>
                    <div className="flex items-center gap-1.5 rounded-full bg-white px-2 py-1">
                      <ChainIcon chain="optimism" size="h-3.5 w-3.5" />
                      <span className="text-xs capitalize text-slate-500">Optimism</span>
                    </div>
                  </div>
                  <Badge variant="secondary" className="border border-amber-200 bg-amber-50 text-amber-700">
                    中高风险
                  </Badge>
                </div>
                <h3 className="mb-2 text-xl font-bold text-slate-900">新兴市场本币债基金</h3>
                <p className="mb-4 text-sm text-slate-500">配置新兴市场本币计价主权债券，分享新兴市场增长红利</p>
                <div className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">预期年化收益</span>
                    <span className="font-bold text-rose-600">9.8%</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">最低投资</span>
                    <span className="text-slate-900">$5,000</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">已发行规模</span>
                    <span className="text-slate-900">$45.2M</span>
                  </div>
                </div>
              </div>
              <div className="px-6 pb-6">
                <Link href="/investor/assets/2d" className="block">
                  <Button className="w-full gap-2 bg-slate-900 hover:bg-slate-800">
                    查看详情
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Intermediary Partners Section */}
      {mounted && <section id="partners" className="relative overflow-hidden bg-[linear-gradient(135deg,#0b1220_0%,#182448_28%,#27245d_60%,#114d4a_100%)] py-20 scroll-mt-24 text-white">
        <div className="absolute inset-0 opacity-[0.10]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.7) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.7) 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
        <div className="absolute inset-0 opacity-70">
          <div className="absolute left-[6%] top-14 h-52 w-52 rounded-full bg-sky-300/20 blur-3xl" />
          <div className="absolute right-[12%] bottom-10 h-60 w-60 rounded-full bg-emerald-300/18 blur-3xl" />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Section Header */}
          <div className="relative mb-12 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <Badge className="mb-4 border border-white/12 bg-white/10 px-4 py-1.5 text-sm text-white shadow-sm">
                合作伙伴
              </Badge>
              <h2 className="mb-2 text-3xl font-bold text-white lg:text-4xl">
                中介机构生态
              </h2>
              <p className="text-white/72">持牌券商、基金秘书、律师事务所、会计审计机构、安全审计机构</p>
            </div>
            <Link href="/issuer/intermediaries">
              <Button variant="outline" className="gap-2 border-white/20 bg-white/10 text-white hover:bg-white/15">
                查看全部机构
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          {/* Intermediary Types Grid */}
          <div className="relative mb-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {(Object.entries(INTERMEDIARY_TYPE_CONFIG) as [IntermediaryType, typeof INTERMEDIARY_TYPE_CONFIG[IntermediaryType]][]).map(([type, config]) => {
              const typeIntermediaries = intermediaries.filter(i => i.type === type);
              return (
                <div key={type} className="rounded-2xl border border-white/12 bg-white/10 p-6 shadow-[0_16px_42px_rgba(15,23,42,0.18)] backdrop-blur transition-all hover:-translate-y-1 hover:border-white/20 hover:shadow-[0_22px_54px_rgba(15,23,42,0.24)]">
                  <div className="mb-4 flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/12 text-2xl">
                      {config.icon}
                    </div>
                    <div>
                      <h3 className="font-semibold text-white">{config.label}</h3>
                      <p className="text-sm text-white/58">{typeIntermediaries.length} 家已认证</p>
                    </div>
                  </div>
                  <p className="mb-4 text-sm text-white/72">{config.desc}</p>
                  {typeIntermediaries.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs text-white/42">代表机构</p>
                      {typeIntermediaries.slice(0, 2).map((inter) => (
                        <div key={inter.id} className="flex items-center gap-2 text-sm">
                          <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                          <span className="truncate text-white/82">{inter.name}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Call to Action */}
          <div className="rounded-2xl border border-white/12 bg-[linear-gradient(135deg,rgba(255,255,255,0.12)_0%,rgba(16,185,129,0.10)_100%)] p-8 text-center shadow-[0_20px_52px_rgba(2,6,23,0.22)] backdrop-blur">
            <h3 className="mb-2 text-2xl font-bold text-white">成为合作伙伴</h3>
            <p className="mb-6 text-white/72">持牌券商、基金秘书、律师事务所、会计审计机构、安全审计机构均可申请入驻</p>
            <div className="flex flex-col justify-center gap-4 sm:flex-row">
              <Link href="/auth/intermediary/register">
                <Button className="gap-2 bg-[linear-gradient(135deg,#0f172a_0%,#1d4ed8_42%,#10b981_100%)] text-white hover:opacity-95">
                  <Shield className="h-4 w-4" />
                  注册中介机构
                </Button>
              </Link>
              <Link href="/issuer/intermediaries">
                <Button variant="outline" className="gap-2 border-white/20 bg-white/10 text-white hover:bg-white/15">
                  了解更多
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>}

      <section id="contact" className="border-t border-slate-200/50 bg-[linear-gradient(135deg,#081225_0%,#1e3a8a_36%,#115e59_100%)] py-20 scroll-mt-24 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 flex flex-col gap-4 text-center lg:flex-row lg:items-end lg:justify-between lg:text-left">
            <div>
            <Badge variant="outline" className="mb-4 border-white/20 bg-white/10 px-4 py-1.5 text-sm text-white">
              联系我们
            </Badge>
            <h2 className="text-3xl font-bold text-white">对接 Starrysea 团队</h2>
            <p className="mx-auto mt-3 max-w-2xl text-base text-blue-50/85">
              无论您是发行方、持牌券商、基金秘书，还是计划参与申购的投资者，都可以通过以下方式联系平台团队。
            </p>
            </div>
            <div className="rounded-2xl border border-white/12 bg-white/10 px-4 py-3 text-sm text-white/80 shadow-sm backdrop-blur">
              演示环境建议从首页直接进入对应门户，如需串讲流程可联系平台支持协助安排演示账号。
            </div>
          </div>

          <div className="mb-6 grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-white/12 bg-white/10 p-4 shadow-[0_18px_46px_rgba(2,6,23,0.18)] backdrop-blur">
              <p className="text-[11px] uppercase tracking-[0.16em] text-cyan-100/80">对接主题</p>
              <p className="mt-2 text-lg font-semibold text-white">发行项目接入</p>
              <p className="mt-2 text-sm text-white/68">面向发行方与项目团队，适合演示资产建档、机构指派与首发提审主线。</p>
            </div>
            <div className="rounded-2xl border border-white/12 bg-white/10 p-4 shadow-[0_18px_46px_rgba(2,6,23,0.18)] backdrop-blur">
              <p className="text-[11px] uppercase tracking-[0.16em] text-emerald-100/80">对接主题</p>
              <p className="mt-2 text-lg font-semibold text-white">中介协作入驻</p>
              <p className="mt-2 text-sm text-white/68">面向持牌券商、基金秘书与专业中介，适合演示任务协作、钱包维护与审核流程。</p>
            </div>
            <div className="rounded-2xl border border-white/12 bg-white/10 p-4 shadow-[0_18px_46px_rgba(2,6,23,0.18)] backdrop-blur">
              <p className="text-[11px] uppercase tracking-[0.16em] text-amber-100/80">对接主题</p>
              <p className="mt-2 text-lg font-semibold text-white">投资者演示体验</p>
              <p className="mt-2 text-sm text-white/68">面向投资者与业务团队，适合演示准入认证、产品浏览、申购与状态回跳链路。</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="border-white/12 bg-white/10 shadow-[0_18px_46px_rgba(2,6,23,0.18)] backdrop-blur transition-all hover:-translate-y-1 hover:shadow-[0_22px_54px_rgba(2,6,23,0.24)]">
              <CardHeader className="pb-3">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
                  <Mail className="h-6 w-6" />
                </div>
                <CardTitle className="text-xl text-white">商务合作</CardTitle>
                <CardDescription className="text-white/70">发行方入驻、资产发行、中介机构合作对接</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-white/78">
                <p className="font-medium text-white">business@starrysea.io</p>
                <p>工作日 09:00 - 18:00（GMT+8）</p>
              </CardContent>
            </Card>

            <Card className="border-white/12 bg-white/10 shadow-[0_18px_46px_rgba(2,6,23,0.18)] backdrop-blur transition-all hover:-translate-y-1 hover:shadow-[0_22px_54px_rgba(2,6,23,0.24)]">
              <CardHeader className="pb-3">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <Phone className="h-6 w-6" />
                </div>
                <CardTitle className="text-xl text-white">平台支持</CardTitle>
                <CardDescription className="text-white/70">登录注册、投资者准入、演示账号与流程支持</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-white/78">
                <p className="font-medium text-white">+852 3008 1188</p>
                <p>support@starrysea.io</p>
              </CardContent>
            </Card>

            <Card className="border-white/12 bg-white/10 shadow-[0_18px_46px_rgba(2,6,23,0.18)] backdrop-blur transition-all hover:-translate-y-1 hover:shadow-[0_22px_54px_rgba(2,6,23,0.24)]">
              <CardHeader className="pb-3">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                  <MapPin className="h-6 w-6" />
                </div>
                <CardTitle className="text-xl text-white">办公室</CardTitle>
                <CardDescription className="text-white/70">平台演示接待、合作沟通与项目启动会议</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-white/78">
                <p className="font-medium text-white">香港中环金融街 8 号</p>
                <p>Starrysea RWA Innovation Suite</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/20 bg-[linear-gradient(135deg,#07111f_0%,#0f172a_100%)] py-8 text-white/72">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded bg-white/12">
                <Layers className="h-4 w-4 text-white" />
              </div>
              <span className="text-sm text-white">{t.landing.platformName}</span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm text-white/58">
              <span>{t.landing.ercStandard}</span>
              <span>|</span>
              <span>{t.landing.multiChainDeploy}</span>
              <span>|</span>
              <span>{t.landing.kycCompliant}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
