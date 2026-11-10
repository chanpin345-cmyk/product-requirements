'use client';

/**
 * 仓单代币化 · 营销官网页（/warehouse，V9.90；V9.99 浅色化对齐门户风格）
 * 只展示仓单代币化、质押借款业务内容；「去质押借款」CTA 跳三方联合授权页。
 * 浅色风格与发行方门户 / 金融机构后台一致（白底 + emerald 强调色）。
 */

import Link from 'next/link';
import {
  ArrowRight, Warehouse, Lock, Coins, FileCheck2, ShieldCheck, Percent, Mail,
  BadgeCheck, PackageSearch, Landmark, Repeat, FileSignature,
} from 'lucide-react';

const flowSteps = [
  { icon: FileCheck2, title: '申请授信额度', desc: '登录后提交企业预授信申请（客户信息清单 + 香港/内地两套材料），金融机构双岗审批生效后获得授信额度。' },
  { icon: Coins, title: '仓单代币化', desc: '提交铸币申请并随附五类单据，中介机构部署合约、托管系统铸造 RWA 代币至商户地址——仓单变为链上可质押资产。' },
  { icon: FileSignature, title: '发起质押申请', desc: '选择仓单与质押品类数量，上传补充材料并填写用款计划，提交后待仓库锁仓。' },
  { icon: Lock, title: '仓库锁仓', desc: '保税仓核对货物并上传锁仓凭证，锁仓完成后该笔申请进入金融机构审批。' },
  { icon: BadgeCheck, title: '金融机构审批定价', desc: '业务双岗人工核定放款要素，线下磋商结果直接落到系统；核定通过后待商户入池。' },
  { icon: Repeat, title: 'RWA 代币入池', desc: '商户将仓单对应的 RWA 代币签名转入金融机构质押池托管，链上记录可查。' },
  { icon: Coins, title: 'USDC 放款到账', desc: '财务双岗核验入池凭证后，核定金额 USDC 由金融机构管理员钱包直接转至商户 MPC 钱包。' },
];

const features = [
  { icon: Percent, title: '额度核定透明', desc: '按仓单商品报关价总估值核定可借额度，授信硬约束，多笔占用实时计算。' },
  { icon: BadgeCheck, title: '四岗位双人复核', desc: '业务线（运营专员/业务主管）与财务线（财务专员/财务管理岗）强制换人复核，留痕全量可审计。' },
  { icon: ShieldCheck, title: 'RWA 代币质押池托管', desc: '代币入池与放款全程托管系统执行，双指令跨系统异步核对，链上哈希可查。' },
  { icon: PackageSearch, title: '仓库锁仓联动', desc: '保税仓 WMS 后台上传锁仓凭证，货物状态与质押流程实时联动。' },
];

const metrics = [
  { label: '放款币种', value: 'USDC' },
  { label: '线上化流程', value: '全程可查' },
  { label: '仓库联动', value: '锁仓保障' },
  { label: '内控复核', value: '双人四岗' },
];

export default function WarehouseLandingPage() {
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
              Starrysea <span className="text-emerald-600">仓单代币化</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-8 text-sm text-slate-600 md:flex">
            <a href="#flow" className="transition-colors hover:text-emerald-600">质押流程</a>
            <a href="#features" className="transition-colors hover:text-emerald-600">产品优势</a>
            <a href="#faq" className="transition-colors hover:text-emerald-600">常见问题</a>
            <a href="#contact" className="transition-colors hover:text-emerald-600">联系我们</a>
          </nav>
          <Link
            href="/auth/huiyin/authorize?from=warehouse"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-emerald-600/25 transition-all hover:bg-emerald-700 hover:shadow-emerald-600/40"
          >
            去质押借款 <ArrowRight className="h-4 w-4" />
          </Link>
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
            <Lock className="h-3.5 w-3.5" /> 仓单 RWA · 质押借款
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-black leading-tight tracking-tight text-slate-900 sm:text-6xl">
            大宗商品仓单
            <span className="bg-gradient-to-r from-emerald-600 via-cyan-500 to-emerald-600 bg-clip-text text-transparent"> 一步代币化</span>
            ，<br className="hidden sm:block" />质押即得流动资金
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-slate-500 sm:text-lg">
            将仓库大宗商品仓单代币化为 RWA 资产，质押给金融机构质押池即可获得 USDC 借款——
            货物锁仓在仓、代币托管在池、放款直达钱包。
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
              <Warehouse className="h-5 w-5 text-emerald-600" /> 仓库后台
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
            <span className="text-sm font-semibold uppercase tracking-widest text-emerald-600">质押借款流程</span>
            <h2 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">从授信到放款，七步完成</h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-slate-500">
              全流程线上化：授信申请 → 仓单代币化 → 质押申请 → 仓库锁仓 → 金融机构审批 → 代币入池 → USDC 放款到账，每个环节留痕可查。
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
              去质押借款 <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 产品优势 */}
      <section id="features" className="py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center">
            <span className="text-sm font-semibold uppercase tracking-widest text-emerald-600">产品优势</span>
            <h2 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">合规内控，资产安全</h2>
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
            <span className="text-sm font-semibold uppercase tracking-widest text-emerald-600">常见问题</span>
            <h2 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">关于质押借款</h2>
          </div>
          <div className="mt-12 space-y-4">
            {[
              { q: '什么样的仓单可以质押？', a: '保税仓出具的大宗商品仓单（已铸币为 RWA 代币）均可发起质押申请，按品类报关价总估值与质押率上限核定可借金额。' },
              { q: '借款用什么币种发放？', a: '放款使用 USDC 稳定币，直达商户 MPC 钱包，融资资金即时可用于经营周转。' },
              { q: '审核要多久？', a: '仓库锁仓后金融机构业务双岗定价审批，财务双岗核验放款；全程线上流转，驳回会逐级给出明确意见。' },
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
            <span className="text-sm font-semibold uppercase tracking-widest text-emerald-600">联系我们</span>
            <h2 className="mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">对接仓单质押业务团队</h2>
            <p className="mx-auto mt-4 text-sm leading-6 text-slate-500 sm:text-base">
              对仓单代币化与质押借款业务有任何疑问，欢迎通过邮箱与我们联系。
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
              <p className="mt-4 text-[11px] uppercase tracking-[0.16em] text-slate-400">业务对接</p>
              <p className="mt-1 text-lg font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">business@starrysea.io</p>
              <p className="mt-2 text-sm text-slate-500">仓单代币化与质押借款业务咨询、合作洽谈</p>
            </a>
            <a
              href="mailto:support@starrysea.io"
              className="group rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition-all hover:border-emerald-300 hover:shadow-md"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/10 to-cyan-500/10 text-emerald-600 ring-1 ring-emerald-500/25">
                <Mail className="h-6 w-6" />
              </span>
              <p className="mt-4 text-[11px] uppercase tracking-[0.16em] text-slate-400">技术支持</p>
              <p className="mt-1 text-lg font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">support@starrysea.io</p>
              <p className="mt-2 text-sm text-slate-500">账户问题、系统使用与操作支持</p>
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
          <h2 className="mt-6 text-3xl font-bold text-slate-900 sm:text-4xl">让仓单里的货物，变成账上的资金</h2>
          <p className="mt-4 text-sm leading-6 text-slate-500 sm:text-base">
            登录发行方门户，发起质押借款申请——仓库锁仓、金融机构审批、代币入池、USDC 放款，全程线上完成。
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
            Starrysea RWA · 仓单代币化
          </div>
          <span>演示环境 · 业务以实际合同为准</span>
        </div>
      </footer>
    </div>
  );
}
