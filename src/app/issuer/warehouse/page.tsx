'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Warehouse, Wallet, Loader2, ChevronRight, Package, Timer, CircleDollarSign,
  FileText, ArrowRight, RefreshCw, ExternalLink,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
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
  useWarehouseTokenizationSignal, ALTERNATIVE_LISTING_LABELS,
} from '@/lib/warehouse-tokenization';
import type { WarehouseTokenizationState } from '@/lib/warehouse-tokenization';
import { WAREHOUSE_RECEIPT_STATUS_LABELS, formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';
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
  const [mounted, setMounted] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
    /** 钱包连接（插件钱包 / WalletConnect）：发起铸币时连接钱包并授权接收代币地址 */
  const [walletType, setWalletType] = useState('MetaMask');
  const [connectedWallet, setConnectedWallet] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => setMounted(true), []);

  const receipts = useMemo(() => {
    if (!mounted) return [];
    const all = getAllReceiptsWithState();
    // 演示友好：可发起铸币申请（未申请 / 铸币失败可重提）的仓单排在最前，组内保持原有顺序
    const canApplyMint = ({ state }: { state: WarehouseTokenizationState }) =>
      state.pledgeStatus === 'available'
      && ['not_applied', 'mint_failed'].includes(state.alternativeListingStatus);
    return [...all].sort((a, b) => Number(canApplyMint(b)) - Number(canApplyMint(a)));
  }, [mounted]);
  const selected = useMemo(
    () => receipts.find((r) => r.receipt.id === selectedReceiptId) || null,
    [receipts, selectedReceiptId],
  );

  const isHuiyinMerchant = user?.email === 'wuxi-merchant@huiyin-warehouse.com';

  const handleOpenDialog = (receiptId: string) => {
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
      ? '0x6F2e...a8D1（WalletConnect）'
      : walletType === 'OKX Wallet'
        ? '0x8A4c...B3e7（OKX Wallet）'
        : '0x9Wx4...F3b2（MetaMask）';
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

  const issueSteps = ['not_applied', 'pending_deployment', 'deploying', 'delivered_to_issuer'] as const;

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
            汇银无锡仓联合登录 · 整仓代币化（1 仓单 = 1 代币）· 铸币环节不锁仓 · 跳过券商复核与证监会审核
          </p>
        </div>
        {isHuiyinMerchant && (
          <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-200 hover:bg-emerald-100">
            <Warehouse className="h-3.5 w-3.5 mr-1" />
            汇银无锡仓 · 联合登录商户
          </Badge>
        )}
      </div>

      {/* 业务规则提示条 */}
      <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl p-4">
        <div className="grid gap-2 sm:grid-cols-3 text-sm">
          <div className="flex items-start gap-2">
            <Package className="h-4 w-4 text-emerald-600 mt-0.5 flex-shrink-0" />
            <span className="text-gray-700">仓单由<b>汇银线下打包核定</b>（允许质押的货品及数量），线上免证明材料上传</span>
          </div>
          <div className="flex items-start gap-2">
            <Timer className="h-4 w-4 text-emerald-600 mt-0.5 flex-shrink-0" />
            <span className="text-gray-700">提交申请 → 合约技术机构部署铸币 → 代币交付，目标 <b>T+1~T+3 天</b></span>
          </div>
          <div className="flex items-start gap-2">
            <CircleDollarSign className="h-4 w-4 text-emerald-600 mt-0.5 flex-shrink-0" />
            <span className="text-gray-700">代币交付后可在 <Link href="/issuer/warehouse/pledge-pool" className="text-emerald-700 font-medium underline underline-offset-2">汇银质押池</Link> 质押融资获取 HKDAP</span>
          </div>
        </div>
      </div>

      {/* 仓单列表 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-4 w-4 text-gray-500" />
            我的仓单（{receipts.length}）
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : receipts.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-12">暂无仓单数据</p>
          ) : (
            receipts.map(({ receipt, state }) => {
              const badge = getWarehouseBadgeLabel(state);
              const canApply = state.alternativeListingStatus === 'not_applied' && state.pledgeStatus === 'available';
              const issueProgressIndex = issueSteps.indexOf(state.alternativeListingStatus as typeof issueSteps[number]);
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
                          <th className="px-4 py-2 font-medium">规格</th>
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
                            <td className="px-4 py-2.5 text-gray-500">{item.spec}</td>
                            <td className="px-4 py-2.5 text-gray-500">{item.expiryDate}</td>
                            <td className="px-4 py-2.5 text-right text-gray-700">{item.quantity} {item.unit}</td>
                            <td className="px-4 py-2.5 text-right text-gray-500">¥{item.unitPrice}</td>
                            <td className="px-4 py-2.5 text-right font-medium text-gray-800">¥{item.subtotal.toLocaleString('zh-CN')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* 铸币进度（发行状态机 4 步） */}
                  {issueProgressIndex >= 0 && (
                    <div className="px-4 py-3 border-t border-gray-100 bg-white">
                      <div className="flex items-center gap-1 text-xs">
                        {issueSteps.map((step, i) => (
                          <div key={step} className="flex items-center gap-1 flex-1">
                            <span className={`whitespace-nowrap px-2 py-1 rounded-full ${i <= issueProgressIndex ? 'bg-emerald-100 text-emerald-700 font-medium' : 'bg-gray-100 text-gray-400'}`}>
                              {ALTERNATIVE_LISTING_LABELS[step].replace('（不锁仓）', '')}
                            </span>
                            {i < issueSteps.length - 1 && <div className={`h-px flex-1 ${i < issueProgressIndex ? 'bg-emerald-400' : 'bg-gray-200'}`} />}
                          </div>
                        ))}
                      </div>
                      {state.mintDelivery && (
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-400">
                          <span>代币符号：<b className="text-gray-500">{state.mintDelivery.tokenSymbol || '—'}</b></span>
                          <span>合约：{state.mintDelivery.contractAddress.slice(0, 18)}…</span>
                          <span>链：{state.mintDelivery.chain}</span>
                          <span>TxHash：{state.mintDelivery.mintTxHash.slice(0, 16)}…</span>
                          <span className="inline-flex items-center gap-0.5">详情见质押池 <ExternalLink className="h-3 w-3" /></span>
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
        <DialogContent className="max-w-lg">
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
                <p className="text-xs text-gray-400">通过插件钱包 / WalletConnect 连接后授权该地址；铸币完成后，仓单 RWA 代币将交付至该地址（该类型代币不可上线申购）。</p>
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
