'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Building2, FileText, Landmark, Warehouse as WarehouseIcon, ShieldCheck, TrendingUp, Users, Coins, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useWarehouseCreditSignal } from '@/lib/warehouse-credit-application';
import { useWarehouseTokenizationSignal, getAllReceiptsWithState } from '@/lib/warehouse-tokenization';
import { useAdminWhitelistSignal } from '@/lib/admin-whitelist';
import {
  getAdminDashboardStats, getAdminCreditTrend, getAdminRecentActivities, getAdminOrgSummary, adminActivityMeta,
  getAdminOrgOptions, type AdminOrgFilter, type AdminActivityKind,
} from '@/lib/admin-ops';
import { CreditTrendChart } from '@/components/admin/credit-trend-chart';

/**
 * 平台管理后台 · B 端运营数据看板（V9.132）
 * 授信申请（warehouse-credit-application）+ 质押（warehouse-tokenization）+ 入驻白名单（admin-whitelist）
 * 实时聚合：指标卡 / 近 30 天授信趋势 / 最近动态 / 机构维度汇总。授信库无种子——空态是常态，设计为一等公民。
 */
export default function AdminDashboardPage() {
  const [mounted, setMounted] = useState(false);
  const creditSignal = useWarehouseCreditSignal();
  const tokenSignal = useWarehouseTokenizationSignal();
  const wlSignal = useAdminWhitelistSignal();
  const [orgFilter, setOrgFilter] = useState<AdminOrgFilter>('all');
  useEffect(() => setMounted(true), []);

  const stats = useMemo(() => (mounted ? getAdminDashboardStats(orgFilter) : null), [mounted, creditSignal, tokenSignal, wlSignal, orgFilter]);
  const trend = useMemo(() => (mounted ? getAdminCreditTrend(30, orgFilter) : []), [mounted, creditSignal, orgFilter]);
  const activities = useMemo(() => (mounted ? getAdminRecentActivities(10, orgFilter) : []), [mounted, creditSignal, tokenSignal, orgFilter]);
  const orgSummary = useMemo(() => (mounted ? getAdminOrgSummary(orgFilter) : []), [mounted, creditSignal, tokenSignal, orgFilter]);
  const orgOptions = useMemo(() => (mounted ? getAdminOrgOptions() : []), [mounted, creditSignal, tokenSignal]);

  if (!mounted || !stats) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">B 端运营数据看板</h1>
            <p className="mt-1 text-sm text-gray-500">运营机构 / 保税仓授信 · 质押 · 入驻实时聚合</p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Card key={i}><CardContent className="pt-6"><div className="h-16 animate-pulse bg-gray-100 rounded" /></CardContent></Card>
          ))}
        </div>
      </div>
    );
  }

  const hasCreditData = stats.credit.total > 0;

  return (
    <div className="space-y-6">
      {/* 标题行 */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">B 端运营数据看板</h1>
          <p className="mt-1 text-sm text-gray-500">运营机构 / 保税仓授信 · 质押 · 入驻实时聚合</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* V9.138 机构筛选：查看指定金融机构的数据 */}
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-gray-400" />
            <select
              value={orgFilter}
              onChange={(e) => setOrgFilter(e.target.value)}
              className="h-9 rounded-md border border-gray-200 bg-white px-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
            >
              <option value="all">全部机构</option>
              {orgOptions.map((org) => <option key={org} value={org}>{org}</option>)}
            </select>
          </div>
          <Link href="/admin/whitelist" className="inline-flex items-center gap-1.5 text-sm text-violet-700 hover:underline">
            <ShieldCheck className="h-4 w-4" /> 入驻白名单管理
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {orgFilter !== 'all' && (
        <div className="flex items-center gap-2 rounded-lg bg-violet-50 border border-violet-200 px-3 py-2 text-xs text-violet-800">
          <Building2 className="h-3.5 w-3.5" />
          当前查看：<span className="font-semibold">{orgFilter}</span> 的授信 / 质押 / 入驻数据
          <button onClick={() => setOrgFilter('all')} className="ml-auto text-violet-700 hover:text-violet-900 underline-offset-2 hover:underline font-medium">
            查看全部机构
          </button>
        </div>
      )}

      {/* 指标卡区（两行 8 卡） */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs font-medium text-gray-500 flex items-center gap-1.5"><FileText className="h-3.5 w-3.5" />授信申请总数</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className="text-2xl font-bold text-gray-900">{stats.credit.total}</div>
            <div className="text-[11px] text-gray-400 mt-1">含多轮次申请记录</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs font-medium text-gray-500 flex items-center gap-1.5"><TrendingUp className="h-3.5 w-3.5" />授信在审</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className="text-2xl font-bold text-blue-700">{stats.credit.inReview}</div>
            <div className="text-[11px] text-gray-400 mt-1">业务专员初审 / 业务主管复核</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs font-medium text-gray-500 flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5" />授信生效</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className="text-2xl font-bold text-emerald-700">{stats.credit.approved}</div>
            <div className="text-[11px] text-gray-400 mt-1">业务主管复核生效</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs font-medium text-gray-500 flex items-center gap-1.5"><FileText className="h-3.3 w-3.5" />授信驳回</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className="text-2xl font-bold text-red-700">{stats.credit.rejected}</div>
            <div className="text-[11px] text-gray-400 mt-1">初审/复核两阶段均可驳回</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs font-medium text-gray-500">生效授信总额度</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className="text-2xl font-bold text-emerald-800">{stats.credit.totalApprovedLimit.toLocaleString('zh-CN')} <span className="text-sm font-medium text-gray-500">USDC</span></div>
            <div className="text-[11px] text-gray-400 mt-1">Σ 复核生效 finalLimit</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs font-medium text-gray-500 flex items-center gap-1.5"><Users className="h-3.5 w-3.5" />入驻机构</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className="text-2xl font-bold text-violet-700">{stats.orgs.operationOrgs + stats.orgs.bondedWarehouses}</div>
            <div className="text-[11px] text-gray-400 mt-1">运营机构 {stats.orgs.operationOrgs} · 保税仓 {stats.orgs.bondedWarehouses}（白名单 active 去重）</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs font-medium text-gray-500 flex items-center gap-1.5"><Landmark className="h-3.5 w-3.5" />质押笔数</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className="text-2xl font-bold text-gray-900">{stats.pledge.pledgeCount}</div>
            <div className="text-[11px] text-gray-400 mt-1">审批通过质押（全历史）</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1"><CardTitle className="text-xs font-medium text-gray-500 flex items-center gap-1.5"><Coins className="h-3.5 w-3.5" />在押金额</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <div className="text-2xl font-bold text-gray-900">{stats.pledge.pledgedAmount.toLocaleString('zh-CN')} <span className="text-sm font-medium text-gray-500">USDC</span></div>
            <div className="text-[11px] text-gray-400 mt-1">与授信占用同口径</div>
          </CardContent>
        </Card>
      </div>

      {/* 趋势区 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-1.5"><TrendingUp className="h-4 w-4 text-violet-600" />近 30 天授信申请趋势</CardTitle>
        </CardHeader>
        <CardContent>
          <CreditTrendChart points={trend} />
        </CardContent>
      </Card>

      {/* 双列：最近动态 | 机构维度汇总 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">最近动态</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {activities.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-400">暂无业务动态</div>
            ) : (
              activities.map((a) => {
                const meta = adminActivityMeta(a.kind);
                return (
                  <div key={a.id} className="flex items-start gap-3">
                    <span className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${meta.color}`} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-gray-900 truncate">{a.title}</div>
                      <div className="text-xs text-gray-500 mt-0.5 truncate">
                        {a.detail}
                        {a.actor ? ` · ${a.actor}` : ''} · {new Date(a.at).toLocaleString('zh-CN')}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-1.5"><WarehouseIcon className="h-4 w-4 text-violet-600" />机构维度汇总</CardTitle>
          </CardHeader>
          <CardContent>
            {orgSummary.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-400">暂无业务数据</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-500 border-b">
                      <th className="pb-2 font-medium">机构 / 仓</th>
                      <th className="pb-2 font-medium text-right">授信申请</th>
                      <th className="pb-2 font-medium text-right">生效</th>
                      <th className="pb-2 font-medium text-right">生效额度</th>
                      <th className="pb-2 font-medium text-right">质押笔数</th>
                      <th className="pb-2 font-medium text-right">在押金额</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orgSummary.map((row) => (
                      <tr key={row.warehouse} className="border-b last:border-0">
                        <td className="py-2.5 font-medium text-gray-900">{row.warehouse}</td>
                        <td className="py-2.5 text-right text-gray-700">{row.creditTotal}</td>
                        <td className="py-2.5 text-right text-gray-700">{row.creditApproved}</td>
                        <td className="py-2.5 text-right text-emerald-700 font-medium">{row.approvedLimit.toLocaleString('zh-CN')}</td>
                        <td className="py-2.5 text-right text-gray-700">{row.pledgeCount}</td>
                        <td className="py-2.5 text-right text-gray-900 font-medium">{row.pledgedAmount.toLocaleString('zh-CN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-[11px] text-gray-400">按授信申请与仓单质押的归属机构/仓字段聚合；多仓扩展时数据侧已天然分组。</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
