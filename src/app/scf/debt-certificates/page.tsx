'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ReceiptText, Loader2, ChevronDown, ChevronRight, Lock, ExternalLink, Building2, ArrowRight,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  getAllReceiptsWithState, getDebtCertificates, deriveDebtStatus, DEBT_STATUS_LABELS,
  useWarehouseTokenizationSignal, type DebtCertificate, type DebtCertificateDisplayStatus,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue } from '@/lib/warehouse-receipts';
import { getMpcWalletAccount, useMpcWalletSignal } from '@/lib/mpc-wallet';

/**
 * 债权凭证（汇银供应链金融后台 · V9.110 二期）
 * 放款完成时平台自动铸造债权数字凭证（每笔质押借款一张，整笔粒度），进入汇银托管钱包（一期我方托管）。
 * 商户不可见（归属权=汇银）；凭证携带仓单凭证信息（弱关联快照——债权转出（三期 SPV/ABS）时仓单代币不跟走）。
 * 生命周期与质押单一致：结清锁定失效 / 到期 ERC-3643 强制锁定（系统内失效）/ 逾期处置失效。
 */
export default function ScfDebtCertificatesPage() {
  useWarehouseTokenizationSignal();
  const [mounted, setMounted] = useState(false);
  /** 到期判定时间锚点（挂载快照，防 hydration 不一致——派生状态禁止渲染期直调 Date.now） */
  const [nowTs] = useState(() => Date.now());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [detail, setDetail] = useState<DebtCertificate | null>(null);

  useEffect(() => setMounted(true), []);
  useMpcWalletSignal();
  useWarehouseTokenizationSignal();

  const certs = useMemo(() => {
    if (!mounted) return [] as (DebtCertificate & { statusDisplay: DebtCertificateDisplayStatus })[];
    return getDebtCertificates()
      .map((c) => ({ ...c, statusDisplay: deriveDebtStatus(c, nowTs) }))
      .sort((a, b) => (b.mintedAt || '').localeCompare(a.mintedAt || ''));
  }, [mounted, nowTs]);

  // V9.111 修订六：托管钱包（D）持仓汇总——active 凭证张数与面额合计（与 /custody 托管系统 D 地址同步）
  const walletAddress = mounted ? getMpcWalletAccount('huiyin')?.mpcAddress ?? '' : '';
  const activeCerts = useMemo(() => certs.filter((c) => c.statusDisplay === 'active'), [certs]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: certs.length };
    for (const c of certs) counts[c.statusDisplay] = (counts[c.statusDisplay] ?? 0) + 1;
    return counts;
  }, [certs]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return certs.filter((c) => {
      const matchQ = !q || c.certNo.toLowerCase().includes(q) || c.receiptNo.toLowerCase().includes(q) || c.receiptName.toLowerCase().includes(q) || c.tokenSymbol.toLowerCase().includes(q);
      if (!matchQ) return false;
      if (statusFilter === 'all') return true;
      return c.statusDisplay === statusFilter;
    });
  }, [certs, searchQuery, statusFilter]);

  const statusBadgeCls = (s: DebtCertificateDisplayStatus) =>
    s === 'active' ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100'
      : s === 'maturity_locked' ? 'bg-amber-100 text-amber-800 hover:bg-amber-100'
        : s === 'settled_locked' ? 'bg-gray-200 text-gray-600 hover:bg-gray-200'
          : 'bg-red-100 text-red-700 hover:bg-red-100';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <ReceiptText className="h-6 w-6 text-violet-600" />
          债权凭证
        </h1>
      </div>

      {/* V9.111 修订六：债权凭证托管钱包（D）持仓汇总卡——与 /custody 托管系统 D 地址同步 */}
      <Card>
        <CardContent className="pt-4 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-violet-600" />
              债权凭证托管钱包（D）· 汇银托管
            </span>
            <Link href="/custody/holdings" className="text-[11px] font-medium text-violet-600 hover:text-violet-700 hover:underline underline-offset-2 inline-flex items-center gap-0.5 w-fit">
              托管系统 · 查看持仓明细 <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="grid gap-x-6 gap-y-2 sm:grid-cols-3 text-sm">
            <div className="flex justify-between sm:block"><span className="text-gray-500 text-xs sm:block">托管地址</span><span className="font-mono text-xs text-gray-700">{walletAddress || '—'}</span></div>
            <div className="flex justify-between sm:block"><span className="text-gray-500 text-xs sm:block">持仓凭证</span><span className="font-bold text-violet-700">{activeCerts.length} 张（active）</span></div>
            <div className="flex justify-between sm:block"><span className="text-gray-500 text-xs sm:block">持仓面额合计</span><span className="font-bold text-violet-700">{formatReceiptValue(activeCerts.reduce((s, c) => s + c.faceAmount, 0))}</span></div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-base">债权数字凭证（{filtered.length}{(searchQuery.trim() || statusFilter !== 'all') ? ` / 共 ${certs.length}` : ''}）</CardTitle>
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索：凭证编号 / 仓单号 / 代币符号"
              className="h-9 text-sm sm:max-w-xs"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {([
              { key: 'all', label: '全部' },
              { key: 'active', label: '生效中' },
              { key: 'maturity_locked', label: '已到期锁定' },
              { key: 'settled_locked', label: '已结清锁定' },
              { key: 'overdue_disposed', label: '已逾期处置' },
            ] as const).map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-2.5 py-1 rounded-full text-xs whitespace-nowrap transition-colors ${statusFilter === key ? 'bg-violet-700 text-white font-medium' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              >
                {label}
                <span className={`ml-1 text-[10px] ${statusFilter === key ? 'text-violet-200' : 'text-gray-400'}`}>{statusCounts[key] ?? 0}</span>
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : filtered.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-12">暂无债权凭证 · 放款完成后自动生成（每笔质押借款一张）</p>
          ) : (
            filtered.map((c) => {
              const isOpen = expanded === c.id;
              return (
                <div key={c.id} className="border border-gray-200 rounded-xl overflow-hidden">
                  <div
                    role="button"
                    tabIndex={0}
                    className="w-full flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 bg-gray-50/70 hover:bg-gray-50 transition-colors text-left cursor-pointer"
                    onClick={() => setExpanded(isOpen ? null : c.id)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setExpanded(isOpen ? null : c.id); }}
                  >
                    <div className="flex items-center gap-3">
                      {isOpen ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-gray-900 font-mono text-sm">{c.certNo}</span>
                          <Badge className={statusBadgeCls(c.statusDisplay)}>{DEBT_STATUS_LABELS[c.statusDisplay]}</Badge>
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {c.receiptNo} · {c.receiptName} · 面额 <span className="font-medium text-gray-700">{formatReceiptValue(c.faceAmount)}</span> · 年化 {c.annualRate}% · 期限 {c.termDays} 天 · 到期 {c.maturityDate}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="text-[11px] font-mono">{c.tokenSymbol}</Badge>
                      <Badge className="bg-violet-100 text-violet-800 hover:bg-violet-100 text-[11px]">汇银托管</Badge>
                      <button
                        type="button"
                        className="text-xs text-violet-700 hover:underline inline-flex items-center gap-0.5"
                        onClick={(e) => { e.stopPropagation(); setDetail(c); }}
                      >
                        详情 <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="px-4 py-3 border-t border-gray-100 bg-white space-y-3">
                      <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2 text-sm">
                        <div className="flex justify-between"><span className="text-gray-500">关联借款单</span><span className="font-medium font-mono text-xs">{c.pledgeId}</span></div>
                        <div className="flex justify-between"><span className="text-gray-500">面额（放款本金）</span><span className="font-bold text-violet-700">{formatReceiptValue(c.faceAmount)}</span></div>
                        <div className="flex justify-between"><span className="text-gray-500">年化利率 / 期限</span><span className="font-medium">{c.annualRate}% / {c.termDays} 天</span></div>
                        <div className="flex justify-between"><span className="text-gray-500">起息日（放款确认）</span><span className="font-medium">{new Date(c.releasedAt).toLocaleString('zh-CN')}</span></div>
                        <div className="flex justify-between"><span className="text-gray-500">到期日</span><span className="font-medium">{c.maturityDate}</span></div>
                        <div className="flex justify-between"><span className="text-gray-500">已结清本金</span><span className="font-medium">{formatReceiptValue(c.settledShare)}{c.faceAmount > 0 ? `（${((c.settledShare / c.faceAmount) * 100).toFixed(1)}%）` : ''}</span></div>
                      </div>
                      <div className="rounded-lg border border-violet-100 bg-violet-50/50 p-3 text-xs text-violet-900 space-y-1">
                        <div className="font-medium">持有与锁定</div>
                        <div>持有人：汇银托管钱包（一期我方托管 · {c.holder}）{c.holderAddress ? <> · 地址 <span className="font-mono">{c.holderAddress.slice(0, 16)}…</span></> : null}</div>
                        <div>{c.statusDisplay === 'active' ? '生效中 · 到期未结清将自动锁定（ERC-3643 强制锁定 · 系统内失效）' : c.lockNote || DEBT_STATUS_LABELS[c.statusDisplay]}{c.lockedAt ? `（${new Date(c.lockedAt).toLocaleString('zh-CN')}）` : ''}</div>
                      </div>
                      <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600 space-y-1">
                        <div className="font-medium text-gray-700">链上要素（模拟）</div>
                        <div>凭证合约：<span className="font-mono">{c.contractAddress}</span></div>
                        <div>铸造 TxHash：<span className="font-mono">{c.mintTxHash}</span>{c.mintedAt ? ` · ${new Date(c.mintedAt).toLocaleString('zh-CN')}` : ''}</div>
                        {c.transferTxHash && <div>转入托管钱包 TxHash：<span className="font-mono">{c.transferTxHash}</span></div>}
                      </div>
                      <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600 space-y-1">
                        <div className="font-medium text-gray-700">关联仓单凭证</div>
                        <div>仓单凭证符号：{c.receiptTokenSymbol || '—'}{c.receiptContractAddress ? <> · 合约 <span className="font-mono">{c.receiptContractAddress.slice(0, 14)}…</span></> : null}</div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 债权凭证详情弹窗 */}
      <Dialog open={detail !== null} onOpenChange={(open) => { if (!open) setDetail(null); }}>
        <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ReceiptText className="h-5 w-5 text-violet-600" />
              债权凭证 · {detail?.certNo}
            </DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                <div className="flex justify-between"><span className="text-gray-500">状态</span><Badge className={statusBadgeCls(deriveDebtStatus(detail, nowTs))}>{DEBT_STATUS_LABELS[deriveDebtStatus(detail, nowTs)]}</Badge></div>
                <div className="flex justify-between"><span className="text-gray-500">代币符号</span><span className="font-medium font-mono text-xs">{detail.tokenSymbol}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">面额</span><span className="font-bold text-violet-700">{formatReceiptValue(detail.faceAmount)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">利率 / 期限</span><span className="font-medium">{detail.annualRate}% / {detail.termDays} 天</span></div>
                <div className="flex justify-between"><span className="text-gray-500">起息 / 到期</span><span className="font-medium text-xs">{detail.releasedAt.slice(0, 10)} / {detail.maturityDate}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">已结清</span><span className="font-medium">{formatReceiptValue(detail.settledShare)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">底层仓单</span><span className="font-medium font-mono text-xs">{detail.receiptNo}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">融资主体</span><span className="font-medium text-xs">{detail.ownerCompany || '—'}</span></div>
              </div>
              {detail.lockNote && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-800 flex items-start gap-1.5">
                  <Lock className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  <span>{detail.lockNote}{detail.lockedAt ? `（${new Date(detail.lockedAt).toLocaleString('zh-CN')}）` : ''}</span>
                </div>
              )}
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600 space-y-1">
                <div>凭证合约：<span className="font-mono">{detail.contractAddress}</span></div>
                <div>铸造 TxHash：<span className="font-mono">{detail.mintTxHash}</span></div>
                {detail.transferTxHash && <div>入托管钱包 TxHash：<span className="font-mono">{detail.transferTxHash}</span></div>}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetail(null)}>关闭</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
