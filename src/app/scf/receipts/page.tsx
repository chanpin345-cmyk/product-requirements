'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Package, Loader2, ChevronDown, ChevronRight, FileText, Scale, Flame, Clock, Gavel, Unlock,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getAllReceiptsWithState, maturedToHuiyin, huiyinBurnAfterMaturity, releaseHuiyinPledge, useWarehouseTokenizationSignal,
  getItemRemainingShelfDays, formatRemainingShelfDays,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';
import { useScfPermission, getScfOperator } from '@/lib/scf-roles';
import { recordCustodyInstruction } from '@/lib/custody-ledger';
import { getPledgePoolConfig, usePledgePoolConfigSignal, type PledgePoolConfig } from '@/lib/pledge-pool-config';

/**
 * 逾期待处置（金融机构供应链金融后台）
 * ① 归属金融机构、未处于质押锁定状态的可处置仓单（含到期未赎回处置所得）
 * ② 到期未赎回处置操作：货权/数字凭证归金融机构 → 解押释放货权 → （可选）自行销毁
 */
export default function ScfReceiptsPage() {
  // 角色权限：到期处置/解押释放→业务管理员；自行销毁→财务管理员；演示直进全放行
  const { can } = useScfPermission();
  useWarehouseTokenizationSignal();
  const warehouseSignal = useWarehouseTokenizationSignal();
  const [mounted, setMounted] = useState(false);
  /** V9.67 剩余效期计算的时间锚点（挂载快照，防 hydration 不一致） */
  const [nowTs] = useState(() => Date.now());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [matureDialogOpen, setMatureDialogOpen] = useState(false);
  const [burnDialogOpen, setBurnDialogOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  // 池钱包地址（V6.6）：销毁弹窗提示存储该 仓单数字化凭证的接收地址
  usePledgePoolConfigSignal();
  const [poolConfig, setPoolConfig] = useState<PledgePoolConfig | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (mounted) setPoolConfig(getPledgePoolConfig());
  }, [mounted]);

  const held = useMemo(() => {
    void warehouseSignal; // 信号版本仅作刷新触发
    if (!mounted) return [];
    return getAllReceiptsWithState().filter(({ state }) => state.ownership === 'held_by_huiyin');
  }, [mounted, warehouseSignal]);

  /** 可触发到期处置的仓单：质押计息中且（演示用）随时可标记到期 */
  const maturingCandidates = useMemo(() => {
    void warehouseSignal;
    if (!mounted) return [];
    return getAllReceiptsWithState().filter(
      ({ state }) => state.ownership === 'issuer' && state.pledgeStatus === 'accruing',
    );
  }, [mounted, warehouseSignal]);

  const selected = useMemo(() => [...held, ...maturingCandidates].find((r) => r.receipt.id === selectedReceiptId) || null, [held, maturingCandidates, selectedReceiptId]);

  const handleMature = async () => {
    if (!selectedReceiptId) return;
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      maturedToHuiyin(selectedReceiptId, getScfOperator().label);
      toast.success('到期处置执行完成：货权/数字凭证已归金融机构', {
        description: '金融机构已解押释放货权；销毁与否由金融机构自行处理；已通知仓库向金融机构放货。',
      });
      setMatureDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBurn = async () => {
    if (!selectedReceiptId) return;
    setSubmitting(true);
    try {
      // V8.0：链上销毁由 数字化凭证托管钱包系统执行（无需调起钱包签名）
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const timestamp = Date.now();
      huiyinBurnAfterMaturity(selectedReceiptId, `0x${timestamp.toString(16).padStart(8, '0')}...hyburn`, getScfOperator().label);
      recordCustodyInstruction({
        action: '托管指令 · 金融机构自行销毁',
        receiptNo: selected?.receipt.receiptNo || '—',
        detail: `${formatTokenAmount(selected?.state.mintDelivery?.mintedAmount ?? 1)} 个数字凭证在逾期仓单接收地址（C）执行销毁`,
        sourcePortal: '金融机构 SCF 后台',
        confirmedBy: getScfOperator().label,
      });
      toast.success('指令已确认 · 托管系统已完成数字凭证销毁', {
        description: `执行方：RWA 托管系统（逾期接收地址持仓销毁）· 销毁记录已同步销毁信息页`,
      });
      setBurnDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /** 货权归金融机构的仓单：金融机构解质押仓库，解除质押锁仓 → 未锁定（方可达提货/自行销毁） */
  const handleReleasePledge = async (receiptId: string) => {
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      releaseHuiyinPledge(receiptId, '金融机构质押池（解锁仓库）');
      toast.success('已解质押解锁仓库 · 转为未锁定', {
        description: '仓库质押锁仓已解除，金融机构可提货或自行销毁数字凭证。',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Package className="h-6 w-6 text-emerald-600" />
          逾期待处置
        </h1>
      </div>

      {/* 到期处置操作区（质押计息中的仓单） */}
      {maturingCandidates.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600" />
              质押计息中仓单（{maturingCandidates.length}）
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {maturingCandidates.map(({ receipt, state }) => {
              const key = `mature_${receipt.id}`;
              const isOpen = expanded === key;
              const pledge = state.pledge;
              return (
                <div key={receipt.id} className="border border-amber-200 bg-amber-50/60 rounded-lg overflow-hidden">
                  <div
                    role="button"
                    tabIndex={0}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm cursor-pointer hover:bg-amber-100/60"
                    onClick={() => setExpanded(isOpen ? null : key)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setExpanded(isOpen ? null : key); }}
                  >
                    <div className="flex items-center gap-2">
                      <Scale className="h-4 w-4 text-amber-600" />
                      <span className="font-medium text-gray-800 font-mono">{receipt.receiptNo}</span>
                      <span className="text-xs text-gray-500">质押中 {formatTokenAmount(pledge?.tokenAmount || 0)} 个数字凭证 · 期限 {pledge?.termDays} 天 · 归属商家 {receipt.ownerCompany}</span>
                      {/* V9.112：逾期借款归属——质押单号 + 已放款本金（勾稽口径） */}
                      {pledge && pledge.releasedHkdap > 0 && (
                        <span className="text-xs text-gray-600">关联质押单 <span className="font-mono">{pledge.id}</span>（已放款 {formatReceiptValue(pledge.releasedHkdap)}）</span>
                      )}
                      <button type="button" onClick={() => setExpanded(isOpen ? null : key)} className="text-xs text-amber-700 underline">
                        {isOpen ? '收起商品明细' : '查看商品明细'}
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      {isOpen ? <ChevronDown className="h-4 w-4 text-amber-500" /> : <ChevronRight className="h-4 w-4 text-amber-500" />}
                      <Button size="sm" variant="outline" className="border-amber-300 text-amber-800 hover:bg-amber-100" hidden={!can('receipt.mature')}
                        onClick={(e) => { e.stopPropagation(); setSelectedReceiptId(receipt.id); setMatureDialogOpen(true); }}>
                        <Gavel className="h-3.5 w-3.5 mr-1" /> 到期未赎回处置
                      </Button>
                    </div>
                  </div>
                  {isOpen && pledge && pledge.lockedItems.length > 0 && (
                    <div className="border-t border-amber-200 px-3 pb-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mt-2 mb-1">
                        <FileText className="h-3.5 w-3.5" />
                        在押商品明细
                      </div>
                      <div className="overflow-x-auto rounded-md border border-gray-200 bg-white">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                              <th className="py-2 pr-3 font-medium">项目目录</th>
                              <th className="py-2 pr-3 font-medium">效期</th>
                              <th className="py-2 pr-3 font-medium">剩余效期</th>
                              <th className="py-2 pr-3 font-medium text-right">锁定数量</th>
                              <th className="py-2 pr-3 font-medium text-right">报关单价</th>
                              <th className="py-2 font-medium text-right">报关价总估值</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pledge.lockedItems.map((item, i) => (
                              <tr key={i} className="border-b border-gray-50 last:border-0">
                                <td className="py-2 pr-3 text-gray-800">{item.itemName}</td>
                                <td className="py-2 pr-3 text-gray-500">{item.expiryDate}</td>
                                <td className="py-2 pr-3 text-xs">
                                  <span className={(() => { const d = getItemRemainingShelfDays(item.expiryDate, nowTs); return d === null ? 'text-gray-400' : d === 0 ? 'text-red-600 font-medium' : d < 90 ? 'text-amber-600' : 'text-gray-600'; })()}>{formatRemainingShelfDays(item.expiryDate, nowTs)}</span>
                                </td>
                                <td className="py-2 pr-3 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                                <td className="py-2 pr-3 text-right text-gray-500">{formatReceiptValue(item.unitPrice ?? 0)}</td>
                                <td className="py-2 text-right text-emerald-700 font-medium">{formatReceiptValue((item.unitPrice ?? 0) * item.quantity)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="mt-1.5 text-[11px] text-gray-500">
                        质押数字凭证 {formatTokenAmount(pledge.tokenAmount)} 个（占比 {pledge.valueShare.toFixed(2)}%）· 质押率 {pledge.approvalStatus === 'approved' ? `${pledge.pledgeRate}%` : '—'} · 核定金额 {formatReceiptValue(pledge.approvedAmount)} · 已放款 {formatReceiptValue(pledge.releasedHkdap)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* 归属金融机构仓单列表 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">归属金融机构仓单（{held.length}）</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : held.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-12">
              暂无归属金融机构的仓单
            </p>
          ) : (
            held.map(({ receipt, state }) => {
              const isOpen = expanded === receipt.id;
              const alreadyBurned = state.pledgeStatus === 'burned';
              return (
                <div key={receipt.id} className="border border-gray-200 rounded-xl overflow-hidden">
                  <div
                    role="button"
                    tabIndex={0}
                    className="w-full flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 bg-gray-50/70 hover:bg-gray-50 transition-colors text-left cursor-pointer"
                    onClick={() => setExpanded(isOpen ? null : receipt.id)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setExpanded(isOpen ? null : receipt.id); }}
                  >
                    <div className="flex items-center gap-3">
                      {isOpen ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-gray-900 font-mono">{receipt.receiptNo}</span>
                          <Badge className={alreadyBurned || state.heldPledgeReleased ? 'bg-purple-100 text-purple-800 hover:bg-purple-100' : 'bg-amber-100 text-amber-800 hover:bg-amber-100'}>
                          {alreadyBurned ? '货权归金融机构（已销毁）' : state.heldPledgeReleased ? '货权归金融机构（未锁定）' : '货权归金融机构（质押锁仓中）'}
                        </Badge>
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          处置时间 {new Date(state.lastUpdatedAt).toLocaleString('zh-CN')} · 仓单价值 {formatReceiptValue(receipt.totalValue)} · 归属商家 {receipt.ownerCompany}
                        </div>
                        {/* V9.112：逾期数据归属——关联质押单（已放款借款源）+ 关联解押单（pledgeId 指向归属） */}
                        {(() => {
                          const relatedPledges = state.pledgeHistory
                            .filter((p) => p.releasedHkdap > 0)
                            .map((p) => `${p.id}（${formatReceiptValue(p.releasedHkdap)}）`);
                          const relatedPledgeText = relatedPledges.length ? relatedPledges.join('、') : '—';
                          const relatedRedemptions = state.redemptionHistory
                            .filter((r) => r.pledgeId && state.pledgeHistory.some((p) => p.id === r.pledgeId && p.releasedHkdap > 0))
                            .map((r) => r.id);
                          const relatedRedemptionText = relatedRedemptions.length ? relatedRedemptions.join('、') : '—';
                          return (
                            <div className="text-xs text-gray-600 mt-0.5">
                              关联质押单 <span className="font-mono">{relatedPledgeText}</span> · 关联解押单 <span className="font-mono">{relatedRedemptionText}</span>
                            </div>
                          );
                        })()}
                        {/* 数字凭证信息行（V6.8 自池钱包地址页合并）：符号/合约/归入时间/去向地址 */}
                        {!alreadyBurned && (
                          <div className="text-[11px] text-gray-400 font-mono mt-0.5 flex flex-wrap gap-x-3">
                            <span>{state.mintDelivery?.tokenSymbol || '—'} · 合约 {(state.mintDelivery?.contractAddress || '—').slice(0, 18)}…</span>
                            <span>归入时间 {state.transferredAt ? new Date(state.transferredAt).toLocaleDateString('zh-CN') : '—'} → {(poolConfig?.overdueReceiveAddress || state.transferredToAddress || '').slice(0, 14)}…</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!alreadyBurned && !state.heldPledgeReleased && (
                        <Button
                          size="sm"
                          className="bg-amber-600 hover:bg-amber-700"
                          hidden={!can('receipt.mature')}
                          onClick={(e) => { e.stopPropagation(); handleReleasePledge(receipt.id); }}
                        >
                          <Unlock className="h-3.5 w-3.5 mr-1" /> 金融机构解质押 · 解锁仓库
                        </Button>
                      )}
                      {/* V9.111 销毁本期全关：自行销毁操作入口隐藏（功能保留日后可开） */}
                      {false && !alreadyBurned && state.heldPledgeReleased && (
                        <Button
                          size="sm"
                          variant="destructive"
                          hidden={!can('receipt.burn')}
                          onClick={(e) => { e.stopPropagation(); setSelectedReceiptId(receipt.id); setBurnDialogOpen(true); }}
                        >
                          <Flame className="h-3.5 w-3.5 mr-1" /> 自行销毁数字凭证
                        </Button>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-gray-100 px-4 py-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mb-2">
                        <FileText className="h-3.5 w-3.5" />
                        仓单明细
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                              <th className="py-2 pr-4 font-medium">项目目录</th>
                              <th className="py-2 pr-4 font-medium">效期</th>
                              <th className="py-2 pr-4 font-medium">剩余效期</th>
                              <th className="py-2 font-medium text-right">数量</th>
                            </tr>
                          </thead>
                          <tbody>
                            {receipt.items.map((item, i) => (
                              <tr key={i} className="border-b border-gray-50 last:border-0">
                                <td className="py-2.5 pr-4 text-gray-800">{item.itemName}</td>
                                <td className="py-2.5 pr-4 text-gray-500">{item.expiryDate}</td>
                                <td className="py-2.5 pr-4 text-xs">
                                  <span className={(() => { const d = getItemRemainingShelfDays(item.expiryDate, nowTs); return d === null ? 'text-gray-400' : d === 0 ? 'text-red-600 font-medium' : d < 90 ? 'text-amber-600' : 'text-gray-600'; })()}>{formatRemainingShelfDays(item.expiryDate, nowTs)}</span>
                                </td>
                                <td className="py-2.5 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 到期处置确认 Dialog */}
      <Dialog open={matureDialogOpen} onOpenChange={setMatureDialogOpen}>
        <DialogContent className="sm:max-w-lg max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gavel className="h-5 w-5 text-amber-600" />
              到期未赎回 · 强制处置
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-3 text-sm">
              <div className="border border-gray-200 rounded-lg p-3 space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono">{selected.receipt.receiptNo}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押数字凭证</span><span className="font-medium">{formatTokenAmount(selected.state.pledge?.tokenAmount || 0)} 个</span></div>
                <div className="flex justify-between"><span className="text-gray-500">核定金额</span><span className="font-medium">{formatReceiptValue(selected.state.pledge?.approvedAmount || 0)}</span></div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setMatureDialogOpen(false)}>取消</Button>
            <Button className="bg-amber-600 hover:bg-amber-700" onClick={handleMature} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Gavel className="h-4 w-4 mr-1" />}
              执行处置
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 金融机构自行销毁 Dialog */}
      <Dialog open={burnDialogOpen} onOpenChange={setBurnDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-red-600" />
              金融机构自行销毁数字凭证（到期处置后）
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-3">
              <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono">{selected.receipt.receiptNo}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between mt-1"><span className="text-gray-500">数字凭证符号</span><span className="font-medium font-mono">{selected.state.mintDelivery?.tokenSymbol || '—'}（链 {selected.state.mintDelivery?.chain || '—'}）</span></div>
                <div className="flex justify-between mt-1"><span className="text-gray-500">销毁凭证数量</span><span className="font-medium">100%（{formatTokenAmount(selected.state.mintDelivery?.mintedAmount ?? 1)} 个）</span></div>
              </div>
              {/* V8.0：销毁指令由 数字化凭证托管钱包系统在逾期接收地址执行 */}
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
                <div className="font-mono text-gray-700 whitespace-nowrap overflow-x-auto bg-white border border-emerald-100 rounded px-2 py-1.5">{poolConfig?.overdueReceiveAddress || '—'}</div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setBurnDialogOpen(false)}>取消</Button>
            <Button variant="destructive" onClick={handleBurn} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Flame className="h-4 w-4 mr-1" />}
              确认指令 · 由托管系统销毁
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
