'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Lock, Loader2, ChevronDown, ChevronRight, CircleDollarSign, CheckCircle2, Clock, ClipboardCheck, Wallet, FileText, Ban, Eye, Landmark, Coins } from 'lucide-react';
import { useScfPermission } from '@/lib/scf-roles';
import { getPledgePoolConfig, usePledgePoolConfigSignal, type PledgePoolConfig } from '@/lib/pledge-pool-config';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { FilePreviewDialog, type PreviewableFile } from '@/components/warehouse/file-preview';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  getAllReceiptsWithState, approvePledge, rejectPledge, releasePledgeHkdap, useWarehouseTokenizationSignal,
  getPledgeFullTermInterest,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';

/**
 * 质押信息（汇银供应链金融后台）
 * 归属汇银的质押记录 + 仓单锁仓明细（项目目录/效期/数量）+ 质押审批（人工定价）与 HKDAP 放款（钱包签名转账）
 */
export default function ScfPledgesPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  const [poolConfig, setPoolConfig] = useState<PledgePoolConfig | null>(null);
  // 角色权限（审批与放款分离）：审批/驳回→业务管理员；放款→财务管理员；演示直进全放行
  const { can } = useScfPermission();
  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [contractNo, setContractNo] = useState('');
  const [contractFile, setContractFile] = useState<PreviewableFile | null>(null);
  // 借款定价输入（年化利率 % / 借款周期 天）：汇银审批时人工录入
  const [rateInput, setRateInput] = useState('');
  const [termInput, setTermInput] = useState('');
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  // HKDAP 放款标记（代币已入池·待放款 → 核验凭证 → 第三方托管钱包系统线下转账 → 后台标记已放款）
  const [releaseDialogOpen, setReleaseDialogOpen] = useState(false);
  /** 第三方托管钱包系统放款转账流水号（线下操作完成后回填） */
  const [custodyRefNo, setCustodyRefNo] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<PreviewableFile | null>(null);
  const [previewRows, setPreviewRows] = useState<[string, string][]>([]);
  const [previewDocLabel, setPreviewDocLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  /** 按仓单筛选（仓单号 / 仓单名称模糊匹配，空 = 全部） */
  const [receiptFilter, setReceiptFilter] = useState('');
  /** 状态筛选（审批/放款链路组合态） */
  const [statusFilter, setStatusFilter] = useState('all');
  /** 在钱包中查看（V6.7）：待放款质押的入池代币三态弹窗（选钱包签名 → 确认添加代币 → 资产视图） */
  const [viewToken, setViewToken] = useState<{ symbol: string; contract: string; amount: number; chain: string; receiptNo: string } | null>(null);
  const [viewStep, setViewStep] = useState<'select' | 'adding' | 'viewing'>('select');
  const [viewWalletType, setViewWalletType] = useState('MetaMask');
  const [viewSubmitting, setViewSubmitting] = useState(false);

  /** 打开合同/凭证文件预览：有 dataUrl 内嵌渲染，无则展示模拟文档 */
  const openPreview = (file: PreviewableFile | null | undefined, docLabel: string, rows: [string, string][]) => {
    setPreviewFile(file ?? null);
    setPreviewDocLabel(docLabel);
    setPreviewRows(rows);
    setPreviewOpen(true);
  };

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (mounted) setPoolConfig(getPledgePoolConfig());
  }, [mounted, warehouseSignal]);

  const records = useMemo(() => {
    void warehouseSignal; // 放款/审批后数据信号触发重读，刷新列表与按钮
    if (!mounted) return [];
    return getAllReceiptsWithState()
      .filter(({ state }) => state.pledgeHistory.length > 0)
      .flatMap(({ receipt, state }) =>
        // 锁仓失败的质押未进入汇银审批流（V7.5），SCF 质押信息全站不可见
        state.pledgeHistory.filter((pledge) => pledge.lockStatus !== 'failed').map((pledge) => ({ receipt, pledge, currentStatus: state.pledgeStatus, issuerWalletAddress: state.issuerWalletAddress, mintDelivery: state.mintDelivery })),
      )
      .sort((a, b) => new Date(b.pledge.startedAt).getTime() - new Date(a.pledge.startedAt).getTime());
  }, [mounted, warehouseSignal]);

  const selected = useMemo(() => records.find((r) => r.receipt.id === selectedReceiptId) || null, [records, selectedReceiptId]);

  const filteredRecords = useMemo(() => {
    const q = receiptFilter.trim().toLowerCase();
    return records.filter(({ pledge }) => {
      const matchQ = !q || pledge.receiptNo.toLowerCase().includes(q) || pledge.receiptName.toLowerCase().includes(q);
      if (!matchQ) return false;
      if (statusFilter === 'all') return true;
      const a = pledge.approvalStatus;
      switch (statusFilter) {
        case 'pending': return a === 'pending';
        case 'approved': return a === 'approved' && !pledge.tokenTransferredAt;
        case 'transferred': return !!pledge.tokenTransferredAt && !pledge.releasedAt && a === 'approved';
        case 'released': return !!pledge.releasedAt;
        case 'rejected': return a === 'rejected';
        default: return true;
      }
    });
  }, [records, receiptFilter, statusFilter]);

  const handleApprove = async () => {
    if (!selectedReceiptId || !selected) return;
    const amount = Number(amountInput);
    if (!amount || amount <= 0) {
      toast.error('请输入人工核定金额（HKDAP）');
      return;
    }
    const rate = Number(rateInput);
    if (!rate || rate <= 0) {
      toast.error('请录入年化利率（%）');
      return;
    }
    const term = Math.floor(Number(termInput));
    if (!term || term <= 0) {
      toast.error('请录入借款周期（天）');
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
        { approvedAmount: amount, annualRate: rate, loanTermDays: term, contractNo: contractNo.trim(), contractFile: contractFile || undefined },
        '汇银质押池风控岗',
      );
      toast.success('质押审批通过（待代币入池）', {
        description: `核定放款 ${formatReceiptValue(amount)} · 年化 ${rate}% · 借款周期 ${term} 天 · 合同 ${contractNo.trim()} · 等待发行方钱包签名转入代币`,
      });
      setApproveDialogOpen(false);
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

  /** HKDAP 放款标记：核验用户代币入池凭证无误 → 放款转账由第三方托管钱包系统线下完成 → 后台录入托管流水号标记已放款 → 计息开始 */
  const handleRelease = async () => {
    if (!selectedReceiptId || !selected) return;
    if (!custodyRefNo.trim()) {
      toast.error('请录入第三方托管钱包系统放款转账流水号');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 900));
      releasePledgeHkdap(selectedReceiptId, { custodyRefNo: custodyRefNo.trim() });
      toast.success('已标记放款完成 · 质押流程完成', {
        description: `${formatReceiptValue(selected.pledge.approvedAmount)}  已由第三方托管钱包系统转账至用户接收钱包（${selected.pledge.stablecoinWalletAddress || '—'}）· 托管流水号 ${custodyRefNo.trim()} · 计息开始`,
      });
      setReleaseDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /** 在钱包中查看签名：连接钱包 → 签名验证持有身份 → 进入「确认添加代币」步骤 */
  const handleViewSign = async () => {
    setViewSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 900));
      setViewStep('adding');
    } finally {
      setViewSubmitting(false);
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
          归属汇银的质押记录 · 质押审批与 HKDAP 放款
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-base">质押记录（{filteredRecords.length}{(receiptFilter.trim() || statusFilter !== 'all') ? ` / 共 ${records.length}` : ''}）</CardTitle>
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
                  { key: 'pending', label: '待审批' },
                  { key: 'approved', label: '待代币入池' },
                  { key: 'transferred', label: '待放款' },
                  { key: 'released', label: '已放款' },
                  { key: 'rejected', label: '已驳回' },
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
            <p className="text-sm text-gray-400 text-center py-12">{receiptFilter.trim() ? '没有匹配该仓单的质押记录' : '暂无质押记录——发行方在「汇银质押池」发起质押后将在此显示'}</p>
          ) : (
            filteredRecords.map(({ receipt, pledge, currentStatus, mintDelivery }) => {
              const key = `${receipt.id}_${pledge.id}`;
              const isOpen = expanded === key;
              const isPending = pledge.approvalStatus === 'pending';
              const isActive = currentStatus === 'pledged' || currentStatus === 'approved' || currentStatus === 'transferred' || currentStatus === 'accruing';
              const badge =
                isPending ? { text: '待审批（人工定价）', cls: 'bg-amber-100 text-amber-800 hover:bg-amber-100' } :
                pledge.approvalStatus === 'rejected' ? { text: '已驳回', cls: 'bg-red-100 text-red-700 hover:bg-red-100' } :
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
                          <span className="font-semibold text-gray-900 font-mono">{receipt.receiptNo}</span>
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
                      {isPending && isActive && can('pledge.approve') && (
                        <Button
                          size="sm"
                          className="bg-amber-600 hover:bg-amber-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedReceiptId(receipt.id);
                            setAmountInput(String(pledge.referenceAmount ?? pledge.approvedAmount));
                            // 借款定价预填：利率取池参数默认，周期预填申请的质押期限（均可改）
                            setRateInput(String(poolConfig?.annualRate ?? 8.5));
                            setTermInput(String(pledge.termDays));
                            setContractNo(pledge.contractNo || '');
                            setContractFile(pledge.contractFile || null);
                            setApproveDialogOpen(true);
                          }}
                        >
                          <ClipboardCheck className="h-3.5 w-3.5 mr-1" /> 审批
                        </Button>
                      )}
                      {isPending && isActive && can('pledge.approve') && (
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
                      {currentStatus === 'transferred' && can('pledge.release') && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewToken({
                              symbol: mintDelivery?.tokenSymbol || 'WHR',
                              contract: mintDelivery?.contractAddress || '',
                              amount: pledge.tokenAmount,
                              chain: mintDelivery?.chain || 'starrysea',
                              receiptNo: receipt.receiptNo,
                            });
                            setViewStep('select');
                          }}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" /> 在钱包中查看
                        </Button>
                      )}
                      {currentStatus === 'transferred' && can('pledge.release') && (
                        <Button
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedReceiptId(receipt.id);
                            setCustodyRefNo('');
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
                                <th className="py-2 pr-4 font-medium">批次</th>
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
                                  <td className="py-2.5 pr-4 text-gray-500 font-mono text-xs">{item.batchNo || '—'}</td>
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
                        <span>年化利率：{pledge.annualRate !== undefined ? `${pledge.annualRate}%` : '—'}</span>
                        <span>借款周期：{pledge.loanTermDays !== undefined ? `${pledge.loanTermDays} 天` : '—'}</span>
                        <span>借款利息（全周期）：{pledge.releasedHkdap > 0 ? formatReceiptValue(getPledgeFullTermInterest(pledge)) : '未放款'}</span>
                        {pledge.contractNo && (
                          <span className="inline-flex items-center gap-1"><FileText className="h-3 w-3 text-gray-400" />合同 {pledge.contractNo}{pledge.contractFile ? ` · ${pledge.contractFile.name}` : ''}
                            {pledge.contractFile && (
                              <button type="button" onClick={(e) => { e.stopPropagation(); openPreview(pledge.contractFile, '质押合同', [['合同编号', pledge.contractNo ?? '—'], ['仓单', receipt.receiptNo], ['质押代币', `${formatTokenAmount(pledge.tokenAmount)} 个（占比 ${pledge.valueShare.toFixed(2)}%）`], ['核定金额', formatReceiptValue(pledge.approvedAmount)], ['签署日期', pledge.approvedAt ? new Date(pledge.approvedAt).toLocaleDateString('zh-CN') : '—']]); }}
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
                          <span className="inline-flex items-center gap-1"><CircleDollarSign className="h-3 w-3 text-emerald-500" />已放款 {formatReceiptValue(pledge.releasedHkdap)} · {new Date(pledge.releasedAt).toLocaleString('zh-CN')}{pledge.stablecoinWalletAddress ? ' · 接收钱包 ' : ''}{pledge.stablecoinWalletAddress && <CopyableValue value={pledge.stablecoinWalletAddress} label="接收钱包地址" className="text-[11px]" />}{pledge.custodyReleaseRefNo ? ` · 托管流水号 ${pledge.custodyReleaseRefNo}` : ''}{pledge.releasedBy ? ` · ${pledge.releasedBy}` : ''}</span>
                        )}
                        {currentStatus === 'transferred' && (
                          <span className="inline-flex items-center gap-1 text-amber-700"><Clock className="h-3 w-3 text-amber-500" />代币已入池 · 待汇银放款（风控岗钱包签名转账 HKDAP 后计息开始）</span>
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
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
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
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono text-sm">{selected.receipt.receiptNo}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押代币数量</span><span className="font-medium">{formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 {selected.pledge.valueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">申请时间</span><span className="font-medium">{new Date(selected.pledge.startedAt).toLocaleString('zh-CN')}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押期限</span><span className="font-medium">{selected.pledge.termDays} 天</span></div>
                <div className="flex justify-between"><span className="text-gray-500 shrink-0">待审批质押项商品报关价总估值</span><span className="font-medium">{formatReceiptValue(selected.pledge.referenceAmount ?? selected.pledge.approvedAmount)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">锁定商品</span><span className="font-medium">{selected.pledge.lockedItems.length} 项</span></div>
              </div>
              {/* 锁仓明细（含生产批次——仓库 WMS 按批次锁仓/解锁的核对依据） */}
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100 text-left text-gray-400">
                      <th className="px-3 py-2 font-medium">项目目录</th>
                      <th className="px-3 py-2 font-medium">批次</th>
                      <th className="px-3 py-2 font-medium">效期</th>
                      <th className="px-3 py-2 font-medium text-right">锁定数量</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.pledge.lockedItems.map((item, i) => (
                      <tr key={i} className="border-b border-gray-50 last:border-0">
                        <td className="px-3 py-2 text-gray-800">{item.itemName}</td>
                        <td className="px-3 py-2 text-gray-500 font-mono">{item.batchNo || '—'}</td>
                        <td className="px-3 py-2 text-gray-500">{item.expiryDate}</td>
                        <td className="px-3 py-2 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* 用户质押申请时提交的信息（人工定价核对依据） */}
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-sm space-y-2">
                <div className="text-xs font-medium text-amber-700 flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" /> 用户申请时提交的信息
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-gray-500 shrink-0">稳定币收款地址（HKDAP 接收钱包）</span>
                  <CopyableValue
                    value={selected.pledge.stablecoinWalletAddress || ''}
                    display={selected.pledge.stablecoinWalletAddress || '—'}
                    label="稳定币收款地址"
                    className="justify-end text-right"
                    nowrap
                  />
                </div>
                <div className="text-[11px] text-gray-500">
                  放款时经第三方托管钱包系统将核定金额 HKDAP 转账至上述地址，请人工核对地址准确性
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>人工核定放款金额（HKDAP）</Label>
                <Input type="number" value={amountInput} onChange={(e) => setAmountInput(e.target.value)} className="h-11" />
                <p className="text-xs text-gray-400">防虚报价格——审批依据线下磋商核定结果，放款时按此金额直接释放</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>年化利率（%）<span className="text-red-500">*</span></Label>
                  <Input type="number" min={0} step={0.1} value={rateInput} onChange={(e) => setRateInput(e.target.value)} className="h-11" />
                  <p className="text-xs text-gray-400">利息 = 放款本金 × 年化利率 × 用款天数 ÷ 365，按日计提</p>
                </div>
                <div className="space-y-1.5">
                  <Label>借款周期（天）<span className="text-red-500">*</span></Label>
                  <Input type="number" min={1} step={1} value={termInput} onChange={(e) => setTermInput(e.target.value)} className="h-11" />
                  <p className="text-xs text-gray-400">预填申请的质押期限，可按线下磋商结果修改</p>
                </div>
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
                    <button type="button" onClick={() => openPreview(contractFile, '质押合同', [['合同编号', contractNo || '待录入'], ['仓单', selected.receipt.receiptNo], ['质押代币', `${formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 ${selected.pledge.valueShare.toFixed(2)}%）`], ['核定金额', formatReceiptValue(Number(amountInput) || 0)], ['签署日期', new Date().toLocaleDateString('zh-CN')]])}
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

      {/* HKDAP 放款标记 Dialog：核验入池凭证 → 第三方托管钱包系统线下转账 → 录入托管流水号标记已放款 */}
      <Dialog open={releaseDialogOpen} onOpenChange={setReleaseDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Landmark className="h-5 w-5 text-emerald-600" />
              HKDAP 放款 · 核验凭证并标记已放款
            </DialogTitle>
            <DialogDescription>
              核验用户 RWA 代币入池凭证（签名钱包 / TxHash / 入池时间）无误后，放款转账由第三方托管钱包系统在线下完成——将核定金额 HKDAP 转账至用户登记的稳定币接收钱包地址；本系统仅录入托管转账流水号并标记「已放款」，放款后计息开始
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono text-sm">{selected.receipt.receiptNo}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">入池代币</span><span className="font-medium">{formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 {selected.pledge.valueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between gap-3 items-center">
                  <span className="text-gray-500 shrink-0">入池凭证</span>
                  <span className="font-medium font-mono text-xs break-all text-right flex items-center gap-2">
                    {selected.pledge.transferTxHash?.slice(0, 20) || '—'}{selected.pledge.tokenTransferredAt ? `（${new Date(selected.pledge.tokenTransferredAt).toLocaleString('zh-CN')}）` : ''}
                    {selected.pledge.transferTxHash && <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px] shrink-0">核验通过 ✓</Badge>}
                  </span>
                </div>
                <div className="flex justify-between"><span className="text-gray-500">审批核定</span><span className="font-bold text-emerald-700 text-base">{formatReceiptValue(selected.pledge.approvedAmount)}</span></div>
                <div className="flex justify-between gap-3">
                  <span className="text-gray-500 shrink-0">收款地址（用户登记的稳定币接收钱包）</span>
                  <CopyableValue
                    value={selected.pledge.stablecoinWalletAddress || selected.issuerWalletAddress || ''}
                    label="收款地址"
                    className="justify-end text-right text-xs"
                    nowrap
                  />
                </div>
              </div>
              <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-blue-800">
                放款转账在<b>第三方托管钱包系统</b>中线下操作（本系统外）：操作员将核定金额 HKDAP 转账至上述接收钱包地址后，将转账流水号回填至下方并标记已放款——发行方门户将同步显示「已放款（计息中）」。
              </div>
              <div className="space-y-1.5">
                <Label>托管转账流水号 <span className="text-red-500">*</span></Label>
                <Input
                  value={custodyRefNo}
                  onChange={(e) => setCustodyRefNo(e.target.value)}
                  placeholder="如 CUST-0128456-HYSC"
                  className="h-11 font-mono"
                />
                <p className="text-xs text-gray-400">第三方托管钱包系统放款转账完成后生成的流水号（线下操作凭证，标记已放款必填）</p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReleaseDialogOpen(false)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleRelease} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
              核验无误 · 标记已放款 {selected ? formatReceiptValue(selected.pledge.approvedAmount) : ''}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 驳回 Dialog：驳回质押申请（附理由，发行方可修改后重新提交） */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ban className="h-5 w-5 text-red-600" />
              驳回质押申请
            </DialogTitle>
            <DialogDescription>
              驳回后仓库锁仓立即解除（货权解锁回「可质押」），发行方可在「汇银质押池」修改品类/数量后重新提交（提交时重新锁仓）
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono text-sm">{selected.receipt.receiptNo}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押代币</span><span className="font-medium">{formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 {selected.pledge.valueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500 shrink-0">待审批质押项商品报关价总估值</span><span className="font-medium">{formatReceiptValue(selected.pledge.referenceAmount ?? selected.pledge.approvedAmount)}</span></div>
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

      {/* 在钱包中查看 Dialog（V6.7：待放款质押的入池代币，签名 → 确认添加代币 → 资产视图，与质押池钱包地址页同形态） */}
      <Dialog open={!!viewToken} onOpenChange={(open) => { if (!open) setViewToken(null); }}>
        <DialogContent className="sm:max-w-2xl">
          {viewStep === 'select' ? (
            <>
              <DialogHeader>
                <DialogTitle>在钱包中查看（连接钱包签名验证）</DialogTitle>
                <DialogDescription>
                  该代币已转入质押池托管。连接插件钱包 / WalletConnect 并签名验证后，可将代币添加到钱包资产列表查看。
                </DialogDescription>
              </DialogHeader>
              {viewToken && (
                <div className="space-y-4">
                  <div className="border border-indigo-200 bg-indigo-50 rounded-lg p-3 flex justify-between items-start">
                    <div>
                      <div className="font-medium text-gray-900 text-sm font-mono">{viewToken.receiptNo}</div>
                      <div className="text-xs text-gray-500 mt-0.5 font-mono">{viewToken.symbol} · {viewToken.chain}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-gray-400">质押入池代币</div>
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
                          <b>请使用质押池 RWA 代币接收地址连接验证</b>——签名将核验该地址对代币合约的持有权限：
                        </span>
                      </div>
                      <CopyableValue value={poolConfig?.rwaReceiveAddress || ''} label="RWA 代币接收地址" className="text-xs" />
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
                <DialogDescription>签名验证通过 · 代币在质押池托管中（待放款）</DialogDescription>
              </DialogHeader>
              {viewToken && (
                <div className="space-y-3">
                  <div className="border border-indigo-200 bg-gradient-to-r from-indigo-50 to-blue-50 rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-indigo-600 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0">{viewToken.symbol.slice(0, 4)}</div>
                        <div>
                          <div className="font-semibold text-gray-900 text-sm font-mono">{viewToken.receiptNo} RWA 代币</div>
                          <div className="text-xs text-gray-500 font-mono">{viewToken.symbol} · {viewToken.chain}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-indigo-700">{formatTokenAmount(viewToken.amount)} 个</div>
                        <div className="text-[11px] text-gray-400">质押入池数量</div>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-500">
                    该代币由商户质押转入质押池托管，核验入池凭证后放款 HKDAP；放款与解押释放流转见质押记录展开区。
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
