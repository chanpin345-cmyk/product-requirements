'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Lock, Loader2, ChevronDown, ChevronRight, CircleDollarSign, CheckCircle2, Clock, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getAllReceiptsWithState, approvePledgeAndRelease, useWarehouseTokenizationSignal,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';

/**
 * 质押信息（汇银供应链金融后台）
 * 归属汇银的质押记录 + 仓单锁仓明细（项目目录/效期/数量）+ 质押审批与 HKDAP 放款
 */
export default function ScfPledgesPage() {
  useWarehouseTokenizationSignal();
  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [releaseAmount, setReleaseAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => setMounted(true), []);

  const records = useMemo(() => {
    if (!mounted) return [];
    return getAllReceiptsWithState()
      .filter(({ state }) => state.pledgeHistory.length > 0)
      .flatMap(({ receipt, state }) =>
        state.pledgeHistory.map((pledge) => ({ receipt, pledge, currentStatus: state.pledgeStatus })),
      )
      .sort((a, b) => new Date(b.pledge.startedAt).getTime() - new Date(a.pledge.startedAt).getTime());
  }, [mounted]);

  const selected = useMemo(() => records.find((r) => r.receipt.id === selectedReceiptId) || null, [records, selectedReceiptId]);

  const handleApprove = async () => {
    if (!selectedReceiptId || !selected) return;
    const amount = Number(releaseAmount);
    if (!amount || amount <= 0) {
      toast.error('请输入 HKDAP 放款金额（按人工核定金额）');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      approvePledgeAndRelease(selectedReceiptId, amount, '汇银质押池风控岗');
      toast.success('质押审批通过，HKDAP 已放款（计息开始）', {
        description: `放款 ${formatReceiptValue(amount)} · 发行方门户与总览数据已实时同步`,
      });
      setApproveDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Lock className="h-6 w-6 text-amber-600" />
          质押信息
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          归属汇银的质押记录 · 每条可展开仓单锁仓明细（项目目录 / 效期 / 数量）· 质押审批（人工定价）与 HKDAP 放款
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">质押记录（{records.length}）</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : records.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-12">暂无质押记录——发行方在「汇银质押池」发起质押后将在此显示</p>
          ) : (
            records.map(({ receipt, pledge, currentStatus }) => {
              const key = `${receipt.id}_${pledge.id}`;
              const isOpen = expanded === key;
              const isPending = pledge.approvalStatus === 'pending';
              const isActive = currentStatus === 'pledged' || currentStatus === 'accruing';
              return (
                <div key={key} className="border border-gray-200 rounded-xl overflow-hidden">
                  <div
                    role="button"
                    tabIndex={0}
                    className="w-full flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 bg-gray-50/70 hover:bg-gray-50 transition-colors text-left cursor-pointer"
                    onClick={() => setExpanded(isOpen ? null : key)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setExpanded(isOpen ? null : key); }}
                  >
                    <div className="flex items-center gap-3">
                      {isOpen ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-gray-900">{receipt.name}</span>
                          <span className="text-xs text-gray-400 font-mono">{receipt.receiptNo}</span>
                          <Badge className={isPending ? 'bg-amber-100 text-amber-800 hover:bg-amber-100' : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100'}>
                            {isPending ? '待审批（人工定价）' : '已放款'}
                          </Badge>
                          {!isActive && <Badge variant="outline" className="text-[11px]">已结束</Badge>}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          质押 {formatTokenAmount(pledge.tokenAmount)} 个代币（占比 {pledge.valueShare.toFixed(4)}%）· 期限 {pledge.termDays} 天 · {new Date(pledge.startedAt).toLocaleString('zh-CN')}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="text-right">
                        <div className="text-[11px] text-gray-400">核定金额</div>
                        <div className="font-bold text-gray-800">{formatReceiptValue(pledge.approvedAmount)}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-gray-400">已放款 HKDAP</div>
                        <div className="font-bold text-emerald-700">{formatReceiptValue(pledge.releasedHkdap)}</div>
                      </div>
                      {isPending && isActive && (
                        <Button
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedReceiptId(receipt.id);
                            setReleaseAmount(String(pledge.approvedAmount));
                            setApproveDialogOpen(true);
                          }}
                        >
                          <CircleDollarSign className="h-3.5 w-3.5 mr-1" /> 审批并放款
                        </Button>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-gray-100">
                      {/* 锁仓明细（项目目录 / 效期 / 数量） */}
                      <div className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mb-2">
                          <FileText className="h-3.5 w-3.5" />
                          仓单锁仓明细（锁仓仅发生在质押期间 · 只锁定质押选定品类及数量 · 占比映射代币）
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                                <th className="py-2 pr-4 font-medium">项目目录</th>
                                <th className="py-2 pr-4 font-medium">规格</th>
                                <th className="py-2 pr-4 font-medium">效期</th>
                                <th className="py-2 pr-4 font-medium text-right">锁定数量</th>
                                <th className="py-2 pr-4 font-medium text-right">单件占比</th>
                                <th className="py-2 font-medium text-right">本行占比</th>
                              </tr>
                            </thead>
                            <tbody>
                              {pledge.lockedItems.map((item, i) => (
                                <tr key={i} className="border-b border-gray-50 last:border-0">
                                  <td className="py-2.5 pr-4 text-gray-800">{item.itemName}</td>
                                  <td className="py-2.5 pr-4 text-gray-500">{item.spec}</td>
                                  <td className="py-2.5 pr-4 text-gray-500">{item.expiryDate}</td>
                                  <td className="py-2.5 pr-4 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                                  <td className="py-2.5 pr-4 text-right text-gray-500 text-xs">{item.unitValueShare.toFixed(4)}%</td>
                                  <td className="py-2.5 text-right text-emerald-700 font-medium">{item.valueShare.toFixed(4)}%</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                      <div className="px-4 pb-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-gray-500 border-t border-gray-50 pt-3">
                        <span>质押代币数量：{formatTokenAmount(pledge.tokenAmount)} 个（占比 {pledge.valueShare.toFixed(4)}%）</span>
                        <span>质押率（人工核定）：{pledge.pledgeRate}%</span>
                        {pledge.approvedAt && <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-emerald-500" />审批时间 {new Date(pledge.approvedAt).toLocaleString('zh-CN')}</span>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 审批放款 Dialog */}
      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-600" />
              质押审批 · 人工定价
            </DialogTitle>
            <DialogDescription>
              质押池风控岗审批（线下磋商核定融资额 / 质押率 → 线上签约）→ 按人工核定金额释放 HKDAP
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium">{selected.receipt.name}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押代币数量</span><span className="font-medium">{formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 {selected.pledge.valueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">系统核定参考</span><span className="font-medium">{formatReceiptValue(selected.pledge.approvedAmount)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">锁定商品</span><span className="font-medium">{selected.pledge.lockedItems.length} 项</span></div>
              </div>
              <div className="space-y-1.5">
                <Label>HKDAP 放款金额（元 · 按人工核定金额）</Label>
                <Input type="number" value={releaseAmount} onChange={(e) => setReleaseAmount(e.target.value)} className="h-11" />
                <p className="text-xs text-gray-400">放款后进入计息；防虚报价格——审批依据线下磋商核定结果</p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveDialogOpen(false)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleApprove} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
              审批通过并放款
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
