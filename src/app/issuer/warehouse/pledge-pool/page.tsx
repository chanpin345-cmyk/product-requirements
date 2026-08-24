'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Landmark, Loader2, Lock, Unlock, CircleDollarSign, Percent, CalendarClock,
  Wallet, ChevronRight, History, ReceiptText, ArrowLeftRight,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getAllReceiptsWithState, submitPledge, redeemPledge, PLEDGE_STATUS_LABELS,
  useWarehouseTokenizationSignal,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue } from '@/lib/warehouse-receipts';
import { getPledgePoolConfig, usePledgePoolConfigSignal } from '@/lib/pledge-pool-config';

/**
 * 汇银质押池（发行方门户 · 质押 / 解质押入口）
 * 已交付代币 → 质押（选份额 → 质押池审批 · 人工定价 → 签名 → 锁定选定商品 → 释放 HKDAP）→ 计息 → 解质押（还款 → 双指令释放货权）
 * 锁仓仅发生在质押期间；质押率不自动计算（沿用池级默认值，人工定价）。
 */
export default function PledgePoolPage() {
  useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  const [mounted, setMounted] = useState(false);
  const [pledgeDialogOpen, setPledgeDialogOpen] = useState(false);
  const [redeemDialogOpen, setRedeemDialogOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [tokenShare, setTokenShare] = useState('100');
  const [repayAmount, setRepayAmount] = useState('');
  const [redeemShare, setRedeemShare] = useState('100');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => setMounted(true), []);
  const config = useMemo(() => (mounted ? getPledgePoolConfig() : null), [mounted]);

  const receipts = useMemo(() => (mounted ? getAllReceiptsWithState() : []), [mounted]);
  /** 已交付代币（可质押）或质押中/计息中（可解押） */
  const relevant = receipts.filter(({ state }) =>
    ['available', 'pledged', 'accruing', 'redeemed', 'partially_redeemed', 're_pledged'].includes(state.pledgeStatus)
    && state.alternativeListingStatus === 'delivered_to_issuer',
  );

  const selected = useMemo(() => relevant.find((r) => r.receipt.id === selectedReceiptId) || null, [relevant, selectedReceiptId]);

  const handlePledge = async () => {
    if (!selectedReceiptId || !selected) return;
    const share = Number(tokenShare);
    if (!share || share <= 0 || share > 100) {
      toast.error('请输入有效的质押份额（1-100%）');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 700));
      const lockedItems = selected.receipt.items.map((i) => ({
        itemName: i.itemName, spec: i.spec, expiryDate: i.expiryDate, quantity: i.quantity, unit: i.unit,
      }));
      submitPledge(selectedReceiptId, share, lockedItems);
      toast.success('质押申请已提交，进入质押池审批（人工定价）', {
        description: `质押 ${share}% 代币份额 · 锁定对应商品及数量（锁仓仅发生在质押期间）`,
      });
      setPledgeDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRedeem = async () => {
    if (!selectedReceiptId || !selected) return;
    const share = Number(redeemShare);
    const amount = Number(repayAmount);
    if (!share || share <= 0 || share > 100) {
      toast.error('请输入有效的解押份额（1-100%）');
      return;
    }
    if (!amount || amount <= 0) {
      toast.error('请输入还款金额');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 700));
      const unlockedItems = selected.receipt.items.map((i) => ({
        itemName: i.itemName, spec: i.spec, expiryDate: i.expiryDate, quantity: i.quantity, unit: i.unit,
      }));
      redeemPledge(selectedReceiptId, share, amount, unlockedItems);
      toast.success('解质押（赎回）完成，货权已同步释放', {
        description: '双指令已执行：仓库解锁对应货物 + 平台更新代币状态；代币可在「代币销毁」页销毁或再次质押。',
      });
      setRedeemDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Landmark className="h-6 w-6 text-emerald-600" />
          汇银质押池
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          质押 / 解质押（赎回）入口 · 质押获 HKDAP 融资 · 解质押即释放货权 · 销毁请前往
          <Link href="/issuer/warehouse/burn" className="text-emerald-700 font-medium underline underline-offset-2 mx-1">代币销毁</Link>
          页面
        </p>
      </div>

      {/* 池级参数卡（SCF 后台可调，此处只读展示） */}
      {config && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Percent, label: '池级质押率', value: `${config.pledgeRate}%`, hint: '实际质押率由资方线下磋商人工核定' },
            { icon: CircleDollarSign, label: '年化利率', value: `${config.annualRate}%`, hint: '按日计提' },
            { icon: CalendarClock, label: '质押期限', value: `${config.termDays} 天`, hint: `宽限期 ${config.graceDays} 天` },
            { icon: Wallet, label: 'HKDAP 放款上限', value: `¥${config.hkdapCap.toLocaleString('zh-CN')}`, hint: '单仓单' },
          ].map((item) => (
            <Card key={item.label}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                </div>
                <div className="text-xl font-bold text-gray-900 mt-1">{item.value}</div>
                <div className="text-[11px] text-gray-400 mt-0.5">{item.hint}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* 代币列表 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">仓单 RWA 代币（{relevant.length}）</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : relevant.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <p className="text-sm text-gray-400">暂无已交付的仓单代币</p>
              <Button variant="outline" size="sm" asChild>
                <Link href="/issuer/warehouse">前往仓单代币化工作台发起铸币</Link>
              </Button>
            </div>
          ) : (
            relevant.map(({ receipt, state }) => {
              const canPledge = state.pledgeStatus === 'available' || state.pledgeStatus === 're_pledged';
              const canRedeem = state.pledgeStatus === 'pledged' || state.pledgeStatus === 'accruing';
              const pledge = state.pledge;
              return (
                <div key={receipt.id} className="border border-gray-200 rounded-xl p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-gray-900">{receipt.name}</span>
                        <span className="text-xs text-gray-400 font-mono">{receipt.receiptNo}</span>
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        仓单价值 {formatReceiptValue(receipt.totalValue)} · 1 仓单 = 1 代币
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={
                        state.pledgeStatus === 'accruing' ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100'
                        : state.pledgeStatus === 'pledged' ? 'bg-amber-100 text-amber-800 hover:bg-amber-100'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-100'
                      }>
                        {PLEDGE_STATUS_LABELS[state.pledgeStatus]}
                      </Badge>
                      {canPledge && (
                        <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => { setSelectedReceiptId(receipt.id); setTokenShare('100'); setPledgeDialogOpen(true); }}>
                          <Lock className="h-3.5 w-3.5 mr-1" /> 发起质押
                        </Button>
                      )}
                      {canRedeem && (
                        <Button size="sm" variant="outline" onClick={() => {
                          setSelectedReceiptId(receipt.id);
                          setRedeemShare('100');
                          setRepayAmount(pledge ? String(pledge.approvedAmount) : '');
                          setRedeemDialogOpen(true);
                        }}>
                          <Unlock className="h-3.5 w-3.5 mr-1" /> 解质押（赎回）
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* 质押详情 */}
                  {pledge && (
                    <div className="rounded-lg bg-gray-50 border border-gray-100 p-3 grid gap-2 sm:grid-cols-4 text-sm">
                      <div>
                        <div className="text-[11px] text-gray-400">质押份额</div>
                        <div className="font-medium text-gray-800">{pledge.tokenShare}%</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-gray-400">核定金额（人工定价）</div>
                        <div className="font-medium text-gray-800">{formatReceiptValue(pledge.approvedAmount)}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-gray-400">已释放 HKDAP</div>
                        <div className="font-medium text-emerald-700">{formatReceiptValue(pledge.releasedHkdap)}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-gray-400">审批状态</div>
                        <div className="font-medium text-gray-800">{pledge.approvalStatus === 'approved' ? '已放款（计息中）' : '质押池审批中（人工定价）'}</div>
                      </div>
                    </div>
                  )}

                  {/* 解质押历史 */}
                  {state.redemptionHistory.length > 0 && (
                    <div className="rounded-lg border border-gray-100 p-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mb-2">
                        <History className="h-3.5 w-3.5" />
                        解质押（赎回）记录
                      </div>
                      {state.redemptionHistory.map((r) => (
                        <div key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600 py-1 border-t border-gray-50 first:border-0">
                          <span>{new Date(r.redeemedAt).toLocaleString('zh-CN')}</span>
                          <span>解押 <b>{r.redeemedShare}%</b> 份额</span>
                          <span>还款 {formatReceiptValue(r.repaidAmount)}</span>
                          <Badge variant="outline" className="text-[10px] text-emerald-700 border-emerald-200">仓库解锁 ✓</Badge>
                          <Badge variant="outline" className="text-[10px] text-emerald-700 border-emerald-200">代币状态更新 ✓</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 质押 Dialog */}
      <Dialog open={pledgeDialogOpen} onOpenChange={setPledgeDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>发起质押（汇银质押池）</DialogTitle>
            <DialogDescription>
              选择质押代币份额 → 质押池审批（线下磋商人工定价 · 线上签约）→ 钱包签名 → 锁定选定商品及数量 → 按人工核定金额释放 HKDAP
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">{selected.receipt.name}</span>
                  <span className="font-bold text-emerald-700">{formatReceiptValue(selected.receipt.totalValue)}</span>
                </div>
                <div className="text-[11px] text-gray-500 mt-1">
                  质押将锁定：{selected.receipt.items.map((i) => `${i.itemName}（效期 ${i.expiryDate}）× ${i.quantity}${i.unit}`).join('、')}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>质押代币份额（%）</Label>
                <Input type="number" min={1} max={100} value={tokenShare} onChange={(e) => setTokenShare(e.target.value)} />
                <p className="text-xs text-gray-400">
                  池级默认质押率 {config?.pledgeRate}%（实际由资方线下磋商人工核定）· 预计核定金额约
                  {selected && config ? ` ${formatReceiptValue(Math.round(selected.receipt.totalValue * (Number(tokenShare) || 0) / 100 * config.pledgeRate))}` : ''}
                </p>
              </div>
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                🔒 锁仓仅发生在质押期间——仓库仅锁定质押选定的商品及数量，未质押部分随时可提走。
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPledgeDialogOpen(false)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handlePledge} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Lock className="h-4 w-4 mr-1" />}
              钱包签名并提交质押
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 解质押 Dialog */}
      <Dialog open={redeemDialogOpen} onOpenChange={setRedeemDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>解质押（赎回）· 同步释放货权</DialogTitle>
            <DialogDescription>
              还款（现金流/稳定币到账）确认 → 系统执行解押 → 同步双指令：仓库解锁对应货物 + 平台更新代币状态
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>解押代币份额（%）</Label>
                <Input type="number" min={1} max={100} value={redeemShare} onChange={(e) => setRedeemShare(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>还款金额（元）</Label>
                <Input type="number" min={0} value={repayAmount} onChange={(e) => setRepayAmount(e.target.value)} placeholder="本金 + 利息" />
                <p className="text-xs text-gray-400">还款到账确认后执行解押（演示环境即时到账）</p>
              </div>
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-800">
                解质押后：代币解除质押返还发行方（仍可再次质押或销毁）；对应货权同步释放，仓库解锁对应商品及数量。
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRedeemDialogOpen(false)}>取消</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleRedeem} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Unlock className="h-4 w-4 mr-1" />}
              确认还款并解押
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
