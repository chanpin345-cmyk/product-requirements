'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import {
  ArrowLeft,
  Send,
  Building2,
  FileText,
  Coins,
  Shield,
  File,
  Plus,
  Check,
  CheckCircle,
  CheckCircle2,
  Upload,
  Trash2,
  DollarSign,
  TrendingUp,
  Home,
  Wallet,
  PieChart,
  Bitcoin,
  Users,
  Globe,
  ShieldCheck,
  Calculator,
  AlertCircle,
  AlertTriangle,
  Eye,
  X,
  Loader2,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { getStoredProducts, saveStoredProducts } from '@/lib/product-utils';
import {
  getAllApprovedIntermediaries,
  INTERMEDIARY_TYPE_CONFIG,
  type AssignableIntermediaryType,
} from '@/lib/intermediary-utils';
import { upsertIssuerTaskAssignmentByAssetAndIntermediary } from '@/lib/intermediary-task-assignments';
import { useAssetAttributeConfig } from '@/lib/asset-attribute-config';
import type { LucideIcon } from 'lucide-react';

const REQUIRED_REPORTS_BY_ASSET_TYPE: Record<string, string[]> = {
  money_market_fund: ['smart_contract_audit', 'oracle_integration_audit', 'kyc_aml_audit', 'jurisdiction_compliance', 'platform_system_audit', 'reconciliation_audit', 'key_management_audit'],
  fixed_income_fund: ['smart_contract_audit', 'governance_audit', 'asset_verification', 'custodian_report', 'kyc_aml_audit', 'jurisdiction_compliance', 'platform_system_audit', 'reconciliation_audit'],
  equity_fund: ['smart_contract_audit', 'governance_audit', 'asset_verification', 'custodian_report', 'kyc_aml_audit', 'jurisdiction_compliance', 'platform_system_audit', 'reconciliation_audit'],
  equity_token: ['smart_contract_audit', 'governance_audit', 'asset_verification', 'custodian_report', 'kyc_aml_audit', 'jurisdiction_compliance', 'platform_system_audit', 'reconciliation_audit'],
  finance_lease: ['smart_contract_audit', 'governance_audit', 'asset_verification', 'custodian_report', 'kyc_aml_audit', 'jurisdiction_compliance', 'platform_system_audit', 'reconciliation_audit'],
  private_equity: ['smart_contract_audit', 'governance_audit', 'asset_verification', 'custodian_report', 'kyc_aml_audit', 'jurisdiction_compliance', 'platform_system_audit', 'reconciliation_audit'],
  private_credit: ['smart_contract_audit', 'governance_audit', 'asset_verification', 'custodian_report', 'kyc_aml_audit', 'jurisdiction_compliance', 'platform_system_audit', 'reconciliation_audit'],
  real_estate_fund: ['smart_contract_audit', 'governance_audit', 'asset_verification', 'custodian_report', 'kyc_aml_audit', 'jurisdiction_compliance', 'platform_system_audit', 'reconciliation_audit', 'key_management_audit'],
  private_company_equity: ['smart_contract_audit', 'governance_audit', 'asset_verification', 'custodian_report', 'kyc_aml_audit', 'jurisdiction_compliance', 'platform_system_audit', 'reconciliation_audit'],
  private_fund_equity: ['smart_contract_audit', 'governance_audit', 'asset_verification', 'custodian_report', 'kyc_aml_audit', 'jurisdiction_compliance', 'platform_system_audit', 'reconciliation_audit'],
};

// Audit report types
const AUDIT_REPORT_TYPES: Record<string, { label: string; desc: string; category: string; categoryLabel: string }> = {
  smart_contract_audit: { label: '智能合约安全审计', desc: '智能合约代码安全审计、漏洞扫描', category: 'chain_security', categoryLabel: '链上安全审计' },
  oracle_integration_audit: { label: '预言机集成审计', desc: '预言机数据源、容错机制验证', category: 'chain_security', categoryLabel: '链上安全审计' },
  governance_audit: { label: '治理机制审计', desc: '治理合约、投票机制、权限控制审计', category: 'chain_security', categoryLabel: '链上安全审计' },
  asset_verification: { label: '底层资产验证报告', desc: '底层资产真实性、所有权验证', category: 'offchain_asset', categoryLabel: '链下资产验证' },
  custodian_report: { label: '托管方审计报告', desc: '托管机构资质、资产保管情况审计', category: 'offchain_asset', categoryLabel: '链下资产验证' },
  kyc_aml_audit: { label: 'KYC/AML合规审计', desc: 'KYC/AML流程、交易监控合规性审计', category: 'compliance', categoryLabel: '合规与监管审计' },
  jurisdiction_compliance: { label: '司法管辖区合规报告', desc: '各司法管辖区的监管合规情况', category: 'compliance', categoryLabel: '合规与监管审计' },
  platform_system_audit: { label: '发行平台系统审计', desc: '平台系统安全性、可用性审计', category: 'platform', categoryLabel: '平台运行审计' },
  reconciliation_audit: { label: '对账引擎审计', desc: '链上链下资产对账机制验证', category: 'platform', categoryLabel: '平台运行审计' },
  key_management_audit: { label: '密钥管理审计', desc: '私钥管理、多签机制审计', category: 'platform', categoryLabel: '平台运行审计' },
};

const AUDIT_CATEGORIES = [
  { key: 'chain_security', label: '链上安全审计', icon: '🔐', color: 'bg-blue-50 border-blue-200' },
  { key: 'offchain_asset', label: '链下资产验证', icon: '📦', color: 'bg-green-50 border-green-200' },
  { key: 'compliance', label: '合规与监管审计', icon: '⚖️', color: 'bg-purple-50 border-purple-200' },
  { key: 'platform', label: '平台运行审计', icon: '💻', color: 'bg-amber-50 border-amber-200' },
];

const RISK_LEVELS = [
  { value: 'low', label: '低风险', color: 'bg-emerald-100 text-emerald-700', desc: '本金损失概率极低' },
  { value: 'medium', label: '中风险', color: 'bg-amber-100 text-amber-700', desc: '有一定波动但可控' },
  { value: 'high', label: '高风险', color: 'bg-red-100 text-red-700', desc: '本金可能发生较大损失' },
] as const;

const CHAINS = [
  { value: 'ethereum', label: 'Ethereum', icon: 'ETH' },
  { value: 'polygon', label: 'Polygon', icon: 'MATIC' },
  { value: 'arbitrum', label: 'Arbitrum', icon: 'ARB' },
  { value: 'optimism', label: 'Optimism', icon: 'OP' },
  { value: 'base', label: 'Base', icon: 'BASE' },
];

const CURRENCIES = [
  { value: 'HKDR', label: 'HKDR', desc: '港元稳定币' },
  { value: 'USDC', label: 'USDC', desc: '美元稳定币' },
  { value: 'USDT', label: 'USDT', desc: '美元稳定币' },
];

const KYC_LEVEL_OPTIONS = [
  { v: 'L1', label: 'L1 · 基础', desc: '邮箱+手机' },
  { v: 'L2', label: 'L2 · 标准', desc: '+ 身份证件' },
  { v: 'L3', label: 'L3 · 增强', desc: '+ 资产证明' },
] as const;

const INVESTOR_TYPE_OPTIONS = [
  { v: 'accredited', label: '合格投资者', desc: '仅面向合格投资者发售' },
] as const;

const RISK_TOLERANCE_OPTIONS = [
  { v: '1', label: 'R1', desc: '保守' },
  { v: '2', label: 'R2', desc: '稳健' },
  { v: '3', label: 'R3', desc: '平衡' },
  { v: '4', label: 'R4', desc: '成长' },
  { v: '5', label: 'R5', desc: '激进' },
] as const;

const NATIONALITY_OPTIONS = ['HK', 'SG', 'CH', 'AE', 'GB', 'JP', 'US', 'CN', 'KR', 'EU'];

const DEFAULT_PLUGGABLE_MODULES = [
  { id: 'travel_rule', name: 'Travel Rule（跨境转账信息共享）', description: 'FATF Travel Rule 合规模块，转账金额超过阈值时附带KYC信息', enabled: true },
  { id: 'lockup_period', name: '锁仓期约束', description: '认购完成后强制锁定一定周期才能转让/赎回', enabled: false },
  { id: 'transfer_restriction', name: '链上转账白名单', description: '仅允许在白名单地址之间进行转账（ERC-3643 强约束）', enabled: true },
] as const;

const SERVICE_PROVIDER_TASK_CONFIG: Record<string, { taskType: string; sourceNode: string; deliverables: string[] }> = {
  law_firm: {
    taskType: '补充法律合规材料',
    sourceNode: '产品变更补充 · 法律合规',
    deliverables: ['更新版法律意见书', '销售辖区限制补充说明', '风险披露条款修订稿'],
  },
  accounting_firm: {
    taskType: '补充审计与估值材料',
    sourceNode: '产品变更补充 · 审计估值',
    deliverables: ['更新版审计报告', '估值复核说明', '资产负债核验清单'],
  },
  security_audit_firm: {
    taskType: '补充技术审计材料',
    sourceNode: '产品变更补充 · 技术安全',
    deliverables: ['复测报告', '权限配置核验清单', '合约变更影响说明'],
  },
  licensed_entity: {
    taskType: '补充运营与钱包材料',
    sourceNode: '产品变更补充 · 持牌运营',
    deliverables: ['钱包报备补充文件', '白名单调整方案', '投资者公告补充说明'],
  },
  fund_secretary: {
    taskType: '补充基金治理与披露材料',
    sourceNode: '产品变更补充 · 基金秘书',
    deliverables: ['会议纪要补充', '法定申报台账', 'NAV维护说明'],
  },
};

const PROVIDER_ROLE_ORDER: AssignableIntermediaryType[] = [
  'licensed_entity',
  'law_firm',
  'accounting_firm',
  'security_audit_firm',
  'fund_secretary',
];

interface ProductDocument {
  id: string;
  type: string;
  typeName: string;
  name: string;
  fileSize: string;
  status: 'approved' | 'pending' | 'rejected' | 'uploaded';
  uploadDate?: string;
  reviewDate?: string;
  required: boolean;
}

interface RevisionItem {
  id: string;
  type: 'document' | 'info' | 'compliance' | 'kyc';
  title: string;
  description: string;
  required: boolean;
  completed: boolean;
  relatedDocType?: string;
}

interface ChainAllocation {
  chain: string;
  supply: string;
}

interface Product {
  id: string;
  name: string;
  code: string;
  ticker: string;
  type: string;
  totalValue: number;
  tokenSupply?: number;
  availableSubscriptionSupply?: number;
  riskLevel: 'low' | 'medium' | 'high';
  description: string;
  underlyingAsset: string;
  underlyingAssetJurisdiction: string;
  assetAllocation?: Array<{
    category: string;
    percentage: string | number;
  }>;
  chains: string[];
  minSubscription: number;
  maxSubscription: number;
  currency: string;
  supportedCurrencies?: string[];
  maturity: string;
  manager: string;
  managerLicense: string;
  managerAum: string;
  managerEstablished: string;
  managerRating: string;
  custodian: string;
  custodianLicense: string;
  custodianAssetSafeguard: string;
  auditor: string;
  auditorReport: string;
  auditorLastAuditDate: string;
  specificFields: Record<string, string>;
  auditStatus: string;
  revisionItems: RevisionItem[];
  documents: ProductDocument[];
  kycLevel?: 'L1' | 'L2' | 'L3';
  nationalityList?: string[];
  investorTypes?: string[];
  minInvestorRiskTolerance?: string;
  maxHoldingPerInvestor?: number;
  maxInvestorCount?: number;
  customBlacklists?: string[];
  pluggableModules?: Array<{ id: string; name: string; description: string; enabled: boolean }>;
  primaryServiceProviderId?: string | null;
  primaryServiceProviderIdsByType?: Partial<Record<AssignableIntermediaryType, string>>;
  enabledServiceProviderTypes?: AssignableIntermediaryType[];
  selectedServiceProviders?: Array<{
    id: string;
    name: string;
    type: string;
    licenseNumber?: string;
    contactPerson?: string;
    contactEmail?: string;
    isPrimary?: boolean;
    agreement?: ProductDocument | null;
  }>;
  sfcRejectionReason?: string;
}

type ProductServiceProviderSelection = NonNullable<Product['selectedServiceProviders']>[number];

function buildRolePrimaryIds(
  providers: ProductServiceProviderSelection[],
): Partial<Record<AssignableIntermediaryType, string>> {
  const result: Partial<Record<AssignableIntermediaryType, string>> = {};
  PROVIDER_ROLE_ORDER.forEach((providerType) => {
    const providersInRole = providers.filter((provider) => provider.type === providerType);
    if (!providersInRole.length) return;
    const primary = providersInRole.find((provider) => provider.isPrimary) || providersInRole[0];
    result[providerType] = primary.id;
  });
  return result;
}

function getCompatiblePrimaryProviderId(primaryIdsByType: Partial<Record<AssignableIntermediaryType, string>>) {
  return primaryIdsByType.licensed_entity || PROVIDER_ROLE_ORDER.map((providerType) => primaryIdsByType[providerType]).find(Boolean) || null;
}

function syncRolePrimaryServiceProviders(providers: ProductServiceProviderSelection[]) {
  const primaryIdsByType = buildRolePrimaryIds(providers);
  const syncedProviders = providers.map((provider) => ({
    ...provider,
    isPrimary: primaryIdsByType[provider.type as AssignableIntermediaryType] === provider.id,
  }));

  return {
    providers: syncedProviders,
    primaryServiceProviderIdsByType: primaryIdsByType,
    primaryServiceProviderId: getCompatiblePrimaryProviderId(primaryIdsByType),
    enabledServiceProviderTypes: PROVIDER_ROLE_ORDER.filter((providerType) => syncedProviders.some((provider) => provider.type === providerType)),
  };
}

function getRoleLabel(providerType: string) {
  return INTERMEDIARY_TYPE_CONFIG[providerType as AssignableIntermediaryType]?.label || providerType;
}

function parseChainAllocationSummary(summary: string | undefined): ChainAllocation[] {
  if (!summary) return [];
  return summary
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const [chain, supply] = item.split('：');
      return {
        chain: (chain || '').trim().toLowerCase(),
        supply: (supply || '').replace(/,/g, '').replace(/份/g, '').trim(),
      };
    })
    .filter((item) => item.chain);
}

function buildChainAllocations(chains: string[], current: ChainAllocation[], tokenSupply: number) {
  return chains.map((chain, index) => {
    const existing = current.find((item) => item.chain === chain);
    if (chains.length === 1) {
      return {
        chain,
        supply: tokenSupply > 0 ? String(tokenSupply) : existing?.supply || '',
      };
    }
    return {
      chain,
      supply: existing?.supply || (index === 0 && tokenSupply > 0 && current.length === 0 ? String(tokenSupply) : ''),
    };
  });
}

function stringifyChainAllocationSummary(allocations: ChainAllocation[]) {
  return allocations
    .filter((item) => item.chain)
    .map((item) => `${item.chain.toUpperCase()}：${item.supply || 0} 份`)
    .join('\n');
}

export default function EditAssetPage() {
  const router = useRouter();
  const params = useParams();
  const productId = params.id as string;
  const { config: assetAttributeConfig } = useAssetAttributeConfig();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(['chain_security', 'offchain_asset', 'compliance', 'platform']));

  const iconMap: Record<string, LucideIcon> = useMemo(() => ({
    DollarSign,
    PieChart,
    TrendingUp,
    Building2,
    FileText,
    Bitcoin,
    Wallet,
    Home,
  }), []);

  const assetTypes = useMemo(
    () =>
      assetAttributeConfig.assetTypes.map((item) => ({
        value: item.id,
        label: item.label,
        labelEn: item.labelEn,
        desc: item.desc,
        color: item.color,
        enabled: item.enabled,
        icon: iconMap[item.iconKey] || Building2,
        specificFields: item.specificFields.filter((field) => field.enabled),
        stepFieldOverrides: item.stepFieldOverrides ?? {},
      })),
    [assetAttributeConfig.assetTypes, iconMap],
  );

  const currentAssetConfig = useMemo(
    () => (product?.type ? assetTypes.find((item) => item.value === product.type) ?? null : null),
    [assetTypes, product?.type],
  );
  const configuredFieldMap = useMemo(() => {
    const overrideMap = currentAssetConfig?.stepFieldOverrides ?? {};
    const entries = assetAttributeConfig.steps.flatMap((step) =>
      step.fields.map((field) => {
        const override = overrideMap[String(step.id)]?.find((item: { fieldId: string; enabled?: boolean; required?: boolean }) => item.fieldId === field.id);
        return [
          field.id,
          {
            ...field,
            enabled: override?.enabled ?? field.enabled,
            required: override?.required ?? field.required,
          },
        ] as const;
      }),
    );
    return new Map(entries);
  }, [assetAttributeConfig.steps, currentAssetConfig]);
  const isFieldEnabled = (fieldId: string) => configuredFieldMap.get(fieldId)?.enabled !== false;
  const isFieldRequired = (fieldId: string) => configuredFieldMap.get(fieldId)?.required === true;
  const showServiceProviderSection =
    isFieldEnabled('selectedServiceProviders') ||
    isFieldEnabled('deliverableOverview') ||
    isFieldEnabled('deliverableMatrix') ||
    isFieldEnabled('workflowNotice');
  const chainAllocations = useMemo(() => {
    if (!product) return [];
    return buildChainAllocations(
      product.chains || [],
      parseChainAllocationSummary(product.specificFields?.chainAllocationSummary),
      product.tokenSupply || 0,
    );
  }, [product]);
  const chainAllocationTotal = useMemo(
    () => chainAllocations.reduce((sum, item) => sum + (parseFloat(item.supply) || 0), 0),
    [chainAllocations],
  );
  const hasMultiChainAllocation = (product?.chains?.length || 0) > 1;
  const chainAllocationMismatch = Boolean(
    product && hasMultiChainAllocation && (product.tokenSupply || 0) > 0 && chainAllocationTotal !== (product.tokenSupply || 0),
  );

  useEffect(() => {
    const products = getStoredProducts();
    const found = products.find((p) => p.id === productId);
    if (found) {
      // Merge with required fields from local Product interface
      setProduct({
        ...found,
        ticker: found.ticker || '',
        description: found.description || '',
        underlyingAsset: found.underlyingAsset || '',
        underlyingAssetJurisdiction: found.underlyingAssetJurisdiction || '',
        assetAllocation: found.assetAllocation?.length
          ? found.assetAllocation.map((item) => ({
              category: item.category,
              percentage: String(item.percentage),
            }))
          : [
              { category: '核心底层资产', percentage: '60' },
              { category: '补充底层资产', percentage: '25' },
              { category: '现金及储备', percentage: '15' },
            ],
        chains: found.chains || ['ethereum'],
        tokenSupply: found.tokenSupply || found.totalValue || 0,
        availableSubscriptionSupply: found.availableSubscriptionSupply || found.tokenSupply || found.totalValue || 0,
        minSubscription: found.minSubscription || 1000,
        maxSubscription: found.maxSubscription || 1000000,
        currency: found.currency || 'HKDR',
        maturity: found.maturity || '',
        manager: found.manager || '',
        managerLicense: found.assetManagerProfile?.license || '',
        managerAum: found.assetManagerProfile?.aum ? String(found.assetManagerProfile.aum) : '',
        managerEstablished: found.assetManagerProfile?.established || '',
        managerRating: found.assetManagerProfile?.rating || '',
        custodian: found.custodian || '',
        custodianLicense: found.custodianProfile?.license || '',
        custodianAssetSafeguard: found.custodianProfile?.assetSafeguard || '',
        auditor: found.auditor || '',
        auditorReport: found.auditorProfile?.report || '',
        auditorLastAuditDate: found.auditorProfile?.lastAuditDate || '',
        specificFields: found.specificFields || {},
        auditStatus: 'pending_review',
        revisionItems: [],
        documents: [],
        kycLevel: (found.compliance?.kycLevel as 'L1' | 'L2' | 'L3') || 'L2',
        nationalityList: (found.compliance?.nationalityList as string[]) || ['HK', 'SG', 'CH'],
        investorTypes: (found.compliance?.investorTypes as string[]) || ['accredited'],
        minInvestorRiskTolerance: String(found.compliance?.minInvestorRiskTolerance || '3'),
        maxHoldingPerInvestor: Number(found.compliance?.maxHoldingPerInvestor || found.maxSubscription || 5000000),
        maxInvestorCount: Number(found.compliance?.maxInvestorCount || 500),
        customBlacklists: (found.compliance?.customBlacklists as string[]) || ['平台风险投资者黑名单'],
        pluggableModules: (found.compliance?.extensions as Array<{ id: string; name: string; description: string; enabled: boolean }>) || DEFAULT_PLUGGABLE_MODULES.map((item) => ({ ...item })),
        primaryServiceProviderIdsByType: found.primaryServiceProviderIdsByType || {},
        primaryServiceProviderId: found.primaryServiceProviderId || found.serviceProviders?.find((provider) => provider.isPrimary)?.id || null,
        selectedServiceProviders: found.serviceProviders && found.serviceProviders.length > 0
          ? syncRolePrimaryServiceProviders(found.serviceProviders.filter((provider) => !provider.isRemoved).map((provider) => ({
              id: provider.id,
              name: provider.name,
              type: provider.type,
              licenseNumber: provider.licenseNumber,
              contactPerson: provider.contactPerson,
              contactEmail: provider.contactEmail,
              isPrimary: Boolean(found.primaryServiceProviderIdsByType?.[provider.type as AssignableIntermediaryType] === provider.id || provider.isPrimary),
              agreement: provider.agreement
                ? {
                    id: `agreement_${provider.id}`,
                    type: 'service_agreement',
                    typeName: '服务委托书',
                    name: provider.agreement.name,
                    fileSize: typeof provider.agreement.size === 'number'
                      ? `${(provider.agreement.size / (1024 * 1024)).toFixed(2)} MB`
                      : provider.agreement.size || '1.8 MB',
                    status: 'approved' as const,
                    uploadDate: found.updatedAt.slice(0, 10),
                    required: true,
                  }
                : null,
            }))).providers
          : syncRolePrimaryServiceProviders([
              ...getAllApprovedIntermediaries().slice(0, 4).map((org, idx) => ({
                id: org.id,
                name: org.name,
                type: org.type,
                licenseNumber: org.licenseNumber,
                contactPerson: org.contactPerson,
                contactEmail: org.contactEmail,
                isPrimary: idx === 0,
                agreement: idx < 2 ? {
                  id: `agreement_${org.id}`,
                  type: 'service_agreement',
                  typeName: '服务委托书',
                  name: `${org.name}委托协议.pdf`,
                  fileSize: '1.8 MB',
                  status: 'approved' as const,
                  uploadDate: '2026-05-01',
                  required: true,
                } : null,
              })),
            ]).providers,
      } as Product);
    }
    setLoading(false);
  }, [productId]);

  useEffect(() => {
    if (!product || !assetTypes.length) return;
    const matched = assetTypes.find((item) => item.value === product.type);
    if (!matched) {
      setProduct((prev) => (prev ? { ...prev, type: assetTypes[0].value } : prev));
    }
  }, [assetTypes, product]);

  const updateField = <K extends keyof Product>(key: K, value: Product[K]) => {
    if (!product) return;
    setProduct({ ...product, [key]: value });
  };

  const updateSpecificField = (name: string, value: string) => {
    if (!product) return;
    setProduct({
      ...product,
      specificFields: { ...product.specificFields, [name]: value }
    });
  };

  const updateAssetAllocationItem = (index: number, key: 'category' | 'percentage', value: string) => {
    if (!product) return;
    const next = [...(product.assetAllocation || [])];
    next[index] = { ...next[index], [key]: value };
    updateField('assetAllocation', next);
  };

  const addAssetAllocationItem = () => {
    if (!product) return;
    updateField('assetAllocation', [...(product.assetAllocation || []), { category: '', percentage: '' }]);
  };

  const removeAssetAllocationItem = (index: number) => {
    if (!product) return;
    const next = (product.assetAllocation || []).filter((_, itemIndex) => itemIndex !== index);
    updateField('assetAllocation', next.length > 0 ? next : [{ category: '', percentage: '' }]);
  };

  const toggleChain = (chainValue: string) => {
    if (!product) return;
    const currentChains = product.chains || [];
    const nextChains = currentChains.includes(chainValue)
      ? currentChains.length > 1
        ? currentChains.filter(c => c !== chainValue)
        : currentChains
      : [...currentChains, chainValue];

    if (nextChains === currentChains) return;

    const nextAllocations = buildChainAllocations(
      nextChains,
      parseChainAllocationSummary(product.specificFields?.chainAllocationSummary),
      product.tokenSupply || 0,
    );
    setProduct({
      ...product,
      chains: nextChains,
      specificFields: {
        ...product.specificFields,
        chainAllocationSummary: stringifyChainAllocationSummary(nextAllocations),
      },
    });
  };

  const updateChainAllocation = (chainValue: string, supply: string) => {
    if (!product) return;
    const nextAllocations = chainAllocations.map((item) =>
      item.chain === chainValue ? { ...item, supply } : item,
    );
    updateSpecificField('chainAllocationSummary', stringifyChainAllocationSummary(nextAllocations));
  };

  useEffect(() => {
    if (!product) return;
    const nextSummary = stringifyChainAllocationSummary(
      buildChainAllocations(
        product.chains || [],
        parseChainAllocationSummary(product.specificFields?.chainAllocationSummary),
        product.tokenSupply || 0,
      ),
    );
    if ((product.specificFields?.chainAllocationSummary || '') !== nextSummary) {
      setProduct((prev) =>
        prev
          ? {
              ...prev,
              specificFields: {
                ...prev.specificFields,
                chainAllocationSummary: nextSummary,
              },
            }
          : prev,
      );
    }
  }, [product?.chains, product?.tokenSupply]);

  const handleSubmit = () => {
    if (!product) return;
    if (!product.chains?.length) return;
    if (chainAllocationMismatch) return;

    setSaving(true);
    setTimeout(() => {
      if (product) {
        const syncedServiceProviderState = syncRolePrimaryServiceProviders(product.selectedServiceProviders || []);
        const products = getStoredProducts();
        const index = products.findIndex((p) => p.id === productId);
        if (index >= 0) {
          products[index] = {
            ...products[index],
            ...product,
            assetManagerProfile: {
              name: product.manager,
              license: product.managerLicense || undefined,
              aum: product.managerAum ? parseFloat(product.managerAum) : undefined,
              established: product.managerEstablished || undefined,
              rating: product.managerRating || undefined,
            },
            custodianProfile: {
              name: product.custodian,
              license: product.custodianLicense || undefined,
              assetSafeguard: product.custodianAssetSafeguard || undefined,
            },
            auditorProfile: {
              name: product.auditor,
              report: product.auditorReport || undefined,
              lastAuditDate: product.auditorLastAuditDate || undefined,
            },
            assetAllocation: (product.assetAllocation || [])
              .filter((item) => item.category.trim() && Number(item.percentage) > 0)
              .map((item) => ({
                category: item.category.trim(),
                percentage: Number(item.percentage),
              })),
            primaryServiceProviderId: syncedServiceProviderState.primaryServiceProviderId || undefined,
            primaryServiceProviderIdsByType: syncedServiceProviderState.primaryServiceProviderIdsByType,
            enabledServiceProviderTypes: syncedServiceProviderState.enabledServiceProviderTypes,
            serviceProviders: syncedServiceProviderState.providers.map((provider) => ({
              id: provider.id,
              name: provider.name,
              type: provider.type,
              licenseNumber: provider.licenseNumber,
              contactPerson: provider.contactPerson,
              contactEmail: provider.contactEmail,
              isPrimary: syncedServiceProviderState.primaryServiceProviderIdsByType[provider.type as AssignableIntermediaryType] === provider.id,
              agreement: provider.agreement
                ? { name: provider.agreement.name, size: provider.agreement.fileSize }
                : null,
            })),
          };
          saveStoredProducts(products);
        }

        syncedServiceProviderState.providers.forEach((provider) => {
          const taskConfig = SERVICE_PROVIDER_TASK_CONFIG[provider.type] || {
            taskType: '补充服务机构资料',
            sourceNode: '产品变更补充',
            deliverables: ['更新资料', '补充说明'],
          };
          upsertIssuerTaskAssignmentByAssetAndIntermediary({
            assetId: product.id,
            intermediaryId: provider.id,
            intermediaryName: provider.name,
            intermediaryType: provider.type as 'law_firm' | 'accounting_firm' | 'security_audit_firm' | 'licensed_entity' | 'fund_secretary',
            taskType: provider.isPrimary ? `${taskConfig.taskType}（角色主服务机构）` : taskConfig.taskType,
            sourceNode: taskConfig.sourceNode,
            description:
              provider.type === 'licensed_entity'
                ? `发行方已更新 ${product.name} 的发行资料，请同步补充募资钱包、白名单、投资者通知等持牌运营材料。`
                : `发行方已更新 ${product.name} 的发行资料，请按最新版本补充并重新提交 ${provider.name} 负责的交付文件。`,
            dueDate: new Date().toISOString().slice(0, 10),
            assignedBy: '当前发行方管理员',
            status: 'in_progress',
            deliverables: taskConfig.deliverables,
          });
        });
      }
      setSaving(false);
      setShowSubmitDialog(false);
      router.push(`/issuer/assets/${productId}/audit-progress`);
    }, 1500);
  };

  const toggleInvestorType = (value: string) => {
    if (!product) return;
    const current = product.investorTypes || [];
    updateField(
      'investorTypes',
      current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
    );
  };

  const getRequiredReports = () => {
    if (!product?.type) return [];
    return (REQUIRED_REPORTS_BY_ASSET_TYPE[product.type] || []).filter((report) => report !== 'common');
  };


  const handleDocumentUpload = (docId: string, file: File) => {
    if (!product) return;
    const updatedDocs = product.documents.map(d => {
      if (d.id === docId) {
        return {
          ...d,
          name: file.name,
          fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
          status: 'uploaded' as const,
          uploadDate: new Date().toISOString().split('T')[0],
        };
      }
      return d;
    });
    updateField('documents', updatedDocs);
    
    // Mark related revision item as completed
    const doc = product.documents.find(d => d.id === docId);
    if (doc) {
      const relatedRevision = product.revisionItems?.find((item: RevisionItem) => item.relatedDocType === doc.type);
      if (relatedRevision) {
        const updatedRevisions = product.revisionItems.map((item: RevisionItem) => {
          if (item.id === relatedRevision.id) {
            return { ...item, completed: true };
          }
          return item;
        });
        updateField('revisionItems', updatedRevisions);
      }
    }
  };

  const toggleCategory = (key: string) => {
    setExpandedCategories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(key)) {
        newSet.delete(key);
      } else {
        newSet.add(key);
      }
      return newSet;
    });
  };

  const incompleteRevisionItems = product?.revisionItems?.filter((item: RevisionItem) => !item.completed) || [];
  const resubmissionTaskPreview = (product?.selectedServiceProviders || []).map((provider) => {
    const taskConfig = SERVICE_PROVIDER_TASK_CONFIG[provider.type] || {
      taskType: '补充服务机构资料',
      sourceNode: '产品变更补充',
      deliverables: ['更新资料', '补充说明'],
    };
    return {
      id: provider.id,
      name: provider.name,
      role:
        provider.type === 'law_firm'
          ? '律师事务所'
          : provider.type === 'accounting_firm'
            ? '会计师事务所'
            : provider.type === 'security_audit_firm'
              ? '技术审计机构'
              : provider.type === 'fund_secretary'
                ? '基金秘书'
                : '持牌券商',
      taskType: provider.isPrimary ? `${taskConfig.taskType}（角色主服务机构）` : taskConfig.taskType,
    };
  });
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="p-6 text-center">
            <AlertCircle className="h-12 w-12 mx-auto mb-4 text-red-500" />
            <h2 className="text-xl font-semibold mb-2">产品未找到</h2>
            <p className="text-gray-500 mb-4">该产品不存在或已被删除</p>
            <Link href="/issuer/assets">
              <Button>返回资产列表</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Link href="/issuer/assets">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">修改产品</h1>
              <Badge className={product.auditStatus === 'revision' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}>
                {product.auditStatus === 'revision' ? '待修改' : '持牌券商退回补正'}
              </Badge>
            </div>
            <p className="text-gray-500">{product.name}</p>
          </div>
        </div>

        {/* Revision Items Alert - Top Priority */}
        {incompleteRevisionItems.length > 0 && (
          <Card className="border-2 border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 mb-6">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 bg-amber-100 rounded-full flex items-center justify-center">
                  <AlertTriangle className="h-6 w-6 text-amber-600" />
                </div>
                <div className="flex-1">
                  <CardTitle className="text-amber-900 text-lg">需要修改的内容</CardTitle>
                  <CardDescription className="text-amber-700">
                    请根据以下审核意见修改产品信息
                  </CardDescription>
                </div>
                <Badge className="bg-red-100 text-red-700 border-red-300 text-sm px-3 py-1">
                  {incompleteRevisionItems.length} 项待完成
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {incompleteRevisionItems.map((item: RevisionItem) => (
                <div key={item.id} className="flex items-start gap-3 p-4 bg-white rounded-lg border border-amber-200">
                  <div className={`h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0 ${item.required ? 'bg-red-100' : 'bg-amber-100'}`}>
                    <AlertCircle className={`h-4 w-4 ${item.required ? 'text-red-600' : 'text-amber-600'}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-gray-900">{item.title}</p>
                      {item.required && <Badge className="text-xs bg-red-100 text-red-700 border-red-300">必填</Badge>}
                      <Badge className="text-xs bg-gray-100 text-gray-600">
                        {item.type === 'document' && '文档类'}
                        {item.type === 'info' && '信息类'}
                        {item.type === 'compliance' && '合规类'}
                        {item.type === 'kyc' && 'KYC类'}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600 mt-1">{item.description}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Broker Rejection Notice */}
        {product.sfcRejectionReason && (
          <Card className="border-2 border-red-300 bg-gradient-to-r from-red-50 to-rose-50 mb-6">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 bg-red-100 rounded-full flex items-center justify-center">
                  <X className="h-6 w-6 text-red-600" />
                </div>
                <div>
                  <CardTitle className="text-red-900">持牌券商复核退回原因</CardTitle>
                  <CardDescription className="text-red-700">请根据复核意见补充资料后重新提交</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-red-800 font-medium">{product.sfcRejectionReason}</p>
            </CardContent>
          </Card>
        )}

        {/* Main Form */}
        <div className="space-y-6">
          {/* Section 1: Basic Info */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                  <Building2 className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <CardTitle>资产基本信息</CardTitle>
                  <CardDescription>资产类型和基本信息</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Asset Type */}
              {isFieldEnabled('assetType') && (
              <div className="space-y-2">
                <Label>资产类型</Label>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {assetTypes.map((config) => {
                    const Icon = config.icon;
                    return (
                      <button
                        key={config.value}
                        onClick={() => updateField('type', config.value)}
                        disabled
                        className={cn(
                          'p-4 rounded-xl border-2 text-left transition-all',
                          product.type === config.value
                            ? 'border-emerald-500 bg-emerald-50'
                            : 'border-gray-200 bg-white opacity-60'
                        )}
                      >
                        <div className={cn('h-10 w-10 rounded-lg flex items-center justify-center mb-3', config.color)}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <p className="font-medium text-gray-900 text-sm">{config.label}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
              )}

              {/* Name and Ticker */}
              <div className="grid grid-cols-2 gap-4">
                {isFieldEnabled('name') && (
                <div className="space-y-2">
                  <Label htmlFor="name">资产名称 {isFieldRequired('name') && <span className="text-red-500">*</span>}</Label>
                  <Input
                    id="name"
                    value={product.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    className="h-12"
                  />
                </div>
                )}
                {isFieldEnabled('ticker') && (
                <div className="space-y-2">
                  <Label htmlFor="ticker">代币符号 (Ticker)</Label>
                  <Input
                    id="ticker"
                    value={product.ticker}
                    onChange={(e) => updateField('ticker', e.target.value.toUpperCase())}
                    className="h-12 font-mono"
                  />
                </div>
                )}
              </div>

              {/* Description */}
              {isFieldEnabled('description') && (
              <div className="space-y-2">
                <Label htmlFor="description">资产描述</Label>
                <Textarea
                  id="description"
                  value={product.description || ''}
                  onChange={(e) => updateField('description', e.target.value)}
                  className="h-24"
                  placeholder="描述该资产的投资策略、目标收益、风险特征等..."
                />
              </div>
              )}
            </CardContent>
          </Card>

          {/* Section 2: Asset and Token Parameters */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Coins className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <CardTitle>底层资产与代币参数</CardTitle>
                  <CardDescription>与新建发行页保持一致：底层资产信息和代币发行信息分开展示</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                {isFieldEnabled('totalValue') && (
                <div className="space-y-2">
                  <Label htmlFor="totalValue">底层资产总规模 {isFieldRequired('totalValue') && <span className="text-red-500">*</span>}</Label>
                  <Input
                    id="totalValue"
                    type="number"
                    value={product.totalValue}
                    onChange={(e) => updateField('totalValue', parseFloat(e.target.value) || 0)}
                    className="h-12"
                  />
                </div>
                )}
                {isFieldEnabled('tokenSupply') && (
                <div className="space-y-2">
                  <Label htmlFor="tokenSupply">代币发行总量 {isFieldRequired('tokenSupply') && <span className="text-red-500">*</span>}</Label>
                  <Input
                    id="tokenSupply"
                    type="number"
                    value={product.tokenSupply || 0}
                    onChange={(e) => {
                      const value = parseFloat(e.target.value) || 0;
                      updateField('tokenSupply', value);
                      if ((product.availableSubscriptionSupply || 0) > value) {
                        updateField('availableSubscriptionSupply', value);
                      }
                    }}
                    className="h-12"
                  />
                </div>
                )}
              </div>

              {/* Currency */}
              {isFieldEnabled('currency') && (
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label>计价货币</Label>
                  <p className="text-xs text-gray-500">可多选，投资者认购时仅显示这里勾选的币种。</p>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {CURRENCIES.map((currency) => (
                    <button
                      key={currency.value}
                      onClick={() =>
                        {
                          const currentSupported = product.supportedCurrencies || (product.currency ? [product.currency] : []);
                          const nextSupported = currentSupported.includes(currency.value)
                            ? currentSupported.filter((item) => item !== currency.value)
                            : [...currentSupported, currency.value];
                          const normalizedSupported = nextSupported.length > 0 ? nextSupported : [currency.value];
                          updateField('supportedCurrencies', normalizedSupported);
                          if (!normalizedSupported.includes(product.currency)) {
                            updateField('currency', normalizedSupported[0]);
                          }
                        }
                      }
                      className={cn(
                        'p-3 rounded-xl border-2 text-center transition-all',
                        (product.supportedCurrencies || [product.currency]).includes(currency.value)
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-gray-200 bg-white'
                      )}
                    >
                      {(product.supportedCurrencies || [product.currency]).includes(currency.value) && (
                        <div className="mb-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white">
                          ✓
                        </div>
                      )}
                      <p className="font-bold text-gray-900">{currency.label}</p>
                      <p className="text-xs text-gray-500 mt-1">{currency.desc}</p>
                    </button>
                  ))}
                </div>
                <p className="text-sm text-gray-500">
                  已选择：{(product.supportedCurrencies || [product.currency]).join('、')}
                </p>
              </div>
              )}

              {isFieldEnabled('chains') && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Label>部署链 {isFieldRequired('chains') && <span className="text-red-500">*</span>}</Label>
                  <span className="text-xs text-gray-500">（可多选）</span>
                </div>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                  {CHAINS.map((chain) => (
                    <button
                      type="button"
                      key={chain.value}
                      onClick={() => toggleChain(chain.value)}
                      className={cn(
                        'relative rounded-xl border-2 p-4 text-center transition-all',
                        (product.chains || []).includes(chain.value)
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-gray-200 bg-white',
                      )}
                    >
                      {(product.chains || []).includes(chain.value) && (
                        <div className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500">
                          <CheckCircle className="h-3 w-3 text-white" />
                        </div>
                      )}
                      <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 font-bold text-gray-700">
                        {chain.icon.substring(0, 3)}
                      </div>
                      <p className="text-sm font-medium text-gray-900">{chain.label}</p>
                    </button>
                  ))}
                </div>
                <p className="text-sm text-gray-500">
                  已选择：{(product.chains || []).map((chain) => CHAINS.find((item) => item.value === chain)?.label).join('、')}
                </p>
              </div>
              )}

              {isFieldEnabled('chainAllocationSummary') && (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">分链发行量配置</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {hasMultiChainAllocation
                        ? '多链部署时，需要为每条链分别配置发行量，且合计必须等于代币发行总量。'
                        : '当前为单链部署，系统将自动以代币发行总量作为该链发行量。'}
                    </p>
                  </div>
                  <Badge className={chainAllocationMismatch ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}>
                    {hasMultiChainAllocation
                      ? `已分配 ${chainAllocationTotal} / ${product.tokenSupply || 0}`
                      : `单链自动分配 ${product.tokenSupply || 0}`}
                  </Badge>
                </div>
                <div className="space-y-3">
                  {chainAllocations.map((item) => {
                    const chainLabel = CHAINS.find((chain) => chain.value === item.chain)?.label || item.chain;
                    return (
                      <div key={item.chain} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 md:grid-cols-[220px_minmax(0,1fr)]">
                        <div className="flex items-center gap-2">
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-700">
                            {chainLabel.slice(0, 3).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">{chainLabel}</p>
                            <p className="text-xs text-gray-500">该链计划发行数量</p>
                          </div>
                        </div>
                        <div className="relative">
                          <Input
                            type="number"
                            value={hasMultiChainAllocation ? item.supply : product.tokenSupply || 0}
                            onChange={(event) => updateChainAllocation(item.chain, event.target.value)}
                            disabled={!hasMultiChainAllocation}
                            placeholder="请输入该链发行量"
                            className="h-11 pr-12 disabled:cursor-not-allowed disabled:bg-slate-50"
                          />
                          <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-xs font-medium text-gray-500">份</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {chainAllocationMismatch ? (
                  <p className="text-sm text-rose-600">分链发行量合计需等于代币发行总量，请调整后再提交。</p>
                ) : null}
              </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {isFieldEnabled('availableSubscriptionSupply') && (
                <div className="space-y-2">
                  <Label htmlFor="availableSubscriptionSupply">剩余可申购量</Label>
                  <Input
                    id="availableSubscriptionSupply"
                    type="number"
                    value={product.availableSubscriptionSupply || 0}
                    onChange={(e) => updateField('availableSubscriptionSupply', parseFloat(e.target.value) || 0)}
                    className="h-12"
                  />
                </div>
                )}
                {isFieldEnabled('tokenUnitDescription') && (
                <div className="space-y-2">
                  <Label htmlFor="tokenUnitDescription">代币展示单位说明</Label>
                  <Input
                    id="tokenUnitDescription"
                    value={product.specificFields?.tokenUnitDescription || ''}
                    onChange={(e) => updateSpecificField('tokenUnitDescription', e.target.value)}
                    placeholder="例如：每份代表 1 份基金单位"
                    className="h-12"
                  />
                </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                {isFieldEnabled('minSubscription') && (
                <div className="space-y-2">
                  <Label htmlFor="minSubscription">最低申购</Label>
                  <Input
                    id="minSubscription"
                    type="number"
                    value={product.minSubscription}
                    onChange={(e) => updateField('minSubscription', parseFloat(e.target.value) || 0)}
                    className="h-12"
                  />
                </div>
                )}
                {isFieldEnabled('maxSubscription') && (
                <div className="space-y-2">
                  <Label htmlFor="maxSubscription">最高申购</Label>
                  <Input
                    id="maxSubscription"
                    type="number"
                    value={product.maxSubscription}
                    onChange={(e) => updateField('maxSubscription', parseFloat(e.target.value) || 0)}
                    className="h-12"
                  />
                </div>
                )}
              </div>

              {isFieldEnabled('maturity') && (
              <div className="space-y-2">
                <Label htmlFor="maturity">封闭期/到期期限</Label>
                <Input
                  id="maturity"
                  value={product.maturity || ''}
                  onChange={(e) => updateField('maturity', e.target.value)}
                  className="h-12"
                  placeholder="如：无固定期限、1年、3年等"
                />
              </div>
              )}

              {/* Asset-specific Fields */}
              {isFieldEnabled('assetSpecificFields') && currentAssetConfig && currentAssetConfig.specificFields.length > 0 && (
                <div className="border-t pt-6 mt-6">
                  <h3 className="font-medium text-gray-900 mb-4">
                    {currentAssetConfig.label} 特有信息
                  </h3>
                  <div className="space-y-4">
                    {currentAssetConfig.specificFields.map((field) => (
                      <div key={field.name} className="space-y-2">
                        <Label htmlFor={field.name}>{field.label}</Label>
                        {field.type === 'textarea' ? (
                          <Textarea
                            id={field.name}
                            value={product.specificFields?.[field.name] || ''}
                            onChange={(e) => updateSpecificField(field.name, e.target.value)}
                            placeholder={field.placeholder}
                            className="h-24"
                          />
                        ) : (
                          <Input
                            id={field.name}
                            type={field.type}
                            value={product.specificFields?.[field.name] || ''}
                            onChange={(e) => updateSpecificField(field.name, e.target.value)}
                            placeholder={field.placeholder}
                            className="h-12"
                          />
                        )}
                      </div>
                  ))}
                </div>
              </div>
            )}
            </CardContent>
          </Card>

          {/* Section 3: Risk & Compliance */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-purple-100 rounded-lg flex items-center justify-center">
                  <Shield className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  <CardTitle>风险与合规</CardTitle>
                  <CardDescription>风险等级和合规信息</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Risk Level */}
              {isFieldEnabled('riskLevel') && (
              <div className="space-y-3">
                <Label>风险等级</Label>
                <div className="grid grid-cols-3 gap-3">
                  {RISK_LEVELS.map((level) => (
                    <button
                      key={level.value}
                      onClick={() => updateField('riskLevel', level.value)}
                      className={cn(
                        'p-4 rounded-xl border-2 text-center transition-all',
                        product.riskLevel === level.value
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-gray-200 bg-white'
                      )}
                    >
                      <span className={cn('inline-block px-3 py-1 rounded-full text-sm font-medium', level.color)}>
                        {level.label}
                      </span>
                      <p className="text-xs text-gray-500 mt-2">{level.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
              )}

              {isFieldEnabled('underlyingAsset') && (
              <div className="space-y-2">
                <Label htmlFor="underlyingAsset">底层资产</Label>
                <Input
                  id="underlyingAsset"
                  value={product.underlyingAsset || ''}
                  onChange={(e) => updateField('underlyingAsset', e.target.value)}
                  className="h-12"
                  placeholder="例如：美国国债 T-Bills、AAA 级企业债"
                />
              </div>
              )}

              {isFieldEnabled('assetAllocation') && (
              <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <Label className="text-sm font-medium text-gray-900">资产配置明细</Label>
                    <p className="mt-1 text-xs text-gray-500">修改后的配置会同步到投资者门户产品详情和管理后台审核详情。</p>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={addAssetAllocationItem}>
                    <Plus className="mr-1 h-4 w-4" />
                    新增配置
                  </Button>
                </div>
                <div className="space-y-3">
                  {(product.assetAllocation || []).map((item, index) => (
                    <div key={`${index}-${item.category}`} className="grid grid-cols-[minmax(0,1fr)_140px_40px] gap-3">
                      <Input
                        value={item.category}
                        onChange={(e) => updateAssetAllocationItem(index, 'category', e.target.value)}
                        placeholder="例如：核心底层资产"
                        className="h-11 bg-white"
                      />
                      <div className="relative">
                        <Input
                          type="number"
                          value={item.percentage}
                          onChange={(e) => updateAssetAllocationItem(index, 'percentage', e.target.value)}
                          placeholder="占比 %"
                          className="h-11 bg-white pr-8"
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">%</span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-11 w-10 text-red-500 hover:bg-red-50"
                        onClick={() => removeAssetAllocationItem(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-emerald-700">
                  当前总占比：
                  {(product.assetAllocation || []).reduce((sum, item) => sum + (Number(item.percentage) || 0), 0)}%
                </p>
              </div>
              )}

              {isFieldEnabled('underlyingAssetJurisdiction') && (
              <div className="space-y-2">
                <Label htmlFor="underlyingAssetJurisdiction">底层资产法律属地 {isFieldRequired('underlyingAssetJurisdiction') && <span className="text-red-500">*</span>}</Label>
                <Input
                  id="underlyingAssetJurisdiction"
                  value={product.underlyingAssetJurisdiction || ''}
                  onChange={(e) => updateField('underlyingAssetJurisdiction', e.target.value)}
                  className="h-12"
                  placeholder="例如：开曼群岛 (Cayman Islands)、香港 (Hong Kong SAR)"
                />
                <p className="text-xs text-gray-500">披露底层资产的法律属地归属，投资者可查看此信息</p>
              </div>
              )}

              <div className="grid grid-cols-3 gap-4">
                {isFieldEnabled('manager') && (
                <div className="space-y-2">
                  <Label htmlFor="manager">基金管理人</Label>
                  <Input
                    id="manager"
                    value={product.manager || ''}
                    onChange={(e) => updateField('manager', e.target.value)}
                    className="h-12"
                  />
                </div>
                )}
                {isFieldEnabled('custodian') && (
                <div className="space-y-2">
                  <Label htmlFor="custodian">资产托管方 {isFieldRequired('custodian') && <span className="text-red-500">*</span>}</Label>
                  <Input
                    id="custodian"
                    value={product.custodian || ''}
                    onChange={(e) => updateField('custodian', e.target.value)}
                    className="h-12"
                  />
                </div>
                )}
                {isFieldEnabled('auditor') && (
                <div className="space-y-2">
                  <Label htmlFor="auditor">审计机构 {isFieldRequired('auditor') && <span className="text-red-500">*</span>}</Label>
                  <Input
                    id="auditor"
                    value={product.auditor || ''}
                    onChange={(e) => updateField('auditor', e.target.value)}
                    className="h-12"
                  />
                </div>
                )}
              </div>

              {/* 资产管理人详细信息 */}
              <div className="grid grid-cols-2 gap-4">
                {isFieldEnabled('managerLicense') && (
                <div className="space-y-2">
                  <Label htmlFor="managerLicense">资产管理人牌照号</Label>
                  <Input
                    id="managerLicense"
                    value={product.managerLicense || ''}
                    onChange={(e) => updateField('managerLicense', e.target.value)}
                    className="h-12"
                    placeholder="例如：CIMA Asset Manager License No. RWA-2023-001234"
                  />
                </div>
                )}
                {isFieldEnabled('managerRating') && (
                <div className="space-y-2">
                  <Label htmlFor="managerRating">资产管理人评级</Label>
                  <Input
                    id="managerRating"
                    value={product.managerRating || ''}
                    onChange={(e) => updateField('managerRating', e.target.value)}
                    className="h-12"
                    placeholder="例如：AA"
                  />
                </div>
                )}
                {isFieldEnabled('managerAum') && (
                <div className="space-y-2">
                  <Label htmlFor="managerAum">资产管理人AUM (USD)</Label>
                  <Input
                    id="managerAum"
                    type="number"
                    value={product.managerAum || ''}
                    onChange={(e) => updateField('managerAum', e.target.value)}
                    className="h-12"
                    placeholder="如：520000000"
                  />
                </div>
                )}
                {isFieldEnabled('managerEstablished') && (
                <div className="space-y-2">
                  <Label htmlFor="managerEstablished">资产管理人成立时间</Label>
                  <Input
                    id="managerEstablished"
                    type="date"
                    value={product.managerEstablished || ''}
                    onChange={(e) => updateField('managerEstablished', e.target.value)}
                    className="h-12"
                  />
                </div>
                )}
              </div>

              {/* 托管机构详细信息 */}
              <div className="grid grid-cols-2 gap-4">
                {isFieldEnabled('custodianLicense') && (
                <div className="space-y-2">
                  <Label htmlFor="custodianLicense">托管机构牌照号</Label>
                  <Input
                    id="custodianLicense"
                    value={product.custodianLicense || ''}
                    onChange={(e) => updateField('custodianLicense', e.target.value)}
                    className="h-12"
                    placeholder="例如：Qualified Custodian License No. QC-2020-567890"
                  />
                </div>
                )}
                {isFieldEnabled('custodianAssetSafeguard') && (
                <div className="space-y-2 lg:col-span-2">
                  <Label htmlFor="custodianAssetSafeguard">资产保障措施</Label>
                  <Textarea
                    id="custodianAssetSafeguard"
                    value={product.custodianAssetSafeguard || ''}
                    onChange={(e) => updateField('custodianAssetSafeguard', e.target.value)}
                    className="min-h-[80px] resize-none"
                    placeholder="描述资产托管保障措施，如分账托管、隔离账户等"
                  />
                </div>
                )}
              </div>

              {/* 审计机构详细信息 */}
              <div className="grid grid-cols-2 gap-4">
                {isFieldEnabled('auditorLastAuditDate') && (
                <div className="space-y-2">
                  <Label htmlFor="auditorLastAuditDate">最近审计日期</Label>
                  <Input
                    id="auditorLastAuditDate"
                    type="date"
                    value={product.auditorLastAuditDate || ''}
                    onChange={(e) => updateField('auditorLastAuditDate', e.target.value)}
                    className="h-12"
                  />
                </div>
                )}
                {isFieldEnabled('auditorReport') && (
                <div className="space-y-2 lg:col-span-2">
                  <Label htmlFor="auditorReport">审计报告说明</Label>
                  <Textarea
                    id="auditorReport"
                    value={product.auditorReport || ''}
                    onChange={(e) => updateField('auditorReport', e.target.value)}
                    className="min-h-[80px] resize-none"
                    placeholder="描述审计范围、审计周期等"
                  />
                </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-medium text-slate-900">说明</p>
                <p className="mt-1 text-xs text-slate-600">
                  净值、预估年化收益率、分红数据由基金秘书在中介后台维护；发行方编辑页不再维护这些数据。
                </p>
              </div>
            </CardContent>
          </Card>

          {showServiceProviderSection && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-cyan-100 rounded-lg flex items-center justify-center">
                  <Users className="h-5 w-5 text-cyan-600" />
                </div>
                <div>
                  <CardTitle>服务机构委托与交付</CardTitle>
                  <CardDescription>补齐已提交资产修改页中的机构选择、委托书和协作信息</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              {isFieldEnabled('deliverableOverview') && (
              <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4 text-sm text-cyan-900">
                当前资产的资料修改完成后，会同步给已选中的持牌券商、律师事务所、会计师事务所、技术审计机构和基金秘书继续补交或复核资料；每个角色独立维护 1 家角色主服务机构。
              </div>
              )}
              {isFieldEnabled('selectedServiceProviders') && (
              <div className="space-y-3">
                {PROVIDER_ROLE_ORDER.map((providerType) => {
                  const providersInRole = (product.selectedServiceProviders || [])
                    .map((provider, originalIndex) => ({ provider, originalIndex }))
                    .filter((item) => item.provider.type === providerType)
                    .sort((left, right) => Number(Boolean(right.provider.isPrimary)) - Number(Boolean(left.provider.isPrimary)));
                  if (!providersInRole.length) return null;

                  return (
                    <div key={providerType} className="rounded-xl border border-gray-200 bg-white p-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-gray-900">{getRoleLabel(providerType)}</p>
                          <p className="mt-1 text-xs text-gray-500">
                            角色主服务机构：{providersInRole.find((item) => item.provider.isPrimary)?.provider.name || '未设置'}
                          </p>
                        </div>
                        <Badge variant="outline">{providersInRole.length} 家</Badge>
                      </div>
                      <div className="space-y-3">
                        {providersInRole.map(({ provider, originalIndex }) => (
                          <div key={provider.id} className="rounded-xl border border-gray-200 p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-medium text-gray-900">{provider.name}</p>
                                  {provider.isPrimary && (
                                    <Badge className="bg-amber-100 text-amber-700">角色主服务机构</Badge>
                                  )}
                                </div>
                                <p className="text-xs text-gray-500 mt-1">
                                  {getRoleLabel(provider.type)}
                                  {provider.licenseNumber ? ` · 牌照 ${provider.licenseNumber}` : ''}
                                </p>
                                <p className="text-xs text-gray-500 mt-1">{provider.contactPerson || '-'} · {provider.contactEmail || '-'}</p>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge className="bg-blue-100 text-blue-700">已关联</Badge>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    const synced = syncRolePrimaryServiceProviders(
                                      (product.selectedServiceProviders || []).map((item) => ({
                                        ...item,
                                        isPrimary: item.type === provider.type ? item.id === provider.id : item.isPrimary,
                                      })),
                                    );
                                    updateField('selectedServiceProviders', synced.providers);
                                    updateField('primaryServiceProviderIdsByType', synced.primaryServiceProviderIdsByType);
                                    updateField('primaryServiceProviderId', synced.primaryServiceProviderId);
                                    updateField('enabledServiceProviderTypes', synced.enabledServiceProviderTypes);
                                  }}
                                >
                                  {provider.isPrimary ? '当前角色主机构' : '设为该角色主机构'}
                                </Button>
                              </div>
                            </div>
                            <div className="mt-3 rounded-lg bg-slate-50 p-3">
                              {provider.agreement ? (
                                <div className="flex items-center justify-between gap-3">
                                  <div>
                                    <p className="text-sm font-medium text-gray-900">{provider.agreement.name}</p>
                                    <p className="text-xs text-gray-500 mt-1">{provider.agreement.fileSize || '1.8 MB'} · {provider.agreement.uploadDate || '2026-05-01'}</p>
                                  </div>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      const providers = [...(product.selectedServiceProviders || [])];
                                      providers[originalIndex] = { ...providers[originalIndex], agreement: null };
                                      updateField('selectedServiceProviders', providers);
                                    }}
                                  >
                                    替换
                                  </Button>
                                </div>
                              ) : (
                                <label className="flex h-16 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-cyan-300 text-sm text-cyan-700 hover:bg-cyan-50">
                                  <Upload className="mr-2 h-4 w-4" />
                                  上传委托书 / 合作协议
                                  <input
                                    type="file"
                                    className="hidden"
                                    accept=".pdf,.doc,.docx"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      const providers = [...(product.selectedServiceProviders || [])];
                                      providers[originalIndex] = {
                                        ...providers[originalIndex],
                                        agreement: {
                                          id: `agreement_${provider.id}_${Date.now()}`,
                                          type: 'service_agreement',
                                          typeName: '服务委托书',
                                          name: file.name,
                                          fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
                                          status: 'uploaded',
                                          uploadDate: new Date().toISOString().split('T')[0],
                                          required: true,
                                        },
                                      };
                                      updateField('selectedServiceProviders', providers);
                                    }}
                                  />
                                </label>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              )}
              {isFieldEnabled('deliverableMatrix') && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">交付状态摘要</p>
                    <p className="mt-1 text-xs text-slate-500">这份摘要与新建页的参与方交付清单保持一致，方便发行方在修改时快速检查已选机构和协议状态。</p>
                  </div>
                  <Badge className="bg-blue-100 text-blue-700">
                    {(product.selectedServiceProviders || []).filter((provider) => provider.agreement).length} / {(product.selectedServiceProviders || []).length} 已上传协议
                  </Badge>
                </div>
              </div>
              )}
              {isFieldEnabled('workflowNotice') && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                {'修改后的资料重新提交后，会继续进入“中介补交/复核 -> 持牌券商复核 -> 管理后台首发审核”的统一流程。'}
              </div>
              )}
            </CardContent>
          </Card>
          )}

          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                  <ShieldCheck className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <CardTitle>投资者准入与限制规则</CardTitle>
                  <CardDescription>与新建发行页保持一致的 KYC、投资者类型、持仓与黑名单配置</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">

              {isFieldEnabled('nationalityList') && (
              <div className="space-y-3">
                <Label className="flex items-center gap-2"><Globe className="h-4 w-4 text-gray-500" /> 国籍白名单</Label>
                <div className="flex flex-wrap gap-2">
                  {NATIONALITY_OPTIONS.map((code) => {
                    const active = (product.nationalityList || []).includes(code);
                    return (
                      <button
                        key={code}
                        onClick={() => updateField(
                          'nationalityList',
                          active
                            ? (product.nationalityList || []).filter((item) => item !== code)
                            : [...(product.nationalityList || []), code]
                        )}
                        className={cn(
                          'rounded-full border px-3 py-1.5 text-xs font-medium transition-all',
                          active ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-gray-300 bg-white text-gray-600'
                        )}
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>
              </div>
              )}

              {isFieldEnabled('investorTypes') && (
              <div className="space-y-3">
                <Label>允许投资者类型</Label>
                <div className="grid grid-cols-1 gap-3">
                  {INVESTOR_TYPE_OPTIONS.map((opt) => (
                    <div
                      key={opt.v}
                      className="rounded-xl border-2 border-emerald-500 bg-emerald-50 p-3 text-left cursor-default"
                    >
                      <p className="font-medium text-sm">{opt.label}</p>
                      <p className="mt-1 text-xs text-emerald-700">{opt.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
              )}


              {isFieldEnabled('holdingLimits') && (
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                {isFieldEnabled('complianceMinSubscription') && (
                <div className="space-y-2">
                  <Label className="text-xs text-gray-700">
                    {configuredFieldMap.get('complianceMinSubscription')?.label || '单次最小购买量'}
                  </Label>
                  <Input
                    type="number"
                    value={product.minSubscription}
                    onChange={(e) => updateField('minSubscription', parseFloat(e.target.value) || 0)}
                  />
                </div>
                )}
                {isFieldEnabled('complianceMaxSubscription') && (
                <div className="space-y-2">
                  <Label className="text-xs text-gray-700">
                    {configuredFieldMap.get('complianceMaxSubscription')?.label || '单次最大购买量'}
                  </Label>
                  <Input
                    type="number"
                    value={product.maxSubscription}
                    onChange={(e) => updateField('maxSubscription', parseFloat(e.target.value) || 0)}
                  />
                </div>
                )}
                {isFieldEnabled('complianceMaxHoldingPerInvestor') && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 text-xs text-gray-700">
                    <Calculator className="h-4 w-4 text-amber-600" />
                    {configuredFieldMap.get('complianceMaxHoldingPerInvestor')?.label || '单投资者最大持仓'}
                  </Label>
                  <Input
                    type="number"
                    value={product.maxHoldingPerInvestor || 0}
                    onChange={(e) => updateField('maxHoldingPerInvestor', Number(e.target.value) || 0)}
                  />
                </div>
                )}
                {isFieldEnabled('complianceMaxInvestorCount') && (
                <div className="space-y-2">
                  <Label className="text-xs text-gray-700">
                    {configuredFieldMap.get('complianceMaxInvestorCount')?.label || '最大投资者数量'}
                  </Label>
                  <Input
                    type="number"
                    value={product.maxInvestorCount || 0}
                    onChange={(e) => updateField('maxInvestorCount', Number(e.target.value) || 0)}
                  />
                </div>
                )}
              </div>
              )}

              {isFieldEnabled('blacklists') && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
                <p className="font-medium text-rose-900">系统强制黑名单</p>
                <p className="mt-1 text-sm text-rose-800">AML 与制裁名单保持默认开启，不可关闭。自定义黑名单会跟随本次修改一起保存。</p>
                <Textarea
                  className="mt-3"
                  value={(product.customBlacklists || []).join('、')}
                  onChange={(e) => updateField('customBlacklists', e.target.value.split('、').filter(Boolean))}
                />
              </div>
              )}

              {isFieldEnabled('pluggableModules') && (
              <div className="space-y-3">
                <Label>扩展合规模块</Label>
                <div className="space-y-2">
                  {(product.pluggableModules || []).map((module, index) => (
                    <button
                      key={module.id}
                      onClick={() => {
                        const nextModules = [...(product.pluggableModules || [])];
                        nextModules[index] = { ...module, enabled: !module.enabled };
                        updateField('pluggableModules', nextModules);
                      }}
                      className={cn(
                        'flex w-full items-start justify-between rounded-xl border p-3 text-left transition-all',
                        module.enabled ? 'border-emerald-300 bg-emerald-50' : 'border-gray-200 bg-white'
                      )}
                    >
                      <div>
                        <p className="font-medium text-sm text-gray-900">{module.name}</p>
                        <p className="mt-1 text-xs text-gray-500">{module.description}</p>
                      </div>
                      <Badge className={module.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'}>
                        {module.enabled ? '已启用' : '未启用'}
                      </Badge>
                    </button>
                  ))}
                </div>
              </div>
              )}
            </CardContent>
          </Card>

          {/* Section 5: Audit Reports */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-amber-100 rounded-lg flex items-center justify-center">
                  <File className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <CardTitle>审计报告</CardTitle>
                  <CardDescription>根据资产类型上传所需审计报告</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Audit Categories */}
              {AUDIT_CATEGORIES.map((category) => {
                const allReportEntries = Object.entries(AUDIT_REPORT_TYPES).filter(
                  ([_, info]) => info.category === category.key
                );
                if (allReportEntries.length === 0) return null;
                
                const requiredReports = getRequiredReports();
                const hasRequiredInCategory = allReportEntries.some(([key]) => requiredReports.includes(key));
                if (!hasRequiredInCategory) return null;

                return (
                  <div key={category.key} className="rounded-xl border border-gray-200 bg-white">
                    <div 
                      className="px-4 py-3 border-b border-gray-100 bg-gray-50/50 rounded-t-xl cursor-pointer hover:bg-gray-100 transition-colors"
                      onClick={() => toggleCategory(category.key)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{category.icon}</span>
                          <span className="font-semibold">{category.label}</span>
                          <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full">
                            {allReportEntries.length} 项
                          </span>
                        </div>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          {expandedCategories.has(category.key) ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>
                    
                    {expandedCategories.has(category.key) && (
                      <div className="p-4 space-y-3">
                        {allReportEntries.map(([reportKey, reportInfo]) => {
                          if (!requiredReports.includes(reportKey)) return null;
                          
                          const doc = product.documents?.find(d => d.type === reportKey);
                          
                          return (
                            <div key={reportKey} className="border border-gray-100 rounded-lg p-3">
                              <div className="flex items-start justify-between gap-4">
                                <div className="flex-1">
                                  <p className="font-medium text-gray-900">{reportInfo.label}</p>
                                  <p className="text-sm text-gray-500 mt-0.5">{reportInfo.desc}</p>
                                </div>
                                {doc?.name ? (
                                  <div className="flex items-center gap-2">
                                    <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
                                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                      <span className="text-sm text-emerald-700 max-w-32 truncate">{doc.name}</span>
                                    </div>
                                    <Button variant="ghost" size="icon" className="h-8 w-8">
                                      <Eye className="h-4 w-4" />
                                    </Button>
                                    <label className="cursor-pointer">
                                      <Button variant="outline" size="sm" className="h-8">替换</Button>
                                      <input
                                        type="file"
                                        className="hidden"
                                        accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          if (file) handleDocumentUpload(doc.id, file);
                                        }}
                                      />
                                    </label>
                                  </div>
                                ) : (
                                  <label className="cursor-pointer">
                                    <Button variant="outline" size="sm" className="border-amber-300 text-amber-600 hover:bg-amber-50">
                                      <Upload className="h-4 w-4 mr-1" />
                                      上传
                                    </Button>
                                    <input
                                      type="file"
                                      className="hidden"
                                      accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file && doc) handleDocumentUpload(doc.id, file);
                                      }}
                                    />
                                  </label>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Upload Summary */}
              <div className="bg-emerald-50 rounded-xl p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center">
                    <FileText className="h-5 w-5 text-emerald-600" />
                  </div>
                  <div>
                    <p className="font-medium text-emerald-900">
                      已上传 {product.documents?.filter(d => d.name).length || 0} 份审计报告
                    </p>
                    <p className="text-sm text-emerald-700">
                      提交后将进入平台审核流程
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Bottom Action - Submit Button */}
        <div className="sticky bottom-0 left-0 right-0 bg-white/80 backdrop-blur-sm border-t border-gray-100 p-6 mt-6">
          <div className="max-w-4xl mx-auto flex items-center justify-center">
            <Button 
              onClick={() => setShowSubmitDialog(true)} 
              disabled={saving}
              size="lg"
              className="bg-indigo-600 hover:bg-indigo-700 px-12"
            >
              <Send className="h-5 w-5 mr-2" />
              {saving ? '提交中...' : '重新提交审核'}
            </Button>
          </div>
        </div>

        {/* Submit Dialog */}
        {showSubmitDialog && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <Card className="w-full max-w-md mx-4">
              <CardHeader>
                <CardTitle>确认提交</CardTitle>
                <CardDescription>
                  确认修改后，产品将重新提交审核
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="bg-amber-50 rounded-lg p-4">
                  <p className="text-sm text-amber-800">
                    请确保所有必填信息已完善，所有审核意见已处理；若为多链部署，分链发行量合计需等于代币发行总量。
                  </p>
                </div>
                <div className="rounded-lg border bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-gray-900">提交后将同步触发的补件任务</p>
                  <div className="mt-3 space-y-2">
                    {resubmissionTaskPreview.map((task) => (
                      <div key={task.id} className="rounded-md bg-white px-3 py-2">
                        <p className="text-sm font-medium text-gray-900">{task.role} · {task.name}</p>
                        <p className="mt-1 text-xs text-gray-600">{task.taskType}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex gap-3">
                  <Button 
                    variant="outline" 
                    className="flex-1" 
                    onClick={() => setShowSubmitDialog(false)}
                    disabled={saving}
                  >
                    取消
                  </Button>
                  <Button 
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700" 
                    onClick={handleSubmit}
                    disabled={saving || !product?.chains?.length || chainAllocationMismatch}
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        提交中...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="h-4 w-4 mr-2" />
                        确认提交
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
