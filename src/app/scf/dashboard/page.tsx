'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Landmark, Lock, Unlock, Package, Flame, CircleDollarSign, Loader2, ArrowRight, Clock,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  getAllReceiptsWithState, useWarehouseTokenizationSignal, getRedemptionDueAmounts,
} from '@/lib/warehouse-tokenization';
import { getPledgePoolConfig, usePledgePoolConfigSignal } from '@/lib/pledge-pool-config';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';

/**
 * 汇银供应链金融后台 · 业务总览
 * 质押池核心指标 + 四大信息块入口 + 最新动态
 */
export default function ScfDashboardPage() {
  useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const receipts = useMemo(() => (mounted ? getAllReceiptsWithState() : []), [mounted]);
  const config = useMemo(() => (mounted ? getPledgePoolConfig() : null), [mounted]);

  const stats = useMemo(() => {
    const pledged = receipts.filter((r) =>
      ['pledged', 'approved', 'transferred', 'accruing'].includes(r.state.pledgeStatus),
    );
    const totalPledgedValue = pledged.reduce((sum, r) => sum + (r.state.pledge?.approvedAmount || 0), 0);
    const totalReleasedHkdap = pledged.reduce((sum, r) => sum + (r.state.pledge?.releasedHkdap || 0), 0);
    const pendingApprovals = receipts.filter((r) => r.state.pledge?.approvalStatus === 'pending').length;
    const redemptionCount = receipts.reduce((sum, r) => sum + r.state.redemptionHistory.length, 0);
    const burnCount = receipts.reduce((sum, r) => sum + r.state.burnHistory.length, 0);
    const heldByHuiyin = receipts.filter((r) => r.state.ownership === 'held_by_huiyin');
    return { pledgedCount: pledged.length, totalPledgedValue, totalReleasedHkdap, pendingApprovals, redemptionCount, burnCount, heldByHuiyin };
  }, [receipts]);

  const blocks = [
    { href: '/scf/pledges', icon: Lock, label: '质押信息', desc: '质押记录 · 锁仓明细（项目目录/效期/数量）', count: stats.pledgedCount, color: 'bg-amber-50 border-amber-200 text-amber-700' },
    { href: '/scf/redemptions', icon: Unlock, label: '解质押信息', desc: '解押申请核算审核 · 回款人工确认 · 解锁明细', count: stats.redemptionCount, color: 'bg-blue-50 border-blue-200 text-blue-700' },
    { href: '/scf/receipts', icon: Package, label: '逾期待处置', desc: '归属汇银可处置仓单 · 到期未赎回', count: stats.heldByHuiyin.length, color: 'bg-emerald-50 border-emerald-200 text-emerald-700' },
    { href: '/scf/burns', icon: Flame, label: '销毁信息', desc: '发行方销毁 + 汇银到期处置销毁', count: stats.burnCount, color: 'bg-red-50 border-red-200 text-red-700' },
  ];

  const recentEvents = useMemo(() => {
    const events: { time: string; text: string; tone: string }[] = [];
    receipts.forEach(({ receipt, state }) => {
      state.pledgeHistory.forEach((p) =>
        events.push({ time: p.startedAt, text: `${receipt.name} 发起质押（${formatTokenAmount(p.tokenAmount)} 个代币 / 占比 ${p.valueShare.toFixed(2)}%，核定 ${formatReceiptValue(p.approvedAmount)}）`, tone: 'amber' }));
      state.redemptionHistory.forEach((r) => {
        const due = getRedemptionDueAmounts(r);
        events.push({ time: r.redeemedAt, text: `${receipt.name} 解质押申请（${formatTokenAmount(r.redeemedTokenAmount)} 个代币，期望还款 ${r.requestedRepayDate || '—'}${r.approvalStatus !== 'pending_review' ? `，核定 ${formatReceiptValue(due.total)}` : '，待汇银核算审核'}）`, tone: 'blue' });
      });
      state.burnHistory.forEach((b) =>
        events.push({ time: b.burnedAt, text: `${receipt.name} ${b.burnedBy === 'huiyin' ? '汇银到期处置销毁' : '发行方主动销毁'}（${formatTokenAmount(b.burnedTokenAmount)} 个代币）`, tone: 'red' }));
    });
    return events.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()).slice(0, 8);
  }, [receipts]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">业务总览</h1>
        <p className="text-sm text-gray-500 mt-1">汇银质押池 · 仓单代币化业务全景</p>
      </div>

      {/* 指标卡 */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: Lock, label: '在押仓单', value: `${stats.pledgedCount}`, hint: `待审批 ${stats.pendingApprovals} 笔` },
          { icon: Landmark, label: '质押核定总额', value: formatReceiptValue(stats.totalPledgedValue), hint: `池级质押率 ${config?.pledgeRate ?? '-'}%` },
          { icon: CircleDollarSign, label: 'HKDAP 已放款', value: formatReceiptValue(stats.totalReleasedHkdap), hint: `年化 ${config?.annualRate ?? '-'}%` },
          { icon: Clock, label: '质押期限', value: `${config?.termDays ?? '-'} 天`, hint: `宽限期 ${config?.graceDays ?? '-'} 天` },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
              </div>
              <div className="text-xl font-bold text-gray-900 mt-1">{mounted ? item.value : <Loader2 className="h-5 w-5 animate-spin" />}</div>
              <div className="text-[11px] text-gray-400 mt-0.5">{item.hint}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* 待办提醒 */}
      {stats.pendingApprovals > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-amber-800">
            <Clock className="h-4 w-4" />
            <span><b>{stats.pendingApprovals}</b> 笔质押待审批（人工定价 · 审批时限 T+{config?.approvalSlaDays}）</span>
          </div>
          <Button size="sm" variant="outline" className="border-amber-300 text-amber-800 hover:bg-amber-100" asChild>
            <Link href="/scf/pledges">前往审批 <ArrowRight className="h-3.5 w-3.5 ml-1" /></Link>
          </Button>
        </div>
      )}

      {/* 四大信息块入口 */}
      <div className="grid gap-4 sm:grid-cols-2">
        {blocks.map((block) => (
          <Link key={block.href} href={block.href} className="group">
            <Card className="h-full transition-shadow group-hover:shadow-md">
              <CardContent className="p-5 flex items-start gap-4">
                <div className={`h-11 w-11 rounded-xl border flex items-center justify-center flex-shrink-0 ${block.color}`}>
                  <block.icon className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-gray-900">{block.label}</span>
                    <Badge variant="outline" className="text-xs">{block.count}</Badge>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{block.desc}</p>
                </div>
                <ArrowRight className="h-4 w-4 text-gray-300 group-hover:text-gray-500 mt-1" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* 最新动态 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">最新动态</CardTitle>
        </CardHeader>
        <CardContent>
          {recentEvents.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">暂无动态——发行方提交铸币 / 质押后将在此实时显示</p>
          ) : (
            <div className="space-y-2">
              {recentEvents.map((e, i) => (
                <div key={i} className="flex items-center gap-3 text-sm border-b border-gray-50 pb-2 last:border-0">
                  <span className={`h-1.5 w-1.5 rounded-full flex-shrink-0 ${e.tone === 'amber' ? 'bg-amber-400' : e.tone === 'blue' ? 'bg-blue-400' : 'bg-red-400'}`} />
                  <span className="text-gray-700 flex-1">{e.text}</span>
                  <span className="text-xs text-gray-400 whitespace-nowrap">{new Date(e.time).toLocaleString('zh-CN')}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
