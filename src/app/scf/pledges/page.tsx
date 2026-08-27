'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Lock, Loader2, ChevronDown, ChevronRight, CircleDollarSign, CheckCircle2, Clock, ClipboardCheck, Wallet, FileText, Ban, Eye } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { FilePreviewDialog, type PreviewableFile } from '@/components/warehouse/file-preview';
import {
  getAllReceiptsWithState, approvePledge, rejectPledge, releasePledge, useWarehouseTokenizationSignal,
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
  const [amountInput, setAmountInput] = useState('');
  const [contractNo, setContractNo] = useState('');
  const [contractFile, setContractFile] = useState<PreviewableFile | null>(null);
  const [releaseDialogOpen, setReleaseDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<PreviewableFile | null>(null);
  const [previewRows, setPreviewRows] = useState<[string, string][]>([]);
  const [previewDocLabel, setPreviewDocLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);

  /** 打开合同/凭证文件预览：有 dataUrl 内嵌渲染，无则展示模拟文档 */
  const openPreview = (file: PreviewableFile | null | undefined, docLabel: string, rows: [string, string][]) => {
    setPreviewFile(file ?? null);
    setPreviewDocLabel(docLabel);
    setPreviewRows(rows);
    setPreviewOpen(true);
  };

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
    const amount = Number(amountInput);
    if (!amount || amount <= 0) {
      toast.error('请输入人工核定金额（元）');
      return;
    }
    if (!contractNo.trim()) {
      toast.error('请录入合同编号');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      approvePledge(
        selectedReceiptId,
        { approvedAmount: amount, contractNo: contractNo.trim(), contractFile: contractFile || undefined },
        '汇银质押池风控岗',
      );
      toast.success('质押审批通过（待代币入池）', {
        description: `核定 ${formatReceiptValue(amount)} · 合同 ${contractNo.trim()} · 等待发行方钱包签名转入代币`,
      });
      setApproveDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRelease = async () => {
    if (!selectedReceiptId || !selected) return;
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      releasePledge(selectedReceiptId, '汇银质押池风控岗');
      toast.success('放款完成·已标记已放款', {
        description: `按核定金额 ${formatReceiptValue(selected.pledge.approvedAmount)} 释放 HKDAP · 进入计息 · 发行方门户与总览已同步`,
      });
      setReleaseDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!selectedReceiptId || !selected) return;
    if (!rejectReason.trim()) {
      toast.error('请填写驳回理由');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      rejectPledge(selectedReceiptId, rejectReason.trim(), '汇银质押池风控岗');
      toast.success('质押申请已驳回', { description: `已通知发行方：${rejectReason.trim()}` });
      setRejectDialogOpen(false);
      setRejectReason('');
    } finally {
      setSubmitting(false);
    }
  };

  /** 读取文件为 dataUrl（本地预览用）；>2MB 仅记元信息 */
  const readFileAsDataUrl = (f: File): Promise<string | undefined> =>
    new Promise((resolve) => {
      if (f.size > 2 * 1024 * 1024) return resolve(undefined);
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(f);
    });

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
              const isActive = currentStatus === 'pledged' || currentStatus === 'approved' || currentStatus === 'transferred' || currentStatus === 'accruing';
              const badge =
                isPending ? { text: '待审批（人工定价）', cls: 'bg-amber-100 text-amber-800 hover:bg-amber-100' } :
                pledge.approvalStatus === 'rejected' ? { text: '已驳回', cls: 'bg-red-100 text-red-700 hover:bg-red-100' } :
                pledge.approvalStatus === 'cancelled' ? { text: '发行方已撤销', cls: 'bg-gray-200 text-gray-500 hover:bg-gray-200' } :
                currentStatus === 'approved' ? { text: '已审批 · 待代币入池', cls: 'bg-blue-100 text-blue-800 hover:bg-blue-100' } :
                currentStatus === 'transferred' ? { text: '代币已入池 · 待放款', cls: 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100' } :
                currentStatus === 'accruing' ? { text: '已放款', cls: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100' } :
                null;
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
                          {badge ? <Badge className={badge.cls}>{badge.text}</Badge> : null}
                          {!isActive && <Badge variant="outline" className="text-[11px]">已结束</Badge>}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          质押 {formatTokenAmount(pledge.tokenAmount)} 个代币（占比 {pledge.valueShare.toFixed(4)}%）· 期限 {pledge.termDays} 天 · {new Date(pledge.startedAt).toLocaleString('zh-CN')} · 归属商家 {receipt.ownerCompany}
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
                          className="bg-amber-600 hover:bg-amber-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedReceiptId(receipt.id);
                            setAmountInput(String(pledge.referenceAmount ?? pledge.approvedAmount));
                            setContractNo(pledge.contractNo || '');
                            setContractFile(pledge.contractFile || null);
                            setApproveDialogOpen(true);
                          }}
                        >
                          <ClipboardCheck className="h-3.5 w-3.5 mr-1" /> 审批
                        </Button>
                      )}
                      {isPending && isActive && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-300 text-red-600 hover:bg-red-50"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedReceiptId(receipt.id);
                            setRejectReason('');
                            setRejectDialogOpen(true);
                          }}
                        >
                          <Ban className="h-3.5 w-3.5 mr-1" /> 驳回
                        </Button>
                      )}
                      {currentStatus === 'transferred' && (
                        <Button
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedReceiptId(receipt.id);
                            setReleaseDialogOpen(true);
                          }}
                        >
                          <CircleDollarSign className="h-3.5 w-3.5 mr-1" /> 放款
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
                                <th className="py-2 pr-4 font-medium text-right">报关单价</th>
                                <th className="py-2 font-medium text-right">报关价总估值</th>
                              </tr>
                            </thead>
                            <tbody>
                              {pledge.lockedItems.map((item, i) => (
                                <tr key={i} className="border-b border-gray-50 last:border-0">
                                  <td className="py-2.5 pr-4 text-gray-800">{item.itemName}</td>
                                  <td className="py-2.5 pr-4 text-gray-500">{item.spec}</td>
                                  <td className="py-2.5 pr-4 text-gray-500">{item.expiryDate}</td>
                                  <td className="py-2.5 pr-4 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                                  <td className="py-2.5 pr-4 text-right text-gray-500 text-xs">{formatReceiptValue(item.unitPrice ?? 0)}</td>
                                  <td className="py-2.5 text-right text-emerald-700 font-medium">{formatReceiptValue(((item.unitPrice ?? 0) * item.quantity))}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                      <div className="px-4 pb-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-gray-500 border-t border-gray-50 pt-3">
                        <span>质押代币数量：{formatTokenAmount(pledge.tokenAmount)} 个（占比 {pledge.valueShare.toFixed(4)}%）</span>
                        <span>质押率（人工核定）：{pledge.approvalStatus === 'approved' ? `${pledge.pledgeRate}%` : '—'}</span>
                        {pledge.contractNo && (
                          <span className="inline-flex items-center gap-1"><FileText className="h-3 w-3 text-gray-400" />合同 {pledge.contractNo}{pledge.contractFile ? ` · ${pledge.contractFile.name}` : ''}
                            {pledge.contractFile && (
                              <button type="button" onClick={(e) => { e.stopPropagation(); openPreview(pledge.contractFile, '质押合同', [['合同编号', pledge.contractNo ?? '—'], ['仓单', receipt.name], ['质押代币', `${formatTokenAmount(pledge.tokenAmount)} 个（占比 ${pledge.valueShare.toFixed(2)}%）`], ['核定金额', formatReceiptValue(pledge.approvedAmount)], ['签署日期', pledge.approvedAt ? new Date(pledge.approvedAt).toLocaleDateString('zh-CN') : '—']]); }}
                                className="inline-flex items-center text-blue-600 hover:underline ml-1 text-[11px]"><Eye className="h-3 w-3 mr-0.5" />预览</button>
                            )}
                          </span>
                        )}
                        {pledge.rejectReason && (
                          <span className="inline-flex items-center gap-1 text-red-600"><Ban className="h-3 w-3" />驳回理由：{pledge.rejectReason}{pledge.rejectedAt ? `（${new Date(pledge.rejectedAt).toLocaleString('zh-CN')}）` : ''}</span>
                        )}
                        {pledge.approvedAt && (
                          <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-emerald-500" />审批通过 {new Date(pledge.approvedAt).toLocaleString('zh-CN')}</span>
                        )}
                        {pledge.tokenTransferredAt && (
                          <span className="inline-flex items-center gap-1"><Wallet className="h-3 w-3 text-indigo-500" />代币已入池 {new Date(pledge.tokenTransferredAt).toLocaleString('zh-CN')}{pledge.transferSignerWallet ? ` · ${pledge.transferSignerWallet}` : ''}{pledge.transferTxHash ? ` · ${pledge.transferTxHash.slice(0, 14)}…` : ''}</span>
                        )}
                        {pledge.releasedAt && (
                          <span className="inline-flex items-center gap-1"><CircleDollarSign className="h-3 w-3 text-emerald-500" />已放款 {formatReceiptValue(pledge.releasedHkdap)} · {new Date(pledge.releasedAt).toLocaleString('zh-CN')}</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 审批 Dialog：人工核定金额 + 合同编号 + 合同文件上传 → 状态「已审批·待代币入池」 */}
      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-600" />
              质押审批 · 人工定价 + 合同
            </DialogTitle>
            <DialogDescription>
              质押池风控岗审批（线下磋商核定融资额 / 质押率 + 录入合同编号 / 上传合同文件）→ 审批通过后等待发行方钱包签名转入代币，到账后方可放款
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium">{selected.receipt.name}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押代币数量</span><span className="font-medium">{formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 {selected.pledge.valueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">系统核定参考</span><span className="font-medium">{formatReceiptValue(selected.pledge.referenceAmount ?? selected.pledge.approvedAmount)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">锁定商品</span><span className="font-medium">{selected.pledge.lockedItems.length} 项</span></div>
              </div>
              <div className="space-y-1.5">
                <Label>人工核定金额（元）</Label>
                <Input type="number" value={amountInput} onChange={(e) => setAmountInput(e.target.value)} className="h-11" />
                <p className="text-xs text-gray-400">防虚报价格——审批依据线下磋商核定结果，放款时按此金额直接释放</p>
              </div>
              <div className="space-y-1.5">
                <Label>合同编号</Label>
                <Input value={contractNo} onChange={(e) => setContractNo(e.target.value)} placeholder="如 HY-PL-2026-XXXX" className="h-11" />
              </div>
              <div className="space-y-1.5">
                <Label>合同文件</Label>
                <Input
                  type="file"
                  className="h-11 file:mr-3 file:rounded-md file:border-0 file:bg-amber-50 file:px-3 file:text-xs file:text-amber-700"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setContractFile({ name: f.name, size: f.size, dataUrl: await readFileAsDataUrl(f) });
                  }}
                />
                {contractFile && (
                  <p className="text-xs text-gray-400 flex items-center gap-2">
                    <span>已选择：{contractFile.name}{contractFile.size ? `（${(contractFile.size / 1024).toFixed(0)} KB）` : ''}</span>
                    <button type="button" onClick={() => openPreview(contractFile, '质押合同', [['合同编号', contractNo || '待录入'], ['仓单', selected.receipt.name], ['质押代币', `${formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 ${selected.pledge.valueShare.toFixed(2)}%）`], ['核定金额', formatReceiptValue(Number(amountInput) || 0)], ['签署日期', new Date().toLocaleDateString('zh-CN')]])}
                      className="inline-flex items-center text-blue-600 hover:underline"><Eye className="h-3 w-3 mr-0.5" />预览</button>
                  </p>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveDialogOpen(false)}>取消</Button>
            <Button className="bg-amber-600 hover:bg-amber-700" onClick={handleApprove} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
              审批通过（待代币入池）
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 放款 Dialog：确认代币已入池 → 按核定金额放款并标记已放款 */}
      <Dialog open={releaseDialogOpen} onOpenChange={setReleaseDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CircleDollarSign className="h-5 w-5 text-emerald-600" />
              放款确认 · 代币已入池
            </DialogTitle>
            <DialogDescription>
              已确认发行方将 RWA 代币签名转入质押池 → 按审批核定金额释放 HKDAP 并标记已放款
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-600">仓单</span><span className="font-medium">{selected.receipt.name}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">已入池代币</span><span className="font-medium">{formatTokenAmount(selected.pledge.tokenAmount)} 个</span></div>
                <div className="flex justify-between"><span className="text-gray-600">签名钱包</span><span className="font-medium font-mono text-xs">{selected.pledge.transferSignerWallet || '—'}</span></div>
                <div className="flex justify-between"><span className="text-gray-600">入池凭证 TxHash</span><span className="font-medium font-mono text-xs">{selected.pledge.transferTxHash ? `${selected.pledge.transferTxHash.slice(0, 18)}…` : '—'}</span></div>
                {selected.pledge.tokenTransferredAt && (
                  <div className="flex justify-between"><span className="text-gray-600">入池时间</span><span className="font-medium">{new Date(selected.pledge.tokenTransferredAt).toLocaleString('zh-CN')}</span></div>
                )}
              </div>
              <div className="flex justify-between items-center rounded-lg border border-gray-200 px-3 py-2 text-sm">
                <span className="text-gray-500">放款金额（= 审批核定）</span>
                <span className="font-bold text-emerald-700 text-base">{formatReceiptValue(selected.pledge.approvedAmount)}</span>
              </div>
              <p className="text-xs text-gray-400">放款后状态 → 已放款（计息中）；发行方门户与总览数据实时同步</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReleaseDialogOpen(false)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleRelease} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
              确认放款 · 标记已放款
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 驳回 Dialog：驳回质押申请（附理由，发行方可修改后重新提交） */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ban className="h-5 w-5 text-red-600" />
              驳回质押申请
            </DialogTitle>
            <DialogDescription>
              驳回后该仓单仍质押锁定（锁仓保留），发行方可在「汇银质押池」首页修改品类/数量后重新提交申请
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium">{selected.receipt.name}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押代币</span><span className="font-medium">{formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 {selected.pledge.valueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">系统核定参考</span><span className="font-medium">{formatReceiptValue(selected.pledge.referenceAmount ?? selected.pledge.approvedAmount)}</span></div>
              </div>
              <div className="space-y-1.5">
                <Label>驳回理由（必填）</Label>
                <Input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="如：质押率过高需补充担保 / 品类清单需调整" />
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

      {/* 文件预览（合同） */}
      <FilePreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title="合同文件预览"
        docLabel={previewDocLabel}
        rows={previewRows}
        file={previewFile}
      />
    </div>
  );
}
