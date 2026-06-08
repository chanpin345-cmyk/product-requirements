export type SharedLifecycleStatus =
  | 'active'
  | 'rejected'
  | 'pending_review'
  | 'pending_launch'
  | 'suspended'
  | 'liquidating';

export interface SharedRwaAsset {
  id: string;
  name: string;
  englishName: string;
  code: string;
  type: string;
  issuer: string;
  issuerCode: string;
  lifecycleStatus: SharedLifecycleStatus;
  adminStatus: 'active' | 'pending_launch' | 'suspended' | 'closed';
  issuerStatus: 'active' | 'pending_launch' | 'suspended' | 'closed' | 'draft' | 'pending_review' | 'approved' | 'rejected';
  auditStatus?: string;
  totalShares: number;
  nav: number;
  marketCap: number;
  investorCount: number;
  chainId: string;
  chains: string[];
  createdAt: string;
  annualYield: number;
  minInvestment: number;
  description: string;
}

export const SHARED_RWA_ASSETS: SharedRwaAsset[] = [
  {
    id: '1',
    name: '全球美元货币市场基金',
    englishName: 'Global USD Money Market Fund',
    code: 'MMF-Global-USD',
    type: '货币市场基金',
    issuer: '环球资产管理有限公司',
    issuerCode: 'ISS-GAM-001',
    lifecycleStatus: 'active',
    adminStatus: 'active',
    issuerStatus: 'active',
    auditStatus: 'trading',
    totalShares: 15234789.23,
    nav: 1.0234,
    marketCap: 15593000,
    investorCount: 1523,
    chainId: 'ethereum',
    chains: ['Ethereum', 'Polygon'],
    createdAt: '2026-01-15',
    annualYield: 4.5,
    minInvestment: 100,
    description: '投资于短期美元货币市场工具，适合作为低波动、高流动性配置资产。',
  },
  {
    id: '2',
    name: '亚洲美元债券优选基金',
    englishName: 'Asia USD Bond Select Fund',
    code: 'ASF-Asia-USD',
    type: '固定收益基金',
    issuer: '亚太资本控股有限公司',
    issuerCode: 'ISS-APC-002',
    lifecycleStatus: 'rejected',
    adminStatus: 'suspended',
    issuerStatus: 'rejected',
    auditStatus: 'revision',
    totalShares: 4180000,
    nav: 0.9825,
    marketCap: 4106850,
    investorCount: 86,
    chainId: 'polygon',
    chains: ['Polygon'],
    createdAt: '2026-04-18',
    annualYield: 8.5,
    minInvestment: 10000,
    description: '亚太美元债券组合，当前因补充托管与估值材料被退回修改。',
  },
  {
    id: '3',
    name: '亚太科技股权基金',
    englishName: 'APAC Technology Equity Fund',
    code: 'APE-Tech-APAC',
    type: '公司股权',
    issuer: '科创投资管理有限公司',
    issuerCode: 'ISS-TEC-003',
    lifecycleStatus: 'pending_review',
    adminStatus: 'pending_launch',
    issuerStatus: 'pending_review',
    auditStatus: 'pending_sfc_review',
    totalShares: 12850000,
    nav: 1.0642,
    marketCap: 13674970,
    investorCount: 143,
    chainId: 'arbitrum',
    chains: ['Arbitrum'],
    createdAt: '2026-04-19',
    annualYield: 15,
    minInvestment: 50000,
    description: '面向合格投资者的科技股权类 RWA，正在进行平台与监管双重审核。',
  },
  {
    id: '4',
    name: '全球不动产收益基金',
    englishName: 'Global Real Estate Income Fund',
    code: 'CE-Global-RE',
    type: '不动产基金',
    issuer: '环球不动产伙伴有限公司',
    issuerCode: 'ISS-GRE-004',
    lifecycleStatus: 'pending_launch',
    adminStatus: 'pending_launch',
    issuerStatus: 'pending_launch',
    auditStatus: 'platform_final_approved',
    totalShares: 2345678.9,
    nav: 2.3456,
    marketCap: 5501000,
    investorCount: 41,
    chainId: 'arbitrum',
    chains: ['Arbitrum'],
    createdAt: '2026-03-10',
    annualYield: 7.2,
    minInvestment: 10000,
    description: '产品资料已齐备，处于上线前最终校验阶段。',
  },
  {
    id: '5',
    name: '全球AI算力ETF',
    englishName: 'Global AI Compute ETF',
    code: 'AIE-ETF-Global',
    type: '股票基金及ETF',
    issuer: 'AI Ventures ETF',
    issuerCode: 'ISS-AIV-005',
    lifecycleStatus: 'suspended',
    adminStatus: 'suspended',
    issuerStatus: 'suspended',
    auditStatus: 'approved',
    totalShares: 8200000,
    nav: 1.3842,
    marketCap: 11350440,
    investorCount: 638,
    chainId: 'base',
    chains: ['Base'],
    createdAt: '2026-04-20',
    annualYield: 18,
    minInvestment: 1000,
    description: '已上线产品，当前因异常波动与公告整改处于暂停交易状态。',
  },
  {
    id: '6',
    name: '绿色能源基础设施基金',
    englishName: 'Green Energy Infrastructure Fund',
    code: 'GEIF-Infra-01',
    type: '融资租赁资产',
    issuer: '绿能资本集团',
    issuerCode: 'ISS-GEI-006',
    lifecycleStatus: 'liquidating',
    adminStatus: 'closed',
    issuerStatus: 'closed',
    auditStatus: 'approved',
    totalShares: 5800000,
    nav: 0.986,
    marketCap: 5718800,
    investorCount: 286,
    chainId: 'arbitrum',
    chains: ['Arbitrum'],
    createdAt: '2025-09-08',
    annualYield: 7.8,
    minInvestment: 10000,
    description: '项目已进入清算和资产回收阶段，暂停新增认购，仅保留清算与分配流程。',
  },
];

export const SHARED_TASK_STATUS_OPTIONS: Array<{
  value: SharedLifecycleStatus;
  label: string;
}> = [
  { value: 'active', label: '已上线' },
  { value: 'rejected', label: '已驳回' },
  { value: 'pending_review', label: '审核中' },
  { value: 'suspended', label: '暂停中' },
  { value: 'liquidating', label: '清算中' },
];

export function getSharedAssetById(id: string) {
  return SHARED_RWA_ASSETS.find((asset) => asset.id === id);
}

export function getLifecycleStatusLabel(status: SharedLifecycleStatus) {
  return SHARED_TASK_STATUS_OPTIONS.find((item) => item.value === status)?.label || status;
}

export const SHARED_WHITELIST_ASSETS = SHARED_RWA_ASSETS.map((asset) => ({
  id: asset.id,
  name: asset.name,
  code: asset.code,
  chain: asset.chains[0] || 'Ethereum',
}));

export interface SharedIssuerWhitelistWalletEntry {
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
  holdings: Array<{
    assetName: string;
    assetId: string;
    assetType: string;
    chain: string;
    balance: number;
    shares: number;
    nav: number;
    annualYield: number;
    status: 'active' | 'frozen';
  }>;
  targetAssetId?: string;
  targetAssetName?: string;
  rejectedReason?: string;
  approvedAt?: string;
  approvedBy?: string;
}

export const SHARED_ISSUER_WHITELIST_WALLETS: SharedIssuerWhitelistWalletEntry[] = [
  {
    id: 'iw1',
    address: '0x1a2B3c4D5e6F7890AbCdEf1234567890aBcDeF12',
    chain: 'Ethereum',
    investorId: 'inv-001',
    investorName: '张三',
    investorType: 'retail',
    investorEmail: 'zhangsan@example.com',
    status: 'active',
    balance: 15000,
    addedAt: '2026-02-15',
    lastActivity: '2026-05-15',
    holdings: [
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', chain: 'Ethereum', balance: 15000, shares: 14980, nav: 1.0234, annualYield: 4.5, status: 'active' },
    ],
  },
  {
    id: 'iw2',
    address: '0x5e6F7g8H9i0J1k2L3m4N5o6P7q8R9s0T1u2V3w',
    chain: 'Polygon',
    investorId: 'inv-002',
    investorName: '李四',
    investorType: 'accredited',
    investorEmail: 'lisi@example.com',
    status: 'active',
    balance: 45000,
    addedAt: '2026-02-20',
    lastActivity: '2026-05-14',
    holdings: [
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', chain: 'Polygon', balance: 20000, shares: 19950, nav: 1.0234, annualYield: 4.5, status: 'active' },
      { assetName: '全球AI算力ETF', assetId: '5', assetType: '股票基金及ETF', chain: 'Base', balance: 25000, shares: 18060, nav: 1.3842, annualYield: 18, status: 'active' },
    ],
  },
  {
    id: 'iw3',
    address: '0x9a0B1c2D3e4F567890AbCdEf1234567890AbCd12',
    chain: 'Arbitrum',
    investorId: 'inv-003',
    investorName: '北京创新资本',
    investorType: 'institutional',
    investorEmail: 'contact@bjcapital.com',
    status: 'active',
    balance: 1280000,
    addedAt: '2026-01-05',
    lastActivity: '2026-05-20',
    holdings: [
      { assetName: '全球不动产收益基金', assetId: '4', assetType: '不动产基金', chain: 'Arbitrum', balance: 480000, shares: 204638, nav: 2.3456, annualYield: 7.2, status: 'active' },
      { assetName: '绿色能源基础设施基金', assetId: '6', assetType: '融资租赁资产', chain: 'Arbitrum', balance: 800000, shares: 811359, nav: 0.986, annualYield: 7.8, status: 'active' },
    ],
  },
  {
    id: 'iw4',
    address: '0xAa1Bb2Cc3Dd4Ee5Ff6Gg7Hh8Ii9Jj0Kk1Ll2Mm3',
    chain: 'Arbitrum',
    investorId: 'inv-004',
    investorName: '王五',
    investorType: 'institutional',
    investorEmail: 'wangwu@fund.cn',
    status: 'frozen',
    balance: 0,
    addedAt: '2026-03-02',
    lastActivity: '2026-04-10',
    holdings: [
      { assetName: '全球AI算力ETF', assetId: '5', assetType: '股票基金及ETF', chain: 'Base', balance: 0, shares: 0, nav: 1.3842, annualYield: 18, status: 'frozen' },
    ],
  },
  {
    id: 'iw5',
    address: '0x7788AABBCCDDEEFF0011223344556677889900AB',
    chain: 'Polygon',
    investorId: 'inv-005',
    investorName: '陈静',
    investorType: 'accredited',
    investorEmail: 'chenjing@example.com',
    status: 'pending',
    balance: 0,
    addedAt: '2026-05-12',
    lastActivity: '2026-05-12',
    holdings: [],
    targetAssetId: '4',
    targetAssetName: '全球不动产收益基金',
  },
  {
    id: 'iw6',
    address: '0xDDCCBBAA99887766554433221100FFEEDDCCBBAA',
    chain: 'Polygon',
    investorId: 'inv-006',
    investorName: '孙晓明',
    investorType: 'retail',
    investorEmail: 'sunxm@example.com',
    status: 'rejected',
    balance: 0,
    addedAt: '2026-05-09',
    lastActivity: '2026-05-10',
    holdings: [],
    targetAssetId: '3',
    targetAssetName: '亚太科技股权基金',
    rejectedReason: '钱包地址与实名信息不匹配，需重新提交合规证明。',
  },
];

export interface SharedAdminWhitelistWallet {
  id: string;
  address: string;
  chain: string;
  investorId: string;
  investorName: string;
  investorType: 'retail' | 'accredited' | 'institutional';
  investorEmail: string;
  status: 'active' | 'frozen' | 'pending';
  balance: number;
  addedAt: string;
  lastActivity: string;
  totalFrozenBalance: number;
  holdings: Array<{
    assetName: string;
    assetId: string;
    assetType: string;
    issuerName: string;
    chain: string;
    balance: number;
    shares: number;
    nav: number;
    annualYield: number;
    status: 'active' | 'frozen';
    rwaProductId: string;
  }>;
}

export const SHARED_ADMIN_WHITELIST_WALLETS: SharedAdminWhitelistWallet[] = [
  {
    id: 'aw1',
    address: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD38',
    chain: 'Ethereum',
    investorId: 'inv-001',
    investorName: '张三',
    investorType: 'retail',
    investorEmail: 'zhangsan@example.com',
    status: 'active',
    balance: 15000,
    addedAt: '2026-02-15',
    lastActivity: '2026-05-15',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', issuerName: '环球资产管理有限公司', chain: 'Ethereum', balance: 15000, shares: 14980, nav: 1.0234, annualYield: 4.5, status: 'active', rwaProductId: 'RWA-001' },
    ],
  },
  {
    id: 'aw2',
    address: '0x5e6F7g8H9i0J1k2L3m4N5o6P7q8R9s0T1u2V3w',
    chain: 'Polygon',
    investorId: 'inv-002',
    investorName: '李四',
    investorType: 'accredited',
    investorEmail: 'lisi@example.com',
    status: 'active',
    balance: 45000,
    addedAt: '2026-02-20',
    lastActivity: '2026-05-14',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', issuerName: '环球资产管理有限公司', chain: 'Polygon', balance: 20000, shares: 19950, nav: 1.0234, annualYield: 4.5, status: 'active', rwaProductId: 'RWA-001' },
      { assetName: '全球AI算力ETF', assetId: '5', assetType: '股票基金及ETF', issuerName: 'AI Ventures ETF', chain: 'Base', balance: 25000, shares: 18060, nav: 1.3842, annualYield: 18, status: 'active', rwaProductId: 'RWA-005' },
    ],
  },
  {
    id: 'aw3',
    address: '0xDDCCBBAA99887766554433221100FFEEDDCCBBAA',
    chain: 'Arbitrum',
    investorId: 'inv-003',
    investorName: '北京创新资本',
    investorType: 'institutional',
    investorEmail: 'contact@bjcapital.com',
    status: 'active',
    balance: 1280000,
    addedAt: '2026-01-05',
    lastActivity: '2026-05-20',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '全球不动产收益基金', assetId: '4', assetType: '不动产基金', issuerName: '环球不动产伙伴有限公司', chain: 'Arbitrum', balance: 480000, shares: 204638, nav: 2.3456, annualYield: 7.2, status: 'active', rwaProductId: 'RWA-004' },
      { assetName: '绿色能源基础设施基金', assetId: '6', assetType: '融资租赁资产', issuerName: '绿能资本集团', chain: 'Arbitrum', balance: 800000, shares: 811359, nav: 0.986, annualYield: 7.8, status: 'active', rwaProductId: 'RWA-006' },
    ],
  },
  {
    id: 'aw4',
    address: '0xABCDEF1234567890ABCDEF1234567890ABCDEF12',
    chain: 'Base',
    investorId: 'inv-004',
    investorName: '王五',
    investorType: 'institutional',
    investorEmail: 'wangwu@fund.cn',
    status: 'frozen',
    balance: 0,
    addedAt: '2026-03-02',
    lastActivity: '2026-04-10',
    totalFrozenBalance: 350000,
    holdings: [
      { assetName: '全球AI算力ETF', assetId: '5', assetType: '股票基金及ETF', issuerName: 'AI Ventures ETF', chain: 'Base', balance: 0, shares: 0, nav: 1.3842, annualYield: 18, status: 'frozen', rwaProductId: 'RWA-005' },
    ],
  },
  {
    id: 'aw5',
    address: '0xFEEDFACECAFEBABE0123456789ABCDEF0123456',
    chain: 'Polygon',
    investorId: 'inv-005',
    investorName: '陈静',
    investorType: 'accredited',
    investorEmail: 'chenjing@example.com',
    status: 'pending',
    balance: 0,
    addedAt: '2026-05-12',
    lastActivity: '2026-05-12',
    totalFrozenBalance: 0,
    holdings: [],
  },
];

export function getTopWalletHoldingsForAsset(assetId: string, limit = 5) {
  return SHARED_ADMIN_WHITELIST_WALLETS
    .flatMap((wallet) =>
      wallet.holdings
        .filter((holding) => holding.assetId === assetId)
        .map((holding) => ({
          walletAddress: wallet.address,
          chain: wallet.chain,
          investorName: wallet.investorName,
          investorType: wallet.investorType,
          shares: holding.shares,
          balance: holding.balance,
          status: holding.status,
        })),
    )
    .sort((a, b) => b.shares - a.shares)
    .slice(0, limit);
}
