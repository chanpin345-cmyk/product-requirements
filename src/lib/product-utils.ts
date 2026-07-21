'use client';

import { buildRwaAssetView, type RwaDocumentView, type RwaServiceProviderView } from '@/lib/rwa-asset-view';
import { getRwaWorkflowState, isWorkflowInvestorVisible } from '@/lib/rwa-workflow-state';
import { ASSIGNABLE_INTERMEDIARY_TYPES, INTERMEDIARY_TYPE_CONFIG, type AssignableIntermediaryType } from '@/lib/intermediary-utils';

// 产品审核状态
export type ProductStatus = 'draft' | 'pending_review' | 'issuer_handover' | 'approved' | 'rejected' | 'suspended';

export type LicensedWalletStatus = 'approved' | 'pending' | 'draft' | 'rejected';
export type LicensedWalletType = 'fundraising' | 'reserve' | 'mint_receipt' | 'operation';
export type TokenMintStatus = 'not_started' | 'pending_wallet_setup' | 'ready_to_mint' | 'minting' | 'minted';

export interface LicensedEntityWalletRecord {
  id: string;
  type: LicensedWalletType;
  label: string;
  chain: string;
  address: string;
  currency: string;
  purpose: string;
  status: LicensedWalletStatus;
  approvalFile?: string;
  isActive?: boolean;
  updatedAt: string;
}

export interface LicensedEntityWalletConfig {
  managedByLicensedEntity: boolean;
  mintStatus: TokenMintStatus;
  mintRequestedAt?: string;
  mintedAt?: string;
  mintReceiverWalletId?: string;
  operationWalletId?: string;
  activeFundraisingWalletId?: string;
  note?: string;
  wallets: LicensedEntityWalletRecord[];
}

// 产品接口
export interface Product {
  id: string;
  name: string;
  code: string;
  ticker?: string;
  issuerName: string;
  issuerEmail: string;
  type: string;
  totalValue: number;
  expectedReturn: number;
  riskLevel: 'low' | 'medium' | 'high';
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
  description?: string;
  underlyingAsset?: string;
  underlyingAssetJurisdiction?: string;
  chains?: string[];
  allowedInvestors?: string[];
  minSubscription?: number;
  maxSubscription?: number;
  currency?: string;
  supportedCurrencies?: string[];
  maturity?: string;
  manager?: string;
  custodian?: string;
  auditor?: string;
  assetManagerProfile?: {
    name?: string;
    license?: string;
    aum?: number;
    established?: string;
    rating?: string;
  };
  custodianProfile?: {
    name?: string;
    license?: string;
    assetSafeguard?: string;
  };
  auditorProfile?: {
    name?: string;
    report?: string;
    lastAuditDate?: string;
  };
  bannerImage?: string;
  specificFields?: Record<string, string>;
  auditFiles?: Array<{ type: string; name: string }>;
  initialNav?: number;
  navDate?: string;
  initialNavReport?: { name: string; size?: string | number };
  assetAllocation?: Array<{
    category: string;
    percentage: number;
    supportingFile?: { name: string; size: number };
  }>;
  primaryServiceProviderId?: string;
  primaryServiceProviderIdsByType?: Partial<Record<AssignableIntermediaryType, string>>;
  enabledServiceProviderTypes?: AssignableIntermediaryType[];
  navMaintainerProviderId?: string;
  issuerKYB?: {
    companyName: string;
    registrationNumber: string;
    jurisdiction: string;
    registrationDate: string;
    registeredAddress: string;
    website?: string;
    authorizedSignatory: string;
    signatoryId: string;
    uboInfo?: { name: string; ownership: string; id: string }[];
  };
  serviceProviders?: Array<{
    id: string;
    name: string;
    type: string;
    licenseNumber?: string;
    contactPerson?: string;
    contactEmail?: string;
    isPrimary?: boolean;
    isNavMaintainer?: boolean;
    isRemoved?: boolean;
    agreement?: { name: string; size?: string | number } | null;
  }>;
  compliance?: Record<string, unknown>;
  tokenSupply?: number;
  availableSubscriptionSupply?: number;
  tokenUnitDescription?: string;
  chainAllocationSummary?: string;
  issuanceSummary?: string;
  licensedEntityWalletConfig?: LicensedEntityWalletConfig;
  sfcReferenceNumber?: string;
  sfcApprovalImage?: string;
}

export type ProductServiceProvider = NonNullable<Product['serviceProviders']>[number];

// Products storage key
const PRODUCTS_STORAGE_KEY = 'rwa_platform_products';

function sanitizeStoredJson(raw: string) {
  if (typeof raw !== 'string') return '';
  // Browser plugins may inject invalid unicode separators into localStorage payload.
  return raw
    .replace(/\u2028/g, '')
    .replace(/\u2029/g, '')
    .replace(/^\uFEFF/, '');
}

// Get products from storage
export function getStoredProducts(): Product[] {
  if (typeof window === 'undefined') return getMockProducts();
  const stored = localStorage.getItem(PRODUCTS_STORAGE_KEY);
  if (stored) {
    try {
      const products = JSON.parse(sanitizeStoredJson(stored)) as Product[];
      const mockProducts = getMockProducts();
      const mockMap = new Map(mockProducts.map((p) => [p.id, p]));
      let nextProducts = products;

      if (nextProducts.length > 0 && !nextProducts[0].chains) {
        nextProducts = nextProducts.map((p) => ({
          ...p,
          chains: mockMap.get(p.id)?.chains || ['ethereum'],
        }));
      }

      const existingIds = new Set(nextProducts.map((p) => p.id));
      const missingMockProducts = mockProducts.filter((p) => !existingIds.has(p.id));
      if (missingMockProducts.length > 0) {
        nextProducts = [...nextProducts, ...missingMockProducts];
      }

      if (nextProducts !== products) {
        localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(nextProducts));
      }

      return nextProducts;
    } catch {
      return [];
    }
  }
  return getMockProducts();
}

// Save products to storage
export function saveStoredProducts(products: Product[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
}

export function getProductPrimaryProviderIdsByType(
  product: Pick<Product, 'serviceProviders' | 'primaryServiceProviderId' | 'primaryServiceProviderIdsByType'>,
): Partial<Record<AssignableIntermediaryType, string>> {
  const explicit = product.primaryServiceProviderIdsByType || {};
  const result: Partial<Record<AssignableIntermediaryType, string>> = { ...explicit };
  const activeProviders = getProductActiveServiceProviders(product);

  activeProviders.forEach((provider) => {
    const providerType = provider.type as AssignableIntermediaryType;
    if (provider.isPrimary && !result[providerType]) {
      result[providerType] = provider.id;
    }
  });

  if (product.primaryServiceProviderId && activeProviders.length) {
    const matched = activeProviders.find((provider) => provider.id === product.primaryServiceProviderId);
    if (matched) {
      const providerType = matched.type as AssignableIntermediaryType;
      if (!result[providerType]) {
        result[providerType] = matched.id;
      }
    }
  }

  ASSIGNABLE_INTERMEDIARY_TYPES.forEach((providerType) => {
    if (result[providerType]) return;
    const providersInRole = activeProviders.filter((provider) => provider.type === providerType);
    if (providersInRole.length === 1) {
      result[providerType] = providersInRole[0].id;
    }
  });

  return result;
}

export function getEnabledServiceProviderTypes(
  product: Pick<Product, 'serviceProviders' | 'enabledServiceProviderTypes'>,
): AssignableIntermediaryType[] {
  if (product.enabledServiceProviderTypes?.length) {
    return product.enabledServiceProviderTypes;
  }

  const types = new Set<AssignableIntermediaryType>();
  (product.serviceProviders || []).forEach((provider) => {
    types.add(provider.type as AssignableIntermediaryType);
  });

  return Array.from(types);
}

export function getProductActiveServiceProviders(
  product: Pick<Product, 'serviceProviders'>,
): ProductServiceProvider[] {
  return (product.serviceProviders || []).filter((provider) => !provider.isRemoved);
}

export function isRolePrimaryServiceProvider(
  product: Pick<Product, 'serviceProviders' | 'primaryServiceProviderId' | 'primaryServiceProviderIdsByType'>,
  provider: Pick<ProductServiceProvider, 'id' | 'type' | 'isPrimary'>,
): boolean {
  const primaryIdsByType = getProductPrimaryProviderIdsByType(product);
  const providerType = provider.type as AssignableIntermediaryType;
  const rolePrimaryId = primaryIdsByType[providerType];
  if (rolePrimaryId) {
    return rolePrimaryId === provider.id;
  }
  return Boolean(product.primaryServiceProviderId && product.primaryServiceProviderId === provider.id) || Boolean(provider.isPrimary);
}

export function getGroupedProductServiceProviders(
  product: Pick<Product, 'serviceProviders' | 'primaryServiceProviderId' | 'primaryServiceProviderIdsByType'>,
): Partial<Record<AssignableIntermediaryType, ProductServiceProvider[]>> {
  const grouped: Partial<Record<AssignableIntermediaryType, ProductServiceProvider[]>> = {};

  getProductActiveServiceProviders(product).forEach((provider) => {
    const providerType = provider.type as AssignableIntermediaryType;
    if (!grouped[providerType]) {
      grouped[providerType] = [];
    }
    grouped[providerType]!.push(provider);
  });

  ASSIGNABLE_INTERMEDIARY_TYPES.forEach((providerType) => {
    const providers = grouped[providerType];
    if (!providers?.length) return;
    grouped[providerType] = [...providers].sort((left, right) => {
      const leftPrimary = isRolePrimaryServiceProvider(product, left);
      const rightPrimary = isRolePrimaryServiceProvider(product, right);
      if (leftPrimary !== rightPrimary) {
        return leftPrimary ? -1 : 1;
      }
      return left.name.localeCompare(right.name, 'zh-CN');
    });
  });

  return grouped;
}

export function getRolePrimaryProviderSummaries(
  product: Pick<Product, 'serviceProviders' | 'primaryServiceProviderId' | 'primaryServiceProviderIdsByType'>,
): Array<{ type: AssignableIntermediaryType; label: string; providerId?: string; providerName?: string }> {
  const activeProviders = getProductActiveServiceProviders(product);
  return ASSIGNABLE_INTERMEDIARY_TYPES
    .map((providerType) => {
      const provider = activeProviders.find((item) => isRolePrimaryServiceProvider(product, item) && item.type === providerType);
      return {
        type: providerType,
        label: INTERMEDIARY_TYPE_CONFIG[providerType].label,
        providerId: provider?.id,
        providerName: provider?.name,
      };
    })
    .filter((item) => item.providerName);
}

// Get only approved products (for investor portal)
export function getApprovedProducts(): Product[] {
  const products = getStoredProducts();
  return products.filter((p) => p.status === 'approved' && isWorkflowInvestorVisible(p, getRwaWorkflowState(p.id, p)));
}

// Get pending products (for admin review)
export function getPendingProducts(): Product[] {
  const products = getStoredProducts();
  return products.filter(p => p.status === 'pending_review');
}

// Create a new product (for issuer portal)
export function createProduct(product: Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'status'>, status: ProductStatus = 'issuer_handover'): Product {
  const products = getStoredProducts();
  const newProduct: Product = {
    ...product,
    id: 'product_' + Date.now(),
    status,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  products.push(newProduct);
  saveStoredProducts(products);
  return newProduct;
}

// Update product status (for admin)
export function updateProductStatus(productId: string, status: ProductStatus): boolean {
  const products = getStoredProducts();
  const index = products.findIndex(p => p.id === productId);
  if (index < 0) return false;
  
  products[index].status = status;
  products[index].updatedAt = new Date().toISOString();
  saveStoredProducts(products);
  return true;
}

// Mock products for initial data
function getMockProducts(): Product[] {
  return [
    // === 货币市场基金 (Money Market Fund) ===
    {
      id: '1',
      name: '全球美元货币市场基金',
      code: 'MMF-Global-USD',
      ticker: 'ybUSDC',
      issuerName: 'Global Asset Management',
      issuerEmail: 'contact@global-am.com',
      type: 'money_market_fund',
      totalValue: 125500000,
      expectedReturn: 5.2,
      riskLevel: 'low',
      status: 'approved',
      createdAt: '2026-01-15T10:00:00Z',
      updatedAt: '2026-01-16T14:30:00Z',
      description: '投资于高信用评级的短期美元资产，主要包括美国国库券、银行定期存款和高质量商业票据。',
      underlyingAsset: '美国国库券、银行定期存款、商业票据',
      underlyingAssetJurisdiction: '美国 (United States) - 特拉华州',
      chains: ['ethereum'],
      minSubscription: 100,
      currency: 'USD',
      maturity: '无固定期限',
    },
    {
      id: '1b',
      name: '亚太美元货币基金',
      code: 'MMF-APAC-USD',
      ticker: 'ybAPM',
      issuerName: 'Asia Pacific Treasury',
      issuerEmail: 'info@apactreasury.com',
      type: 'money_market_fund',
      totalValue: 45600000,
      expectedReturn: 4.8,
      riskLevel: 'low',
      status: 'approved',
      createdAt: '2026-02-10T08:00:00Z',
      updatedAt: '2026-02-11T09:00:00Z',
      description: '专注于亚太市场美元短期资产配置。',
      underlyingAsset: '亚洲主权债券、金融机构存款',
      underlyingAssetJurisdiction: '新加坡 (Singapore)',
      chains: ['polygon'],
      minSubscription: 500,
      currency: 'USD',
      maturity: '无固定期限',
    },
    {
      id: '1c',
      name: '欧元货币市场基金',
      code: 'MMF-Europa-EUR',
      ticker: 'ybEUR',
      issuerName: 'Euro Liquidity Partners',
      issuerEmail: 'contact@euroliquidity.eu',
      type: 'money_market_fund',
      totalValue: 32800000,
      expectedReturn: 3.5,
      riskLevel: 'low',
      status: 'approved',
      createdAt: '2026-03-01T10:00:00Z',
      updatedAt: '2026-03-02T11:00:00Z',
      description: '投资欧洲高质量欧元计价短期资产。',
      underlyingAsset: '欧洲央行票据、欧元区银行存款',
      underlyingAssetJurisdiction: '欧盟 (EU) - 卢森堡',
      chains: ['base'],
      minSubscription: 100,
      currency: 'EUR',
      maturity: '无固定期限',
    },

    // === 固定收益/债券基金 (Fixed Income Fund) ===
    {
      id: '2',
      name: '高收益债券精选基金',
      code: 'HY-Bond-USD',
      ticker: 'ybHYB',
      issuerName: 'Fixed Income Pro',
      issuerEmail: 'info@fixedincomepro.com',
      type: 'fixed_income_fund',
      totalValue: 87300000,
      expectedReturn: 8.5,
      riskLevel: 'medium',
      status: 'approved',
      createdAt: '2026-02-01T08:00:00Z',
      updatedAt: '2026-02-02T10:00:00Z',
      description: '投资于投资级及高收益企业债券，追求稳定收益。',
      underlyingAsset: '企业债券、政府债券',
      underlyingAssetJurisdiction: '开曼群岛 (Cayman Islands)',
      chains: ['polygon'],
      minSubscription: 1000,
      currency: 'USD',
      maturity: '3年封闭期',
    },
    {
      id: '2b',
      name: '亚洲美元债券基金',
      code: 'FI-Asia-USD',
      ticker: 'ybASF',
      issuerName: 'AsiaBond Capital',
      issuerEmail: 'invest@asiabondcap.com',
      type: 'fixed_income_fund',
      totalValue: 65200000,
      expectedReturn: 6.8,
      riskLevel: 'medium',
      status: 'approved',
      createdAt: '2026-02-20T09:00:00Z',
      updatedAt: '2026-02-21T10:00:00Z',
      description: '投资于亚洲发行人发行的美元计价债券。',
      underlyingAsset: '亚洲企业美元债、亚洲主权美元债',
      underlyingAssetJurisdiction: '香港 (Hong Kong SAR)',
      chains: ['arbitrum'],
      minSubscription: 1000,
      currency: 'USD',
      maturity: '2年封闭期',
    },
    {
      id: '2c',
      name: '投资级公司债券基金',
      code: 'IG-Bond-USD',
      ticker: 'ybIGC',
      issuerName: 'Quality Fixed Income',
      issuerEmail: 'contact@qualityfi.com',
      type: 'fixed_income_fund',
      totalValue: 95000000,
      expectedReturn: 5.5,
      riskLevel: 'low',
      status: 'approved',
      createdAt: '2026-03-05T08:00:00Z',
      updatedAt: '2026-03-06T09:00:00Z',
      description: '专注投资于BBB级以上投资级公司债券。',
      underlyingAsset: '投资级公司债券',
      underlyingAssetJurisdiction: '美国 (United States) - 纽约州',
      chains: ['ethereum'],
      minSubscription: 500,
      currency: 'USD',
      maturity: '无固定期限',
    },
    {
      id: '2d',
      name: '新兴市场本币债基金',
      code: 'EM-Local-Bond',
      ticker: 'ybEML',
      issuerName: 'Emerging Markets Debt',
      issuerEmail: 'info@emdebt.com',
      type: 'fixed_income_fund',
      totalValue: 28500000,
      expectedReturn: 9.2,
      riskLevel: 'high',
      status: 'approved',
      createdAt: '2026-03-15T10:00:00Z',
      updatedAt: '2026-03-16T11:00:00Z',
      description: '配置新兴市场本币计价主权债券和准主权债券。',
      underlyingAsset: '新兴市场本币国债、准主权债',
      underlyingAssetJurisdiction: '英国 (United Kingdom)',
      chains: ['optimism'],
      minSubscription: 5000,
      currency: 'USD',
      maturity: '5年封闭期',
    },

    // === 股票基金及ETF (Equity Fund & ETF) ===
    {
      id: '3',
      name: '亚洲科技股权基金',
      code: 'Equity-Select-Global',
      ticker: 'ybASF',
      issuerName: 'Equity Masters',
      issuerEmail: 'contact@equitymasters.com',
      type: 'equity_fund',
      totalValue: 125000000,
      expectedReturn: 12.0,
      riskLevel: 'high',
      status: 'approved',
      createdAt: '2026-02-15T09:00:00Z',
      updatedAt: '2026-02-16T11:00:00Z',
      description: '投资于全球优质上市公司股票，追求长期资本增值。',
      underlyingAsset: 'NASDAQ、NYSE上市股票',
      underlyingAssetJurisdiction: '开曼群岛 (Cayman Islands)',
      chains: ['arbitrum'],
      minSubscription: 5000,
      currency: 'USD',
      maturity: '无固定期限',
    },
    {
      id: '3b',
      name: '美国大盘股指数基金',
      code: 'ETF-US-Top',
      ticker: 'ybUTP',
      issuerName: 'US Equity Partners',
      issuerEmail: 'invest@usequity.com',
      type: 'equity_fund',
      totalValue: 178000000,
      expectedReturn: 10.5,
      riskLevel: 'medium',
      status: 'approved',
      createdAt: '2026-01-25T08:00:00Z',
      updatedAt: '2026-01-26T09:00:00Z',
      description: '追踪美国大盘股指数，分散投资于各行业龙头。',
      underlyingAsset: '标普500成分股',
      underlyingAssetJurisdiction: '美国 (United States) - 特拉华州',
      chains: ['ethereum'],
      minSubscription: 1000,
      currency: 'USD',
      maturity: '无固定期限',
    },
    {
      id: '3c',
      name: '全球AI与半导体ETF',
      code: 'ETF-AI-Semi',
      ticker: 'ybAIS',
      issuerName: 'TechIndex Global',
      issuerEmail: 'contact@techindex.com',
      type: 'equity_fund',
      totalValue: 89000000,
      expectedReturn: 18.5,
      riskLevel: 'high',
      status: 'approved',
      createdAt: '2026-03-10T09:00:00Z',
      updatedAt: '2026-03-11T10:00:00Z',
      description: '专注投资于AI和半导体产业链优质公司。',
      underlyingAsset: 'AI芯片、云计算、半导体公司股票',
      underlyingAssetJurisdiction: '美国 (United States) - 加利福尼亚州',
      chains: ['polygon'],
      minSubscription: 5000,
      currency: 'USD',
      maturity: '无固定期限',
    },
    {
      id: '3d',
      name: '欧洲红利股基金',
      code: 'ETF-EU-Div',
      ticker: 'ybEUD',
      issuerName: 'European Dividend',
      issuerEmail: 'info@eudividend.eu',
      type: 'equity_fund',
      totalValue: 42000000,
      expectedReturn: 7.2,
      riskLevel: 'medium',
      status: 'approved',
      createdAt: '2026-02-28T10:00:00Z',
      updatedAt: '2026-03-01T11:00:00Z',
      description: '投资于欧洲高分红优质上市公司。',
      underlyingAsset: '欧洲蓝筹股、高股息股票',
      underlyingAssetJurisdiction: '开曼群岛 (Cayman Islands)',
      chains: ['base'],
      minSubscription: 1000,
      currency: 'EUR',
      maturity: '无固定期限',
    },

    // === 公司股权 (Corporate Equity) ===
    {
      id: '4',
      name: '全球不动产收益基金',
      code: 'RE-Global-01',
      ticker: 'ybRE',
      issuerName: 'Global Real Estate Partners',
      issuerEmail: 'contact@grepartners.com',
      type: 'real_estate_fund',
      totalValue: 52800000,
      expectedReturn: 7.2,
      riskLevel: 'low',
      status: 'approved',
      createdAt: '2026-01-20T10:00:00Z',
      updatedAt: '2026-01-21T11:00:00Z',
      description: '投资全球核心地段商业地产，稳定租金收益。',
      underlyingAsset: '全球核心商业地产',
      underlyingAssetJurisdiction: '香港 (Hong Kong SAR)',
      chains: ['ethereum'],
      minSubscription: 10000,
      currency: 'USD',
      maturity: '无固定期限',
    },
    {
      id: '4b',
      name: '科技公司股权代币 A',
      code: 'TECH-Equity-A',
      ticker: 'ybTCA',
      issuerName: 'Tech Innovations Inc',
      issuerEmail: 'invest@techinnovations.com',
      type: 'equity_token',
      totalValue: 25000000,
      expectedReturn: 15.0,
      riskLevel: 'high',
      status: 'approved',
      createdAt: '2026-03-01T08:00:00Z',
      updatedAt: '2026-03-02T09:00:00Z',
      description: '投资于快速增长的科技公司早期股权。',
      underlyingAsset: '科技公司股权',
      underlyingAssetJurisdiction: '新加坡 (Singapore)',
      chains: ['arbitrum'],
      minSubscription: 10000,
      currency: 'USD',
      maturity: '5年封闭期',
    },
    {
      id: '4c',
      name: '医疗器械公司股权',
      code: 'MED-Tech-Equity',
      ticker: 'ybMTE',
      issuerName: 'MedTech Global',
      issuerEmail: 'ir@medtechglobal.com',
      type: 'equity_token',
      totalValue: 18000000,
      expectedReturn: 14.2,
      riskLevel: 'high',
      status: 'approved',
      createdAt: '2026-03-08T10:00:00Z',
      updatedAt: '2026-03-09T11:00:00Z',
      description: '投资于创新医疗器械公司股权。',
      underlyingAsset: '医疗器械公司股权',
      underlyingAssetJurisdiction: '英国 (United Kingdom)',
      chains: ['optimism'],
      minSubscription: 10000,
      currency: 'USD',
      maturity: '4年封闭期',
    },
    {
      id: '4d',
      name: '新能源产业股权基金',
      code: 'NRG-Equity-01',
      ticker: 'ybNRE',
      issuerName: 'New Energy Ventures',
      issuerEmail: 'contact@neventures.com',
      type: 'equity_token',
      totalValue: 35000000,
      expectedReturn: 16.5,
      riskLevel: 'high',
      status: 'approved',
      createdAt: '2026-03-12T09:00:00Z',
      updatedAt: '2026-03-13T10:00:00Z',
      description: '专注投资于新能源产业链优质公司。',
      underlyingAsset: '光伏、风电、储能公司股权',
      underlyingAssetJurisdiction: '美国 (United States) - 特拉华州',
      chains: ['polygon'],
      minSubscription: 25000,
      currency: 'USD',
      maturity: '5年封闭期',
    },

    // === 融资租赁资产 (Finance Lease) ===
    {
      id: '5',
      name: '商用设备融资租赁',
      code: 'LEASE-Equip-01',
      ticker: 'ybEQL',
      issuerName: 'Equipment Finance Corp',
      issuerEmail: 'contact@equipfinance.com',
      type: 'finance_lease',
      totalValue: 15000000,
      expectedReturn: 8.0,
      riskLevel: 'medium',
      status: 'approved',
      createdAt: '2026-02-05T08:00:00Z',
      updatedAt: '2026-02-06T09:00:00Z',
      description: '投资于商用设备融资租赁资产组合。',
      underlyingAsset: '商用设备融资租赁合同',
      underlyingAssetJurisdiction: '英属维尔京群岛 (BVI)',
      chains: ['polygon'],
      minSubscription: 5000,
      currency: 'USD',
      maturity: '3年封闭期',
    },
    {
      id: '5b',
      name: '医疗器械租赁资产',
      code: 'LEASE-Med-01',
      ticker: 'ybMFL',
      issuerName: 'Medical Asset Finance',
      issuerEmail: 'info@medassetfi.com',
      type: 'finance_lease',
      totalValue: 22000000,
      expectedReturn: 9.5,
      riskLevel: 'medium',
      status: 'approved',
      createdAt: '2026-02-18T10:00:00Z',
      updatedAt: '2026-02-19T11:00:00Z',
      description: '配置医院和诊所医疗设备融资租赁资产。',
      underlyingAsset: '医疗设备融资租赁',
      underlyingAssetJurisdiction: '开曼群岛 (Cayman Islands)',
      chains: ['base'],
      minSubscription: 10000,
      currency: 'USD',
      maturity: '4年封闭期',
    },
    {
      id: '5c',
      name: '数据中心设备租赁',
      code: 'LEASE-DC-01',
      ticker: 'ybDCL',
      issuerName: 'Digital Infra Capital',
      issuerEmail: 'invest@digitalcap.com',
      type: 'finance_lease',
      totalValue: 35000000,
      expectedReturn: 10.5,
      riskLevel: 'medium',
      status: 'approved',
      createdAt: '2026-03-15T09:00:00Z',
      updatedAt: '2026-03-16T10:00:00Z',
      description: '投资于大型数据中心设备融资租赁。',
      underlyingAsset: '服务器、网络设备租赁',
      underlyingAssetJurisdiction: '香港 (Hong Kong SAR)',
      chains: ['arbitrum'],
      minSubscription: 25000,
      currency: 'USD',
      maturity: '5年封闭期',
    },

    // === 私募信贷 (Private Credit) ===
    {
      id: '6',
      name: '企业过桥贷款基金',
      code: 'PC-Bridge-01',
      ticker: 'ybBFL',
      issuerName: 'Private Credit Solutions',
      issuerEmail: 'contact@privcreditsol.com',
      type: 'private_credit',
      totalValue: 45000000,
      expectedReturn: 12.0,
      riskLevel: 'high',
      status: 'approved',
      createdAt: '2026-01-30T10:00:00Z',
      updatedAt: '2026-01-31T11:00:00Z',
      description: '为企业过桥融资提供贷款支持。',
      underlyingAsset: '企业短期贷款',
      underlyingAssetJurisdiction: '香港 (Hong Kong SAR)',
      chains: ['ethereum'],
      minSubscription: 50000,
      currency: 'USD',
      maturity: '1年封闭期',
    },
    {
      id: '6b',
      name: '杠杆收购贷款基金',
      code: 'PC-LBO-01',
      ticker: 'ybLBO',
      issuerName: 'LBO Capital Partners',
      issuerEmail: 'info@lbocapital.com',
      type: 'private_credit',
      totalValue: 75000000,
      expectedReturn: 11.5,
      riskLevel: 'high',
      status: 'approved',
      createdAt: '2026-02-12T08:00:00Z',
      updatedAt: '2026-02-13T09:00:00Z',
      description: '为杠杆收购交易提供优先贷款。',
      underlyingAsset: '杠杆收购优先贷款',
      underlyingAssetJurisdiction: '新加坡 (Singapore)',
      chains: ['arbitrum'],
      minSubscription: 100000,
      currency: 'USD',
      maturity: '3年封闭期',
    },
    {
      id: '6c',
      name: '房地产抵押贷款',
      code: 'PC-RE-Loan',
      ticker: 'ybREL',
      issuerName: 'Real Estate Credit',
      issuerEmail: 'invest@recap.com',
      type: 'private_credit',
      totalValue: 38000000,
      expectedReturn: 9.8,
      riskLevel: 'medium',
      status: 'approved',
      createdAt: '2026-03-01T10:00:00Z',
      updatedAt: '2026-03-02T11:00:00Z',
      description: '投资于商业地产抵押贷款资产。',
      underlyingAsset: '商业地产抵押贷款',
      underlyingAssetJurisdiction: '开曼群岛 (Cayman Islands)',
      chains: ['polygon'],
      minSubscription: 25000,
      currency: 'USD',
      maturity: '2年封闭期',
    },

    // === 私募股权 (Private Equity) ===
    {
      id: '7',
      name: '成长型股权基金 I',
      code: 'PE-Growth-I',
      ticker: 'ybGCI',
      issuerName: 'Growth Equity Partners',
      issuerEmail: 'contact@growthep.com',
      type: 'private_equity',
      totalValue: 120000000,
      expectedReturn: 20.0,
      riskLevel: 'high',
      status: 'approved',
      createdAt: '2026-01-10T10:00:00Z',
      updatedAt: '2026-01-11T11:00:00Z',
      description: '投资于成长期科技和医疗公司。',
      underlyingAsset: '成长期公司股权',
      underlyingAssetJurisdiction: '英属维尔京群岛 (BVI)',
      chains: ['ethereum'],
      minSubscription: 100000,
      currency: 'USD',
      maturity: '5年封闭期',
    },
    {
      id: '7b',
      name: '并购股权基金',
      code: 'PE-MBO-I',
      ticker: 'ybMBI',
      issuerName: 'Buyout Partners Asia',
      issuerEmail: 'info@buyoutasia.com',
      type: 'private_equity',
      totalValue: 200000000,
      expectedReturn: 18.0,
      riskLevel: 'high',
      status: 'approved',
      createdAt: '2026-02-01T08:00:00Z',
      updatedAt: '2026-02-02T09:00:00Z',
      description: '专注于中型企业并购机会。',
      underlyingAsset: '中型企业股权',
      underlyingAssetJurisdiction: '开曼群岛 (Cayman Islands)',
      chains: ['optimism'],
      minSubscription: 100000,
      currency: 'USD',
      maturity: '4年封闭期',
    },
    {
      id: '7c',
      name: '不良资产收购基金',
      code: 'PE-NPL-01',
      ticker: 'ybNPL',
      issuerName: 'Distressed Asset Group',
      issuerEmail: 'ir@dag.com',
      type: 'private_equity',
      totalValue: 55000000,
      expectedReturn: 22.0,
      riskLevel: 'high',
      status: 'approved',
      createdAt: '2026-03-05T10:00:00Z',
      updatedAt: '2026-03-06T11:00:00Z',
      description: '收购和重组不良资产。',
      underlyingAsset: '不良贷款、困境公司股权',
      underlyingAssetJurisdiction: '新加坡 (Singapore)',
      chains: ['base'],
      minSubscription: 50000,
      currency: 'USD',
      maturity: '3年封闭期',
    },

    // === 不动产基金 (Real Estate Fund) ===
    {
      id: '8',
      name: '美国物流地产基金',
      code: 'RE-Logis-US',
      ticker: 'ybLRE',
      issuerName: 'Logistics REIT Capital',
      issuerEmail: 'contact@logisrep.com',
      type: 'real_estate_fund',
      totalValue: 85000000,
      expectedReturn: 8.5,
      riskLevel: 'low',
      status: 'approved',
      createdAt: '2026-02-08T09:00:00Z',
      updatedAt: '2026-02-09T10:00:00Z',
      description: '投资美国核心物流仓储地产。',
      underlyingAsset: '美国物流仓储物业',
      underlyingAssetJurisdiction: '开曼群岛 (Cayman Islands)',
      chains: ['polygon'],
      minSubscription: 10000,
      currency: 'USD',
      maturity: '无固定期限',
    },
    {
      id: '8b',
      name: '亚太数据中心REIT',
      code: 'RE-Digi-AP',
      ticker: 'ybDPR',
      issuerName: 'Digital Realty Trust',
      issuerEmail: 'info@digitalreap.com',
      type: 'real_estate_fund',
      totalValue: 48000000,
      expectedReturn: 7.8,
      riskLevel: 'low',
      status: 'approved',
      createdAt: '2026-02-25T10:00:00Z',
      updatedAt: '2026-02-26T11:00:00Z',
      description: '配置亚太地区数据中心物业。',
      underlyingAsset: '亚太数据中心物业',
      underlyingAssetJurisdiction: '英属维尔京群岛 (BVI)',
      chains: ['arbitrum'],
      minSubscription: 5000,
      currency: 'USD',
      maturity: '无固定期限',
    },
    {
      id: '8c',
      name: '全球长租公寓基金',
      code: 'RE-Apart-Global',
      ticker: 'ybGAR',
      issuerName: 'Global Apartment REIT',
      issuerEmail: 'invest@globalapt.com',
      type: 'real_estate_fund',
      totalValue: 72000000,
      expectedReturn: 6.5,
      riskLevel: 'low',
      status: 'approved',
      createdAt: '2026-03-10T08:00:00Z',
      updatedAt: '2026-03-11T09:00:00Z',
      description: '投资全球核心城市长租公寓物业。',
      underlyingAsset: '长租公寓物业',
      underlyingAssetJurisdiction: '香港 (Hong Kong SAR)',
      chains: ['ethereum'],
      minSubscription: 10000,
      currency: 'USD',
      maturity: '无固定期限',
    },

    // === 应收账款收益权 ===
    {
      id: 'ryr_1',
      name: '跨境贸易应收账款收益权一期',
      code: 'RYR-Trade-01',
      ticker: 'ybRYR',
      issuerName: '星海供应链资产管理有限公司',
      issuerEmail: 'ops@starrysea-issuer.com',
      type: 'receivable_yield_right',
      totalValue: 68000000,
      expectedReturn: 9.6,
      riskLevel: 'medium',
      status: 'approved',
      createdAt: '2026-05-12T09:00:00Z',
      updatedAt: '2026-06-05T10:30:00Z',
      description: '对应核心出口企业向北美与东南亚渠道客户形成的应收账款收益权，基础资产已完成分层筛选、律所确权、会计核验及持牌券商代币化准备。',
      underlyingAsset: '跨境贸易应收账款收益权资产池',
      underlyingAssetJurisdiction: '香港 (Hong Kong SAR)',
      chains: ['ethereum'],
      minSubscription: 10000,
      maxSubscription: 800000,
      currency: 'USD',
      maturity: '12个月封闭期',
      manager: 'Starrysea Receivable Strategy',
      custodian: 'Harbour Trust Services',
      auditor: 'Grant Thornton Hong Kong',
      navDate: '2026-06-01',
      initialNav: 1.0021,
      tokenSupply: 67800000,
      availableSubscriptionSupply: 15400000,
      tokenUnitDescription: "每份代币代表 1 美元应收账款收益权份额",
      chainAllocationSummary: "Ethereum 主链：45,000,000 份（66.4%）\nPolygon 侧链：22,800,000 份（33.6%）",
      issuanceSummary: "本期发行标的为核心出口企业向北美与东南亚渠道客户形成的跨境贸易应收账款收益权，基础资产已完成分层筛选、律所确权、会计核验及持牌券商代币化准备。项目由海岳律师事务所出具法律意见书，安信会计师事务所完成基础资产核验，星海基金秘书担任基金秘书，寰宇持牌券商负责代币化发行与投资者运营。",
      specificFields: {
        receivablePool: '核心企业A/B/C应收账款池，共 126 笔',
        averageTenor: '74天',
        debtorConcentration: '前五大付款方占比 61%',
        enhancementMeasure: '回购承诺 + 超额覆盖 12% + 专户归集',
      },
      assetAllocation: [
        { category: '核心企业已确认应收账款', percentage: 58, supportingFile: { name: '核心企业应收账款确权证明.pdf', size: 3245678 } },
        { category: '保险覆盖应收账款', percentage: 24, supportingFile: { name: '信用保险保单副本.pdf', size: 1892341 } },
        { category: '保理回购增信份额', percentage: 12, supportingFile: { name: '保理协议及回购承诺函.pdf', size: 2567890 } },
        { category: '现金储备与服务费准备金', percentage: 6, supportingFile: { name: '准备金账户对账单.pdf', size: 892341 } },
      ],
      serviceProviders: [
        {
          id: 'sp_law_ryr_1',
          name: '海岳律师事务所',
          type: 'law_firm',
          licenseNumber: 'LAW-HK-2218',
          contactPerson: '郑律师',
          contactEmail: 'legal@hy-law.hk',
          agreement: { name: '律所合作协议.pdf', size: '2.1 MB' },
        },
        {
          id: 'sp_acc_ryr_1',
          name: '安信会计师事务所',
          type: 'accounting_firm',
          licenseNumber: 'CPA-HK-8891',
          contactPerson: '黄会计师',
          contactEmail: 'audit@anxin-cpa.hk',
          agreement: { name: '会计审阅协议.pdf', size: '1.6 MB' },
        },
        {
          id: 'sp_sec_ryr_1',
          name: '星海基金秘书服务',
          type: 'fund_secretary',
          licenseNumber: 'FS-HK-1190',
          contactPerson: '林秘书',
          contactEmail: 'secretary@starrysea-fs.hk',
          isPrimary: true,
          agreement: { name: '基金秘书合作协议.pdf', size: '1.4 MB' },
        },
        {
          id: 'sp_broker_ryr_1',
          name: '寰宇持牌券商',
          type: 'licensed_entity',
          licenseNumber: 'SFC-CE-5582',
          contactPerson: '周先生',
          contactEmail: 'broker@global-securities.hk',
          agreement: { name: '持牌券商合作协议.pdf', size: '2.8 MB' },
        },
      ],
    },

    // === 非上市公司股权 ===
    {
      id: 'pce_1',
      name: '智联科技非上市股权',
      code: 'PCE-ZLTech-01',
      ticker: 'rwaZLT',
      issuerName: '智联科技集团有限公司',
      issuerEmail: 'ir@zhiliantech.com',
      type: 'private_company_equity',
      totalValue: 500000000,
      expectedReturn: 22.0,
      riskLevel: 'high',
      status: 'approved',
      createdAt: '2025-12-10T08:00:00Z',
      updatedAt: '2026-04-01T08:00:00Z',
      description: '投资于智联科技集团有限公司（Pre-IPO阶段），公司专注于人工智能芯片设计与边缘计算解决方案，已服务全球超过200家企业客户，年营收增长率超80%。',
      underlyingAsset: '智联科技集团有限公司股权',
      underlyingAssetJurisdiction: '开曼群岛 (Cayman Islands)',
      chains: ['ethereum', 'arbitrum'],
      allowedInvestors: ['accredited', 'institutional'],
      minSubscription: 100000,
      maxSubscription: 10000000,
      currency: 'USD',
      maturity: '预计2028年IPO退出',
      manager: '华泰资本管理有限公司',
      custodian: '中银国际托管',
    },
    {
      id: 'pce_2',
      name: '绿源新能源非上市股权',
      code: 'PCE-GYNew-01',
      ticker: 'rwaGYE',
      issuerName: '绿源新能源科技股份公司',
      issuerEmail: 'investor@greensource.cn',
      type: 'private_company_equity',
      totalValue: 200000000,
      expectedReturn: 18.5,
      riskLevel: 'high',
      status: 'approved',
      createdAt: '2026-01-15T08:00:00Z',
      updatedAt: '2026-03-20T08:00:00Z',
      description: '投资于绿源新能源科技股份公司，公司专注于光伏逆变器与储能系统集成，产品出口全球30+国家，已完成C轮融资，估值约15亿美元。',
      underlyingAsset: '绿源新能源科技股份公司股权',
      underlyingAssetJurisdiction: '新加坡 (Singapore)',
      chains: ['ethereum'],
      allowedInvestors: ['accredited', 'institutional'],
      minSubscription: 50000,
      maxSubscription: 5000000,
      currency: 'USD',
      maturity: '预计2027年IPO或并购退出',
      manager: '中信建投资本',
      custodian: '招商证券托管',
    },

    // === 私募基金股权 ===
    {
      id: 'pf_1',
      name: '鼎新成长私募股权基金',
      code: 'PF-DXGrow-01',
      ticker: 'rwaDXG',
      issuerName: '鼎新资本管理有限公司',
      issuerEmail: 'fund@dingxincap.com',
      type: 'private_fund_equity',
      totalValue: 800000000,
      expectedReturn: 16.0,
      riskLevel: 'medium',
      status: 'approved',
      createdAt: '2025-09-20T08:00:00Z',
      updatedAt: '2026-04-05T08:00:00Z',
      description: '鼎新成长私募股权基金聚焦于中国新经济领域的中后期投资，涵盖科技、消费、医疗三大赛道，基金存续期7年（4+3），已投项目12个，3个已实现部分退出。',
      underlyingAsset: '鼎新成长私募股权基金LP份额',
      underlyingAssetJurisdiction: '英属维尔京群岛 (BVI)',
      chains: ['ethereum', 'polygon'],
      allowedInvestors: ['accredited', 'institutional'],
      minSubscription: 1000000,
      maxSubscription: 50000000,
      currency: 'USD',
      maturity: '7年（4年投资期+3年退出期）',
      manager: '鼎新资本管理有限公司',
      custodian: '工商银行资产托管部',
    },
    {
      id: 'pf_2',
      name: '远景基础设施私募基金',
      code: 'PF-YJInfra-01',
      ticker: 'rwaYJI',
      issuerName: '远景投资管理有限公司',
      issuerEmail: 'info@visioncap.cn',
      type: 'private_fund_equity',
      totalValue: 1200000000,
      expectedReturn: 12.0,
      riskLevel: 'medium',
      status: 'approved',
      createdAt: '2025-06-01T08:00:00Z',
      updatedAt: '2026-03-15T08:00:00Z',
      description: '远景基础设施私募基金投资于中国核心基础设施项目，包括收费公路、产业园区、数据中心等，基金存续期10年，已投项目8个，年化分红率约6%。',
      underlyingAsset: '远景基础设施私募基金LP份额',
      underlyingAssetJurisdiction: '开曼群岛 (Cayman Islands)',
      chains: ['ethereum', 'arbitrum'],
      allowedInvestors: ['accredited', 'institutional'],
      minSubscription: 500000,
      maxSubscription: 100000000,
      currency: 'USD',
      maturity: '10年（5年投资期+5年退出期）',
      manager: '远景投资管理有限公司',
      custodian: '建设银行资产托管部',
    },

    // === 待审核产品 (Pending Review) ===
    {
      id: 'pending_1',
      name: '碳信用资产基金',
      code: 'CARB-Credit-01',
      ticker: 'ybCAR',
      issuerName: 'Carbon Asset Management',
      issuerEmail: 'contact@carbonam.com',
      type: 'private_equity',
      totalValue: 30000000,
      expectedReturn: 14.0,
      riskLevel: 'high',
      status: 'pending_review',
      createdAt: '2026-04-18T08:00:00Z',
      updatedAt: '2026-04-18T08:00:00Z',
      description: '投资于全球碳信用资产。',
      underlyingAsset: '碳排放权配额',
      underlyingAssetJurisdiction: '香港 (Hong Kong SAR)',
      chains: ['polygon'],
      minSubscription: 10000,
      currency: 'USD',
      maturity: '3年封闭期',
    },
    {
      id: 'pending_2',
      name: '基础设施股权基金',
      code: 'INFRA-Equity-I',
      ticker: 'ybINF',
      issuerName: 'Infrastructure Capital',
      issuerEmail: 'ir@infracap.com',
      type: 'private_equity',
      totalValue: 150000000,
      expectedReturn: 11.0,
      riskLevel: 'medium',
      status: 'pending_review',
      createdAt: '2026-04-19T09:00:00Z',
      updatedAt: '2026-04-19T09:00:00Z',
      description: '投资于全球基础设施项目股权。',
      underlyingAsset: '收费公路、机场、港口股权',
      underlyingAssetJurisdiction: '美国 (United States) - 特拉华州',
      chains: ['ethereum'],
      minSubscription: 50000,
      currency: 'USD',
      maturity: '7年封闭期',
    },

    // === 新流程：发行方提交待券商接管的演示数据 ===
    {
      id: 'handover_demo_1',
      name: '亚太绿色债券基金 2026',
      code: 'DRAFT-1749000001',
      ticker: '',
      issuerName: '亚太绿色资本有限公司',
      issuerEmail: 'ops@apac-green-cap.com',
      type: '',
      totalValue: 0,
      expectedReturn: 0,
      riskLevel: 'medium',
      status: 'issuer_handover',
      createdAt: '2026-07-15T09:30:00Z',
      updatedAt: '2026-07-15T09:30:00Z',
      description: '发行方提交的资产名称，待券商接管后补全底层资产、代币参数、合规配置等全部资料。',
      underlyingAsset: '',
      underlyingAssetJurisdiction: '',
      chains: [],
      minSubscription: 0,
      maxSubscription: 0,
      currency: 'USD',
      maturity: '',
      serviceProviders: [
        {
          id: 'intermediary_1',
          name: '香港虚拟资产服务有限公司',
          type: 'licensed_entity',
          licenseNumber: 'VASP-2024-001',
          contactPerson: '张明',
          contactEmail: 'contact@hkvasp.com',
          isPrimary: true,
          agreement: null,
        },
      ],
      primaryServiceProviderId: 'intermediary_1',
      primaryServiceProviderIdsByType: { licensed_entity: 'intermediary_1' },
      enabledServiceProviderTypes: ['licensed_entity'],
    },
    {
      id: 'handover_demo_2',
      name: '数字基础设施收益权基金',
      code: 'DRAFT-1749000002',
      ticker: '',
      issuerName: '星海数字基建投资合伙',
      issuerEmail: 'invest@starrysea-infra.com',
      type: '',
      totalValue: 0,
      expectedReturn: 0,
      riskLevel: 'medium',
      status: 'issuer_handover',
      createdAt: '2026-07-16T14:00:00Z',
      updatedAt: '2026-07-16T14:00:00Z',
      description: '发行方提交的资产名称，待券商接管后补全全部资料。',
      underlyingAsset: '',
      underlyingAssetJurisdiction: '',
      chains: [],
      minSubscription: 0,
      maxSubscription: 0,
      currency: 'USD',
      maturity: '',
      serviceProviders: [
        {
          id: 'intermediary_1',
          name: '香港虚拟资产服务有限公司',
          type: 'licensed_entity',
          licenseNumber: 'VASP-2024-001',
          contactPerson: '张明',
          contactEmail: 'contact@hkvasp.com',
          isPrimary: true,
          agreement: null,
        },
      ],
      primaryServiceProviderId: 'intermediary_1',
      primaryServiceProviderIdsByType: { licensed_entity: 'intermediary_1' },
      enabledServiceProviderTypes: ['licensed_entity'],
    },
  ];
}

// Get products for investor portal (only approved)
export function getProductsForInvestor(): Array<{
  id: string;
  name: string;
  code: string;
  ticker: string;
  type: string;
  status: string;
  annualReturn: number;
  currentNav: number;
  totalValueLocked: number;
  riskLevel: 'low' | 'medium' | 'high';
  underlyingAsset: string;
  underlyingAssetJurisdiction?: string;
  description?: string;
  underlyingAssetAllocation: ReturnType<typeof buildRwaAssetView>['underlyingAssetAllocation'];
  chains: string[];
  allowedInvestors?: string[];
  minSubscription: number;
  maxSubscription?: number;
  complianceKycLevel?: string;
  complianceNationalityList?: string[];
  complianceInvestorTypes?: string[];
  complianceMinInvestorRiskTolerance?: string;
  complianceMaxHoldingPerInvestor?: number;
  complianceMaxInvestorCount?: number;
  complianceCustomBlacklists?: string[];
  currency: string;
  supportedCurrencies?: string[];
  maturity: string;
  manager?: string;
  custodian?: string;
  auditor?: string;
  issuerName: string;
  issuerLogo?: string;
  investorCount: number;
  totalShares: number;
  contractAddress: string;
  auditStatus: string;
  issuerStatus: string;
  navDate?: string;
  initialNav?: number;
  initialNavReportName?: string;
  navHistory: ReturnType<typeof buildRwaAssetView>['navHistory'];
  assetManagerProfile: ReturnType<typeof buildRwaAssetView>['assetManagerProfile'];
  custodianProfile: ReturnType<typeof buildRwaAssetView>['custodianProfile'];
  auditorProfile: ReturnType<typeof buildRwaAssetView>['auditorProfile'];
  serviceProviders: RwaServiceProviderView[];
  documents: RwaDocumentView[];
  issuerProfile: ReturnType<typeof buildRwaAssetView>['issuerProfile'];
  disclosureCoverage: ReturnType<typeof buildRwaAssetView>['disclosureCoverage'];
  tokenSupply: number;
  availableSubscriptionSupply: number;
  tokenUnitDescription?: string;
  chainAllocationSummary?: string;
  issuanceSummary?: string;
  bannerImage?: string;
  specificFields?: Record<string, string>;
}> {
  const approvedProducts = getApprovedProducts();
  return approvedProducts.map((product) => {
    const assetView = buildRwaAssetView(product);
    const tokenSupply =
      product.tokenSupply ||
      assetView.totalShares ||
      Math.round((assetView.totalValueLocked / Math.max(assetView.nav, 0.0001)) * 100) / 100;
    const availableSubscriptionSupply =
      typeof product.availableSubscriptionSupply === 'number'
        ? product.availableSubscriptionSupply
        : Math.max(tokenSupply - assetView.marketCap / Math.max(assetView.nav, 0.0001), tokenSupply * 0.18);

    return {
      id: product.id,
      name: product.name,
      code: product.code,
      ticker: assetView.ticker,
      type: product.type,
      status: product.status,
      annualReturn: assetView.annualReturn,
      currentNav: assetView.nav,
      totalValueLocked: assetView.totalValueLocked,
      riskLevel: product.riskLevel,
      underlyingAsset: assetView.underlyingAsset,
      underlyingAssetJurisdiction: assetView.underlyingAssetJurisdiction,
      description: assetView.description,
      underlyingAssetAllocation: assetView.underlyingAssetAllocation,
      chains: assetView.chains,
      allowedInvestors: product.allowedInvestors,
      maturity: assetView.maturity,
      minSubscription: assetView.minSubscription,
      maxSubscription: typeof product.maxSubscription === 'number' ? product.maxSubscription : 5000000,
      complianceKycLevel: typeof product.compliance?.kycLevel === 'string' ? product.compliance.kycLevel : 'L2',
      complianceNationalityList: Array.isArray(product.compliance?.nationalityList)
        ? product.compliance.nationalityList as string[]
        : ['HK', 'SG', 'CH'],
      complianceInvestorTypes: Array.isArray(product.compliance?.investorTypes)
        ? product.compliance.investorTypes as string[]
        : ['accredited', 'institutional'],
      complianceMinInvestorRiskTolerance:
        typeof product.compliance?.minInvestorRiskTolerance === 'string'
          ? product.compliance.minInvestorRiskTolerance
          : typeof product.compliance?.minInvestorRiskTolerance === 'number'
            ? String(product.compliance.minInvestorRiskTolerance)
            : '3',
      complianceMaxHoldingPerInvestor:
        typeof product.compliance?.maxHoldingPerInvestor === 'number'
          ? product.compliance.maxHoldingPerInvestor
          : (typeof product.maxSubscription === 'number' ? product.maxSubscription : 5000000),
      complianceMaxInvestorCount:
        typeof product.compliance?.maxInvestorCount === 'number'
          ? product.compliance.maxInvestorCount
          : 500,
      complianceCustomBlacklists: Array.isArray(product.compliance?.customBlacklists)
        ? product.compliance.customBlacklists as string[]
        : ['AML 高风险名单', '国际制裁名单'],
      currency: assetView.currency,
      supportedCurrencies: product.supportedCurrencies || (assetView.currency ? [assetView.currency] : []),
      manager: assetView.manager,
      custodian: assetView.custodian,
      auditor: assetView.auditor,
      issuerName: assetView.issuerName,
      issuerLogo: undefined,
      investorCount: assetView.investorCount,
      totalShares: assetView.totalShares,
      contractAddress: assetView.contractAddress,
      auditStatus: assetView.auditStatus,
      issuerStatus: assetView.issuerStatus,
      navDate: assetView.navDate,
      initialNav: assetView.initialNav,
      initialNavReportName: assetView.initialNavReportName,
      navHistory: assetView.navHistory,
      assetManagerProfile: assetView.assetManagerProfile,
      custodianProfile: assetView.custodianProfile,
      auditorProfile: assetView.auditorProfile,
      serviceProviders: assetView.serviceProviders,
      documents: assetView.documents,
      issuerProfile: assetView.issuerProfile,
      disclosureCoverage: assetView.disclosureCoverage,
      tokenSupply,
      availableSubscriptionSupply,
      tokenUnitDescription: product.tokenUnitDescription,
      chainAllocationSummary: product.chainAllocationSummary,
      issuanceSummary: product.issuanceSummary,
      bannerImage: product.bannerImage,
      specificFields: product.specificFields,
    };
  });
}
