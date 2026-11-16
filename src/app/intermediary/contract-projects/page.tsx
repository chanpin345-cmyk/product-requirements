'use client';

import { useEffect, useMemo, useState } from 'react';
import { useWarehouseTokenizationSignal } from '@/lib/warehouse-tokenization';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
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
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Cog,
  Search,
  Eye,
  Trash2,
  Rocket,
  ShieldCheck,
  RefreshCw,
  Clock,
  ExternalLink,
  Copy,
  FileCode2,
  Network,
  History,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

type ContractChain = 'starrysea' | 'ethereum' | 'polygon' | 'arbitrum' | 'optimism' | 'bitcoin';
type ContractStatus = 'draft' | 'deployed' | 'under_review' | 'needs_upgrade' | 'deprecated';
type ContractType = 'erc20_token' | 'erc3643_token' | 'dividend' | 'fund_pool' | 'whitelist_registry' | 'nav_oracle' | 'governance' | 'other';

interface TokenInfo {
  tokenName: string;
  tokenSymbol: string;
  decimals: string;
  totalSupply: string;
}

interface DividendInfo {
  dividendFrequency: string;
  dividendRatio: string;
  exDividendDate: string;
  paymentDate: string;
  dividendToken: string;
}

interface GovernanceInfo {
  votingPeriod: string;
  votingThreshold: string;
  proposalThreshold: string;
  executionDelay: string;
  timelockAddress: string;
  quorum: string;
}

interface NavOracleInfo {
  navUpdateFrequency: string;
  dataSource: string;
  dataFeeder: string;
  deviationThreshold: string;
  heartbeatInterval: string;
  backupFeeder: string;
}

interface ContractRecord {
  id: string;
  name: string;
  project: string;
  client: string;
  type: ContractType;
  chain: ContractChain;
  address: string;
  version: string;
  status: ContractStatus;
  sourceHash?: string;
  abiHash?: string;
  tokenInfo?: TokenInfo;
  dividendInfo?: DividendInfo;
  governanceInfo?: GovernanceInfo;
  navOracleInfo?: NavOracleInfo;
  deployer: string;
  deployDate: string;
  lastUpgradeDate?: string;
  nextReviewDate?: string;
  techLead: string;
  description?: string;
  upgradeHistory: Array<{
    version: string;
    date: string;
    summary: string;
    txHash: string;
    upgradeType?: string;
    upgradeLead?: string;
  }>;
}

type UpgradeType = 'feature' | 'security' | 'compliance' | 'refactor';

const UPGRADE_TYPE_LABEL: Record<UpgradeType, string> = {
  feature: '功能优化',
  security: '安全修复',
  compliance: '合规调整',
  refactor: '重大重构',
};

const UPGRADE_TYPE_CLASS: Record<UpgradeType, string> = {
  feature: 'bg-blue-50 text-blue-700 border-blue-200',
  security: 'bg-red-50 text-red-700 border-red-200',
  compliance: 'bg-amber-50 text-amber-700 border-amber-200',
  refactor: 'bg-purple-50 text-purple-700 border-purple-200',
};

interface UpgradeDraft {
  version: string;
  upgradeType: UpgradeType;
  summary: string;
  date: string;
  txHash: string;
  upgradeLead: string;
}

const EMPTY_UPGRADE_DRAFT: UpgradeDraft = {
  version: '',
  upgradeType: 'feature',
  summary: '',
  date: new Date().toISOString().slice(0, 10),
  txHash: '',
  upgradeLead: '',
};

const nextVersion = (current: string) => {
  const match = current.match(/^v(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return 'v1.1.0';
  const [, major, minor, patch] = match.map(Number);
  if (patch > 0) return `v${major}.${minor}.${patch + 1}`;
  return `v${major}.${minor + 1}.0`;
};

const CHAIN_LABEL: Record<ContractChain, string> = {
  starrysea: 'Starrysea',
  ethereum: 'Ethereum',
  polygon: 'Polygon',
  arbitrum: 'Arbitrum',
  optimism: 'Optimism',
  bitcoin: 'Bitcoin',
};

const CONTRACT_TYPE_LABEL: Record<ContractType, string> = {
  erc20_token: 'ERC-20 代币合约',
  erc3643_token: 'ERC-3643 合规代币合约',
  dividend: '分红合约',
  fund_pool: '基金资金池合约',
  whitelist_registry: '白名单注册合约',
  nav_oracle: 'NAV 预言机合约',
  governance: '治理合约',
  other: '其他合约',
};

const STATUS_LABEL: Record<ContractStatus, string> = {
  draft: '草稿待部署',
  deployed: '已部署',
  under_review: '审核中',
  needs_upgrade: '待升级',
  deprecated: '已废弃',
};

const STATUS_COLOR: Record<ContractStatus, string> = {
  draft: 'bg-slate-100 text-slate-700',
  deployed: 'bg-emerald-100 text-emerald-700',
  under_review: 'bg-amber-100 text-amber-700',
  needs_upgrade: 'bg-orange-100 text-orange-700',
  deprecated: 'bg-rose-100 text-rose-700',
};

const STATUS_ICON: Record<ContractStatus, typeof Clock> = {
  draft: Clock,
  deployed: CheckCircle2,
  under_review: ShieldCheck,
  needs_upgrade: RefreshCw,
  deprecated: Trash2,
};

const initialMockContracts: ContractRecord[] = [
  {
    id: 'contract_001',
    name: '亚太投资级债券基金代币合约',
    project: '亚太投资级债券基金',
    client: '环球资本',
    type: 'erc3643_token',
    chain: 'starrysea',
    address: '0x7aB3c9D2eF8410a29E76c4B5d8A1f23E6c7B9a01',
    version: 'v2.1.0',
    status: 'deployed',
    tokenInfo: {
      tokenName: '亚太债券基金代币',
      tokenSymbol: 'APBF',
      decimals: '18',
      totalSupply: '50000000',
    },
    deployer: '0xA6B7...8C9E',
    deployDate: '2026-04-12',
    lastUpgradeDate: '2026-06-03',
    nextReviewDate: '2026-09-15',
    techLead: '孙工',
    description: '基于 ERC-3643 标准实现的合规债券基金代币合约，集成白名单校验、强制赎回与转让限制逻辑。',
    upgradeHistory: [
      { version: 'v1.0.0', date: '2026-04-12', summary: '初始部署：代币发行、白名单与赎回模块', upgradeType: 'feature', upgradeLead: '孙工', txHash: '0xab12...90ef' },
      { version: 'v2.0.0', date: '2026-05-08', summary: '新增分红自动派发与解锁期配置', upgradeType: 'feature', upgradeLead: '孙工', txHash: '0x77cd...3a01' },
      { version: 'v2.1.0', date: '2026-06-03', summary: '修复批量转让事件顺序问题，优化 Gas', upgradeType: 'security', upgradeLead: '孙工', txHash: '0x9d4f...c2b8' },
    ],
  },
  {
    id: 'contract_002',
    name: '全球美元货币市场基金资金池合约',
    project: '全球美元货币市场基金',
    client: 'Global Asset Management',
    type: 'fund_pool',
    chain: 'ethereum',
    address: '0x3C8e1F9b0A4d7256aB18c3E2f5D8a9410c7Bd2E5',
    version: 'v1.3.0',
    status: 'needs_upgrade',
    sourceHash: '0x2c5d...8a7b',
    abiHash: '0x6e9a...b4c3',
    deployer: '0xA6B7...8C9E',
    deployDate: '2026-03-20',
    lastUpgradeDate: '2026-05-25',
    nextReviewDate: '2026-07-30',
    techLead: '孙工',
    description: '美元货币市场基金资金池合约，支持 USDC/USDT 双币种入金、份额记账与每日 NAV 同步。',
    upgradeHistory: [
      { version: 'v1.0.0', date: '2026-03-20', summary: '初始部署：入金/赎回/份额记录', upgradeType: 'feature', upgradeLead: '孙工', txHash: '0x11ab...77cd' },
      { version: 'v1.2.0', date: '2026-04-18', summary: '新增 NAV 预言机接入与 T+1 结算', upgradeType: 'feature', upgradeLead: '李工程师', txHash: '0x33ef...88ab' },
      { version: 'v1.3.0', date: '2026-05-25', summary: '增加滑点保护与大额赎回延迟', upgradeType: 'compliance', upgradeLead: '孙工', txHash: '0x55c1...99d3' },
    ],
  },
  {
    id: 'contract_003',
    name: '绿色能源基础设施基金白名单注册合约',
    project: '绿色能源基础设施基金',
    client: '绿源资本',
    type: 'whitelist_registry',
    chain: 'polygon',
    address: '0x5E2d4a1B9c0f8736aB1d4E5f6C7a8B9c0D1e2F3a',
    version: 'v1.1.0',
    status: 'deployed',
    sourceHash: '0x7a8b...1c2d',
    abiHash: '0x9c0d...5e6f',
    deployer: '0xA6B7...8C9E',
    deployDate: '2026-05-02',
    lastUpgradeDate: '2026-05-20',
    nextReviewDate: '2026-08-02',
    techLead: '李工程师',
    description: '基于 Polygon 部署的合格投资者白名单注册合约，与持牌券商运营系统通过事件订阅同步。',
    upgradeHistory: [
      { version: 'v1.0.0', date: '2026-05-02', summary: '初始部署：注册/移除/批量同步', upgradeType: 'feature', upgradeLead: '李工程师', txHash: '0x22ab...11cd' },
      { version: 'v1.1.0', date: '2026-05-20', summary: '新增 KYC 到期自动失效逻辑', upgradeType: 'compliance', upgradeLead: '李工程师', txHash: '0x44ef...33ab' },
    ],
  },
  {
    id: 'contract_004',
    name: '科技创新股权基金治理合约',
    project: '科技创新股权基金',
    client: '科创投资管理有限公司',
    type: 'governance',
    chain: 'arbitrum',
    address: '0x9B8e7C6d5A4f3E2b1C0D9e8F7a6B5c4D3e2F1a0B',
    version: 'v1.0.0',
    status: 'deployed',
    sourceHash: '0xa1b2...f3e4',
    abiHash: '0xc5d6...a7b8',
    governanceInfo: {
      votingPeriod: '72',
      votingThreshold: '51',
      proposalThreshold: '100000',
      executionDelay: '48',
      timelockAddress: '0x1a2b...3c4d',
      quorum: '30',
    },
    deployer: '0xA6B7...8C9E',
    deployDate: '2026-05-15',
    nextReviewDate: '2026-11-15',
    techLead: '孙工',
    description: '股权基金治理合约，支持提案、投票、执行三段式流程，集成多重签名与时间锁。',
    upgradeHistory: [
      { version: 'v1.0.0', date: '2026-05-15', summary: '初始部署：提案/投票/执行/时间锁', upgradeType: 'feature', upgradeLead: '孙工', txHash: '0x66ab...55cd' },
    ],
  },
  {
    id: 'contract_005',
    name: '标普500指数ETF NAV预言机合约',
    project: '标普500指数ETF',
    client: '富通资管',
    type: 'nav_oracle',
    chain: 'starrysea',
    address: '0x2A1b3C4d5E6f7A8b9C0d1E2f3A4b5C6d7E8f9A0b',
    version: 'v0.9.0',
    status: 'under_review',
    sourceHash: '0xd4e5...9a0b',
    abiHash: '0xf1a2...c3d4',
    navOracleInfo: {
      navUpdateFrequency: 'daily',
      dataSource: '基金秘书 T-1 净值',
      dataFeeder: '0xA6B7...8C9E',
      deviationThreshold: '2',
      heartbeatInterval: '86400',
      backupFeeder: '0xC1D2...3E4F',
    },
    deployer: '0xA6B7...8C9E',
    deployDate: '2026-06-05',
    techLead: '李工程师',
    description: 'NAV 预言机合约，由基金秘书每日写入最新净值，供前端展示与赎回定价使用。当前进入安全审计阶段。',
    upgradeHistory: [
      { version: 'v0.9.0', date: '2026-06-05', summary: '预发布版本：NAV 写入/读取/多签保护', upgradeType: 'feature', upgradeLead: '李工程师', txHash: '0x88ab...77cd' },
    ],
  },
  {
    id: 'contract_006',
    name: '全球不动产收益基金 ERC-20 收益分配合约',
    project: '全球不动产收益基金',
    client: '基金秘书',
    type: 'erc20_token',
    chain: 'optimism',
    address: '0x6F7e8D9c0B1a2C3d4E5f6A7b8C9d0E1f2A3b4C5d',
    version: 'v2.0.0-rc1',
    status: 'draft',
    sourceHash: '0xb2c3...d6e7',
    abiHash: '0xe8f9...1a2b',
    deployer: '0xA6B7...8C9E',
    deployDate: '2026-06-18',
    techLead: '孙工',
    description: '面向不动产基金的收益分配合约草稿，正在内部评审，尚未正式部署上链。',
    upgradeHistory: [],
  },
  {
    id: 'contract_007',
    name: '全球不动产收益基金分红合约',
    project: '全球不动产收益基金',
    client: '基金秘书',
    type: 'dividend',
    chain: 'starrysea',
    address: '0x8A9b0C1d2E3f4A5b6C7d8E9f0A1b2C3d4E5f6A7B',
    version: 'v1.2.0',
    status: 'deployed',
    dividendInfo: {
      dividendFrequency: 'quarterly',
      dividendRatio: '4.2%',
      exDividendDate: '2026-06-30',
      paymentDate: '2026-07-15',
      dividendToken: 'USDC',
    },
    deployer: '0xA6B7...8C9E',
    deployDate: '2026-04-20',
    lastUpgradeDate: '2026-06-10',
    nextReviewDate: '2026-10-20',
    techLead: '孙工',
    description: '面向不动产基金的分红自动派发合约，支持按季度向合格持有者分配收益，集成除息日与派息日管理。',
    upgradeHistory: [
      { version: 'v1.0.0', date: '2026-04-20', summary: '初始部署：分红派发与除息日管理', txHash: '0x12ab...34cd' },
      { version: 'v1.2.0', date: '2026-06-10', summary: '新增多代币分红与自动到账通知', txHash: '0x56ef...78ab' },
    ],
  },
];

const addressShort = (address: string) => {
  if (!address) return '—';
  return address.length > 14 ? `${address.slice(0, 8)}...${address.slice(-6)}` : address;
};

export default function ContractProjectsPage() {
  // 合并任务中心「录入代币合约信息 / 仓单凭证数字化数字凭证创建」写入 localStorage 的记录（starrysea_contract_records）
  const [contracts, setContracts] = useState<ContractRecord[]>(() => {
    if (typeof window === 'undefined') return initialMockContracts;
    try {
      const stored = localStorage.getItem('starrysea_contract_records');
      if (!stored) return initialMockContracts;
      const recorded = JSON.parse(stored) as ContractRecord[];
      const recordedIds = new Set(recorded.map((r) => r.id));
      return [...recorded, ...initialMockContracts.filter((c) => !recordedIds.has(c.id))];
    } catch {
      return initialMockContracts;
    }
  });
  // 监听仓单凭证数字化信号：铸币任务完成后合约工作台实时刷新
  const warehouseSignal = useWarehouseTokenizationSignal();
  useEffect(() => {
    if (warehouseSignal === 0) return;
    try {
      const stored = localStorage.getItem('starrysea_contract_records');
      if (!stored) return;
      const recorded = JSON.parse(stored) as ContractRecord[];
      const recordedIds = new Set(recorded.map((r) => r.id));
      setContracts((prev) => {
        const prevIds = new Set(prev.map((p) => p.id));
        const additions = recorded.filter((r) => !prevIds.has(r.id));
        return additions.length ? [...recorded, ...prev.filter((p) => !recordedIds.has(p.id))] : prev;
      });
    } catch {
      // 解析失败保持现状
    }
  }, [warehouseSignal]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [selectedContract, setSelectedContract] = useState<ContractRecord | null>(null);
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false);
  const [upgradeDraft, setUpgradeDraft] = useState<UpgradeDraft>(EMPTY_UPGRADE_DRAFT);
  const [upgradeTarget, setUpgradeTarget] = useState<ContractRecord | null>(null);

  const visibleContracts = useMemo(() => {
    return contracts
      .filter((item) => (statusFilter === 'all' ? true : item.status === statusFilter))
      .filter((item) => (typeFilter === 'all' ? true : item.type === typeFilter))
      .filter((item) => {
        if (!search) return true;
        const keyword = search.trim().toLowerCase();
        return (
          item.name.toLowerCase().includes(keyword) ||
          item.project.toLowerCase().includes(keyword) ||
          item.client.toLowerCase().includes(keyword) ||
          item.address.toLowerCase().includes(keyword) ||
          item.techLead.toLowerCase().includes(keyword)
        );
      });
  }, [contracts, search, statusFilter, typeFilter]);

  const stats = useMemo(() => {
    return {
      total: contracts.length,
      deployed: contracts.filter((item) => item.status === 'deployed').length,
      under_review: contracts.filter((item) => item.status === 'under_review').length,
      needs_upgrade: contracts.filter((item) => item.status === 'needs_upgrade').length,
    };
  }, [contracts]);

  const handleCopy = (text: string, label: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        toast.success(`${label} 已复制`, { description: addressShort(text) });
      });
    }
  };

  const openUpgradeDialog = (contract: ContractRecord) => {
    setUpgradeTarget(contract);
    setUpgradeDraft({
      ...EMPTY_UPGRADE_DRAFT,
      version: nextVersion(contract.version),
      upgradeLead: contract.techLead || '孙工',
    });
    setShowUpgradeDialog(true);
  };

  const handleUpgradeSubmit = () => {
    if (!upgradeTarget) return;
    if (!upgradeDraft.version.trim()) {
      toast.error('请填写新版本号');
      return;
    }
    if (!/^v\d+\.\d+\.\d+$/.test(upgradeDraft.version.trim())) {
      toast.error('版本号格式应为 vX.Y.Z，如 v1.1.0');
      return;
    }
    if (upgradeDraft.version.trim() === upgradeTarget.version) {
      toast.error('新版本号不能与当前版本相同');
      return;
    }
    if (!upgradeDraft.summary.trim()) {
      toast.error('请填写升级摘要');
      return;
    }
    if (!upgradeDraft.upgradeLead.trim()) {
      toast.error('请填写升级负责人');
      return;
    }
    const newUpgrade = {
      version: upgradeDraft.version.trim(),
      date: upgradeDraft.date || new Date().toISOString().slice(0, 10),
      summary: upgradeDraft.summary.trim(),
      upgradeType: upgradeDraft.upgradeType,
      upgradeLead: upgradeDraft.upgradeLead.trim(),
      txHash:
        upgradeDraft.txHash.trim() ||
        `0x${Date.now().toString(16).slice(0, 4)}...${Math.random().toString(16).slice(2, 6)}`,
    };
    setContracts((prev) =>
      prev.map((item) =>
        item.id === upgradeTarget.id
          ? {
              ...item,
              version: newUpgrade.version,
              status: 'deployed',
              lastUpgradeDate: newUpgrade.date,
              upgradeHistory: [...item.upgradeHistory, newUpgrade],
            }
          : item,
      ),
    );
    setShowUpgradeDialog(false);
    setUpgradeTarget(null);
    toast.success('已记录合约升级', {
      description: `${upgradeTarget.name} 已更新到 ${newUpgrade.version}（${UPGRADE_TYPE_LABEL[newUpgrade.upgradeType as UpgradeType]}）。`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <Cog className="h-6 w-6 text-orange-600" />
            合约工作台
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            展示合约技术服务机构已完成的智能合约开发、部署、升级与维护记录，覆盖代币、资金池、白名单、预言机与治理等合约类型。合约记录由任务中心录入并同步，本页支持查看详情与记录升级。
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <FileCode2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-gray-500">合约总数</p>
              <p className="text-xl font-semibold text-gray-900">{stats.total}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <Rocket className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-gray-500">已部署</p>
              <p className="text-xl font-semibold text-gray-900">{stats.deployed}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-gray-500">审核中</p>
              <p className="text-xl font-semibold text-gray-900">{stats.under_review}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100 text-orange-700">
              <RefreshCw className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-gray-500">待升级</p>
              <p className="text-xl font-semibold text-gray-900">{stats.needs_upgrade}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">合约记录筛选</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_180px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="搜索合约名称 / 项目 / 地址 / 负责人"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="按状态筛选" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                {Object.entries(STATUS_LABEL).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="按类型筛选" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部类型</SelectItem>
                {Object.entries(CONTRACT_TYPE_LABEL).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">合约列表</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {visibleContracts.map((contract) => {
              const StatusIcon = STATUS_ICON[contract.status];
              return (
                <div key={contract.id} className="rounded-lg border p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex flex-1 items-start gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
                        <Cog className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-gray-900">{contract.name}</p>
                          <Badge variant="outline" className="text-xs">
                            {CONTRACT_TYPE_LABEL[contract.type]}
                          </Badge>
                          <Badge className={cn('text-xs', STATUS_COLOR[contract.status])}>
                            <StatusIcon className="mr-1 h-3 w-3" />
                            {STATUS_LABEL[contract.status]}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            <Network className="mr-1 h-3 w-3" />
                            {CHAIN_LABEL[contract.chain]}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            {contract.version}
                          </Badge>
                        </div>
                        <div className="mt-2 grid gap-1 text-xs text-gray-600 md:grid-cols-2">
                          <span>项目：{contract.project} | 客户：{contract.client}</span>
                          <span>负责人：{contract.techLead} | 部署日期：{contract.deployDate}</span>
                          <span className="md:col-span-2 flex items-center gap-1">
                            合约地址：
                            <code className="rounded bg-slate-50 px-1.5 py-0.5 font-mono text-xs text-gray-800">
                              {addressShort(contract.address)}
                            </code>
                            <button
                              type="button"
                              onClick={() => handleCopy(contract.address, '合约地址')}
                              className="text-gray-400 hover:text-gray-700"
                              title="复制地址"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                          </span>
                        </div>
                        {contract.lastUpgradeDate && (
                          <p className="mt-1 text-xs text-gray-500">
                            最近升级：{contract.lastUpgradeDate} · 下次审查：{contract.nextReviewDate || '未规划'}
                          </p>
                        )}
                        {contract.description && (
                          <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-gray-700">
                            {contract.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedContract(contract);
                          setShowDetailDialog(true);
                        }}
                        className="gap-1"
                      >
                        <Eye className="h-3 w-3" />
                        详情
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openUpgradeDialog(contract)}
                        className="gap-1"
                      >
                        <History className="h-3 w-3" />
                        记录升级
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
            {visibleContracts.length === 0 && (
              <div className="space-y-3 rounded-lg border border-dashed py-8 text-center text-sm text-gray-500">
                <p>当前筛选条件下暂无合约记录。</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={showUpgradeDialog} onOpenChange={setShowUpgradeDialog}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>记录合约升级 - {upgradeTarget?.name}</DialogTitle>
            <DialogDescription>
              当前版本 {upgradeTarget?.version} · 合约地址 {upgradeTarget ? addressShort(upgradeTarget.address) : '—'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-gray-600">
                  新版本号 <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={upgradeDraft.version}
                  onChange={(e) => setUpgradeDraft({ ...upgradeDraft, version: e.target.value })}
                  placeholder="如 v1.1.0"
                />
                <p className="text-xs text-gray-400">格式：vX.Y.Z，不可与当前版本相同</p>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-gray-600">升级类型</Label>
                <Select
                  value={upgradeDraft.upgradeType}
                  onValueChange={(value) => setUpgradeDraft({ ...upgradeDraft, upgradeType: value as UpgradeType })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="选择升级类型" />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(UPGRADE_TYPE_LABEL) as UpgradeType[]).map((type) => (
                      <SelectItem key={type} value={type}>
                        {UPGRADE_TYPE_LABEL[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-gray-600">
                升级摘要 <span className="text-red-500">*</span>
              </Label>
              <Textarea
                value={upgradeDraft.summary}
                onChange={(e) => setUpgradeDraft({ ...upgradeDraft, summary: e.target.value })}
                placeholder="说明本次升级的主要内容、原因与影响范围"
                rows={3}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-gray-600">升级日期</Label>
                <Input
                  type="date"
                  value={upgradeDraft.date}
                  onChange={(e) => setUpgradeDraft({ ...upgradeDraft, date: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-gray-600">
                  升级负责人 <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={upgradeDraft.upgradeLead}
                  onChange={(e) => setUpgradeDraft({ ...upgradeDraft, upgradeLead: e.target.value })}
                  placeholder="如 孙工"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-gray-600">交易哈希（选填）</Label>
              <Input
                value={upgradeDraft.txHash}
                onChange={(e) => setUpgradeDraft({ ...upgradeDraft, txHash: e.target.value })}
                placeholder="0x...（留空则自动生成演示哈希）"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUpgradeDialog(false)}>
              取消
            </Button>
            <Button onClick={handleUpgradeSubmit}>保存升级记录</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>合约详情 - {selectedContract?.name}</DialogTitle>
          </DialogHeader>
          {selectedContract && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="text-xs">
                  {CONTRACT_TYPE_LABEL[selectedContract.type]}
                </Badge>
                <Badge className={cn('text-xs', STATUS_COLOR[selectedContract.status])}>
                  {STATUS_LABEL[selectedContract.status]}
                </Badge>
                <Badge variant="outline" className="text-xs">
                  <Network className="mr-1 h-3 w-3" />
                  {CHAIN_LABEL[selectedContract.chain]}
                </Badge>
                <Badge variant="outline" className="text-xs">
                  {selectedContract.version}
                </Badge>
              </div>

              <div className="grid gap-3 rounded-lg border p-4 md:grid-cols-2">
                <div>
                  <p className="text-xs text-gray-500">关联项目</p>
                  <p className="mt-0.5 text-sm font-medium text-gray-900">{selectedContract.project}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">客户 / 发行方</p>
                  <p className="mt-0.5 text-sm font-medium text-gray-900">{selectedContract.client}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">技术负责人</p>
                  <p className="mt-0.5 text-sm font-medium text-gray-900">{selectedContract.techLead}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">部署日期</p>
                  <p className="mt-0.5 text-sm font-medium text-gray-900">{selectedContract.deployDate}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">最近升级</p>
                  <p className="mt-0.5 text-sm font-medium text-gray-900">
                    {selectedContract.lastUpgradeDate || '暂无升级记录'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">下次审查</p>
                  <p className="mt-0.5 text-sm font-medium text-gray-900">
                    {selectedContract.nextReviewDate || '未规划'}
                  </p>
                </div>
              </div>

              <div className="space-y-2 rounded-lg border bg-slate-50 p-4">
                <p className="text-xs text-gray-500">合约地址</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded bg-white px-2 py-1 font-mono text-xs text-gray-800">
                    {selectedContract.address}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleCopy(selectedContract.address, '合约地址')}
                    className="gap-1"
                  >
                    <Copy className="h-3 w-3" />
                    复制
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="gap-1"
                    onClick={() => toast.info('区块浏览器跳转链接仅为演示', {
                      description: '正式环境将根据所在链打开对应浏览器。',
                    })}
                  >
                    <ExternalLink className="h-3 w-3" />
                    浏览器
                  </Button>
                </div>
                <div className="grid gap-2 text-xs text-gray-700 md:grid-cols-2">
                  <span>部署者：{selectedContract.deployer}</span>
                </div>
              </div>

              {selectedContract.tokenInfo && (
                <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-4">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-emerald-700" />
                    <p className="text-sm font-semibold text-emerald-900">代币信息</p>
                  </div>
                  <div className="grid gap-2 text-xs text-gray-700 md:grid-cols-2">
                    <span>代币名称：{selectedContract.tokenInfo.tokenName || '—'}</span>
                    <span>代币符号：{selectedContract.tokenInfo.tokenSymbol || '—'}</span>
                    <span>精度：{selectedContract.tokenInfo.decimals || '—'}</span>
                    <span>数量：{selectedContract.tokenInfo.totalSupply || '—'}</span>
                  </div>
                </div>
              )}

              {selectedContract.dividendInfo && (
                <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/40 p-4">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-amber-700" />
                    <p className="text-sm font-semibold text-amber-900">分红信息</p>
                  </div>
                  <div className="grid gap-2 text-xs text-gray-700 md:grid-cols-2">
                    <span>分红频率：{selectedContract.dividendInfo.dividendFrequency || '—'}</span>
                    <span>分红比例：{selectedContract.dividendInfo.dividendRatio || '—'}</span>
                    <span>除息日：{selectedContract.dividendInfo.exDividendDate || '—'}</span>
                    <span>派息日：{selectedContract.dividendInfo.paymentDate || '—'}</span>
                    <span className="md:col-span-2">分红代币：{selectedContract.dividendInfo.dividendToken || '—'}</span>
                  </div>
                </div>
              )}

              {selectedContract.governanceInfo && (
                <div className="space-y-3 rounded-lg border border-violet-200 bg-violet-50/40 p-4">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-violet-700" />
                    <p className="text-sm font-semibold text-violet-900">治理信息</p>
                  </div>
                  <div className="grid gap-2 text-xs text-gray-700 md:grid-cols-2">
                    <span>投票周期：{selectedContract.governanceInfo.votingPeriod ? `${selectedContract.governanceInfo.votingPeriod} 小时` : '—'}</span>
                    <span>投票通过阈值：{selectedContract.governanceInfo.votingThreshold ? `${selectedContract.governanceInfo.votingThreshold}%` : '—'}</span>
                    <span>提案代币持有量阈值：{selectedContract.governanceInfo.proposalThreshold || '—'}</span>
                    <span>执行延迟：{selectedContract.governanceInfo.executionDelay ? `${selectedContract.governanceInfo.executionDelay} 小时` : '—'}</span>
                    <span>法定人数：{selectedContract.governanceInfo.quorum ? `${selectedContract.governanceInfo.quorum}%` : '—'}</span>
                    <span className="md:col-span-2">时间锁合约地址：
                      <code className="ml-1 rounded bg-white px-1.5 py-0.5 font-mono text-xs text-gray-800">
                        {selectedContract.governanceInfo.timelockAddress || '—'}
                      </code>
                    </span>
                  </div>
                </div>
              )}

              {selectedContract.navOracleInfo && (
                <div className="space-y-3 rounded-lg border border-sky-200 bg-sky-50/40 p-4">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-sky-700" />
                    <p className="text-sm font-semibold text-sky-900">NAV 预言机信息</p>
                  </div>
                  <div className="grid gap-2 text-xs text-gray-700 md:grid-cols-2">
                    <span>NAV 更新频率：{selectedContract.navOracleInfo.navUpdateFrequency || '—'}</span>
                    <span>数据来源：{selectedContract.navOracleInfo.dataSource || '—'}</span>
                    <span>偏差阈值：{selectedContract.navOracleInfo.deviationThreshold ? `${selectedContract.navOracleInfo.deviationThreshold}%` : '—'}</span>
                    <span>心跳间隔：{selectedContract.navOracleInfo.heartbeatInterval ? `${selectedContract.navOracleInfo.heartbeatInterval} 秒` : '—'}</span>
                    <span>数据写入者：
                      <code className="ml-1 rounded bg-white px-1.5 py-0.5 font-mono text-xs text-gray-800">
                        {selectedContract.navOracleInfo.dataFeeder || '—'}
                      </code>
                    </span>
                    <span>备用写入者：
                      <code className="ml-1 rounded bg-white px-1.5 py-0.5 font-mono text-xs text-gray-800">
                        {selectedContract.navOracleInfo.backupFeeder || '—'}
                      </code>
                    </span>
                  </div>
                </div>
              )}

              {selectedContract.description && (
                <div className="space-y-1 rounded-lg border p-4">
                  <p className="text-xs text-gray-500">合约说明</p>
                  <p className="text-sm text-gray-800">{selectedContract.description}</p>
                </div>
              )}

              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-orange-600" />
                  <p className="text-sm font-semibold text-gray-900">升级历史</p>
                  <Badge variant="outline" className="text-xs">
                    {selectedContract.upgradeHistory.length} 次
                  </Badge>
                </div>
                {selectedContract.upgradeHistory.length === 0 ? (
                  <p className="text-xs text-gray-500">暂无升级记录，可在列表中点击“记录升级”按钮新增。</p>
                ) : (
                  <ol className="space-y-3">
                    {selectedContract.upgradeHistory
                      .slice()
                      .reverse()
                      .map((upgrade, index, array) => (
                        <li key={`${upgrade.txHash}-${index}`} className="relative border-l-2 border-orange-200 pl-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className="text-xs">{upgrade.version}</Badge>
                            {upgrade.upgradeType && (
                              <Badge
                                variant="outline"
                                className={cn('text-xs', UPGRADE_TYPE_CLASS[upgrade.upgradeType as UpgradeType] || '')}
                              >
                                {UPGRADE_TYPE_LABEL[upgrade.upgradeType as UpgradeType] || upgrade.upgradeType}
                              </Badge>
                            )}
                            <span className="text-xs text-gray-500">{upgrade.date}</span>
                            {upgrade.upgradeLead && (
                              <span className="text-xs text-gray-400">负责人：{upgrade.upgradeLead}</span>
                            )}
                            {index === 0 && (
                              <Badge className="bg-emerald-100 text-xs text-emerald-700">当前</Badge>
                            )}
                          </div>
                          <p className="mt-1 text-sm text-gray-800">{upgrade.summary}</p>
                          <p className="mt-0.5 text-xs text-gray-500">
                            TxHash：
                            <code className="ml-1 rounded bg-slate-50 px-1.5 py-0.5 font-mono text-xs">
                              {upgrade.txHash}
                            </code>
                          </p>
                          {index < array.length - 1 && (
                            <span className="absolute -left-[5px] top-6 h-3 w-3 rounded-full bg-orange-300" />
                          )}
                        </li>
                      ))}
                  </ol>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDetailDialog(false)}>
              关闭
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
