'use client';

/**
 * 仓单凭证数字化 · 营销官网页（/warehouse，V9.90；V9.99 浅色化对齐门户风格）
 * 只展示仓单凭证数字化、质押借款业务内容；「去质押借款」CTA 跳三方联合授权页。
 * 浅色风格与发行方门户 / 金融机构后台一致（白底 + emerald 强调色）。
 */

import Link from 'next/link';
import { useI18n } from '@/i18n';
import { Globe } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { WAREHOUSE_L10N } from './l10n';
import {
  ArrowRight, Warehouse, Lock, Coins, FileCheck2, ShieldCheck, Percent, Mail,
  BadgeCheck, PackageSearch, Landmark, Repeat, FileSignature,
} from 'lucide-react';

export default function WarehouseLandingPage() {
  const { language, setLanguage } = useI18n();
  const L = WAREHOUSE_L10N[language] ?? WAREHOUSE_L10N.zh;

  const stepIcons = [FileCheck2, Coins, FileSignature, Lock, BadgeCheck, Repeat, Coins];
  const flowSteps = L.steps.map((s, i) => ({ ...s, icon: stepIcons[i] }));
  const features = [
    { icon: Percent, title: L.featTransparent, desc: L.featTransparentDesc },
    { icon: BadgeCheck, title: L.featDualReview, desc: L.featDualReviewDesc },
    { icon: ShieldCheck, title: L.featCustody, desc: L.featCustodyDesc },
    { icon: PackageSearch, title: L.featWarehouseSync, desc: L.featWarehouseSyncDesc },
  ];

  const metrics = [
    { label: L.metricCurrency, value: 'USD 等值' },
    { label: L.metricOnline, value: L.metricTraceable },
    { label: L.metricWarehouse, value: L.metricLocked },
    { label: L.metricReview, value: L.metricReviewV },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-emerald-50/40 text-slate-900">
      {/* 导航 */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-500 text-white shadow-md shadow-emerald-500/25">
              <Warehouse className="h-5 w-5" />
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900">
              Starrysea <span className="text-emerald-600">{L.brandTail}</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-8 text-sm text-slate-600 md:flex">
            <a href="#flow" className="transition-colors hover:text-emerald-600">{L.navFlow}</a>
            <a href="#features" className="transition-colors hover:text-emerald-600">{L.navFeatures}</a>
            <a href="#faq" className="transition-colors hover:text-emerald-600">{L.navFaq}</a>
            <a href="#contact" className="transition-colors hover:text-emerald-600">{L.navContact}</a>
          </nav>
          <div className="flex items-center gap-3">
            {/* V9.108：三语切换下拉（简/繁/英） */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-emerald-300 hover:text-emerald-700">
                  <Globe className="h-3.5 w-3.5" />
                  {language === 'zh' ? '简体中文' : language === 'zh-Hant' ? '繁體中文' : 'English'}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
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
            <Link
              href="/auth/huiyin/authorize?from=warehouse"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-emerald-600/25 transition-all hover:bg-emerald-700 hover:shadow-emerald-600/40"
            >
              {L.ctaPledge} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: 'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(16,185,129,0.12), transparent), radial-gradient(ellipse 60% 50% at 80% 20%, rgba(34,211,238,0.08), transparent)' }}
        />
        <div className="relative mx-auto max-w-6xl px-6 py-24 text-center sm:py-28">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-sm text-emerald-700">
            <Lock className="h-3.5 w-3.5" /> {L.badge}
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-black leading-tight tracking-tight text-slate-900 sm:text-6xl">
            大宗商品仓单
            <span className="bg-gradient-to-r from-emerald-600 via-cyan-500 to-emerald-600 bg-clip-text text-transparent"> {L.heroB}</span>
            ，<br className="hidden sm:block" />{L.heroC}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-slate-500 sm:text-lg">
            {L.heroSub}
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href="/auth/huiyin/authorize?from=warehouse"
              className="group inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-8 py-4 text-base font-bold text-white shadow-lg shadow-emerald-600/30 transition-all hover:scale-[1.03] hover:bg-emerald-700 hover:shadow-emerald-600/45"
            >
              去质押借款
              <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </Link>
            <a
              href="/auth/wms/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-4 text-base font-semibold text-slate-700 shadow-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50/50"
            >
              <Warehouse className="h-5 w-5 text-emerald-600" /> {L.entryWarehouse}
            </a>
            <a
              href="/auth/scf/login"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-4 text-base font-semibold text-slate-700 shadow-sm transition-colors hover:border-emerald-300 hover:bg-emerald-50/50"
            >
              <Landmark className="h-5 w-5 text-emerald-600" /> 金融机构后台
            </a>
          </div>
          {/* 关键指标 */}
          <div className="mx-auto mt-16 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
            {metrics.map((m) => (
              <div key={m.label} className="rounded-xl border border-slate-200 bg-white px-4 py-5 shadow-sm">
                <div className="text-2xl font-black text-emerald-600">{m.value}</div>
                <div className="mt-1 text-xs text-slate-500">{m.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 质押流程 */}
      <section id="flow" className="border-t border-slate-100 bg-slate-50/80 py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="text-sm font-semibold uppercase tracking-widest text-emerald-600">{L.flowBadge}</span>
            <h2 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">{L.flowTitle}</h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-slate-500">
              全流程线上化：{L.flowLead}
            </p>
          </div>
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {flowSteps.map((s, i) => (
              <div key={s.title} className="group relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:border-emerald-300 hover:shadow-md">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/10 to-cyan-500/10 text-emerald-600 ring-1 ring-emerald-500/25">
                    <s.icon className="h-5 w-5" />
                  </span>
                  <span className="text-3xl font-black text-slate-100 transition-colors group-hover:text-emerald-500/25">{String(i + 1).padStart(2, '0')}</span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">{s.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 text-center">
            <Link
              href="/auth/huiyin/authorize?from=warehouse"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-8 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-600/30 transition-all hover:scale-[1.02] hover:bg-emerald-700"
            >
              {L.ctaPledge} <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 产品优势 */}
      <section id="features" className="py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="text-sm font-semibold uppercase tracking-widest text-emerald-600">{L.featBadge}</span>
            <h2 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">{L.featTitle}</h2>
          </div>
          <div className="mt-14 grid gap-6 sm:grid-cols-2">
            {features.map((f) => (
              <div key={f.title} className="flex gap-5 rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition-all hover:border-emerald-300 hover:shadow-md">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/10 to-cyan-500/10 text-emerald-600 ring-1 ring-emerald-500/25">
                  <f.icon className="h-6 w-6" />
                </span>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{f.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 常见问题 */}
      <section id="faq" className="border-t border-slate-100 bg-slate-50/80 py-24">
        <div className="mx-auto max-w-3xl px-6">
          <div className="text-center">
            <span className="text-sm font-semibold uppercase tracking-widest text-emerald-600">{L.faqBadge}</span>
            <h2 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">{L.faqTitle}</h2>
          </div>
          <div className="mt-12 space-y-4">
            {[
              { q: L.faqQ1, a: L.faqA1 },
              { q: L.faqQ2, a: L.faqA2 },
              { q: L.faqQ3, a: L.faqA3 },
            ].map((item) => (
              <div key={item.q} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Landmark className="h-4 w-4 text-emerald-600" /> {item.q}
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-slate-500">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 联系我们 */}
      <section id="contact" className="border-t border-slate-100 py-24">
        <div className="mx-auto max-w-3xl px-6">
          <div className="text-center">
            <span className="text-sm font-semibold uppercase tracking-widest text-emerald-600">{L.contactBadge}</span>
            <h2 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">{L.contactTitle}</h2>
            <p className="mx-auto mt-4 text-sm leading-6 text-slate-500 sm:text-base">
              {L.contactLead}
            </p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            <a
              href="mailto:business@starrysea.io"
              className="group rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition-all hover:border-emerald-300 hover:shadow-md"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/10 to-cyan-500/10 text-emerald-600 ring-1 ring-emerald-500/25">
                <Mail className="h-6 w-6" />
              </span>
              <p className="mt-4 text-[11px] uppercase tracking-[0.16em] text-slate-400">{L.contactBiz}</p>
              <p className="mt-1 text-lg font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">business@starrysea.io</p>
              <p className="mt-2 text-sm text-slate-500">{L.contactBizDesc}</p>
            </a>
            <a
              href="mailto:support@starrysea.io"
              className="group rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition-all hover:border-emerald-300 hover:shadow-md"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/10 to-cyan-500/10 text-emerald-600 ring-1 ring-emerald-500/25">
                <Mail className="h-6 w-6" />
              </span>
              <p className="mt-4 text-[11px] uppercase tracking-[0.16em] text-slate-400">{L.contactSupport}</p>
              <p className="mt-1 text-lg font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">support@starrysea.io</p>
              <p className="mt-2 text-sm text-slate-500">{L.contactSupportDesc}</p>
            </a>
          </div>
        </div>
      </section>

      {/* 底部 CTA */}
      <section className="relative overflow-hidden border-t border-slate-100 py-24">
        <div
          className="pointer-events-none absolute inset-0"
          style={{ backgroundImage: 'radial-gradient(ellipse 60% 80% at 50% 110%, rgba(16,185,129,0.12), transparent)' }}
        />
        <div className="relative mx-auto max-w-3xl px-6 text-center">
          <Coins className="mx-auto h-10 w-10 text-emerald-600" />
          <h2 className="mt-6 text-3xl font-bold text-slate-900 sm:text-4xl">{L.ctaFinal}</h2>
          <p className="mt-4 text-sm leading-6 text-slate-500 sm:text-base">
            {L.ctaLead}
          </p>
          <Link
            href="/auth/huiyin/authorize?from=warehouse"
            className="group mt-10 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-10 py-4 text-lg font-bold text-white shadow-lg shadow-emerald-600/30 transition-all hover:scale-[1.03] hover:bg-emerald-700 hover:shadow-emerald-600/45"
          >
            去质押借款
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </section>

      {/* 页脚 */}
      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-xs text-slate-500 sm:flex-row">
          <div className="flex items-center gap-2">
            <Warehouse className="h-4 w-4" />
            Starrysea 仓单凭证数字化
          </div>
        </div>
      </footer>
    </div>
  );
}
