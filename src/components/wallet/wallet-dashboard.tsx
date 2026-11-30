'use client';

import { useEffect, useState } from 'react';
import { formatUsdcAmount } from '@/lib/decimal-rules';
import { Scale, Wallet, Coins, ArrowLeftRight, Download, History, Users, ArrowLeft, ArrowDownLeft, ArrowUpRight, Copy, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getMpcWalletAccount, getWalletTotalInHkdap, useMpcWalletSignal, type WalletAccountKind, type WalletTransferRecord } from '@/lib/mpc-wallet';
import { getWalletLoginInfo, isWalletLoggedIn, logoutWallet, useWalletLoginSignal } from '@/lib/wallet-auth-session';
import { WalletActivationPanel } from './wallet-activation-panel';
import { WalletTransferPanel } from './wallet-transfer-panel';
import { WalletRecordsPanel } from './wallet-records-panel';
import { WalletAssetsPanel } from './wallet-assets-panel';
import { WalletContactsPanel } from './wallet-contacts-panel';
import { WalletReconciliationPanel } from './wallet-reconciliation-panel';
import { WalletTransferDetailDialog } from './wallet-transfer-detail-dialog';

/**
 * 钱包仪表盘（共享壳组件，商户/金融机构双账户复用 · V9.3 借鉴 BTCking 交互）：
 * 未激活 → 激活向导；已激活 → 资产汇总卡 + 五功能 Tab（V9.44 下线「安全」模块）。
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
  // V9.60 钱包登录会话
  const loginSignal = useWalletLoginSignal();
  void loginSignal;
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
                  {/* V9.60 钱包登录会话徽标 */}
                  {mounted && isWalletLoggedIn(account) && (() => {
                    const info = getWalletLoginInfo(account);
                    return info ? (
                      <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 text-[10px]">
                        已登录 · 剩余 {Math.max(1, Math.ceil(info.remainingMs / 60000))} 分钟
                      </Badge>
                    ) : null;
                  })()}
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
                <div className="text-[11px] text-gray-400">资产总额</div>
                <div className="text-xl font-bold text-emerald-700">≈ {formatUsdcAmount(totalInHkdap)} USDC</div>
              </div>
            </div>
            {/* V9.60 退出钱包登录（登录态才显示） */}
            {mounted && isWalletLoggedIn(account) && (
              <div className="flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-gray-500 hover:text-red-600"
                  onClick={() => { logoutWallet(account); toast.success('已退出钱包登录，后续敏感操作需重新验证'); }}
                >
                  <LogOut className="h-3.5 w-3.5 mr-1" /> 退出钱包登录
                </Button>
              </div>
            )}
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
            <TabsTrigger value="reconciliation" className="gap-1 text-xs"><Scale className="h-3.5 w-3.5" />对账</TabsTrigger>
          </TabsList>
          <TabsContent value="assets"><WalletAssetsPanel account={account} onAssetClick={(symbol) => setDetailSymbol(symbol)} /></TabsContent>
          <TabsContent value="transfer"><WalletTransferPanel account={account} preselectSymbol={transferPreselect} /></TabsContent>
          <TabsContent value="receive"><WalletTransferPanel account={account} mode="receive" /></TabsContent>
          <TabsContent value="records"><WalletRecordsPanel account={account} /></TabsContent>
          <TabsContent value="contacts"><WalletContactsPanel account={account} /></TabsContent>
          <TabsContent value="reconciliation"><WalletReconciliationPanel account={account} /></TabsContent>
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
            <div className="text-3xl font-bold text-gray-900">{formatUsdcAmount(asset.balance)}</div>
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

      {/* V9.26：交易详情弹窗与「记录」Tab 共用同一组件（结构参考转账详情页 /transfer/[id]） */}
      <WalletTransferDetailDialog record={detailRecord} account={account} onClose={() => setDetailRecord(null)} />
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

