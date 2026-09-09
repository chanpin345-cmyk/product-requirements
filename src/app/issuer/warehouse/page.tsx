'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Warehouse, Wallet, Loader2, ChevronRight, Package,
  FileText, ArrowRight, RefreshCw, ExternalLink, Coins, Search, Building2,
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
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/auth-context';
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
    /** 钱包连接（插件钱包 / WalletConnect）：发起铸币时连接钱包并授权接收代币地址 */
  const [walletType, setWalletType] = useState('MetaMask');
  const [connectedWallet, setConnectedWallet] = useState('');
  const [submitting, setSubmitting] = useState(false);
  /** 在钱包中查看代币：三态弹窗（选钱包签名 → 确认添加代币 → 资产视图） */
  const [viewWalletReceiptId, setViewWalletReceiptId] = useState<string | null>(null);
  const [viewWalletStep, setViewWalletStep] = useState<'select' | 'adding' | 'viewing'>('select');
  const [viewWalletType, setViewWalletType] = useState('MetaMask');
  const [viewWalletSubmitting, setViewWalletSubmitting] = useState(false);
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

  const viewWalletTarget = useMemo(
    () => receipts.find((r) => r.receipt.id === viewWalletReceiptId) || null,
    [receipts, viewWalletReceiptId],
  );

  /** 在钱包中查看：选插件钱包 / WalletConnect → 签名验证持有身份 → 确认添加代币 → 资产视图 */
  const handleViewInWalletSign = async () => {
    setViewWalletSubmitting(true);
    try {
      // 模拟钱包签名验证耗时
      await new Promise((resolve) => setTimeout(resolve, 900));
      setViewWalletStep('adding');
    } finally {
      setViewWalletSubmitting(false);
    }
  };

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
    // 铸币失败后重新提交时预填上次连接的钱包地址
    setConnectedWallet(target?.state.issuerWalletAddress || '');
    setWalletType('MetaMask');
    setDialogOpen(true);
  };

  /** 模拟钱包连接：插件钱包 / WalletConnect → 授权读取地址 */
  const handleConnectWallet = () => {
    const demoAddr = walletType === 'WalletConnect'
      ? '0x6F2eB3a9C41dE87f50A28c6a8D1D4b9E7f3C5a2d（WalletConnect）'
      : walletType === 'OKX Wallet'
        ? '0x8A4cD7e2F59bA03c61B94d8B3e7E6a2C8f1D7e5b（OKX Wallet）'
        : '0x9Wx4A7c2E8bD51F3a6C09e42B7d85A1c6F3b2E9d4（MetaMask）';
    setConnectedWallet(demoAddr);
    toast.success('钱包已连接', { description: `${walletType} 已授权读取该地址，用于接收铸币后的 RWA 代币` });
  };

  const handleSubmitMint = async () => {
    if (!selectedReceiptId) return;
    if (!connectedWallet.trim()) {
      toast.error('请先连接钱包（插件钱包 / WalletConnect）');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 800));
      const receipt = receipts.find((r) => r.receipt.id === selectedReceiptId);
      // 1. 状态机推进：待部署
      submitMintApplication(selectedReceiptId, connectedWallet.trim());
      // 2. 派发铸币任务给合约技术服务机构（Starry）
      createIssuerTaskAssignment({
        assetId: selectedReceiptId,
        intermediaryId: 'intermediary_starry',
        intermediaryName: 'Starry 合约技术服务机构',
        intermediaryType: 'contract_tech_firm',
        taskType: '仓单代币化铸币',
        sourceNode: '仓单代币化 · 铸币申请',
        description: `仓单 ${receipt?.receipt.receiptNo}（${receipt?.receipt.name}）整仓代币化铸币任务：完成合约部署与铸造，并填写交付信息。接收钱包：${connectedWallet.trim()}`,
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
                          <span className="font-semibold text-gray-900">{receipt.name}</span>
                          <span className="text-xs text-gray-400 font-mono">{receipt.receiptNo}</span>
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
                      {/* 已完成铸币：在钱包中查看代币（插件钱包 / WalletConnect 签名后查看） */}
                      {['minted', 'delivered_to_issuer'].includes(state.alternativeListingStatus) && (
                        <Button size="sm" variant="outline" className="text-emerald-700 border-emerald-200 hover:bg-emerald-50 hover:border-emerald-300" onClick={() => { setViewWalletReceiptId(receipt.id); setViewWalletStep('select'); setViewWalletType('MetaMask'); }}>
                          <Wallet className="h-3.5 w-3.5 mr-1" />
                          在钱包中查看
                        </Button>
                      )}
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
                ? '上次铸币失败（任务关闭，仓单随时可用）。重新填写钱包地址后提交，由合约技术服务机构（Starry）重新部署与铸币。'
                : '仅需选择仓单 + 填写钱包地址，无需上传证明材料。提交后由合约技术服务机构（Starry）完成部署与铸币。'}
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-3">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-medium text-gray-900 text-sm">{selected.receipt.name}</div>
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
                <Label>接收代币的钱包</Label>
                <div className="flex items-center gap-2 flex-wrap">
                  <Select value={walletType} onValueChange={setWalletType}>
                    <SelectTrigger className="w-44 h-10"><SelectValue placeholder="选择钱包" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MetaMask">MetaMask 插件钱包</SelectItem>
                      <SelectItem value="WalletConnect">WalletConnect</SelectItem>
                      <SelectItem value="OKX Wallet">OKX Wallet</SelectItem>
                    </SelectContent>
                  </Select>
                  {connectedWallet ? (
                    <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                      <Wallet className="h-3.5 w-3.5" />
                      <span className="font-mono">{connectedWallet}</span>
                      <button type="button" onClick={() => setConnectedWallet('')} className="text-gray-400 hover:text-gray-600 underline">断开</button>
                    </div>
                  ) : (
                    <Button type="button" variant="outline" className="h-10" onClick={handleConnectWallet}>
                      <Wallet className="h-4 w-4 mr-1" /> 连接钱包
                    </Button>
                  )}
                </div>
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs space-y-1">
                  <p className="text-emerald-800 flex items-start gap-1.5">
                    <Wallet className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span><b>请连接 EVM 钱包地址</b>（0x 开头的 42 位十六进制地址，如 MetaMask / OKX Wallet / WalletConnect）——非 EVM 地址（如 TRON、Solana 地址）无法接收该 RWA 代币。</span>
                  </p>
                  <p className="text-gray-500 pl-5">连接后授权该地址；铸币完成后，仓单 RWA 代币将交付至该地址（该类型代币不可上线申购）。</p>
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
      {/* 在钱包中查看 Dialog（插件钱包 / WalletConnect 签名 → 资产视图） */}
      <Dialog open={!!viewWalletReceiptId} onOpenChange={(open) => { if (!open) setViewWalletReceiptId(null); }}>
        <DialogContent className="sm:max-w-2xl">
          {viewWalletStep === 'select' ? (
            <>
              <DialogHeader>
                <DialogTitle>在钱包中查看（连接钱包签名验证）</DialogTitle>
                <DialogDescription>
                  该仓单 RWA 代币为不可上线申购类型（生态内循环）。连接插件钱包 / WalletConnect 并签名验证持有身份后，可在钱包内查看代币资产。
                </DialogDescription>
              </DialogHeader>
              {viewWalletTarget && (
                <div className="space-y-4">
                  <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-3 flex justify-between items-start">
                    <div>
                      <div className="font-medium text-gray-900 text-sm">{viewWalletTarget.receipt.name}</div>
                      <div className="text-xs text-gray-500 mt-0.5 font-mono">{viewWalletTarget.receipt.receiptNo}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-gray-400">持有代币</div>
                      <div className="font-bold text-emerald-700">{formatTokenAmount(viewWalletTarget.state.mintDelivery?.mintedAmount ?? 1)} 个 {viewWalletTarget.state.mintDelivery?.tokenSymbol || ''}</div>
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
                    <p className="text-xs text-gray-400">
                      请使用铸币交付钱包地址（{viewWalletTarget.state.issuerWalletAddress || '铸币申请钱包'}）连接——签名仅用于验证持有身份，不转账、不消耗 gas。
                    </p>
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setViewWalletReceiptId(null)}>取消</Button>
                <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleViewInWalletSign} disabled={viewWalletSubmitting}>
                  {viewWalletSubmitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Wallet className="h-4 w-4 mr-1" />}
                  连接并签名验证
                </Button>
              </DialogFooter>
            </>
          ) : viewWalletStep === 'adding' ? (
            /* 已签名：钱包原生「确认添加代币」确认页（仿 MetaMask watchAsset 弹窗） */
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  确认添加代币 <Coins className="h-5 w-5 text-emerald-600" />
                </DialogTitle>
                <DialogDescription>
                  {viewWalletType} 请求将以下代币添加到你的钱包资产列表
                </DialogDescription>
              </DialogHeader>
              {viewWalletTarget && (
                <div className="space-y-3">
                  {/* 代币符号行 */}
                  <div className="flex items-center gap-3 py-2 border-b border-gray-100">
                    <div className="h-9 w-9 bg-gray-200 rounded-full flex items-center justify-center flex-shrink-0">
                      <Coins className="h-4.5 w-4.5 text-gray-500" />
                    </div>
                    <span className="text-xl font-bold text-gray-900">{viewWalletTarget.state.mintDelivery?.tokenSymbol || 'WHR'}</span>
                  </div>
                  {/* 网络/合约地址/精度 */}
                  <div className="divide-y divide-gray-100">
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-sm text-gray-700">网络</span>
                      <span className="text-sm text-gray-500">{viewWalletTarget.state.mintDelivery?.chain || 'StarrySea'}</span>
                    </div>
                    <div className="flex items-center justify-between py-2.5 gap-3">
                      <span className="text-sm text-gray-700 shrink-0">合约地址</span>
                      <CopyableValue
                        value={viewWalletTarget.state.mintDelivery?.contractAddress || ''}
                        label="合约地址"
                        className="text-xs text-gray-500 justify-end"
                      />
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-sm text-gray-700">精度</span>
                      <span className="text-sm text-gray-500">18</span>
                    </div>
                  </div>
                </div>
              )}
              <DialogFooter className="sm:justify-between">
                <Button variant="outline" onClick={() => setViewWalletStep('select')}>拒绝</Button>
                <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => { setViewWalletStep('viewing'); toast.success('代币已添加', { description: `${viewWalletTarget?.state.mintDelivery?.tokenSymbol || '代币'} 已添加到 ${viewWalletType} 资产列表` }); }}>
                  确认
                </Button>
              </DialogFooter>
            </>
          ) : (
            /* 已签名确认添加：钱包资产视图 */
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-emerald-600" />
                  {viewWalletType} · 钱包资产
                </DialogTitle>
                <DialogDescription>
                  签名验证通过 · 当前地址 {viewWalletTarget?.state.issuerWalletAddress || '—'}
                </DialogDescription>
              </DialogHeader>
              {viewWalletTarget && (
                <div className="space-y-3">
                  {/* 代币资产卡 */}
                  <div className="border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-emerald-600 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {viewWalletTarget.state.mintDelivery?.tokenSymbol?.slice(0, 4) || 'WHR'}
                        </div>
                        <div>
                          <div className="font-semibold text-gray-900 text-sm">{viewWalletTarget.receipt.name} RWA 代币</div>
                          <div className="text-xs text-gray-500 font-mono">{viewWalletTarget.state.mintDelivery?.tokenSymbol || '—'} · {viewWalletTarget.state.mintDelivery?.chain || '—'}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-emerald-700">{formatTokenAmount(viewWalletTarget.state.mintDelivery?.mintedAmount ?? 1)} 个</div>
                        <div className="text-[11px] text-gray-400">铸造数量</div>
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-emerald-100 grid grid-cols-2 gap-2 text-xs">
                      <div><span className="text-gray-400">合约：</span><span className="font-mono text-gray-600">{viewWalletTarget.state.mintDelivery?.contractAddress.slice(0, 18)}…</span></div>
                      <div><span className="text-gray-400">铸币 TxHash：</span><span className="font-mono text-gray-600">{viewWalletTarget.state.mintDelivery?.mintTxHash.slice(0, 14)}…</span></div>
                      <div><span className="text-gray-400">交付时间：</span><span className="text-gray-600">{viewWalletTarget.state.mintDelivery?.deliveredAt.slice(0, 10)}</span></div>
                      <div><span className="text-gray-400">代币类型：</span><span className="text-gray-600">生态内循环 · 不可申购</span></div>
                    </div>
                  </div>
                  {/* 质押占用说明 */}
                  {(() => {
                    const st = viewWalletTarget.state;
                    const minted = st.mintDelivery?.mintedAmount ?? 1;
                    const redeemedTokens = st.redemptionHistory.filter((r) => r.approvalStatus === 'settled').reduce((s, r) => s + r.redeemedTokenAmount, 0);
                    const activePledge = ['pledged', 'approved', 'transferred', 'accruing', 're_pledged'].includes(st.pledgeStatus);
                    const burned = st.pledgeStatus === 'burned';
                    const pledgedAmt = activePledge ? (st.pledge?.tokenAmount ?? minted) : st.pledgeStatus === 'partially_redeemed' ? Math.max(0, minted - redeemedTokens) : 0;
                    const pledgedDisp = burned ? minted : pledgedAmt;
                    return (
                      <div className="border border-gray-200 rounded-xl p-3 text-xs space-y-1.5">
                        <div className="flex justify-between"><span className="text-gray-500">在押锁定</span><span className="font-medium text-gray-800">{formatTokenAmount(pledgedDisp)} 个{pledgedDisp > 0 ? '（质押池托管）' : ''}</span></div>
                        <div className="flex justify-between"><span className="text-gray-500">已销毁</span><span className="font-medium text-gray-800">{formatTokenAmount(burned ? minted : 0)} 个</span></div>
                        <div className="flex justify-between border-t border-gray-100 pt-1.5"><span className="text-gray-500">钱包可用余额</span><span className="font-bold text-emerald-700">{formatTokenAmount(Math.max(0, minted - pledgedDisp - (burned ? minted : 0)))} 个</span></div>
                      </div>
                    );
                  })()}
                  <div className="rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-500 flex items-start gap-2">
                    <ExternalLink className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
                    <span>该代币为仓单凭证型 RWA（生态内循环，不可上线申购）。质押/销毁等操作请返回发行方门户「汇银质押池 / 代币销毁」页面进行。</span>
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => { setViewWalletStep('select'); }}>← 更换钱包</Button>
                <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setViewWalletReceiptId(null)}>完成</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
