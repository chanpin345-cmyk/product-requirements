'use client';

import { useState, useEffect, useRef } from 'react';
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
  Menu,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetTrigger, SheetContent, SheetTitle, SheetClose } from '@/components/ui/sheet';
import { useI18n } from '@/i18n';
import { useAuth } from '@/contexts/auth-context';
import { INTERMEDIARY_TYPE_CONFIG, getAllApprovedIntermediaries, IntermediaryType } from '@/lib/intermediary-utils';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';

const navItems = [
  { href: '#portals', labelKey: 'navPortals' },
  { href: '#advantages', labelKey: 'navAdvantages' },
  { href: '#products', labelKey: 'navProducts' },
  { href: '#partners', labelKey: 'navPartners' },
  { href: '#contact', labelKey: 'navContact' },
] as const;

const heroHighlights = [
  { step: '01', label: '一期闭环目标', value: '发行 → 审核 → 代币化 → 上线 → 申购', caption: '核心业务主线', tone: 'from-blue-400/20 via-blue-300/10 to-transparent', accent: 'text-cyan-100' },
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

const chainList = [
  { name: 'Ethereum', block: '21,345,872', tps: '12.4', delay: '0s' },
  { name: 'Polygon', block: '68,214,530', tps: '48.2', delay: '0.4s' },
  { name: 'Arbitrum', block: '312,847,196', tps: '65.1', delay: '0.8s' },
  { name: 'Optimism', block: '189,452,301', tps: '38.7', delay: '1.2s' },
  { name: 'Base', block: '95,623,844', tps: '52.9', delay: '1.6s' },
];

const advantageCards = [
  { icon: 'Shield', color: 'cyan', titleKey: 'ercCompliance', descKey: 'ercComplianceDesc', tag: '合规代币化证券标准', border: 'hover:border-cyan-300/50', shadow: 'hover:shadow-[0_24px_58px_rgba(34,211,238,0.18)]', bg: 'bg-cyan-300/15', text: 'text-cyan-200', tagText: 'text-cyan-100' },
  { icon: 'Globe', color: 'indigo', titleKey: 'multiChain', descKey: 'multiChainDesc', tag: '多链部署、跨链互通', border: 'hover:border-indigo-300/50', shadow: 'hover:shadow-[0_24px_58px_rgba(129,140,248,0.18)]', bg: 'bg-indigo-300/15', text: 'text-indigo-200', tagText: 'text-indigo-100' },
  { icon: 'Lock', color: 'emerald', titleKey: 'kycAml', descKey: 'kycAmlDesc', tag: '严格的投资者认证体系', border: 'hover:border-emerald-300/50', shadow: 'hover:shadow-[0_24px_58px_rgba(52,211,153,0.18)]', bg: 'bg-emerald-300/15', text: 'text-emerald-200', tagText: 'text-emerald-100' },
  { icon: 'TrendingUp', color: 'amber', titleKey: 'navOracle', descKey: 'navOracleDesc', tag: '实时净值、权威数据', border: 'hover:border-amber-300/50', shadow: 'hover:shadow-[0_24px_58px_rgba(251,191,36,0.18)]', bg: 'bg-amber-300/15', text: 'text-amber-200', tagText: 'text-amber-100' },
  { icon: 'Activity', color: 'violet', titleKey: 'settlement', descKey: 'settlementDesc', tag: 'T+0 结算、高效流转', border: 'hover:border-violet-300/50', shadow: 'hover:shadow-[0_24px_58px_rgba(167,139,250,0.18)]', bg: 'bg-violet-300/15', text: 'text-violet-200', tagText: 'text-violet-100' },
  { icon: 'Clock', color: 'rose', titleKey: 'auditTrail', descKey: 'auditTrailDesc', tag: '完整审计、全程可追溯', border: 'hover:border-rose-300/50', shadow: 'hover:shadow-[0_24px_58px_rgba(251,113,133,0.18)]', bg: 'bg-rose-300/15', text: 'text-rose-200', tagText: 'text-rose-100' },
];

function useCountUp(target: string, visible: boolean): string {
  const [display, setDisplay] = useState(target);
  useEffect(() => {
    if (!visible) return;
    const match = target.match(/([$]?)([\d,.]+)([A-Z]?)/);
    if (!match) { setDisplay(target); return; }
    const prefix = match[1] || '';
    const raw = parseFloat(match[2].replace(/,/g, ''));
    const suffix = match[3] || '';
    const steps = 40;
    const stepVal = raw / steps;
    let cur = 0;
    const timer = setInterval(() => {
      cur += stepVal;
      if (cur >= raw) { cur = raw; clearInterval(timer); }
      const formatted = Math.floor(cur).toLocaleString();
      setDisplay(`${prefix}${formatted}${suffix}`);
    }, 30);
    return () => clearInterval(timer);
  }, [visible, target]);
  return display;
}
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

// CSS 动画注入
const heroAnimations = `
@keyframes heroFloat { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-12px) } }
@keyframes heroGlow { 0%,100% { opacity: 0.3 } 50% { opacity: 0.6 } }
@keyframes heroGridMove { 0% { background-position: 0 0 } 100% { background-position: 34px 34px } }
@keyframes fadeInUp { from { opacity: 0; transform: translateY(20px) } to { opacity: 1; transform: translateY(0) } }
@keyframes portalCardIn { from { opacity: 0; transform: translateY(30px) scale(0.96) } to { opacity: 1; transform: translateY(0) scale(1) } }
@keyframes shimmerText { 0% { background-position: 200% center } 100% { background-position: -200% center } }
@keyframes nodePulse { 0%,100% { r: 4; opacity: 0.8 } 50% { r: 7; opacity: 1 } }
@keyframes dashFlow { from { stroke-dashoffset: 200 } to { stroke-dashoffset: 0 } }
@keyframes blockScroll { 0% { transform: translateX(0) } 100% { transform: translateX(-50%) } }
@keyframes particleFloat { 0% { transform: translate(0,0) scale(1); opacity: 0 } 10% { opacity: 1 } 90% { opacity: 1 } 100% { transform: translate(var(--tx,100px), var(--ty,-80px)) scale(0); opacity: 0 } }
@keyframes hexRotate { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }
@keyframes dataStream { 0% { stroke-dashoffset: 1000; opacity: 0 } 10% { opacity: 0.6 } 90% { opacity: 0.6 } 100% { stroke-dashoffset: 0; opacity: 0 } }
@keyframes orbitRing { from { transform: rotate(0deg) } to { transform: rotate(-360deg) } }
@keyframes glowPulse { 0%,100% { box-shadow: 0 0 20px rgba(6,182,212,0.3) } 50% { box-shadow: 0 0 40px rgba(6,182,212,0.6) } }
@keyframes particleDot { 0% { transform: translateY(0) translateX(0) scale(0); opacity: 0 } 20% { opacity: 0.9 } 80% { opacity: 0.9 } 100% { transform: translateY(var(--fy,-120px)) translateX(var(--fx,80px)) scale(1.5); opacity: 0 } }
@keyframes titleGradient { 0% { background-position: 0% 50% } 50% { background-position: 100% 50% } 100% { background-position: 0% 50% } }

@keyframes expandCard { from { max-height: 380px; opacity: 0.9 } to { max-height: 520px; opacity: 1 } }
@keyframes collapseCard { from { max-height: 520px; opacity: 1 } to { max-height: 380px; opacity: 0.9 } }
@keyframes chainPulse { 0%,100% { opacity: 0.4; transform: scaleY(1) } 50% { opacity: 0.8; transform: scaleY(1.08) } }
@keyframes blockMine { 0% { box-shadow: 0 0 0 rgba(34,211,238,0); transform: scale(1) } 50% { box-shadow: 0 0 24px rgba(34,211,238,0.5); transform: scale(1.05) } 100% { box-shadow: 0 0 0 rgba(34,211,238,0); transform: scale(1) } }
@keyframes dataBeam { 0% { stroke-dashoffset: 300; opacity: 0 } 20% { opacity: 0.7 } 80% { opacity: 0.7 } 100% { stroke-dashoffset: 0; opacity: 0 } }
@keyframes hexFloat { 0%,100% { transform: translateY(0) rotate(0deg); opacity: 0.15 } 50% { transform: translateY(-18px) rotate(180deg); opacity: 0.3 } }
@keyframes nodeConnect { 0% { opacity: 0; r: 0 } 50% { opacity: 0.6; r: 3 } 100% { opacity: 0; r: 0 } }
@keyframes signalDot { 0%,100% { opacity: 0.3 } 50% { opacity: 1 } }
@keyframes watermarkFade { 0%,100% { opacity: 0.4 } 50% { opacity: 1 } }
@keyframes blockFloat { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
@keyframes expandPanelIn { from { opacity: 0; transform: translateY(-8px) scaleY(0.95) } to { opacity: 1; transform: translateY(0) scaleY(1) } }

@keyframes sweepGlow { 0% { background-position: -200% center } 100% { background-position: 200% center } }
@keyframes iconBreathe { 0%,100% { transform: scale(1); opacity: 0.8 } 50% { transform: scale(1.15); opacity: 1 } }
@keyframes sparklineFill { 0% { transform: scaleY(0.1); opacity: 0 } 100% { transform: scaleY(1); opacity: 0.7 } }
@keyframes barBounce { 0%,100% { transform: scaleY(var(--bar-base,0.3)) } 50% { transform: scaleY(1) } }
@keyframes qrReveal { 0% { opacity: 0; transform: scale(0.85) translateY(6px) } 100% { opacity: 1; transform: scale(1) translateY(0) } }
@keyframes statusExpand { 0% { max-width: 0; opacity: 0 } 100% { max-width: 120px; opacity: 1 } }
`;

export default function HomePage() {
  const { t } = useI18n();
  const { isAuthenticated } = useAuth();
  const [intermediaries, setIntermediaries] = useState<ReturnType<typeof getAllApprovedIntermediaries>>([]);
  const [mounted, setMounted] = useState(false);
  const [statsVisible, setStatsVisible] = useState(false);
  const [productsVisible, setProductsVisible] = useState(false);
  const [hoveredCard, setHoveredCard] = useState<number | null>(null);
  const [copiedText, setCopiedText] = useState('');
  const [expandedChain, setExpandedChain] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const statsRef = useRef<HTMLDivElement>(null!);
  const productsRef = useRef<HTMLDivElement>(null!);

  useEffect(() => {
    // Fetch intermediaries on client side only to avoid hydration mismatch
    setIntermediaries(getAllApprovedIntermediaries());
    setMounted(true);
  }, []);

  // Scroll counter for Platform Stats
  useEffect(() => {
    const el = statsRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setStatsVisible(true); obs.disconnect(); }
    }, { threshold: 0.3 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Scroll trigger for Products stagger
  useEffect(() => {
    const el = productsRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setProductsVisible(true); obs.disconnect(); }
    }, { threshold: 0.15 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
 <div className="min-h-screen text-slate-900" style={{ backgroundImage: 'linear-gradient(180deg,#ecf5ff 0%,#eef8ff 8%,#f7f5ff 22%,#ffffff 42%,#f6fbf8 68%,#f5f8ff 100%)' }}>
      <header className="sticky top-0 z-30 border-b border-slate-200/50 bg-white/78 shadow-[0_12px_40px_rgba(15,23,42,0.08)] backdrop-blur-2xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/" className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-slate-900">Starrysea</p>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.18em] text-blue-700">
                RWA
              </span>
            </div>
            <p className="text-xs text-slate-500">RWA 资产发行平台</p>
          </Link>
          <nav aria-label="主导航" className="hidden items-center gap-1 rounded-full border border-slate-200/70 bg-white/88 px-2 py-1.5 shadow-[0_8px_28px_rgba(15,23,42,0.08)] backdrop-blur md:flex">
            {navItems.map((item) => (
              <a key={item.href} href={item.href} className="rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900">
                {t.landing[item.labelKey]}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="sm" className="md:hidden" aria-label={t.landing.navMenu}>
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72">
                <SheetTitle className="sr-only">{t.landing.navMenu}</SheetTitle>
                <nav aria-label="主导航" className="mt-6 flex flex-col gap-1 px-2">
                  {navItems.map((item) => (
                    <SheetClose asChild key={item.href}>
                      <a href={item.href} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900">
                        {t.landing[item.labelKey]}
                      </a>
                    </SheetClose>
                  ))}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      {/* Hero Section - 现代化升级 */}
 <section className="relative overflow-hidden text-white" style={{ backgroundColor: '#0a0e1a' }}>
        <style dangerouslySetInnerHTML={{ __html: heroAnimations }} />
        {/* 动态渐变背景 */}
 <div className="absolute inset-0 " style={{ backgroundImage: 'linear-gradient(135deg,#0a0e1a 0%,#1a1f3a 25%,#1e3a5f 55%,#1a4d3a 100%)' }} />
        {/* 网格纹理 - 带动画 */}
 <div className="absolute inset-0 " style={{ opacity: '0.08', backgroundImage: 'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)', backgroundSize: '34px 34px', animation: 'heroGridMove 4s linear infinite' }} />
        {/* 浮动光斑 */}
 <div className="absolute h-72 w-72 rounded-full bg-blue-500/20 blur-[100px]" style={{ top: '15%', left: '10%', animation: 'heroGlow 6s ease-in-out infinite' }} />
 <div className="absolute h-80 w-80 rounded-full bg-cyan-500/15 blur-[120px]" style={{ top: '20%', right: '10%', animation: 'heroGlow 8s ease-in-out infinite 1s' }} />
 <div className="absolute h-64 w-64 rounded-full bg-emerald-500/15 blur-[100px]" style={{ left: '40%', bottom: '10%', animation: 'heroGlow 7s ease-in-out infinite 2s' }} />
        
        {/* 浮动粒子网络 */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {Array.from({ length: 40 }).map((_, i) => (
            <div key={i}
              className="absolute h-1.5 w-1.5 rounded-full"
              style={{
                left: `${((i * 37 + 13) % 100)}%`,
                top: `${((i * 29 + 7) % 100)}%`,
                background: i % 3 === 0 ? '#22d3ee' : i % 3 === 1 ? '#818cf8' : '#34d399',
                boxShadow: `0 0 6px ${i % 3 === 0 ? 'rgba(34,211,238,0.6)' : i % 3 === 1 ? 'rgba(129,140,248,0.6)' : 'rgba(52,211,153,0.6)'}`,
                animation: `particleDot ${3 + (i % 5)}s ease-in-out ${(i * 0.3) % 5}s infinite`,
                '--fx': `${((i * 53 + 29) % 120) - 60}px`,
                '--fy': `${-((i * 47 + 11) % 150) - 30}px`,
              } as React.CSSProperties}
            />
          ))}
        </div>
        
        {/* 区块链网络节点 SVG */}
 <svg className="absolute inset-0 h-full w-full " style={{ opacity: '0.4' }} preserveAspectRatio="none" viewBox="0 0 1200 600">
          {/* 连接线 */}
          <line x1="150" y1="120" x2="400" y2="200" stroke="rgba(6,182,212,0.4)" strokeWidth="1" strokeDasharray="6 4" style={{ animation: 'dashFlow 3s linear infinite' }} />
          <line x1="400" y1="200" x2="700" y2="150" stroke="rgba(99,102,241,0.4)" strokeWidth="1" strokeDasharray="6 4" style={{ animation: 'dashFlow 3.5s linear infinite' }} />
          <line x1="700" y1="150" x2="1000" y2="220" stroke="rgba(16,185,129,0.4)" strokeWidth="1" strokeDasharray="6 4" style={{ animation: 'dashFlow 4s linear infinite' }} />
          <line x1="200" y1="400" x2="500" y2="350" stroke="rgba(6,182,212,0.3)" strokeWidth="1" strokeDasharray="6 4" style={{ animation: 'dashFlow 3.2s linear infinite' }} />
          <line x1="500" y1="350" x2="800" y2="420" stroke="rgba(99,102,241,0.3)" strokeWidth="1" strokeDasharray="6 4" style={{ animation: 'dashFlow 3.8s linear infinite' }} />
          <line x1="800" y1="420" x2="1050" y2="380" stroke="rgba(16,185,129,0.3)" strokeWidth="1" strokeDasharray="6 4" style={{ animation: 'dashFlow 4.5s linear infinite' }} />
          <line x1="400" y1="200" x2="500" y2="350" stroke="rgba(165,243,252,0.2)" strokeWidth="1" strokeDasharray="6 4" style={{ animation: 'dashFlow 5s linear infinite' }} />
          <line x1="700" y1="150" x2="800" y2="420" stroke="rgba(165,243,252,0.2)" strokeWidth="1" strokeDasharray="6 4" style={{ animation: 'dashFlow 5.5s linear infinite' }} />
          
          {/* 节点 */}
          <circle cx="150" cy="120" r="4" fill="#22d3ee" style={{ animation: 'nodePulse 2s ease-in-out infinite' }} />
          <circle cx="400" cy="200" r="5" fill="#818cf8" style={{ animation: 'nodePulse 2.5s ease-in-out infinite 0.3s' }} />
          <circle cx="700" cy="150" r="4" fill="#34d399" style={{ animation: 'nodePulse 2.2s ease-in-out infinite 0.6s' }} />
          <circle cx="1000" cy="220" r="5" fill="#22d3ee" style={{ animation: 'nodePulse 2.8s ease-in-out infinite 0.9s' }} />
          <circle cx="200" cy="400" r="4" fill="#818cf8" style={{ animation: 'nodePulse 2.3s ease-in-out infinite 1.2s' }} />
          <circle cx="500" cy="350" r="5" fill="#34d399" style={{ animation: 'nodePulse 2.6s ease-in-out infinite 1.5s' }} />
          <circle cx="800" cy="420" r="4" fill="#22d3ee" style={{ animation: 'nodePulse 2.4s ease-in-out infinite 0.4s' }} />
          <circle cx="1050" cy="380" r="5" fill="#818cf8" style={{ animation: 'nodePulse 2.7s ease-in-out infinite 0.7s' }} />
          
          {/* 区块结构 */}
          <rect x="340" y="180" width="120" height="40" rx="6" fill="none" stroke="rgba(34,211,238,0.2)" strokeWidth="1" />
          <rect x="640" y="130" width="120" height="40" rx="6" fill="none" stroke="rgba(129,140,248,0.2)" strokeWidth="1" />
          <rect x="440" y="330" width="120" height="40" rx="6" fill="none" stroke="rgba(52,211,153,0.2)" strokeWidth="1" />
        </svg>

        <div className="relative mx-auto max-w-6xl px-4 py-20 text-center sm:px-6 lg:px-8 lg:py-28">
          {/* 标签 */}
          <div className="mb-6 flex justify-center" style={{ animation: 'fadeInUp 0.6s ease-out' }}>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-sm text-blue-200 backdrop-blur-sm">
              <span className="relative flex h-2 w-2">
 <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 " style={{ opacity: '0.75' }} />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-400" />
              </span>
              合规化 RWA 资产发行与投资平台
            </span>
          </div>
          
          {/* 主标题 - 流动渐变动画 */}
          <h1 className="mx-auto max-w-4xl" style={{ animation: 'fadeInUp 0.7s ease-out 0.1s both' }}>
 <span className="text-4xl font-black tracking-tight sm:text-7xl bg-clip-text text-transparent" style={{ backgroundImage: 'linear-gradient(90deg,#fff 0%,#a5f3fc 20%,#67e8f9 40%,#6ee7b7 55%,#a5f3fc 70%,#fff 100%)' }}
              style={{ backgroundSize: '300% 100%', animation: 'titleGradient 6s ease-in-out infinite' }}>
              Starrysea RWA
            </span>
            <br className="hidden sm:block" />
 <span className="text-3xl sm:text-6xl font-bold bg-clip-text text-transparent" style={{ backgroundImage: 'linear-gradient(135deg,#e0e7ff 0%,#818cf8 30%,#a78bfa 60%,#c4b5fd 100%)' }}>
              资产发行与投资门户
            </span>
          </h1>
          
          {/* 副标题 */}
          <p className="mx-auto mt-8 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg" style={{ animation: 'fadeInUp 0.8s ease-out 0.2s both' }}>
            连接投资者、发行方与中介机构，提供从资产发行、跨机构协作到代币化上线与申购的端到端闭环。
          </p>
          
          {/* CTA 按钮 */}
          <div className="flex flex-wrap justify-center gap-4" style={{ marginTop: '0.5rem', animation: 'fadeInUp 0.9s ease-out 0.3s both' }}>
            <Link href="/investor/assets">
 <button className="group relative h-12 overflow-hidden rounded-xl px-8 text-sm font-semibold text-white shadow-[0_8px_32px_rgba(6,182,212,0.35)] transition-all hover:scale-105 hover:shadow-[0_12px_40px_rgba(6,182,212,0.5)]" style={{ backgroundImage: 'linear-gradient(135deg,#3b82f6 0%,#06b6d4 50%,#10b981 100%)' }}>
                <span className="relative z-10 flex items-center gap-2">
                  浏览投资广场
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </span>
 <div className="absolute inset-0 opacity-0 transition-opacity hover:opacity-10" style={{ backgroundImage: 'linear-gradient(135deg,#fff 0%,#fff 100%)' }} />
              </button>
            </Link>
          </div>

          {/* 底部装饰线条 */}
          <div className="flex flex-wrap justify-center gap-x-10 gap-y-3 text-xs text-slate-400" style={{ marginTop: '0.75rem', animation: 'fadeInUp 1s ease-out 0.4s both' }}>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" /> ERC-3643 合规标准</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" /> 多链支持</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" /> 合格投资者准入</span>
          </div>
          
          {/* 区块链区块滚动条 */}
          <div className="relative overflow-hidden" style={{ marginTop: '0.5rem', animation: 'fadeInUp 1.1s ease-out 0.5s both' }}>
            <div className="flex gap-3" style={{ animation: 'blockScroll 20s linear infinite', width: 'max-content' }}>
              {[
                { hash: '0x4a2f...8c1d', chain: 'Ethereum', time: '2s ago', color: 'border-blue-500/30 text-blue-300' },
                { hash: '0x9b3e...2f7a', chain: 'Polygon', time: '5s ago', color: 'border-purple-500/30 text-purple-300' },
                { hash: '0x1d8c...4e6b', chain: 'Arbitrum', time: '8s ago', color: 'border-cyan-500/30 text-cyan-300' },
                { hash: '0x7f2a...9d3e', chain: 'Optimism', time: '12s ago', color: 'border-emerald-500/30 text-emerald-300' },
                { hash: '0x3c5d...1b8f', chain: 'Base', time: '15s ago', color: 'border-indigo-500/30 text-indigo-300' },
                { hash: '0x6e1b...5a2c', chain: 'Ethereum', time: '18s ago', color: 'border-blue-500/30 text-blue-300' },
                { hash: '0xa4f9...3e7d', chain: 'Polygon', time: '21s ago', color: 'border-purple-500/30 text-purple-300' },
                { hash: '0x2b7c...8f4a', chain: 'Arbitrum', time: '24s ago', color: 'border-cyan-500/30 text-cyan-300' },
              ].concat([
                  { hash: '0x4a2f...8c1d', chain: 'Ethereum', time: '2s ago', color: 'border-blue-500/30 text-blue-300' },
                  { hash: '0x9b3e...2f7a', chain: 'Polygon', time: '5s ago', color: 'border-purple-500/30 text-purple-300' },
                  { hash: '0x1d8c...4e6b', chain: 'Arbitrum', time: '8s ago', color: 'border-cyan-500/30 text-cyan-300' },
                  { hash: '0x7f2a...9d3e', chain: 'Optimism', time: '12s ago', color: 'border-emerald-500/30 text-emerald-300' },
                  { hash: '0x3c5d...1b8f', chain: 'Base', time: '15s ago', color: 'border-indigo-500/30 text-indigo-300' },
                  { hash: '0x6e1b...5a2c', chain: 'Ethereum', time: '18s ago', color: 'border-blue-500/30 text-blue-300' },
                  { hash: '0xa4f9...3e7d', chain: 'Polygon', time: '21s ago', color: 'border-purple-500/30 text-purple-300' },
                  { hash: '0x2b7c...8f4a', chain: 'Arbitrum', time: '24s ago', color: 'border-cyan-500/30 text-cyan-300' },
                ]).map((block, i) => (
                <div key={i} className={`flex items-center gap-3 rounded-lg border ${block.color} bg-white/5 px-4 py-2.5 backdrop-blur-sm`}>
                  <div className="flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-white/5">
                    <svg className="h-4 w-4 text-current" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 2L2 7v10l10 5 10-5V7z" />
                      <path d="M2 7l10 5 10-5" />
                      <path d="M12 22V12" />
                    </svg>
                  </div>
                  <div className="text-left">
                    <p className="font-mono text-xs text-white/80">{block.hash}</p>
                    <p className="text-[10px] text-slate-400">{block.chain} · {block.time}</p>
                  </div>
                </div>
              ))}
            </div>
            {/* 渐变遮罩 */}
            <div className="pointer-events-none absolute left-0 top-0 h-full w-20 bg-gradient-to-r from-[#0a0e1a] to-transparent" />
            <div className="pointer-events-none absolute right-0 top-0 h-full w-20 bg-gradient-to-l from-[#0a0e1a] to-transparent" />
          </div>
        </div>
      </section>

      {/* Portal Selection - 精简重构 */}
      <section id="portals" className="relative overflow-hidden bg-white py-20 scroll-mt-24">
        {/* 旋转六边形装饰 */}
        {/* 门户连接链装饰 */}
 <svg className="absolute left-0 top-0 h-full w-full pointer-events-none" style={{ opacity: '0.15' }} preserveAspectRatio="none" viewBox="0 0 1200 500">
          <path d="M 150,250 Q 400,120 600,250 Q 800,380 1050,250" fill="none" stroke="url(#portalChainGrad)" strokeWidth="1.5" strokeDasharray="4 6" style={{ animation: 'dashFlow 4s linear infinite' }} />
          <defs>
            <linearGradient id="portalChainGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="50%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
        </svg>
 <div className="absolute h-24 w-24 " style={{ top: '8%', right: '5%', opacity: '0.12', animation: 'hexRotate 30s linear infinite, glowPulse 6s ease-in-out infinite' }}>
          <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="1" className="h-full w-full text-blue-600">
            <polygon points="50,5 95,27 95,73 50,95 5,73 5,27" />
            <polygon points="50,20 80,37 80,63 50,80 20,63 20,37" />
            <circle cx="50" cy="50" r="3" fill="currentColor" />
          </svg>
        </div>
        
          {/* RWA 大字水印 */}
 <div className="absolute font-black leading-none select-none pointer-events-none whitespace-nowrap" style={{ left: '1%', bottom: '4%', letterSpacing: '-0.04em', fontSize: '90px', color: 'rgba(30, 58, 138, 0.09)', animation: 'watermarkFade 8s ease-in-out infinite' }}>Starrysea RWA</div>

          {/* 区块链方块链装饰 */}
 <div className="absolute flex items-center gap-1.5 pointer-events-none" style={{ top: '8%', left: '5%', opacity: '0.1', animation: 'blockFloat 5s ease-in-out infinite' }}>
            <div className="h-6 w-6 rounded border-2 border-blue-600" style={{ animation: 'chainPulse 3s ease-in-out infinite' }} />
            <div className="h-0.5 w-4 bg-blue-600" />
            <div className="h-5 w-5 rounded border-2 border-cyan-600" style={{ animation: 'chainPulse 3s ease-in-out infinite 0.4s' }} />
            <div className="h-0.5 w-4 bg-blue-600" />
            <div className="h-6 w-6 rounded border-2 border-indigo-600" style={{ animation: 'chainPulse 3s ease-in-out infinite 0.8s' }} />
            <div className="h-0.5 w-4 bg-blue-600" />
            <div className="h-5 w-5 rounded border-2 border-violet-600" style={{ animation: 'chainPulse 3s ease-in-out infinite 1.2s' }} />
            <div className="h-0.5 w-4 bg-blue-600" />
            <div className="h-6 w-6 rounded border-2 border-emerald-600" style={{ animation: 'chainPulse 3s ease-in-out infinite 1.6s' }} />
          </div>

          {/* 节点网络 SVG */}
 <svg className="absolute h-40 w-56 pointer-events-none" style={{ right: '5%', bottom: '5%', opacity: '0.1' }} viewBox="0 0 280 160" fill="none">
            <line x1="40" y1="30" x2="140" y2="80" stroke="#3b82f6" strokeWidth="1" strokeDasharray="3 4" style={{ animation: 'dashFlow 5s linear infinite' }} />
            <line x1="140" y1="80" x2="240" y2="40" stroke="#8b5cf6" strokeWidth="1" strokeDasharray="3 4" style={{ animation: 'dashFlow 5s linear infinite 1s' }} />
            <line x1="40" y1="30" x2="80" y2="130" stroke="#06b6d4" strokeWidth="1" strokeDasharray="3 4" style={{ animation: 'dashFlow 5s linear infinite 0.5s' }} />
            <line x1="80" y1="130" x2="140" y2="80" stroke="#10b981" strokeWidth="1" strokeDasharray="3 4" style={{ animation: 'dashFlow 5s linear infinite 1.5s' }} />
            <line x1="140" y1="80" x2="200" y2="130" stroke="#f59e0b" strokeWidth="1" strokeDasharray="3 4" style={{ animation: 'dashFlow 5s linear infinite 2s' }} />
            <line x1="240" y1="40" x2="200" y2="130" stroke="#ef4444" strokeWidth="1" strokeDasharray="3 4" style={{ animation: 'dashFlow 5s linear infinite 2.5s' }} />
            <circle cx="40" cy="30" r="4" fill="#3b82f6" style={{ animation: 'nodePulse 3s ease-in-out infinite' }} />
            <circle cx="140" cy="80" r="5" fill="#8b5cf6" style={{ animation: 'nodePulse 3s ease-in-out infinite 0.5s' }} />
            <circle cx="240" cy="40" r="4" fill="#06b6d4" style={{ animation: 'nodePulse 3s ease-in-out infinite 1s' }} />
            <circle cx="80" cy="130" r="4" fill="#10b981" style={{ animation: 'nodePulse 3s ease-in-out infinite 1.5s' }} />
            <circle cx="200" cy="130" r="4" fill="#f59e0b" style={{ animation: 'nodePulse 3s ease-in-out infinite 2s' }} />
          </svg>

          {/* 二进制数据流 */}
 <div className="absolute flex flex-col gap-1 pointer-events-none font-mono text-xs text-blue-900" style={{ top: '45%', right: '12%', opacity: '0.06' }}>
            <span style={{ animation: 'dataStream 8s linear infinite' }}>01010010 01010100</span>
            <span style={{ animation: 'dataStream 8s linear infinite 2s' }}>10101101 01100001</span>
            <span style={{ animation: 'dataStream 8s linear infinite 4s' }}>01000011 01001100</span>
            <span style={{ animation: 'dataStream 8s linear infinite 6s' }}>11010110 10001110</span>
          </div>

          {/* 分散小六边形 */}
 <div className="absolute h-10 w-10 pointer-events-none" style={{ top: '5%', left: '45%', opacity: '0.08', animation: 'hexRotate 30s linear infinite' }}>
            <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2" className="h-full w-full text-cyan-600">
              <polygon points="50,5 95,27 95,73 50,95 5,73 5,27" />
            </svg>
          </div>
 <div className="absolute h-8 w-8 pointer-events-none" style={{ top: '8%', right: '35%', opacity: '0.07', animation: 'hexRotate 25s linear infinite reverse' }}>
            <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2" className="h-full w-full text-violet-600">
              <polygon points="50,5 95,27 95,73 50,95 5,73 5,27" />
            </svg>
          </div>
 <div className="absolute h-6 w-6 pointer-events-none" style={{ left: '50%', bottom: '8%', opacity: '0.06', animation: 'hexRotate 35s linear infinite' }}>
            <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2" className="h-full w-full text-emerald-600">
              <polygon points="50,5 95,27 95,73 50,95 5,73 5,27" />
            </svg>
          </div>

        {/* 电路板纹理 */}

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 text-center">
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">选择门户入口</h2>
            <p className="mt-3 text-sm text-slate-500">点击卡片进入对应门户</p>
          </div>
          
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <Link href="/auth/investor/login" className="group block" style={{ animation: 'portalCardIn 0.6s ease-out 0.1s both' }}>
              <div className="relative h-full overflow-hidden rounded-2xl border border-blue-200/60 bg-white p-8 shadow-lg transition-all duration-500 hover:-translate-y-3 hover:scale-[1.02] hover:shadow-[0_24px_72px_rgba(59,130,246,0.25)] hover:border-blue-400" style={{ animation: "glowPulse 3s ease-in-out infinite" }}>
                <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-blue-100/30 blur-3xl transition-all group-hover:scale-150" />
                <div className="relative">
                    <div className="absolute right-0 top-0 flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-blue-600 transition-all duration-500 group-hover:bg-blue-600 group-hover:text-white group-hover:-rotate-45">
                      <ArrowRight className="h-4 w-4" />
                    </div>
 <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl text-white shadow-lg transition-transform group-hover:scale-110" style={{ backgroundImage: 'linear-gradient(135deg,#3b82f6,#06b6d4)' }}>
                      <Users className="h-7 w-7" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-900">投资者门户</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      浏览 RWA 资产产品、完成合格投资者认证、在线申购与赎回
                    </p>
                    <div className="mt-5 space-y-2.5 border-t border-blue-100/60 pt-4">
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="flex h-1.5 w-1.5 rounded-full bg-blue-500" />
                        合格投资者认证
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="flex h-1.5 w-1.5 rounded-full bg-blue-500" />
                        多链资产申购
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="flex h-1.5 w-1.5 rounded-full bg-blue-500" />
                        实时持仓与赎回
                      </div>
                    </div>
                  </div>
              </div>
            </Link>

            <Link href="/auth/issuer/login" className="group block" style={{ animation: 'portalCardIn 0.6s ease-out 0.2s both' }}>
              <div className="relative h-full overflow-hidden rounded-2xl border border-indigo-200/60 bg-white p-8 shadow-lg transition-all duration-500 hover:-translate-y-3 hover:scale-[1.02] hover:shadow-[0_24px_72px_rgba(99,102,241,0.25)] hover:border-indigo-400">
                <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-indigo-100/30 blur-3xl transition-all group-hover:scale-150" />
                <div className="relative">
                    <div className="absolute right-0 top-0 flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 transition-all duration-500 group-hover:bg-indigo-600 group-hover:text-white group-hover:-rotate-45">
                      <ArrowRight className="h-4 w-4" />
                    </div>
 <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl text-white shadow-lg transition-transform group-hover:scale-110" style={{ backgroundImage: 'linear-gradient(135deg,#4f46e5,#7c3aed)' }}>
                      <Building2 className="h-7 w-7" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-900">发行方门户</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      提交资产资料、发起发行申请、跟踪发行进度与资金募集
                    </p>
                    <div className="mt-5 space-y-2.5 border-t border-indigo-100/60 pt-4">
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="flex h-1.5 w-1.5 rounded-full bg-indigo-500" />
                        资产发行
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="flex h-1.5 w-1.5 rounded-full bg-indigo-500" />
                        快速匹配持牌券商
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="flex h-1.5 w-1.5 rounded-full bg-indigo-500" />
                        查看发行的RWA资产信息
                      </div>
                    </div>
                  </div>
              </div>
            </Link>

            <Link href="/auth/intermediary/login" className="group block" style={{ animation: 'portalCardIn 0.6s ease-out 0.3s both' }}>
              <div className="relative h-full overflow-hidden rounded-2xl border border-amber-200/60 bg-white p-8 shadow-lg transition-all duration-500 hover:-translate-y-3 hover:scale-[1.02] hover:shadow-[0_24px_72px_rgba(245,158,11,0.25)] hover:border-amber-400">
                <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-amber-100/30 blur-3xl transition-all group-hover:scale-150" />
                <div className="relative">
                    <div className="absolute right-0 top-0 flex h-9 w-9 items-center justify-center rounded-full bg-amber-50 text-amber-600 transition-all duration-500 group-hover:bg-amber-600 group-hover:text-white group-hover:-rotate-45">
                      <ArrowRight className="h-4 w-4" />
                    </div>
 <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl text-white shadow-lg transition-transform group-hover:scale-110" style={{ backgroundImage: 'linear-gradient(135deg,#f59e0b,#f97316)' }}>
                      <Layers className="h-7 w-7" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-900">中介机构门户</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      持牌券商与专业中介承接代币化、审计、合规与交付任务
                    </p>
                    <div className="mt-5 space-y-2.5 border-t border-amber-100/60 pt-4">
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="flex h-1.5 w-1.5 rounded-full bg-amber-500" />
                        代币化技术服务
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="flex h-1.5 w-1.5 rounded-full bg-amber-500" />
                        审计合规支持
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="flex h-1.5 w-1.5 rounded-full bg-amber-500" />
                        任务承接交付
                      </div>
                    </div>
                  </div>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Platform Stats */}
 <section className="relative overflow-hidden border-y border-slate-200/40 py-16 text-white" style={{ backgroundImage: 'linear-gradient(135deg,#050b18 0%,#172554 30%,#1d4ed8 62%,#0f766e 100%)' }}>
 <div className="absolute inset-0 " style={{ opacity: '0.08', backgroundImage: 'linear-gradient(rgba(255,255,255,0.65) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.65) 1px, transparent 1px)', backgroundSize: '36px 36px' }} />
 <div className="absolute top-10 h-52 w-52 rounded-full bg-cyan-300/18 blur-3xl" style={{ left: '4%' }} />
 <div className="absolute bottom-0 h-60 w-60 rounded-full bg-emerald-300/16 blur-3xl" style={{ right: '8%' }} />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative mb-12 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <Badge variant="outline" className="border-white/20 bg-white/10 px-4 py-1.5 text-sm text-white">
                平台概览
              </Badge>
              <h2 className="mt-4 text-3xl font-bold text-white">{t.landing.platformOverview}</h2>
              <p className="mt-2 text-blue-50/80">{t.landing.realtimeStats}</p>
            </div>
          </div>

          <div ref={statsRef} className="relative grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {platformMetricCards.map((item) => {
              const Icon = item.icon;
              const numVal = useCountUp(item.value, statsVisible);
              return (
                <div key={item.label} className="rounded-2xl border border-white/12 bg-white/10 p-5 shadow-[0_18px_50px_rgba(2,6,23,0.18)] backdrop-blur transition-all duration-500 hover:scale-[1.03] hover:shadow-[0_24px_60px_rgba(6,182,212,0.2)]" style={{ animation: `fadeInUp 0.5s ease-out ${item.value !== undefined ? '0.1s' : '0.3s'} both` }}>
                  <div className="flex items-center justify-between">
                    <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${item.bg}`}>
                      <Icon className={`h-5 w-5 ${item.accent}`} />
                    </div>
                    <span className="text-[11px] text-white/50">
                      <span className="inline-block h-2 w-2 rounded-full bg-cyan-400 animate-pulse mr-1 align-middle" />
                      实时概览
                    </span>
                  </div>
                  <p className="mt-6 text-4xl font-semibold tracking-tight text-white">{numVal}</p>
                  <p className="mt-2 text-sm text-white/74">{item.label}</p>
                  <div className="mt-4 flex items-center justify-between text-[11px]">
                    <span className="rounded-full border border-white/12 bg-white/10 px-2 py-1 font-medium text-white/88">
                      {item.trend}
                    </span>
                    <span className="text-right text-white/55">{item.status}</span>
                  </div>
                  {/* Mini sparkline bars - dynamic bounce */}
                  <div className="mt-3 flex items-end gap-[3px] h-8">
                    {(item.bars || []).map((h, i) => (
                      <div key={i} className="flex-1 rounded-sm"
                        style={{
                          height: h,
                          transformOrigin: 'bottom',
                          backgroundColor: `rgba(255,255,255,${0.12 + i * 0.04})`,
                          animation: statsVisible
                            ? `sparklineFill 0.6s ease-out ${i * 0.08}s both, barBounce ${1.8 + i * 0.3}s ease-in-out ${0.8 + i * 0.4}s infinite`
                            : 'none',
                        } as React.CSSProperties & { '--bar-base': string }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Platform Advantages - Enhanced Section */}
 <section id="advantages" className="relative overflow-hidden py-20 text-white scroll-mt-24" style={{ backgroundImage: 'linear-gradient(135deg,#0f172a 0%,#1e1b4b 38%,#1d4ed8 72%,#0f766e 100%)' }}>
 <div className="absolute inset-0 " style={{ opacity: '0.12', backgroundImage: 'linear-gradient(rgba(255,255,255,0.7) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.7) 1px, transparent 1px)', backgroundSize: '42px 42px' }} />
        <div className="absolute left-[-4%] top-12 h-56 w-56 rounded-full bg-cyan-300/25 blur-3xl" />
 <div className="absolute bottom-10 h-64 w-64 rounded-full bg-fuchsia-300/18 blur-3xl" style={{ right: '8%' }} />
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

          {/* Advantages Grid - Larger Cards with 3D tilt */}
          <div className="relative grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: Shield, color: 'cyan', title: t.landing.ercCompliance, desc: t.landing.ercComplianceDesc, tag: '合规代币化证券标准', border: 'hover:border-cyan-300/50', shadow: 'hover:shadow-[0_24px_58px_rgba(34,211,238,0.18)]', bg: 'bg-cyan-300/15', text: 'text-cyan-200', tagText: 'text-cyan-100' },
              { icon: Globe, color: 'indigo', title: t.landing.multiChain, desc: t.landing.multiChainDesc, tag: '多链部署、跨链互通', border: 'hover:border-indigo-300/50', shadow: 'hover:shadow-[0_24px_58px_rgba(129,140,248,0.18)]', bg: 'bg-indigo-300/15', text: 'text-indigo-200', tagText: 'text-indigo-100' },
              { icon: Lock, color: 'emerald', title: t.landing.kycAml, desc: t.landing.kycAmlDesc, tag: '严格的投资者认证体系', border: 'hover:border-emerald-300/50', shadow: 'hover:shadow-[0_24px_58px_rgba(52,211,153,0.18)]', bg: 'bg-emerald-300/15', text: 'text-emerald-200', tagText: 'text-emerald-100' },
              { icon: TrendingUp, color: 'amber', title: t.landing.navOracle, desc: t.landing.navOracleDesc, tag: '实时净值、权威数据', border: 'hover:border-amber-300/50', shadow: 'hover:shadow-[0_24px_58px_rgba(251,191,36,0.18)]', bg: 'bg-amber-300/15', text: 'text-amber-200', tagText: 'text-amber-100' },
              { icon: Activity, color: 'violet', title: t.landing.settlement, desc: t.landing.settlementDesc, tag: 'T+0 结算、高效流转', border: 'hover:border-violet-300/50', shadow: 'hover:shadow-[0_24px_58px_rgba(167,139,250,0.18)]', bg: 'bg-violet-300/15', text: 'text-violet-200', tagText: 'text-violet-100' },
              { icon: Clock, color: 'rose', title: t.landing.auditTrail, desc: t.landing.auditTrailDesc, tag: '完整审计、全程可追溯', border: 'hover:border-rose-300/50', shadow: 'hover:shadow-[0_24px_58px_rgba(251,113,133,0.18)]', bg: 'bg-rose-300/15', text: 'text-rose-200', tagText: 'text-rose-100' },
            ].map((card, idx) => {
              const Icon = card.icon;
              return (
                <div key={idx}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = (e.clientX - rect.left) / rect.width - 0.5;
                    const y = (e.clientY - rect.top) / rect.height - 0.5;
                    e.currentTarget.style.transform = `perspective(800px) rotateY(${x * 12}deg) rotateX(${-y * 12}deg) translateY(-4px)`;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'perspective(800px) rotateY(0deg) rotateX(0deg) translateY(0px)';
                  }}
                  className={`group rounded-2xl border border-white/12 bg-white/10 p-8 shadow-[0_18px_48px_rgba(2,6,23,0.18)] backdrop-blur transition-all duration-200 ease-out ${card.border} ${card.shadow}`}
                  style={{ transitionProperty: 'border-color, box-shadow', willChange: 'transform' }}>
                  <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl ${card.bg} transition-transform duration-700" style={{ animation: 'iconBreathe 3s ease-in-out infinite' }}>
                    <Icon className={`h-8 w-8 ${card.text}`} />
                  </div>
                  <h3 className="mb-3 text-xl font-bold text-white">{card.title}</h3>
                  <p className="leading-relaxed text-white/76">{card.desc}</p>
                  <div className="mt-4 border-t border-white/10 pt-4">
                    <p className={`text-sm font-medium ${card.tagText}`}>{card.tag}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Products Section */}
 <section ref={productsRef} id="products" className="relative overflow-hidden py-20 scroll-mt-24 text-white" style={{ backgroundImage: 'linear-gradient(135deg,#111827 0%,#1e293b 26%,#312e81 60%,#0f766e 100%)' }}>
        {/* Blockchain network background for products */}
 <div className="absolute inset-0 " style={{ opacity: '0.06' }}>
          <svg className="h-full w-full" preserveAspectRatio="none" viewBox="0 0 1200 600">
            <path d="M 100,100 L 300,200 L 600,120 L 900,250 L 1100,180" fill="none" stroke="rgba(34,211,238,0.5)" strokeWidth="1" strokeDasharray="4 6" style={{ animation: 'dataBeam 6s linear infinite' }} />
            <path d="M 100,300 L 350,420 L 700,350 L 1000,500 L 1100,420" fill="none" stroke="rgba(129,140,248,0.5)" strokeWidth="1" strokeDasharray="4 6" style={{ animation: 'dataBeam 8s linear infinite' }} />
            <path d="M 200,500 L 500,400 L 800,520 L 1100,400" fill="none" stroke="rgba(52,211,153,0.4)" strokeWidth="1" strokeDasharray="3 5" style={{ animation: 'dataBeam 7s linear infinite 1s' }} />
            {Array.from({ length: 6 }).map((_, i) => (
              <circle key={i} cx={[100,300,600,900,1100,700][i]} cy={[100,200,120,250,180,350][i]} r="0" fill="#22d3ee" style={{ animation: `nodeConnect ${3 + (i % 2)}s ease-in-out ${i * 0.8}s infinite` }} />
            ))}
          </svg>
        </div>
        {/* Floating hex decorations */}
 <div className="absolute text-6xl text-cyan-400/10 select-none" style={{ top: '15%', left: '8%', animation: 'hexFloat 12s ease-in-out infinite' }}>⬡</div>
 <div className="absolute text-4xl text-indigo-400/10 select-none" style={{ top: '30%', right: '12%', animation: 'hexFloat 15s ease-in-out infinite 2s' }}>⬡</div>
 <div className="absolute text-5xl text-emerald-400/10 select-none" style={{ left: '50%', bottom: '10%', animation: 'hexFloat 18s ease-in-out infinite 4s' }}>⬡</div>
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

          {/* Products Grid - with hover expand */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
            {/* Product 1 */}
 <div className="group/card relative overflow-hidden rounded-2xl border border-blue-200/70 transition-all duration-700" onMouseEnter={() => setHoveredCard(0)} onMouseLeave={() => setHoveredCard(null)} style={{ backgroundImage: 'linear-gradient(180deg,#ffffff 0%,#ecfeff 100%)', transitionDelay: productsVisible ? '0s' : '0s', opacity: productsVisible ? 1 : 0, transform: productsVisible ? (hoveredCard === 0 ? 'translateY(-0.5rem)' : 'translateY(0)') : 'translateY(40px)', transitionProperty: 'all, opacity, transform', borderColor: hoveredCard === 0 ? '#93c5fd' : undefined, boxShadow: hoveredCard === 0 ? '0 22px 54px rgba(34,211,238,0.25)' : undefined }}>
              <div className="p-6 pb-3 transition-all duration-500">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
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
              {/* Expandable detail panel - hidden by default, slides out on hover */}
              <div className="overflow-hidden transition-all duration-500" style={{ maxHeight: hoveredCard === 0 ? '10rem' : '0px' }}>
                <div className="border-t border-blue-200/50 px-6 py-4" style={{ animation: 'expandPanelIn 0.4s ease-out' }}>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">链上合约</p>
                      <p className="mt-1 font-mono text-xs text-slate-700 truncate">0x1a2b...8f3c</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">申购状态</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                        <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" style={{ animation: 'signalDot 2s ease-in-out infinite' }} />
                        开放申购
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">到期日</p>
                      <p className="mt-1 text-xs text-slate-700">2026-12-31</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">管理人</p>
                      <p className="mt-1 text-xs text-slate-700">Starrysea AMC</p>
                    </div>
                  </div>
                  <div className="mt-3 h-px bg-gradient-to-r from-transparent via-blue-300/40 to-transparent" />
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
 <div className="group/card relative overflow-hidden rounded-2xl border border-indigo-200/70 transition-all duration-700" onMouseEnter={() => setHoveredCard(1)} onMouseLeave={() => setHoveredCard(null)} style={{ backgroundImage: 'linear-gradient(180deg,#ffffff 0%,#eef2ff 100%)', transitionDelay: productsVisible ? '0.12s' : '0s', opacity: productsVisible ? 1 : 0, transform: productsVisible ? (hoveredCard === 1 ? 'translateY(-0.5rem)' : 'translateY(0)') : 'translateY(40px)', transitionProperty: 'all, opacity, transform', borderColor: hoveredCard === 1 ? '#a5b4fc' : undefined, boxShadow: hoveredCard === 1 ? '0 22px 54px rgba(99,102,241,0.25)' : undefined }}>
              <div className="p-6 pb-3 transition-all duration-500">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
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
              <div className="overflow-hidden transition-all duration-500" style={{ maxHeight: hoveredCard === 1 ? '10rem' : '0px' }}>
                <div className="border-t border-indigo-200/50 px-6 py-4" style={{ animation: 'expandPanelIn 0.4s ease-out' }}>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">链上合约</p>
                      <p className="mt-1 font-mono text-xs text-slate-700 truncate">0x3c5d...1a9e</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">申购状态</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-indigo-600">
                        <span className="inline-flex h-2 w-2 rounded-full bg-indigo-500" style={{ animation: 'signalDot 2s ease-in-out infinite' }} />
                        开放申购
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">到期日</p>
                      <p className="mt-1 text-xs text-slate-700">2027-06-30</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">管理人</p>
                      <p className="mt-1 text-xs text-slate-700">Starrysea AMC</p>
                    </div>
                  </div>
                  <div className="mt-3 h-px bg-gradient-to-r from-transparent via-indigo-300/40 to-transparent" />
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
 <div className="group/card relative overflow-hidden rounded-2xl border border-rose-200/70 transition-all duration-700" onMouseEnter={() => setHoveredCard(2)} onMouseLeave={() => setHoveredCard(null)} style={{ backgroundImage: 'linear-gradient(180deg,#ffffff 0%,#fff1f2 100%)', transitionDelay: productsVisible ? '0.24s' : '0s', opacity: productsVisible ? 1 : 0, transform: productsVisible ? (hoveredCard === 2 ? 'translateY(-0.5rem)' : 'translateY(0)') : 'translateY(40px)', transitionProperty: 'all, opacity, transform', borderColor: hoveredCard === 2 ? '#fda4af' : undefined, boxShadow: hoveredCard === 2 ? '0 22px 54px rgba(244,63,94,0.25)' : undefined }}>
              <div className="p-6 pb-3 transition-all duration-500">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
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
              <div className="overflow-hidden transition-all duration-500" style={{ maxHeight: hoveredCard === 2 ? '10rem' : '0px' }}>
                <div className="border-t border-rose-200/50 px-6 py-4" style={{ animation: 'expandPanelIn 0.4s ease-out' }}>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">链上合约</p>
                      <p className="mt-1 font-mono text-xs text-slate-700 truncate">0x8f2e...4c7a</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">申购状态</p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-rose-600">
                        <span className="inline-flex h-2 w-2 rounded-full bg-rose-500" style={{ animation: 'signalDot 2s ease-in-out infinite' }} />
                        开放申购
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">到期日</p>
                      <p className="mt-1 text-xs text-slate-700">2026-09-30</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">管理人</p>
                      <p className="mt-1 text-xs text-slate-700">Starrysea AMC</p>
                    </div>
                  </div>
                  <div className="mt-3 h-px bg-gradient-to-r from-transparent via-rose-300/40 to-transparent" />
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
 {mounted && <section id="partners" className="relative overflow-hidden py-20 scroll-mt-24 text-white" style={{ backgroundImage: 'linear-gradient(135deg,#0b1220 0%,#182448 28%,#27245d 60%,#114d4a 100%)' }}>
 <div className="absolute inset-0 " style={{ opacity: '0.1', backgroundImage: 'linear-gradient(rgba(255,255,255,0.7) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.7) 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
 <div className="absolute inset-0 " style={{ opacity: '0.7' }}>
 <div className="absolute top-14 h-52 w-52 rounded-full bg-sky-300/20 blur-3xl" style={{ left: '6%' }} />
 <div className="absolute bottom-10 h-60 w-60 rounded-full bg-emerald-300/18 blur-3xl" style={{ right: '12%' }} />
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
<Link href="/auth/intermediary/register">
<Button variant="outline" className="gap-2 border-white/20 bg-white/10 text-white hover:bg-white/15">
机构入驻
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
 <div className="rounded-2xl border border-white/12 p-8 text-center shadow-[0_20px_52px_rgba(2,6,23,0.22)] backdrop-blur" style={{ backgroundImage: 'linear-gradient(135deg,rgba(255,255,255,0.12) 0%,rgba(16,185,129,0.10) 100%)' }}>
            <h3 className="mb-2 text-2xl font-bold text-white">成为合作伙伴</h3>
            <p className="mb-6 text-white/72">RWA项目发行方、持牌券商、基金秘书、律师事务所、会计审计机构、安全审计机构均可申请入驻</p>
            <div className="flex flex-col justify-center gap-4 sm:flex-row">
                <Link href="/auth/issuer/register">
 <Button className="gap-2 text-white shadow-[0_8px_24px_rgba(16,185,129,0.35)] transition-all hover:scale-105 hover:shadow-[0_12px_32px_rgba(16,185,129,0.5)]" style={{ backgroundImage: 'linear-gradient(135deg,#1d4ed8 0%,#0ea5e9 50%,#10b981 100%)' }}>
                    <Building2 className="h-4 w-4" />
                    注册RWA项目发行方
                  </Button>
                </Link>

              <Link href="/auth/intermediary/register">
                <Button variant="outline" className="gap-2 border-white/25 bg-white/5 text-white backdrop-blur-sm transition-all hover:scale-105 hover:border-white/40 hover:bg-white/10">
                  <Shield className="h-4 w-4" />
                  注册RWA项目中介服务机构
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>}

 <section id="contact" className="relative overflow-hidden border-t border-slate-200/50 py-20 scroll-mt-24 text-white" style={{ backgroundImage: 'linear-gradient(135deg,#081225 0%,#1e3a8a 36%,#115e59 100%)' }}>
        {/* Blockchain hex grid background */}
 <div className="absolute inset-0 " style={{ opacity: '0.06' }}>
          <svg className="h-full w-full" preserveAspectRatio="none" viewBox="0 0 1200 600">
            <defs>
              <pattern id="hexGrid" width="60" height="104" patternUnits="userSpaceOnUse">
                <polygon points="30,0 60,17.3 60,52 30,69.3 0,52 0,17.3" fill="none" stroke="rgba(34,211,238,0.3)" strokeWidth="0.5" />
                <polygon points="30,104 60,86.7 60,52 30,69.3 0,52 0,86.7" fill="none" stroke="rgba(34,211,238,0.3)" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect width="1200" height="600" fill="url(#hexGrid)" />
          </svg>
        </div>
 <div className="absolute text-5xl text-cyan-400/10 select-none" style={{ top: '20%', right: '8%', animation: 'hexFloat 14s ease-in-out infinite' }}>⬡</div>
 <div className="absolute text-4xl text-emerald-400/10 select-none" style={{ left: '5%', bottom: '15%', animation: 'hexFloat 16s ease-in-out infinite 3s' }}>⬡</div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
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
              可从首页直接进入对应门户，也可联系平台支持协助开通账户与配置权限。
            </div>
          </div>

          <div className="mb-6 grid gap-4 lg:grid-cols-3">
            <div className="group/card rounded-2xl border border-white/12 bg-white/10 p-4 shadow-[0_18px_46px_rgba(2,6,23,0.18)] backdrop-blur transition-all duration-500 hover:-translate-y-1 hover:border-cyan-400/30 hover:shadow-[0_24px_58px_rgba(34,211,238,0.12)]">
              <p className="text-[11px] uppercase tracking-[0.16em] text-cyan-100/80">对接主题</p>
              <p className="mt-2 text-lg font-semibold text-white">发行项目接入</p>
              <p className="mt-2 text-sm text-white/68">面向发行方与项目团队，覆盖资产建档、机构指派与首发提审主线。</p>
              <div className="mt-3 text-[10px] text-cyan-300/60 opacity-0 transition-opacity duration-500 group-hover/card:opacity-100">
                <span className="inline-flex h-1.5 w-1.5 rounded-full bg-cyan-400" style={{ animation: 'signalDot 2s ease-in-out infinite' }} />
                <span className="ml-1.5">链上服务节点在线</span>
              </div>
            </div>
            <div className="group/card relative rounded-2xl border border-white/12 bg-white/10 p-4 shadow-[0_18px_46px_rgba(2,6,23,0.18)] backdrop-blur transition-all duration-500 hover:-translate-y-1 hover:border-emerald-400/30 hover:shadow-[0_24px_58px_rgba(52,211,153,0.12)]">
              <p className="text-[11px] uppercase tracking-[0.16em] text-emerald-100/80">对接主题</p>
              <p className="mt-2 text-lg font-semibold text-white">中介协作入驻</p>
              <p className="mt-2 text-sm text-white/68">面向持牌券商、基金秘书与专业中介，覆盖任务协作、钱包维护与审核流程。</p>
              <div className="mt-3 text-[10px] text-emerald-300/60 opacity-0 transition-opacity duration-500 group-hover/card:opacity-100">
                <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" style={{ animation: 'signalDot 2s ease-in-out infinite 0.3s' }} />
                <span className="ml-1.5">协作合约已部署</span>
              </div>
            </div>
            <div className="group/card relative rounded-2xl border border-white/12 bg-white/10 p-4 shadow-[0_18px_46px_rgba(2,6,23,0.18)] backdrop-blur transition-all duration-500 hover:-translate-y-1 hover:border-amber-400/30 hover:shadow-[0_24px_58px_rgba(251,191,36,0.12)]">
              <p className="text-[11px] uppercase tracking-[0.16em] text-amber-100/80">对接主题</p>
              <p className="mt-2 text-lg font-semibold text-white">投资者服务体验</p>
              <p className="mt-2 text-sm text-white/68">面向投资者与业务团队，覆盖准入认证、产品浏览、申购与状态回跳链路。</p>
              <div className="mt-3 text-[10px] text-amber-300/60 opacity-0 transition-opacity duration-500 group-hover/card:opacity-100">
                <span className="inline-flex h-1.5 w-1.5 rounded-full bg-amber-400" style={{ animation: 'signalDot 2s ease-in-out infinite 0.6s' }} />
                <span className="ml-1.5">认证节点已就绪</span>
              </div>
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
                <CardDescription className="text-white/70">登录注册、投资者准入、账户开通与流程支持</CardDescription>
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
                <CardDescription className="text-white/70">平台接待、合作沟通与项目启动会议</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-white/78">
                <p className="font-medium text-white">香港中环金融街 8 号</p>
                <p>Starrysea RWA Innovation Suite</p>
              </CardContent>
            </Card>
          </div>

          {/* 社媒板块 - 海外社交媒体 */}
          <div className="mt-10 border-t border-white/12 pt-8">
            <div className="mb-6 text-center">
              <Badge variant="outline" className="mb-3 border-white/20 bg-white/10 px-4 py-1.5 text-sm text-white">
                关注我们
              </Badge>
              <h3 className="text-xl font-semibold text-white">在社交媒体上跟随 Starrysea</h3>
              <p className="mx-auto mt-2 max-w-xl text-sm text-blue-50/80">追踪 RWA 资产上链进度、平台公告与行业洞察，第一时间获取新项目动态。</p>
            </div>
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-3">
              {[
                { name: 'X', href: 'https://x.com/StarryseaRWA', desc: 'X (Twitter)', icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.03l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg> },
                { name: 'LinkedIn', href: 'https://www.linkedin.com/company/starrysea', desc: 'LinkedIn', icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z"/></svg> },
                { name: 'Telegram', href: 'https://t.me/StarryseaRWA', desc: 'Telegram', icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M23.91 3.79L20.3 20.84c-.25 1.21-.98 1.5-2 .94l-5.5-4.07-2.7 2.6c-.3.3-.55.56-1.13.56l.4-5.72 10.3-9.3c.45-.4-.1-.6-.7-.2L6.2 13.27l-5.38-1.7c-1.16-.36-1.18-1.16.25-1.72l21.04-8.1c.97-.36 1.82.22 1.5 1.04z"/></svg> },
                { name: 'Discord', href: 'https://discord.gg/starrysea', desc: 'Discord', icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028 14.09 14.09 0 001.226-1.994.076.076 0 00-.041-.106 13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg> },
                { name: 'Medium', href: 'https://medium.com/@starrysea', desc: 'Medium', icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M13.54 12.189c0-1.806-.612-3.27-1.835-4.39-.366-.336-.82-.601-1.36-.795-.54-.194-1.16-.291-1.86-.291H2v11.388h6.485c.665 0 1.276-.097 1.834-.291.558-.194 1.034-.46 1.428-.795 1.193-1.12 1.79-2.59 1.79-4.39v-.436zm-2.07.437c0 1.12-.298 2.01-.895 2.67-.597.66-1.443.99-2.54.99H4.07V8.569h3.966c1.097 0 1.943.33 2.54.99.597.66.895 1.55.895 2.67v.397zM22 12.189c0-1.806-.612-3.27-1.835-4.39-.366-.336-.82-.601-1.36-.795-.54-.194-1.16-.291-1.86-.291h-6.485v11.388h6.485c.665 0 1.276-.097 1.834-.291.558-.194 1.034-.46 1.428-.795 1.193-1.12 1.79-2.59 1.79-4.39v-.436zm-2.07.437c0 1.12-.298 2.01-.895 2.67-.597.66-1.443.99-2.54.99h-3.966V8.569h3.966c1.097 0 1.943.33 2.54.99.597.66.895 1.55.895 2.67v.397z"/></svg> },
                { name: 'GitHub', href: 'https://github.com/Starrysea-Lab', desc: 'GitHub', icon: <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.6.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.045.138 3.004.404 2.291-1.552 3.297-1.23 3.297-1.23.654 1.653.243 2.874.12 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/></svg> },
              ].map((s) => (
                <a
                  key={s.name}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm text-white/85 backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-cyan-400/40 hover:bg-white/15 hover:text-white"
                  title={s.desc}
                >
                  <span className="text-white/70 transition-colors group-hover:text-cyan-300">{s.icon}</span>
                  <span className="font-medium">{s.name}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
 <footer className="border-t border-slate-200/20 py-8 text-white/72" style={{ backgroundImage: 'linear-gradient(135deg,#07111f 0%,#0f172a 100%)' }}>
        {/* Blockchain network status bar - clickable */}
        <div className="mb-6 flex items-center justify-center gap-6 text-[10px] text-white/40 flex-wrap">
          {[
            { name: 'Ethereum', block: '21,345,872', tps: '12.4', delay: '0s' },
            { name: 'Polygon', block: '68,214,530', tps: '48.2', delay: '0.4s' },
            { name: 'Arbitrum', block: '312,847,196', tps: '65.1', delay: '0.8s' },
            { name: 'Optimism', block: '189,452,301', tps: '38.7', delay: '1.2s' },
            { name: 'Base', block: '95,623,844', tps: '52.9', delay: '1.6s' },
          ].map((chain) => (
            <button key={chain.name} onClick={() => setExpandedChain(expandedChain === chain.name ? null : chain.name)}
              className="flex items-center gap-1.5 transition-colors hover:text-white/60 relative">
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" style={{ animation: `signalDot 2s ease-in-out infinite ${chain.delay}` }} />
              {chain.name}
              {expandedChain === chain.name && (
                <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap text-[8px] text-emerald-400/70 mt-1" style={{ animation: 'fadeInUp 0.2s ease-out' }}>
                  #{chain.block} · {chain.tps} TPS
                </span>
              )}
            </button>
          ))}
          <span className="text-white/20">|</span>
          <span className="text-emerald-400/60">所有链上服务正常</span>
        </div>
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
              <span className="text-white/20">|</span>
              <span>{t.landing.multiChainDeploy}</span>
              <span className="text-white/20">|</span>
              <span>{t.landing.kycCompliant}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
