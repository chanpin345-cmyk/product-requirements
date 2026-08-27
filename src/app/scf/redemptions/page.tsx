'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, ChevronDown, ChevronRight, ClipboardCheck, FileText, Loader2, Unlock, Warehouse as WarehouseIcon, ArrowLeftRight, Wallet, Ban, Eye, RefreshCcw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { FilePreviewDialog, type PreviewableFile } from '@/components/warehouse/file-preview';
import {
  getAllReceiptsWithState, approveRedemption, rejectRedemption, simulateInstructionFailure, retryInstruction, useWarehouseTokenizationSignal,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';

/**
 * 解质押信息（汇银供应链金融后台）
 * 赎回记录审核（确认收到该笔还款 → 通过） + 仓单解锁明细 + 双指令执行状态（返还代币到钱包 + 仓库解锁）
 */
export default function ScfRedemptionsPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [selectedRedemptionId, setSelectedRedemptionId] = useState<string | null>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<PreviewableFile | null>(null);
  const [previewRows, setPreviewRows] = useState<[string, string][]>([]);
  const [previewDocLabel, setPreviewDocLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const openPreview = (file: PreviewableFile | null | undefined, docLabel: string, rows: [string, string][]) => {
    setPreviewFile(file ?? null);
    setPreviewDocLabel(docLabel);
    setPreviewRows(rows);
    setPreviewOpen(true);
  };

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

  const handleApprove = async () => {
    if (!selected) return;
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      approveRedemption(selected.receipt.id, selected.redemption.id, '汇银质押池风控岗');
      toast.success('解质押审核通过 · 已完成解质押', {
        description: `确认已收到还款 ${formatReceiptValue(selected.redemption.repaidAmount)} · 返还 ${formatTokenAmount(selected.redemption.redeemedTokenAmount)} 个代币到钱包并同步解锁仓库（${selected.redemption.unlockedItems.length} 个品类）`,
      });
      setApproveDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!selected) return;
    if (!rejectReason.trim()) {
      toast.error('请填写驳回理由');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      rejectRedemption(selected.receipt.id, selected.redemption.id, rejectReason.trim(), '汇银质押池风控岗');
      toast.success('解质押申请已驳回', { description: `已通知发行方：${rejectReason.trim()}` });
      setRejectDialogOpen(false);
      setRejectReason('');
    } finally {
      setSubmitting(false);
    }
  };

  /** 演示：模拟某条双指令失败 → 展示「重试」能力 */
  const handleSimulateFail = (receiptId: string, redemptionId: string, which: 'warehouse' | 'platform') => {
    simulateInstructionFailure(receiptId, redemptionId, which, '汇银质押池风控岗');
    toast.warning(`${which === 'warehouse' ? '仓库解锁' : '返还代币'}指令执行失败（演示），可点击重试`);
  };

  const handleRetry = (receiptId: string, redemptionId: string, which: 'warehouse' | 'platform') => {
    retryInstruction(receiptId, redemptionId, which, '汇银质押池风控岗');
    toast.success(`${which === 'warehouse' ? '仓库解锁' : '返还代币'}指令重试成功`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Unlock className="h-6 w-6 text-blue-600" />
          解质押信息
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          赎回记录 · 对应仓单解锁明细（项目目录 / 效期 / 数量）· 双指令执行状态（解质押即释放货权）
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">解质押（赎回）记录（{records.length}）</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : records.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-12">暂无解质押记录——发行方在「汇银质押池」还款赎回后将在此显示</p>
          ) : (
            records.map(({ receipt, state, redemption }) => {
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
                            redemption.approvalStatus === 'pending' ? 'bg-amber-100 text-amber-800 hover:bg-amber-100'
                            : redemption.approvalStatus === 'rejected' ? 'bg-red-100 text-red-700 hover:bg-red-100'
                            : redemption.approvalStatus === 'cancelled' ? 'bg-gray-200 text-gray-500 hover:bg-gray-200'
                            : 'bg-blue-100 text-blue-800 hover:bg-blue-100'
                          }>
                            {redemption.approvalStatus === 'pending' ? '待审核'
                              : redemption.approvalStatus === 'rejected' ? '已驳回'
                              : redemption.approvalStatus === 'cancelled' ? '发行方已撤销'
                              : '已审核通过 · 已解押（货权已释放）'}
                          </Badge>
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          申请 {new Date(redemption.redeemedAt).toLocaleString('zh-CN')}
                          {redemption.approvedAt && <> · 审核通过 {new Date(redemption.approvedAt).toLocaleString('zh-CN')}</>} · 归属商家 {receipt.ownerCompany}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="text-right">
                        <div className="text-[11px] text-gray-400">解押代币</div>
                        <div className="font-bold text-gray-800">{formatTokenAmount(redemption.redeemedTokenAmount)} 个</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-gray-400">还款金额</div>
                        <div className="font-bold text-blue-700">{formatReceiptValue(redemption.repaidAmount)}</div>
                      </div>
                      {redemption.approvalStatus === 'pending' && (
                        <Button
                          size="sm"
                          className="bg-amber-600 hover:bg-amber-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRedemptionId(redemption.id);
                            setApproveDialogOpen(true);
                          }}
                        >
                          <ClipboardCheck className="h-3.5 w-3.5 mr-1" /> 审核
                        </Button>
                      )}
                      {redemption.approvalStatus === 'pending' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-300 text-red-600 hover:bg-red-50"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRedemptionId(redemption.id);
                            setRejectReason('');
                            setRejectDialogOpen(true);
                          }}
                        >
                          <Ban className="h-3.5 w-3.5 mr-1" /> 驳回
                        </Button>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-gray-100">
                      {/* 双指令状态（审核通过后执行） */}
                      <div className="px-4 py-3 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-gray-500 flex items-center gap-1">
                          <ArrowLeftRight className="h-3.5 w-3.5" />
                          双指令执行状态：
                        </span>
                        <Badge variant="outline" className={`text-[11px] ${redemption.instructionWarehouse === 'done' ? 'text-emerald-700 border-emerald-200' : redemption.instructionWarehouse === 'failed' ? 'text-red-600 border-red-200' : 'text-amber-700 border-amber-200'}`}>
                          <WarehouseIcon className="h-3 w-3 mr-1" />
                          指令① 同步通知仓库系统解锁
                          {redemption.instructionWarehouse === 'done' ? ' ✓' : redemption.instructionWarehouse === 'failed' ? ' · 失败' : ' · 待执行'}
                        </Badge>
                        {redemption.approvalStatus === 'approved' && redemption.instructionWarehouse === 'failed' && (
                          <Button size="sm" variant="outline" className="h-6 px-2 text-[11px] text-emerald-700 border-emerald-300" onClick={() => handleRetry(receipt.id, redemption.id, 'warehouse')}>
                            <RefreshCcw className="h-3 w-3 mr-1" /> 重试
                          </Button>
                        )}
                        {redemption.approvalStatus === 'approved' && redemption.instructionWarehouse === 'done' && (
                          <button type="button" className="text-[10px] text-gray-400 hover:text-gray-600 underline" onClick={() => handleSimulateFail(receipt.id, redemption.id, 'warehouse')}>模拟失败（演示重试）</button>
                        )}
                        <Badge variant="outline" className={`text-[11px] ${redemption.instructionPlatform === 'done' ? 'text-emerald-700 border-emerald-200' : redemption.instructionPlatform === 'failed' ? 'text-red-600 border-red-200' : 'text-amber-700 border-amber-200'}`}>
                          <Wallet className="h-3 w-3 mr-1" />
                          指令② 质押池合约返还代币到钱包
                          {redemption.instructionPlatform === 'done' ? ' ✓' : redemption.instructionPlatform === 'failed' ? ' · 失败' : ' · 待执行'}
                        </Badge>
                        {redemption.approvalStatus === 'approved' && redemption.instructionPlatform === 'failed' && (
                          <Button size="sm" variant="outline" className="h-6 px-2 text-[11px] text-emerald-700 border-emerald-300" onClick={() => handleRetry(receipt.id, redemption.id, 'platform')}>
                            <RefreshCcw className="h-3 w-3 mr-1" /> 重试
                          </Button>
                        )}
                        {redemption.approvalStatus === 'approved' && redemption.instructionPlatform === 'done' && (
                          <button type="button" className="text-[10px] text-gray-400 hover:text-gray-600 underline" onClick={() => handleSimulateFail(receipt.id, redemption.id, 'platform')}>模拟失败（演示重试）</button>
                        )}
                        {redemption.repaymentProof && (
                          <span className="text-[11px] text-gray-500 inline-flex items-center gap-1">
                            <FileText className="h-3 w-3" />已附还款凭证：{redemption.repaymentProof.name}
                            <button type="button" onClick={() => openPreview(redemption.repaymentProof, '还款凭证', [['仓单', receipt.name], ['还款金额', formatReceiptValue(redemption.repaidAmount)], ['解押代币', `${formatTokenAmount(redemption.redeemedTokenAmount)} 个（占比 ${redemption.redeemedValueShare.toFixed(2)}%）`], ['申请时间', new Date(redemption.redeemedAt).toLocaleString('zh-CN')]])}
                              className="inline-flex items-center text-blue-600 hover:underline ml-0.5"><Eye className="h-3 w-3 mr-0.5" />预览</button>
                          </span>
                        )}
                        {redemption.approvalStatus === 'approved' && state.issuerWalletAddress && (
                          <span className="text-[11px] text-gray-500 inline-flex items-center gap-1">
                            <Wallet className="h-3 w-3" />返还钱包：{state.issuerWalletAddress}
                          </span>
                        )}
                        {redemption.rejectReason && (
                          <span className="text-[11px] text-red-600 inline-flex items-center gap-1"><Ban className="h-3 w-3" />驳回理由：{redemption.rejectReason}{redemption.rejectedAt ? `（${new Date(redemption.rejectedAt).toLocaleString('zh-CN')}）` : ''}</span>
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

      {/* 解质押审核 Dialog：确认收到该笔还款 → 审核通过（返还代币 + 仓库解锁） */}
      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-amber-600" />
              解质押审核 · 确认收到还款
            </DialogTitle>
            <DialogDescription>
              核对用户提供的已还款凭证与解锁明细 → 审核通过后质押池合约返还 RWA 代币到用户钱包，并同步通知仓库系统解锁对应商品品类及数量
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium">{selected.receipt.name}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">申请时间</span><span className="font-medium">{new Date(selected.redemption.redeemedAt).toLocaleString('zh-CN')}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">解押代币</span><span className="font-medium">{formatTokenAmount(selected.redemption.redeemedTokenAmount)} 个（占比 {selected.redemption.redeemedValueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">还款金额</span><span className="font-bold text-blue-700">{formatReceiptValue(selected.redemption.repaidAmount)}</span></div>
                <div className="flex justify-between gap-3 items-center"><span className="text-gray-500 shrink-0">已还款凭证</span><span className="font-medium font-mono text-xs break-all text-right flex items-center gap-2">{selected.redemption.repaymentProof?.name || '—'}{selected.redemption.repaymentProof && (
                    <button type="button" onClick={() => openPreview(selected.redemption.repaymentProof, '还款凭证', [['仓单', selected.receipt.name], ['还款金额', formatReceiptValue(selected.redemption.repaidAmount)], ['解押代币', `${formatTokenAmount(selected.redemption.redeemedTokenAmount)} 个（占比 ${selected.redemption.redeemedValueShare.toFixed(2)}%）`], ['申请时间', new Date(selected.redemption.redeemedAt).toLocaleString('zh-CN')]])}
                      className="inline-flex items-center text-blue-600 hover:underline shrink-0"><Eye className="h-3 w-3 mr-0.5" />预览</button>
                  )}</span></div>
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
              <p className="text-xs text-gray-400">通过后：指令① 同步通知仓库系统解锁对应商品品类及数量；指令② 质押池合约返还 RWA 代币到钱包 → 完成解质押</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveDialogOpen(false)}>取消</Button>
            <Button className="bg-amber-600 hover:bg-amber-700" onClick={handleApprove} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
              确认收到该笔还款并审核通过
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 驳回 Dialog：驳回解质押申请（附理由，发行方可重新提交） */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ban className="h-5 w-5 text-red-600" />
              驳回解质押申请
            </DialogTitle>
            <DialogDescription>
              驳回后该仓单仍计息在押（锁仓保留），发行方可在「汇银质押池」重新提交解质押申请
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium">{selected.receipt.name}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">还款金额</span><span className="font-bold text-blue-700">{formatReceiptValue(selected.redemption.repaidAmount)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">解押代币</span><span className="font-medium">{formatTokenAmount(selected.redemption.redeemedTokenAmount)} 个</span></div>
              </div>
              <div className="space-y-1.5">
                <Label>驳回理由（必填）</Label>
                <Input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="如：还款凭证金额不符 / 品类与在押不符" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>取消</Button>
            <Button variant="destructive" onClick={handleReject} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Ban className="h-4 w-4 mr-1" />}
              确认驳回
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 文件预览（还款凭证） */}
      <FilePreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title="还款凭证预览"
        docLabel={previewDocLabel}
        rows={previewRows}
        file={previewFile}
      />
    </div>
  );
}
