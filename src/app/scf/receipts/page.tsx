'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Package, Loader2, ChevronDown, ChevronRight, FileText, Scale, Flame, Clock, Gavel, Unlock, Wallet, Eye,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getAllReceiptsWithState, maturedToHuiyin, huiyinBurnAfterMaturity, releaseHuiyinPledge, useWarehouseTokenizationSignal,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';
import { useScfPermission } from '@/lib/scf-roles';
import { getPledgePoolConfig, usePledgePoolConfigSignal, type PledgePoolConfig } from '@/lib/pledge-pool-config';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { WalletTokenViewDialog, type WalletTokenViewTarget } from '@/components/warehouse/wallet-token-view-dialog';

/**
 * 逾期待处置（汇银供应链金融后台）
 * ① 归属汇银、未处于质押锁定状态的可处置仓单（含到期未赎回处置所得）
 * ② 到期未赎回处置操作：货权/代币归汇银 → 解押释放货权 → （可选）自行销毁
 */
export default function ScfReceiptsPage() {
  // 角色权限：到期处置/解押释放→业务管理员；自行销毁→财务管理员；演示直进全放行
  const { can } = useScfPermission();
  useWarehouseTokenizationSignal();
  const warehouseSignal = useWarehouseTokenizationSignal();
  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [matureDialogOpen, setMatureDialogOpen] = useState(false);
  const [burnDialogOpen, setBurnDialogOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  // 池钱包地址（V6.6）：销毁弹窗提示存储该 RWA 代币的接收地址
  usePledgePoolConfigSignal();
  const [poolConfig, setPoolConfig] = useState<PledgePoolConfig | null>(null);
  const [burnSignerWallet, setBurnSignerWallet] = useState('MetaMask');
  const [burnSigning, setBurnSigning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  /** 在钱包中查看（V6.8）：归属汇银仓单代币三态弹窗的当前目标 */
  const [viewToken, setViewToken] = useState<WalletTokenViewTarget | null>(null);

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
      maturedToHuiyin(selectedReceiptId, '汇银质押池（到期处置）');
      toast.success('到期处置执行完成：货权/代币已归汇银', {
        description: '汇银已解押释放货权；销毁与否由汇银自行处理；已通知仓库向汇银放货。',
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
      // 钱包签名（V6.6）：链上销毁须由持钥方（质押池接收地址）签名发起
      setBurnSigning(true);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      setBurnSigning(false);
      const timestamp = Date.now();
      huiyinBurnAfterMaturity(selectedReceiptId, `0x${timestamp.toString(16).padStart(8, '0')}...hyburn`);
      toast.success('签名确认 · 汇银已自行销毁代币（到期处置）', {
        description: `签名钱包：${burnSignerWallet}（质押池逾期接收地址）· 销毁记录已同步销毁信息页`,
      });
      setBurnDialogOpen(false);
    } finally {
      setBurnSigning(false);
      setSubmitting(false);
    }
  };

  /** 货权归汇银的仓单：汇银解质押仓库，解除质押锁仓 → 未锁定（方可达提货/自行销毁） */
  const handleReleasePledge = async (receiptId: string) => {
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      releaseHuiyinPledge(receiptId, '汇银质押池（解锁仓库）');
      toast.success('已解质押解锁仓库 · 转为未锁定', {
        description: '仓库质押锁仓已解除，汇银可提货或自行销毁代币。',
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
        <p className="text-sm text-gray-500 mt-1">
          归属汇银的可处置仓单 · 到期未赎回处置
        </p>
      </div>

      {/* 到期处置操作区（质押计息中的仓单） */}
      {maturingCandidates.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600" />
              质押计息中仓单（到期处置监控 · {maturingCandidates.length}）
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs text-gray-400">
              质押期限届满未赎回的，到期前推送提醒（宽限期）→ 货权/代币归汇银 → 解押释放货权 → 仓库向汇银放货。演示环境可随时触发：
            </p>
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
                      <span className="text-xs text-gray-500">质押中 {formatTokenAmount(pledge?.tokenAmount || 0)} 个代币 · 期限 {pledge?.termDays} 天 · 归属商家 {receipt.ownerCompany}</span>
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
                        在押商品明细（锁仓仅发生在质押期间）
                      </div>
                      <div className="overflow-x-auto rounded-md border border-gray-200 bg-white">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                              <th className="py-2 pr-3 font-medium">项目目录</th>
                              <th className="py-2 pr-3 font-medium">效期</th>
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
                                <td className="py-2 pr-3 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                                <td className="py-2 pr-3 text-right text-gray-500">{formatReceiptValue(item.unitPrice ?? 0)}</td>
                                <td className="py-2 text-right text-emerald-700 font-medium">{formatReceiptValue((item.unitPrice ?? 0) * item.quantity)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="mt-1.5 text-[11px] text-gray-500">
                        质押代币 {formatTokenAmount(pledge.tokenAmount)} 个（占比 {pledge.valueShare.toFixed(2)}%）· 质押率 {pledge.approvalStatus === 'approved' ? `${pledge.pledgeRate}%` : '—'} · 核定金额 {formatReceiptValue(pledge.approvedAmount)} · 已放款 {formatReceiptValue(pledge.releasedHkdap)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* 归属汇银仓单列表 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">归属汇银仓单（{held.length}）</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : held.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-12">
              暂无归属汇银的仓单——到期未赎回处置后，仓单将归入此处（可随时处置或销毁代币）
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
                          {alreadyBurned ? '货权归汇银（已销毁）' : state.heldPledgeReleased ? '货权归汇银（未锁定）' : '货权归汇银（质押锁仓中）'}
                        </Badge>
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          处置时间 {new Date(state.lastUpdatedAt).toLocaleString('zh-CN')} · 仓单价值 {formatReceiptValue(receipt.totalValue)} · 归属商家 {receipt.ownerCompany}
                        </div>
                        {/* 代币信息行（V6.8 自池钱包地址页合并）：符号/合约/归入时间/去向地址 */}
                        {!alreadyBurned && (
                          <div className="text-[11px] text-gray-400 font-mono mt-0.5 flex flex-wrap gap-x-3">
                            <span>{state.mintDelivery?.tokenSymbol || '—'} · 合约 {(state.mintDelivery?.contractAddress || '—').slice(0, 18)}…</span>
                            <span>归入时间 {state.transferredAt ? new Date(state.transferredAt).toLocaleDateString('zh-CN') : '—'} → {(poolConfig?.overdueReceiveAddress || state.transferredToAddress || '').slice(0, 14)}…</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {/* 在钱包中查看（V6.9 收敛）：仅「未锁定」（已解质押）仓单显示——质押锁仓中代币尚在质押池托管、已销毁代币已不存在 */}
                      {!alreadyBurned && state.heldPledgeReleased && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                          hidden={!can('receipt.burn')}
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewToken({
                              symbol: state.mintDelivery?.tokenSymbol || 'WHR',
                              contract: state.mintDelivery?.contractAddress || '',
                              amount: state.mintDelivery?.mintedAmount ?? 1,
                              chain: state.mintDelivery?.chain || 'starrysea',
                              receiptNo: receipt.receiptNo,
                              transferredAt: state.transferredAt,
                            });
                          }}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" /> 在钱包中查看
                        </Button>
                      )}
                      {!alreadyBurned && !state.heldPledgeReleased && (
                        <Button
                          size="sm"
                          className="bg-amber-600 hover:bg-amber-700"
                          hidden={!can('receipt.mature')}
                          onClick={(e) => { e.stopPropagation(); handleReleasePledge(receipt.id); }}
                        >
                          <Unlock className="h-3.5 w-3.5 mr-1" /> 汇银解质押 · 解锁仓库
                        </Button>
                      )}
                      {!alreadyBurned && state.heldPledgeReleased && (
                        <Button
                          size="sm"
                          variant="destructive"
                          hidden={!can('receipt.burn')}
                          onClick={(e) => { e.stopPropagation(); setSelectedReceiptId(receipt.id); setBurnDialogOpen(true); }}
                        >
                          <Flame className="h-3.5 w-3.5 mr-1" /> 自行销毁代币
                        </Button>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-gray-100 px-4 py-3">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mb-2">
                        <FileText className="h-3.5 w-3.5" />
                        仓单明细（项目目录 / 效期 / 数量 · 汇银线下打包核定）
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                              <th className="py-2 pr-4 font-medium">项目目录</th>
                              <th className="py-2 pr-4 font-medium">效期</th>
                              <th className="py-2 font-medium text-right">数量</th>
                            </tr>
                          </thead>
                          <tbody>
                            {receipt.items.map((item, i) => (
                              <tr key={i} className="border-b border-gray-50 last:border-0">
                                <td className="py-2.5 pr-4 text-gray-800">{item.itemName}</td>
                                <td className="py-2.5 pr-4 text-gray-500">{item.expiryDate}</td>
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

      {/* 在钱包中查看 Dialog（V6.8 共享组件 · 归属汇银仓单代币） */}
      <WalletTokenViewDialog
        target={viewToken}
        onClose={() => setViewToken(null)}
        theme="indigo"
        amountLabel="持有代币"
        signHint={
          <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-3 text-xs space-y-1.5">
            <div className="text-indigo-800 flex items-start gap-1.5">
              <Wallet className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span><b>请使用质押池「逾期仓单（RWA 代币）接收地址」连接验证</b>——签名核验该地址对代币合约的持有权限：</span>
            </div>
            <CopyableValue value={poolConfig?.overdueReceiveAddress || ''} label="逾期仓单接收地址" className="text-xs" />
            {(() => {
              const t = viewToken?.transferredAt ? `（${new Date(viewToken.transferredAt).toLocaleString('zh-CN')}）` : '';
              return (
                <div className="rounded-md bg-white border border-indigo-100 px-2 py-1.5 text-[11px] text-gray-600 leading-relaxed">
                  <b className="text-gray-800">签名前请先确认：</b>该质押代币已由质押池钱包（质押托管地址）转入上述「逾期仓单（RWA 代币）接收地址」{t}——链上转账确认到账后再连接签名，避免地址无资产导致钱包视图为空。
                </div>
              );
            })()}
          </div>
        }
        assetExtra={
          <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-500">
            该代币为到期未赎回处置后归入质押池的仓单凭证型 RWA（生态内循环）；如需自行销毁，请在本页「自行销毁代币」操作（V6.6 起需钱包签名）。
          </div>
        }
      />

      {/* 到期处置确认 Dialog */}
      <Dialog open={matureDialogOpen} onOpenChange={setMatureDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gavel className="h-5 w-5 text-amber-600" />
              到期未赎回 · 强制处置
            </DialogTitle>
            <DialogDescription>
              质押期限届满且宽限期内未还本付息赎回 → 按协议执行处置
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-3 text-sm">
              <div className="border border-gray-200 rounded-lg p-3 space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono">{selected.receipt.receiptNo}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押代币</span><span className="font-medium">{formatTokenAmount(selected.state.pledge?.tokenAmount || 0)} 个</span></div>
                <div className="flex justify-between"><span className="text-gray-500">核定金额</span><span className="font-medium">{formatReceiptValue(selected.state.pledge?.approvedAmount || 0)}</span></div>
              </div>
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800 space-y-1">
                <p>处置链（2026-08-21 会议确认顺序）：</p>
                <p>① 到期通知（宽限期提醒）→ ② <b>货权/代币归汇银（质押池）</b> → ③ 汇银解押释放货权（销毁与否自定）→ ④ 仓库向汇银放货（按项目×数量解锁出库）</p>
                <p>处置全程留痕可审计，非发行方签名。</p>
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

      {/* 汇银自行销毁 Dialog */}
      <Dialog open={burnDialogOpen} onOpenChange={setBurnDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-red-600" />
              汇银自行销毁代币（到期处置后）
            </DialogTitle>
            <DialogDescription>
              解押释放货权后，是否销毁代币由汇银自行处理（销毁与否自定）
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-3">
              <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono">{selected.receipt.receiptNo}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between mt-1"><span className="text-gray-500">代币符号</span><span className="font-medium font-mono">{selected.state.mintDelivery?.tokenSymbol || '—'}（链 {selected.state.mintDelivery?.chain || '—'}）</span></div>
                <div className="flex justify-between mt-1"><span className="text-gray-500">销毁份额</span><span className="font-medium">100%（{formatTokenAmount(selected.state.mintDelivery?.mintedAmount ?? 1)} 个 · 货权已归汇银）</span></div>
              </div>
              {/* 应连接的存储地址提示（V6.6）：该 RWA 代币当前存放于逾期仓单接收地址 */}
              <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-3 text-xs space-y-1.5">
                <div className="text-indigo-800 flex items-start gap-1.5">
                  <Wallet className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span><b>请使用存储该 RWA 代币的钱包连接签名</b>——当前代币存放于「逾期仓单（RWA 代币）接收地址」：</span>
                </div>
                <div className="font-mono text-gray-700 whitespace-nowrap overflow-x-auto bg-white border border-indigo-100 rounded px-2 py-1.5">{poolConfig?.overdueReceiveAddress || '—'}</div>
              </div>
              <div className="space-y-1.5">
                <Label>签名钱包</Label>
                <Select value={burnSignerWallet} onValueChange={setBurnSignerWallet}>
                  <SelectTrigger className="w-full h-10"><SelectValue placeholder="连接钱包" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MetaMask">MetaMask 插件钱包</SelectItem>
                    <SelectItem value="WalletConnect">WalletConnect</SelectItem>
                    <SelectItem value="OKX Wallet">OKX Wallet</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-gray-400">签名确认后执行链上销毁（生成销毁 TxHash，记录同步销毁信息页）；签名不消耗 gas。</p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setBurnDialogOpen(false)}>取消</Button>
            <Button variant="destructive" onClick={handleBurn} disabled={submitting || burnSigning}>
              {burnSigning ? <><Loader2 className="h-4 w-4 animate-spin mr-1" /> 签名中…</> : submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Flame className="h-4 w-4 mr-1" />}
              签名确认销毁
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
