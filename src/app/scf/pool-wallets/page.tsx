'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Landmark, Wallet, CircleDollarSign, Loader2, Coins, Eye } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import {
  getPledgePoolConfig, updatePledgePoolConfig, usePledgePoolConfigSignal, type PledgePoolConfig,
} from '@/lib/pledge-pool-config';
import { useScfPermission } from '@/lib/scf-roles';
import {
  getAllReceiptsWithState, useWarehouseTokenizationSignal, type WarehouseTokenizationState,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/**
 * 质押池钱包地址（汇银供应链金融后台 · 独立配置页）
 * 配置质押池的两个接收地址：RWA 代币接收地址（商户质押转币入池托管）与 HKDAP 接收地址（商户解押还款收款）。
 * 财务管理员可修改（0x 42 位格式校验，变更留痕，实时同步发行方门户）；业务管理员只读（显示「财务专用」）；演示直进全权限。
 */
export default function ScfPoolWalletsPage() {
  usePledgePoolConfigSignal();
  const { can } = useScfPermission();
  const [mounted, setMounted] = useState(false);
  const [poolConfig, setPoolConfig] = useState<PledgePoolConfig | null>(null);
  const [editing, setEditing] = useState(false);
  const [rwaAddrInput, setRwaAddrInput] = useState('');
  const [hkdapAddrInput, setHkdapAddrInput] = useState('');
  const [overdueAddrInput, setOverdueAddrInput] = useState('');
  const [saving, setSaving] = useState(false);
  /** 地址代币资产 · 在钱包中查看（V6.1）：三态弹窗（选钱包签名 → 确认添加代币 → 资产视图） */
  const [viewToken, setViewToken] = useState<{ symbol: string; contract: string; amount: number; chain: string; receiptName: string; kind: 'overdue' | 'custody' } | null>(null);
  const [viewStep, setViewStep] = useState<'select' | 'adding' | 'viewing'>('select');
  const [viewWalletType, setViewWalletType] = useState('MetaMask');
  const [viewSubmitting, setViewSubmitting] = useState(false);
  const warehouseSignal = useWarehouseTokenizationSignal();

  useEffect(() => setMounted(true), []);

  const [receipts, setReceipts] = useState<{ receipt: { id: string; receiptNo: string; name: string }; state: WarehouseTokenizationState }[]>([]);

  useEffect(() => {
    if (mounted) setPoolConfig(getPledgePoolConfig());
  }, [mounted]);

  // 地址代币资产数据（挂载/信号后聚合）
  useEffect(() => {
    if (!mounted) return;
    setReceipts(getAllReceiptsWithState());
  }, [mounted, warehouseSignal]);

  /** 在钱包中查看：选插件钱包 / WalletConnect → 签名验证持有身份 → 确认添加代币 → 资产视图 */
  const handleViewSign = async () => {
    setViewSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 900));
      setViewStep('adding');
    } finally {
      setViewSubmitting(false);
    }
  };

  /** 保存地址：校验 0x 42 位格式后写入配置并留痕 */
  const handleSave = async () => {
    const addrRe = /^0x[a-fA-F0-9]{40}$/;
    if (!addrRe.test(rwaAddrInput.trim()) || !addrRe.test(hkdapAddrInput.trim()) || !addrRe.test(overdueAddrInput.trim())) {
      toast.error('地址格式不正确：需为 0x 开头的 42 位十六进制地址');
      return;
    }
    setSaving(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      updatePledgePoolConfig(
        { rwaReceiveAddress: rwaAddrInput.trim(), hkdapReceiveAddress: hkdapAddrInput.trim(), overdueReceiveAddress: overdueAddrInput.trim() },
        '汇银财务管理员',
        '池钱包地址调整',
      );
      setPoolConfig(getPledgePoolConfig());
      setEditing(false);
      toast.success('池钱包地址已更新', { description: '发行方门户质押/解押流程的收款地址已同步（变更留痕）' });
    } finally {
      setSaving(false);
    }
  };

  const canEdit = can('pledge.release');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Landmark className="h-6 w-6 text-indigo-600" />
          质押池钱包地址
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          质押池两个接收地址的配置与维护（财务管理员专用 · 变更留痕）
        </p>
      </div>

      {!mounted || !poolConfig ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <CardTitle className="text-base">接收地址</CardTitle>
              {canEdit ? (
                editing ? null : (
                  <Button size="sm" variant="outline" onClick={() => { setRwaAddrInput(poolConfig.rwaReceiveAddress); setHkdapAddrInput(poolConfig.hkdapReceiveAddress); setOverdueAddrInput(poolConfig.overdueReceiveAddress); setEditing(true); }}>
                    修改地址
                  </Button>
                )
              ) : (
                <span className="text-[10px] text-gray-400 border border-gray-200 rounded px-1.5 py-0.5">财务专用 · 仅可查看</span>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {editing ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>质押池RWA 代币接收地址（商户质押转入托管）</Label>
                  <Input value={rwaAddrInput} onChange={(e) => setRwaAddrInput(e.target.value)} className="h-10 font-mono text-xs" placeholder="0x..." />
                </div>
                <div className="space-y-1.5">
                  <Label>商户解质押还款接收地址（HKDAP 接收地址）</Label>
                  <Input value={hkdapAddrInput} onChange={(e) => setHkdapAddrInput(e.target.value)} className="h-10 font-mono text-xs" placeholder="0x..." />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>逾期仓单（RWA 代币）接收地址（到期未赎回处置后归属汇银）</Label>
                  <Input value={overdueAddrInput} onChange={(e) => setOverdueAddrInput(e.target.value)} className="h-10 font-mono text-xs" placeholder="0x..." />
                </div>
                <div className="sm:col-span-2 flex items-center justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditing(false)}>取消</Button>
                  <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700" onClick={handleSave} disabled={saving}>
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                    保存地址
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-lg border border-gray-200 p-4 space-y-1.5">
                  <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" />质押池RWA 代币接收地址（商户质押转入托管）</div>
                  <CopyableValue value={poolConfig.rwaReceiveAddress} label="RWA 代币接收地址" className="text-sm" />
                  <p className="text-[11px] text-gray-400">商户发起质押、钱包签名转币入池时，RWA 代币转账至该地址由质押池托管。</p>
                </div>
                <div className="rounded-lg border border-gray-200 p-4 space-y-1.5">
                  <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><CircleDollarSign className="h-3.5 w-3.5" />商户解质押还款接收地址（HKDAP 接收地址）</div>
                  <CopyableValue value={poolConfig.hkdapReceiveAddress} label="HKDAP 接收地址" className="text-sm" />
                  <p className="text-[11px] text-gray-400">商户解押还款时，本息 HKDAP 经第三方托管钱包系统转入该地址；汇银确认回款时人工核对到账。</p>
                </div>
                <div className="rounded-lg border border-gray-200 p-4 space-y-1.5">
                  <div className="text-[11px] text-gray-400 flex items-center gap-1.5"><Landmark className="h-3.5 w-3.5" />逾期仓单（RWA 代币）接收地址</div>
                  <CopyableValue value={poolConfig.overdueReceiveAddress} label="逾期仓单接收地址" className="text-sm" />
                  <p className="text-[11px] text-gray-400">质押期限届满未赎回执行处置后，被质押的 RWA 代币归汇银并转移至该地址。</p>
                </div>
              </div>
            )}
            <p className="text-[11px] text-gray-400">
              地址由汇银财务管理员配置并留痕，修改后实时同步发行方门户（商户侧质押/解押流程展示的收款地址即为此处配置值）；逾期处置的代币转移地址仅汇银内部使用。
            </p>
          </CardContent>
        </Card>
      )}

      {/* 地址代币资产（V6.1）：三个接收地址各自收到的代币/本息聚合视图 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Coins className="h-4 w-4 text-indigo-600" />
            地址代币资产
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* ① 逾期仓单（RWA 代币）接收地址：已归汇银的仓单代币 */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <Landmark className="h-3.5 w-3.5 text-indigo-600" />
              逾期仓单（RWA 代币）接收地址 · 已归入代币
              <span className="text-[11px] font-normal text-gray-400">
                {receipts.filter(({ state }) => state.ownership === 'held_by_huiyin').length} 个 / 合计 {formatTokenAmount(receipts.filter(({ state }) => state.ownership === 'held_by_huiyin').reduce((s, { state }) => s + (state.mintDelivery?.mintedAmount ?? 1), 0))} 个代币
              </span>
            </div>
            {(() => {
              const held = receipts.filter(({ state }) => state.ownership === 'held_by_huiyin');
              if (held.length === 0) return <p className="text-xs text-gray-400 py-3 text-center border border-dashed border-gray-200 rounded-lg">暂无已归入的仓单代币（到期未赎回处置后代币将转入下方地址）</p>;
              return (
                <div className="space-y-2">
                  {held.map(({ receipt, state }) => (
                    <div key={receipt.id} className="flex flex-wrap items-center justify-between gap-2 border border-gray-200 rounded-lg px-3 py-2.5">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-gray-900">{receipt.name} <span className="text-xs text-gray-400 font-mono">{receipt.receiptNo}</span></div>
                        <div className="text-[11px] text-gray-400 font-mono">{state.mintDelivery?.tokenSymbol || '—'} · 合约 {state.mintDelivery?.contractAddress.slice(0, 18)}…</div>
                        <div className="text-[11px] text-gray-400">归入时间 {state.transferredAt ? new Date(state.transferredAt).toLocaleDateString('zh-CN') : '—'} → {poolConfig?.overdueReceiveAddress?.slice(0, 14)}…</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-sm font-bold text-indigo-700">{formatTokenAmount(state.mintDelivery?.mintedAmount ?? 1)} 个</span>
                        <Button size="sm" variant="outline" className="h-7 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50" onClick={() => { setViewToken({ symbol: state.mintDelivery?.tokenSymbol || 'WHR', contract: state.mintDelivery?.contractAddress || '', amount: state.mintDelivery?.mintedAmount ?? 1, chain: state.mintDelivery?.chain || 'starrysea', receiptName: receipt.name, kind: 'overdue' }); setViewStep('select'); }}>
                          <Eye className="h-3 w-3 mr-1" /> 在钱包中查看
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

          {/* ② RWA 代币接收地址：当前在池托管的在押代币 */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <Wallet className="h-3.5 w-3.5 text-emerald-600" />
              RWA 代币接收地址（托管中）· 在押代币
              <span className="text-[11px] font-normal text-gray-400">
                {receipts.filter(({ state }) => ['pledged', 'approved', 'transferred', 'accruing', 're_pledged'].includes(state.pledgeStatus)).length} 笔质押
              </span>
            </div>
            {(() => {
              const custody = receipts.filter(({ state }) => ['pledged', 'approved', 'transferred', 'accruing', 're_pledged'].includes(state.pledgeStatus));
              if (custody.length === 0) return <p className="text-xs text-gray-400 py-3 text-center border border-dashed border-gray-200 rounded-lg">暂无在池托管的代币（商户质押签名转币入池后展示）</p>;
              return (
                <div className="space-y-2">
                  {custody.map(({ receipt, state }) => (
                    <div key={receipt.id} className="flex flex-wrap items-center justify-between gap-2 border border-gray-200 rounded-lg px-3 py-2.5">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-gray-900">{receipt.name} <span className="text-xs text-gray-400 font-mono">{receipt.receiptNo}</span></div>
                        <div className="text-[11px] text-gray-400">{state.mintDelivery?.tokenSymbol || '—'} · 质押状态 {({ pledged: '审批中', approved: '待代币入池', transferred: '待放款', accruing: '计息中', re_pledged: '再质押' } as Record<string, string>)[state.pledgeStatus] || state.pledgeStatus}</div>
                      </div>
                      <span className="text-sm font-bold text-emerald-700 shrink-0">{formatTokenAmount(state.pledge?.tokenAmount ?? 0)} 个</span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

          {/* ③ HKDAP 接收地址：累计收到还款本息 */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <CircleDollarSign className="h-3.5 w-3.5 text-blue-600" />
              HKDAP 接收地址 · 累计回款
              <span className="text-[11px] font-normal text-gray-400">
                合计 {formatReceiptValue(receipts.reduce((s, { state }) => s + state.redemptionHistory.filter((r) => r.approvalStatus === 'repaid' || r.approvalStatus === 'settled').reduce((x, r) => x + (r.approvedTotalAmount ?? r.repaidAmount), 0), 0))}
              </span>
            </div>
            {(() => {
              const repaidRows = receipts.flatMap(({ receipt, state }) =>
                state.redemptionHistory
                  .filter((r) => r.approvalStatus === 'repaid' || r.approvalStatus === 'settled')
                  .map((r) => ({ receipt, r, amount: r.approvedTotalAmount ?? r.repaidAmount })),
              );
              if (repaidRows.length === 0) return <p className="text-xs text-gray-400 py-3 text-center border border-dashed border-gray-200 rounded-lg">暂无回款记录（商户按核定金额还款后展示）</p>;
              return (
                <div className="space-y-2">
                  {repaidRows.map(({ receipt, r, amount }, i) => (
                    <div key={`${receipt.id}-${r.id}-${i}`} className="flex flex-wrap items-center justify-between gap-2 border border-gray-200 rounded-lg px-3 py-2.5">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-gray-900">{receipt.name} <span className="text-xs text-gray-400 font-mono">{receipt.receiptNo}</span></div>
                        <div className="text-[11px] text-gray-400">
                          {r.approvalStatus === 'settled' ? `回款确认 ${r.settledAt ? new Date(r.settledAt).toLocaleDateString('zh-CN') : '—'}` : '已还款 · 待确认回款'}
                          {r.repayCustodyRefNo ? ` · 托管流水号 ${r.repayCustodyRefNo.slice(0, 14)}…` : ''}
                        </div>
                      </div>
                      <span className="text-sm font-bold text-blue-700 shrink-0">{formatReceiptValue(amount)}</span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </CardContent>
      </Card>

      {/* 在钱包中查看 Dialog（签名 → 确认添加代币 → 资产视图，与发行方同形态） */}
      <Dialog open={!!viewToken} onOpenChange={(open) => { if (!open) setViewToken(null); }}>
        <DialogContent className="sm:max-w-lg">
          {viewStep === 'select' ? (
            <>
              <DialogHeader>
                <DialogTitle>在钱包中查看（连接钱包签名验证）</DialogTitle>
                <DialogDescription>
                  该代币已归属质押池{viewToken?.kind === 'overdue' ? '（逾期处置归入）' : ''}。连接插件钱包 / WalletConnect 并签名验证后，可将代币添加到钱包资产列表查看。
                </DialogDescription>
              </DialogHeader>
              {viewToken && (
                <div className="space-y-4">
                  <div className="border border-indigo-200 bg-indigo-50 rounded-lg p-3 flex justify-between items-start">
                    <div>
                      <div className="font-medium text-gray-900 text-sm">{viewToken.receiptName}</div>
                      <div className="text-xs text-gray-500 mt-0.5 font-mono">{viewToken.symbol} · {viewToken.chain}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-gray-400">持有代币</div>
                      <div className="font-bold text-indigo-700">{formatTokenAmount(viewToken.amount)} 个</div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>选择钱包</Label>
                    <Select value={viewWalletType} onValueChange={setViewWalletType}>
                      <SelectTrigger className="w-full h-11"><SelectValue placeholder="连接钱包" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MetaMask">MetaMask 插件钱包</SelectItem>
                        <SelectItem value="WalletConnect">WalletConnect</SelectItem>
                        <SelectItem value="OKX Wallet">OKX Wallet</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-3 text-xs space-y-1.5">
                      <div className="text-indigo-800 flex items-start gap-1.5">
                        <Landmark className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <span>
                          <b>请使用质押池接收地址连接验证</b>（{viewToken?.kind === 'overdue' ? '逾期仓单（RWA 代币）接收地址' : 'RWA 代币接收地址（托管）'}）——签名将核验该地址对代币合约的持有权限：
                        </span>
                      </div>
                      <CopyableValue
                        value={viewToken?.kind === 'overdue' ? (poolConfig?.overdueReceiveAddress || '') : (poolConfig?.rwaReceiveAddress || '')}
                        label={viewToken?.kind === 'overdue' ? '逾期仓单接收地址' : 'RWA 代币接收地址'}
                        className="text-xs"
                      />
                      <p className="text-gray-500">签名仅用于验证持有身份，不转账、不消耗 gas。</p>
                    </div>
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setViewToken(null)}>取消</Button>
                <Button className="bg-indigo-600 hover:bg-indigo-700" onClick={handleViewSign} disabled={viewSubmitting}>
                  {viewSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Wallet className="h-4 w-4 mr-1" />}
                  连接并签名验证
                </Button>
              </DialogFooter>
            </>
          ) : viewStep === 'adding' ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">确认添加代币 <Coins className="h-5 w-5 text-emerald-600" /></DialogTitle>
                <DialogDescription>{viewWalletType} 请求将以下代币添加到你的钱包资产列表</DialogDescription>
              </DialogHeader>
              {viewToken && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 py-2 border-b border-gray-100">
                    <div className="h-9 w-9 bg-gray-200 rounded-full flex items-center justify-center flex-shrink-0"><Coins className="h-4 w-4 text-gray-500" /></div>
                    <span className="text-xl font-bold text-gray-900">{viewToken.symbol}</span>
                  </div>
                  <div className="divide-y divide-gray-100">
                    <div className="flex items-center justify-between py-2.5"><span className="text-sm text-gray-700">网络</span><span className="text-sm text-gray-500">{viewToken.chain}</span></div>
                    <div className="flex items-center justify-between py-2.5 gap-3"><span className="text-sm text-gray-700 shrink-0">合约地址</span><span className="text-xs text-gray-500 font-mono break-all text-right">{viewToken.contract}</span></div>
                    <div className="flex items-center justify-between py-2.5"><span className="text-sm text-gray-700">精度</span><span className="text-sm text-gray-500">18</span></div>
                  </div>
                </div>
              )}
              <DialogFooter className="sm:justify-between">
                <Button variant="outline" onClick={() => setViewStep('select')}>拒绝</Button>
                <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => { setViewStep('viewing'); toast.success('代币已添加', { description: `${viewToken?.symbol} 已添加到 ${viewWalletType} 资产列表` }); }}>确认</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2"><Wallet className="h-5 w-5 text-emerald-600" />{viewWalletType} · 钱包资产</DialogTitle>
                <DialogDescription>签名验证通过 · 代币已归属质押池接收地址</DialogDescription>
              </DialogHeader>
              {viewToken && (
                <div className="space-y-3">
                  <div className="border border-indigo-200 bg-gradient-to-r from-indigo-50 to-blue-50 rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0">{viewToken.symbol.slice(0, 4)}</div>
                        <div>
                          <div className="font-semibold text-gray-900 text-sm">{viewToken.receiptName} RWA 代币</div>
                          <div className="text-xs text-gray-500 font-mono">{viewToken.symbol} · {viewToken.chain}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-indigo-700">{formatTokenAmount(viewToken.amount)} 个</div>
                        <div className="text-[11px] text-gray-400">代币数量</div>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-500">
                    该代币为逾期处置归入质押池的仓单凭证型 RWA（生态内循环）；如需自行销毁，请前往「逾期待处置」页操作。
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setViewStep('select')}>← 更换钱包</Button>
                <Button className="bg-indigo-600 hover:bg-indigo-700" onClick={() => setViewToken(null)}>完成</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
