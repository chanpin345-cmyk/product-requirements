'use client';

import { useEffect, useState } from 'react';
import { Wallet, Coins, ArrowLeftRight, Download, History, Users, ShieldCheck, ArrowLeft, ArrowDownLeft, ArrowUpRight, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { ExplorerLink } from '@/components/warehouse/explorer-link';
import { getAllReceiptsWithState, type ItemSelection, type WarehouseTokenizationState } from '@/lib/warehouse-tokenization';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getMpcWalletAccount, getWalletTotalInHkdap, useMpcWalletSignal, type WalletAccountKind, type WalletTransferRecord } from '@/lib/mpc-wallet';
import { WalletActivationPanel } from './wallet-activation-panel';
import { WalletTransferPanel } from './wallet-transfer-panel';
import { WalletRecordsPanel } from './wallet-records-panel';
import { WalletAssetsPanel } from './wallet-assets-panel';
import { WalletContactsPanel } from './wallet-contacts-panel';
import { WalletSecurityPanel } from './wallet-security-panel';

/**
 * 钱包仪表盘（共享壳组件，商户/汇银双账户复用 · V9.3 借鉴 BTCking 交互）：
 * 未激活 → 激活向导；已激活 → 资产汇总卡 + 六功能 Tab。
 * 资产 Tab 资产行可点击 → 进入「资产详情」内嵌视图（大字余额 + 收款/转账双大按钮 + 该资产流水）。
 */
export function WalletDashboard({ account, accountLabel, boundEmail }: {
  account: WalletAccountKind;
  accountLabel: string;
  /** 登录态绑定邮箱（恢复流程默认展示，无需用户输入） */
  boundEmail?: string;
}) {
  useMpcWalletSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const walletAccount = mounted ? getMpcWalletAccount(account) : null;
  /** 资产详情视图当前展示的代币符号（null = 不在详情视图） */
  const [detailSymbol, setDetailSymbol] = useState<string | null>(null);
  /** Tab 联动控制（资产详情的收款/转账大按钮切 Tab） */
  const [activeTab, setActiveTab] = useState('assets');
  /** 转账面板预选资产（从资产详情「转账」按钮进入时） */
  const [transferPreselect, setTransferPreselect] = useState<string | null>(null);
  /** V9.18：口令文件强制下载 gate——已激活但口令文件未下载时，保持展示激活面板第 4 步（下载后自动放行） */
  const passphraseFilePending = mounted && walletAccount !== null && walletAccount.passphraseFileDownloaded === false;

  if (!walletAccount || passphraseFilePending) {
    return <WalletActivationPanel account={account} accountLabel={accountLabel} boundEmail={boundEmail} />;
  }

  const handleCopyAddress = async () => {
    const value = walletAccount.mpcAddress;
    try {
      await navigator.clipboard.writeText(value);
      toast.success('钱包地址已复制');
      return;
    } catch { /* 回退 execCommand */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) { toast.success('钱包地址已复制'); return; }
    } catch { /* fallthrough */ }
    toast.error('复制失败，请手动选择复制');
  };

  const totalInHkdap = getWalletTotalInHkdap(account);
  const detailAsset = detailSymbol ? walletAccount.assets.find((a) => a.symbol === detailSymbol) : null;

  return (
    <div className="space-y-4">
      {/* 资产汇总卡 */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <div className="font-semibold text-gray-900 flex items-center gap-2">
                  {accountLabel}
                  <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 text-[10px]">已激活</Badge>
                </div>
                <div className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                  <span>钱包地址：</span>
                  <span className="font-mono">{walletAccount.mpcAddress}</span>
                  <button
                    type="button"
                    className="inline-flex items-center gap-0.5 text-[11px] text-emerald-600 hover:text-emerald-700 hover:underline underline-offset-2 ml-0.5"
                    onClick={handleCopyAddress}
                  >
                    <Copy className="h-3 w-3" /> 复制
                  </button>
                </div>
              </div>
              <div className="text-right sm:pl-10">
                <div className="text-[11px] text-gray-400">资产总额（约等于）</div>
                <div className="text-xl font-bold text-emerald-700">≈ {totalInHkdap.toLocaleString(undefined, { maximumFractionDigits: 2 })} USDC</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 资产详情内嵌视图（点资产行进入，取代 Tab 区） */}
      {detailAsset ? (
        <WalletAssetDetail
          account={account}
          symbol={detailAsset.symbol}
          onBack={() => setDetailSymbol(null)}
          onReceive={() => { setDetailSymbol(null); setActiveTab('receive'); }}
          onTransfer={() => { setTransferPreselect(detailAsset.symbol); setDetailSymbol(null); setActiveTab('transfer'); }}
        />
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="assets" className="gap-1 text-xs"><Coins className="h-3.5 w-3.5" />资产</TabsTrigger>
            <TabsTrigger value="transfer" className="gap-1 text-xs"><ArrowLeftRight className="h-3.5 w-3.5" />转账</TabsTrigger>
            <TabsTrigger value="receive" className="gap-1 text-xs"><Download className="h-3.5 w-3.5" />收款</TabsTrigger>
            <TabsTrigger value="records" className="gap-1 text-xs"><History className="h-3.5 w-3.5" />记录</TabsTrigger>
            <TabsTrigger value="contacts" className="gap-1 text-xs"><Users className="h-3.5 w-3.5" />联系人</TabsTrigger>
            <TabsTrigger value="security" className="gap-1 text-xs"><ShieldCheck className="h-3.5 w-3.5" />安全</TabsTrigger>
          </TabsList>
          <TabsContent value="assets"><WalletAssetsPanel account={account} onAssetClick={(symbol) => setDetailSymbol(symbol)} /></TabsContent>
          <TabsContent value="transfer"><WalletTransferPanel account={account} preselectSymbol={transferPreselect} /></TabsContent>
          <TabsContent value="receive"><WalletTransferPanel account={account} mode="receive" /></TabsContent>
          <TabsContent value="records"><WalletRecordsPanel account={account} /></TabsContent>
          <TabsContent value="contacts"><WalletContactsPanel account={account} /></TabsContent>
          <TabsContent value="security"><WalletSecurityPanel account={account} accountLabel={accountLabel} /></TabsContent>
        </Tabs>
      )}
    </div>
  );
}

/**
 * 资产详情内嵌视图（V9.3 借鉴 BTCking 资产详情）：
 * 大字余额 + 合约地址 + 绿「收款」/蓝「转账」双大按钮 + 该资产最近交易记录。
 */
function WalletAssetDetail({ account, symbol, onBack, onReceive, onTransfer }: {
  account: WalletAccountKind;
  symbol: string;
  onBack: () => void;
  onReceive: () => void;
  onTransfer: () => void;
}) {
  /** 点击查看的交易详情（V9.8；hook 须在早 return 之前调用） */
  const [detailRecord, setDetailRecord] = useState<WalletTransferRecord | null>(null);
  const walletAccount = getMpcWalletAccount(account);
  if (!walletAccount) return null;
  const asset = walletAccount.assets.find((a) => a.symbol === symbol);
  if (!asset) return null;
  const records = walletAccount.transfers.filter((r) => r.symbol === symbol).slice(0, 10);

  return (
    <div className="space-y-3">
      {/* 顶栏：返回 + 资产标题 */}
      <div className="flex items-center gap-2">
        <Button size="sm" variant="ghost" className="h-7 text-xs text-gray-500 hover:text-gray-800" onClick={onBack}>
          <ArrowLeft className="h-3.5 w-3.5 mr-0.5" /> 返回
        </Button>
        <span className="text-sm font-semibold text-gray-900">{symbol}</span>
        <Badge variant="outline" className="text-[10px] font-normal">链 {asset.chain}</Badge>
      </div>

      {/* 大字余额 + 合约地址 + 双大按钮 */}
      <Card>
        <CardContent className="pt-4 pb-5 space-y-4">
          <div className="text-center space-y-1.5 py-2">
            <div className="text-3xl font-bold text-gray-900">{asset.balance.toLocaleString()}</div>
            <div className="text-xs text-gray-400">{symbol} 余额</div>
            <div className="text-[11px] text-gray-400 font-mono break-all px-6">{asset.contractAddress}</div>
          </div>
          <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
            <Button className="h-11 bg-emerald-500 hover:bg-emerald-600 text-white" onClick={onReceive}>
              <Download className="h-4 w-4 mr-1.5" /> 收款
            </Button>
            <Button className="h-11 bg-sky-500 hover:bg-sky-600 text-white" onClick={onTransfer}>
              <ArrowUpRight className="h-4 w-4 mr-1.5" /> 转账
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 该资产最近交易记录 */}
      <Card>
        <CardContent className="pt-4 space-y-2">
          <div className="text-xs font-medium text-gray-500">最近交易记录</div>
          {records.length === 0 ? (
            <p className="text-center text-sm text-gray-400 py-8">暂无交易记录</p>
          ) : (
            records.map((r) => (
              <AssetDetailRecordRow key={r.id} record={r} onClick={() => setDetailRecord(r)} />
            ))
          )}
        </CardContent>
      </Card>

      {/* V9.8：交易详情弹窗（字段与「记录」Tab 详情一致 + 业务关联信息 + TxHash 区块浏览器跳转） */}
      <WalletTransferDetailDialog record={detailRecord} onClose={() => setDetailRecord(null)} />
    </div>
  );
}

/** 资产详情流水行（方向图标/对方地址截断/金额 ±着色/时间/交易成功状态；V9.8 可点击查看详情） */
function AssetDetailRecordRow({ record: r, onClick }: { record: WalletTransferRecord; onClick?: () => void }) {
  const isIn = r.direction === 'in';
  return (
    <button
      type="button"
      className="w-full text-left flex items-center gap-3 border-b border-gray-50 pb-2.5 last:border-0 last:pb-0 hover:bg-gray-50/60 -mx-1 px-1 rounded transition-colors"
      onClick={onClick}
    >
      <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${isIn ? 'bg-emerald-100 text-emerald-600' : 'bg-sky-100 text-sky-600'}`}>
        {isIn ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm text-gray-800 font-mono truncate">{r.counterpartyLabel || r.counterpartyAddress}</div>
        <div className="text-[11px] text-gray-400">{new Date(r.at).toLocaleString('zh-CN')} · <span className="text-emerald-600">交易成功</span></div>
      </div>
      <div className={`text-sm font-semibold shrink-0 ${isIn ? 'text-emerald-600' : 'text-gray-800'}`}>
        {isIn ? '+' : '-'}{r.amount.toLocaleString()} {r.symbol}
      </div>
    </button>
  );
}

/**
 * V9.8：交易详情弹窗（资产详情流水行点击）——
 * 字段与「记录」Tab 详情保持一致（方向/金额/对方地址/对方名称/TxHash/时间/备注/gas），
 * 并同步展示该笔交易与质押/解质押仓单的关系信息（从 note「业务 · 仓单号」解析，查状态机关联）；
 * TxHash 的复制按钮改为区块浏览器跳转按钮（ExplorerLink kind=tx）。
 */
function WalletTransferDetailDialog({ record, onClose }: { record: WalletTransferRecord | null; onClose: () => void }) {
  if (!record) return null;
  const isIn = record.direction === 'in';
  // 业务关联：note 形如「质押放款 · WHX-WHR-2026-001」/「解押还款 · …」/「解押返还 · …」
  let bizLabel: string | null = null;
  let bizReceiptNo: string | null = null;
  const sepIdx = (record.note || '').indexOf(' · ');
  if (sepIdx > 0) {
    bizLabel = (record.note || '').slice(0, sepIdx);
    bizReceiptNo = (record.note || '').slice(sepIdx + 3).trim();
  }
  // 仓单关系信息：按仓单号查状态机，推导该笔交易对应的业务节点
  let bizRelation: string | null = null;
  /** V9.9：该笔交易对应的商品明细（质押单锁仓明细 / 解押申请解锁明细） */
  let bizItems: ItemSelection[] | null = null;
  if (bizReceiptNo) {
    const entry = getAllReceiptsWithState().find((e) => e.receipt.receiptNo === bizReceiptNo);
    const state: WarehouseTokenizationState | undefined = entry?.state;
    if (state) {
      const bizType = bizLabel || '';
      const pledgeHit = state.pledgeHistory.filter((p) => p.receiptNo === bizReceiptNo).sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
      const redemptionHit = state.redemptionHistory.filter((r) => r.receiptNo === bizReceiptNo).sort((a, b) => new Date(b.redeemedAt).getTime() - new Date(a.redeemedAt).getTime())[0];
      const returnHit = state.redemptionHistory.filter((r) => r.receiptNo === bizReceiptNo).sort((a, b) => new Date(b.redeemedAt).getTime() - new Date(a.redeemedAt).getTime())[0];
      if (bizType.includes('放款') && pledgeHit) {
        bizRelation = `该笔放款对应质押单 ${pledgeHit.id}（核定 ${pledgeHit.approvedAmount.toLocaleString()} USDC · 年化 ${pledgeHit.annualRate ?? '—'}% · 借款周期 ${pledgeHit.loanTermDays ?? pledgeHit.termDays} 天）——对应仓单当前状态「${state.pledgeStatus === 'accruing' ? '已放款（计息中）' : state.pledgeStatus}」`;
        bizItems = pledgeHit.lockedItems;
      } else if (bizType.includes('还款') && redemptionHit) {
        bizRelation = `该笔还款对应解押申请 ${redemptionHit.id}（解押 ${redemptionHit.redeemedTokenAmount} 个代币 · 核定本息 ${redemptionHit.approvedTotalAmount?.toLocaleString() ?? '—'} USDC · 最晚还款日期 ${redemptionHit.latestRepayDate || '—'}）——对应仓单当前状态「${state.pledgeStatus}」`;
        bizItems = redemptionHit.unlockedItems;
      } else if (bizType.includes('返还') && returnHit) {
        bizRelation = `该笔返还对应解押申请 ${returnHit.id}（解押 ${returnHit.redeemedTokenAmount} 个代币 · 仓库解锁 ${returnHit.instructionWarehouse === 'done' ? '✓' : '…'} / 代币返还 ${returnHit.instructionPlatform === 'done' ? '✓' : '…'}）——对应仓单当前状态「${state.pledgeStatus === 'partially_redeemed' ? '部分解押' : state.pledgeStatus === 'redeemed' ? '已解押（赎回）' : state.pledgeStatus}」`;
        bizItems = returnHit.unlockedItems;
      } else {
        bizRelation = `关联仓单 ${bizReceiptNo}（当前状态「${state.pledgeStatus}」）`;
      }
    } else {
      bizRelation = `关联仓单 ${bizReceiptNo}`;
    }
  }
  return (
    <Dialog open={record !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>交易详情</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between"><span className="text-gray-500">方向</span><span className="font-medium">{isIn ? '收款（转入）' : '转账（转出）'}</span></div>
          <div className="flex justify-between"><span className="text-gray-500">金额</span><span className="font-medium">{record.symbol} {record.amount.toLocaleString()}</span></div>
          <div className="flex justify-between gap-3 items-center"><span className="text-gray-500 shrink-0">对方地址</span><CopyableValue value={record.counterpartyAddress} label="对方地址" className="justify-end text-right text-xs" nowrap /></div>
          {record.counterpartyLabel && <div className="flex justify-between"><span className="text-gray-500">对方名称</span><span className="font-medium text-xs">{record.counterpartyLabel}</span></div>}
          <div className="flex justify-between"><span className="text-gray-500">时间</span><span className="text-xs">{new Date(record.at).toLocaleString('zh-CN')}</span></div>
          {record.gasFee !== undefined && (
            <div className="flex justify-between"><span className="text-gray-500">Gas 费</span><span className="text-xs font-mono">{record.gasFee} {record.symbol}</span></div>
          )}
          {record.note && <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">备注</span><span className="text-xs text-right">{record.note}</span></div>}
          {/* V9.8：业务关联信息（质押/解质押仓单关系） */}
          {bizRelation && (
            <div className="rounded-lg bg-emerald-50/70 border border-emerald-100 p-2.5 space-y-1.5">
              <div className="text-[11px] font-medium text-emerald-700">业务关联</div>
              <div className="text-[11px] text-gray-600 leading-relaxed">{bizRelation}</div>
              {bizReceiptNo && <div className="text-[11px] text-gray-500">仓单号：<span className="font-mono">{bizReceiptNo}</span></div>}
              {bizItems && bizItems.length > 0 && (
                <div className="pt-0.5">
                  <div className="text-[11px] text-emerald-700 font-medium mb-1">{bizLabel?.includes('放款') ? '质押商品（锁仓明细）' : '解押商品（解锁明细）'}</div>
                  <div className="flex flex-wrap gap-1">
                    {bizItems.map((item, i) => (
                      <span key={`${item.itemName}-${i}`} className="text-[10px] bg-white border border-emerald-200 rounded-full px-1.5 py-0.5 text-gray-700">
                        {item.itemName}（{item.batchNo || '无批次'}） × {item.quantity}{item.unit}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {/* TxHash：复制按钮改为区块浏览器跳转按钮（V9.8） */}
          <div className="flex justify-between gap-3 items-center">
            <span className="text-gray-500 shrink-0">TxHash</span>
            <ExplorerLink chain="eth" kind="tx" value={record.txHash} label="TxHash" className="justify-end text-right" />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
