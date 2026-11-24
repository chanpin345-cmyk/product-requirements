'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Warehouse, Package, Loader2,
  FileText, ArrowRight, ExternalLink, Search, Building2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/auth-context';
import {
  getAllReceiptsWithState, getWarehouseBadgeLabel,
  useWarehouseTokenizationSignal,
  getItemRemainingShelfDays, formatRemainingShelfDays,
} from '@/lib/warehouse-tokenization';
import { hasWarehouseIssuerProfile, useWarehouseIssuerProfileSignal } from '@/lib/warehouse-issuer-profile';
import { CreditProgressDialog } from '@/components/issuer/credit-progress-dialog';
import { WarehouseMaterialsDialog } from '@/components/warehouse/mint-materials';
import type { WarehouseTokenizationState } from '@/lib/warehouse-tokenization';
import { formatReceiptValue } from '@/lib/warehouse-receipts';
import { CopyableValue } from '@/components/warehouse/copyable-value';

/**
 * 仓单资产（发行方门户 · V9.110 由「仓单代币化工作台」改造）
 * 联合登录后进入：仓单列表（汇银线下打包）→ 查看仓单凭证/材料存档 → 去质押（材料在质押步骤上传，复核通过自动铸仓单凭证）。
 * V9.110 一步质押：铸币申请入口下线——材料上传移入质押步骤，仓单数字凭证由平台在汇银复核通过时自动铸造（商户无感、凭证可见）。
 */
export default function WarehouseTokenizationPage() {
  const router = useRouter();
  const { user } = useAuth();
  useWarehouseTokenizationSignal();
  const profileSignal = useWarehouseIssuerProfileSignal();
  const [mounted, setMounted] = useState(false);
  /** V9.67 剩余效期计算的时间锚点（挂载快照，防 hydration 不一致） */
  const [nowTs] = useState(() => Date.now());
  /** V9.68 修订：授信进度专用弹窗（查看进度——不渲染 KYB 全表单） */
  const [creditProgressDialogOpen, setCreditProgressDialogOpen] = useState(false);
  // V9.69：授信申请专用弹窗（与 KYB 拆分）
  const [profileComplete, setProfileComplete] = useState(true);
  // V9.58 企业预授信状态卡
  const searchParams = useSearchParams();
  /** V9.28 「仓单材料」弹窗目标仓单 id（已铸币仓单查看/预览/下载；未铸币仓单存档来自质押申请） */
  const [materialsReceiptId, setMaterialsReceiptId] = useState<string | null>(null);
  /** 仓单列表检索：搜索（仓单号/名称模糊）+ 状态筛选 */
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => setMounted(true), []);
  // 企业信息完善状态：挂载后读取 localStorage（避免 SSR 水合不一致）；变更信号触发重读
  useEffect(() => {
    setProfileComplete(hasWarehouseIssuerProfile());
  }, [profileSignal, mounted]);

  // V9.58 驳回通知深链：?credit=1 → 自动打开企业信息/授信弹窗
  useEffect(() => {
    if (!mounted) return;
    if (searchParams?.get('credit') === '1') {
      router.push('/issuer/warehouse/credit-application');
    }
  }, [mounted, searchParams]);

  const receipts = useMemo(() => {
    if (!mounted) return [];
    const all = getAllReceiptsWithState();
    // 演示排序沿用（V9.111 修订五后仅排序用）
    const canApplyMint = ({ state }: { state: WarehouseTokenizationState }) =>
      state.pledgeStatus === 'available'
      && ['not_applied', 'mint_failed'].includes(state.alternativeListingStatus);
    return [...all].sort((a, b) => Number(canApplyMint(b)) - Number(canApplyMint(a)));
  }, [mounted]);

  // 检索过滤（搜索 + 状态组合；V9.111 修订五：去铸币态 chip——只留 可质押/凭证已铸 资产视角）
  const matchStatusFilter = (state: WarehouseTokenizationState, filter: string) => {
    const alt = state.alternativeListingStatus;
    const ps = state.pledgeStatus;
    switch (filter) {
      case 'all': return true;
      case 'mintable': return ps === 'available'
        && state.ownership !== 'held_by_huiyin'
        && alt !== 'mint_failed' && alt !== 'deploying' && alt !== 'minted';
      case 'delivered': return alt === 'delivered_to_issuer';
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
    ['all', 'mintable', 'delivered'].forEach((key) => {
      counts[key] = receipts.filter(({ state }) => matchStatusFilter(state, key)).length;
    });
    return counts;
  }, [receipts]);

  const isHuiyinMerchant = user?.email === 'wuxi-merchant@huiyin-warehouse.com';

  return (
    <div className="space-y-6">
      {/* 页头 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Warehouse className="h-6 w-6 text-emerald-600" />
            仓单资产
          </h1>
        </div>
        {isHuiyinMerchant && (
          <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-200 hover:bg-emerald-100">
            <Warehouse className="h-3.5 w-3.5 mr-1" />
            汇银无锡仓 · 联合登录商户
          </Badge>
        )}
      </div>

      {/* V9.75 修订二：登录后第一件事是申请授信——客户信息清单随授信申请提交（KYB 弹窗下线） */}
      {mounted && !profileComplete && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="font-semibold text-gray-900">请先完成授信申请</div>
          </div>
          <Link href="/issuer/warehouse/credit-application" className="bg-amber-600 hover:bg-amber-700 text-white text-sm rounded-md px-3 py-2 flex items-center shrink-0">
            <Building2 className="h-4 w-4 mr-1" /> 去申请授信
          </Link>
        </div>
      )}
      {/* V9.59：KYB 已完善态不再单独展示横幅——完整企业信息融入「用户资料」页（/issuer/settings），工作台仅保留授信状态卡 */}
      {/* V9.75 修订二：KYB 弹窗下线——客户信息及资料清单并入授信申请弹窗（profileDialogOpen 仅保留兼容占位，不再触发） */}
      {/* V9.68 修订：授信进度弹窗（查看进度专用） */}
      <CreditProgressDialog open={creditProgressDialogOpen} onOpenChange={setCreditProgressDialogOpen} />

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
                { key: 'mintable', label: '可质押' },
                { key: 'delivered', label: '凭证已铸' },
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
                          {/* V9.111 修订五：资产视角状态徽章（去铸币态文案——统一资产口径） */}
                          <Badge variant="outline" className="text-[11px]">{{
                            available: '可质押',
                            pending_deployment: '准备中',
                            deploying: '准备中',
                            minted: '凭证已铸',
                            mint_failed: '可质押',
                            delivered_to_issuer: '凭证已铸',
                            pledged: '质押中',
                            redeemed: '已解质押',
                            burned: '已销毁',
                            held_by_huiyin: '货权归汇银',
                          }[receipt.status] ?? receipt.status}</Badge>
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {receipt.warehouse} · 打包日 {receipt.packagedAt} · 仓单价值 <span className="font-medium text-gray-700">{formatReceiptValue(receipt.totalValue)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {/* V9.111 修订五：右侧业务态徽章仅在质押/解押/销毁/货权视角时显示（铸币态不重复展示——左徽章已是资产口径） */}
                      {['pledged', 'approved', 'accruing', 'redeemed', 'partially_redeemed', 'burned', 're_pledged'].includes(state.pledgeStatus) || state.ownership === 'held_by_huiyin' || (state.pledgeStatus === 'available' && state.pledge?.lockStatus === 'failed') ? (
                        <Badge className={state.pledgeStatus === 'available' ? 'bg-gray-100 text-gray-700 hover:bg-gray-100' : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100'}>
                          {badge}
                        </Badge>
                      ) : null}
                      {/* V9.28 合规：铸币完成（已铸币/已交付）后可查看随附材料 */}
                      {['minted', 'delivered_to_issuer'].includes(state.alternativeListingStatus) && (
                        <Button size="sm" variant="outline" onClick={() => setMaterialsReceiptId(receipt.id)}>
                          <FileText className="h-3.5 w-3.5 mr-1" /> 仓单材料
                        </Button>
                      )}
                      {canApply ? (
                        <Button size="sm" variant="outline" onClick={() => router.push('/issuer/warehouse/pledge-pool')}>
                          去质押借款 <ArrowRight className="h-4 w-4 ml-1" />
                        </Button>
                      ) : state.alternativeListingStatus === 'delivered_to_issuer'
                        && state.ownership !== 'held_by_huiyin'
                        && state.pledgeStatus !== 'burned' ? (
                        <Button size="sm" variant="outline" onClick={() => router.push('/issuer/warehouse/pledge-pool')}>
                          去质押借款 <ArrowRight className="h-4 w-4 ml-1" />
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
                          <th className="px-4 py-2 font-medium">剩余效期</th>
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
                            <td className="px-4 py-2.5 text-xs">
                              <span className={(() => { const d = getItemRemainingShelfDays(item.expiryDate, nowTs); return d === null ? 'text-gray-400' : d === 0 ? 'text-red-600 font-medium' : d < 90 ? 'text-amber-600' : 'text-gray-600'; })()}>{formatRemainingShelfDays(item.expiryDate, nowTs)}</span>
                            </td>
                            <td className="px-4 py-2.5 text-right text-gray-700">{item.quantity} {item.unit}</td>
                            <td className="px-4 py-2.5 text-right text-gray-500">{formatReceiptValue(item.unitPrice)}</td>
                            <td className="px-4 py-2.5 text-right font-medium text-gray-800">{formatReceiptValue(item.subtotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* V9.111 修订五：仓单资产页去逐币信息——铸币数量/已质押/可质押/铸币钱包/代币符号/合约/链/TxHash 全部移除（凭证详情在钱包与质押池查看） */}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* V9.28 仓单材料弹窗（已铸币/已交付仓单：五类随附单据预览 / 下载；未铸币仓单材料存档来自质押申请） */}
      <WarehouseMaterialsDialog
        open={materialsReceiptId !== null}
        onOpenChange={(open) => !open && setMaterialsReceiptId(null)}
        receiptNo={receipts.find((r) => r.receipt.id === materialsReceiptId)?.receipt.receiptNo || ''}
        materials={receipts.find((r) => r.receipt.id === materialsReceiptId)?.state.mintMaterials}
      />
    </div>
  );
}
