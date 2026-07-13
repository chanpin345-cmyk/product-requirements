'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  DollarSign,
  Download,
  TrendingUp,
  Calendar,
  PieChart,
  ArrowUpRight,
  Wallet,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  PenTool,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  getDividendBatches,
  getDividendClaims,
  getPositions,
  formatCurrency,
  formatNumber,
  formatDate,
  formatDateTime,
} from '@/lib/mock-data';
import type { DividendBatch, DividendClaim, Position } from '@/types';
import { useI18n } from '@/i18n';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { DataPagination } from '@/components/common/data-pagination';
import { toast } from 'sonner';

type ClaimStatus = DividendClaim['status'] | 'executing';
type DividendClaimView = Omit<DividendClaim, 'status'> & {
  status: ClaimStatus;
  walletAddress?: string;
  signedAt?: string;
};

export default function DividendsPage() {
  const { t } = useI18n();
  const { isWalletConnected, wallet, connectWallet } = useDemoMode();
  const PAGE_SIZE = 8;
  const [dividendBatches, setDividendBatches] = useState<DividendBatch[]>([]);
  const [dividendClaims, setDividendClaims] = useState<DividendClaimView[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [loading, setLoading] = useState(true);
  const [claimDialog, setClaimDialog] = useState<DividendClaimView | null>(null);
  const [claimStep, setClaimStep] = useState<'confirm' | 'wallet' | 'sign' | 'submitting' | 'submitted'>('confirm');
  const [selectedWallet, setSelectedWallet] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'claims' | 'byAsset'>('claims');
  const [claimStatusFilter, setClaimStatusFilter] = useState<'all' | 'pending' | 'completed' | 'failed'>('all');
  const [claimsPage, setClaimsPage] = useState(1);
  const [assetPage, setAssetPage] = useState(1);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [batchData, claimData, positionData] = await Promise.all([
          getDividendBatches(),
          getDividendClaims(),
          getPositions(),
        ]);
        setDividendBatches(batchData);
        setDividendClaims(claimData);
        setPositions(positionData);
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Calculate totals
  const totalDividendsReceived = positions.reduce(
    (sum, p) => sum + p.dividendsReceived,
    0
  );
  const totalPendingDividends = dividendClaims
    .filter((c) => c.status === 'pending')
    .reduce((sum, c) => sum + c.amount, 0);

  const getClaimStatusConfig = (status: ClaimStatus) => {
    switch (status) {
      case 'completed':
        return { label: '已领取', className: 'bg-green-100 text-green-700' };
      case 'executing':
        return { label: '发放中', className: 'bg-blue-100 text-blue-700' };
      case 'pending':
        return { label: '待领取', className: 'bg-amber-100 text-amber-700' };
      case 'failed':
        return { label: '领取失败', className: 'bg-red-100 text-red-700' };
      default:
        return { label: status, className: 'bg-gray-100 text-gray-700' };
    }
  };

  const openClaimDialog = (claim: DividendClaimView) => {
    setSelectedWallet(wallet?.address || '');
    setClaimStep('confirm');
    setClaimDialog(claim);
  };

  const updateClaim = (claimId: string, updates: Partial<DividendClaimView>) => {
    setDividendClaims((prev) => prev.map((claim) => (
      claim.id === claimId ? { ...claim, ...updates } : claim
    )));
  };

  const handleConfirmClaim = () => {
    if (isWalletConnected && wallet) {
      setSelectedWallet(wallet.address);
      setClaimStep('sign');
      toast.success('已确认领取信息', {
        description: '当前已连接白名单钱包，可直接进入签名步骤。',
      });
      return;
    }
    setClaimStep('wallet');
    toast.info('请先连接领取钱包', {
      description: '连接成功后将进入签名确认步骤。',
    });
  };

  const handleConnectClaimWallet = () => {
    connectWallet();
    setSelectedWallet(wallet?.address || '0x71C7...976F');
    setClaimStep('sign');
    toast.success('钱包已连接', {
      description: '请继续完成签名并提交分红领取申请。',
    });
  };

  const handleSignAndSubmit = async () => {
    if (!claimDialog) return;
    if (!(selectedWallet || wallet?.address)) {
      toast.error('请先连接领取钱包');
      return;
    }
    setClaimStep('submitting');
    await new Promise((resolve) => setTimeout(resolve, 1200));
    updateClaim(claimDialog.id, {
      status: 'executing',
      walletAddress: selectedWallet || wallet?.address,
      signedAt: new Date().toISOString(),
    });
    setClaimDialog((prev) => prev ? {
      ...prev,
      status: 'executing',
      walletAddress: selectedWallet || wallet?.address,
      signedAt: new Date().toISOString(),
    } : prev);
    setClaimStep('submitted');
    toast.success('分红领取申请已提交', {
      description: '当前状态已更新为“发放中”，链上完成后会变为“已领取”。',
    });
  };

  const completeClaim = (claim: DividendClaimView) => {
    updateClaim(claim.id, {
      status: 'completed',
      claimedAt: new Date().toISOString(),
      txHash: '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
    });
    toast.success('分红已领取', {
      description: `${claim.assetCode} 的分红已发放至您的领取钱包。`,
    });
  };

  // Get asset dividend info
  const assetDividends = positions.map((position) => ({
    assetId: position.assetId,
    assetCode: position.assetCode,
    assetName: position.assetName,
    dividendsReceived: position.dividendsReceived,
    shares: position.totalShares,
    currentNav: position.currentValue / position.totalShares,
  }));

  const filteredClaims = useMemo(() => {
    if (claimStatusFilter === 'all') {
      return dividendClaims;
    }
    return dividendClaims.filter((claim) => claim.status === claimStatusFilter);
  }, [claimStatusFilter, dividendClaims]);

  useEffect(() => {
    setClaimsPage(1);
  }, [claimStatusFilter]);

  const paginatedClaims = useMemo(
    () => filteredClaims.slice((claimsPage - 1) * PAGE_SIZE, claimsPage * PAGE_SIZE),
    [claimsPage, filteredClaims]
  );

  const paginatedAssetDividends = useMemo(
    () => assetDividends.slice((assetPage - 1) * PAGE_SIZE, assetPage * PAGE_SIZE),
    [assetDividends, assetPage]
  );

  // Chart data - dividend history
  const chartData = dividendBatches.slice(0, 12).reverse().map((batch) => ({
    date: formatDate(batch.distributionDate || batch.createdAt),
    amount: batch.totalAmount,
  }));

  if (loading) {
    return <DividendsPageSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t.common.dividends}</h1>
          <p className="text-gray-500 mt-1">
            {t.investor.viewDividendHistory}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" className="gap-2">
            <Download className="h-4 w-4" />
            {t.common.export}
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              {t.investor.claimedDividends || 'Total Dividends Received'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 bg-green-100 rounded-xl flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrency(totalDividendsReceived)}
                </p>
                <p className="text-sm text-gray-500">
                  {dividendClaims.filter((c) => c.status === 'completed').length} distributions
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              {t.investor.pendingClaims || 'Pending Distributions'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 bg-amber-100 rounded-xl flex items-center justify-center">
                <PieChart className="h-6 w-6 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrency(totalPendingDividends)}
                </p>
                <p className="text-sm text-gray-500">
                  {dividendClaims.filter((c) => c.status === 'pending').length} {t.common.pending}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-green-500" />
              Average Yield
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 bg-blue-100 rounded-xl flex items-center justify-center">
                <ArrowUpRight className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">
                  5.25%
                </p>
                <p className="text-sm text-gray-500">
                  Based on current holdings
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dividend History Chart */}
      <Card className="border-0 shadow-lg">
        <CardHeader>
          <CardTitle>{t.investor.dividendHistory}</CardTitle>
          <CardDescription>{t.investor.viewDividendHistory}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis 
                  dataKey="date" 
                  stroke="#9ca3af"
                  fontSize={12}
                />
                <YAxis 
                  stroke="#9ca3af"
                  fontSize={12}
                  tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                />
                <Tooltip 
                  formatter={(value: number) => [formatCurrency(value), t.common.amount]}
                  labelFormatter={(label) => `${t.common.date}: ${label}`}
                />
                <Area 
                  type="monotone" 
                  dataKey="amount" 
                  stroke="#10b981" 
                  fill="#dcfce7"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Tabs for Dividends by Asset */}
      <Card className="border-0 shadow-lg">
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'claims' | 'byAsset')} className="w-full">
          <TabsList className="w-full grid grid-cols-2">
            <TabsTrigger value="claims">{t.investor.pendingClaims || 'My Claims'}</TabsTrigger>
            <TabsTrigger value="byAsset">{t.investor.assetAllocation || 'By Asset'}</TabsTrigger>
          </TabsList>

          <TabsContent value="claims" className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex gap-2">
                <Button
                  variant={claimStatusFilter === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setClaimStatusFilter('all')}
                  className="text-sm"
                >
                  全部
                  <Badge variant="secondary" className="ml-2">{dividendClaims.length}</Badge>
                </Button>
                <Button
                  variant={claimStatusFilter === 'pending' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setClaimStatusFilter('pending')}
                  className="text-sm"
                >
                  待领取
                  <Badge variant="secondary" className="ml-2">
                    {dividendClaims.filter((c) => c.status === 'pending').length}
                  </Badge>
                </Button>
                <Button
                  variant={claimStatusFilter === 'completed' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setClaimStatusFilter('completed')}
                  className="text-sm"
                >
                  已领取
                  <Badge variant="secondary" className="ml-2">
                    {dividendClaims.filter((c) => c.status === 'completed').length}
                  </Badge>
                </Button>
                <Button
                  variant={claimStatusFilter === 'failed' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setClaimStatusFilter('failed')}
                  className="text-sm"
                >
                  领取失败
                  <Badge variant="secondary" className="ml-2">
                    {dividendClaims.filter((c) => c.status === 'failed').length}
                  </Badge>
                </Button>
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.investor.assets}</TableHead>
                  <TableHead>Batch ID</TableHead>
                  <TableHead className="text-right">{t.common.amount}</TableHead>
                  <TableHead className="text-right">{t.investor.amountPerShare || 'Per Share'}</TableHead>
                  <TableHead>{t.common.status}</TableHead>
                  <TableHead>{t.investor.distributionDate || 'Distribution Date'}</TableHead>
                  <TableHead>Claimed At</TableHead>
                  <TableHead>链上记录</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredClaims.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                      {t.common.noData}
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedClaims.map((claim) => {
                    const assetCode = claim.assetCode;
                    return (
                      <TableRow key={claim.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 bg-gradient-to-br from-green-500 to-green-600 rounded-lg flex items-center justify-center text-white font-bold text-xs">
                              {assetCode.substring(0, 2)}
                            </div>
                            <span className="font-medium">{assetCode}</span>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {claim.batchId.substring(0, 8)}...
                        </TableCell>
                        <TableCell className="text-right font-medium text-green-600">
                          +{formatCurrency(claim.amount)}
                        </TableCell>
                        <TableCell className="text-right text-gray-500">
                          {formatCurrency(claim.amountPerShare)}
                        </TableCell>
                        <TableCell>
                          <Badge className={getClaimStatusConfig(claim.status).className}>
                            {getClaimStatusConfig(claim.status).label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-gray-500 text-sm">
                          {claim.distributionDate ? formatDate(claim.distributionDate) : '-'}
                        </TableCell>
                        <TableCell className="text-gray-500 text-sm">
                          {claim.claimedAt ? formatDateTime(claim.claimedAt) : '-'}
                        </TableCell>
                        <TableCell className="text-xs">
                          {claim.txHash ? (
                            <a
                              href={`https://etherscan.io/tx/${claim.txHash}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-700 hover:underline font-mono"
                              title="查看链上交易"
                            >
                              {claim.txHash.slice(0, 8)}...{claim.txHash.slice(-6)}
                            </a>
                          ) : claim.walletAddress ? (
                            <span className="text-gray-500">签名钱包 {claim.walletAddress.slice(0, 6)}...{claim.walletAddress.slice(-4)}</span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {claim.status === 'pending' ? (
                            <Button size="sm" onClick={() => openClaimDialog(claim)}>
                              领取分红
                            </Button>
                          ) : claim.status === 'executing' ? (
                            <Button size="sm" variant="outline" onClick={() => completeClaim(claim)}>
                              确认到账
                            </Button>
                          ) : claim.status === 'completed' ? (
                            <span className="text-xs text-green-600">已领取</span>
                          ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
            <DataPagination
              currentPage={claimsPage}
              pageSize={PAGE_SIZE}
              totalItems={filteredClaims.length}
              onPageChange={setClaimsPage}
            />
          </TabsContent>

          <TabsContent value="byAsset" className="p-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.investor.assets}</TableHead>
                  <TableHead className="text-right">{t.investor.shares} Held</TableHead>
                  <TableHead className="text-right">{t.investor.claimedDividends || 'Dividends Received'}</TableHead>
                  <TableHead className="text-right">Yield</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assetDividends.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-gray-500">
                      {t.common.noData}
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedAssetDividends.map((asset) => (
                    <TableRow key={asset.assetId}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 bg-gradient-to-br from-green-500 to-green-600 rounded-lg flex items-center justify-center text-white font-bold text-xs">
                            {asset.assetCode.substring(0, 2)}
                          </div>
                          <div>
                            <p className="font-medium">{asset.assetCode}</p>
                            <p className="text-xs text-gray-500">{asset.assetName}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatNumber(asset.shares, 4)}
                      </TableCell>
                      <TableCell className="text-right font-medium text-green-600">
                        {formatCurrency(asset.dividendsReceived)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="secondary" className="bg-green-100 text-green-700">
                          5.25%
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <DataPagination
              currentPage={assetPage}
              pageSize={PAGE_SIZE}
              totalItems={assetDividends.length}
              onPageChange={setAssetPage}
            />
          </TabsContent>
        </Tabs>
      </Card>

      {/* Upcoming Distributions */}
      {dividendBatches.filter((b) => b.distributionDate && new Date(b.distributionDate) > new Date()).length > 0 && (
        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle>Upcoming Distributions</CardTitle>
            <CardDescription>Scheduled dividend distributions</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {dividendBatches
                .filter((b) => b.distributionDate && new Date(b.distributionDate) > new Date())
                .slice(0, 3)
                .map((batch) => (
                  <div 
                    key={batch.id}
                    className="flex items-center justify-between p-4 rounded-lg border border-gray-100"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 bg-green-100 rounded-lg flex items-center justify-center">
                        <DollarSign className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <p className="font-medium">{batch.assetCode}</p>
                        <p className="text-sm text-gray-500">
                          Distribution #{batch.batchNumber}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-green-600">
                        {formatCurrency(batch.amountPerShare)}/{t.investor.shares}
                      </p>
                      <p className="text-sm text-gray-500">
                        {batch.distributionDate ? formatDate(batch.distributionDate) : '-'}
                      </p>
                    </div>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={!!claimDialog} onOpenChange={(open) => !open && setClaimDialog(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>领取分红确认</DialogTitle>
            <DialogDescription>
              请确认分红信息，连接对应钱包并完成签名后提交领取。
            </DialogDescription>
          </DialogHeader>

          {claimDialog && (
            <div className="space-y-4">
              <div className="rounded-xl border bg-muted/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">资产</span>
                  <span className="font-semibold">{claimDialog.assetCode}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">分红批次</span>
                  <span className="font-mono text-sm">{claimDialog.batchId.substring(0, 10)}...</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">持有份额</span>
                  <span className="font-semibold">{formatNumber(claimDialog.shares, 4)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">可领取金额</span>
                  <span className="text-lg font-bold text-green-600">+{formatCurrency(claimDialog.amount)}</span>
                </div>
              </div>

              {claimStep === 'wallet' && (
                <Alert className="border-amber-200 bg-amber-50">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <AlertDescription className="text-amber-800">
                    请连接持有该资产的白名单钱包。连接成功后，系统会进入签名确认步骤。
                  </AlertDescription>
                </Alert>
              )}

              {(claimStep === 'sign' || claimStep === 'submitting' || claimStep === 'submitted') && (
                <div className="rounded-xl border p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-green-100 flex items-center justify-center">
                        <Wallet className="h-4 w-4 text-green-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">领取钱包</p>
                        <p className="text-xs font-mono text-muted-foreground">
                          {selectedWallet || wallet?.address || '0x71C7...976F'}
                        </p>
                      </div>
                    </div>
                    <Badge className="bg-green-100 text-green-700">已连接</Badge>
                  </div>
                </div>
              )}

              {claimStep === 'submitted' && (
                <Alert className="border-blue-200 bg-blue-50">
                  <CheckCircle2 className="h-4 w-4 text-blue-600" />
                  <AlertDescription className="text-blue-800">
                    领取申请已提交，当前状态为「发放中」。链上发放完成后将更新为「已领取」。
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setClaimDialog(null)}>
              关闭
            </Button>
            {claimStep === 'confirm' && (
              <Button onClick={handleConfirmClaim}>
                确认信息，连接钱包
              </Button>
            )}
            {claimStep === 'wallet' && (
              <Button onClick={handleConnectClaimWallet}>
                <Wallet className="h-4 w-4 mr-2" />
                连接对应钱包
              </Button>
            )}
            {claimStep === 'sign' && (
              <Button onClick={handleSignAndSubmit}>
                <PenTool className="h-4 w-4 mr-2" />
                签名并提交
              </Button>
            )}
            {claimStep === 'submitting' && (
              <Button disabled>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                提交中
              </Button>
            )}
            {claimStep === 'submitted' && claimDialog && (
              <Button onClick={() => { completeClaim(claimDialog); setClaimDialog(null); }}>
                完成领取
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DividendsPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between">
        <div>
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-4 w-48 mt-2" />
        </div>
        <Skeleton className="h-10 w-40" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[...Array(3)].map((_, i) => (
          <Card key={i} className="border-0 shadow-lg">
            <CardContent className="p-4">
              <Skeleton className="h-16 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-0 shadow-lg">
        <CardContent className="p-6">
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>

      <Card className="border-0 shadow-lg">
        <CardContent className="p-6">
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
