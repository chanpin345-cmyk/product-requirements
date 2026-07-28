'use client';

import { useMemo, useState } from 'react';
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
  Plus,
  Search,
  Eye,
  Edit3,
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
import { getIntermediaryType, useDemoMode } from '@/contexts/demo-mode-context';
import { SHARED_RWA_ASSETS } from '@/lib/rwa-demo-shared';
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
  }>;
}

interface ContractDraft {
  name: string;
  project: string;
  type: ContractType;
  chain: ContractChain;
  address: string;
  version: string;
  techLead: string;
  deployDate: string;
  description: string;
  tokenInfo: TokenInfo;
  dividendInfo: DividendInfo;
  governanceInfo: GovernanceInfo;
  navOracleInfo: NavOracleInfo;
}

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
      { version: 'v1.0.0', date: '2026-04-12', summary: '初始部署：代币发行、白名单与赎回模块', txHash: '0xab12...90ef' },
      { version: 'v2.0.0', date: '2026-05-08', summary: '新增分红自动派发与解锁期配置', txHash: '0x77cd...3a01' },
      { version: 'v2.1.0', date: '2026-06-03', summary: '修复批量转让事件顺序问题，优化 Gas', txHash: '0x9d4f...c2b8' },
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
      { version: 'v1.0.0', date: '2026-03-20', summary: '初始部署：入金/赎回/份额记录', txHash: '0x11ab...77cd' },
      { version: 'v1.2.0', date: '2026-04-18', summary: '新增 NAV 预言机接入与 T+1 结算', txHash: '0x33ef...88ab' },
      { version: 'v1.3.0', date: '2026-05-25', summary: '增加滑点保护与大额赎回延迟', txHash: '0x55c1...99d3' },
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
      { version: 'v1.0.0', date: '2026-05-02', summary: '初始部署：注册/移除/批量同步', txHash: '0x22ab...11cd' },
      { version: 'v1.1.0', date: '2026-05-20', summary: '新增 KYC 到期自动失效逻辑', txHash: '0x44ef...33ab' },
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
      { version: 'v1.0.0', date: '2026-05-15', summary: '初始部署：提案/投票/执行/时间锁', txHash: '0x66ab...55cd' },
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
      { version: 'v0.9.0', date: '2026-06-05', summary: '预发布版本：NAV 写入/读取/多签保护', txHash: '0x88ab...77cd' },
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

const EMPTY_DRAFT: ContractDraft = {
  name: '',
  project: '',
  type: 'erc3643_token',
  chain: 'starrysea',
  address: '',
  version: 'v1.0.0',
  techLead: '',
  deployDate: new Date().toISOString().slice(0, 10),
  description: '',
  tokenInfo: {
    tokenName: '',
    tokenSymbol: '',
    decimals: '18',
    totalSupply: '',
  },
  dividendInfo: {
    dividendFrequency: '',
    dividendRatio: '',
    exDividendDate: '',
    paymentDate: '',
    dividendToken: '',
  },
  governanceInfo: {
    votingPeriod: '',
    votingThreshold: '',
    proposalThreshold: '',
    executionDelay: '',
    timelockAddress: '',
    quorum: '',
  },
  navOracleInfo: {
    navUpdateFrequency: '',
    dataSource: '',
    dataFeeder: '',
    deviationThreshold: '',
    heartbeatInterval: '',
    backupFeeder: '',
  },
};

const addressShort = (address: string) => {
  if (!address) return '—';
  return address.length > 14 ? `${address.slice(0, 8)}...${address.slice(-6)}` : address;
};

export default function ContractProjectsPage() {
  const { currentRole } = useDemoMode();
  const myType = getIntermediaryType(currentRole) || 'contract_tech_firm';
  const isContractTechFirm = myType === 'contract_tech_firm';

  const [contracts, setContracts] = useState<ContractRecord[]>(initialMockContracts);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [selectedContract, setSelectedContract] = useState<ContractRecord | null>(null);
  const [draft, setDraft] = useState<ContractDraft>(EMPTY_DRAFT);

  const projectOptions = useMemo(() => {
    const map = new Map<string, { project: string; client: string }>();
    SHARED_RWA_ASSETS.forEach((asset) => {
      map.set(asset.name, { project: asset.name, client: asset.issuer });
    });
    contracts.forEach((item) => {
      if (!map.has(item.project)) {
        map.set(item.project, { project: item.project, client: item.client });
      }
    });
    return Array.from(map.values());
  }, [contracts]);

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

  const openCreate = () => {
    setDraft({
      ...EMPTY_DRAFT,
      project: projectOptions[0]?.project || '',
      techLead: isContractTechFirm ? '孙工' : '',
      deployDate: new Date().toISOString().slice(0, 10),
    });
    setShowCreateDialog(true);
  };

  const handleCreateSubmit = () => {
    if (!draft.name.trim() || !draft.project || !draft.address.trim()) {
      toast.error('请填写合约名称、关联项目与合约地址');
      return;
    }
    const projectMeta = projectOptions.find((item) => item.project === draft.project);
    const newContract: ContractRecord = {
      id: `contract_${Date.now()}`,
      name: draft.name.trim(),
      project: draft.project,
      client: projectMeta?.client || '发行方',
      type: draft.type,
      chain: draft.chain,
      address: draft.address.trim(),
      version: draft.version.trim() || 'v1.0.0',
      status: 'deployed',
      tokenInfo: draft.type === 'erc3643_token' ? draft.tokenInfo : undefined,
      dividendInfo: draft.type === 'dividend' ? draft.dividendInfo : undefined,
      governanceInfo: draft.type === 'governance' ? draft.governanceInfo : undefined,
      navOracleInfo: draft.type === 'nav_oracle' ? draft.navOracleInfo : undefined,
      deployer: '0xA6B7...8C9E',
      deployDate: draft.deployDate,
      techLead: draft.techLead.trim() || '孙工',
      description: draft.description.trim() || undefined,
      upgradeHistory: [
        {
          version: draft.version.trim() || 'v1.0.0',
          date: draft.deployDate,
          summary: '初始部署：合约开发完成并部署上链',
          txHash: `0x${Date.now().toString(16).slice(0, 4)}...${Math.random().toString(16).slice(2, 6)}`,
        },
      ],
    };
    setContracts((prev) => [newContract, ...prev]);
    setShowCreateDialog(false);
    toast.success('合约信息已录入', {
      description: `${newContract.name} 已记录为已部署状态，可继续补充升级历史与维护说明。`,
    });
  };

  const handleEditSubmit = () => {
    if (!selectedContract) return;
    if (!draft.name.trim() || !draft.address.trim()) {
      toast.error('合约名称与合约地址不能为空');
      return;
    }
    setContracts((prev) =>
      prev.map((item) =>
        item.id === selectedContract.id
          ? {
              ...item,
              name: draft.name.trim(),
              type: draft.type,
              chain: draft.chain,
              address: draft.address.trim(),
              version: draft.version.trim() || item.version,
              tokenInfo: draft.type === 'erc3643_token' ? draft.tokenInfo : undefined,
              dividendInfo: draft.type === 'dividend' ? draft.dividendInfo : undefined,
              governanceInfo: draft.type === 'governance' ? draft.governanceInfo : undefined,
              navOracleInfo: draft.type === 'nav_oracle' ? draft.navOracleInfo : undefined,
              techLead: draft.techLead.trim() || item.techLead,
              deployDate: draft.deployDate || item.deployDate,
              description: draft.description.trim() || item.description,
            }
          : item,
      ),
    );
    setShowEditDialog(false);
    toast.success('合约信息已更新', {
      description: `${draft.name} 的基础信息已保存。`,
    });
  };

  const handleAddUpgrade = (contract: ContractRecord) => {
    const versionInput = window.prompt(`请输入新版本号（当前 ${contract.version}）：`, 'v1.1.0');
    if (!versionInput) return;
    const summaryInput = window.prompt('请输入本次升级摘要：', '修复已知问题与功能优化');
    if (!summaryInput) return;
    const newUpgrade = {
      version: versionInput,
      date: new Date().toISOString().slice(0, 10),
      summary: summaryInput,
      txHash: `0x${Date.now().toString(16).slice(0, 4)}...${Math.random().toString(16).slice(2, 6)}`,
    };
    setContracts((prev) =>
      prev.map((item) =>
        item.id === contract.id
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
    toast.success('已记录合约升级', {
      description: `${contract.name} 已更新到 ${newUpgrade.version}。`,
    });
  };

  const handleDelete = (id: string) => {
    setContracts((prev) => prev.filter((item) => item.id !== id));
    toast.success('合约记录已删除');
  };

  const openEdit = (contract: ContractRecord) => {
    setSelectedContract(contract);
    setDraft({
      name: contract.name,
      project: contract.project,
      type: contract.type,
      chain: contract.chain,
      address: contract.address,
      version: contract.version,
      tokenInfo: contract.tokenInfo || EMPTY_DRAFT.tokenInfo,
      dividendInfo: contract.dividendInfo || EMPTY_DRAFT.dividendInfo,
      governanceInfo: contract.governanceInfo || EMPTY_DRAFT.governanceInfo,
      navOracleInfo: contract.navOracleInfo || EMPTY_DRAFT.navOracleInfo,
      techLead: contract.techLead,
      deployDate: contract.deployDate,
      description: contract.description || '',
    });
    setShowEditDialog(true);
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
            录入并展示合约技术服务机构已完成的智能合约开发、部署、升级与维护记录，覆盖代币、资金池、白名单、预言机与治理等合约类型。
          </p>
        </div>
        <Button onClick={openCreate} className="gap-1 self-start md:self-auto">
          <Plus className="h-4 w-4" />
          录入合约
        </Button>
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
                        onClick={() => handleAddUpgrade(contract)}
                        className="gap-1"
                      >
                        <History className="h-3 w-3" />
                        记录升级
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEdit(contract)}
                        className="gap-1"
                      >
                        <Edit3 className="h-3 w-3" />
                        编辑
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(contract.id)}
                        className="text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
            {visibleContracts.length === 0 && (
              <div className="space-y-3 rounded-lg border border-dashed py-8 text-center text-sm text-gray-500">
                <p>当前筛选条件下暂无合约记录。</p>
                <Button variant="outline" size="sm" onClick={openCreate}>
                  <Plus className="mr-1 h-4 w-4" />
                  录入第一条合约
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>录入合约信息</DialogTitle>
            <DialogDescription>
              记录已完成开发或部署的智能合约基础信息，可后续补充升级历史与维护说明。
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="contract-name">合约名称 *</Label>
              <Input
                id="contract-name"
                placeholder="如：亚太投资级债券基金代币合约"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-2">
                <Label>关联 RWA 项目 *</Label>
                <Select
                  value={draft.project}
                  onValueChange={(value) => setDraft({ ...draft, project: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="请选择关联项目" />
                  </SelectTrigger>
                  <SelectContent>
                    {projectOptions.map((option) => (
                      <SelectItem key={option.project} value={option.project}>
                        {option.project}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>合约类型</Label>
                <Select
                  value={draft.type}
                  onValueChange={(value) => setDraft({ ...draft, type: value as ContractType })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(CONTRACT_TYPE_LABEL).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-2">
                <Label>所在链</Label>
                <Select
                  value={draft.chain}
                  onValueChange={(value) => setDraft({ ...draft, chain: value as ContractChain })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(CHAIN_LABEL).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="contract-version">版本号</Label>
                <Input
                  id="contract-version"
                  placeholder="如：v1.0.0"
                  value={draft.version}
                  onChange={(event) => setDraft({ ...draft, version: event.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="contract-address">合约地址 *</Label>
              <Input
                id="contract-address"
                placeholder="0x 开头的合约地址"
                value={draft.address}
                onChange={(event) => setDraft({ ...draft, address: event.target.value })}
                className="font-mono"
              />
            </div>
            {draft.type === 'erc3643_token' && (
              <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-4">
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 text-emerald-700" />
                  <p className="text-sm font-semibold text-emerald-900">代币信息</p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="token-name">代币名称 *</Label>
                    <Input
                      id="token-name"
                      placeholder="如：亚太债券基金代币"
                      value={draft.tokenInfo.tokenName}
                      onChange={(event) => setDraft({ ...draft, tokenInfo: { ...draft.tokenInfo, tokenName: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="token-symbol">代币符号 *</Label>
                    <Input
                      id="token-symbol"
                      placeholder="如：APBF"
                      value={draft.tokenInfo.tokenSymbol}
                      onChange={(event) => setDraft({ ...draft, tokenInfo: { ...draft.tokenInfo, tokenSymbol: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="token-decimals">精度</Label>
                    <Input
                      id="token-decimals"
                      placeholder="18"
                      value={draft.tokenInfo.decimals}
                      onChange={(event) => setDraft({ ...draft, tokenInfo: { ...draft.tokenInfo, decimals: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="token-supply">数量</Label>
                    <Input
                      id="token-supply"
                      placeholder="如：100000000"
                      value={draft.tokenInfo.totalSupply}
                      onChange={(event) => setDraft({ ...draft, tokenInfo: { ...draft.tokenInfo, totalSupply: event.target.value } })}
                    />
                  </div>
                </div>
              </div>
            )}
            {draft.type === 'dividend' && (
              <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/40 p-4">
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 text-amber-700" />
                  <p className="text-sm font-semibold text-amber-900">分红信息</p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="div-frequency">分红频率 *</Label>
                    <Select
                      value={draft.dividendInfo.dividendFrequency}
                      onValueChange={(value) => setDraft({ ...draft, dividendInfo: { ...draft.dividendInfo, dividendFrequency: value } })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="请选择分红频率" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="monthly">每月</SelectItem>
                        <SelectItem value="quarterly">每季度</SelectItem>
                        <SelectItem value="semi_annual">每半年</SelectItem>
                        <SelectItem value="annual">每年</SelectItem>
                        <SelectItem value="irregular">不定期</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="div-ratio">分红比例 *</Label>
                    <Input
                      id="div-ratio"
                      placeholder="如：4.2% 或 0.042"
                      value={draft.dividendInfo.dividendRatio}
                      onChange={(event) => setDraft({ ...draft, dividendInfo: { ...draft.dividendInfo, dividendRatio: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="div-ex-date">除息日</Label>
                    <Input
                      id="div-ex-date"
                      type="date"
                      value={draft.dividendInfo.exDividendDate}
                      onChange={(event) => setDraft({ ...draft, dividendInfo: { ...draft.dividendInfo, exDividendDate: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="div-pay-date">派息日</Label>
                    <Input
                      id="div-pay-date"
                      type="date"
                      value={draft.dividendInfo.paymentDate}
                      onChange={(event) => setDraft({ ...draft, dividendInfo: { ...draft.dividendInfo, paymentDate: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2 md:col-span-2">
                    <Label htmlFor="div-token">分红代币</Label>
                    <Input
                      id="div-token"
                      placeholder="如：USDC 或 赎回份额对应的代币符号"
                      value={draft.dividendInfo.dividendToken}
                      onChange={(event) => setDraft({ ...draft, dividendInfo: { ...draft.dividendInfo, dividendToken: event.target.value } })}
                    />
                  </div>
                </div>
              </div>
            )}
            {draft.type === 'governance' && (
              <div className="space-y-3 rounded-lg border border-violet-200 bg-violet-50/40 p-4">
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 text-violet-700" />
                  <p className="text-sm font-semibold text-violet-900">治理信息</p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="gov-voting-period">投票周期（小时）*</Label>
                    <Input
                      id="gov-voting-period"
                      placeholder="如：72"
                      value={draft.governanceInfo.votingPeriod}
                      onChange={(event) => setDraft({ ...draft, governanceInfo: { ...draft.governanceInfo, votingPeriod: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="gov-voting-threshold">投票通过阈值（%）*</Label>
                    <Input
                      id="gov-voting-threshold"
                      placeholder="如：51"
                      value={draft.governanceInfo.votingThreshold}
                      onChange={(event) => setDraft({ ...draft, governanceInfo: { ...draft.governanceInfo, votingThreshold: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="gov-proposal-threshold">提案代币持有量阈值</Label>
                    <Input
                      id="gov-proposal-threshold"
                      placeholder="如：100000"
                      value={draft.governanceInfo.proposalThreshold}
                      onChange={(event) => setDraft({ ...draft, governanceInfo: { ...draft.governanceInfo, proposalThreshold: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="gov-execution-delay">执行延迟（小时）</Label>
                    <Input
                      id="gov-execution-delay"
                      placeholder="如：48"
                      value={draft.governanceInfo.executionDelay}
                      onChange={(event) => setDraft({ ...draft, governanceInfo: { ...draft.governanceInfo, executionDelay: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="gov-quorum">法定人数（%）</Label>
                    <Input
                      id="gov-quorum"
                      placeholder="如：30"
                      value={draft.governanceInfo.quorum}
                      onChange={(event) => setDraft({ ...draft, governanceInfo: { ...draft.governanceInfo, quorum: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="gov-timelock">时间锁合约地址</Label>
                    <Input
                      id="gov-timelock"
                      placeholder="0x 开头的时间锁合约地址"
                      value={draft.governanceInfo.timelockAddress}
                      onChange={(event) => setDraft({ ...draft, governanceInfo: { ...draft.governanceInfo, timelockAddress: event.target.value } })}
                      className="font-mono"
                    />
                  </div>
                </div>
              </div>
            )}
            {draft.type === 'nav_oracle' && (
              <div className="space-y-3 rounded-lg border border-sky-200 bg-sky-50/40 p-4">
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 text-sky-700" />
                  <p className="text-sm font-semibold text-sky-900">NAV 预言机信息</p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="nav-update-freq">NAV 更新频率 *</Label>
                    <Select
                      value={draft.navOracleInfo.navUpdateFrequency}
                      onValueChange={(value) => setDraft({ ...draft, navOracleInfo: { ...draft.navOracleInfo, navUpdateFrequency: value } })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="请选择更新频率" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="realtime">实时</SelectItem>
                        <SelectItem value="hourly">每小时</SelectItem>
                        <SelectItem value="daily">每日</SelectItem>
                        <SelectItem value="weekly">每周</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="nav-data-source">数据来源 *</Label>
                    <Input
                      id="nav-data-source"
                      placeholder="如：基金秘书 T-1 净值"
                      value={draft.navOracleInfo.dataSource}
                      onChange={(event) => setDraft({ ...draft, navOracleInfo: { ...draft.navOracleInfo, dataSource: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="nav-data-feeder">数据写入者地址 *</Label>
                    <Input
                      id="nav-data-feeder"
                      placeholder="0x 开头的写入者地址"
                      value={draft.navOracleInfo.dataFeeder}
                      onChange={(event) => setDraft({ ...draft, navOracleInfo: { ...draft.navOracleInfo, dataFeeder: event.target.value } })}
                      className="font-mono"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="nav-deviation">偏差阈值（%）</Label>
                    <Input
                      id="nav-deviation"
                      placeholder="如：2"
                      value={draft.navOracleInfo.deviationThreshold}
                      onChange={(event) => setDraft({ ...draft, navOracleInfo: { ...draft.navOracleInfo, deviationThreshold: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="nav-heartbeat">心跳间隔（秒）</Label>
                    <Input
                      id="nav-heartbeat"
                      placeholder="如：86400"
                      value={draft.navOracleInfo.heartbeatInterval}
                      onChange={(event) => setDraft({ ...draft, navOracleInfo: { ...draft.navOracleInfo, heartbeatInterval: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="nav-backup-feeder">备用写入者地址</Label>
                    <Input
                      id="nav-backup-feeder"
                      placeholder="0x 开头的备用写入者地址"
                      value={draft.navOracleInfo.backupFeeder}
                      onChange={(event) => setDraft({ ...draft, navOracleInfo: { ...draft.navOracleInfo, backupFeeder: event.target.value } })}
                      className="font-mono"
                    />
                  </div>
                </div>
              </div>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="tech-lead">技术负责人</Label>
                <Input
                  id="tech-lead"
                  placeholder="如：孙工"
                  value={draft.techLead}
                  onChange={(event) => setDraft({ ...draft, techLead: event.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="deploy-date">部署日期</Label>
                <Input
                  id="deploy-date"
                  type="date"
                  value={draft.deployDate}
                  onChange={(event) => setDraft({ ...draft, deployDate: event.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">合约说明</Label>
              <Textarea
                id="description"
                placeholder="简要描述合约的核心逻辑、集成模块与合规约束"
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                className="min-h-24"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              取消
            </Button>
            <Button onClick={handleCreateSubmit}>保存并录入</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>编辑合约 - {selectedContract?.name}</DialogTitle>
            <DialogDescription>
              修改合约基础信息，升级历史请通过列表中的“记录升级”按钮维护。
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-name">合约名称 *</Label>
              <Input
                id="edit-name"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-2">
                <Label>合约类型</Label>
                <Select
                  value={draft.type}
                  onValueChange={(value) => setDraft({ ...draft, type: value as ContractType })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(CONTRACT_TYPE_LABEL).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>所在链</Label>
                <Select
                  value={draft.chain}
                  onValueChange={(value) => setDraft({ ...draft, chain: value as ContractChain })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(CHAIN_LABEL).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-address">合约地址 *</Label>
              <Input
                id="edit-address"
                value={draft.address}
                onChange={(event) => setDraft({ ...draft, address: event.target.value })}
                className="font-mono"
              />
            </div>
            {draft.type === 'erc3643_token' && (
              <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-4">
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 text-emerald-700" />
                  <p className="text-sm font-semibold text-emerald-900">代币信息</p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="edit-token-name">代币名称 *</Label>
                    <Input
                      id="edit-token-name"
                      placeholder="如：亚太债券基金代币"
                      value={draft.tokenInfo.tokenName}
                      onChange={(event) => setDraft({ ...draft, tokenInfo: { ...draft.tokenInfo, tokenName: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-token-symbol">代币符号 *</Label>
                    <Input
                      id="edit-token-symbol"
                      placeholder="如：APBF"
                      value={draft.tokenInfo.tokenSymbol}
                      onChange={(event) => setDraft({ ...draft, tokenInfo: { ...draft.tokenInfo, tokenSymbol: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-token-decimals">精度</Label>
                    <Input
                      id="edit-token-decimals"
                      placeholder="18"
                      value={draft.tokenInfo.decimals}
                      onChange={(event) => setDraft({ ...draft, tokenInfo: { ...draft.tokenInfo, decimals: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-token-supply">数量</Label>
                    <Input
                      id="edit-token-supply"
                      placeholder="如：100000000"
                      value={draft.tokenInfo.totalSupply}
                      onChange={(event) => setDraft({ ...draft, tokenInfo: { ...draft.tokenInfo, totalSupply: event.target.value } })}
                    />
                  </div>
                </div>
              </div>
            )}
            {draft.type === 'dividend' && (
              <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/40 p-4">
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 text-amber-700" />
                  <p className="text-sm font-semibold text-amber-900">分红信息</p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="edit-div-frequency">分红频率 *</Label>
                    <Select
                      value={draft.dividendInfo.dividendFrequency}
                      onValueChange={(value) => setDraft({ ...draft, dividendInfo: { ...draft.dividendInfo, dividendFrequency: value } })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="请选择分红频率" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="monthly">每月</SelectItem>
                        <SelectItem value="quarterly">每季度</SelectItem>
                        <SelectItem value="semi_annual">每半年</SelectItem>
                        <SelectItem value="annual">每年</SelectItem>
                        <SelectItem value="irregular">不定期</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-div-ratio">分红比例 *</Label>
                    <Input
                      id="edit-div-ratio"
                      placeholder="如：4.2% 或 0.042"
                      value={draft.dividendInfo.dividendRatio}
                      onChange={(event) => setDraft({ ...draft, dividendInfo: { ...draft.dividendInfo, dividendRatio: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-div-ex-date">除息日</Label>
                    <Input
                      id="edit-div-ex-date"
                      type="date"
                      value={draft.dividendInfo.exDividendDate}
                      onChange={(event) => setDraft({ ...draft, dividendInfo: { ...draft.dividendInfo, exDividendDate: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-div-pay-date">派息日</Label>
                    <Input
                      id="edit-div-pay-date"
                      type="date"
                      value={draft.dividendInfo.paymentDate}
                      onChange={(event) => setDraft({ ...draft, dividendInfo: { ...draft.dividendInfo, paymentDate: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2 md:col-span-2">
                    <Label htmlFor="edit-div-token">分红代币</Label>
                    <Input
                      id="edit-div-token"
                      placeholder="如：USDC 或 赎回份额对应的代币符号"
                      value={draft.dividendInfo.dividendToken}
                      onChange={(event) => setDraft({ ...draft, dividendInfo: { ...draft.dividendInfo, dividendToken: event.target.value } })}
                    />
                  </div>
                </div>
              </div>
            )}
            {draft.type === 'governance' && (
              <div className="space-y-3 rounded-lg border border-violet-200 bg-violet-50/40 p-4">
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 text-violet-700" />
                  <p className="text-sm font-semibold text-violet-900">治理信息</p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="edit-gov-voting-period">投票周期（小时）*</Label>
                    <Input
                      id="edit-gov-voting-period"
                      placeholder="如：72"
                      value={draft.governanceInfo.votingPeriod}
                      onChange={(event) => setDraft({ ...draft, governanceInfo: { ...draft.governanceInfo, votingPeriod: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-gov-voting-threshold">投票通过阈值（%）*</Label>
                    <Input
                      id="edit-gov-voting-threshold"
                      placeholder="如：51"
                      value={draft.governanceInfo.votingThreshold}
                      onChange={(event) => setDraft({ ...draft, governanceInfo: { ...draft.governanceInfo, votingThreshold: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-gov-proposal-threshold">提案代币持有量阈值</Label>
                    <Input
                      id="edit-gov-proposal-threshold"
                      placeholder="如：100000"
                      value={draft.governanceInfo.proposalThreshold}
                      onChange={(event) => setDraft({ ...draft, governanceInfo: { ...draft.governanceInfo, proposalThreshold: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-gov-execution-delay">执行延迟（小时）</Label>
                    <Input
                      id="edit-gov-execution-delay"
                      placeholder="如：48"
                      value={draft.governanceInfo.executionDelay}
                      onChange={(event) => setDraft({ ...draft, governanceInfo: { ...draft.governanceInfo, executionDelay: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-gov-quorum">法定人数（%）</Label>
                    <Input
                      id="edit-gov-quorum"
                      placeholder="如：30"
                      value={draft.governanceInfo.quorum}
                      onChange={(event) => setDraft({ ...draft, governanceInfo: { ...draft.governanceInfo, quorum: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-gov-timelock">时间锁合约地址</Label>
                    <Input
                      id="edit-gov-timelock"
                      placeholder="0x 开头的时间锁合约地址"
                      value={draft.governanceInfo.timelockAddress}
                      onChange={(event) => setDraft({ ...draft, governanceInfo: { ...draft.governanceInfo, timelockAddress: event.target.value } })}
                      className="font-mono"
                    />
                  </div>
                </div>
              </div>
            )}
            {draft.type === 'nav_oracle' && (
              <div className="space-y-3 rounded-lg border border-sky-200 bg-sky-50/40 p-4">
                <div className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 text-sky-700" />
                  <p className="text-sm font-semibold text-sky-900">NAV 预言机信息</p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="edit-nav-update-freq">NAV 更新频率 *</Label>
                    <Select
                      value={draft.navOracleInfo.navUpdateFrequency}
                      onValueChange={(value) => setDraft({ ...draft, navOracleInfo: { ...draft.navOracleInfo, navUpdateFrequency: value } })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="请选择更新频率" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="realtime">实时</SelectItem>
                        <SelectItem value="hourly">每小时</SelectItem>
                        <SelectItem value="daily">每日</SelectItem>
                        <SelectItem value="weekly">每周</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-nav-data-source">数据来源 *</Label>
                    <Input
                      id="edit-nav-data-source"
                      placeholder="如：基金秘书 T-1 净值"
                      value={draft.navOracleInfo.dataSource}
                      onChange={(event) => setDraft({ ...draft, navOracleInfo: { ...draft.navOracleInfo, dataSource: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-nav-data-feeder">数据写入者地址 *</Label>
                    <Input
                      id="edit-nav-data-feeder"
                      placeholder="0x 开头的写入者地址"
                      value={draft.navOracleInfo.dataFeeder}
                      onChange={(event) => setDraft({ ...draft, navOracleInfo: { ...draft.navOracleInfo, dataFeeder: event.target.value } })}
                      className="font-mono"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-nav-deviation">偏差阈值（%）</Label>
                    <Input
                      id="edit-nav-deviation"
                      placeholder="如：2"
                      value={draft.navOracleInfo.deviationThreshold}
                      onChange={(event) => setDraft({ ...draft, navOracleInfo: { ...draft.navOracleInfo, deviationThreshold: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-nav-heartbeat">心跳间隔（秒）</Label>
                    <Input
                      id="edit-nav-heartbeat"
                      placeholder="如：86400"
                      value={draft.navOracleInfo.heartbeatInterval}
                      onChange={(event) => setDraft({ ...draft, navOracleInfo: { ...draft.navOracleInfo, heartbeatInterval: event.target.value } })}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="edit-nav-backup-feeder">备用写入者地址</Label>
                    <Input
                      id="edit-nav-backup-feeder"
                      placeholder="0x 开头的备用写入者地址"
                      value={draft.navOracleInfo.backupFeeder}
                      onChange={(event) => setDraft({ ...draft, navOracleInfo: { ...draft.navOracleInfo, backupFeeder: event.target.value } })}
                      className="font-mono"
                    />
                  </div>
                </div>
              </div>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="edit-version">版本号</Label>
                <Input
                  id="edit-version"
                  value={draft.version}
                  onChange={(event) => setDraft({ ...draft, version: event.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-tech-lead">技术负责人</Label>
                <Input
                  id="edit-tech-lead"
                  value={draft.techLead}
                  onChange={(event) => setDraft({ ...draft, techLead: event.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-deploy-date">部署日期</Label>
              <Input
                id="edit-deploy-date"
                type="date"
                value={draft.deployDate}
                onChange={(event) => setDraft({ ...draft, deployDate: event.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-description">合约说明</Label>
              <Textarea
                id="edit-description"
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                className="min-h-24"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>
              取消
            </Button>
            <Button onClick={handleEditSubmit}>保存修改</Button>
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
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs">{upgrade.version}</Badge>
                            <span className="text-xs text-gray-500">{upgrade.date}</span>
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
