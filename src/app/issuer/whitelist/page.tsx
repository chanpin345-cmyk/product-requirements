'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  Shield,
  Search,
  Snowflake,
  Flame,
  Eye,
  Wallet,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Plus,
  Upload,
  FileUp,
  X,
  TrendingUp,
  PlugZap,
  QrCode,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { SHARED_ISSUER_WHITELIST_WALLETS, SHARED_WHITELIST_ASSETS } from '@/lib/rwa-demo-shared';
import { toast } from 'sonner';
import { DataPagination } from '@/components/common/data-pagination';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';

interface RWAAssetHolding {
  assetName: string;
  assetId: string;
  assetType: string;
  chain: string;
  balance: number;
  shares: number;
  frozenShares: number;
  lockedShares: number;
  nav: number;
  annualYield: number;
  status: 'active' | 'frozen';
}

interface WhitelistWalletEntry {
  id: string;
  address: string;
  chain: string;
  investorId: string;
  investorName: string;
  investorType: 'retail' | 'accredited' | 'institutional';
  investorEmail: string;
  status: 'active' | 'frozen' | 'pending' | 'rejected';
  balance: number;
  addedAt: string;
  lastActivity: string;
  holdings: RWAAssetHolding[];
  targetAssetId?: string;
  targetAssetName?: string;
  rejectedReason?: string;
  approvedAt?: string;
  approvedBy?: string;
}

interface AgentWalletConnection {
  address: string;
  method: 'plugin' | 'walletconnect';
  connectedAt: string;
  assetCode: string;
  assetName: string;
}

const CHAIN_CONFIG: Record<string, { color: string; bg: string }> = {
  Ethereum: { color: 'text-blue-700', bg: 'bg-blue-100' },
  Polygon: { color: 'text-purple-700', bg: 'bg-purple-100' },
  Arbitrum: { color: 'text-sky-700', bg: 'bg-sky-100' },
  Optimism: { color: 'text-red-700', bg: 'bg-red-100' },
};

const TYPE_CONFIG: Record<string, { label: string; bg: string; text: string }> = {
  retail: { label: '普通投资者', bg: 'bg-blue-100', text: 'text-blue-700' },
  accredited: { label: '合格投资者', bg: 'bg-amber-100', text: 'text-amber-700' },
  institutional: { label: '机构投资者', bg: 'bg-violet-100', text: 'text-violet-700' },
};

const MOCK_ASSETS = SHARED_WHITELIST_ASSETS;

const MOCK_WALLETS: WhitelistWalletEntry[] = SHARED_ISSUER_WHITELIST_WALLETS;

export default function WhitelistManagementPage() {
  const pathname = usePathname();
  const isLicensedBrokerView = pathname.startsWith('/intermediary/operations');
  const [selectedAsset, setSelectedAsset] = useState<string>('1');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvImported, setCsvImported] = useState(false);
  const [wallets, setWallets] = useState<WhitelistWalletEntry[]>(MOCK_WALLETS);
  const [detailWallet, setDetailWallet] = useState<WhitelistWalletEntry | null>(null);
  const [freezeDialog, setFreezeDialog] = useState<{
    open: boolean;
    wallet: WhitelistWalletEntry | null;
    action: 'freeze' | 'unfreeze';
    holdingIdx?: number;
    amount: string;
    step: 1 | 2 | 3;
  }>({ open: false, wallet: null, action: 'freeze', amount: '', step: 1 });
  const [approveDialog, setApproveDialog] = useState<WhitelistWalletEntry | null>(null);
  const [rejectDialog, setRejectDialog] = useState<WhitelistWalletEntry | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const [showAddWalletDialog, setShowAddWalletDialog] = useState(false);
  const [manualWalletAddress, setManualWalletAddress] = useState('');
  const [manualWalletInvestorName, setManualWalletInvestorName] = useState('');
  const [manualWalletInvestorEmail, setManualWalletInvestorEmail] = useState('');
  const [manualWalletChain, setManualWalletChain] = useState('Ethereum');
  const [agentWalletConnections, setAgentWalletConnections] = useState<Record<string, AgentWalletConnection>>({});
  const [agentWalletDemo, setAgentWalletDemo] = useState<{ open: boolean; method: AgentWalletConnection['method'] }>({ open: false, method: 'plugin' });
  const [walletMethodPicker, setWalletMethodPicker] = useState(false);

  const currentAsset = MOCK_ASSETS.find(a => a.id === selectedAsset);
  const currentAgentConnection = currentAsset ? agentWalletConnections[currentAsset.id] : undefined;
  const previewAgentAddress = currentAsset?.id === '1'
    ? '0x7c7D8e8F9a9B0011223344556677889900AaBbCc'
    : `0x${String(currentAsset?.id || '0').padStart(2, '0')}AA0011223344556677889900AaBbCcDdEeFf`;
  const getQrCellClassName = (idx: number) => {
    const isAnchor = idx === 0 || idx === 4 || idx === 20 || idx === 24;
    const isPattern = (idx + selectedAsset.length) % 3 === 0;
    return `${isAnchor || isPattern ? 'bg-cyan-800' : 'bg-cyan-100'} rounded-sm`;
  };

  const connectAgentWallet = (method: AgentWalletConnection['method']) => {
    if (!currentAsset) return;
    // 模拟券商实际连接的钱包地址：一期原型里以 previewAgentAddress 作为"应连接的备案 Agent 钱包"，
    // 真实环境会从插件/扫码拿到的地址与此备案地址比对。这里模拟 30% 概率连错以便演示错误提示。
    const isCorrectWallet = Math.random() > 0.3;
    const actualAddress = isCorrectWallet
      ? previewAgentAddress
      : `0xWrong${Math.random().toString(16).slice(2, 10).padEnd(8, '0').toUpperCase()}1234567890AbCdEf`;
    if (!isCorrectWallet) {
      toast.error('Agent 钱包连接错误', {
        description: `当前连接的钱包地址（${actualAddress.slice(0, 10)}…${actualAddress.slice(-6)}）与该 RWA 资产备案的 Agent 权限钱包不匹配，请切换至正确钱包后重试。`,
      });
      setAgentWalletDemo((prev) => ({ ...prev, open: false }));
      return;
    }
    const connection: AgentWalletConnection = {
      address: previewAgentAddress,
      method,
      connectedAt: new Date().toLocaleString('zh-CN', { hour12: false }),
      assetCode: currentAsset.code,
      assetName: currentAsset.name,
    };
    setAgentWalletConnections(prev => ({ ...prev, [currentAsset.id]: connection }));
    setAgentWalletDemo({ open: false, method });
    toast.success(method === 'plugin' ? '插件钱包连接成功' : 'WalletConnect 连接成功', {
      description: `${currentAsset.name} 的 Agent 权限钱包已登录，可执行冻结操作。`,
    });
  };

  // Filter wallets by selected asset
  const assetWallets = wallets.filter(w => {
    // Wallet belongs to this asset if any holding matches, or if no holdings yet (pending)
    const hasAssetHolding = w.holdings.some(h => h.assetId === selectedAsset);
    const isPendingForAsset = w.holdings.length === 0 && w.status === 'pending';
    return hasAssetHolding || isPendingForAsset;
  });

  const filteredWallets = assetWallets.filter(w =>
    w.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
    w.investorName.includes(searchQuery)
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedAsset]);

  const paginatedWallets = useMemo(
    () => filteredWallets.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filteredWallets, currentPage],
  );

  const activeCount = assetWallets.filter(w => w.status === 'active').length;
  const frozenCount = assetWallets.filter(w => w.status === 'frozen').length;
  const pendingCount = assetWallets.filter(w => w.status === 'pending').length;
  const rejectedCount = assetWallets.filter(w => w.status === 'rejected').length;
  const totalBalance = assetWallets.reduce((s, w) => s + w.balance, 0);

  const handleFreezeConfirm = () => {
    if (!freezeDialog.wallet) return;
    const isFreeze = freezeDialog.action === 'freeze';
    const holdingIdx = freezeDialog.holdingIdx;
    const amountNum = parseFloat(freezeDialog.amount) || 0;

    if (isLicensedBrokerView && isFreeze && !currentAgentConnection) {
      toast.error('请先连接该 RWA 资产的 Agent 权限钱包', {
        description: '冻结白名单钱包属于链上权限操作，需券商登录当前资产对应的 Agent 钱包后继续。',
      });
      return;
    }

    if (amountNum <= 0) {
      toast.error('请输入有效的代币数量');
      return;
    }

    const applyToHolding = (h: RWAAssetHolding, amt: number): RWAAssetHolding => {
      if (isFreeze) {
        const available = h.shares - h.frozenShares;
        const freezeAmt = Math.min(amt, available);
        const newFrozen = h.frozenShares + freezeAmt;
        return {
          ...h,
          frozenShares: newFrozen,
          status: newFrozen >= h.shares ? 'frozen' : 'active',
        };
      } else {
        const unfreezeAmt = Math.min(amt, h.frozenShares);
        const newFrozen = h.frozenShares - unfreezeAmt;
        return {
          ...h,
          frozenShares: newFrozen,
          status: newFrozen <= 0 ? 'active' : 'frozen',
        };
      }
    };

    setWallets(prev => prev.map(w => {
      if (w.id !== freezeDialog.wallet!.id) return w;
      if (holdingIdx !== undefined) {
        const newHoldings = w.holdings.map((h, i) => i === holdingIdx ? applyToHolding(h, amountNum) : h);
        const allFrozen = newHoldings.every(h => h.status === 'frozen');
        const anyFrozen = newHoldings.some(h => h.frozenShares > 0);
        return {
          ...w,
          holdings: newHoldings,
          status: allFrozen ? 'frozen' as const : anyFrozen ? 'active' as const : w.status,
        };
      }
      // Apply to all holdings proportionally or fully
      const newHoldings = w.holdings.map(h => applyToHolding(h, amountNum));
      const allFrozen = newHoldings.every(h => h.status === 'frozen');
      const anyFrozen = newHoldings.some(h => h.frozenShares > 0);
      return {
        ...w,
        holdings: newHoldings,
        status: allFrozen ? 'frozen' as const : anyFrozen ? 'active' as const : w.status,
      };
    }));

    const targetName = holdingIdx !== undefined
      ? freezeDialog.wallet.holdings[holdingIdx]?.assetName || '指定资产'
      : '全部资产';

    setFreezeDialog({ open: false, wallet: null, action: 'freeze', amount: '', step: 1 });
    toast.success(isFreeze ? '资产冻结成功' : '资产解冻成功', {
      description: `${targetName} · 数量: ${amountNum.toLocaleString()} 份`,
    });
  };

  const handleApproveWallet = () => {
    if (!approveDialog) return;
    setWallets(prev => prev.map(w => {
      if (w.id !== approveDialog.id) return w;
      return {
        ...w,
        status: 'active' as const,
        approvedAt: new Date().toISOString().split('T')[0],
        approvedBy: isLicensedBrokerView ? '当前持牌券商' : '当前发行方',
        lastActivity: new Date().toISOString().split('T')[0],
      };
    }));
    setApproveDialog(null);
    toast.success('白名单申请已通过', {
      description: `${approveDialog.investorName} 的钱包已可参与当前 RWA 项目交易。`,
    });
  };

  const handleRejectWallet = () => {
    if (!rejectDialog) return;
    if (!rejectReason.trim()) {
      toast.error('请先填写拒绝原因');
      return;
    }
    setWallets(prev => prev.map(w => {
      if (w.id !== rejectDialog.id) return w;
      return {
        ...w,
        status: 'rejected' as const,
        rejectedReason: rejectReason.trim(),
        lastActivity: new Date().toISOString().split('T')[0],
      };
    }));
    toast.success('白名单申请已拒绝', {
      description: '拒绝原因已记录，投资者可根据提示重新提交。',
    });
    setRejectDialog(null);
    setRejectReason('');
  };

  const resetManualWalletForm = () => {
    setManualWalletAddress('');
    setManualWalletInvestorName('');
    setManualWalletInvestorEmail('');
    setManualWalletChain('Ethereum');
  };

  const handleAddWallet = () => {
    const walletAddress = manualWalletAddress.trim();
    const investorName = manualWalletInvestorName.trim();
    const investorEmail = manualWalletInvestorEmail.trim();
    const currentDate = new Date().toISOString().split('T')[0];

    if (!walletAddress) {
      toast.error('请填写钱包地址');
      return;
    }
    if (!/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
      toast.error('钱包地址格式不正确', {
        description: '请输入 0x 开头的 42 位 EVM 钱包地址。',
      });
      return;
    }
    if (!investorName) {
      toast.error('请填写投资者姓名');
      return;
    }
    if (!investorEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(investorEmail)) {
      toast.error('请填写有效的投资者邮箱');
      return;
    }
    if (wallets.some((wallet) => wallet.address.toLowerCase() === walletAddress.toLowerCase())) {
      toast.error('该钱包地址已存在');
      return;
    }

    setWallets(prev => [
      {
        id: `manual_${Date.now()}`,
        address: walletAddress,
        chain: manualWalletChain,
        investorId: `INV-${Date.now().toString().slice(-6)}`,
        investorName,
        investorType: 'retail',
        investorEmail,
        status: 'pending',
        balance: 0,
        addedAt: currentDate,
        lastActivity: currentDate,
        holdings: [],
        targetAssetId: selectedAsset,
        targetAssetName: currentAsset?.name,
      },
      ...prev,
    ]);

    setShowAddWalletDialog(false);
    resetManualWalletForm();
    toast.success('白名单钱包已添加', {
      description: isLicensedBrokerView
        ? '已生成待审核记录，持牌券商可继续在列表中查看并处理。'
        : '已生成待审核记录，发行方可继续在列表中查看并处理。',
    });
  };

  const handleBatchImport = () => {
    const lines = csvText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      toast.error('请先粘贴钱包地址');
      return;
    }

    const validAddresses = lines.filter((line) => /^0x[a-fA-F0-9]{40}$/.test(line));
    if (validAddresses.length === 0) {
      toast.error('未识别到有效的钱包地址', {
        description: '请按一行一个地址的格式粘贴 0x 开头的地址。',
      });
      return;
    }

    setCsvImported(true);
    toast.success('批量地址已导入', {
      description: `已识别 ${validAddresses.length} 个有效钱包地址，可继续用于审核。`,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">白名单管理</h1>
          {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
        </div>
        <p className="text-muted-foreground mt-1">
          {isLicensedBrokerView
            ? '管理持牌券商负责运营的 RWA 项目白名单钱包，查看持仓、冻结/解冻与审核状态。'
            : '该能力已转由持牌券商负责，发行方仅查看项目协作与审核状态。'}
        </p>
      </div>

      {!isLicensedBrokerView && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="font-medium text-amber-900">发行方侧已不再维护白名单</p>
              <p className="mt-1 text-sm text-amber-800">
白名单钱包、冻结解冻和投资者准入运营已统一由持牌券商后台处理；发行方请在资产管理中查看资料完成情况与审核状态。
              </p>
            </div>
            <Button asChild className="bg-amber-600 hover:bg-amber-700">
<a href="/issuer/assets">查看资产审核进度</a>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Asset Selector */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              <span className="font-medium">选择资产：</span>
              {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
            </div>
            <Select value={selectedAsset} onValueChange={setSelectedAsset}>
              <SelectTrigger className="w-[320px]">
                <SelectValue placeholder="选择 RWA 资产" />
              </SelectTrigger>
              <SelectContent>
                {MOCK_ASSETS.map(asset => (
                  <SelectItem key={asset.id} value={asset.id}>
                    {asset.name} ({asset.chain})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {currentAsset && (
              <Badge variant="outline" className="font-mono">{currentAsset.code}</Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {isLicensedBrokerView && currentAsset && (
        <Card className="border-cyan-200 bg-cyan-50/60">
          <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-100">
                <Wallet className="h-5 w-5 text-cyan-700" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-cyan-950">Agent 钱包连接状态</p>
                  <PhaseGoalBadge>一期</PhaseGoalBadge>
                  <Badge className={currentAgentConnection ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}>
                    {currentAgentConnection ? '已连接' : '未连接'}
                  </Badge>
                </div>
                {currentAgentConnection ? (
                  <div className="mt-1 space-y-1 text-sm text-cyan-800">
                    <p>当前资产：{currentAgentConnection.assetName} ({currentAgentConnection.assetCode})</p>
                    <p className="break-all">连接钱包：<span className="font-mono">{currentAgentConnection.address}</span></p>
                    <p>连接方式：{currentAgentConnection.method === 'plugin' ? '插件钱包' : 'WalletConnect'} · 登录时间：{currentAgentConnection.connectedAt}</p>
                  </div>
                ) : (
                  <div className="mt-1 space-y-2 text-sm text-cyan-800">
                    <p>冻结白名单钱包前，券商需登录该 RWA 资产对应的 Agent 权限钱包。请勿连接成其他钱包（如投资者钱包、募资钱包、Owner 钱包等），否则将无法通过链上权限校验。</p>
                    <div className="rounded-md border border-cyan-200 bg-white px-3 py-2">
                      <p className="text-xs text-cyan-700">本资产应连接的 Agent 权限钱包地址</p>
                      <p className="mt-1 break-all font-mono text-xs text-cyan-950">{previewAgentAddress}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" className="bg-cyan-700 hover:bg-cyan-800" onClick={() => setWalletMethodPicker(true)}>
                <PlugZap className="mr-2 h-4 w-4" />
                连接钱包
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Wallet className="h-5 w-5 text-primary" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-muted-foreground">白名单钱包总数</p>
                  {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
                </div>
                <p className="text-xl font-bold">{assetWallets.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-muted-foreground">活跃</p>
                  {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
                </div>
                <p className="text-xl font-bold text-green-600">{activeCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-muted-foreground">待审核</p>
                  {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
                </div>
                <p className="text-xl font-bold text-amber-600">{pendingCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-red-500/10 flex items-center justify-center">
                <XCircle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-muted-foreground">已冻结/已拒绝</p>
                  {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
                </div>
                <p className="text-xl font-bold text-red-600">{frozenCount}/{rejectedCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-muted-foreground">持仓总额</p>
                  {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
                </div>
                <p className="text-xl font-bold">${totalBalance >= 1000000 ? `${(totalBalance / 1000000).toFixed(1)}M` : totalBalance.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Wallet List */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-lg">白名单钱包列表</CardTitle>
                {isLicensedBrokerView && <PhaseGoalBadge>一期</PhaseGoalBadge>}
              </div>
              <CardDescription>{currentAsset?.name} - {currentAsset?.chain}</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="搜索钱包或投资者..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 w-[220px]"
                />
              </div>
              <Button size="sm" className="gap-1" onClick={() => setShowAddWalletDialog(true)}>
                <Plus className="h-4 w-4" /> 添加钱包
              </Button>
              <Button size="sm" variant="outline" className="gap-1" onClick={() => setShowCsvModal(true)}>
                <Upload className="h-4 w-4" /> 批量导入
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>钱包地址</TableHead>
                <TableHead>链</TableHead>
                <TableHead>投资者</TableHead>
                <TableHead>类型</TableHead>
                <TableHead>持仓金额</TableHead>
                <TableHead>持有RWA资产</TableHead>
                <TableHead>状态</TableHead>
                <TableHead>加入日期</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredWallets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    暂无白名单钱包
                  </TableCell>
                </TableRow>
              ) : (
                paginatedWallets.map((wallet) => {
                  const chainConf = CHAIN_CONFIG[wallet.chain] || { color: 'text-gray-700', bg: 'bg-gray-100' };
                  const typeConf = TYPE_CONFIG[wallet.investorType] || { label: '未知', bg: 'bg-gray-100', text: 'text-gray-700' };
                  return (
                    <TableRow key={wallet.id}>
                      <TableCell>
                        <span className="font-mono text-xs">{wallet.address.substring(0, 10)}...{wallet.address.substring(wallet.address.length - 6)}</span>
                      </TableCell>
                      <TableCell>
                        <Badge className={`${chainConf.bg} ${chainConf.color} text-xs`}>{wallet.chain}</Badge>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-sm">{wallet.investorName}</p>
                          <p className="text-xs text-muted-foreground">{wallet.investorEmail}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={`${typeConf.bg} ${typeConf.text} text-xs`}>{typeConf.label}</Badge>
                      </TableCell>
                      <TableCell className="font-semibold">
                        ${wallet.balance >= 1000000 ? `${(wallet.balance / 1000000).toFixed(1)}M` : wallet.balance.toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {wallet.holdings.map((h, i) => (
                            <Badge key={i} variant="outline" className="text-xs">{h.assetName.length > 6 ? h.assetName.substring(0, 6) + '...' : h.assetName}</Badge>
                          ))}
                          {wallet.holdings.length === 0 && <span className="text-xs text-muted-foreground">-</span>}
                        </div>
                      </TableCell>
                      <TableCell>
                        {wallet.status === 'active' && <Badge className="bg-green-100 text-green-700 text-xs">活跃</Badge>}
                        {wallet.status === 'frozen' && <Badge className="bg-red-100 text-red-700 text-xs"><Snowflake className="h-3 w-3 mr-1" />已冻结</Badge>}
                        {wallet.status === 'pending' && <Badge className="bg-amber-100 text-amber-700 text-xs">待审核</Badge>}
                        {wallet.status === 'rejected' && <Badge className="bg-red-100 text-red-700 text-xs">已拒绝</Badge>}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">{wallet.addedAt}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center gap-1">
                          <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => setDetailWallet(wallet)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                          {wallet.status === 'active' && (
                            <Button size="sm" variant="ghost" className="h-8 px-2 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => {
                              setFreezeDialog({ open: true, wallet, action: 'freeze', amount: '', step: 1 });
                            }}>
                              <Snowflake className="h-4 w-4" />
                            </Button>
                          )}
                          {wallet.status === 'frozen' && (
                            <Button size="sm" variant="ghost" className="h-8 px-2 text-green-600 hover:text-green-700 hover:bg-green-50" onClick={() => {
                              setFreezeDialog({ open: true, wallet, action: 'unfreeze', amount: '', step: 1 });
                            }}>
                              <Flame className="h-4 w-4" />
                            </Button>
                          )}
                          {wallet.status === 'pending' && (
                            <>
                              <Button size="sm" variant="ghost" className="h-8 px-2 text-green-600 hover:text-green-700 hover:bg-green-50" onClick={() => setApproveDialog(wallet)} title="通过审核">
                                <CheckCircle2 className="h-4 w-4" />
                              </Button>
                              <Button size="sm" variant="ghost" className="h-8 px-2 text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => { setRejectDialog(wallet); setRejectReason(''); }} title="拒绝申请">
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
          <DataPagination
            currentPage={currentPage}
            pageSize={pageSize}
            totalItems={filteredWallets.length}
            onPageChange={setCurrentPage}
          />
        </CardContent>
      </Card>

      {/* Info Box */}
      <Card className="border-amber-200 bg-amber-50/50">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-amber-800">白名单管理说明</p>
              <ul className="mt-1 text-amber-700 space-y-1">
                <li>- 冻结投资者时，该投资者名下的所有白名单钱包都会被冻结</li>
                <li>- 解冻投资者时，该投资者名下的所有白名单钱包都会被解冻</li>
                <li>- 可以冻结指定白名单钱包中的某个RWA资产持仓</li>
                <li>- 已验证的白名单钱包不可删除，仅可冻结/解冻</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog open={!!detailWallet} onOpenChange={(open) => { if (!open) setDetailWallet(null); }}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>白名单钱包详情</DialogTitle>
            <DialogDescription>查看钱包信息、持仓情况，可对单个RWA资产冻结/解冻</DialogDescription>
          </DialogHeader>
          {detailWallet && (
            <div className="space-y-6">
              {/* Wallet Info */}
              <div>
                <h4 className="text-sm font-semibold text-gray-500 mb-3">钱包信息</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div><p className="text-xs text-gray-400">钱包地址</p><p className="font-mono text-sm font-medium break-all">{detailWallet.address}</p></div>
                  <div><p className="text-xs text-gray-400">链</p><Badge className={`${(CHAIN_CONFIG[detailWallet.chain] || {}).bg} ${(CHAIN_CONFIG[detailWallet.chain] || {}).color}`}>{detailWallet.chain}</Badge></div>
                  <div><p className="text-xs text-gray-400">状态</p>
                    {detailWallet.status === 'active' && <Badge className="bg-green-100 text-green-700">活跃</Badge>}
                    {detailWallet.status === 'frozen' && <Badge className="bg-red-100 text-red-700"><Snowflake className="h-3 w-3 mr-1" />已冻结</Badge>}
                    {detailWallet.status === 'pending' && <Badge className="bg-amber-100 text-amber-700">待审核</Badge>}
                  </div>
                  <div><p className="text-xs text-gray-400">加入日期</p><p className="font-medium text-sm">{detailWallet.addedAt}</p></div>
                  {detailWallet.approvedAt && <div><p className="text-xs text-gray-400">审核通过日期</p><p className="font-medium text-sm">{detailWallet.approvedAt}</p></div>}
                  {detailWallet.approvedBy && <div><p className="text-xs text-gray-400">审核人</p><p className="font-medium text-sm">{detailWallet.approvedBy}</p></div>}
                </div>
                {detailWallet.targetAssetName && detailWallet.status === 'pending' && (
                  <div className="mt-3 bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                    <span className="text-sm text-amber-700">投资者申请加入白名单: <span className="font-semibold">{detailWallet.targetAssetName}</span></span>
                  </div>
                )}
                {detailWallet.rejectedReason && detailWallet.status === 'rejected' && (
                  <div className="mt-3 bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2">
                    <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                    <span className="text-sm text-red-700">拒绝原因: <span className="font-medium">{detailWallet.rejectedReason}</span></span>
                  </div>
                )}
              </div>
              <Separator />
              {/* Investor Info */}
              <div>
                <h4 className="text-sm font-semibold text-gray-500 mb-3">投资者信息</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div><p className="text-xs text-gray-400">姓名</p><p className="font-medium">{detailWallet.investorName}</p></div>
                  <div><p className="text-xs text-gray-400">邮箱</p><p className="font-medium">{detailWallet.investorEmail}</p></div>
                  <div><p className="text-xs text-gray-400">投资者类型</p><Badge className={`${(TYPE_CONFIG[detailWallet.investorType] || {}).bg} ${(TYPE_CONFIG[detailWallet.investorType] || {}).text}`}>{(TYPE_CONFIG[detailWallet.investorType] || {}).label}</Badge></div>
                  <div><p className="text-xs text-gray-400">投资者ID</p><p className="font-mono text-sm">{detailWallet.investorId}</p></div>
                </div>
              </div>
              <Separator />
              {/* RWA Asset Holdings with per-asset freeze */}
              <div>
                <h4 className="text-sm font-semibold text-gray-500 mb-3">RWA 资产持仓</h4>
                {detailWallet.holdings.length > 0 ? (
                  <div className="space-y-3">
                    {detailWallet.holdings.map((holding, idx) => (
                      <div key={idx} className={`p-4 rounded-lg border ${holding.status === 'frozen' ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-white'}`}>
                        <div className="flex items-start justify-between">
                          <div className="space-y-2 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">{holding.assetName}</span>
                              <Badge variant="outline" className="text-xs">{holding.assetType}</Badge>
                              {holding.status === 'frozen' && <Badge className="bg-red-100 text-red-700 text-xs"><Snowflake className="h-3 w-3 mr-1" />已冻结</Badge>}
                            </div>
                            <div className="grid grid-cols-4 gap-3 text-sm">
                              <div><p className="text-xs text-gray-400">链</p><Badge className={`${(CHAIN_CONFIG[holding.chain] || {}).bg} ${(CHAIN_CONFIG[holding.chain] || {}).color} text-xs`}>{holding.chain}</Badge></div>
                              <div><p className="text-xs text-gray-400">持有份额</p><p className="font-medium">{holding.shares.toLocaleString()}</p></div>
                              <div><p className="text-xs text-gray-400">当前NAV</p><p className="font-medium">${holding.nav.toFixed(3)}</p></div>
                              <div><p className="text-xs text-gray-400">年化收益率</p><p className="font-medium text-green-600">{holding.annualYield}%</p></div>
                            </div>
                            <div className="grid grid-cols-3 gap-3 text-sm">
                              <div><p className="text-xs text-gray-400">可用份额</p><p className="font-medium">{(holding.shares - holding.frozenShares - holding.lockedShares).toLocaleString()}</p></div>
                              <div><p className="text-xs text-gray-400">已冻结</p><p className="font-medium text-red-500">{holding.frozenShares.toLocaleString()}</p></div>
                              <div><p className="text-xs text-gray-400">已锁仓</p><p className="font-medium text-amber-500">{holding.lockedShares.toLocaleString()}</p></div>
                            </div>
                          </div>
                          <div className="text-right ml-4">
                            <p className="text-xs text-gray-400">持仓市值</p>
                            <p className="text-lg font-bold">${holding.balance.toLocaleString()}</p>
                            <div className="mt-2 flex flex-col gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-red-600 hover:text-red-700 text-xs h-7"
                                disabled={holding.shares - holding.frozenShares <= 0}
                                onClick={() => {
                                  setFreezeDialog({ open: true, wallet: detailWallet, action: 'freeze', holdingIdx: idx, amount: '', step: 1 });
                                  setDetailWallet(null);
                                }}
                              >
                                <Snowflake className="h-3 w-3 mr-1" />冻结
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-green-600 hover:text-green-700 text-xs h-7"
                                disabled={holding.frozenShares <= 0}
                                onClick={() => {
                                  setFreezeDialog({ open: true, wallet: detailWallet, action: 'unfreeze', holdingIdx: idx, amount: '', step: 1 });
                                  setDetailWallet(null);
                                }}
                              >
                                <Flame className="h-3 w-3 mr-1" />解冻
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                    <div className="bg-blue-50 p-3 rounded-lg text-sm text-blue-700">
                      <span className="font-medium">总持仓市值: ${detailWallet.holdings.reduce((s, h) => s + h.balance, 0).toLocaleString()}</span>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6 text-gray-400">
                    {detailWallet.status === 'pending' ? '待审核通过后显示持仓信息' : '暂无持仓数据'}
                  </div>
                )}
              </div>
              {/* Pending wallet actions */}
              {detailWallet.status === 'pending' && (
                <div className="pt-4 border-t">
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                      <span className="text-sm font-medium text-amber-700">待审核申请</span>
                    </div>
                    <p className="text-sm text-amber-600">投资者 <span className="font-semibold">{detailWallet.investorName}</span> 申请将钱包加入 <span className="font-semibold">{detailWallet.targetAssetName || '当前RWA项目'}</span> 的白名单。审核通过后，该钱包将可参与此RWA资产的申购交易。</p>
                  </div>
                  <div className="flex gap-3">
                    <Button className="flex-1 bg-green-600 hover:bg-green-700" onClick={() => { setApproveDialog(detailWallet); setDetailWallet(null); }}>
                      <CheckCircle2 className="h-4 w-4 mr-2" />通过审核
                    </Button>
                    <Button variant="destructive" className="flex-1" onClick={() => { setRejectDialog(detailWallet); setRejectReason(''); setDetailWallet(null); }}>
                      <XCircle className="h-4 w-4 mr-2" />拒绝申请
                    </Button>
                  </div>
                </div>
              )}
              {/* Rejected wallet re-submit */}
              {detailWallet.status === 'rejected' && (
                <div className="pt-4 border-t">
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <XCircle className="h-4 w-4 text-red-500" />
                      <span className="text-sm font-medium text-red-700">已拒绝</span>
                    </div>
                    <p className="text-sm text-red-600">拒绝原因: {detailWallet.rejectedReason || '未填写'}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Approve Confirmation Dialog */}
      <Dialog open={showAddWalletDialog} onOpenChange={(open) => { setShowAddWalletDialog(open); if (!open) resetManualWalletForm(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>新增白名单钱包</DialogTitle>
            <DialogDescription>为当前 RWA 项目录入一个新的待审核钱包地址。</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">钱包地址</label>
              <Input
                value={manualWalletAddress}
                onChange={(event) => setManualWalletAddress(event.target.value)}
                placeholder="0x 开头的 42 位钱包地址"
                className="font-mono"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">投资者姓名</label>
                <Input
                  value={manualWalletInvestorName}
                  onChange={(event) => setManualWalletInvestorName(event.target.value)}
                  placeholder="请输入投资者姓名"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">投资者邮箱</label>
                <Input
                  value={manualWalletInvestorEmail}
                  onChange={(event) => setManualWalletInvestorEmail(event.target.value)}
                  placeholder="name@example.com"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">所属公链</label>
              <Select value={manualWalletChain} onValueChange={setManualWalletChain}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(CHAIN_CONFIG).map((chain) => (
                    <SelectItem key={chain} value={chain}>{chain}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowAddWalletDialog(false); resetManualWalletForm(); }}>取消</Button>
            <Button onClick={handleAddWallet}>
              <Plus className="mr-2 h-4 w-4" />
              确认添加
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve Confirmation Dialog */}
      <Dialog open={!!approveDialog} onOpenChange={(open) => { if (!open) setApproveDialog(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>审核通过 - 添加白名单钱包</DialogTitle>
            <DialogDescription>确认通过该钱包的白名单申请</DialogDescription>
          </DialogHeader>
          {approveDialog && (
            <div className="space-y-4">
              <div className="bg-gray-50 p-3 rounded-lg text-sm space-y-1">
                <p>钱包地址: <span className="font-mono">{approveDialog.address.slice(0, 10)}...{approveDialog.address.slice(-6)}</span></p>
                <p>链: {approveDialog.chain}</p>
                <p>投资者: {approveDialog.investorName} ({approveDialog.investorEmail})</p>
                <p>申请加入: <span className="font-semibold">{approveDialog.targetAssetName || '当前RWA项目'}</span></p>
              </div>
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-green-500 mt-0.5 shrink-0" />
                <div className="text-sm text-green-700">
                  <p className="font-medium">审核通过后</p>
                  <p className="mt-1">该钱包将被添加到对应RWA项目的白名单中，投资者可通过此钱包参与申购、赎回等交易操作。</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveDialog(null)}>取消</Button>
            <Button className="bg-green-600 hover:bg-green-700" onClick={handleApproveWallet}>
              <CheckCircle2 className="h-4 w-4 mr-2" />确认通过
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Confirmation Dialog */}
      <Dialog open={!!rejectDialog} onOpenChange={(open) => { if (!open) { setRejectDialog(null); setRejectReason(''); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>拒绝白名单申请</DialogTitle>
            <DialogDescription>拒绝该钱包的白名单申请，需填写拒绝原因</DialogDescription>
          </DialogHeader>
          {rejectDialog && (
            <div className="space-y-4">
              <div className="bg-gray-50 p-3 rounded-lg text-sm space-y-1">
                <p>钱包地址: <span className="font-mono">{rejectDialog.address.slice(0, 10)}...{rejectDialog.address.slice(-6)}</span></p>
                <p>投资者: {rejectDialog.investorName}</p>
                <p>申请加入: <span className="font-semibold">{rejectDialog.targetAssetName || '当前RWA项目'}</span></p>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">拒绝原因 <span className="text-red-500">*</span></label>
                <textarea
                  className="w-full min-h-[100px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="请填写拒绝原因，投资者将看到此信息..."
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                />
              </div>
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
                <XCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
                <div className="text-sm text-red-700">
                  <p className="font-medium">拒绝后</p>
                  <p className="mt-1">投资者将收到拒绝通知和原因，可修改后重新提交申请。</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRejectDialog(null); setRejectReason(''); }}>取消</Button>
            <Button variant="destructive" onClick={handleRejectWallet}>
              <XCircle className="h-4 w-4 mr-2" />确认拒绝
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Agent Wallet Method Picker Dialog */}
      <Dialog open={walletMethodPicker} onOpenChange={setWalletMethodPicker}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>连接 Agent 权限钱包</DialogTitle>
            <DialogDescription>
              请选择连接方式。连接前请确认登录的是当前 RWA 资产备案的 Agent 权限钱包，勿连接成其他钱包。
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <button
              type="button"
              onClick={() => {
                setWalletMethodPicker(false);
                setTimeout(() => setAgentWalletDemo({ open: true, method: 'plugin' }), 0);
              }}
              className="flex items-start gap-3 rounded-lg border border-cyan-200 bg-cyan-50/60 p-4 text-left transition hover:border-cyan-400 hover:bg-cyan-50"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm">
                <PlugZap className="h-5 w-5 text-cyan-700" />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-cyan-950">插件钱包</p>
                <p className="mt-1 text-xs text-cyan-800">通过浏览器插件钱包登录，自动切换至 {currentAsset?.chain || '当前资产'} 网络并校验 Agent 权限钱包地址。</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setWalletMethodPicker(false);
                setTimeout(() => setAgentWalletDemo({ open: true, method: 'walletconnect' }), 0);
              }}
              className="flex items-start gap-3 rounded-lg border border-cyan-200 bg-white p-4 text-left transition hover:border-cyan-400 hover:bg-cyan-50"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-50 shadow-sm">
                <QrCode className="h-5 w-5 text-cyan-700" />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-cyan-950">WalletConnect</p>
                <p className="mt-1 text-xs text-cyan-800">移动端钱包扫码连接，选择 Agent 钱包地址并完成签名授权。</p>
              </div>
            </button>
          </div>
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            <p className="font-medium">防错提示</p>
            <p className="mt-1">若连接成投资者钱包、募资钱包、Owner 权限钱包等其他地址，系统将提示"Agent 钱包连接错误"并阻止后续冻结操作，需切换至正确钱包后重新连接。</p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Agent Wallet Demo Dialog */}
      <Dialog open={agentWalletDemo.open} onOpenChange={(open) => setAgentWalletDemo((prev) => ({ ...prev, open }))}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{agentWalletDemo.method === 'plugin' ? '连接插件钱包' : 'WalletConnect 授权'}</DialogTitle>
            <DialogDescription>
              登录当前 RWA 资产的 Agent 权限钱包，用于冻结白名单钱包前的链上权限校验。
            </DialogDescription>
          </DialogHeader>
          {currentAsset && (
            <div className="space-y-4">
              <div className="rounded-lg border bg-slate-50 p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm">
                    {agentWalletDemo.method === 'plugin' ? (
                      <PlugZap className="h-5 w-5 text-cyan-700" />
                    ) : (
                      <QrCode className="h-5 w-5 text-cyan-700" />
                    )}
                  </div>
                  <div className="min-w-0 text-sm">
                    <p className="font-medium text-slate-950">
                      {agentWalletDemo.method === 'plugin' ? 'Starrysea Agent Wallet' : 'WalletConnect Session'}
                    </p>
                    <p className="mt-1 text-slate-600">资产：{currentAsset.name} ({currentAsset.code})</p>
                    <div className="mt-2 rounded-md border border-cyan-200 bg-cyan-50 px-2 py-1.5">
                      <p className="text-[11px] text-cyan-700">应连接的 Agent 权限钱包地址</p>
                      <p className="mt-0.5 break-all font-mono text-xs text-cyan-950">{previewAgentAddress}</p>
                    </div>
                  </div>
                </div>
              </div>

              {agentWalletDemo.method === 'plugin' ? (
                <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-4">
                  <div className="space-y-3 text-sm text-cyan-900">
                    <div className="flex items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-700 text-xs font-semibold text-white">1</span>
                      <span>检测到浏览器插件钱包，并切换至 {currentAsset.chain} 网络。</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-700 text-xs font-semibold text-white">2</span>
                      <span>校验该地址是否为当前项目备案的 Agent 权限钱包。</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-700 text-xs font-semibold text-white">3</span>
                      <span>签名授权：WhitelistFreezePermission。</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
                  <div className="flex aspect-square items-center justify-center rounded-lg border border-cyan-200 bg-white p-3">
                    <div className="grid h-full w-full grid-cols-5 grid-rows-5 gap-1">
                      {Array.from({ length: 25 }).map((_, idx) => (
                        <span
                          key={idx}
                          className={getQrCellClassName(idx)}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-4 text-sm text-cyan-900">
                    <p className="font-medium">扫码或复制会话连接</p>
                    <p className="mt-2 text-cyan-800">请在移动端钱包扫码后，选择 Agent 钱包地址并确认签名授权。</p>
                    <p className="mt-3 break-all rounded-md bg-white px-2 py-1 font-mono text-xs text-cyan-800">
                      wc:starrysea-agent-{currentAsset.code.toLowerCase()}@2
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                  连接成功后，后台将记录钱包地址、连接方式、登录时间和当前 RWA 资产，用于后续冻结操作审计展示。
                </div>
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <p className="font-medium">防错提示</p>
                  <p className="mt-1">请确认连接的正是上方 Agent 权限钱包地址。若连接成投资者钱包、募资钱包、Owner 权限钱包等其他地址，系统将提示"Agent 钱包连接错误"并阻止后续冻结操作，需切换至正确钱包后重新连接。</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAgentWalletDemo((prev) => ({ ...prev, open: false }))}>取消</Button>
            <Button className="bg-cyan-700 hover:bg-cyan-800" onClick={() => connectAgentWallet(agentWalletDemo.method)}>
              <CheckCircle2 className="mr-2 h-4 w-4" />
              确认连接
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Freeze/Unfreeze Multi-Step Dialog */}
      <Dialog open={freezeDialog.open} onOpenChange={(open) => { if (!open) setFreezeDialog({ open: false, wallet: null, action: 'freeze', amount: '', step: 1 }); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {freezeDialog.step === 1 && (freezeDialog.action === 'freeze' ? '输入冻结数量' : '输入解冻数量')}
              {freezeDialog.step === 2 && '连接 Agent 权限钱包'}
              {freezeDialog.step === 3 && (freezeDialog.action === 'freeze' ? '确认冻结并签名' : '确认解冻并签名')}
            </DialogTitle>
          </DialogHeader>

          {/* Step 1: Input Amount */}
          {freezeDialog.step === 1 && freezeDialog.wallet && (
            <div className="space-y-4">
              <div className="bg-gray-50 p-3 rounded-lg text-sm space-y-1">
                <p>钱包: <span className="font-mono">{freezeDialog.wallet.address.slice(0, 10)}...{freezeDialog.wallet.address.slice(-6)}</span></p>
                <p>投资者: {freezeDialog.wallet.investorName}</p>
                {freezeDialog.holdingIdx !== undefined && freezeDialog.wallet.holdings[freezeDialog.holdingIdx] && (
                  <p>资产: {freezeDialog.wallet.holdings[freezeDialog.holdingIdx].assetName}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label>
                  {freezeDialog.action === 'freeze' ? '冻结数量（份）' : '解冻数量（份）'}
                </Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min={0.01}
                    step={0.01}
                    placeholder="请输入数量"
                    value={freezeDialog.amount}
                    onChange={(e) => setFreezeDialog(prev => ({ ...prev, amount: e.target.value }))}
                    className="flex-1"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const holding = freezeDialog.holdingIdx !== undefined
                        ? freezeDialog.wallet?.holdings[freezeDialog.holdingIdx]
                        : null;
                      const maxAmount = freezeDialog.action === 'freeze'
                        ? (holding ? (holding.shares - (holding.frozenShares || 0) - (holding.lockedShares || 0)) : freezeDialog.wallet?.holdings.reduce((s, h) => s + (h.shares - (h.frozenShares || 0) - (h.lockedShares || 0)), 0) || 0)
                        : (holding ? (holding.frozenShares || 0) : freezeDialog.wallet?.holdings.reduce((s, h) => s + (h.frozenShares || 0), 0) || 0);
                      setFreezeDialog(prev => ({ ...prev, amount: String(maxAmount) }));
                    }}
                  >
                    全部
                  </Button>
                </div>
                {freezeDialog.holdingIdx !== undefined && freezeDialog.wallet?.holdings[freezeDialog.holdingIdx] && (
                  <p className="text-xs text-gray-500">
                    {freezeDialog.action === 'freeze'
                      ? `可冻结: ${(freezeDialog.wallet.holdings[freezeDialog.holdingIdx].shares - freezeDialog.wallet.holdings[freezeDialog.holdingIdx].frozenShares - freezeDialog.wallet.holdings[freezeDialog.holdingIdx].lockedShares).toLocaleString()} 份 (已锁仓 ${freezeDialog.wallet.holdings[freezeDialog.holdingIdx].lockedShares.toLocaleString()} 份不可冻结)`
                      : `可解冻: ${freezeDialog.wallet.holdings[freezeDialog.holdingIdx].frozenShares.toLocaleString()} 份`
                    }
                  </p>
                )}
              </div>

              {freezeDialog.action === 'freeze' && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                  <p className="text-xs text-amber-700">冻结后该部分资产将无法进行申购、赎回操作。</p>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Connect Wallet */}
          {freezeDialog.step === 2 && (
            <div className="space-y-4">
              <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-4">
                <p className="text-sm font-medium text-cyan-950 mb-2">需连接 Agent 权限钱包</p>
                {currentAgentConnection ? (
                  <div className="text-sm text-cyan-800 space-y-1">
                    <p>当前资产：{currentAgentConnection.assetName}</p>
                    <p className="break-all">已连接：<span className="font-mono">{currentAgentConnection.address}</span></p>
                    <p>方式：{currentAgentConnection.method === 'plugin' ? '插件钱包' : 'WalletConnect'}</p>
                  </div>
                ) : (
                  <p className="text-sm text-cyan-800">请先用插件钱包或 WalletConnect 登录 Agent 钱包。</p>
                )}
              </div>
              <div className="flex gap-2">
                <Button className="bg-cyan-700 hover:bg-cyan-800 flex-1" onClick={() => setAgentWalletDemo({ open: true, method: 'plugin' })}>
                  <PlugZap className="mr-2 h-4 w-4" />插件钱包
                </Button>
                <Button variant="outline" className="border-cyan-300 text-cyan-800 hover:bg-cyan-100 flex-1" onClick={() => setAgentWalletDemo({ open: true, method: 'walletconnect' })}>
                  <QrCode className="mr-2 h-4 w-4" />WalletConnect
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Confirm & Sign */}
          {freezeDialog.step === 3 && freezeDialog.wallet && (
            <div className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-lg space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">操作类型</span>
                  <span className={freezeDialog.action === 'freeze' ? 'text-red-600 font-medium' : 'text-green-600 font-medium'}>
                    {freezeDialog.action === 'freeze' ? '冻结' : '解冻'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">钱包地址</span>
                  <span className="font-mono">{freezeDialog.wallet.address.slice(0, 10)}...{freezeDialog.wallet.address.slice(-6)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">投资者</span>
                  <span>{freezeDialog.wallet.investorName}</span>
                </div>
                {freezeDialog.holdingIdx !== undefined && freezeDialog.wallet.holdings[freezeDialog.holdingIdx] && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">目标资产</span>
                    <span>{freezeDialog.wallet.holdings[freezeDialog.holdingIdx].assetName}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-500">数量</span>
                  <span className="font-medium">{freezeDialog.amount} 份</span>
                </div>
                {currentAgentConnection && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">签名钱包</span>
                    <span className="font-mono text-xs">{currentAgentConnection.address.slice(0, 10)}...{currentAgentConnection.address.slice(-6)}</span>
                  </div>
                )}
              </div>

              {freezeDialog.action === 'freeze' && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                  <p className="text-xs text-amber-700">确认后将通过链上交易冻结指定数量的资产份额，该操作需要 Agent 钱包签名确认。</p>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            {freezeDialog.step === 1 && (
              <>
                <Button variant="outline" onClick={() => setFreezeDialog({ open: false, wallet: null, action: 'freeze', amount: '', step: 1 })}>取消</Button>
                <Button
                  onClick={() => {
                    const amt = parseFloat(freezeDialog.amount);
                    if (!amt || amt <= 0) {
                      toast.error('请输入有效的数量');
                      return;
                    }
                    if (isLicensedBrokerView && freezeDialog.action === 'freeze') {
                      setFreezeDialog(prev => ({ ...prev, step: 2 }));
                    } else {
                      setFreezeDialog(prev => ({ ...prev, step: 3 }));
                    }
                  }}
                >
                  下一步
                </Button>
              </>
            )}
            {freezeDialog.step === 2 && (
              <>
                <Button variant="outline" onClick={() => setFreezeDialog(prev => ({ ...prev, step: 1 }))}>上一步</Button>
                <Button
                  onClick={() => {
                    if (!currentAgentConnection) {
                      toast.error('请先连接 Agent 权限钱包');
                      return;
                    }
                    setFreezeDialog(prev => ({ ...prev, step: 3 }));
                  }}
                  disabled={!currentAgentConnection}
                >
                  下一步
                </Button>
              </>
            )}
            {freezeDialog.step === 3 && (
              <>
                <Button variant="outline" onClick={() => setFreezeDialog(prev => ({ ...prev, step: isLicensedBrokerView && freezeDialog.action === 'freeze' ? 2 : 1 }))}>上一步</Button>
                <Button
                  variant={freezeDialog.action === 'freeze' ? 'destructive' : 'default'}
                  onClick={handleFreezeConfirm}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  {freezeDialog.action === 'freeze' ? '确认冻结并签名' : '确认解冻并签名'}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CSV Batch Import Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                <FileUp className="h-5 w-5 text-blue-600" />
                批量导入白名单地址
              </h3>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setShowCsvModal(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-4 space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
                <p className="font-medium mb-1">CSV 格式要求</p>
                <p>每行一个钱包地址，支持以下格式：</p>
                <code className="text-xs block bg-white p-2 rounded mt-1 text-gray-600">
                  0x742d35Cc6634C0532925a3b844Bc9e7595f2bD38<br/>
                  0x8ba1f109551bD432803012645Ac136ddd64DBA72
                </code>
              </div>
              <div>
                <label className="text-sm text-gray-500 block mb-1">粘贴地址列表</label>
                <textarea
                  className="w-full border rounded-lg px-3 py-2 text-sm font-mono h-32 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="每行一个 0x 开头的钱包地址..."
                  value={csvText}
                  onChange={(e) => { setCsvText(e.target.value); setCsvImported(false); }}
                />
              </div>
              {csvImported && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="text-sm text-emerald-700">
                    成功导入 <strong>{csvText.split('\n').filter(l => l.trim().startsWith('0x')).length}</strong> 个钱包地址
                  </span>
                </div>
              )}
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setShowCsvModal(false)}>取消</Button>
                <Button className="flex-1" onClick={handleBatchImport}>
                  <Upload className="h-4 w-4 mr-2" />导入地址
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
