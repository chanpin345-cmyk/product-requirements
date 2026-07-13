// ===== 演示模式 Mock 数据引擎 =====
// 提供全平台各页面所需的假数据，支持按角色动态切换

import { DemoRole } from '@/contexts/demo-mode-context';

// ===== 产品/资产数据 =====
export interface MockProduct {
  id: string;
  name: string;
  nameEn: string;
  code: string;
  type: 'money_market' | 'fixed_income' | 'equity' | 'corporate_equity' | 'finance_lease' | 'alternative';
  typeLabel: string;
  nav: number;
  navChange: number;
  apy: number;
  totalShares: number;
  marketCap: number;
  investorCount: number;
  minInvestment: number;
  riskLevel: 'low' | 'medium' | 'high';
  status: 'active' | 'upcoming' | 'frozen';
  issuer: string;
  chain: string;
  createdAt: string;
  nextDividendDate: string;
  description: string;
}

export const MOCK_PRODUCTS: MockProduct[] = [
  {
    id: 'p1',
    name: '全球美元货币市场基金',
    nameEn: 'Global USD Money Market Fund',
    code: 'MMF-USD',
    type: 'money_market',
    typeLabel: '货币市场基金',
    nav: 1.0234,
    navChange: 0.02,
    apy: 5.25,
    totalShares: 15234789.23,
    marketCap: 15593000,
    investorCount: 1523,
    minInvestment: 100,
    riskLevel: 'low',
    status: 'active',
    issuer: 'FinTech Capital Ltd.',
    chain: 'Ethereum',
    createdAt: '2026-01-15',
    nextDividendDate: '2026-05-01',
    description: '投资于短期美元货币市场工具，包括国库券、商业票据和银行定期存单。低风险、高流动性，适合保守型投资者。',
  },
  {
    id: 'p2',
    name: '亚太投资级债券基金',
    nameEn: 'Asia-Pacific Investment Grade Bond Fund',
    code: 'AP-IGBF',
    type: 'fixed_income',
    typeLabel: '固定收益基金',
    nav: 10.56,
    navChange: -0.15,
    apy: 6.80,
    totalShares: 5234000,
    marketCap: 55270000,
    investorCount: 892,
    minInvestment: 1000,
    riskLevel: 'medium',
    status: 'active',
    issuer: 'FinTech Capital Ltd.',
    chain: 'Polygon',
    createdAt: '2025-11-20',
    nextDividendDate: '2026-06-15',
    description: '投资于亚太地区投资级公司债和政府债券，提供稳定收益和适度资本增值。',
  },
  {
    id: 'p3',
    name: '标普500指数ETF',
    nameEn: 'S&P 500 Index ETF',
    code: 'SP500-ETF',
    type: 'equity',
    typeLabel: '股票ETF',
    nav: 45.78,
    navChange: 1.23,
    apy: 12.50,
    totalShares: 2100000,
    marketCap: 96138000,
    investorCount: 3421,
    minInvestment: 500,
    riskLevel: 'high',
    status: 'active',
    issuer: 'GlobalIndex Partners',
    chain: 'Ethereum',
    createdAt: '2025-09-01',
    nextDividendDate: '2026-04-30',
    description: '追踪标普500指数表现，分散投资美国500家大型上市公司。',
  },
  {
    id: 'p4',
    name: '绿色能源基础设施基金',
    nameEn: 'Green Energy Infrastructure Fund',
    code: 'GEIF',
    type: 'finance_lease',
    typeLabel: '融资租赁资产',
    nav: 100.00,
    navChange: 0.05,
    apy: 8.50,
    totalShares: 500000,
    marketCap: 50000000,
    investorCount: 234,
    minInvestment: 10000,
    riskLevel: 'medium',
    status: 'active',
    issuer: 'GreenEnergy Holdings',
    chain: 'Arbitrum',
    createdAt: '2026-02-10',
    nextDividendDate: '2026-07-01',
    description: '投资于太阳能、风能等绿色能源项目的基础设施建设，享受稳定租金收入。',
  },
  {
    id: 'p5',
    name: '科技创新股权基金',
    nameEn: 'Tech Innovation Equity Fund',
    code: 'TIEF',
    type: 'corporate_equity',
    typeLabel: '公司股权',
    nav: 25.30,
    navChange: 2.45,
    apy: 18.20,
    totalShares: 1000000,
    marketCap: 25300000,
    investorCount: 156,
    minInvestment: 50000,
    riskLevel: 'high',
    status: 'active',
    issuer: 'TechVenture Capital',
    chain: 'Ethereum',
    createdAt: '2025-07-15',
    nextDividendDate: '2026-12-31',
    description: '投资于AI、区块链、量子计算等前沿科技领域的早期和成长期公司股权。',
  },
  {
    id: 'p6',
    name: '商业地产收益权基金',
    nameEn: 'Commercial Real Estate Revenue Fund',
    code: 'CRERF',
    type: 'alternative',
    typeLabel: '非标资产',
    nav: 50.00,
    navChange: 0.00,
    apy: 7.20,
    totalShares: 800000,
    marketCap: 40000000,
    investorCount: 312,
    minInvestment: 10000,
    riskLevel: 'medium',
    status: 'active',
    issuer: 'RealEstate Digital Corp.',
    chain: 'Polygon',
    createdAt: '2026-03-01',
    nextDividendDate: '2026-09-01',
    description: '投资于一线城市核心商业地产项目的收益权，获取稳定租金分红。',
  },
  {
    id: 'p7',
    name: '数字黄金储备基金',
    nameEn: 'Digital Gold Reserve Fund',
    code: 'DGRF',
    type: 'money_market',
    typeLabel: '货币市场基金',
    nav: 1.0056,
    navChange: 0.01,
    apy: 4.10,
    totalShares: 20000000,
    marketCap: 20112000,
    investorCount: 5678,
    minInvestment: 100,
    riskLevel: 'low',
    status: 'active',
    issuer: 'GoldVault Digital',
    chain: 'Ethereum',
    createdAt: '2025-06-01',
    nextDividendDate: '2026-05-15',
    description: '1:1锚定实物黄金储备，每份额对应0.01克伦敦金，稳定保值增值。',
  },
  {
    id: 'p8',
    name: '碳中和配额基金',
    nameEn: 'Carbon Credit Fund',
    code: 'CCF',
    type: 'alternative',
    typeLabel: '非标资产',
    nav: 15.80,
    navChange: -0.35,
    apy: 9.80,
    totalShares: 600000,
    marketCap: 9480000,
    investorCount: 189,
    minInvestment: 5000,
    riskLevel: 'high',
    status: 'upcoming',
    issuer: 'CarbonBridge Solutions',
    chain: 'Polygon',
    createdAt: '2026-04-01',
    nextDividendDate: '2027-01-01',
    description: '投资于全球碳信用配额和碳减排项目，获取碳市场增值收益。',
  },
];

// ===== 持仓数据 =====
export interface MockHolding {
  id: string;
  productId: string;
  productName: string;
  code: string;
  shares: number;
  value: number;
  earnings: number;
  nav: number;
  apy: number;
  chain: string;
}

export function getMockHoldings(role: DemoRole): MockHolding[] {
  if (!role?.startsWith('investor_')) return [];

  const holdingsByType: Record<string, MockHolding[]> = {
    investor_retail: [],
    investor_accredited: [
      { id: 'h1', productId: 'p1', productName: '全球美元货币市场基金', code: 'MMF-USD', shares: 50000, value: 51170.00, earnings: 1170.00, nav: 1.0234, apy: 5.25, chain: 'Ethereum' },
      { id: 'h2', productId: 'p2', productName: '亚太投资级债券基金', code: 'AP-IGBF', shares: 1000, value: 10560.00, earnings: 560.00, nav: 10.56, apy: 6.80, chain: 'Polygon' },
      { id: 'h3', productId: 'p3', productName: '标普500指数ETF', code: 'SP500-ETF', shares: 200, value: 9156.00, earnings: 1156.00, nav: 45.78, apy: 12.50, chain: 'Ethereum' },
      { id: 'h4', productId: 'p4', productName: '绿色能源基础设施基金', code: 'GEIF', shares: 50, value: 5000.00, earnings: 425.00, nav: 100.00, apy: 8.50, chain: 'Arbitrum' },
    ],
    investor_institutional: [
      { id: 'h1', productId: 'p1', productName: '全球美元货币市场基金', code: 'MMF-USD', shares: 500000, value: 511700.00, earnings: 11700.00, nav: 1.0234, apy: 5.25, chain: 'Ethereum' },
      { id: 'h2', productId: 'p5', productName: '科技创新股权基金', code: 'TIEF', shares: 1000, value: 25300.00, earnings: 3800.00, nav: 25.30, apy: 18.20, chain: 'Ethereum' },
      { id: 'h3', productId: 'p6', productName: '商业地产收益权基金', code: 'CRERF', shares: 500, value: 25000.00, earnings: 1800.00, nav: 50.00, apy: 7.20, chain: 'Polygon' },
      { id: 'h4', productId: 'p3', productName: '标普500指数ETF', code: 'SP500-ETF', shares: 1000, value: 45780.00, earnings: 5780.00, nav: 45.78, apy: 12.50, chain: 'Ethereum' },
      { id: 'h5', productId: 'p4', productName: '绿色能源基础设施基金', code: 'GEIF', shares: 200, value: 20000.00, earnings: 1700.00, nav: 100.00, apy: 8.50, chain: 'Arbitrum' },
    ],
  };

  return holdingsByType[role] || [];
}

// ===== 交易记录 =====
export interface MockTransaction {
  id: string;
  productId: string;
  productName: string;
  code: string;
  type: 'subscribe' | 'redeem' | 'dividend';
  amount: number;
  shares?: number;
  date: string;
  status: 'completed' | 'pending' | 'failed';
}

export function getMockTransactions(role: DemoRole): MockTransaction[] {
  if (!role?.startsWith('investor_')) return [];

  return [
    { id: 'tx1', productId: 'p1', productName: '全球美元货币市场基金', code: 'MMF-USD', type: 'subscribe', amount: 5000, shares: 5000, date: '2026-04-25', status: 'completed' },
    { id: 'tx2', productId: 'p1', productName: '全球美元货币市场基金', code: 'MMF-USD', type: 'dividend', amount: 52.50, date: '2026-04-20', status: 'completed' },
    { id: 'tx3', productId: 'p7', productName: '数字黄金储备基金', code: 'DGRF', type: 'subscribe', amount: 10000, shares: 10000, date: '2026-04-15', status: 'completed' },
    { id: 'tx4', productId: 'p3', productName: '亚太投资级债券基金', code: 'AP-IGBF', type: 'subscribe', amount: 10000, shares: 947, date: '2026-04-10', status: 'completed' },
    { id: 'tx5', productId: 'p4', productName: '标普500指数ETF', code: 'SP500-ETF', type: 'redeem', amount: 2000, shares: 44, date: '2026-04-05', status: 'completed' },
    { id: 'tx6', productId: 'p6', productName: '绿色能源基础设施基金', code: 'GEIF', type: 'subscribe', amount: 50000, shares: 500, date: '2026-04-01', status: 'pending' },
  ];
}

// ===== 发行方仪表盘数据 =====
export interface MockIssuerStats {
  totalAUM: number;
  totalInvestors: number;
  activeProducts: number;
  pendingSubscriptions: number;
  totalRedemptions: number;
  aumChange: number;
}

export function getMockIssuerStats(): MockIssuerStats {
  return {
    totalAUM: 287645000,
    totalInvestors: 5678,
    activeProducts: 8,
    pendingSubscriptions: 23,
    totalRedemptions: 156,
    aumChange: 5.8,
  };
}

export interface MockIssuerAsset {
  id: string;
  name: string;
  code: string;
  type: string;
  status: 'active' | 'pending' | 'frozen' | 'draft';
  totalShares: number;
  nav: number;
  marketCap: number;
  investorCount: number;
  createdAt: string;
}

export function getMockIssuerAssets(): MockIssuerAsset[] {
  return [
    { id: 'a1', name: '全球美元货币市场基金', code: 'MMF-USD', type: '货币市场基金', status: 'active', totalShares: 15234789, nav: 1.0234, marketCap: 15593000, investorCount: 1523, createdAt: '2026-01-15' },
    { id: 'a2', name: '亚太投资级债券基金', code: 'AP-IGBF', type: '固定收益基金', status: 'active', totalShares: 5234000, nav: 10.56, marketCap: 55270000, investorCount: 892, createdAt: '2025-11-20' },
    { id: 'a3', name: '碳中和配额基金', code: 'CCF', type: '非标资产', status: 'pending', totalShares: 600000, nav: 15.80, marketCap: 9480000, investorCount: 189, createdAt: '2026-04-01' },
  ];
}

// ===== 投资者统计 =====
export interface MockInvestorSummary {
  totalInvestors: number;
  retail: number;
  accredited: number;
  institutional: number;
  pendingKYC: number;
}

export function getMockInvestorSummary(): MockInvestorSummary {
  return {
    totalInvestors: 5678,
    retail: 4120,
    accredited: 1023,
    institutional: 535,
    pendingKYC: 87,
  };
}

export interface MockInvestorRecord {
  id: string;
  name: string;
  email: string;
  type: 'retail' | 'accredited' | 'institutional';
  kycStatus: 'verified' | 'pending' | 'rejected';
  totalInvestment: number;
  joinDate: string;
}

export function getMockInvestors(): MockInvestorRecord[] {
  return [
    { id: 'inv1', name: '张伟', email: 'zhangwei@example.com', type: 'retail', kycStatus: 'verified', totalInvestment: 15000, joinDate: '2026-01-10' },
    { id: 'inv2', name: '李明', email: 'liming@example.com', type: 'accredited', kycStatus: 'verified', totalInvestment: 120000, joinDate: '2025-12-05' },
    { id: 'inv3', name: '王芳', email: 'wangfang@example.com', type: 'institutional', kycStatus: 'verified', totalInvestment: 2500000, joinDate: '2025-11-15' },
    { id: 'inv4', name: '刘洋', email: 'liuyang@example.com', type: 'retail', kycStatus: 'pending', totalInvestment: 3000, joinDate: '2026-03-20' },
    { id: 'inv5', name: '陈静', email: 'chenjing@example.com', type: 'accredited', kycStatus: 'verified', totalInvestment: 85000, joinDate: '2026-02-28' },
    { id: 'inv6', name: '赵磊', email: 'zhaolei@example.com', type: 'retail', kycStatus: 'rejected', totalInvestment: 0, joinDate: '2026-04-01' },
  ];
}

// ===== 限额配置 =====
export interface MockLimitConfig {
  investorType: string;
  minInvestment: number;
  maxSingleTransaction: number;
  maxDailyTransactions: number;
  requireApprovalAbove: number;
}

export function getMockLimitConfigs(): MockLimitConfig[] {
  return [
    { investorType: '普通投资者', minInvestment: 100, maxSingleTransaction: 10000, maxDailyTransactions: 10, requireApprovalAbove: 5000 },
    { investorType: '合格投资者', minInvestment: 10000, maxSingleTransaction: 100000, maxDailyTransactions: 50, requireApprovalAbove: 50000 },
    { investorType: '机构投资者', minInvestment: 100000, maxSingleTransaction: 10000000, maxDailyTransactions: 200, requireApprovalAbove: 5000000 },
  ];
}

// ===== 管理后台数据 =====
export interface MockAdminKYCRecord {
  id: string;
  name: string;
  email: string;
  type: 'investor_kyc' | 'issuer_kyb' | 'intermediary';
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  details: string;
}

export function getMockAdminKYCRecords(): MockAdminKYCRecord[] {
  return [
    { id: 'kyc1', name: '张伟', email: 'zhangwei@example.com', type: 'investor_kyc', status: 'pending', submittedAt: '2026-04-26', details: '基础KYC认证 - 身份证件+人脸验证' },
    { id: 'kyc2', name: '李明', email: 'liming@example.com', type: 'investor_kyc', status: 'pending', submittedAt: '2026-04-25', details: '合格投资者认证 - 资产证明+收入证明' },
    { id: 'kyc3', name: 'TechVenture Capital', email: 'admin@techventure.com', type: 'issuer_kyb', status: 'pending', submittedAt: '2026-04-24', details: '企业KYB认证 - 营业执照+公司章程' },
    { id: 'kyc4', name: '王芳', email: 'wangfang@example.com', type: 'investor_kyc', status: 'approved', submittedAt: '2026-04-20', details: '机构投资者KYB - 企业认证' },
    { id: 'kyc5', name: '中诚信审计事务所', email: 'audit@zhongchengxin.com', type: 'intermediary', status: 'pending', submittedAt: '2026-04-23', details: '会计审计机构注册 - 执业证书+资质材料' },
    { id: 'kyc6', name: '金诚律师事务所', email: 'law@jincheng.com', type: 'intermediary', status: 'approved', submittedAt: '2026-04-18', details: '律师事务所注册 - 执业许可证+资质材料' },
  ];
}

export interface MockAdminUser {
  id: string;
  name: string;
  email: string;
  role: 'investor' | 'issuer' | 'intermediary' | 'admin';
  status: 'active' | 'suspended' | 'pending';
  createdAt: string;
  lastLoginAt: string;
}

export function getMockAdminUsers(): MockAdminUser[] {
  return [
    { id: 'u1', name: '张伟', email: 'zhangwei@example.com', role: 'investor', status: 'active', createdAt: '2026-01-10', lastLoginAt: '2026-04-26' },
    { id: 'u2', name: '李明', email: 'liming@example.com', role: 'investor', status: 'active', createdAt: '2025-12-05', lastLoginAt: '2026-04-25' },
    { id: 'u3', name: 'FinTech Capital', email: 'admin@fintechcapital.com', role: 'issuer', status: 'active', createdAt: '2025-10-15', lastLoginAt: '2026-04-26' },
    { id: 'u4', name: '金诚律师事务所', email: 'law@jincheng.com', role: 'intermediary', status: 'active', createdAt: '2026-03-01', lastLoginAt: '2026-04-20' },
    { id: 'u5', name: '刘洋', email: 'liuyang@example.com', role: 'investor', status: 'pending', createdAt: '2026-04-01', lastLoginAt: '2026-04-01' },
    { id: 'u6', name: '赵磊', email: 'zhaolei@example.com', role: 'investor', status: 'suspended', createdAt: '2026-03-15', lastLoginAt: '2026-03-15' },
  ];
}

// ===== 中介机构数据 =====
export interface MockIntermediary {
  id: string;
  name: string;
  type: 'licensed' | 'law_firm' | 'audit' | 'security_audit';
  typeLabel: string;
  status: 'approved' | 'pending' | 'rejected';
  licenseNumber: string;
  contactPerson: string;
  phone: string;
  email: string;
  registeredAt: string;
  approvedAt?: string;
}

export function getMockIntermediaries(): MockIntermediary[] {
  return [
    { id: 'int1', name: '持牌虚拟资产服务商A', type: 'licensed', typeLabel: '持牌机构', status: 'approved', licenseNumber: 'VASP-2024-001', contactPerson: '王明', phone: '+852-1234-5678', email: 'info@vasp-a.com', registeredAt: '2026-01-15', approvedAt: '2026-01-20' },
    { id: 'int2', name: '金诚律师事务所', type: 'law_firm', typeLabel: '律师事务所', status: 'approved', licenseNumber: 'LAW-2024-089', contactPerson: '李律', phone: '+86-10-8765-4321', email: 'law@jincheng.com', registeredAt: '2026-03-01', approvedAt: '2026-03-05' },
    { id: 'int3', name: '中诚信审计事务所', type: 'audit', typeLabel: '会计审计机构', status: 'pending', licenseNumber: 'AUD-2024-045', contactPerson: '赵审', phone: '+86-21-5555-6666', email: 'audit@zhongchengxin.com', registeredAt: '2026-04-23' },
    { id: 'int4', name: 'SafeChain安全审计', type: 'security_audit', typeLabel: '安全审计机构', status: 'approved', licenseNumber: 'SEC-2024-012', contactPerson: '陈安', phone: '+1-555-1234', email: 'security@safechain.io', registeredAt: '2025-12-01', approvedAt: '2025-12-10' },
  ];
}

// ===== 分红记录 =====
export interface MockDividend {
  id: string;
  productName: string;
  code: string;
  amount: number;
  date: string;
  status: 'paid' | 'upcoming';
}

export function getMockDividends(role: DemoRole): MockDividend[] {
  if (!role?.startsWith('investor_')) return [];
  return [
    { id: 'd1', productName: '全球美元货币市场基金', code: 'MMF-USD', amount: 52.50, date: '2026-04-20', status: 'paid' },
    { id: 'd2', productName: '数字黄金储备基金', code: 'DGRF', amount: 28.40, date: '2026-04-15', status: 'paid' },
    { id: 'd3', productName: '全球美元货币市场基金', code: 'MMF-USD', amount: 53.10, date: '2026-05-20', status: 'upcoming' },
    { id: 'd4', productName: '亚太投资级债券基金', code: 'AP-IGBF', amount: 89.60, date: '2026-06-15', status: 'upcoming' },
  ];
}

// ===== 格式化工具 =====
export function formatCurrency(value: number): string {
  if (value >= 1000000) return `$${(value / 1000000).toFixed(2)}M`;
  if (value >= 1000) return `$${(value / 1000).toFixed(1)}K`;
  return `$${value.toFixed(2)}`;
}

export function formatNumber(value: number, decimals?: number): string {
  if (decimals !== undefined) return value.toFixed(decimals);
  if (value >= 1000000) return `${(value / 1000000).toFixed(2)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return value.toFixed(0);
}

export function getStatusColor(status: string): string {
  switch (status) {
    case 'active':
    case 'approved':
    case 'verified':
    case 'completed':
    case 'paid':
      return 'bg-emerald-100 text-emerald-700';
    case 'pending':
    case 'upcoming':
      return 'bg-amber-100 text-amber-700';
    case 'rejected':
    case 'failed':
    case 'suspended':
    case 'frozen':
      return 'bg-red-100 text-red-700';
    case 'draft':
      return 'bg-gray-100 text-gray-700';
    default:
      return 'bg-gray-100 text-gray-700';
  }
}

export function getStatusLabel(status: string): string {
  const map: Record<string, string> = {
    active: '运行中',
    approved: '已通过',
    verified: '已认证',
    completed: '已完成',
    paid: '已发放',
    pending: '待审核',
    upcoming: '即将',
    rejected: '已拒绝',
    failed: '失败',
    suspended: '已停用',
    frozen: '已冻结',
    draft: '草稿',
  };
  return map[status] || status;
}

// Additional mock data functions - matching @/types interfaces

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

export function formatDateTime(date: string): string {
  return new Date(date).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export function formatPercent(value: number): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
}

export async function getCurrentUser(role?: string): Promise<import('@/types').InvestorUser> {
  await new Promise(r => setTimeout(r, 200));
  const roleMap: Record<string, { name: string; email: string; investorType: string; kycStatus: string }> = {
    investor_retail: { name: '李明', email: 'liming@example.com', investorType: 'retail', kycStatus: 'none' },
    investor_accredited: { name: '张伟', email: 'zhangwei@example.com', investorType: 'accredited', kycStatus: 'accredited_verified' },
    investor_institutional: { name: '王建国', email: 'wangjianguo@institution.com', investorType: 'institutional', kycStatus: 'kyb_verified' },
  };
  const info = roleMap[role || 'investor_accredited'] || roleMap.investor_accredited;
  return {
    id: 'inv-001',
    email: info.email,
    name: info.name,
    userType: 'investor',
    investorType: info.investorType as import('@/types').InvestorType,
    kycStatus: info.kycStatus as import('@/types').KYCStatus,
    tradingAccountStatus: 'approved',
    status: 'active',
    wallets: info.investorType === 'retail' ? [] : [
      { id: 'w1', chainId: 'ethereum', address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F', isVerified: true, verifiedAt: '2026-01-16T10:00:00Z' },
      { id: 'w2', chainId: 'polygon', address: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199', isVerified: true, verifiedAt: '2026-01-21T10:00:00Z' },
      { id: 'w3', chainId: 'arbitrum', address: '0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B', isVerified: true, verifiedAt: '2026-02-10T10:00:00Z' },
    ],
    phone: '+852-9123-4567',
    country: 'HK',
    profileCompleted: true,
    createdAt: '2026-01-15T10:00:00Z',
    updatedAt: '2026-04-25T10:00:00Z',
  };
}

export async function getPositions(): Promise<import('@/types').Position[]> {
  await new Promise(r => setTimeout(r, 300));
  const holdings = getMockHoldings('investor_accredited');
  return holdings.map((h) => {
    const avgCost = h.nav * (1 - (h.earnings / h.value) * 0.5);
    const totalShares = h.shares;
    const currentValue = h.value;
    const totalCost = avgCost * totalShares;
    const unrealizedPnL = currentValue - totalCost;
    return {
      id: h.id,
      investorId: 'inv-001',
      assetId: h.productId,
      assetCode: h.code,
      assetName: h.productName,
      totalShares: totalShares,
      lockedShares: Math.floor(totalShares * 0.1),
      availableShares: Math.floor(totalShares * 0.9),
      averageCost: avgCost,
      totalCost: totalCost,
      currentValue: currentValue,
      unrealizedPnL: unrealizedPnL,
      unrealizedPnLPercent: totalCost > 0 ? (unrealizedPnL / totalCost) * 100 : 0,
      realizedPnL: 0,
      dividendsReceived: h.earnings * 0.4,
      chains: [{ chainId: (h.chain?.toLowerCase() || 'ethereum') as import('@/types').ChainId, shares: totalShares, lockedShares: Math.floor(totalShares * 0.1), contractAddress: '0x' + Math.random().toString(16).slice(2, 42) }],
      createdAt: '2026-01-20T10:00:00Z',
      updatedAt: '2026-04-25T10:00:00Z',
    };
  });
}

export async function getSubscriptions(): Promise<import('@/types').Subscription[]> {
  await new Promise(r => setTimeout(r, 300));
  const txs = getMockTransactions('investor_accredited').filter(tx => tx.type === 'subscribe');
  const baseSubs = txs.map(tx => ({
    id: tx.id,
    investorId: 'inv-001',
    assetId: tx.productId || 'p1',
    assetCode: tx.code,
    assetName: tx.productName,
    status: (tx.status === 'completed' ? 'completed' : tx.status === 'pending' ? 'confirming' : 'confirmed') as import('@/types').SubscriptionStatus,
    amount: tx.amount,
    currency: 'USD',
    nav: 1.02,
    shares: tx.shares || Math.floor(tx.amount / 1.02),
    chainId: 'ethereum' as import('@/types').ChainId,
    txHash: '0x' + Math.random().toString(16).slice(2, 66),
    createdAt: tx.date + 'T10:00:00Z',
    updatedAt: tx.date + 'T10:00:00Z',
  }));
  // Add more status variety for demo
  baseSubs.push(
    { id: 'sub-multi1', investorId: 'inv-001', assetId: 'p2', assetCode: 'FB-HY-USD', assetName: '富达高收益债券基金', status: 'pending_payment', amount: 50000, currency: 'USD', nav: 1.5678, shares: 31888, chainId: 'polygon', txHash: '', createdAt: '2026-04-28T14:00:00Z', updatedAt: '2026-04-28T14:00:00Z' },
    { id: 'sub-multi2', investorId: 'inv-001', assetId: 'p7', assetCode: 'DGRF', assetName: '数字绿色收益基金', status: 'minting', amount: 20000, currency: 'USD', nav: 1.0056, shares: 19889, chainId: 'arbitrum', txHash: '0xabc123', createdAt: '2026-04-27T09:00:00Z', updatedAt: '2026-04-27T09:00:00Z' },
    { id: 'sub-multi3', investorId: 'inv-001', assetId: 'p4', assetCode: 'APAC-TECH', assetName: '亚太科技增长基金', status: 'mint_failed', amount: 30000, currency: 'USD', nav: 1.89, shares: 0, chainId: 'ethereum', txHash: '0xfail001', createdAt: '2026-04-26T11:00:00Z', updatedAt: '2026-04-26T11:00:00Z' },
  );
  return baseSubs;
}

export async function getRedemptions(): Promise<import('@/types').Redemption[]> {
  await new Promise(r => setTimeout(r, 300));
  const txs = getMockTransactions('investor_accredited').filter(tx => tx.type === 'redeem');
  const baseRedemptions = txs.map(tx => ({
    id: tx.id,
    investorId: 'inv-001',
    assetId: tx.productId || 'p1',
    assetCode: tx.code,
    assetName: tx.productName,
    status: (tx.status === 'completed' ? 'completed' : tx.status === 'pending' ? 'pending_review' : 'payout_pending') as import('@/types').RedemptionStatus,
    shares: tx.shares || Math.floor(tx.amount / 1.02),
    nav: 1.02,
    grossAmount: tx.amount,
    fee: tx.amount * 0.005,
    netAmount: tx.amount * 0.995,
    currency: 'USD',
    chainId: 'ethereum' as import('@/types').ChainId,
    createdAt: tx.date + 'T10:00:00Z',
    updatedAt: tx.date + 'T10:00:00Z',
  }));
  baseRedemptions.push(
    { id: 'red-multi1', investorId: 'inv-001', assetId: 'p2', assetCode: 'FB-HY-USD', assetName: '富达高收益债券基金', status: 'pending_review', shares: 5000, nav: 1.5678, grossAmount: 7839, fee: 39.20, netAmount: 7799.80, currency: 'USD', chainId: 'polygon', createdAt: '2026-04-28T16:00:00Z', updatedAt: '2026-04-28T16:00:00Z' },
    { id: 'red-multi2', investorId: 'inv-001', assetId: 'p7', assetCode: 'DGRF', assetName: '数字绿色收益基金', status: 'rejected', shares: 10000, nav: 1.0056, grossAmount: 10056, fee: 50.28, netAmount: 10005.72, currency: 'USD', chainId: 'arbitrum', createdAt: '2026-04-25T08:00:00Z', updatedAt: '2026-04-26T10:00:00Z' },
  );
  return baseRedemptions;
}

export async function getDividendBatches(): Promise<import('@/types').DividendBatch[]> {
  await new Promise(r => setTimeout(r, 200));
  return [
    { id: 'div-1', assetId: 'p1', assetCode: 'MMF-USD', batchNumber: 1, type: 'cash' as const, recordTime: '2026-04-15T00:00:00Z', distributionDate: '2026-04-20T00:00:00Z', nav: 1.0234, amountPerShare: 0.0083, totalInvestors: 1523, totalAmount: 125000, successCount: 1520, failedCount: 3, status: 'completed' as const, createdAt: '2026-04-14T10:00:00Z', completedAt: '2026-04-20T10:00:00Z' },
    { id: 'div-2', assetId: 'p2', assetCode: 'FB-HY-USD', batchNumber: 2, type: 'cash' as const, recordTime: '2026-04-10T00:00:00Z', distributionDate: '2026-04-18T00:00:00Z', nav: 1.5678, amountPerShare: 0.01, totalInvestors: 892, totalAmount: 87500, successCount: 892, failedCount: 0, status: 'completed' as const, createdAt: '2026-04-09T10:00:00Z', completedAt: '2026-04-18T10:00:00Z' },
    { id: 'div-3', assetId: 'p7', assetCode: 'DGRF', batchNumber: 3, type: 'cash' as const, recordTime: '2026-05-01T00:00:00Z', distributionDate: '2026-04-25T00:00:00Z', nav: 1.0056, amountPerShare: 0.005, totalInvestors: 156, totalAmount: 50000, successCount: 0, failedCount: 0, status: 'ready' as const, createdAt: '2026-04-28T10:00:00Z' },
    { id: 'div-4', assetId: 'p4', assetCode: 'APAC-TECH', batchNumber: 4, type: 'reinvestment' as const, recordTime: '2026-03-25T00:00:00Z', distributionDate: '2026-03-30T00:00:00Z', nav: 1.89, amountPerShare: 0.0064, totalInvestors: 345, totalAmount: 32000, successCount: 345, failedCount: 0, status: 'completed' as const, createdAt: '2026-03-24T10:00:00Z', completedAt: '2026-03-30T10:00:00Z' },
    { id: 'div-5', assetId: 'p1', assetCode: 'MMF-USD', batchNumber: 5, type: 'cash' as const, recordTime: '2026-03-10T00:00:00Z', distributionDate: '2026-03-15T00:00:00Z', nav: 1.0210, amountPerShare: 0.0075, totalInvestors: 1480, totalAmount: 118000, successCount: 1478, failedCount: 2, status: 'completed' as const, createdAt: '2026-03-09T10:00:00Z', completedAt: '2026-03-15T10:00:00Z' },
    { id: 'div-6', assetId: 'p2', assetCode: 'FB-HY-USD', batchNumber: 6, type: 'cash' as const, recordTime: '2026-03-05T00:00:00Z', distributionDate: '2026-03-10T00:00:00Z', nav: 1.5560, amountPerShare: 0.009, totalInvestors: 870, totalAmount: 82000, successCount: 865, failedCount: 5, status: 'completed' as const, createdAt: '2026-03-04T10:00:00Z', completedAt: '2026-03-10T10:00:00Z' },
    { id: 'div-7', assetId: 'p3', assetCode: 'GREEN-REIT', batchNumber: 7, type: 'cash' as const, recordTime: '2026-02-23T00:00:00Z', distributionDate: '2026-02-28T00:00:00Z', nav: 2.345, amountPerShare: 0.012, totalInvestors: 567, totalAmount: 68000, successCount: 567, failedCount: 0, status: 'completed' as const, createdAt: '2026-02-22T10:00:00Z', completedAt: '2026-02-28T10:00:00Z' },
    { id: 'div-8', assetId: 'p5', assetCode: 'MID-CAP', batchNumber: 8, type: 'cash' as const, recordTime: '2026-05-05T00:00:00Z', distributionDate: '2026-04-28T00:00:00Z', nav: 1.234, amountPerShare: 0.0045, totalInvestors: 423, totalAmount: 45000, successCount: 0, failedCount: 0, status: 'ready' as const, createdAt: '2026-04-25T10:00:00Z' },
    { id: 'div-9', assetId: 'p6', assetCode: 'HEALTH-CARE', batchNumber: 9, type: 'cash' as const, recordTime: '2026-02-10T00:00:00Z', distributionDate: '2026-02-15T00:00:00Z', nav: 0.876, amountPerShare: 0.008, totalInvestors: 634, totalAmount: 72000, successCount: 628, failedCount: 6, status: 'completed' as const, createdAt: '2026-02-09T10:00:00Z', completedAt: '2026-02-15T10:00:00Z' },
    { id: 'div-10', assetId: 'p1', assetCode: 'MMF-USD', batchNumber: 10, type: 'cash' as const, recordTime: '2026-01-15T00:00:00Z', distributionDate: '2026-01-20T00:00:00Z', nav: 1.0180, amountPerShare: 0.0068, totalInvestors: 1350, totalAmount: 105000, successCount: 1348, failedCount: 2, status: 'completed' as const, createdAt: '2026-01-14T10:00:00Z', completedAt: '2026-01-20T10:00:00Z' },
  ];
}

export async function getDividendClaims(): Promise<import('@/types').DividendClaim[]> {
  await new Promise(r => setTimeout(r, 200));
  return [
    { id: 'claim-1', batchId: 'div-1', investorId: 'inv-001', assetId: 'p1', assetCode: 'MMF-USD', status: 'completed' as const, shares: 5000, amountPerShare: 0.0083, amount: 41.50, currency: 'USD', txHash: '0x7a3f9c2e8d1b4a6f0c5e7d2a9b1c3f5e8d2a4b6c0e1f3a5d7c9e2b4a6f8c0d1e', distributionDate: '2026-04-20', claimedAt: '2026-04-20T10:00:00Z' },
    { id: 'claim-2', batchId: 'div-2', investorId: 'inv-001', assetId: 'p2', assetCode: 'FB-HY-USD', status: 'completed' as const, shares: 3000, amountPerShare: 0.01, amount: 30.00, currency: 'USD', txHash: '0x2b8d4f6a0c2e8d1b4a6f0c5e7d2a9b1c3f5e8d2a4b6c0e1f3a5d7c9e2b4a6f8c', distributionDate: '2026-04-18', claimedAt: '2026-04-18T10:00:00Z' },
    { id: 'claim-3', batchId: 'div-3', investorId: 'inv-001', assetId: 'p7', assetCode: 'DGRF', status: 'pending' as const, shares: 10000, amountPerShare: 0.005, amount: 50.00, currency: 'USD', distributionDate: '2026-04-25' },
    { id: 'claim-4', batchId: 'div-4', investorId: 'inv-001', assetId: 'p4', assetCode: 'APAC-TECH', status: 'completed' as const, shares: 2000, amountPerShare: 0.0064, amount: 12.80, currency: 'USD', txHash: '0x9c2e8d1b4a6f0c5e7d2a9b1c3f5e8d2a4b6c0e1f3a5d7c9e2b4a6f8c0d1e7a3f', distributionDate: '2026-03-30', claimedAt: '2026-03-30T09:30:00Z' },
    { id: 'claim-5', batchId: 'div-5', investorId: 'inv-001', assetId: 'p1', assetCode: 'MMF-USD', status: 'completed' as const, shares: 5000, amountPerShare: 0.0075, amount: 37.50, currency: 'USD', txHash: '0x4b6c0e1f3a5d7c9e2b4a6f8c0d1e7a3f9c2e8d1b4a6f0c5e7d2a9b1c3f5e8d2a', distributionDate: '2026-03-15', claimedAt: '2026-03-15T14:20:00Z' },
    { id: 'claim-6', batchId: 'div-6', investorId: 'inv-001', assetId: 'p2', assetCode: 'FB-HY-USD', status: 'failed' as const, shares: 3000, amountPerShare: 0.009, amount: 27.00, currency: 'USD', distributionDate: '2026-03-10', claimedAt: '2026-03-10T11:00:00Z' },
    { id: 'claim-7', batchId: 'div-7', investorId: 'inv-001', assetId: 'p3', assetCode: 'GREEN-REIT', status: 'completed' as const, shares: 1500, amountPerShare: 0.012, amount: 18.00, currency: 'USD', txHash: '0xd2a9b1c3f5e8d2a4b6c0e1f3a5d7c9e2b4a6f8c0d1e7a3f9c2e8d1b4a6f0c5e', distributionDate: '2026-02-28', claimedAt: '2026-02-28T16:45:00Z' },
    { id: 'claim-8', batchId: 'div-8', investorId: 'inv-001', assetId: 'p5', assetCode: 'MID-CAP', status: 'pending' as const, shares: 4000, amountPerShare: 0.0045, amount: 18.00, currency: 'USD', distributionDate: '2026-04-28' },
    { id: 'claim-9', batchId: 'div-9', investorId: 'inv-001', assetId: 'p6', assetCode: 'HEALTH-CARE', status: 'failed' as const, shares: 2500, amountPerShare: 0.008, amount: 20.00, currency: 'USD', distributionDate: '2026-02-15', claimedAt: '2026-02-15T10:30:00Z' },
    { id: 'claim-10', batchId: 'div-10', investorId: 'inv-001', assetId: 'p1', assetCode: 'MMF-USD', status: 'completed' as const, shares: 5000, amountPerShare: 0.0068, amount: 34.00, currency: 'USD', txHash: '0x1f3a5d7c9e2b4a6f8c0d1e7a3f9c2e8d1b4a6f0c5e7d2a9b1c3f5e8d2a4b6c0e', distributionDate: '2026-01-20', claimedAt: '2026-01-20T09:15:00Z' },
  ];
}
