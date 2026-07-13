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
    frozenShares: number;
    lockedShares: number;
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
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', chain: 'Ethereum', balance: 15000, shares: 14980, nav: 1.0234, annualYield: 4.5, frozenShares: 0, lockedShares: 5000, status: 'active' },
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
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', chain: 'Polygon', balance: 20000, shares: 19950, nav: 1.0234, annualYield: 4.5, frozenShares: 0, lockedShares: 5000, status: 'active' },
      { assetName: '全球AI算力ETF', assetId: '5', assetType: '股票基金及ETF', chain: 'Base', balance: 25000, shares: 18060, nav: 1.3842, annualYield: 18, frozenShares: 0, lockedShares: 5000, status: 'active' },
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
      { assetName: '全球不动产收益基金', assetId: '4', assetType: '不动产基金', chain: 'Arbitrum', balance: 480000, shares: 204638, nav: 2.3456, annualYield: 7.2, frozenShares: 0, lockedShares: 5000, status: 'active' },
      { assetName: '绿色能源基础设施基金', assetId: '6', assetType: '融资租赁资产', chain: 'Arbitrum', balance: 800000, shares: 811359, nav: 0.986, annualYield: 7.8, frozenShares: 0, lockedShares: 5000, status: 'active' },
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
      { assetName: '全球AI算力ETF', assetId: '5', assetType: '股票基金及ETF', chain: 'Base', balance: 0, shares: 18060, nav: 1.3842, annualYield: 18, frozenShares: 18060, lockedShares: 0, status: 'frozen' },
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
  {
    id: 'iw7',
    address: '0x11FFEEddCCbBAa556677889900AaBbCcDdEeFf0',
    chain: 'Ethereum',
    investorId: 'inv-019',
    investorName: '深圳前海科技基金',
    investorType: 'institutional',
    investorEmail: 'ops@qh-techfund.com',
    status: 'active',
    balance: 7200000,
    addedAt: '2026-03-22',
    lastActivity: '2026-06-18',
    holdings: [
      { assetName: '亚洲美元债券优选基金', assetId: '2', assetType: '固定收益基金', chain: 'Ethereum', balance: 4800000, shares: 4885780, nav: 0.9825, annualYield: 8.5, frozenShares: 0, lockedShares: 200000, status: 'active' },
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', chain: 'Ethereum', balance: 2400000, shares: 2344516, nav: 1.0234, annualYield: 4.5, frozenShares: 0, lockedShares: 100000, status: 'active' },
    ],
  },
  {
    id: 'iw8',
    address: '0x22AaBb0011CcdD223344ee55Ff6677889900aAbb',
    chain: 'Arbitrum',
    investorId: 'inv-020',
    investorName: '大湾区稳健资本',
    investorType: 'institutional',
    investorEmail: 'contact@gba-steady.com',
    status: 'frozen',
    balance: 0,
    addedAt: '2026-04-02',
    lastActivity: '2026-06-05',
    holdings: [
      { assetName: '绿色能源基础设施基金', assetId: '6', assetType: '融资租赁资产', chain: 'Arbitrum', balance: 0, shares: 1850000, nav: 0.986, annualYield: 7.8, frozenShares: 1850000, lockedShares: 0, status: 'frozen' },
    ],
  },
  {
    id: 'iw9',
    address: '0x33Cc44Dd55Ee66Ff77889900aA11bB22cC33dD44',
    chain: 'Arbitrum',
    investorId: 'inv-021',
    investorName: '杭州数字资产合伙',
    investorType: 'accredited',
    investorEmail: 'pm@hz-dap.com',
    status: 'pending',
    balance: 0,
    addedAt: '2026-06-20',
    lastActivity: '2026-06-20',
    holdings: [],
    targetAssetId: '6',
    targetAssetName: '绿色能源基础设施基金',
  },
  {
    id: 'iw10',
    address: '0x44dD55Ee66Ff77889900aA11bB22cC33dD44eE55',
    chain: 'Arbitrum',
    investorId: 'inv-022',
    investorName: '新加坡南洋家族办公室',
    investorType: 'institutional',
    investorEmail: 'advisor@ny-fo.sg',
    status: 'active',
    balance: 3600000,
    addedAt: '2026-02-11',
    lastActivity: '2026-06-19',
    holdings: [
      { assetName: '亚太科技股权基金', assetId: '3', assetType: '公司股权', chain: 'Arbitrum', balance: 3600000, shares: 3383000, nav: 1.0642, annualYield: 15, frozenShares: 0, lockedShares: 300000, status: 'active' },
    ],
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
    status: 'active' | 'frozen' | 'pending';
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
    balance: 45000,
    addedAt: '2026-02-15',
    lastActivity: '2026-05-15',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', issuerName: '环球资产管理有限公司', chain: 'Ethereum', balance: 15000, shares: 14980, nav: 1.0234, annualYield: 4.5, status: 'active', rwaProductId: 'RWA-001' },
      { assetName: '欧元货币市场基金', assetId: '1c', assetType: '货币市场基金', issuerName: '欧洲资产管理有限公司', chain: 'Ethereum', balance: 30000, shares: 28950, nav: 1.036, annualYield: 3.8, status: 'active', rwaProductId: 'RWA-001C' },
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
    balance: 125000,
    addedAt: '2026-02-20',
    lastActivity: '2026-05-14',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', issuerName: '环球资产管理有限公司', chain: 'Polygon', balance: 20000, shares: 19950, nav: 1.0234, annualYield: 4.5, status: 'active', rwaProductId: 'RWA-001' },
      { assetName: '亚太美元货币基金', assetId: '1b', assetType: '货币市场基金', issuerName: '亚太资产管理有限公司', chain: 'Polygon', balance: 80000, shares: 79760, nav: 1.003, annualYield: 4.2, status: 'active', rwaProductId: 'RWA-001B' },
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
    balance: 2680000,
    addedAt: '2026-01-05',
    lastActivity: '2026-05-20',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', issuerName: '环球资产管理有限公司', chain: 'Arbitrum', balance: 580000, shares: 566812, nav: 1.0234, annualYield: 4.5, status: 'active', rwaProductId: 'RWA-001' },
      { assetName: '高收益债券精选基金', assetId: '2', assetType: '固定收益基金', issuerName: '环球债券投资有限公司', chain: 'Arbitrum', balance: 600000, shares: 198020, nav: 3.03, annualYield: 8.5, status: 'active', rwaProductId: 'RWA-002' },
      { assetName: '全球不动产收益基金', assetId: '4', assetType: '不动产基金', issuerName: '环球不动产伙伴有限公司', chain: 'Arbitrum', balance: 480000, shares: 204638, nav: 2.3456, annualYield: 7.2, status: 'active', rwaProductId: 'RWA-004' },
      { assetName: '绿色能源基础设施基金', assetId: '6', assetType: '融资租赁资产', issuerName: '绿能资本集团', chain: 'Arbitrum', balance: 1020000, shares: 1034483, nav: 0.986, annualYield: 7.8, status: 'active', rwaProductId: 'RWA-006' },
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
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', issuerName: '环球资产管理有限公司', chain: 'Base', balance: 350000, shares: 342000, nav: 1.0234, annualYield: 4.5, status: 'frozen', rwaProductId: 'RWA-001' },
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
    balance: 52000,
    addedAt: '2026-05-12',
    lastActivity: '2026-05-12',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', issuerName: '环球资产管理有限公司', chain: 'Polygon', balance: 0, shares: 0, nav: 1.0234, annualYield: 4.5, status: 'pending', rwaProductId: 'RWA-001' },
      { assetName: '亚太美元货币基金', assetId: '1b', assetType: '货币市场基金', issuerName: '亚太资产管理有限公司', chain: 'Polygon', balance: 52000, shares: 51845, nav: 1.003, annualYield: 4.2, status: 'active', rwaProductId: 'RWA-001B' },
    ],
  },
  {
    id: 'aw6',
    address: '0x99887766554433221100AABBCCDDEEFF11223344',
    chain: 'Ethereum',
    investorId: 'inv-006',
    investorName: '上海联和投资',
    investorType: 'institutional',
    investorEmail: 'contact@shlianhe.com',
    status: 'active',
    balance: 1030000,
    addedAt: '2026-01-15',
    lastActivity: '2026-05-22',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', issuerName: '环球资产管理有限公司', chain: 'Ethereum', balance: 680000, shares: 664458, nav: 1.0234, annualYield: 4.5, status: 'active', rwaProductId: 'RWA-001' },
      { assetName: '亚太美元货币基金', assetId: '1b', assetType: '货币市场基金', issuerName: '亚太资产管理有限公司', chain: 'Polygon', balance: 350000, shares: 348953, nav: 1.003, annualYield: 4.2, status: 'active', rwaProductId: 'RWA-001B' },
    ],
  },
  {
    id: 'aw7',
    address: '0x5566778899AABBCCDDEEFF001122334455667788',
    chain: 'Ethereum',
    investorId: 'inv-007',
    investorName: '深圳前海基金',
    investorType: 'institutional',
    investorEmail: 'service@qh-fund.com',
    status: 'active',
    balance: 675000,
    addedAt: '2026-02-08',
    lastActivity: '2026-05-18',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '全球美元货币市场基金', assetId: '1', assetType: '货币市场基金', issuerName: '环球资产管理有限公司', chain: 'Ethereum', balance: 425000, shares: 415281, nav: 1.0234, annualYield: 4.5, status: 'active', rwaProductId: 'RWA-001' },
      { assetName: '亚太美元货币基金', assetId: '1b', assetType: '货币市场基金', issuerName: '亚太资产管理有限公司', chain: 'Polygon', balance: 250000, shares: 249252, nav: 1.003, annualYield: 4.2, status: 'active', rwaProductId: 'RWA-001B' },
    ],
  },
  {
    id: 'aw8',
    address: '0xAABBCCDD11223344556677889900AABBCCDDEEFF',
    chain: 'Polygon',
    investorId: 'inv-008',
    investorName: '新加坡主权基金',
    investorType: 'institutional',
    investorEmail: 'info@sg-sovereignfund.sg',
    status: 'active',
    balance: 1200000,
    addedAt: '2026-01-10',
    lastActivity: '2026-05-25',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '亚太美元货币基金', assetId: '1b', assetType: '货币市场基金', issuerName: '亚太资产管理有限公司', chain: 'Polygon', balance: 1200000, shares: 1196408, nav: 1.003, annualYield: 4.2, status: 'active', rwaProductId: 'RWA-001B' },
    ],
  },
  {
    id: 'aw9',
    address: '0x11223344556677889900AABBCCDDEEFF11223344',
    chain: 'Polygon',
    investorId: 'inv-009',
    investorName: '香港惠理基金',
    investorType: 'institutional',
    investorEmail: 'contact@value-partners.hk',
    status: 'active',
    balance: 850000,
    addedAt: '2026-02-01',
    lastActivity: '2026-05-21',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '亚太美元货币基金', assetId: '1b', assetType: '货币市场基金', issuerName: '亚太资产管理有限公司', chain: 'Polygon', balance: 850000, shares: 847458, nav: 1.003, annualYield: 4.2, status: 'active', rwaProductId: 'RWA-001B' },
    ],
  },
  {
    id: 'aw10',
    address: '0xFFEEDDCCBBAA99887766554433221100FFEEDDCC',
    chain: 'Polygon',
    investorId: 'inv-010',
    investorName: '大湾区资管',
    investorType: 'institutional',
    investorEmail: 'service@gba-am.com',
    status: 'active',
    balance: 520000,
    addedAt: '2026-03-05',
    lastActivity: '2026-05-19',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '亚太美元货币基金', assetId: '1b', assetType: '货币市场基金', issuerName: '亚太资产管理有限公司', chain: 'Polygon', balance: 520000, shares: 518445, nav: 1.003, annualYield: 4.2, status: 'active', rwaProductId: 'RWA-001B' },
    ],
  },
  {
    id: 'aw11',
    address: '0x1234567890ABCDEF1234567890ABCDEF12345678',
    chain: 'Ethereum',
    investorId: 'inv-011',
    investorName: '欧洲投资集团',
    investorType: 'institutional',
    investorEmail: 'contact@eu-invest.com',
    status: 'active',
    balance: 950000,
    addedAt: '2026-01-18',
    lastActivity: '2026-05-23',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '欧元货币市场基金', assetId: '1c', assetType: '货币市场基金', issuerName: '欧洲资产管理有限公司', chain: 'Ethereum', balance: 450000, shares: 434352, nav: 1.036, annualYield: 3.8, status: 'active', rwaProductId: 'RWA-001C' },
      { assetName: '欧洲红利股基金', assetId: '3d', assetType: '股票基金及ETF', issuerName: '欧洲红利投资有限公司', chain: 'Ethereum', balance: 500000, shares: 312500, nav: 1.6, annualYield: 6.2, status: 'active', rwaProductId: 'RWA-003D' },
    ],
  },
  {
    id: 'aw12',
    address: '0x9876543210FEDCBA9876543210FEDCBA98765432',
    chain: 'Arbitrum',
    investorId: 'inv-012',
    investorName: '亚洲债券基金',
    investorType: 'institutional',
    investorEmail: 'contact@asia-bond.com',
    status: 'active',
    balance: 1500000,
    addedAt: '2026-02-05',
    lastActivity: '2026-05-24',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '亚洲美元债券基金', assetId: '2b', assetType: '固定收益基金', issuerName: '亚洲债券投资有限公司', chain: 'Arbitrum', balance: 600000, shares: 222222, nav: 2.7, annualYield: 5.8, status: 'active', rwaProductId: 'RWA-002B' },
      { assetName: '投资级公司债券基金', assetId: '2c', assetType: '固定收益基金', issuerName: '投资级债券管理有限公司', chain: 'Arbitrum', balance: 500000, shares: 450450, nav: 1.11, annualYield: 4.2, status: 'active', rwaProductId: 'RWA-002C' },
      { assetName: '新兴市场本币债基金', assetId: '2d', assetType: '固定收益基金', issuerName: '新兴市场债券有限公司', chain: 'Arbitrum', balance: 400000, shares: 380952, nav: 1.05, annualYield: 6.5, status: 'active', rwaProductId: 'RWA-002D' },
    ],
  },
  {
    id: 'aw13',
    address: '0x55AAFF0011BBEE2233CCDD4455EEFF6677AABB88',
    chain: 'Polygon',
    investorId: 'inv-013',
    investorName: '科技成长基金',
    investorType: 'institutional',
    investorEmail: 'contact@tech-growth.com',
    status: 'active',
    balance: 2000000,
    addedAt: '2026-01-20',
    lastActivity: '2026-05-25',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '亚洲科技股权基金', assetId: '3', assetType: '股票基金及ETF', issuerName: '亚洲科技投资有限公司', chain: 'Polygon', balance: 700000, shares: 466667, nav: 1.5, annualYield: 15, status: 'active', rwaProductId: 'RWA-003' },
      { assetName: '美国大盘股指数基金', assetId: '3b', assetType: '股票基金及ETF', issuerName: '美国指数投资有限公司', chain: 'Polygon', balance: 600000, shares: 300000, nav: 2.0, annualYield: 10, status: 'active', rwaProductId: 'RWA-003B' },
      { assetName: '全球AI与半导体ETF', assetId: '3c', assetType: '股票基金及ETF', issuerName: 'AI科技投资有限公司', chain: 'Polygon', balance: 700000, shares: 280000, nav: 2.5, annualYield: 18, status: 'active', rwaProductId: 'RWA-003C' },
    ],
  },
  {
    id: 'aw14',
    address: '0xAA00BB11CC22DD33EE44FF5500661177228899AA',
    chain: 'Base',
    investorId: 'inv-014',
    investorName: '私募股权基金',
    investorType: 'institutional',
    investorEmail: 'contact@pe-fund.com',
    status: 'active',
    balance: 3500000,
    addedAt: '2026-01-10',
    lastActivity: '2026-05-20',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '科技公司股权代币 A', assetId: '4b', assetType: '私募股权', issuerName: '科技股权管理有限公司', chain: 'Base', balance: 1200000, shares: 60000, nav: 20.0, annualYield: 25, status: 'active', rwaProductId: 'RWA-004B' },
      { assetName: '医疗器械公司股权', assetId: '4c', assetType: '私募股权', issuerName: '医疗健康投资有限公司', chain: 'Base', balance: 1000000, shares: 50000, nav: 20.0, annualYield: 22, status: 'active', rwaProductId: 'RWA-004C' },
      { assetName: '新能源产业股权基金', assetId: '4d', assetType: '私募股权', issuerName: '新能源投资有限公司', chain: 'Base', balance: 1300000, shares: 65000, nav: 20.0, annualYield: 28, status: 'active', rwaProductId: 'RWA-004D' },
    ],
  },
  {
    id: 'aw15',
    address: '0xBB99CC88DD77EE66FF550044113322AA11BB22CC',
    chain: 'Arbitrum',
    investorId: 'inv-015',
    investorName: '融资租赁基金',
    investorType: 'institutional',
    investorEmail: 'contact@lease-fund.com',
    status: 'active',
    balance: 2200000,
    addedAt: '2026-02-15',
    lastActivity: '2026-05-22',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '商用设备融资租赁', assetId: '5', assetType: '融资租赁资产', issuerName: '商用租赁有限公司', chain: 'Arbitrum', balance: 800000, shares: 784314, nav: 1.02, annualYield: 8.0, status: 'active', rwaProductId: 'RWA-005' },
      { assetName: '医疗器械租赁资产', assetId: '5b', assetType: '融资租赁资产', issuerName: '医疗租赁有限公司', chain: 'Arbitrum', balance: 700000, shares: 686275, nav: 1.02, annualYield: 8.5, status: 'active', rwaProductId: 'RWA-005B' },
      { assetName: '数据中心设备租赁', assetId: '5c', assetType: '融资租赁资产', issuerName: '数据中心租赁有限公司', chain: 'Arbitrum', balance: 700000, shares: 686275, nav: 1.02, annualYield: 9.0, status: 'active', rwaProductId: 'RWA-005C' },
    ],
  },
  {
    id: 'aw16',
    address: '0xCC88DD77EE66FF550044113322AA11BB22CC33DD',
    chain: 'Polygon',
    investorId: 'inv-016',
    investorName: '信贷投资基金',
    investorType: 'institutional',
    investorEmail: 'contact@credit-fund.com',
    status: 'active',
    balance: 1800000,
    addedAt: '2026-03-01',
    lastActivity: '2026-05-19',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '企业过桥贷款基金', assetId: '6', assetType: '私募信贷', issuerName: '过桥贷款有限公司', chain: 'Polygon', balance: 600000, shares: 588235, nav: 1.02, annualYield: 12, status: 'active', rwaProductId: 'RWA-006' },
      { assetName: '杠杆收购贷款基金', assetId: '6b', assetType: '私募信贷', issuerName: '杠杆收购有限公司', chain: 'Polygon', balance: 700000, shares: 686275, nav: 1.02, annualYield: 15, status: 'active', rwaProductId: 'RWA-006B' },
      { assetName: '房地产抵押贷款', assetId: '6c', assetType: '私募信贷', issuerName: '房地产信贷有限公司', chain: 'Polygon', balance: 500000, shares: 490196, nav: 1.02, annualYield: 10, status: 'active', rwaProductId: 'RWA-006C' },
    ],
  },
  {
    id: 'aw17',
    address: '0xDD77EE66FF550044113322AA11BB22CC33DD44EE',
    chain: 'Ethereum',
    investorId: 'inv-017',
    investorName: '成长型股权基金',
    investorType: 'institutional',
    investorEmail: 'contact@growth-pe.com',
    status: 'active',
    balance: 4000000,
    addedAt: '2026-01-08',
    lastActivity: '2026-05-24',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '成长型股权基金 I', assetId: '7', assetType: '私募股权', issuerName: '成长型投资有限公司', chain: 'Ethereum', balance: 1500000, shares: 75000, nav: 20.0, annualYield: 30, status: 'active', rwaProductId: 'RWA-007' },
      { assetName: '并购股权基金', assetId: '7b', assetType: '私募股权', issuerName: '并购投资有限公司', chain: 'Ethereum', balance: 1300000, shares: 65000, nav: 20.0, annualYield: 28, status: 'active', rwaProductId: 'RWA-007B' },
      { assetName: '不良资产收购基金', assetId: '7c', assetType: '私募股权', issuerName: '不良资产投资有限公司', chain: 'Ethereum', balance: 1200000, shares: 60000, nav: 20.0, annualYield: 25, status: 'active', rwaProductId: 'RWA-007C' },
    ],
  },
  {
    id: 'aw18',
    address: '0xEE66FF550044113322AA11BB22CC33DD44EE55FF',
    chain: 'Base',
    investorId: 'inv-018',
    investorName: '不动产投资基金',
    investorType: 'institutional',
    investorEmail: 'contact@re-fund.com',
    status: 'active',
    balance: 3200000,
    addedAt: '2026-01-12',
    lastActivity: '2026-05-21',
    totalFrozenBalance: 0,
    holdings: [
      { assetName: '全球不动产收益基金', assetId: '4', assetType: '不动产基金', issuerName: '环球不动产伙伴有限公司', chain: 'Base', balance: 1200000, shares: 511633, nav: 2.3456, annualYield: 7.2, status: 'active', rwaProductId: 'RWA-004' },
      { assetName: '美国物流地产基金', assetId: '8', assetType: '不动产基金', issuerName: '美国物流地产有限公司', chain: 'Base', balance: 2000000, shares: 800000, nav: 2.5, annualYield: 6.8, status: 'active', rwaProductId: 'RWA-008' },
    ],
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
