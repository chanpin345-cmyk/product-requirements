'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ChevronDown, ChevronRight, FileText, Loader2, Unlock, Warehouse as WarehouseIcon, ArrowLeftRight, Wallet, Landmark, RefreshCcw, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getAllReceiptsWithState, settleRedemption, simulateInstructionFailure, retryInstruction, useWarehouseTokenizationSignal,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';

/**
 * 解质押信息（汇银供应链金融后台）
 * 新流程：链上转账自动核付——用户连接钱包（须与质押申请钱包一致）签名将本息 HKDAP 转入质押池
 * → 质押池合约核对到账金额与来源地址 → 自动解质押（RWA 代币返还用户钱包 + 通知仓库系统解锁）。
 * 汇银后台仅查看链上核付记录与双指令执行状态（失败可重试演示），不再人工审核还款。
 */
export default function ScfRedemptionsPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [settleDialogOpen, setSettleDialogOpen] = useState(false);
  const [selectedRedemptionId, setSelectedRedemptionId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** 按仓单筛选（仓单号 / 仓单名称模糊匹配，空 = 全部） */
  const [receiptFilter, setReceiptFilter] = useState('');
  /** 状态筛选（链上核付链路组合态） */
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => setMounted(true), []);

  const records = useMemo(() => {
    void warehouseSignal; // 信号版本仅作 memo 刷新触发
    if (!mounted) return [];
    return getAllReceiptsWithState()
      .filter(({ state }) => state.redemptionHistory.length > 0)
      .flatMap(({ receipt, state }) =>
        state.redemptionHistory.map((r) => ({ receipt, state, redemption: r })),
      )
      .sort((a, b) => new Date(b.redemption.redeemedAt).getTime() - new Date(a.redemption.redeemedAt).getTime());
  }, [mounted, warehouseSignal]);

  const selected = useMemo(() => records.find((r) => r.redemption.id === selectedRedemptionId) || null, [records, selectedRedemptionId]);

  const filteredRecords = useMemo(() => {
    const q = receiptFilter.trim().toLowerCase();
    return records.filter(({ redemption }) => {
      const matchQ = !q || redemption.receiptNo.toLowerCase().includes(q) || redemption.receiptName.toLowerCase().includes(q);
      if (!matchQ) return false;
      if (statusFilter === 'all') return true;
      const a = redemption.approvalStatus;
      switch (statusFilter) {
        case 'repaid': return a === 'repaid';
        case 'settled': return a === 'settled';
        case 'failed': return a === 'settled' && (redemption.instructionWarehouse === 'failed' || redemption.instructionPlatform === 'failed');
        case 'cancelled': return a === 'cancelled';
        default: return true;
      }
    });
  }, [records, receiptFilter, statusFilter]);

  const handleSettle = async () => {
    if (!selected) return;
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 900));
      settleRedemption(selected.receipt.id, selected.redemption.id);
      toast.success('质押池合约核付完成 · 已自动解质押', {
        description: `本息 ${formatReceiptValue(selected.redemption.repaidAmount)} HKDAP 核对无误 · 已返还 ${formatTokenAmount(selected.redemption.redeemedTokenAmount)} 个代币到用户钱包并同步解锁仓库（${selected.redemption.unlockedItems.length} 个品类）`,
      });
      setSettleDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /** 演示：模拟某条双指令失败 → 展示「重试」能力 */
  const handleSimulateFail = (receiptId: string, redemptionId: string, which: 'warehouse' | 'platform') => {
    simulateInstructionFailure(receiptId, redemptionId, which);
    toast.warning(`${which === 'warehouse' ? '仓库解锁' : '代币返还'}指令执行失败（演示），可点击重试`);
  };

  const handleRetry = (receiptId: string, redemptionId: string, which: 'warehouse' | 'platform') => {
    retryInstruction(receiptId, redemptionId, which);
    toast.success(`${which === 'warehouse' ? '仓库解锁' : '代币返还'}指令重试成功`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Unlock className="h-6 w-6 text-blue-600" />
          解质押信息
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          链上核付记录 · 用户钱包签名转入本息 HKDAP → 质押池合约核对到账自动解质押（代币返还 + 仓库解锁）· 无需人工审核
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-base">解质押（赎回）记录（{filteredRecords.length}{(receiptFilter.trim() || statusFilter !== 'all') ? ` / 共 ${records.length}` : ''}）</CardTitle>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
              <div className="relative w-full sm:w-64">
                <Input
                  value={receiptFilter}
                  onChange={(e) => setReceiptFilter(e.target.value)}
                  placeholder="按仓单筛选：仓单号 / 仓单名称"
                  className="h-9 text-sm pr-8"
                />
                {receiptFilter && (
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                    onClick={() => setReceiptFilter('')}
                  >✕</button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: 'all', label: '全部' },
                  { key: 'repaid', label: '待合约核付' },
                  { key: 'settled', label: '已解质押' },
                  { key: 'failed', label: '指令失败' },
                  { key: 'cancelled', label: '异常冻结' },
                ].map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`px-2.5 py-1 rounded-full text-xs whitespace-nowrap transition-colors ${statusFilter === key ? 'bg-emerald-700 text-white font-medium' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : filteredRecords.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-12">{receiptFilter.trim() ? '没有匹配该仓单的解质押记录' : '暂无解质押记录——发行方在「汇银质押池」钱包签名转账本息后将在此显示'}</p>
          ) : (
            filteredRecords.map(({ receipt, state, redemption }) => {
              const key = redemption.id;
              const isOpen = expanded === key;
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
                          <Badge className={
                            redemption.approvalStatus === 'repaid' ? 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100'
                            : redemption.approvalStatus === 'cancelled' ? 'bg-gray-200 text-gray-500 hover:bg-gray-200'
                            : 'bg-blue-100 text-blue-800 hover:bg-blue-100'
                          }>
                            {redemption.approvalStatus === 'repaid' ? 'HKDAP 已到账 · 待合约核付'
                              : redemption.approvalStatus === 'cancelled' ? '异常冻结 · 需风控核实'
                              : '合约核付完成 · 已解质押（货权已释放）'}
                          </Badge>
                          {redemption.walletMatched === false && (
                            <Badge className="bg-red-100 text-red-700 hover:bg-red-100">地址不一致 · 需风控核实</Badge>
                          )}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          申请 {new Date(redemption.redeemedAt).toLocaleString('zh-CN')}
                          {redemption.settledAt && <> · 解质押完成 {new Date(redemption.settledAt).toLocaleString('zh-CN')}</>} · 归属商家 {receipt.ownerCompany}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="text-right">
                        <div className="text-[11px] text-gray-400">解押代币</div>
                        <div className="font-bold text-gray-800">{formatTokenAmount(redemption.redeemedTokenAmount)} 个</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-gray-400">本息 HKDAP</div>
                        <div className="font-bold text-blue-700">{formatReceiptValue(redemption.repaidAmount)}</div>
                      </div>
                      {redemption.approvalStatus === 'repaid' && (
                        <Button
                          size="sm"
                          className="bg-indigo-600 hover:bg-indigo-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRedemptionId(redemption.id);
                            setSettleDialogOpen(true);
                          }}
                        >
                          <ShieldCheck className="h-3.5 w-3.5 mr-1" /> 合约核付
                        </Button>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-gray-100">
                      {/* 链上核付记录 */}
                      <div className="px-4 py-3 space-y-1.5 bg-indigo-50/40">
                        <div className="text-xs font-medium text-indigo-700 flex items-center gap-1">
                          <Landmark className="h-3.5 w-3.5" /> 链上核付记录
                        </div>
                        {redemption.repayTxHash ? (
                          <div className="text-xs text-gray-600">
                            <b className="text-gray-800">① 用户 → 质押池</b>：本息 <b className="text-gray-800">{formatReceiptValue(redemption.repaidAmount)} HKDAP</b>
                            （本金 {formatReceiptValue(redemption.principalAmount)} + 利息 {formatReceiptValue(redemption.interestAmount)}）
                            {redemption.repayFromWallet ? ` · ${redemption.repayFromWallet}` : ''}
                            {redemption.repaidAt ? ` · ${new Date(redemption.repaidAt).toLocaleString('zh-CN')}` : ''}
                            <span className="font-mono text-gray-400"> · TxHash {redemption.repayTxHash.slice(0, 18)}…</span>
                          </div>
                        ) : (
                          <div className="text-xs text-amber-700">该记录为异常冻结样例（如地址核验未通过被合约拦截），正常流程中签名转账即落「已到账」记录，无申请单阶段</div>
                        )}
                        {redemption.returnTxHash && (
                          <div className="text-xs text-gray-600">
                            <b className="text-gray-800">② 质押池 → 用户钱包</b>：RWA 代币返还 <b className="text-gray-800">{formatTokenAmount(redemption.redeemedTokenAmount)} 个</b>
                            {redemption.settledAt ? ` · ${new Date(redemption.settledAt).toLocaleString('zh-CN')}` : ''}
                            <span className="font-mono text-gray-400"> · TxHash {redemption.returnTxHash.slice(0, 18)}…</span>
                          </div>
                        )}
                        {redemption.walletMatched !== undefined && (
                          <div className="text-xs text-gray-600">
                            <b className="text-gray-800">③ 钱包地址校验</b>：{redemption.walletMatched
                              ? <span className="text-emerald-700">转账地址与质押登记地址一致 ✓（{state.issuerWalletAddress || '—'}）</span>
                              : <span className="text-red-600">转账地址与质押登记地址不一致，自动核付已被拦截，需风控人工核实</span>}
                          </div>
                        )}
                      </div>
                      {/* 双指令状态（合约核付后自动执行） */}
                      <div className="px-4 py-3 flex flex-wrap items-center gap-2 border-t border-gray-100">
                        <span className="text-xs font-medium text-gray-500 flex items-center gap-1">
                          <ArrowLeftRight className="h-3.5 w-3.5" />
                          双指令执行状态：
                        </span>
                        <Badge variant="outline" className={`text-[11px] ${redemption.instructionWarehouse === 'done' ? 'text-emerald-700 border-emerald-200' : redemption.instructionWarehouse === 'failed' ? 'text-red-600 border-red-200' : 'text-amber-700 border-amber-200'}`}>
                          <WarehouseIcon className="h-3 w-3 mr-1" />
                          指令① 同步通知仓库系统解锁
                          {redemption.instructionWarehouse === 'done' ? ' ✓' : redemption.instructionWarehouse === 'failed' ? ' · 失败' : ' · 待执行'}
                        </Badge>
                        {redemption.approvalStatus === 'settled' && redemption.instructionWarehouse === 'failed' && (
                          <Button size="sm" variant="outline" className="h-6 px-2 text-[11px] text-emerald-700 border-emerald-300" onClick={() => handleRetry(receipt.id, redemption.id, 'warehouse')}>
                            <RefreshCcw className="h-3 w-3 mr-1" /> 重试
                          </Button>
                        )}
                        {redemption.approvalStatus === 'settled' && redemption.instructionWarehouse === 'done' && (
                          <button type="button" className="text-[10px] text-gray-400 hover:text-gray-600 underline" onClick={() => handleSimulateFail(receipt.id, redemption.id, 'warehouse')}>模拟失败（演示重试）</button>
                        )}
                        <Badge variant="outline" className={`text-[11px] ${redemption.instructionPlatform === 'done' ? 'text-emerald-700 border-emerald-200' : redemption.instructionPlatform === 'failed' ? 'text-red-600 border-red-200' : 'text-amber-700 border-amber-200'}`}>
                          <Wallet className="h-3 w-3 mr-1" />
                          指令② 质押池合约返还代币到钱包
                          {redemption.instructionPlatform === 'done' ? ' ✓' : redemption.instructionPlatform === 'failed' ? ' · 失败' : ' · 待执行'}
                        </Badge>
                        {redemption.approvalStatus === 'settled' && redemption.instructionPlatform === 'failed' && (
                          <Button size="sm" variant="outline" className="h-6 px-2 text-[11px] text-emerald-700 border-emerald-300" onClick={() => handleRetry(receipt.id, redemption.id, 'platform')}>
                            <RefreshCcw className="h-3 w-3 mr-1" /> 重试
                          </Button>
                        )}
                        {redemption.approvalStatus === 'settled' && redemption.instructionPlatform === 'done' && (
                          <button type="button" className="text-[10px] text-gray-400 hover:text-gray-600 underline" onClick={() => handleSimulateFail(receipt.id, redemption.id, 'platform')}>模拟失败（演示重试）</button>
                        )}
                        <span className="basis-full text-[10px] text-gray-400">一致性说明：真实环境为跨系统异步执行（仓库系统按回执解锁商品；链上合约按签名返还代币）。指令失败可重试直至成功，以两步均确认为完成条件。</span>
                      </div>
                      {/* 解锁明细 */}
                      <div className="px-4 pb-4">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mb-2">
                          <FileText className="h-3.5 w-3.5" />
                          仓单解锁明细（按品类 × 数量解锁出库 · 占比映射代币）
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                                <th className="py-2 pr-4 font-medium">项目目录</th>
                                <th className="py-2 pr-4 font-medium">规格</th>
                                <th className="py-2 pr-4 font-medium">效期</th>
                                <th className="py-2 pr-4 font-medium text-right">解锁数量</th>
                                <th className="py-2 pr-4 font-medium text-right">报关价总估值</th>
                              </tr>
                            </thead>
                            <tbody>
                              {redemption.unlockedItems.map((item, i) => (
                                <tr key={i} className="border-b border-gray-50 last:border-0">
                                  <td className="py-2.5 pr-4 text-gray-800">{item.itemName}</td>
                                  <td className="py-2.5 pr-4 text-gray-500">{item.spec}</td>
                                  <td className="py-2.5 pr-4 text-gray-500">{item.expiryDate}</td>
                                  <td className="py-2.5 pr-4 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                                  <td className="py-2.5 text-right text-emerald-700 font-medium">{formatReceiptValue((item.unitPrice ?? 0) * item.quantity)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          <div className="text-xs text-gray-500 pt-2 pb-1">
                            解押代币合计：<b className="text-blue-700">{formatTokenAmount(redemption.redeemedTokenAmount)} 个</b>（占比 {redemption.redeemedValueShare.toFixed(4)}%，系统按品类价值占比自动计算）
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 合约核付 Dialog：HKDAP 已到账 → 模拟链上合约回调（核对金额+地址 → 自动解质押：返还代币 + 仓库解锁） */}
      <Dialog open={settleDialogOpen} onOpenChange={setSettleDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-indigo-600" />
              质押池合约核付 · 确认解质押
            </DialogTitle>
            <DialogDescription>
              合约已收到用户的本息 HKDAP 转账 → 核对到账金额与来源钱包地址（须与质押登记地址一致）无误后自动执行：返还 RWA 代币到用户钱包 + 同步通知仓库系统解锁对应品类
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium">{selected.receipt.name}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">申请时间</span><span className="font-medium">{new Date(selected.redemption.redeemedAt).toLocaleString('zh-CN')}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">解押代币</span><span className="font-medium">{formatTokenAmount(selected.redemption.redeemedTokenAmount)} 个（占比 {selected.redemption.redeemedValueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">本金</span><span className="font-medium">{formatReceiptValue(selected.redemption.principalAmount)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">利息</span><span className="font-medium">{formatReceiptValue(selected.redemption.interestAmount)}</span></div>
                <div className="flex justify-between border-t border-gray-100 pt-1"><span className="text-gray-500">到账本息</span><span className="font-bold text-blue-700">{formatReceiptValue(selected.redemption.repaidAmount)}</span></div>
                <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">转账 TxHash</span><span className="font-medium font-mono text-xs break-all text-right">{selected.redemption.repayTxHash || '—'}</span></div>
                <div className="flex justify-between gap-3 items-center">
                  <span className="text-gray-500 shrink-0">转账钱包</span>
                  <span className="font-medium font-mono text-xs break-all text-right flex items-center gap-2">
                    {selected.redemption.repayFromWallet || '—'}
                    {selected.redemption.walletMatched === true && <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]">与质押地址一致 ✓</Badge>}
                    {selected.redemption.walletMatched === false && <Badge className="bg-red-100 text-red-700 hover:bg-red-100 text-[10px]">不一致</Badge>}
                  </span>
                </div>
                <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">返还钱包</span><span className="font-medium font-mono text-xs break-all text-right">{selected.state.issuerWalletAddress || '—'}</span></div>
              </div>
              <div className="rounded-lg border border-gray-200 overflow-hidden">
                <div className="px-3 py-2 bg-gray-50 text-xs font-medium text-gray-500">仓单解锁明细（与发行方申请时一致）</div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                      <th className="py-2 pr-3 font-medium">项目目录</th>
                      <th className="py-2 pr-3 font-medium">规格</th>
                      <th className="py-2 pr-3 font-medium">效期</th>
                      <th className="py-2 pr-3 font-medium text-right">解锁数量</th>
                      <th className="py-2 pr-3 font-medium text-right">报关单价</th>
                      <th className="py-2 font-medium text-right">报关价总估值</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.redemption.unlockedItems.map((item, i) => (
                      <tr key={i} className="border-b border-gray-50 last:border-0">
                        <td className="py-2 pr-3 text-gray-800">{item.itemName}</td>
                        <td className="py-2 pr-3 text-gray-500">{item.spec}</td>
                        <td className="py-2 pr-3 text-gray-500">{item.expiryDate}</td>
                        <td className="py-2 pr-3 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                        <td className="py-2 pr-3 text-right text-gray-500">{formatReceiptValue(item.unitPrice ?? 0)}</td>
                        <td className="py-2 text-right text-emerald-700 font-medium">{formatReceiptValue((item.unitPrice ?? 0) * item.quantity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-gray-400">核付后：指令① 同步通知仓库系统解锁对应商品品类及数量；指令② 质押池合约返还 RWA 代币到用户钱包 → 完成解质押</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettleDialogOpen(false)}>取消</Button>
            <Button className="bg-indigo-600 hover:bg-indigo-700" onClick={handleSettle} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
              确认到账无误 · 执行合约核付
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
