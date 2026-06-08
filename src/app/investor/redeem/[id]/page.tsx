'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Wallet,
  TrendingUp,
  Info,
  Loader2,
  Copy,
  Coins,
  RefreshCw,
  ChevronRight,
  Unplug,
  X,
  Link2,
  Clock,
  Circle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/auth-context';
import { useI18n } from '@/i18n';

// Wallet types
interface HoldingWallet {
  id: string;
  address: string;
  chain: string;
  chainName: string;
  balance: string;
  tokenBalance: number;
  status: 'verified' | 'pending';
  isConnected?: boolean;
  connectedAt?: string;
}

interface PendingWallet {
  id: string;
  address: string;
  chain: string;
  chainName: string;
  progress: number;
  submittedAt: string;
  estimatedTime: string;
}

// Wallet options for add new
interface WalletOption {
  id: string;
  name: string;
  icon: string;
  installed?: boolean;
}

interface Asset {
  id: string;
  name: string;
  ticker: string;
  type: string;
  nav: number;
  navChange: number;
  annualReturn: number;
  minSubscription: number;
  minRedemption: number;
  currency: string;
  totalValueLocked: number;
  chain: string;
  description: string;
  tokenContract: string;
}

interface UserHolding {
  assetId: string;
  tokenShares: number;
  avgCost: number;
  totalCost: number;
  currentValue: number;
  unrealizedPnL: number;
  pnlRate: number;
  wallets: HoldingWallet[];
}

const mockAsset: Asset = {
  id: '1',
  name: 'Global Money Market Fund',
  ticker: 'ybGMMF',
  type: 'money_market_fund',
  nav: 10.05,
  navChange: 0.05,
  annualReturn: 5.25,
  minSubscription: 1000,
  minRedemption: 100,
  currency: 'USDC',
  totalValueLocked: 125500000,
  chain: 'Ethereum',
  description: 'A diversified portfolio of high-quality short-term US dollar assets.',
  tokenContract: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
};

// Mock holding with multiple wallets
const mockHolding: UserHolding = {
  assetId: '1',
  tokenShares: 5000,
  avgCost: 10.00,
  totalCost: 50000,
  currentValue: 50250,
  unrealizedPnL: 250,
  pnlRate: 0.5,
  wallets: [
    {
      id: 'wallet_1',
      address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
      chain: 'ethereum',
      chainName: 'Ethereum',
      balance: '12,345.67',
      tokenBalance: 3500,
      status: 'verified',
    },
    {
      id: 'wallet_2',
      address: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
      chain: 'polygon',
      chainName: 'Polygon',
      balance: '5,678.90',
      tokenBalance: 1500,
      status: 'verified',
    },
  ],
};

export default function RedeemPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const assetId = resolvedParams.id;
  const { t } = useI18n();
  const router = useRouter();
  const { isAuthenticated, user } = useAuth();

  const [asset, setAsset] = useState<Asset | null>(null);
  const [holding, setHolding] = useState<UserHolding | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [step, setStep] = useState(1);
  const [redeemShares, setRedeemShares] = useState('500');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [redeemResult, setRedeemResult] = useState<{ txHash: string } | null>(null);

  // Wallet connection state
  const [showWalletConnectModal, setShowWalletConnectModal] = useState(false);
  const [pendingWalletToConnect, setPendingWalletToConnect] = useState<HoldingWallet | null>(null);
  const [connectingWalletType, setConnectingWalletType] = useState<string | null>(null);
  const [connectedWallet, setConnectedWallet] = useState<HoldingWallet | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);

  // Wallet options for WalletConnect
  const walletOptions: WalletOption[] = [
    { id: 'metamask', name: 'MetaMask', icon: '🦊', installed: true },
    { id: 'walletconnect', name: 'WalletConnect', icon: '🔗', installed: true },
    { id: 'coinbase', name: 'Coinbase Wallet', icon: '💰', installed: true },
    { id: 'phantom', name: 'Phantom', icon: '👻', installed: false },
    { id: 'binance', name: 'Binance Web3', icon: '🟡', installed: false },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setAsset(mockAsset);
      setHolding(mockHolding);
      setIsLoading(false);
    }, 500);
    return () => clearTimeout(timer);
  }, [assetId]);

  const redeemAmount = redeemShares ? parseFloat(redeemShares) : 0;
  const redeemValue = asset ? redeemAmount * asset.nav : 0;

  const handleRedeemSharesChange = (value: string) => {
    const regex = /^\d*\.?\d*$/;
    if (value === '' || regex.test(value)) {
      setRedeemShares(value);
    }
  };

  const handleMaxClick = () => {
    if (holding && connectedWallet) {
      setRedeemShares(Math.min(connectedWallet.tokenBalance, holding.tokenShares).toString());
    } else if (holding) {
      setRedeemShares(holding.tokenShares.toString());
    }
  };

  const handleQuickAmount = (percentage: number) => {
    if (holding) {
      const maxRedeem = connectedWallet ? Math.min(connectedWallet.tokenBalance, holding.tokenShares) : holding.tokenShares;
      const amount = maxRedeem * percentage;
      setRedeemShares(amount.toFixed(4));
    }
  };

  const handleOpenWalletConnect = (wallet: HoldingWallet) => {
    setPendingWalletToConnect(wallet);
    setShowWalletConnectModal(true);
  };

  const handleWalletConnect = async (walletType: string) => {
    if (!pendingWalletToConnect) return;
    
    setConnectingWalletType(walletType);
    
    try {
      // Simulate WalletConnect flow
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // After "connection", update the wallet status
      setHolding(prev => prev ? {
        ...prev,
        wallets: prev.wallets.map(w => 
          w.id === pendingWalletToConnect.id 
            ? { ...w, isConnected: true, connectedAt: new Date().toISOString() }
            : w
        )
      } : null);
      
      setConnectedWallet({
        ...pendingWalletToConnect,
        isConnected: true,
        connectedAt: new Date().toISOString(),
      });
      
      setShowWalletConnectModal(false);
      setPendingWalletToConnect(null);
    } finally {
      setConnectingWalletType(null);
    }
  };

  const handleDisconnectWallet = (walletId: string) => {
    setHolding(prev => prev ? {
      ...prev,
      wallets: prev.wallets.map(w => 
        w.id === walletId ? { ...w, isConnected: false, connectedAt: undefined } : w
      )
    } : null);
    
    if (connectedWallet?.id === walletId) {
      setConnectedWallet(null);
    }
  };

  const handleRedeem = async () => {
    if (!isAuthenticated) {
      router.push(`/auth/investor/login?redirect=/investor/redeem/${assetId}`);
      return;
    }

    if (!connectedWallet) {
      setWalletError('请先连接钱包');
      return;
    }

    setIsSubmitting(true);
    await new Promise(resolve => setTimeout(resolve, 2000));
    setRedeemResult({
      txHash: '0x' + Math.random().toString(16).substring(2, 66),
    });
    setIsSubmitting(false);
    setStep(3);
  };

  const isValidRedeem = redeemAmount > 0 && 
                        redeemAmount <= (connectedWallet?.tokenBalance || holding?.tokenShares || 0) &&
                        redeemAmount >= (asset?.minRedemption || 0);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <Skeleton className="h-8 w-32 mb-6" />
          <Skeleton className="h-64 w-full mb-6" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  if (!asset) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-bold text-gray-900 mb-2">产品不存在</h2>
          <Link href="/investor/assets">
            <Button>返回产品列表</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <Button variant="ghost" asChild className="mb-6">
            <Link href={`/investor/assets/${assetId}`}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              返回产品详情
            </Link>
          </Button>

          <Card className="border-2 border-amber-200 bg-amber-50/50">
            <CardContent className="p-8 text-center">
              <AlertCircle className="h-16 w-16 text-amber-600 mx-auto mb-4" />
              <h2 className="text-xl font-bold text-gray-900 mb-2">请先登录</h2>
              <p className="text-gray-600 mb-6">赎回功能需要登录后才能使用</p>
              <Link href={`/auth/investor/login?redirect=/investor/redeem/${assetId}`}>
                <Button size="lg" className="bg-blue-600 hover:bg-blue-700 gap-2">
                  前往登录
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!holding || holding.tokenShares === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <Button variant="ghost" asChild className="mb-6">
            <Link href={`/investor/assets/${assetId}`}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              返回产品详情
            </Link>
          </Button>

          <Card className="border-2 border-amber-200 bg-amber-50/50">
            <CardContent className="p-8 text-center">
              <Wallet className="h-16 w-16 text-amber-600 mx-auto mb-4" />
              <h2 className="text-xl font-bold text-gray-900 mb-2">暂无持仓</h2>
              <p className="text-gray-600 mb-6">您尚未持有该产品，无法进行赎回操作</p>
              <Link href={`/investor/subscribe/${assetId}`}>
                <Button size="lg" className="bg-blue-600 hover:bg-blue-700 gap-2">
                  立即认购
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="container mx-auto px-4 py-4">
          <Button variant="ghost" size="sm" asChild>
            <Link href={`/investor/assets/${assetId}`}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              返回产品详情
            </Link>
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6 max-w-2xl space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">赎回 RWA 代币</h1>
          <div className="flex items-center gap-3 mt-2">
            <div className="h-10 w-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center text-white font-bold">
              {asset.ticker.slice(0, 2)}
            </div>
            <div>
              <p className="font-semibold text-gray-900">{asset.name}</p>
              <p className="text-sm text-gray-500">{asset.chain} · {asset.ticker}</p>
            </div>
          </div>
        </div>

        {/* Step 1: Enter Redeem Shares */}
        {step === 1 && (
          <>
            {/* Token Holdings Card */}
            <Card className="border-0 shadow-lg overflow-hidden">
              <div className="h-1.5 bg-gradient-to-r from-amber-500 to-orange-500" />
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Coins className="h-5 w-5 text-amber-600" />
                    <span className="font-medium text-gray-700">我的 {asset.ticker} 代币</span>
                  </div>
                  <Badge className="bg-amber-100 text-amber-700">{asset.chain}</Badge>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">持有代币份额</span>
                    <span className="text-2xl font-bold text-gray-900">
                      {holding.tokenShares.toLocaleString()} {asset.ticker}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">当前净值 (NAV)</span>
                    <span className="font-semibold">
                      ${asset.nav.toFixed(4)} {asset.currency}
                      <span className="text-xs text-emerald-600 ml-1">+${asset.navChange.toFixed(4)}</span>
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-500">市值价值</span>
                    <span className="text-xl font-bold text-emerald-600">
                      ${holding.currentValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                {/* Connected Wallet Info */}
                {connectedWallet && (
                  <div className="mt-4 pt-4 border-t border-amber-200">
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-6 bg-emerald-100 rounded-full flex items-center justify-center">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          </div>
                          <span className="text-sm font-medium text-gray-700">已连接钱包</span>
                          <Badge className="bg-emerald-100 text-emerald-700">{connectedWallet.chainName}</Badge>
                        </div>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => handleDisconnectWallet(connectedWallet.id)}
                          className="text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                        >
                          <Unplug className="h-4 w-4 mr-1" />
                          断开
                        </Button>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-emerald-700">地址</span>
                          <div className="flex items-center gap-1">
                            <code className="text-xs font-mono text-emerald-800">
                              {connectedWallet.address.slice(0, 6)}...{connectedWallet.address.slice(-4)}
                            </code>
                            <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => navigator.clipboard.writeText(connectedWallet.address)}>
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-emerald-700">可用余额</span>
                          <span className="text-sm font-medium text-emerald-800">{connectedWallet.balance} USDC</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-emerald-700">代币余额</span>
                          <span className="text-sm font-medium text-emerald-800">{connectedWallet.tokenBalance.toLocaleString()} {asset.ticker}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Wallets Card */}
            <Card className="border-0 shadow-lg overflow-hidden">
              <div className="h-1 bg-gradient-to-r from-violet-500 to-purple-500" />
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-violet-600" />
                  持有该代币的钱包
                </CardTitle>
                <CardDescription>点击钱包后的"连接钱包"按钮进行连接</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {holding.wallets.filter(w => w.status === 'verified').map((wallet) => (
                  <div
                    key={wallet.id}
                    className={cn(
                      "w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all",
                      wallet.isConnected
                        ? "border-emerald-300 bg-emerald-50"
                        : "border-gray-200 bg-white hover:border-violet-300"
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "h-10 w-10 rounded-lg flex items-center justify-center",
                        wallet.isConnected ? "bg-emerald-100" : "bg-gray-100"
                      )}>
                        {wallet.isConnected ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        ) : (
                          <Wallet className="h-5 w-5 text-gray-500" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{wallet.chainName}</p>
                          <Badge className="bg-green-100 text-green-700">
                            已认证
                          </Badge>
                        </div>
                        <code className="text-sm font-mono text-gray-500">
                          {wallet.address.slice(0, 6)}...{wallet.address.slice(-4)}
                        </code>
                        <p className="text-xs text-gray-400 mt-1">
                          代币余额: {wallet.tokenBalance.toLocaleString()} {asset.ticker}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {wallet.isConnected ? (
                        <Badge className="bg-emerald-100 text-emerald-700 gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          已连接
                        </Badge>
                      ) : (
                        <Button 
                          size="sm"
                          onClick={() => handleOpenWalletConnect(wallet)}
                          className="bg-violet-600 hover:bg-violet-700 gap-1"
                        >
                          <Link2 className="h-4 w-4" />
                          连接钱包
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Redeem Input */}
            <Card className="border-0 shadow-lg">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <RefreshCw className="h-5 w-5 text-blue-600" />
                  输入赎回代币份额
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <Label htmlFor="shares">赎回代币份额 ({asset.ticker})</Label>
                    <Button variant="ghost" size="sm" onClick={handleMaxClick} className="h-7 text-xs text-amber-600 hover:text-amber-700">
                      全部赎回
                    </Button>
                  </div>
                  <div className="relative">
                    <Input
                      id="shares"
                      type="text"
                      value={redeemShares}
                      onChange={(e) => handleRedeemSharesChange(e.target.value)}
                      placeholder="0.0000"
                      className="text-2xl h-14 pl-4 pr-24 font-mono"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 font-medium">
                      {asset.ticker}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">
                    可用余额: {connectedWallet ? connectedWallet.tokenBalance.toLocaleString() : holding.tokenShares.toLocaleString()} {asset.ticker}
                  </p>
                </div>

                {/* Quick Amount Buttons */}
                <div className="space-y-2">
                  <Label className="text-sm text-gray-500">快捷选择</Label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { label: '25%', value: 0.25 },
                      { label: '50%', value: 0.5 },
                      { label: '75%', value: 0.75 },
                      { label: '全部', value: 1 },
                    ].map((btn) => (
                      <Button
                        key={btn.value}
                        variant="outline"
                        size="sm"
                        onClick={() => handleQuickAmount(btn.value)}
                        className="font-medium"
                      >
                        {btn.label}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Calculation Preview */}
                {redeemAmount > 0 && (
                  <div className="bg-slate-50 rounded-xl p-4 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">赎回代币份额</span>
                      <span className="font-mono">{redeemAmount.toFixed(4)} {asset.ticker}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">当前净值</span>
                      <span className="font-mono">${asset.nav.toFixed(4)}</span>
                    </div>
                    <div className="h-px bg-gray-200" />
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600 font-medium">预计获得</span>
                      <span className="text-xl font-bold text-emerald-600">
                        ${redeemValue.toLocaleString('en-US', { minimumFractionDigits: 2 })} {asset.currency}
                      </span>
                    </div>
                  </div>
                )}

                {/* Warning */}
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5" />
                    <div className="text-sm text-amber-800 space-y-1">
                      <p>赎回后资金将发放到您连接的钱包地址</p>
                      <p>最低赎回份额: {asset.minRedemption} {asset.ticker}</p>
                    </div>
                  </div>
                </div>

                <Button 
                  onClick={handleRedeem} 
                  disabled={false}
                  className="w-full h-12 bg-amber-600 hover:bg-amber-700"
                >
                  {!connectedWallet ? (
                    <>
                      <Wallet className="h-4 w-4 mr-2" />
                      请先连接钱包
                    </>
                  ) : !redeemShares ? (
                    '请输入赎回份额'
                  ) : !isValidRedeem ? (
                    redeemAmount < (asset?.minRedemption || 0) ? 
                      `最低赎回 ${asset?.minRedemption} ${asset.ticker}` : 
                      '超过可用余额'
                  ) : (
                    <>
                      确认赎回
                      <ChevronRight className="h-4 w-4 ml-2" />
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </>
        )}

        {/* Step 2: Confirm */}
        {step === 2 && (
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="text-lg">确认赎回</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-slate-50 rounded-xl p-6 space-y-4">
                <div className="flex justify-between">
                  <span className="text-gray-600">赎回代币</span>
                  <span className="font-bold">{redeemAmount.toFixed(4)} {asset.ticker}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">当前净值</span>
                  <span className="font-mono">${asset.nav.toFixed(4)}</span>
                </div>
                <div className="h-px bg-gray-200" />
                <div className="flex justify-between">
                  <span className="text-gray-600">预计获得</span>
                  <span className="text-xl font-bold text-emerald-600">
                    ${redeemValue.toLocaleString('en-US', { minimumFractionDigits: 2 })} {asset.currency}
                  </span>
                </div>
                {connectedWallet && (
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">发放至</span>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-emerald-100 text-emerald-700">{connectedWallet.chainName}</Badge>
                      <code className="text-xs font-mono">{connectedWallet.address.slice(0, 6)}...{connectedWallet.address.slice(-4)}</code>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(1)} className="flex-1">
                  返回
                </Button>
                <Button onClick={handleRedeem} disabled={isSubmitting} className="flex-1 bg-amber-600 hover:bg-amber-700">
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      处理中...
                    </>
                  ) : (
                    <>
                      <Wallet className="h-4 w-4 mr-2" />
                      确认赎回
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 3: Success */}
        {step === 3 && redeemResult && (
          <Card className="border-0 shadow-lg">
            <CardContent className="p-8 text-center">
              <div className="h-16 w-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">赎回成功</h2>
              <p className="text-gray-500 mb-6">您的代币已赎回，等待发放</p>

              <div className="bg-slate-50 rounded-xl p-5 mb-6 space-y-4">
                <div className="flex justify-between">
                  <span className="text-gray-600">赎回代币</span>
                  <span className="font-bold text-red-600">-{redeemAmount.toFixed(4)} {asset.ticker}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">获得金额</span>
                  <span className="text-xl font-bold text-emerald-600">
                    +${redeemValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">交易哈希</span>
                  <div className="flex items-center gap-1">
                    <code className="text-xs font-mono bg-white px-2 py-1 rounded border">
                      {redeemResult.txHash.slice(0, 10)}...{redeemResult.txHash.slice(-8)}
                    </code>
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => navigator.clipboard.writeText(redeemResult.txHash)}>
                      <Copy className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                {connectedWallet && (
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">发放至</span>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-emerald-100 text-emerald-700">{connectedWallet.chainName}</Badge>
                      <code className="text-xs font-mono">{connectedWallet.address.slice(0, 6)}...{connectedWallet.address.slice(-4)}</code>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <Button asChild className="w-full bg-blue-600 hover:bg-blue-700">
                  <Link href="/investor/redemptions">
                    查看我的赎回记录
                    <ChevronRight className="h-4 w-4 ml-2" />
                  </Link>
                </Button>
                <Button asChild variant="outline" className="w-full">
                  <Link href="/investor">
                    查看我的持仓
                  </Link>
                </Button>
                <Button asChild variant="outline" className="w-full">
                  <Link href={`/investor/assets/${assetId}`}>
                    返回产品详情
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* WalletConnect Modal */}
      {showWalletConnectModal && pendingWalletToConnect && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md border-0 shadow-2xl">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Link2 className="h-5 w-5 text-violet-600" />
                  连接钱包
                </CardTitle>
                <Button variant="ghost" size="icon" onClick={() => {
                  setShowWalletConnectModal(false);
                  setPendingWalletToConnect(null);
                }}>
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <CardDescription>
                通过 WalletConnect 连接您的白名单钱包
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Target wallet info */}
              <div className="bg-violet-50 border border-violet-200 rounded-lg p-3">
                <p className="text-sm text-violet-800 mb-2">
                  连接的钱包：
                </p>
                <div className="flex items-center gap-2">
                  <Badge className="bg-violet-100 text-violet-700">{pendingWalletToConnect.chainName}</Badge>
                  <code className="text-xs font-mono text-violet-700">
                    {pendingWalletToConnect.address.slice(0, 6)}...{pendingWalletToConnect.address.slice(-4)}
                  </code>
                </div>
                <p className="text-xs text-violet-600 mt-2">
                  代币余额: {pendingWalletToConnect.tokenBalance.toLocaleString()} {asset.ticker}
                </p>
              </div>

              <p className="text-sm text-gray-500 text-center pt-2">
                选择钱包类型进行连接
              </p>

              {walletOptions.map((wallet) => (
                <button
                  key={wallet.id}
                  onClick={() => handleWalletConnect(wallet.id)}
                  disabled={!wallet.installed || connectingWalletType !== null}
                  className={cn(
                    "w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all text-left",
                    wallet.installed 
                      ? "border-gray-200 hover:border-violet-300 hover:bg-violet-50/50 cursor-pointer" 
                      : "border-gray-100 bg-gray-50 cursor-not-allowed opacity-60"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{wallet.icon}</span>
                    <div>
                      <p className="font-medium text-gray-900">{wallet.name}</p>
                      {!wallet.installed && (
                        <p className="text-xs text-gray-500">未安装</p>
                      )}
                    </div>
                  </div>
                  {connectingWalletType === wallet.id ? (
                    <Loader2 className="h-5 w-5 text-violet-600 animate-spin" />
                  ) : wallet.installed ? (
                    <ChevronRight className="h-5 w-5 text-gray-400" />
                  ) : (
                    <Badge variant="outline" className="text-xs">安装</Badge>
                  )}
                </button>
              ))}

              <div className="pt-4 border-t border-gray-200">
                <div className="bg-gray-50 rounded-lg p-3 space-y-2">
                  <p className="text-xs text-gray-600">
                    连接钱包即表示您同意我们的
                    <Link href="/terms" className="text-blue-600 hover:underline mx-1">服务条款</Link>
                    并了解区块链交易的风险。
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
