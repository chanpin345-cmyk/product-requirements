'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Warehouse, Wallet, Loader2, ChevronRight, Package,
  FileText, ArrowRight, RefreshCw, ExternalLink, Search, Building2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
} from '@/components/ui/select';
import { useAuth } from '@/contexts/auth-context';
import { getMerchantSharedAddress } from '@/lib/pledge-pool-config';
import {
  getAllReceiptsWithState, getWarehouseBadgeLabel, submitMintApplication,
  useWarehouseTokenizationSignal,
} from '@/lib/warehouse-tokenization';
import { hasWarehouseIssuerProfile, useWarehouseIssuerProfileSignal } from '@/lib/warehouse-issuer-profile';
import { WarehouseIssuerProfileDialog } from '@/components/issuer/warehouse-issuer-profile-dialog';
import type { WarehouseTokenizationState } from '@/lib/warehouse-tokenization';
import { WAREHOUSE_RECEIPT_STATUS_LABELS, formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { createIssuerTaskAssignment } from '@/lib/intermediary-task-assignments';

/**
 * 仓单代币化工作台（发行方门户）
 * 联合登录后进入：仓单列表（汇银线下打包）→ 发起铸币申请（选仓单 + 钱包地址）→ 铸币进度跟踪
 * 整仓代币化：1 仓单 = 1 代币；铸币环节不锁仓；跳过券商复核与证监会审核，由合约技术机构直接部署铸币。
 */
export default function WarehouseTokenizationPage() {
  const router = useRouter();
  const { user } = useAuth();
  useWarehouseTokenizationSignal();
  const profileSignal = useWarehouseIssuerProfileSignal();
  const [mounted, setMounted] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  /** 企业信息完善弹窗（未完善时发起铸币/查看入口触发；mounted 后读取，避免 SSR 水合不一致） */
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [profileComplete, setProfileComplete] = useState(true);
  /** 发行方备案地址（V8.0：登记备案存档；代币由托管系统铸造至商家共用地址 A，无需连接钱包） */
  const [filingAddress, setFilingAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  /** 仓单列表检索：搜索（仓单号/名称模糊）+ 状态筛选 */
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => setMounted(true), []);
  // 企业信息完善状态：挂载后读取 localStorage（避免 SSR 水合不一致）；变更信号触发重读
  useEffect(() => {
    setProfileComplete(hasWarehouseIssuerProfile());
  }, [profileSignal, mounted]);

  const receipts = useMemo(() => {
    if (!mounted) return [];
    const all = getAllReceiptsWithState();
    // 演示友好：可发起铸币申请（未申请 / 铸币失败可重提）的仓单排在最前，组内保持原有顺序
    const canApplyMint = ({ state }: { state: WarehouseTokenizationState }) =>
      state.pledgeStatus === 'available'
      && ['not_applied', 'mint_failed'].includes(state.alternativeListingStatus);
    return [...all].sort((a, b) => Number(canApplyMint(b)) - Number(canApplyMint(a)));
  }, [mounted]);

  // 检索过滤（搜索 + 状态组合；筛选激活时仅过滤，不打乱既有排序）
  const matchStatusFilter = (state: WarehouseTokenizationState, filter: string) => {
    const alt = state.alternativeListingStatus;
    const ps = state.pledgeStatus;
    switch (filter) {
      case 'all': return true;
      case 'mintable': return ['not_applied', 'mint_failed'].includes(alt) && ps === 'available';
      case 'issuing': return ['pending_deployment', 'deploying', 'minted'].includes(alt);
      case 'delivered': return alt === 'delivered_to_issuer' && ps === 'available';
      case 'pledging': return ['pledged', 'approved', 'transferred', 'accruing'].includes(ps);
      case 'redeemed': return ['redeemed', 'partially_redeemed', 're_pledged'].includes(ps);
      case 'burned': return ps === 'burned';
      case 'held': return state.ownership === 'held_by_huiyin';
      default: return true;
    }
  };

  const filteredReceipts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return receipts.filter(({ receipt, state }) => {
      const matchQ = !q || receipt.name.toLowerCase().includes(q) || receipt.receiptNo.toLowerCase().includes(q);
      if (!matchQ) return false;
      return matchStatusFilter(state, statusFilter);
    });
  }, [receipts, searchQuery, statusFilter]);

  // 各状态筛选的仓单计数（chip 徽标，不点开即可见分布）
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    ['all', 'mintable', 'issuing', 'delivered', 'pledging', 'redeemed', 'burned', 'held'].forEach((key) => {
      counts[key] = receipts.filter(({ state }) => matchStatusFilter(state, key)).length;
    });
    return counts;
  }, [receipts]);
  const selected = useMemo(
    () => receipts.find((r) => r.receipt.id === selectedReceiptId) || null,
    [receipts, selectedReceiptId],
  );

  const isHuiyinMerchant = user?.email === 'wuxi-merchant@huiyin-warehouse.com';

  const handleOpenDialog = (receiptId: string) => {
    // 拦截：联合登录后未完善企业信息（名称/编码/证照）不可发起铸币申请
    if (!hasWarehouseIssuerProfile()) {
      setSelectedReceiptId(receiptId);
      setProfileDialogOpen(true);
      toast.warning('请先完善企业信息', {
        description: '需录入企业名称、企业编码（统一社会信用代码）并上传企业证照后，方可发起铸币申请',
      });
      return;
    }
    const target = receipts.find((r) => r.receipt.id === receiptId);
    setSelectedReceiptId(receiptId);
    // 预填备案地址（首次默认商家共用地址）
    setFilingAddress(target?.state.issuerWalletAddress || getMerchantSharedAddress());
    setDialogOpen(true);
  };

  const handleSubmitMint = async () => {
    if (!selectedReceiptId) return;
    if (!filingAddress.trim()) {
      toast.error('请录入发行方备案地址');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 800));
      const receipt = receipts.find((r) => r.receipt.id === selectedReceiptId);
      // 1. 状态机推进：待部署
      submitMintApplication(selectedReceiptId, filingAddress.trim());
      // 2. 派发铸币任务给合约技术服务机构（Starry）
      createIssuerTaskAssignment({
        assetId: selectedReceiptId,
        intermediaryId: 'intermediary_starry',
        intermediaryName: 'Starry 合约技术服务机构',
        intermediaryType: 'contract_tech_firm',
        taskType: '仓单代币化铸币',
        sourceNode: '仓单代币化 · 铸币申请',
        description: `仓单 ${receipt?.receipt.receiptNo}整仓代币化铸币任务：完成合约部署与铸造，并填写交付信息。接收钱包：${filingAddress.trim()}`,
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        assignedBy: '无锡仓商户（汇银联合登录）',
        status: 'assigned',
        deliverables: ['合约地址', '铸币交易哈希', '铸币数量', '交付钱包地址'],
      });
      toast.success('铸币申请已提交，已通知合约技术服务机构（Starry）');
      setDialogOpen(false);
      setSelectedReceiptId(null);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 页头 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Warehouse className="h-6 w-6 text-emerald-600" />
            仓单代币化工作台
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            汇银无锡仓联合登录 · 整仓代币化（1 仓单 = 1 代币）
          </p>
        </div>
        {isHuiyinMerchant && (
          <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-200 hover:bg-emerald-100">
            <Warehouse className="h-3.5 w-3.5 mr-1" />
            汇银无锡仓 · 联合登录商户
          </Badge>
        )}
      </div>

      {/* 企业信息（联合登录后需完善：企业名称 / 企业编码 / 企业证照；未完善不可发起铸币/质押） */}
      {mounted && !profileComplete && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold text-gray-900">完善企业信息</div>
              <div className="text-xs text-gray-600 mt-0.5">
                联合登录后需先完善企业名称、企业编码（统一社会信用代码）并上传企业证照——未完善前不能发起铸币申请 / 质押 / 解质押 / 销毁
              </div>
            </div>
          </div>
          <Button className="bg-amber-600 hover:bg-amber-700 shrink-0" onClick={() => setProfileDialogOpen(true)}>
            <Building2 className="h-4 w-4 mr-1" /> 立即完善
          </Button>
        </div>
      )}
      {mounted && profileComplete && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3">
          <div className="flex items-center gap-3 text-sm">
            <div className="h-8 w-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <span className="font-medium text-gray-900">企业信息已完善</span>
              <span className="text-xs text-gray-500 ml-2">发起铸币 / 质押 / 解质押 / 销毁时将按已归档企业信息记录</span>
            </div>
          </div>
          <Button variant="outline" size="sm" className="shrink-0" onClick={() => setProfileDialogOpen(true)}>
            查看企业信息
          </Button>
        </div>
      )}

      {/* 企业信息完善弹窗（共用组件） */}
      <WarehouseIssuerProfileDialog open={profileDialogOpen} onOpenChange={setProfileDialogOpen} />

      {/* 仓单列表 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-4 w-4 text-gray-500" />
            我的仓单（{filteredReceipts.length}{(searchQuery.trim() || statusFilter !== 'all') ? ` / 共 ${receipts.length}` : ''}）
          </CardTitle>
          <div className="flex flex-col sm:flex-row gap-2 mt-2">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索：仓单号 / 仓单名称"
                className="pl-9 h-9 text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'all', label: '全部' },
                { key: 'mintable', label: '可发起铸币' },
                { key: 'issuing', label: '铸币中' },
                { key: 'delivered', label: '已交付·未质押' },
                { key: 'pledging', label: '质押中' },
                { key: 'redeemed', label: '已解押' },
                { key: 'burned', label: '已销毁' },
                { key: 'held', label: '货权归汇银' },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition-colors ${statusFilter === key ? 'bg-emerald-600 text-white font-medium' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  {label}
                  <span className={`text-[10px] ${statusFilter === key ? 'text-emerald-100' : 'text-gray-400'}`}>{statusCounts[key] ?? 0}</span>
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : receipts.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-12">暂无仓单数据</p>
          ) : filteredReceipts.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-12">没有符合筛选条件的仓单，请调整搜索关键词或状态</p>
          ) : (
            filteredReceipts.map(({ receipt, state }) => {
              const badge = getWarehouseBadgeLabel(state);
              const canApply = state.alternativeListingStatus === 'not_applied' && state.pledgeStatus === 'available';
              // 发行进度展示（3 步，不含"待部署"）：已提交申请即显示「已申请」，部署中/已铸币高亮第二步
              const issueProgressIndex =
                state.alternativeListingStatus === 'pending_deployment' || state.alternativeListingStatus === 'not_applied' ? 0
                : state.alternativeListingStatus === 'deploying' || state.alternativeListingStatus === 'minted' ? 1
                : state.alternativeListingStatus === 'delivered_to_issuer' ? 2
                : -1;
              const issueStepLabels = [
                state.alternativeListingStatus === 'not_applied' ? '未申请' : '已申请',
                '部署中',
                '代币已交付发行方',
              ];
              const mintedAmount = state.mintDelivery?.mintedAmount ?? 1;
              const redeemedTokens = state.redemptionHistory
                .filter((r) => r.approvalStatus === 'settled')
                .reduce((s, r) => s + r.redeemedTokenAmount, 0);
              const activePledge = ['pledged', 'approved', 'transferred', 'accruing', 're_pledged'].includes(state.pledgeStatus);
              const burnedOrHeld = state.pledgeStatus === 'burned' || state.ownership === 'held_by_huiyin';
              const pledgedAmount = activePledge
                ? (state.pledge?.tokenAmount ?? mintedAmount)
                : state.pledgeStatus === 'partially_redeemed'
                  ? Math.max(0, mintedAmount - redeemedTokens)
                  : 0;
              const mintableAmount = burnedOrHeld ? 0 : Math.max(0, mintedAmount - pledgedAmount);
              return (
                <div key={receipt.id} className="border border-gray-200 rounded-xl overflow-hidden">
                  {/* 仓单头 */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 bg-gray-50/70">
                    <div className="flex items-start gap-3">
                      <div className="h-10 w-10 bg-emerald-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <Package className="h-5 w-5 text-emerald-600" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-gray-900 font-mono">{receipt.receiptNo}</span>
                          <Badge variant="outline" className="text-[11px]">{WAREHOUSE_RECEIPT_STATUS_LABELS[receipt.status]}</Badge>
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {receipt.warehouse} · 打包日 {receipt.packagedAt} · 仓单价值 <span className="font-medium text-gray-700">{formatReceiptValue(receipt.totalValue)}</span>
                        </div>
                        {['minted', 'delivered_to_issuer'].includes(state.alternativeListingStatus) && (
                          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
                            <span className="text-gray-500">铸币数量 <b className="text-gray-800">{formatTokenAmount(mintedAmount)} 个</b></span>
                            <span className="text-gray-500">已质押 <b className="text-gray-800">{formatTokenAmount(pledgedAmount)} 个</b></span>
                            <span className="text-gray-500">可质押 <b className="text-emerald-700">{formatTokenAmount(mintableAmount)} 个</b></span>
                            {state.issuerWalletAddress && (
                              <span className="text-gray-500 inline-flex items-center gap-1">
                                铸币钱包 <CopyableValue value={state.issuerWalletAddress} label="铸币钱包地址" className="text-xs" />
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge className={state.pledgeStatus === 'available' ? 'bg-gray-100 text-gray-700 hover:bg-gray-100' : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100'}>
                        {badge}
                      </Badge>
                      {canApply ? (
                        <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handleOpenDialog(receipt.id)}>
                          发起铸币申请
                          <ChevronRight className="h-4 w-4 ml-1" />
                        </Button>
                      ) : state.alternativeListingStatus === 'mint_failed' && state.pledgeStatus === 'available' ? (
                        <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={() => handleOpenDialog(receipt.id)}>
                          <RefreshCw className="h-3.5 w-3.5 mr-1" /> 重新提交铸币申请
                        </Button>
                      ) : state.alternativeListingStatus === 'delivered_to_issuer'
                        && state.ownership !== 'held_by_huiyin'
                        && state.pledgeStatus !== 'burned' ? (
                        <Button size="sm" variant="outline" onClick={() => router.push('/issuer/warehouse/pledge-pool')}>
                          前往质押 <ArrowRight className="h-4 w-4 ml-1" />
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {/* 明细表（项目目录 / 效期 / 数量） */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                          <th className="px-4 py-2 font-medium">项目目录</th>
                          <th className="px-4 py-2 font-medium">批次</th>
                          <th className="px-4 py-2 font-medium">效期</th>
                          <th className="px-4 py-2 font-medium text-right">数量</th>
                          <th className="px-4 py-2 font-medium text-right">报关单价</th>
                          <th className="px-4 py-2 font-medium text-right">报关价总估值</th>
                        </tr>
                      </thead>
                      <tbody>
                        {receipt.items.map((item, i) => (
                          <tr key={i} className="border-b border-gray-50 last:border-0">
                            <td className="px-4 py-2.5 text-gray-800">{item.itemName}</td>
                            <td className="px-4 py-2.5 text-gray-500 font-mono text-xs">{item.batchNo || '—'}</td>
                            <td className="px-4 py-2.5 text-gray-500">{item.expiryDate}</td>
                            <td className="px-4 py-2.5 text-right text-gray-700">{item.quantity} {item.unit}</td>
                            <td className="px-4 py-2.5 text-right text-gray-500">{formatReceiptValue(item.unitPrice)}</td>
                            <td className="px-4 py-2.5 text-right font-medium text-gray-800">{formatReceiptValue(item.subtotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* 铸币进度（发行状态机 3 步展示：已申请 → 部署中 → 代币已交付发行方；"待部署"并入"已申请"） */}
                  {issueProgressIndex >= 0 && (
                    <div className="px-4 py-3 border-t border-gray-100 bg-white">
                      <div className="flex items-center gap-1 text-xs">
                        {issueStepLabels.map((label, i) => (
                          <div key={label} className="flex items-center gap-1 flex-1">
                            <span className={`whitespace-nowrap px-2 py-1 rounded-full ${i <= issueProgressIndex ? 'bg-emerald-100 text-emerald-700 font-medium' : 'bg-gray-100 text-gray-400'}`}>
                              {label}
                            </span>
                            {i < issueStepLabels.length - 1 && <div className={`h-px flex-1 ${i < issueProgressIndex ? 'bg-emerald-400' : 'bg-gray-200'}`} />}
                          </div>
                        ))}
                      </div>
                      {state.mintDelivery && (
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-400">
                          <span>代币符号：<b className="text-gray-500">{state.mintDelivery.tokenSymbol || '—'}</b></span>
                          <span>合约：{state.mintDelivery.contractAddress.slice(0, 18)}…</span>
                          <span>链：{state.mintDelivery.chain}</span>
                          <span>TxHash：{state.mintDelivery.mintTxHash.slice(0, 16)}…</span>
                          {/* 仅质押过（有质押/解押记录）的仓单才提示去质押池查看详情 */}
                          {(state.pledgeHistory.length > 0 || state.redemptionHistory.length > 0) && (
                            <span className="inline-flex items-center gap-0.5">详情见质押池 <ExternalLink className="h-3 w-3" /></span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 发起铸币申请 Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selected?.state.alternativeListingStatus === 'mint_failed' ? '重新提交铸币申请（整仓代币化）' : '发起铸币申请（整仓代币化）'}</DialogTitle>
            <DialogDescription>
              {selected?.state.alternativeListingStatus === 'mint_failed'
                ? '上次铸币失败（任务关闭，仓单随时可用）。重新登记备案地址后提交，由合约技术服务机构（Starry）重新部署与铸币。'
                : '仅需选择仓单 + 登记备案地址，无需上传证明材料。提交后由合约技术服务机构（Starry）完成部署与铸币，代币由托管系统铸造至商家共用地址。'}
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-3">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-medium text-gray-900 text-sm font-mono">{selected.receipt.receiptNo}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{selected.receipt.receiptNo} · {selected.receipt.items.length} 个货品项目</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-gray-400">仓单总价值</div>
                    <div className="font-bold text-emerald-700">{formatReceiptValue(selected.receipt.totalValue)}</div>
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-emerald-100 text-[11px] text-gray-500">
                  汇银线下打包核定：{selected.receipt.items.map((i) => `${i.itemName}×${i.quantity}${i.unit}`).join('、')}
                </div>
              </div>
              <div className="space-y-2">
                <Label>发行方备案地址（登记备案）</Label>
                <Input
                  value={filingAddress}
                  onChange={(e) => setFilingAddress(e.target.value)}
                  placeholder="0x…（发行方备案地址）"
                  className="font-mono"
                />
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs space-y-1">
                  <p className="text-emerald-800"><b>备案地址仅作发行方登记存档</b>；铸币完成后，仓单 RWA 代币将由 RWA 代币托管钱包系统统一铸造至<b>商家共用地址（A）</b>：</p>
                  <CopyableValue value={getMerchantSharedAddress()} label="商家共用地址" className="text-xs" />
                  <p className="text-gray-500">该类型代币不可上线申购；质押、解质押、销毁等链上动作均由托管系统按页面确认指令执行。</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleSubmitMint} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Wallet className="h-4 w-4 mr-1" />}
              提交铸币申请
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
