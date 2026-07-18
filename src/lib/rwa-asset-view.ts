import { SHARED_RWA_ASSETS } from '@/lib/rwa-demo-shared';
import type { Product } from '@/lib/product-utils';
import { getProductPrimaryProviderIdsByType } from '@/lib/product-utils';

export const PRODUCT_TYPE_LABELS: Record<string, string> = {
  money_market_fund: '货币市场基金',
  fixed_income_fund: '固定收益/债券基金',
  equity_fund: '股票基金及ETF',
  equity_token: '公司股权',
  finance_lease: '融资租赁资产',
  private_equity: '其他非标准化资产',
  private_credit: '私募信贷',
  real_estate_fund: '不动产基金',
  private_company_equity: '非上市公司股权',
  private_fund_equity: '私募基金股权',
};

export const SERVICE_PROVIDER_TYPE_LABELS: Record<string, string> = {
  law_firm: '律师事务所',
  accounting_firm: '会计事务所',
  security_audit_firm: '技术审计机构',
  fund_secretary: '基金秘书',
  licensed_entity: '持牌券商',
  contract_tech_firm: '合约技术服务机构',
};

const SERVICE_PROVIDER_RESPONSIBILITIES: Record<string, string[]> = {
  law_firm: ['法律意见书', '销售辖区限制说明', '风险披露审阅'],
  accounting_firm: ['审计报告', '估值复核说明', '财务鉴证清单'],
  security_audit_firm: ['智能合约安全审计', '漏洞复测报告', '链上部署核验'],
  fund_secretary: ['董事会/投决会纪要归档', '法定申报台账维护', 'NAV与年化收益披露维护'],
  licensed_entity: ['募资钱包报备', '白名单与投资者运营', '公告通知模板'],
  contract_tech_firm: ['智能合约开发方案', '合约部署记录', '合约升级说明'],
};

export interface RwaServiceProviderView {
  id: string;
  name: string;
  type: string;
  typeLabel: string;
  licenseNumber?: string;
  contactPerson?: string;
  contactEmail?: string;
  isPrimary?: boolean;
  isRemoved?: boolean;
  primaryScopeLabel?: string;
  agreementName?: string;
  responsibilities: string[];
}

export interface RwaAllocationItem {
  category: string;
  percentage: number;
  amount: number;
  supportingFile?: { name: string; size: number };
}

export interface RwaDocumentView {
  id: string;
  name: string;
  type:
    | 'application'
    | 'nav_report'
    | 'issuer'
    | 'legal'
    | 'audit'
    | 'valuation'
    | 'security'
    | 'wallet'
    | 'operations'
    | 'product';
  typeLabel: string;
  source: string;
  status: 'approved' | 'pending' | 'rejected';
  updatedAt: string;
  description: string;
  downloadUrl: string;
  previewUrl?: string;
  hash?: string;
  isLatest: boolean;
  discloseToInvestor?: boolean;
  history: Array<{
    version: string;
    updatedAt: string;
    status: 'approved' | 'pending' | 'rejected';
    summary: string;
    isLatest: boolean;
    previewUrl?: string;
    hash?: string;
  }>;
}

export type RwaDocumentGroupKey = 'issuer' | 'law_firm' | 'accounting_firm' | 'licensed_entity' | 'security_audit_firm' | 'fund_secretary' | 'contract_tech_firm' | 'other';

export const RWA_DOCUMENT_GROUP_META: Record<RwaDocumentGroupKey, { title: string; description: string; badgeClassName: string }> = {
  issuer: {
    title: '发行方',
    description: '发行申请、发行方 KYB、产品说明书、初始 NAV 报告等资料。',
    badgeClassName: 'bg-blue-100 text-blue-700',
  },
  law_firm: {
    title: '律所',
    description: '法律意见书、销售辖区限制与风险披露审阅资料。',
    badgeClassName: 'bg-violet-100 text-violet-700',
  },
  accounting_firm: {
    title: '会计所',
    description: '审计报告、估值复核说明与财务鉴证资料。',
    badgeClassName: 'bg-emerald-100 text-emerald-700',
  },
  licensed_entity: {
    title: '持牌券商',
    description: '募资钱包报备、白名单与投资者运营方案等资料。',
    badgeClassName: 'bg-amber-100 text-amber-700',
  },
  security_audit_firm: {
    title: '技术审计机构',
    description: '智能合约安全审计与链上部署核验资料。',
    badgeClassName: 'bg-cyan-100 text-cyan-700',
  },
  fund_secretary: {
    title: '基金秘书',
    description: '董事会/投决会纪要、法定申报台账与 NAV / 年化收益披露资料。',
    badgeClassName: 'bg-sky-100 text-sky-700',
  },
  contract_tech_firm: {
    title: '合约技术服务机构',
    description: '智能合约开发方案、合约部署记录与合约升级说明资料。',
    badgeClassName: 'bg-indigo-100 text-indigo-700',
  },
  other: {
    title: '其他资料',
    description: '暂未归类的补充资料。',
    badgeClassName: 'bg-slate-100 text-slate-700',
  },
};

export interface RwaDisclosureCoverageItem {
  key: 'asset_allocation' | 'issuer_qualification' | 'service_provider_delivery' | 'fundraising_wallet';
  title: string;
  description: string;
  supportingDocuments: Array<Pick<RwaDocumentView, 'id' | 'name' | 'type' | 'typeLabel' | 'source' | 'status' | 'updatedAt'>>;
}

export interface RwaIssuerProfileView {
  companyName: string;
  registrationNumber: string;
  jurisdiction: string;
  registrationDate: string;
  address: string;
  website: string;
  kybStatus: 'verified' | 'pending' | 'expired';
  kybExpireDate: string;
  authorizedSignatories: Array<{
    name: string;
    position: string;
    idVerified: boolean;
  }>;
}

export interface RwaOperationalMetrics {
  whitelistCount: number;
  subscribedShares: number;
  pendingSubscriptionShares: number;
}

export interface RwaAssetView {
  id: string;
  name: string;
  code: string;
  ticker: string;
  type: string;
  typeLabel: string;
  status: Product['status'];
  issuerStatus: 'active' | 'pending_launch' | 'suspended' | 'closed' | 'draft' | 'pending_review' | 'approved' | 'rejected';
  auditStatus: string;
  annualReturn: number;
  nav: number;
  totalShares: number;
  marketCap: number;
  investorCount: number;
  totalValueLocked: number;
  riskLevel: Product['riskLevel'];
  issuerName: string;
  description: string;
  underlyingAsset: string;
  underlyingAssetJurisdiction?: string;
  underlyingAssetAllocation: RwaAllocationItem[];
  chains: string[];
  chainId: string;
  minSubscription: number;
  maxSubscription?: number;
  currency: string;
  supportedCurrencies?: string[];
  maturity: string;
  manager: string;
  custodian: string;
  auditor: string;
  createdAt: string;
  navDate?: string;
  initialNav?: number;
  initialNavReportName?: string;
  contractAddress: string;
  navHistory: Array<{ date: string; nav: number }>;
  assetManagerProfile: {
    name: string;
    license: string;
    aum: number;
    established: string;
    rating: string;
  };
  custodianProfile: {
    name: string;
    license: string;
    assetSafeguard: string;
  };
  auditorProfile: {
    name: string;
    report: string;
    lastAuditDate: string;
  };
  serviceProviders: RwaServiceProviderView[];
  documents: RwaDocumentView[];
  issuerProfile: RwaIssuerProfileView;
  disclosureCoverage: RwaDisclosureCoverageItem[];
  operationalMetrics: RwaOperationalMetrics;
}

export function getRwaDocumentGroup(
  document: Pick<RwaDocumentView, 'type' | 'source'>,
  serviceProviders: Array<Pick<RwaServiceProviderView, 'name' | 'type'>> = [],
): RwaDocumentGroupKey {
  const matchedProvider = serviceProviders.find((provider) => provider.name === document.source);
  if (document.type === 'application' || document.type === 'issuer' || document.type === 'product' || document.type === 'nav_report') {
    return 'issuer';
  }
  if (document.type === 'legal') return 'law_firm';
  if (document.type === 'audit' || document.type === 'valuation') return 'accounting_firm';
  if (document.type === 'wallet') return 'licensed_entity';
  if (document.type === 'operations') {
    if (matchedProvider?.type === 'fund_secretary') return 'fund_secretary';
    return 'licensed_entity';
  }
  if (document.type === 'security') return 'security_audit_firm';

  if (!matchedProvider) return 'other';
  if (matchedProvider.type === 'law_firm') return 'law_firm';
  if (matchedProvider.type === 'accounting_firm') return 'accounting_firm';
  if (matchedProvider.type === 'licensed_entity') return 'licensed_entity';
  if (matchedProvider.type === 'security_audit_firm') return 'security_audit_firm';
  if (matchedProvider.type === 'fund_secretary') return 'fund_secretary';
  if (matchedProvider.type === 'contract_tech_firm') return 'contract_tech_firm';
  return 'other';
}

export function getRwaDocumentPreviewSummary(document: Pick<RwaDocumentView, 'type' | 'description'>) {
  switch (document.type) {
    case 'application':
      return '该资料主要展示发行方提交的资产发行申请信息，包括产品基础信息、发行条款、投资者范围与链上部署配置。';
    case 'issuer':
      return '该资料主要展示发行方主体资质、授权签字人、注册信息与 KYB 合规证明。';
    case 'product':
      return '该资料主要展示产品说明书、风险披露、收益分配机制与底层资产范围。';
    case 'nav_report':
      return '该资料主要展示初始 NAV 的确定依据、估值口径与发行前的净值审计结论。';
    case 'legal':
      return '该资料主要展示法律意见、销售辖区限制、风险披露审阅与发行合规性说明。';
    case 'audit':
      return '该资料主要展示会计事务所出具的底层资产审计、财务鉴证与持续披露意见。';
    case 'valuation':
      return '该资料主要展示底层资产估值模型、关键假设、复核流程与估值结论。';
    case 'wallet':
      return '该资料主要展示募资钱包地址、报备回执、主副钱包安排与归集路径。';
    case 'operations':
      return '该资料主要展示白名单、投资者运营、公告通知与持牌券商运营流程。';
    case 'security':
      return '该资料主要展示智能合约安全审计、漏洞复测与链上部署核验说明。';
    default:
      return document.description;
  }
}

function shiftDate(dateString: string, days: number) {
  const base = new Date(`${dateString}T00:00:00`);
  base.setDate(base.getDate() + days);
  return base.toISOString().slice(0, 10);
}

function buildDocumentHistory(
  type: RwaDocumentView['type'],
  updatedAt: string,
  status: RwaDocumentView['status'],
  latestHash: string,
): RwaDocumentView['history'] {
  const previousStatus: RwaDocumentView['status'] = status === 'approved' ? 'pending' : status;
  const draftStatus: RwaDocumentView['status'] = status === 'rejected' ? 'rejected' : 'pending';

  const summaries: Record<RwaDocumentView['type'], [string, string, string]> = {
    application: ['初版发行申请已创建', '补充发行条款与投资者范围', '当前发行申请版本'],
    nav_report: ['初版净值测算草稿', '补充估值假设与审计意见', '当前 NAV / 估值版本'],
    issuer: ['发行方主体资料初版', '补充授权签字人与 KYB 证明', '当前发行方主体资料版本'],
    legal: ['法律审阅草稿', '补充销售辖区与风险披露条款', '当前法律意见版本'],
    audit: ['审计草稿', '补充底层资产核验内容', '当前审计报告版本'],
    valuation: ['估值模型初版', '补充关键假设与复核结论', '当前估值复核版本'],
    security: ['合约安全审计初版', '补充漏洞复测记录', '当前技术审计版本'],
    wallet: ['募资钱包方案初版', '补充报备路径与审批回执', '当前钱包报备版本'],
    operations: ['运营方案草稿', '补充白名单与公告机制', '当前运营方案版本'],
    product: ['产品披露初版', '补充风险揭示与收益分配条款', '当前产品披露版本'],
  };

  const [draftSummary, reviewSummary, latestSummary] = summaries[type];

  return [
    {
      version: 'v1.0',
      updatedAt: shiftDate(updatedAt, -21),
      status: draftStatus,
      summary: draftSummary,
      isLatest: false,
      hash: generateDocumentHash(),
    },
    {
      version: 'v1.1',
      updatedAt: shiftDate(updatedAt, -7),
      status: previousStatus,
      summary: reviewSummary,
      isLatest: false,
      hash: generateDocumentHash(),
    },
    {
      version: 'v2.0',
      updatedAt,
      status,
      summary: latestSummary,
      isLatest: true,
      hash: latestHash,
    },
  ];
}

function generateDocumentHash(): string {
  const chars = '0123456789abcdef';
  let hash = 'Qm';
  for (let i = 0; i < 44; i++) {
    hash += chars[Math.floor(Math.random() * chars.length)];
  }
  return hash;
}

function createRwaDocumentView(
  document: Omit<RwaDocumentView, 'isLatest' | 'history'>,
): RwaDocumentView {
  const hash = generateDocumentHash();
  return {
    ...document,
    hash,
    isLatest: true,
    history: buildDocumentHistory(document.type, document.updatedAt, document.status, hash),
  };
}

function getSharedAssetStatusConfig(product: Pick<Product, 'id' | 'code'>) {
  return SHARED_RWA_ASSETS.find((item) => item.id === product.id || item.code === product.code) || null;
}

function getProductStatusAuditStatus(product: Product) {
  if (product.status === 'approved') return 'trading';
  if (product.status === 'rejected') return 'platform_rejected';
  if (product.status === 'suspended') return 'approved';
  return 'pending_platform_review';
}

function getProductIssuerStatus(product: Product): RwaAssetView['issuerStatus'] {
  if (product.status === 'approved') return 'active';
  if (product.status === 'suspended') return 'suspended';
  if (product.status === 'rejected') return 'rejected';
  if (product.status === 'draft') return 'draft';
  return 'pending_review';
}

export function createDemoContractAddress(seed: string) {
  const hex = Array.from(seed)
    .map((char) => char.charCodeAt(0).toString(16))
    .join('')
    .replace(/[^0-9a-f]/gi, '')
    .slice(0, 40)
    .padEnd(40, '0');
  return `0x${hex}`;
}

export function deriveProductNav(product: Product, sharedNav?: number) {
  if (typeof product.initialNav === 'number' && product.initialNav > 0) {
    return product.initialNav;
  }
  if (typeof sharedNav === 'number' && sharedNav > 0) {
    return sharedNav;
  }
  if (product.status === 'approved' || product.status === 'suspended') {
    const drift = Math.max((product.expectedReturn || 4) / 400, 0.0075);
    return Number((1 + drift).toFixed(4));
  }
  return 1;
}

export function deriveInvestorCount(product: Product) {
  const minSubscription = Math.max(product.minSubscription || 1000, 100);
  return Math.max(32, Math.round((product.totalValue / minSubscription) * 0.015));
}

export function derivePendingMarketCap(product: Product) {
  const factor = product.status === 'rejected' ? 0.22 : 0.35;
  return Math.round(product.totalValue * factor);
}

export function derivePendingInvestorCount(product: Product) {
  const base = Math.max(
    12,
    Math.round((product.totalValue / Math.max(product.minSubscription || 10000, 1000)) * 0.025),
  );
  return product.status === 'rejected' ? Math.max(8, Math.round(base * 0.6)) : base;
}

export function deriveRwaOperationalMetrics(params: {
  totalShares: number;
  marketCap: number;
  nav: number;
  investorCount: number;
}): RwaOperationalMetrics {
  const totalShares = Math.max(params.totalShares || 0, 0);
  const investorCount = Math.max(params.investorCount || 0, 0);
  const nav = Math.max(params.nav || 0, 0.0001);
  const subscribedShares = Math.min(
    totalShares,
    Math.max(0, Math.round((params.marketCap / nav) * 100) / 100),
  );
  const pendingSubscriptionShares = Math.max(0, Math.round((totalShares - subscribedShares) * 100) / 100);
  const whitelistBase = investorCount > 0 ? Math.ceil(investorCount * 1.18) : 0;
  const whitelistCount = Math.max(whitelistBase, Math.ceil(subscribedShares > 0 ? subscribedShares / Math.max(totalShares / Math.max(investorCount || 1, 1), 1) : 0));

  return {
    whitelistCount,
    subscribedShares,
    pendingSubscriptionShares,
  };
}

function splitUnderlyingAssetLabels(underlyingAsset: string) {
  return underlyingAsset
    .split(/[,、，/]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

const DEFAULT_ALLOCATION_WEIGHTS: Record<number, number[]> = {
  1: [100],
  2: [60, 40],
  3: [45, 30, 25],
  4: [35, 25, 22, 18],
  5: [35, 25, 20, 15, 5],
};

function getDefaultAllocationLabels(product: Product) {
  const fromUnderlying = splitUnderlyingAssetLabels(product.underlyingAsset || '');
  if (fromUnderlying.length > 0) {
    return fromUnderlying.slice(0, 5);
  }

  switch (product.type) {
    case 'money_market_fund':
      return ['主权短债', '银行存款', '商业票据', '央行票据', '货币基金'];
    case 'fixed_income_fund':
      return ['投资级企业债', '主权债', '金融债', '现金管理'];
    case 'equity_fund':
      return ['科技', '金融', '消费', '医疗'];
    case 'equity_token':
    case 'private_company_equity':
      return ['核心股权', '员工期权池', '并购储备'];
    case 'real_estate_fund':
      return ['核心物业', '配套资产', '现金储备'];
    case 'finance_lease':
      return ['租赁资产本金', '保证金', '回款储备'];
    default:
      return ['核心资产', '补充资产', '现金储备'];
  }
}

export function buildUnderlyingAssetAllocation(product: Product, totalValue: number): RwaAllocationItem[] {
  if (product.assetAllocation && product.assetAllocation.length > 0) {
    return product.assetAllocation.map((item) => ({
      category: item.category,
      percentage: item.percentage,
      amount: Math.round(totalValue * (item.percentage / 100)),
      supportingFile: item.supportingFile || undefined,
    }));
  }

  const labels = getDefaultAllocationLabels(product);
  const weights = DEFAULT_ALLOCATION_WEIGHTS[labels.length] || [40, 30, 20, 10].slice(0, labels.length);
  const normalizedWeights = weights.slice(0, labels.length);

  return labels.map((label, index) => ({
    category: label,
    percentage: normalizedWeights[index],
    amount: Math.round(totalValue * (normalizedWeights[index] / 100)),
  }));
}

export function buildFallbackNavHistory(product: Product, nav: number) {
  const startNav = typeof product.initialNav === 'number' && product.initialNav > 0
    ? product.initialNav
    : Number((nav * (1 - Math.min((product.expectedReturn || 5) / 150, 0.08))).toFixed(4));

  const points = 8;
  const baseDate = new Date(product.createdAt);

  return Array.from({ length: points }, (_, index) => {
    const progress = index / (points - 1);
    const interpolated = startNav + (nav - startNav) * progress;
    const pointDate = new Date(baseDate);
    pointDate.setMonth(pointDate.getMonth() + index);
    return {
      date: `${pointDate.getFullYear()}-${String(pointDate.getMonth() + 1).padStart(2, '0')}`,
      nav: Number(interpolated.toFixed(4)),
    };
  });
}

export function getProviderAgreementName(
  provider:
    | NonNullable<Product['serviceProviders']>[number]
    | RwaServiceProviderView,
) {
  if ('agreementName' in provider) {
    return provider.agreementName;
  }
  return (provider as NonNullable<Product['serviceProviders']>[number]).agreement?.name || undefined;
}

export function buildDefaultServiceProviders(product: Product): RwaServiceProviderView[] {
  const providerSeed = product.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'RWA001';
  const primaryIdsByType = getProductPrimaryProviderIdsByType(product);
  const hasStoredProviders = Boolean(product.serviceProviders?.length);
  const primaryId = product.primaryServiceProviderId || product.serviceProviders?.find((provider) => provider.isPrimary)?.id;

  const fallbackProviders: Array<Omit<RwaServiceProviderView, 'typeLabel' | 'responsibilities'>> = [
    {
      id: `${product.id}_law`,
      name: '环球合规律师事务所',
      type: 'law_firm',
      licenseNumber: `LAW-${providerSeed}`,
      contactPerson: '陈律师',
      contactEmail: 'legal@rwa-law.example',
      agreementName: `${product.code}_法律顾问合作协议.pdf`,
    },
    {
      id: `${product.id}_audit`,
      name: product.auditor || '华信会计师事务所',
      type: 'accounting_firm',
      licenseNumber: `AUD-${providerSeed}`,
      contactPerson: '李审计',
      contactEmail: 'audit@rwa-audit.example',
      agreementName: `${product.code}_审计服务协议.pdf`,
    },
    {
      id: `${product.id}_security`,
      name: '链安技术审计有限公司',
      type: 'security_audit_firm',
      licenseNumber: `SEC-${providerSeed}`,
      contactPerson: '周工',
      contactEmail: 'security@rwa-sec.example',
      agreementName: `${product.code}_技术审计服务协议.pdf`,
    },
    {
      id: `${product.id}_licensed`,
      name: product.custodian || '香港虚拟资产服务有限公司',
      type: 'licensed_entity',
      licenseNumber: `VASP-${providerSeed}`,
      contactPerson: '张明',
      contactEmail: 'ops@rwa-vasp.example',
      agreementName: `${product.code}_代币托管与运营协议.pdf`,
    },
    {
      id: `${product.id}_secretary`,
      name: '维港基金秘书服务有限公司',
      type: 'fund_secretary',
      licenseNumber: `FSC-${providerSeed}`,
      contactPerson: '何秘书',
      contactEmail: 'secretary@rwa-fundsec.example',
      agreementName: `${product.code}_基金秘书服务协议.pdf`,
    },
  ];

  const sourceProviders = hasStoredProviders
    ? (product.serviceProviders || []).filter((provider) => !provider.isRemoved).map((provider) => ({
        id: provider.id,
        name: provider.name,
        type: provider.type,
        licenseNumber: provider.licenseNumber,
        contactPerson: provider.contactPerson,
        contactEmail: provider.contactEmail,
        agreementName: provider.agreement?.name || undefined,
        isPrimary: provider.isPrimary,
      }))
    : fallbackProviders;

  return sourceProviders.map((provider) => {
    const rolePrimaryId = primaryIdsByType[provider.type as keyof typeof primaryIdsByType];
    const isPrimary = rolePrimaryId
      ? rolePrimaryId === provider.id
      : hasStoredProviders
        ? Boolean(provider.isPrimary || provider.id === primaryId)
        : true;

    return {
      ...provider,
      isPrimary,
      primaryScopeLabel: isPrimary
        ? `${SERVICE_PROVIDER_TYPE_LABELS[provider.type] || provider.type}角色主服务机构`
        : undefined,
      typeLabel: SERVICE_PROVIDER_TYPE_LABELS[provider.type] || provider.type,
      responsibilities: SERVICE_PROVIDER_RESPONSIBILITIES[provider.type] || ['资料交付', '项目协同'],
    };
  });
}

function buildIssuerProfile(product: Product): RwaIssuerProfileView {
  const registrationSeed = product.code.replace(/[^A-Z0-9]/gi, '').slice(0, 8).toUpperCase();
  const jurisdiction = product.underlyingAssetJurisdiction || '香港特别行政区';
  const addressLocale = jurisdiction.includes('香港')
    ? '香港中环金融街 88 号 12 楼'
    : jurisdiction.includes('新加坡')
      ? '1 Raffles Place, #28-61 Singapore'
      : jurisdiction.includes('美国')
        ? '1209 Orange Street, Wilmington, Delaware'
        : 'Vistra Corporate Services Centre, Wickhams Cay II';

  const kyb = product.issuerKYB;

  return {
    companyName: kyb?.companyName || product.issuerName,
    registrationNumber: kyb?.registrationNumber || `REG-${registrationSeed || 'RWA001'}`,
    jurisdiction: kyb?.jurisdiction || jurisdiction,
    registrationDate: kyb?.registrationDate || product.createdAt.slice(0, 10),
    address: kyb?.registeredAddress || addressLocale,
    website: kyb?.website || `https://${product.issuerName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.example.com`,
    kybStatus: product.status === 'approved' || product.status === 'suspended' ? 'verified' : 'pending',
    kybExpireDate: '2027-12-31',
    authorizedSignatories: [
      { name: kyb?.authorizedSignatory || '王晓峰', position: '授权签字人', idVerified: true },
      { name: '林嘉雯', position: '合规负责人', idVerified: true },
    ],
  };
}

function buildBaseDocuments(product: Product, providers: RwaServiceProviderView[]): RwaDocumentView[] {
  const updatedAt = product.updatedAt.slice(0, 10);
  const status: RwaDocumentView['status'] =
    product.status === 'rejected' ? 'rejected' : product.status === 'approved' || product.status === 'suspended' ? 'approved' : 'pending';

  const documents: RwaDocumentView[] = [
    createRwaDocumentView({
      id: `${product.id}_application`,
      name: `${product.code}_资产发行申请表.pdf`,
      type: 'application',
      typeLabel: '发行申请',
      source: product.issuerName,
      status,
      updatedAt,
      description: '包含资产基本信息、发行条款、投资者范围与链上部署配置。',
      previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
    }),
    createRwaDocumentView({
      id: `${product.id}_issuer_profile`,
      name: `${product.code}_发行方KYB资料包.pdf`,
      type: 'issuer',
      typeLabel: '发行方资料',
      source: product.issuerName,
      status,
      updatedAt,
      description: '发行方主体资料、授权签字人证明与企业合规信息。',
      previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
    }),
    createRwaDocumentView({
      id: `${product.id}_term_sheet`,
      name: `${product.code}_产品说明书与风险披露.pdf`,
      type: 'product',
      typeLabel: '产品文件',
      source: product.issuerName,
      status,
      updatedAt,
      description: '产品投资范围、风险披露、收益分配与赎回机制说明。',
      previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
    }),
  ];

  if (product.initialNavReport?.name) {
    documents.push(createRwaDocumentView({
      id: `${product.id}_initial_nav`,
      name: product.initialNavReport.name,
      type: 'nav_report',
      typeLabel: '初始NAV报告',
      source: product.issuerName,
      status,
      updatedAt: product.navDate || updatedAt,
      description: '发行前初始净值与底层资产估值审计文件。',
      previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
    }));
  }

  providers.forEach((provider) => {
    const agreementName = provider.agreementName;
    if (agreementName) {
      documents.push(createRwaDocumentView({
        id: `${product.id}_${provider.id}_agreement`,
        name: agreementName,
        type: provider.type === 'licensed_entity' ? 'operations' : provider.type === 'security_audit_firm' ? 'security' : provider.type === 'law_firm' ? 'legal' : provider.type === 'contract_tech_firm' ? 'security' : 'audit',
        typeLabel: `${provider.typeLabel}合作协议`,
        source: provider.name,
        status,
        updatedAt,
        description: `${provider.typeLabel}与发行方的合作协议及服务委托范围。`,
        previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
      }));
    }
  });

  const providerRoleDocuments: RwaDocumentView[] = providers.flatMap((provider): RwaDocumentView[] => {
    if (provider.type === 'law_firm') {
      return [
        createRwaDocumentView({
          id: `${product.id}_${provider.id}_opinion`,
          name: `${product.code}_法律意见书.pdf`,
          type: 'legal',
          typeLabel: '法律意见',
          source: provider.name,
          status,
          updatedAt,
          description: '律师事务所出具的发行合规性、销售限制及风险披露意见。',
          previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
        }),
      ];
    }
    if (provider.type === 'accounting_firm') {
      return [
        createRwaDocumentView({
          id: `${product.id}_${provider.id}_audit`,
          name: `${product.code}_审计报告.pdf`,
          type: 'audit',
          typeLabel: '审计报告',
          source: provider.name,
          status,
          updatedAt,
          description: '会计事务所提交的底层资产审计与财务鉴证报告。',
          previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
        }),
        createRwaDocumentView({
          id: `${product.id}_${provider.id}_valuation`,
          name: `${product.code}_估值复核说明.pdf`,
          type: 'valuation',
          typeLabel: '估值报告',
          source: provider.name,
          status,
          updatedAt,
          description: '底层资产估值模型、假设条件与复核结论。',
          previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
        }),
      ];
    }
    if (provider.type === 'security_audit_firm') {
      return [
        createRwaDocumentView({
          id: `${product.id}_${provider.id}_security`,
          name: `${product.code}_智能合约安全审计.pdf`,
          type: 'security',
          typeLabel: '技术审计',
          source: provider.name,
          status,
          updatedAt,
          description: '合约安全审计、漏洞复测与链上部署核验报告。',
          previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
        }),
      ];
    }
    if (provider.type === 'licensed_entity') {
      return [
        createRwaDocumentView({
          id: `${product.id}_${provider.id}_wallet`,
          name: `${product.code}_募资钱包报备审批文件.pdf`,
          type: 'wallet',
          typeLabel: '募资钱包',
          source: provider.name,
          status,
          updatedAt,
          description: '主副募资钱包地址、审批回执与资金归集方案。',
          previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
        }),
        createRwaDocumentView({
          id: `${product.id}_${provider.id}_ops`,
          name: `${product.code}_白名单与投资者运营方案.pdf`,
          type: 'operations',
          typeLabel: '运营方案',
          source: provider.name,
          status,
          updatedAt,
          description: '白名单、投资者准入、公告通知与代币运营机制。',
          previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
        }),
      ];
    }
    if (provider.type === 'fund_secretary') {
      return [
        createRwaDocumentView({
          id: `${product.id}_${provider.id}_minutes`,
          name: `${product.code}_董事会与投决会纪要.pdf`,
          type: 'operations',
          typeLabel: '会议纪要',
          source: provider.name,
          status,
          updatedAt,
          description: '基金秘书归档的董事会/投决会纪要及治理决议摘要。',
          previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
        }),
        createRwaDocumentView({
          id: `${product.id}_${provider.id}_nav_maintenance`,
          name: `${product.code}_NAV维护与收益披露记录.pdf`,
          type: 'operations',
          typeLabel: 'NAV维护',
          source: provider.name,
          status,
          updatedAt,
          description: '基金秘书维护的 NAV 更新、年化收益披露与复核记录。',
          previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
        }),
        createRwaDocumentView({
          id: `${product.id}_${provider.id}_filing`,
          name: `${product.code}_法定申报台账.pdf`,
          type: 'operations',
          typeLabel: '法定申报',
          source: provider.name,
          status,
          updatedAt,
          description: '基金秘书维护的 NAR1 / BR / SCR 等法定申报计划与执行台账。',
          previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
        }),
      ];
    }
    if (provider.type === 'contract_tech_firm') {
      return [
        createRwaDocumentView({
          id: `${product.id}_${provider.id}_contract_dev`,
          name: `${product.code}_智能合约开发方案.pdf`,
          type: 'security',
          typeLabel: '合约开发',
          source: provider.name,
          status,
          updatedAt,
          description: '智能合约架构设计、功能实现与测试方案。',
          previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
        }),
        createRwaDocumentView({
          id: `${product.id}_${provider.id}_contract_deploy`,
          name: `${product.code}_合约部署记录.pdf`,
          type: 'security',
          typeLabel: '合约部署',
          source: provider.name,
          status,
          updatedAt,
          description: '合约部署地址、部署交易哈希与初始化参数记录。',
          previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
        }),
        createRwaDocumentView({
          id: `${product.id}_${provider.id}_contract_upgrade`,
          name: `${product.code}_合约升级说明.pdf`,
          type: 'security',
          typeLabel: '合约升级',
          source: provider.name,
          status,
          updatedAt,
          description: '合约升级方案、代理模式与升级执行记录。',
          previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
        }),
      ];
    }
    return [];
  });

  const uploadedAuditFiles = (product.auditFiles || []).map((file, index) => createRwaDocumentView({
    id: `${product.id}_audit_file_${index}`,
    name: file.name,
    type: file.type === 'valuation' ? 'valuation' : file.type === 'audit' ? 'audit' : 'product',
    typeLabel: file.type === 'valuation' ? '估值报告' : file.type === 'audit' ? '审计报告' : '产品文件',
    source: product.issuerName,
    status,
    updatedAt,
    description: '发行方在申请过程中上传的补充审计或产品文件。',
    previewUrl: '/documents/sample-asset-document.pdf',
      downloadUrl: '/documents/sample-asset-document.pdf',
  })) as RwaDocumentView[];

  return [...documents, ...providerRoleDocuments, ...uploadedAuditFiles];
}

function pickSupportingDocuments(
  documents: RwaDocumentView[],
  types: RwaDocumentView['type'][],
) {
  return documents
    .filter((document) => types.includes(document.type))
    .map(({ id, name, type, typeLabel, source, status, updatedAt }) => ({
      id,
      name,
      type,
      typeLabel,
      source,
      status,
      updatedAt,
    }));
}

function buildDisclosureCoverage(
  documents: RwaDocumentView[],
  providers: RwaServiceProviderView[],
): RwaDisclosureCoverageItem[] {
  const coverage: RwaDisclosureCoverageItem[] = [
    {
      key: 'asset_allocation',
      title: '资产配置与估值依据',
      description: '资产配置、初始 NAV 与后续估值口径以产品说明书、审计报告和估值复核文件为准。',
      supportingDocuments: pickSupportingDocuments(documents, ['product', 'nav_report', 'audit', 'valuation']),
    },
    {
      key: 'issuer_qualification',
      title: '发行主体与发行资格',
      description: '发行方主体资格、授权签字人与发行申请材料由发行方资料包和法律意见共同支撑。',
      supportingDocuments: pickSupportingDocuments(documents, ['application', 'issuer', 'legal']),
    },
    {
      key: 'service_provider_delivery',
      title: '服务机构交付与持续披露',
      description: '律师、会计、技术审计与持牌运营机构的交付物共同构成产品上线与持续运营的依据。',
      supportingDocuments: pickSupportingDocuments(documents, ['legal', 'audit', 'valuation', 'security', 'operations']),
    },
  ];

  if (providers.some((provider) => provider.type === 'licensed_entity')) {
    coverage.push({
      key: 'fundraising_wallet',
      title: '募资钱包与投资者运营安排',
      description: '募资钱包报备、白名单管理与投资者通知安排由持牌券商运营文件和报备文件支撑。',
      supportingDocuments: pickSupportingDocuments(documents, ['wallet', 'operations', 'legal']),
    });
  }

  return coverage;
}

export function buildRwaAssetView(product: Product): RwaAssetView {
  const shared = getSharedAssetStatusConfig(product);
  const nav = deriveProductNav(product, shared?.nav);
  const issuerStatus = (shared?.issuerStatus as RwaAssetView['issuerStatus']) || getProductIssuerStatus(product);
  const auditStatus = shared?.auditStatus || getProductStatusAuditStatus(product);
  const marketCap =
    typeof shared?.marketCap === 'number' && shared.marketCap > 0
      ? shared.marketCap
      : product.status === 'approved' || product.status === 'suspended'
        ? product.totalValue
        : derivePendingMarketCap(product);
  const investorCount =
    typeof shared?.investorCount === 'number' && shared.investorCount > 0
      ? shared.investorCount
      : product.status === 'approved' || product.status === 'suspended'
        ? deriveInvestorCount(product)
        : derivePendingInvestorCount(product);
  const totalShares =
    typeof product.tokenSupply === 'number' && product.tokenSupply > 0
      ? product.tokenSupply
      : typeof shared?.totalShares === 'number' && shared.totalShares > 0
      ? shared.totalShares
      : Math.round((marketCap / Math.max(nav, 0.0001)) * 100) / 100;
  const serviceProviders = buildDefaultServiceProviders(product);
  const issuerProfile = buildIssuerProfile(product);
  const allocation = buildUnderlyingAssetAllocation(product, marketCap);
  const accountingFirm = serviceProviders.find((provider) => provider.type === 'accounting_firm');
  const licensedEntity = serviceProviders.find((provider) => provider.type === 'licensed_entity');
  const navHistory = buildFallbackNavHistory(product, nav);
  const documents = buildBaseDocuments(product, serviceProviders);
  const operationalMetrics = deriveRwaOperationalMetrics({
    totalShares,
    marketCap,
    nav,
    investorCount,
  });

  return {
    id: product.id,
    name: product.name,
    code: product.code,
    ticker: product.ticker || product.code,
    type: product.type,
    typeLabel: PRODUCT_TYPE_LABELS[product.type] || product.type,
    status: product.status,
    issuerStatus,
    auditStatus,
    annualReturn: product.expectedReturn || 0,
    nav,
    totalShares,
    marketCap,
    investorCount,
    totalValueLocked: marketCap,
    riskLevel: product.riskLevel,
    issuerName: product.issuerName,
    description: product.description || shared?.description || '发行方与各参与服务机构已提交项目资料，产品处于持续披露与合规管理之中。',
    underlyingAsset: product.underlyingAsset || '底层资产组合待披露',
    underlyingAssetJurisdiction: product.underlyingAssetJurisdiction,
    underlyingAssetAllocation: allocation,
    chains: product.chains || [shared?.chainId || 'ethereum'],
    chainId: (product.chains?.[0] || shared?.chainId || 'ethereum').toLowerCase(),
    minSubscription: product.minSubscription || 100,
    maxSubscription: product.maxSubscription,
    currency: product.currency || 'USD',
    supportedCurrencies: product.supportedCurrencies || (product.currency ? [product.currency] : ['USD']),
    maturity: product.maturity || '无固定期限',
    manager: product.manager || product.issuerName,
    custodian: product.custodian || '香港虚拟资产服务有限公司',
    auditor: product.auditor || '华信会计师事务所',
    createdAt: product.createdAt.split('T')[0],
    navDate: product.navDate,
    initialNav: product.initialNav,
    initialNavReportName: product.initialNavReport?.name,
    contractAddress: createDemoContractAddress(product.code),
    navHistory,
    assetManagerProfile: {
      name: product.assetManagerProfile?.name || product.manager || product.issuerName,
      license: product.assetManagerProfile?.license || `资产管理备案号 ${product.code}-AM`,
      aum: product.assetManagerProfile?.aum || Math.max(marketCap, product.totalValue),
      established: product.assetManagerProfile?.established || `${Math.max(2016, Number(product.createdAt.slice(0, 4)) - 3)}-06-15`,
      rating: product.assetManagerProfile?.rating || (product.riskLevel === 'low' ? 'AA' : product.riskLevel === 'medium' ? 'A' : 'BBB'),
    },
    custodianProfile: {
      name: product.custodianProfile?.name || product.custodian || licensedEntity?.name || '香港虚拟资产服务有限公司',
      license: product.custodianProfile?.license || `托管资质 ${product.code}-CU`,
      assetSafeguard: product.custodianProfile?.assetSafeguard || '底层资产与客户资金分账托管，募资钱包、托管账户与投资者白名单保持穿透核验。',
    },
    auditorProfile: {
      name: product.auditorProfile?.name || product.auditor || accountingFirm?.name || '华信会计师事务所',
      report: product.auditorProfile?.report || `${product.issuerName} 已同步审计、估值与持续披露资料`,
      lastAuditDate: product.auditorProfile?.lastAuditDate || product.navDate || product.updatedAt.slice(0, 10),
    },
    serviceProviders,
    documents,
    issuerProfile,
    disclosureCoverage: buildDisclosureCoverage(documents, serviceProviders),
    operationalMetrics,
  };
}
