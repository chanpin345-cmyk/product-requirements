'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Check,
  Building2,
  FileText,
  Coins,
  Shield,
  Loader2,
  Plus,
  CheckCircle,
  Lock,
  Upload,
  Trash2,
  File,
  ImageIcon,
  X,
  DollarSign,
  TrendingUp,
  Home,
  Wallet,
  PieChart,
  Bitcoin,
  Users,
  Calculator,
  ShieldCheck,
  Globe,
  AlertTriangle,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { createProduct } from '@/lib/product-utils';
import { assignTaskAndNotify } from '@/lib/issuer-service-provider-ops';
import {
  getEnabledIssuanceTaskTemplatesForAssetType,
  applyIssuanceTemplateVariables,
} from '@/lib/issuance-task-template-config';
import {
  getAllApprovedIntermediaries,
  INTERMEDIARY_TYPE_CONFIG,
  type AssignableIntermediaryType,
} from '@/lib/intermediary-utils';
import {
  type AssetAttributeConfigState,
  type IssuanceStepFieldConfig,
  type ComplianceModuleConfig,
  useAssetAttributeConfig,
} from '@/lib/asset-attribute-config';
import { toast } from 'sonner';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';

const SERVICE_PROVIDER_DELIVERABLES = [
  {
    type: 'law_firm',
    label: '律师事务所',
    icon: '⚖️',
    color: 'bg-blue-50 border-blue-200',
    items: ['法律意见书', '销售辖区限制清单', '风险披露条款审阅意见'],
  },
  {
    type: 'accounting_firm',
    label: '会计事务所',
    icon: '📊',
    color: 'bg-green-50 border-green-200',
    items: ['估值复核报告', '底层资产核验材料', '估值复核说明'],
  },
  {
    type: 'fund_secretary',
    label: '基金秘书',
    icon: '🗂️',
    color: 'bg-cyan-50 border-cyan-200',
    items: ['董事会/投决会纪要', '法定申报台账', 'NAV净值维护记录', '预估年化收益/分红披露'],
  },
  {
    type: 'security_audit_firm',
    label: '技术审计机构',
    icon: '🔐',
    color: 'bg-purple-50 border-purple-200',
    items: ['智能合约审计报告', '漏洞复测报告', '权限配置检查清单'],
  },
  {
    type: 'licensed_entity',
    label: '持牌券商',
    icon: '🏦',
    color: 'bg-amber-50 border-amber-200',
    items: ['RWA代币化申请', '6类钱包录入与报备', '白名单与投资者运营方案', '上线投资者门户申请'],
  },
] as const;

interface UploadedFile {
  id: string;
  type: string;
  name: string;
  size: number | string;
  file?: File;
}

interface SelectedIntermediary {
  id: string;
  name: string;
  licenseNumber?: string;
  type: string;
}

interface ServiceProviderSelection extends SelectedIntermediary {
  contactPerson?: string;
  contactEmail?: string;
  isPrimary?: boolean;
  agreement: UploadedFile | null;
}

interface ChainAllocation {
  chain: string;
  supply: string;
}

interface AssetFormData {
  // 基础信息
  assetType: string;
  name: string;
  bannerImage: string;
  bannerImageFile: File | null;
  ticker: string;
  description: string;
  // 底层资产信息
  totalValue: string;
  tokenSupply: string;
  currency: string;
  supportedCurrencies: string[];
  minSubscription: string;
  maxSubscription: string;
  maturity: string;
  // 风险合规
  riskLevel: string;
  underlyingAsset: string;
  underlyingAssetJurisdiction: string;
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
  assetAllocation: Array<{
    category: string;
    percentage: string;
    supportingFile?: UploadedFile;
  }>;
  // 服务机构多选（合并律所/会计/技术审计/代币发行等）
  selectedServiceProviders: ServiceProviderSelection[];
  primaryServiceProviderId: string | null;
  primaryServiceProviderIdsByType: Partial<Record<AssignableIntermediaryType, string>>;
  chains: string[];
  chainAllocations: ChainAllocation[];
  // 合规配置 A：投资者准入
  kycLevel: 'L1' | 'L2' | 'L3';
  nationalityMode: 'whitelist' | 'blacklist';
  nationalityList: string[];
  investorTypes: string[]; // retail/accredited/institutional
  minInvestorRiskTolerance: '1' | '2' | '3' | '4' | '5';
  // 合规配置 B：持仓/申购数量限制
  maxHoldingPerInvestor: string;
  maxInvestorCount: string;
  // 合规配置 C：黑名单
  enableAmlBlacklist: boolean;
  enableSanctionsBlacklist: boolean;
  customBlacklists: string[];
  // 合规配置 D：可插拔扩展模块
  pluggableModules: { id: string; name: string; description: string; enabled: boolean }[];
  // 特有字段
  specificFields: Record<string, string>;
}

type ServiceRoleSelection = NonNullable<NonNullable<AssetAttributeConfigState['steps'][number]['meta']>['roleSelections']>[number];
type ServiceRoleType = ServiceRoleSelection['role'];

const PROVIDER_ROLE_ORDER: AssignableIntermediaryType[] = [
  'licensed_entity',
  'law_firm',
  'accounting_firm',
  'security_audit_firm',
  'fund_secretary',
];

function buildRolePrimaryIds(providers: ServiceProviderSelection[]): Partial<Record<AssignableIntermediaryType, string>> {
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

function syncRolePrimaryServiceProviders(providers: ServiceProviderSelection[]) {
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

const RISK_LEVELS = [
  { value: 'low', label: '低风险', color: 'bg-emerald-100 text-emerald-700', desc: '本金损失概率极低' },
  { value: 'medium', label: '中风险', color: 'bg-amber-100 text-amber-700', desc: '有一定波动但可控' },
  { value: 'high', label: '高风险', color: 'bg-red-100 text-red-700', desc: '本金可能发生较大损失' },
];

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

function buildChainAllocations(chains: string[], current: ChainAllocation[], tokenSupply: string) {
  const next = chains.map((chain, index) => {
    const existing = current.find((item) => item.chain === chain);
    if (chains.length === 1) {
      return {
        chain,
        supply: tokenSupply || existing?.supply || '',
      };
    }
    return {
      chain,
      supply: existing?.supply || (index === 0 && tokenSupply && current.length === 0 ? tokenSupply : ''),
    };
  });

  return next;
}

const SERVICE_PROVIDER_TASK_CONFIG: Record<string, { taskType: string; sourceNode: string; deliverables: string[] }> = {
  law_firm: {
    taskType: '提交法律合规文件',
    sourceNode: '首发申请 · 法律合规交付',
    deliverables: ['法律意见书', '销售辖区限制清单', '风险披露条款审阅意见'],
  },
  accounting_firm: {
    taskType: '提交审计与估值材料',
    sourceNode: '首发申请 · 审计估值交付',
    deliverables: ['初始审计报告', '估值复核报告', '资产负债核验清单'],
  },
  security_audit_firm: {
    taskType: '提交技术审计材料',
    sourceNode: '首发申请 · 技术安全交付',
    deliverables: ['智能合约审计报告', '漏洞复测报告', '权限配置检查清单'],
  },
  fund_secretary: {
    taskType: '提交基金治理与披露材料',
    sourceNode: '首发申请 · 基金治理交付',
    deliverables: ['董事会/投决会纪要', '法定申报计划', 'NAV 维护机制说明', '年化收益披露口径'],
  },
  licensed_entity: {
    taskType: '接管代币运营准备',
    sourceNode: '首发申请 · 持牌运营交付',
    deliverables: ['运营托管协议', '募资钱包报备文件', '白名单同步方案', '投资者公告模板'],
  },
};

export default function NewAssetPage() {
  const router = useRouter();
  const { config: assetAttributeConfig } = useAssetAttributeConfig();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<AssetFormData>({
    assetType: 'money_market_fund',
    name: '',
    bannerImage: '',
    bannerImageFile: null,
    ticker: '',
    description: '',
    totalValue: '',
    tokenSupply: '',
    currency: '',
    supportedCurrencies: [],
    minSubscription: '',
    maxSubscription: '',
    maturity: '',
    riskLevel: 'low',
    underlyingAsset: '',
    underlyingAssetJurisdiction: '',
    manager: '',
    managerLicense: '',
    managerAum: '',
    managerEstablished: '',
    managerRating: '',
    custodian: '',
    custodianLicense: '',
    custodianAssetSafeguard: '',
    auditor: '',
    auditorReport: '',
    auditorLastAuditDate: '',
    assetAllocation: [
      { category: '亚太主权短债', percentage: '40', supportingFile: undefined },
      { category: '银行大额存单', percentage: '25', supportingFile: undefined },
      { category: '高评级商业票据', percentage: '20', supportingFile: undefined },
      { category: '现金及回购', percentage: '15', supportingFile: undefined },
    ],
    primaryServiceProviderId: 'intermediary_1',
    primaryServiceProviderIdsByType: {
      law_firm: 'intermediary_3',
      accounting_firm: 'intermediary_4',
      security_audit_firm: 'intermediary_5',
      fund_secretary: 'intermediary_6',
      licensed_entity: 'intermediary_1',
    },
    selectedServiceProviders: [
      { id: 'intermediary_3', name: '环球律师事务所', type: 'law_firm', licenseNumber: undefined, contactPerson: '王律师', contactEmail: 'partner@globallaw.com', isPrimary: true, agreement: { name: '法律服务委托书_GlobalLaw.pdf', size: '1.8 MB' } as never },
      { id: 'intermediary_4', name: '毕马威会计事务所', type: 'accounting_firm', licenseNumber: undefined, contactPerson: '陈总监', contactEmail: 'audit@kpmg.com', isPrimary: true, agreement: { name: '审计服务委托书_KPMG.pdf', size: '2.1 MB' } as never },
      { id: 'intermediary_5', name: '安全链审计公司', type: 'security_audit_firm', licenseNumber: undefined, contactPerson: '刘工程师', contactEmail: 'security@securechain.io', isPrimary: true, agreement: { name: '技术审计协议_SecureChain.pdf', size: '1.5 MB' } as never },
      { id: 'intermediary_6', name: '维港基金秘书服务有限公司', type: 'fund_secretary', licenseNumber: 'FS-HK-2024-021', contactPerson: '周秘书', contactEmail: 'secretary@victoriafund.hk', isPrimary: true, agreement: { name: '基金秘书合作协议_VictoriaFund.pdf', size: '1.6 MB' } as never },
      { id: 'intermediary_1', name: '香港虚拟资产服务有限公司', type: 'licensed_entity', licenseNumber: 'VASP-2024-001', contactPerson: '张明', contactEmail: 'contact@hkvasp.com', isPrimary: true, agreement: { name: '发行运营合作协议_HKVASP.pdf', size: '2.3 MB' } as never },
    ],
    chains: ['starrysea'],
    chainAllocations: [{ chain: 'starrysea', supply: '50000000' }],
    // 合规配置 A：投资者准入
    kycLevel: 'L2',
    nationalityMode: 'whitelist',
    nationalityList: ['HK', 'SG', 'CH', 'AE', 'GB', 'JP'],
    investorTypes: ['accredited'],
    minInvestorRiskTolerance: '3',
    maxHoldingPerInvestor: '5000000',
    maxInvestorCount: '500',
    // 合规配置 C：黑名单
    enableAmlBlacklist: true,
    enableSanctionsBlacklist: true,
    customBlacklists: ['平台风险投资者黑名单'],
    // 合规配置 D：可插拔扩展模块
    pluggableModules: [
      { id: 'travel_rule', name: 'Travel Rule（跨境转账信息共享）', description: 'FATF Travel Rule 合规模块，转账金额超过阈值时附带KYC信息', enabled: true },
      { id: 'lockup_period', name: '锁仓期约束', description: '认购完成后强制锁定一定周期才能转让/赎回', enabled: false },
      { id: 'transfer_restriction', name: '链上转账白名单', description: '仅允许在白名单地址之间进行转账（ERC-3643 强约束）', enabled: true },
    ],
    specificFields: {},
  });

  // Banner 图片上传相关状态
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState<string | null>(null);
  const [bannerDragOver, setBannerDragOver] = useState(false);
  const bannerFileInputRef = React.useRef<HTMLInputElement>(null);

  const BANNER_IMAGE_MAX_SIZE = 10 * 1024 * 1024; // 10MB
  const BANNER_IMAGE_ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

  const handleBannerImageUpload = React.useCallback((file: File) => {
    if (!BANNER_IMAGE_ACCEPTED_TYPES.includes(file.type)) {
      alert('不支持的图片格式，请上传 JPG、PNG 或 WebP 格式的图片');
      return;
    }
    if (file.size > BANNER_IMAGE_MAX_SIZE) {
      alert('图片大小超过 10MB 限制，请压缩后重新上传');
      return;
    }
    // 释放旧的预览 URL
    if (bannerPreviewUrl) {
      URL.revokeObjectURL(bannerPreviewUrl);
    }
    const previewUrl = URL.createObjectURL(file);
    setBannerPreviewUrl(previewUrl);
    setFormData((prev) => ({
      ...prev,
      bannerImage: file.name,
      bannerImageFile: file,
    }));
  }, [bannerPreviewUrl]);

  const handleBannerImageRemove = React.useCallback(() => {
    if (bannerPreviewUrl) {
      URL.revokeObjectURL(bannerPreviewUrl);
    }
    setBannerPreviewUrl(null);
    setFormData((prev) => ({
      ...prev,
      bannerImage: '',
      bannerImageFile: null,
    }));
    if (bannerFileInputRef.current) {
      bannerFileInputRef.current.value = '';
    }
  }, [bannerPreviewUrl]);

  const iconMap = useMemo(() => ({
    DollarSign,
    PieChart,
    TrendingUp,
    Building2,
    FileText,
    Bitcoin,
    Wallet,
    Home,
    Coins,
    Shield,
    ShieldCheck,
    File,
  }), []);

  const assetTypes = useMemo(
    () =>
      assetAttributeConfig.assetTypes
        .filter((item) => item.enabled)
        .map((item) => ({
          value: item.id,
          label: item.label,
          desc: item.desc,
          color: item.color,
          icon: iconMap[item.iconKey as keyof typeof iconMap] || Building2,
        })),
    [assetAttributeConfig.assetTypes, iconMap],
  );

  const currentAssetConfig = useMemo(
    () => assetAttributeConfig.assetTypes.find((item) => item.id === formData.assetType) ?? assetAttributeConfig.assetTypes[0] ?? null,
    [assetAttributeConfig.assetTypes, formData.assetType],
  );

  const steps = useMemo(
    () =>
      assetAttributeConfig.steps.map((item) => ({
        num: item.id,
        title: item.title,
        description: item.description,
        icon: iconMap[item.iconKey as keyof typeof iconMap] || Building2,
        fields: item.fields,
      })),
    [assetAttributeConfig.steps, iconMap],
  );

  const activeStepConfig = steps.find((item) => item.num === step);
  const activeStepOverrideMap = useMemo(() => {
    const overrides = currentAssetConfig?.stepFieldOverrides?.[String(step)] ?? [];
    return new Map(overrides.map((item) => [item.fieldId, item] as const));
  }, [currentAssetConfig, step]);
  const isFieldEnabled = (fieldId: string) => {
    const baseField = activeStepConfig?.fields.find((field) => field.id === fieldId);
    const override = activeStepOverrideMap.get(fieldId);
    return override?.enabled ?? (baseField?.enabled !== false);
  };
  const isFieldRequired = (fieldId: string) => {
    const baseField = activeStepConfig?.fields.find((field) => field.id === fieldId);
    const override = activeStepOverrideMap.get(fieldId);
    return override?.required ?? (baseField?.required === true);
  };
  const resolvedFieldMap = useMemo(() => {
    const next = new Map<string, IssuanceStepFieldConfig>();
    assetAttributeConfig.steps.forEach((stepItem) => {
      const overrides = currentAssetConfig?.stepFieldOverrides?.[String(stepItem.id)] ?? [];
      const overrideMap = new Map(overrides.map((item) => [item.fieldId, item] as const));
      stepItem.fields.forEach((field) => {
        const override = overrideMap.get(field.id);
        next.set(`${stepItem.id}:${field.id}`, {
          ...field,
          enabled: override?.enabled ?? field.enabled,
          required: override?.required ?? field.required,
          investorVisible: override?.investorVisible ?? field.investorVisible,
        });
      });
    });
    return next;
  }, [assetAttributeConfig.steps, currentAssetConfig]);
  const getResolvedFieldConfig = (stepId: number, fieldId: string) => resolvedFieldMap.get(`${stepId}:${fieldId}`) ?? null;

  useEffect(() => {
    if (!assetTypes.length) return;
    const hasCurrentType = assetTypes.some((item) => item.value === formData.assetType);
    if (!hasCurrentType) {
      updateFormData('assetType', assetTypes[0].value);
    }
  }, [assetTypes, formData.assetType]);

  useEffect(() => {
    const fieldToFormKeyMap: Array<{
      stepId: number;
      fieldId: string;
      key:
        | 'name'
        | 'underlyingAsset'
        | 'underlyingAssetJurisdiction'
        | 'totalValue'
        | 'manager'
        | 'managerLicense'
        | 'managerAum'
        | 'managerEstablished'
        | 'managerRating'
        | 'custodian'
        | 'custodianLicense'
        | 'custodianAssetSafeguard'
        | 'auditor'
        | 'auditorReport'
        | 'auditorLastAuditDate'
        | 'maturity'
        | 'ticker'
        | 'tokenSupply'
        | 'currency'
        | 'minSubscription'
        | 'maxSubscription'
        | 'description';
    }> = [
      { stepId: 1, fieldId: 'name', key: 'name' },
      { stepId: 2, fieldId: 'underlyingAsset', key: 'underlyingAsset' },
      { stepId: 2, fieldId: 'underlyingAssetJurisdiction', key: 'underlyingAssetJurisdiction' },
      { stepId: 2, fieldId: 'totalValue', key: 'totalValue' },
      { stepId: 2, fieldId: 'manager', key: 'manager' },
      { stepId: 2, fieldId: 'managerLicense', key: 'managerLicense' },
      { stepId: 2, fieldId: 'managerAum', key: 'managerAum' },
      { stepId: 2, fieldId: 'managerEstablished', key: 'managerEstablished' },
      { stepId: 2, fieldId: 'managerRating', key: 'managerRating' },
      { stepId: 2, fieldId: 'custodian', key: 'custodian' },
      { stepId: 2, fieldId: 'custodianLicense', key: 'custodianLicense' },
      { stepId: 2, fieldId: 'custodianAssetSafeguard', key: 'custodianAssetSafeguard' },
      { stepId: 2, fieldId: 'auditor', key: 'auditor' },
      { stepId: 2, fieldId: 'auditorReport', key: 'auditorReport' },
      { stepId: 2, fieldId: 'auditorLastAuditDate', key: 'auditorLastAuditDate' },
      { stepId: 2, fieldId: 'maturity', key: 'maturity' },
      { stepId: 3, fieldId: 'ticker', key: 'ticker' },
      { stepId: 3, fieldId: 'tokenSupply', key: 'tokenSupply' },
      { stepId: 3, fieldId: 'currency', key: 'currency' },
      { stepId: 3, fieldId: 'minSubscription', key: 'minSubscription' },
      { stepId: 3, fieldId: 'maxSubscription', key: 'maxSubscription' },
      { stepId: 3, fieldId: 'description', key: 'description' },
    ];

    setFormData((prev) => {
      const next = { ...prev };
      let changed = false;
      fieldToFormKeyMap.forEach(({ stepId, fieldId, key }) => {
        const configField = getResolvedFieldConfig(stepId, fieldId);
        if (!configField?.defaultValue) return;
        const currentValue = next[key];
        if (typeof currentValue === 'string' && !currentValue.trim()) {
          next[key] = configField.defaultValue;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [getResolvedFieldConfig]);

  const updateFormData = (key: keyof AssetFormData, value: AssetFormData[keyof AssetFormData]) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const updateSupportedCurrencies = (currencyValue: string) => {
    setFormData((prev) => {
      const next = prev.supportedCurrencies.includes(currencyValue)
        ? prev.supportedCurrencies.filter((item) => item !== currencyValue)
        : [...prev.supportedCurrencies, currencyValue];
      const normalized = next.length > 0 ? next : [currencyValue];
      return {
        ...prev,
        supportedCurrencies: normalized,
        currency: normalized[0] || prev.currency,
      };
    });
  };

  useEffect(() => {
    setFormData((prev) => {
      const nextAllocations = buildChainAllocations(prev.chains, prev.chainAllocations, prev.tokenSupply);
      const unchanged =
        nextAllocations.length === prev.chainAllocations.length &&
        nextAllocations.every((item, index) => (
          prev.chainAllocations[index]?.chain === item.chain &&
          prev.chainAllocations[index]?.supply === item.supply
        ));

      if (unchanged) {
        return prev;
      }

      return {
        ...prev,
        chainAllocations: nextAllocations,
      };
    });
  }, [formData.chains, formData.tokenSupply]);

  const updateSpecificField = (name: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      specificFields: { ...prev.specificFields, [name]: value }
    }));
  };

  const updateAssetAllocationItem = (index: number, key: 'category' | 'percentage', value: string) => {
    const next = [...formData.assetAllocation];
    next[index] = { ...next[index], [key]: value };
    updateFormData('assetAllocation', next);
  };

  const updateAssetAllocationFile = (index: number, file: UploadedFile | undefined) => {
    const next = [...formData.assetAllocation];
    next[index] = { ...next[index], supportingFile: file };
    updateFormData('assetAllocation', next);
  };

  const addAssetAllocationItem = () => {
    updateFormData('assetAllocation', [...formData.assetAllocation, { category: '', percentage: '', supportingFile: undefined }]);
  };

  const removeAssetAllocationItem = (index: number) => {
    const next = formData.assetAllocation.filter((_, itemIndex) => itemIndex !== index);
    updateFormData('assetAllocation', next.length > 0 ? next : [{ category: '', percentage: '', supportingFile: undefined }]);
  };

  const setPrimaryServiceProvider = (providerId: string) => {
    const targetProvider = formData.selectedServiceProviders.find((provider) => provider.id === providerId);
    if (!targetProvider) return;
    const synced = syncRolePrimaryServiceProviders(
      formData.selectedServiceProviders.map((provider) => ({
        ...provider,
        isPrimary: provider.type === targetProvider.type ? provider.id === providerId : provider.isPrimary,
      })),
    );
    updateFormData('selectedServiceProviders', synced.providers);
    updateFormData('primaryServiceProviderIdsByType', synced.primaryServiceProviderIdsByType);
    updateFormData('primaryServiceProviderId', synced.primaryServiceProviderId);
  };

  const syncPrimaryServiceProvider = (providers: ServiceProviderSelection[]) => {
    return syncRolePrimaryServiceProviders(providers);
  };

  const toggleChain = (chainValue: string) => {
    const currentChains = formData.chains;
    if (currentChains.includes(chainValue)) {
      if (currentChains.length > 1) {
        setFormData(prev => ({ ...prev, chains: currentChains.filter(c => c !== chainValue) }));
      }
    } else {
      setFormData(prev => ({ ...prev, chains: [...currentChains, chainValue] }));
    }
  };

  const updateChainAllocation = (chainValue: string, supply: string) => {
    setFormData((prev) => ({
      ...prev,
      chainAllocations: prev.chainAllocations.map((item) =>
        item.chain === chainValue ? { ...item, supply } : item,
      ),
    }));
  };

  const chainAllocationTotal = useMemo(
    () => formData.chainAllocations.reduce((sum, item) => sum + (parseFloat(item.supply) || 0), 0),
    [formData.chainAllocations],
  );

  const tokenSupplyValue = parseFloat(formData.tokenSupply) || 0;
  const hasMultiChainAllocation = formData.chains.length > 1;
  const chainAllocationMismatch = hasMultiChainAllocation && tokenSupplyValue > 0 && chainAllocationTotal !== tokenSupplyValue;

  const updateServiceProviderAgreement = (providerId: string, agreement: UploadedFile | null) => {
    updateFormData(
      'selectedServiceProviders',
      formData.selectedServiceProviders.map((provider) =>
        provider.id === providerId ? { ...provider, agreement } : provider,
      ),
    );
  };

  const handleAgreementUpload = (providerId: string, files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    if (!allowedTypes.includes(file.type)) {
      toast.error('仅支持上传 PDF 或 Word 协议文件');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      toast.error('文件超过 50MB 限制');
      return;
    }
    updateServiceProviderAgreement(providerId, {
      id: `sp_agr_${Date.now()}_${providerId}`,
      type: 'service_agreement',
      name: file.name,
      size: file.size,
      file,
    });
  };

  const formatFileSize = (bytes: number | string) => {
    if (typeof bytes === 'string') return bytes;
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const OPTION_COLOR_SCHEMES = [
    { bg: 'bg-indigo-50', activeBg: 'bg-indigo-500', text: 'text-indigo-600', dot: 'bg-indigo-500' },
    { bg: 'bg-emerald-50', activeBg: 'bg-emerald-500', text: 'text-emerald-600', dot: 'bg-emerald-500' },
    { bg: 'bg-amber-50', activeBg: 'bg-amber-500', text: 'text-amber-600', dot: 'bg-amber-500' },
    { bg: 'bg-violet-50', activeBg: 'bg-violet-500', text: 'text-violet-600', dot: 'bg-violet-500' },
    { bg: 'bg-rose-50', activeBg: 'bg-rose-500', text: 'text-rose-600', dot: 'bg-rose-500' },
    { bg: 'bg-cyan-50', activeBg: 'bg-cyan-500', text: 'text-cyan-600', dot: 'bg-cyan-500' },
    { bg: 'bg-orange-50', activeBg: 'bg-orange-500', text: 'text-orange-600', dot: 'bg-orange-500' },
  ];

  const renderConfiguredScalarField = ({
    stepId,
    fieldId,
    value,
    onChange,
    className,
    transform,
  }: {
    stepId: number;
    fieldId: string;
    value: string;
    onChange: (value: string) => void;
    className?: string;
    transform?: (value: string) => string;
  }) => {
    const field = getResolvedFieldConfig(stepId, fieldId);
    if (!field || !isFieldEnabled(fieldId)) return null;
    const displayValue = value || '';
    const placeholder = field.placeholder || '';
    const label = field.label;
    const required = isFieldRequired(fieldId);
    const options = (field.options || []).filter((option) => option.enabled !== false);
    const enumDisplay = field.enumDisplay || 'select';

    const control =
      options.length > 0 && enumDisplay === 'cards' ? (
        <div className={cn(
          'grid gap-2',
          options.length <= 2 ? 'sm:grid-cols-2' : options.length <= 4 ? 'sm:grid-cols-2 lg:grid-cols-2' : options.length <= 8 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4',
        )}>
          {options.map((option, index) => {
            const isSelected = field.selectionMode === 'multiple'
              ? displayValue.split(',').includes(option.value)
              : displayValue === option.value;
            const scheme = OPTION_COLOR_SCHEMES[index % OPTION_COLOR_SCHEMES.length];
            return (
              <button
                key={`${field.id}-${option.value}`}
                type="button"
                onClick={() => {
                  if (field.locked) return;
                  if (field.selectionMode === 'multiple') {
                    const currentValues = displayValue ? displayValue.split(',') : [];
                    const next = currentValues.includes(option.value)
                      ? currentValues.filter((v) => v !== option.value)
                      : [...currentValues, option.value];
                    onChange(next.join(','));
                  } else {
                    if (displayValue === option.value) return;
                    onChange(transform ? transform(option.value) : option.value);
                  }
                }}
                className={cn(
                  'group relative flex items-start gap-3 rounded-xl border-2 p-3 text-left transition-all duration-200',
                  field.locked && 'cursor-default',
                  isSelected
                    ? 'border-emerald-400 bg-emerald-50/90 shadow-sm shadow-emerald-100/40 ring-1 ring-emerald-200'
                    : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm hover:bg-gray-50/50',
                )}
              >
                {/* Colored dot indicator */}
                <div className="relative flex-shrink-0">
                  <div className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-lg text-sm font-bold shadow-sm transition-all duration-200',
                    isSelected ? scheme.activeBg + ' text-white ring-2 ring-emerald-400 ring-offset-1' : scheme.bg + ' ' + scheme.text,
                  )}>
                    {field.selectionMode === 'multiple' ? (
                      <div className={cn(
                        'flex h-4 w-4 items-center justify-center rounded border-2 transition-all',
                        isSelected ? 'border-emerald-500 bg-emerald-500' : 'border-gray-300 bg-white',
                      )}>
                        {isSelected && <Check className="h-2.5 w-2.5 text-white" />}
                      </div>
                    ) : (
                      <div className={cn(
                        'h-2.5 w-2.5 rounded-full transition-all duration-200',
                        isSelected ? scheme.dot + ' scale-110' : scheme.dot + ' opacity-40',
                      )} />
                    )}
                  </div>
                </div>

                {/* Content */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className={cn(
                      'text-xs font-semibold leading-snug',
                      isSelected ? 'text-emerald-900' : 'text-gray-900',
                    )}>
                      {option.label}
                    </p>
                    {isSelected && (
                      <div className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full bg-emerald-500">
                        <Check className="h-2.5 w-2.5 text-white" />
                      </div>
                    )}
                  </div>
                  {option.description && (
                    <p className={cn(
                      'mt-1 text-[11px] leading-relaxed',
                      isSelected ? 'text-emerald-700' : 'text-gray-500',
                    )}>
                      {option.description}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      ) : options.length > 0 && enumDisplay === 'select' ? (
        <select
          value={displayValue}
          className="h-12 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
          onChange={(event) => onChange(transform ? transform(event.target.value) : event.target.value)}
        >
          <option value="">请选择</option>
          {options.map((option) => (
            <option key={`${field.id}-${option.value}`} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : field.dataType === 'textarea' ? (
        <textarea
          placeholder={placeholder}
          className="w-full h-24 px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent resize-none"
          value={displayValue}
          onChange={(event) => onChange(transform ? transform(event.target.value) : event.target.value)}
        />
      ) : field.dataType === 'file' ? (
        field.id === 'bannerImage' || field.description?.includes('图片') || field.label?.includes('图片') ? (
          <div className="space-y-3">
            {/* 隐藏的文件选择器 */}
            <input
              ref={bannerFileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleBannerImageUpload(file);
              }}
            />
            {bannerPreviewUrl ? (
              /* 已上传图片：显示预览 */
              <div className="relative rounded-xl overflow-hidden border border-emerald-200 bg-white shadow-sm">
                <div className="relative w-full" style={{ aspectRatio: '3/1', maxHeight: '240px' }}>
                  <img
                    src={bannerPreviewUrl}
                    alt="Banner 预览"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between px-4 py-2.5 bg-emerald-50/50 border-t border-emerald-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <ImageIcon className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="text-sm text-gray-800 font-medium truncate">{displayValue}</span>
                    {formData.bannerImageFile && (
                      <span className="text-xs text-gray-500 shrink-0">
                        ({(formData.bannerImageFile.size / 1024 / 1024).toFixed(2)} MB)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                      onClick={() => bannerFileInputRef.current?.click()}
                    >
                      <Upload className="h-3 w-3 mr-1" />
                      重新上传
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300"
                      onClick={handleBannerImageRemove}
                    >
                      <X className="h-3 w-3 mr-1" />
                      删除
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              /* 未上传图片：显示上传区域 */
              <div
                className={cn(
                  'rounded-xl border-2 border-dashed px-4 py-8 transition-all duration-200 cursor-pointer',
                  bannerDragOver
                    ? 'border-emerald-400 bg-emerald-50/60 shadow-inner'
                    : 'border-emerald-300 bg-emerald-50/30 hover:border-emerald-400 hover:bg-emerald-50/50',
                )}
                onClick={() => bannerFileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setBannerDragOver(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setBannerDragOver(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setBannerDragOver(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleBannerImageUpload(file);
                }}
              >
                <div className="flex flex-col items-center justify-center gap-3 text-center">
                  <div className={cn(
                    'flex h-14 w-14 items-center justify-center rounded-full transition-colors',
                    bannerDragOver ? 'bg-emerald-200' : 'bg-emerald-100',
                  )}>
                    <Upload className={cn('transition-colors', bannerDragOver ? 'text-emerald-700' : 'text-emerald-600')} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {bannerDragOver ? '松开以上传图片' : '点击上传或拖拽图片到此处'}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      支持 JPG、PNG、WebP 格式，建议尺寸 1200×400 像素（比例 3:1），最大 10MB
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-1 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                  >
                    <Upload className="h-3.5 w-3.5 mr-1.5" />
                    选择图片
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-gray-300 bg-slate-50 px-4 py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-gray-900">{displayValue || placeholder || '请选择并上传文件'}</p>
                <p className="mt-1 text-xs text-gray-500">请填写文件名称；接入上传服务后可在此选择并上传原始文件。</p>
              </div>
              <Input
                type="text"
                placeholder={placeholder || '例如：基金说明书.pdf'}
                className="h-10 max-w-xs bg-white"
                value={displayValue}
                onChange={(event) => onChange(transform ? transform(event.target.value) : event.target.value)}
              />
            </div>
          </div>
        )
      ) : (
        <div className="relative">
          <Input
            type={field.dataType === 'date' ? 'date' : field.dataType === 'number' || field.dataType === 'currency' || field.dataType === 'percentage' ? 'number' : 'text'}
            placeholder={placeholder}
            className={cn(
              'h-12',
              field.dataType === 'currency' || field.dataType === 'percentage' ? 'pr-16' : '',
            )}
            value={displayValue}
            onChange={(event) => onChange(transform ? transform(event.target.value) : event.target.value)}
          />
          {(field.dataType === 'currency' || field.dataType === 'percentage') && (
            <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-xs font-medium text-gray-500">
              {field.dataType === 'percentage' ? '%' : field.unit || 'USD'}
            </span>
          )}
        </div>
      );

    return (
      <div className={cn('space-y-2', className)}>
        <Label>
          {label} {required && <span className="text-red-500">*</span>}
        </Label>
        {control}
      </div>
    );
  };

  const configuredCurrencyOptions = useMemo(() => {
    const field = getResolvedFieldConfig(3, 'currency');
    if (field?.options?.length) {
      return field.options.filter((item) => item.enabled !== false).map((item) => ({
        value: item.value,
        label: item.label,
        desc: item.label.includes('稳定币') ? item.label : `${item.label} 计价`,
      }));
    }
    return CURRENCIES;
  }, [getResolvedFieldConfig]);

  useEffect(() => {
    if (!configuredCurrencyOptions.length) return;
    setFormData((prev) => {
      const allowedValues = new Set(configuredCurrencyOptions.map((item) => item.value));
      const filtered = prev.supportedCurrencies.filter((currency) => allowedValues.has(currency));
      const fallbackCurrency = filtered[0] || configuredCurrencyOptions[0]?.value || 'HKDR';
      const normalized = filtered.length > 0 ? filtered : [fallbackCurrency];
      const nextCurrency = normalized[0] || prev.currency || fallbackCurrency;
      if (
        normalized.length === prev.supportedCurrencies.length &&
        normalized.every((currency, index) => currency === prev.supportedCurrencies[index]) &&
        nextCurrency === prev.currency
      ) {
        return prev;
      }
      return {
        ...prev,
        supportedCurrencies: normalized,
        currency: nextCurrency,
      };
    });
  }, [configuredCurrencyOptions]);

  const configuredRiskLevelOptions = useMemo(() => {
    const field = getResolvedFieldConfig(4, 'riskLevel');
    if (field?.options?.length) {
      return field.options.map((item, index) => ({
        value: item.value,
        label: item.label,
        color:
          index === 0
            ? 'bg-emerald-100 text-emerald-700'
            : index === 1
              ? 'bg-amber-100 text-amber-700'
              : 'bg-red-100 text-red-700',
        desc:
          item.value === 'low'
            ? '本金损失概率极低'
            : item.value === 'medium'
              ? '有一定波动但可控'
              : '本金可能发生较大损失',
      }));
    }
    return RISK_LEVELS;
  }, [getResolvedFieldConfig]);

  const configuredChainOptions = useMemo(() => {
    const field = getResolvedFieldConfig(3, 'chains');
    if (field?.options?.length) {
      return field.options.filter((item) => item.enabled !== false).map((item) => ({
        value: item.value,
        label: item.label,
      }));
    }
    return CHAINS;
  }, [getResolvedFieldConfig]);

  const chainLabelMap = useMemo(
    () => new Map(configuredChainOptions.map((item) => [item.value, item.label] as const)),
    [configuredChainOptions],
  );

  useEffect(() => {
    if (!configuredChainOptions.length) return;
    setFormData((prev) => {
      const allowedValues = new Set(configuredChainOptions.map((item) => item.value));
      const nextChains = prev.chains.filter((chain) => allowedValues.has(chain));
      const fallbackChain = configuredChainOptions[0]?.value || 'ethereum';
      const normalizedChains = nextChains.length > 0 ? nextChains : [fallbackChain];
      const chainAllocations = buildChainAllocations(normalizedChains, prev.chainAllocations, prev.tokenSupply);
      const chainsChanged =
        normalizedChains.length !== prev.chains.length ||
        normalizedChains.some((chain, index) => prev.chains[index] !== chain);
      const allocationsChanged =
        chainAllocations.length !== prev.chainAllocations.length ||
        chainAllocations.some((item, index) => (
          prev.chainAllocations[index]?.chain !== item.chain ||
          prev.chainAllocations[index]?.supply !== item.supply
        ));

      if (!chainsChanged && !allocationsChanged) {
        return prev;
      }

      return {
        ...prev,
        chains: normalizedChains,
        chainAllocations,
      };
    });
  }, [configuredChainOptions]);

  const getStepFieldOrder = (stepId: number) =>
    (assetAttributeConfig.steps.find((item) => item.id === stepId)?.fields || [])
      .map((field) => field.id)
      .filter((fieldId) => getResolvedFieldConfig(stepId, fieldId)?.enabled !== false);

  const handleAssetAllocationFileUpload = (index: number, files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];
    if (!allowedTypes.includes(file.type)) {
      toast.error('仅支持上传 PDF、Word 或 Excel 文件');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      toast.error('文件超过 50MB 限制');
      return;
    }
    updateAssetAllocationFile(index, {
      id: `aa_file_${Date.now()}_${index}`,
      type: 'supporting_document',
      name: file.name,
      size: file.size,
      file,
    });
  };

  const renderAssetAllocationSection = () => {
    if (!isFieldEnabled('assetAllocation')) return null;
    return (
      <div className="space-y-3 lg:col-span-2">
        <div className="space-y-2">
          <Label className="text-sm font-medium text-gray-900">{getResolvedFieldConfig(2, 'assetAllocation')?.label || '资产配置明细'}</Label>
          <p className="text-xs text-gray-500">这份配置会同步展示到投资者门户产品详情和管理后台审核详情。每个配置项需上传对应的支持文件（如资产证明、估值报告等）。</p>
        </div>
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <Label className="text-sm font-medium text-gray-900">{getResolvedFieldConfig(2, 'assetAllocation')?.label || '资产配置明细'}</Label>
              <p className="mt-1 text-xs text-gray-500">按底层资产拆分配置，前后端会展示同一组数据。每项需上传支持文件。</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addAssetAllocationItem}>
              <Plus className="mr-1 h-4 w-4" />
              新增配置
            </Button>
          </div>
          <div className="space-y-4">
            {formData.assetAllocation.map((item, index) => (
              <div key={`${index}-${item.category}`} className="rounded-lg border border-emerald-100 bg-white p-4">
                <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_140px_40px]">
                  <Input
                    placeholder="配置名称，例如：亚太主权短债"
                    value={item.category}
                    onChange={(e) => updateAssetAllocationItem(index, 'category', e.target.value)}
                    className="h-12"
                  />
                  <Input
                    placeholder="%"
                    type="number"
                    value={item.percentage}
                    onChange={(e) => updateAssetAllocationItem(index, 'percentage', e.target.value)}
                    className="h-12"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeAssetAllocationItem(index)}
                    className="h-12 w-12 text-red-500 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="mt-3">
                  <Label className="text-xs text-gray-600 mb-1.5 block">支持文件</Label>
                  {item.supportingFile ? (
                    <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-emerald-800">{item.supportingFile.name}</p>
                        <p className="text-xs text-emerald-700">{formatFileSize(item.supportingFile.size)}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <label className="cursor-pointer">
                          <Button variant="ghost" size="sm" className="text-emerald-700">替换</Button>
                          <input
                            type="file"
                            className="hidden"
                            accept=".pdf,.doc,.docx,.xls,.xlsx"
                            onChange={(e) => handleAssetAllocationFileUpload(index, e.target.files)}
                          />
                        </label>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-500 hover:bg-red-50"
                          onClick={() => updateAssetAllocationFile(index, undefined)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <label className="flex h-16 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-emerald-300 bg-emerald-50/40 text-sm text-emerald-700 transition-colors hover:bg-emerald-50">
                      <Upload className="mr-2 h-4 w-4" />
                      上传支持文件（资产证明/估值报告等）
                      <input
                        type="file"
                        className="hidden"
                        accept=".pdf,.doc,.docx,.xls,.xlsx"
                        onChange={(e) => handleAssetAllocationFileUpload(index, e.target.files)}
                      />
                    </label>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderSpecificFieldsSection = () => {
    if (!isFieldEnabled('assetSpecificFields') || !currentAssetConfig || currentAssetConfig.specificFields.filter((field) => field.enabled).length === 0) {
      return null;
    }
    return (
      <div className="border-t pt-6 mt-6">
        <h3 className="font-medium text-gray-900 mb-4">{currentAssetConfig.label} 特有信息</h3>
        <div className="space-y-4">
          {currentAssetConfig.specificFields.filter((field) => field.enabled).map((field) => (
            <div key={field.name} className="space-y-2">
              <Label htmlFor={field.name}>{field.label} {field.required && <span className="text-red-500">*</span>}</Label>
              {field.type === 'textarea' ? (
                <textarea
                  id={field.name}
                  placeholder={field.placeholder}
                  className="w-full h-24 px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent resize-none"
                  value={formData.specificFields[field.name] || ''}
                  onChange={(e) => updateSpecificField(field.name, e.target.value)}
                />
              ) : (
                <Input
                  id={field.name}
                  type={field.type}
                  placeholder={field.placeholder}
                  className="h-12"
                  value={formData.specificFields[field.name] || ''}
                  onChange={(e) => updateSpecificField(field.name, e.target.value)}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderCurrencySelectionField = () => {
    if (!isFieldEnabled('currency')) return null;
    if (getResolvedFieldConfig(3, 'currency')?.enumDisplay !== 'cards' || getResolvedFieldConfig(3, 'currency')?.selectionMode !== 'multiple') {
      return renderConfiguredScalarField({
        stepId: 3,
        fieldId: 'currency',
        value: formData.currency,
        onChange: (value) => updateFormData('currency', value),
      });
    }
    return (
      <div className="space-y-2">
        <div className="space-y-1">
          <Label>{getResolvedFieldConfig(3, 'currency')?.label || '计价货币'} {isFieldRequired('currency') && <span className="text-red-500">*</span>}</Label>
          <p className="text-xs text-gray-500">可多选，投资者门户会展示该资产支持使用哪些货币申购。</p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {configuredCurrencyOptions.map((currency) => (
            <button
              type="button"
              key={currency.value}
              onClick={() => updateSupportedCurrencies(currency.value)}
              className={cn(
                'p-3 rounded-xl border-2 text-center transition-all hover:border-emerald-300',
                formData.supportedCurrencies.includes(currency.value) ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 bg-white',
              )}
            >
              {formData.supportedCurrencies.includes(currency.value) && (
                <div className="mb-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500">
                  <CheckCircle className="h-3 w-3 text-white" />
                </div>
              )}
              <p className="font-bold text-gray-900">{currency.label}</p>
              <p className="text-xs text-gray-500 mt-1">{currency.desc}</p>
            </button>
          ))}
        </div>
        <p className="text-sm text-gray-500">
          已选择：{formData.supportedCurrencies.length ? formData.supportedCurrencies.join('、') : '-'}
        </p>
      </div>
    );
  };

  const renderChainSelectionField = () => {
    if (!getResolvedFieldConfig(3, 'chains')?.enabled) return null;

    return (
      <div className="space-y-3 lg:col-span-2">
        <div className="flex items-center gap-2">
          <Label>{getResolvedFieldConfig(3, 'chains')?.label || '部署链'} {isFieldRequired('chains') && <span className="text-red-500">*</span>}</Label>
          <span className="text-xs text-gray-500">（可多选）</span>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {configuredChainOptions.map((chain) => (
            <button
              type="button"
              key={chain.value}
              onClick={() => toggleChain(chain.value)}
              className={cn(
                'relative rounded-xl border-2 p-4 text-center transition-all hover:border-emerald-300',
                formData.chains.includes(chain.value) ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 bg-white',
              )}
            >
              {formData.chains.includes(chain.value) && (
                <div className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500">
                  <CheckCircle className="h-3 w-3 text-white" />
                </div>
              )}
              <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 font-bold text-gray-700">
                {chain.value === 'starrysea' ? 'STR' : chain.value === 'bitcoin' ? 'BTC' : chain.label.substring(0, 3).toUpperCase()}
              </div>
              <p className="text-sm font-medium text-gray-900">{chain.label}</p>
            </button>
          ))}
        </div>
        <p className="text-sm text-gray-500">
          已选择：{formData.chains.map((chain) => chainLabelMap.get(chain) || chain).join('、')}
        </p>
      </div>
    );
  };

  const renderChainAllocationSection = () => {
    if (!getResolvedFieldConfig(3, 'chainAllocationSummary')?.enabled) return null;

    return (
      <div className="space-y-3 lg:col-span-2">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">{getResolvedFieldConfig(3, 'chainAllocationSummary')?.label || '分链发行量配置'}</p>
              <p className="mt-1 text-xs text-slate-500">
                {hasMultiChainAllocation
                  ? '多链部署时，需要为每条链分别配置发行量，且合计必须等于代币发行总量。'
                  : '当前为单链部署，系统将自动以代币发行总量作为该链发行量。'}
              </p>
            </div>
            <Badge className={chainAllocationMismatch ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}>
              {hasMultiChainAllocation ? `已分配 ${chainAllocationTotal} / ${tokenSupplyValue || 0}` : `单链自动分配 ${formData.tokenSupply || '0'}`}
            </Badge>
          </div>

          <div className="mt-4 space-y-3">
            {formData.chainAllocations.map((item) => {
              const chainLabel = chainLabelMap.get(item.chain) || item.chain;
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
                      value={hasMultiChainAllocation ? item.supply : formData.tokenSupply}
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
            <p className="mt-3 text-sm text-rose-600">
              分链发行量合计需等于代币发行总量，请调整后再提交。
            </p>
          ) : null}
        </div>
      </div>
    );
  };

  const renderServiceProviderSelectionSection = () => {
    if (!isFieldEnabled('selectedServiceProviders')) return null;
    const roleSelections = assetAttributeConfig.steps.find((item) => item.id === 5)?.meta?.roleSelections || [];
    return (
      <div className="space-y-4 border-t pt-6">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-muted-foreground" />
          <Label className="text-base font-medium">{getResolvedFieldConfig(5, 'selectedServiceProviders')?.label || '可参与中介机构角色'}</Label>
          <Badge className="ml-1 bg-blue-100 text-blue-700">可多选</Badge>
          {Object.keys(formData.primaryServiceProviderIdsByType).length > 0 && (
            <Badge className="bg-amber-100 text-amber-700">
              各角色主服务机构：{Object.keys(formData.primaryServiceProviderIdsByType).length} 个角色
            </Badge>
          )}
        </div>
        <p className="text-xs text-gray-500">这里展示的是管理后台已启用的中介机构角色。符合角色的机构将在其「中介门户」中看到本项目并收到发行方指派任务；其中基金秘书负责法定申报、会议归档、NAV / 年化收益维护，持牌券商额外负责 RWA 代币化、募资钱包、白名单与投资者沟通等运营事项。</p>
        {roleSelections.length > 0 && (
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {roleSelections.map((role: ServiceRoleSelection) => (
              <button
                key={role.role}
                type="button"
                className={cn(
                  'rounded-xl border p-3 text-left transition-all',
                  role.enabled ? 'border-emerald-200 bg-emerald-50/60 hover:border-emerald-300' : 'border-slate-200 bg-slate-50 opacity-60',
                )}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-900">{role.label}</p>
                  <Badge className={role.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}>
                    {role.enabled ? '可参与' : '不可参与'}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">{role.description}</p>
                {!!role.taskItems?.length && (
                  <div className="mt-3 rounded-lg border border-white/60 bg-white/70 p-2">
                    <p className="text-[11px] font-medium text-slate-600">首发协作内容</p>
                    <ul className="mt-1 space-y-1">
                      {role.taskItems.map((task) => (
                        <li key={task} className="flex items-start gap-2 text-[11px] text-slate-500">
                          <span className="mt-1 h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          <span>{task}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
        {(() => {
          const allTypes: { key: string; label: string; desc: string; emoji: string; accent: string }[] = [
            { key: 'law_firm', label: '律师事务所', desc: '出具法律意见书 / 合规咨询', emoji: '⚖️', accent: 'blue' },
            { key: 'accounting_firm', label: '会计师事务所', desc: '出具审计报告 / 财务鉴证', emoji: '📊', accent: 'amber' },
            { key: 'security_audit_firm', label: '技术审计机构', desc: '智能合约 / 系统安全审计', emoji: '🔒', accent: 'violet' },
            { key: 'fund_secretary', label: '基金秘书', desc: '法定申报 / 会议归档 / NAV与收益维护', emoji: '🗂️', accent: 'cyan' },
            { key: 'licensed_entity', label: '持牌券商', desc: '募资钱包 · 白名单 · 投资者沟通', emoji: '🏛️', accent: 'emerald' },
          ];
          const accentMap: Record<string, { ring: string; bg: string; text: string; chip: string }> = {
            blue: { ring: 'ring-blue-500 border-blue-400', bg: 'from-blue-50 to-white', text: 'text-blue-700', chip: 'bg-blue-100 text-blue-700' },
            amber: { ring: 'ring-amber-500 border-amber-400', bg: 'from-amber-50 to-white', text: 'text-amber-700', chip: 'bg-amber-100 text-amber-700' },
            violet: { ring: 'ring-violet-500 border-violet-400', bg: 'from-violet-50 to-white', text: 'text-violet-700', chip: 'bg-violet-100 text-violet-700' },
            cyan: { ring: 'ring-cyan-500 border-cyan-400', bg: 'from-cyan-50 to-white', text: 'text-cyan-700', chip: 'bg-cyan-100 text-cyan-700' },
            emerald: { ring: 'ring-emerald-500 border-emerald-400', bg: 'from-emerald-50 to-white', text: 'text-emerald-700', chip: 'bg-emerald-100 text-emerald-700' },
          };
          return (
            <div className="space-y-4">
              {allTypes.map(t => {
                const candidates = getAllApprovedIntermediaries().filter(i => i.type === t.key);
                const ac = accentMap[t.accent];
                const selectedInType = formData.selectedServiceProviders.filter(p => p.type === t.key).length;
                return (
                  <div key={t.key} className="rounded-2xl border-2 border-gray-100 bg-white p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xl leading-none">{t.emoji}</span>
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{t.label}</p>
                          <p className="text-[11px] text-gray-500">{t.desc}</p>
                        </div>
                        {t.key === 'licensed_entity' && (
                          <Badge className="bg-emerald-100 text-emerald-700 text-[10px] ml-1">特殊 · 券商运营</Badge>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-gray-400">{candidates.length} 家已审核</p>
                        {selectedInType > 0 && <p className="text-[11px] text-emerald-600 font-medium">已选 {selectedInType}</p>}
                      </div>
                    </div>
                    {candidates.length === 0 ? (
                      <div className="rounded-lg bg-gray-50 border border-dashed border-gray-200 p-4 text-center">
                        <p className="text-xs text-gray-400">暂无已审核的{t.label}，请先到「中介管理」注册</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {candidates.map(org => {
                          const active = formData.selectedServiceProviders.some(p => p.id === org.id);
                          const selectedProvider = formData.selectedServiceProviders.find(p => p.id === org.id);
                          return (
                            <div
                              key={org.id}
                              className={cn(
                                'rounded-xl border-2 p-3 transition-all bg-gradient-to-br',
                                active ? `${ac.ring} ${ac.bg} shadow-sm ring-1` : 'border-gray-200 from-white to-white hover:border-gray-300 hover:shadow-sm',
                              )}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  if (active) {
                                    const nextProviders = formData.selectedServiceProviders.filter(p => p.id !== org.id);
                                    const synced = syncPrimaryServiceProvider(nextProviders);
                                    updateFormData('selectedServiceProviders', synced.providers);
                                    updateFormData('primaryServiceProviderIdsByType', synced.primaryServiceProviderIdsByType);
                                    updateFormData('primaryServiceProviderId', synced.primaryServiceProviderId);
                                  } else {
                                    const nextProviders = [
                                      ...formData.selectedServiceProviders,
                                      {
                                        id: org.id,
                                        name: org.name,
                                        type: org.type,
                                        licenseNumber: org.licenseNumber,
                                        contactPerson: org.contactPerson,
                                        contactEmail: org.contactEmail,
                                        agreement: null,
                                        isPrimary: formData.selectedServiceProviders.length === 0,
                                      },
                                    ];
                                    const synced = syncPrimaryServiceProvider(nextProviders);
                                    updateFormData('selectedServiceProviders', synced.providers);
                                    updateFormData('primaryServiceProviderIdsByType', synced.primaryServiceProviderIdsByType);
                                    updateFormData('primaryServiceProviderId', synced.primaryServiceProviderId);
                                  }
                                }}
                                className="group relative w-full text-left"
                              >
                                {active && (
                                  <span className={cn('absolute top-0 right-0 h-5 w-5 rounded-full flex items-center justify-center', ac.chip)}>
                                    <Check className="h-3 w-3" />
                                  </span>
                                )}
                                <div className="flex items-start gap-2.5">
                                  <div className={cn('h-8 w-8 shrink-0 rounded-lg flex items-center justify-center text-base', active ? ac.chip : 'bg-gray-100 text-gray-500')}>
                                    {t.emoji}
                                  </div>
                                  <div className="min-w-0 flex-1 pr-6">
                                    <div className="flex items-center gap-2">
                                      <p className={cn('text-sm font-medium truncate', active ? ac.text : 'text-gray-900')}>{org.name}</p>
                                      {selectedProvider?.isPrimary && (
                                        <Badge className="bg-amber-100 text-amber-700 text-[10px]">角色主服务机构</Badge>
                                      )}
                                    </div>
                                    {org.licenseNumber && (
                                      <p className="text-[10px] text-gray-500 mt-0.5 truncate">牌照 {org.licenseNumber}</p>
                                    )}
                                    <div className="flex items-center gap-1.5 mt-1 text-[10px] text-gray-400">
                                      <span className="truncate">{org.contactPerson}</span>
                                      <span>·</span>
                                      <span className="truncate">{org.contactEmail}</span>
                                    </div>
                                  </div>
                                </div>
                              </button>
                              {active && (
                                <div className="mt-3 rounded-lg border border-white/80 bg-white/85 p-3">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex-1">
                                      <p className="text-sm font-medium text-gray-900">立即上传委托书 / 合作协议</p>
                                      <p className="mt-1 text-[11px] text-gray-500">选择该机构后，直接补齐与发行方签署的合作文件，避免后续集中回填。</p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                      <Badge className={cn('text-[10px]', ac.chip)}>
                                        {selectedProvider?.agreement ? '已上传' : '待上传'}
                                      </Badge>
                                      <Button
                                        type="button"
                                        variant={selectedProvider?.isPrimary ? 'default' : 'outline'}
                                        size="sm"
                                        className={cn(
                                          'h-7 rounded-full px-3 text-xs',
                                          selectedProvider?.isPrimary ? 'bg-amber-500 text-white hover:bg-amber-600' : 'border-amber-300 text-amber-700 hover:bg-amber-50',
                                        )}
                                        onClick={() => setPrimaryServiceProvider(org.id)}
                                      >
                                        {selectedProvider?.isPrimary ? '当前角色主机构' : '设为该角色主机构'}
                                      </Button>
                                    </div>
                                  </div>
                                  {selectedProvider?.agreement ? (
                                    <div className="mt-3 flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                                      <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-emerald-800">{selectedProvider.agreement.name}</p>
                                        <p className="text-xs text-emerald-700">{formatFileSize(selectedProvider.agreement.size)}</p>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <label className="cursor-pointer">
                                          <Button variant="ghost" size="sm" className="text-emerald-700">替换</Button>
                                          <input
                                            type="file"
                                            className="hidden"
                                            accept=".pdf,.doc,.docx"
                                            onChange={(e) => handleAgreementUpload(org.id, e.target.files)}
                                          />
                                        </label>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="h-8 w-8 text-red-500 hover:bg-red-50"
                                          onClick={() => updateServiceProviderAgreement(org.id, null)}
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <label className="mt-3 flex h-16 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-emerald-300 bg-emerald-50/40 text-sm text-emerald-700 transition-colors hover:bg-emerald-50">
                                      <Upload className="mr-2 h-4 w-4" />
                                      上传委托书 / 合作协议
                                      <input
                                        type="file"
                                        className="hidden"
                                        accept=".pdf,.doc,.docx"
                                        onChange={(e) => handleAgreementUpload(org.id, e.target.files)}
                                      />
                                    </label>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })()}
      </div>
    );
  };

  const renderStep2Field = (fieldId: string) => {
    switch (fieldId) {
      case 'underlyingAsset':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'underlyingAsset',
          value: formData.underlyingAsset,
          onChange: (value) => updateFormData('underlyingAsset', value),
          className: 'lg:col-span-2',
        });
      case 'underlyingAssetJurisdiction':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'underlyingAssetJurisdiction',
          value: formData.underlyingAssetJurisdiction,
          onChange: (value) => updateFormData('underlyingAssetJurisdiction', value),
        });
      case 'totalValue':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'totalValue',
          value: formData.totalValue,
          onChange: (value) => updateFormData('totalValue', value),
        });
      case 'manager':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'manager',
          value: formData.manager,
          onChange: (value) => updateFormData('manager', value),
        });
      case 'managerLicense':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'managerLicense',
          value: formData.managerLicense,
          onChange: (value) => updateFormData('managerLicense', value),
        });
      case 'managerAum':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'managerAum',
          value: formData.managerAum,
          onChange: (value) => updateFormData('managerAum', value),
        });
      case 'managerEstablished':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'managerEstablished',
          value: formData.managerEstablished,
          onChange: (value) => updateFormData('managerEstablished', value),
        });
      case 'managerRating':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'managerRating',
          value: formData.managerRating,
          onChange: (value) => updateFormData('managerRating', value),
        });
      case 'custodian':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'custodian',
          value: formData.custodian,
          onChange: (value) => updateFormData('custodian', value),
        });
      case 'custodianLicense':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'custodianLicense',
          value: formData.custodianLicense,
          onChange: (value) => updateFormData('custodianLicense', value),
        });
      case 'custodianAssetSafeguard':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'custodianAssetSafeguard',
          value: formData.custodianAssetSafeguard,
          onChange: (value) => updateFormData('custodianAssetSafeguard', value),
          className: 'lg:col-span-2',
        });
      case 'auditor':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'auditor',
          value: formData.auditor,
          onChange: (value) => updateFormData('auditor', value),
        });
      case 'auditorReport':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'auditorReport',
          value: formData.auditorReport,
          onChange: (value) => updateFormData('auditorReport', value),
          className: 'lg:col-span-2',
        });
      case 'auditorLastAuditDate':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'auditorLastAuditDate',
          value: formData.auditorLastAuditDate,
          onChange: (value) => updateFormData('auditorLastAuditDate', value),
        });
      case 'assetAllocation':
        return renderAssetAllocationSection();
      case 'maturity':
        return renderConfiguredScalarField({
          stepId: 2,
          fieldId: 'maturity',
          value: formData.maturity,
          onChange: (value) => updateFormData('maturity', value),
          className: 'lg:col-span-2',
        });
      default:
        return null;
    }
  };

  const renderStep3Field = (fieldId: string) => {
    switch (fieldId) {
      case 'ticker':
        return renderConfiguredScalarField({
          stepId: 3,
          fieldId: 'ticker',
          value: formData.ticker,
          onChange: (value) => updateFormData('ticker', value.toUpperCase()),
        });
      case 'tokenSupply':
        return renderConfiguredScalarField({
          stepId: 3,
          fieldId: 'tokenSupply',
          value: formData.tokenSupply,
          onChange: (value) => updateFormData('tokenSupply', value),
        });
      case 'tokenUnitDescription':
        return renderConfiguredScalarField({
          stepId: 3,
          fieldId: 'tokenUnitDescription',
          value: formData.specificFields.tokenUnitDescription || '',
          onChange: (value) => updateSpecificField('tokenUnitDescription', value),
        });
      case 'currency':
        return renderCurrencySelectionField();
      case 'chains':
        return renderChainSelectionField();
      case 'chainAllocationSummary':
        return renderChainAllocationSection();
      case 'minSubscription':
        return renderConfiguredScalarField({
          stepId: 3,
          fieldId: 'minSubscription',
          value: formData.minSubscription,
          onChange: (value) => updateFormData('minSubscription', value),
        });
      case 'maxSubscription':
        return renderConfiguredScalarField({
          stepId: 3,
          fieldId: 'maxSubscription',
          value: formData.maxSubscription,
          onChange: (value) => updateFormData('maxSubscription', value),
        });
      case 'description':
        return renderConfiguredScalarField({
          stepId: 3,
          fieldId: 'description',
          value: formData.description,
          onChange: (value) => updateFormData('description', value),
          className: 'lg:col-span-2',
        });
      case 'selectedServiceProviders':
        return renderServiceProviderSelectionSection();
      default:
        return null;
    }
  };

  const complianceDisplay = useMemo(() => {
    const riskLabel =
      configuredRiskLevelOptions.find((level) => level.value === formData.riskLevel)?.label ||
      formData.riskLevel ||
      '未配置';

    const kycLabelMap: Record<string, string> = {
      L1: 'L1 · 基础（邮箱 + 手机）',
      L2: 'L2 · 标准（含身份证件）',
      L3: 'L3 · 增强（含资产证明）',
    };

    const investorTypeLabelMap: Record<string, string> = {
      accredited: '合格个人投资者',
      institutional: '合格机构投资者',
      retail: '普通投资者',
    };

    const riskToleranceLabelMap: Record<string, string> = {
      '1': 'R1 · 保守',
      '2': 'R2 · 稳健',
      '3': 'R3 · 平衡',
      '4': 'R4 · 成长',
      '5': 'R5 · 激进',
    };

    return {
      riskLabel,
      kycLabel: kycLabelMap[formData.kycLevel] || formData.kycLevel || '未配置',
      nationalityLabel:
        formData.nationalityList.length > 0
          ? `${formData.nationalityList.length} 个国家/地区：${formData.nationalityList.join('、')}`
          : '未配置',
      investorTypesLabel:
        formData.investorTypes.length > 0
          ? formData.investorTypes.map((type) => investorTypeLabelMap[type] || type).join('、')
          : '未配置',
      minRiskToleranceLabel:
        riskToleranceLabelMap[formData.minInvestorRiskTolerance] ||
        formData.minInvestorRiskTolerance ||
        '未配置',
    };
  }, [
    configuredRiskLevelOptions,
    formData.investorTypes,
    formData.kycLevel,
    formData.minInvestorRiskTolerance,
    formData.nationalityList,
    formData.riskLevel,
  ]);

  const handleSubmit = async () => {
    if (!currentAssetConfig) return;
    if (!formData.name.trim()) {
      toast.error('请填写资产名称');
      return;
    }
    if (!formData.ticker.trim()) {
      toast.error('请填写资产代码');
      return;
    }
    if (!formData.chains.length) {
      toast.error('请至少选择一条部署链');
      return;
    }
    if (hasMultiChainAllocation && chainAllocationMismatch) {
      toast.error('请先校准分链发行量', {
        description: '所有链的发行量合计必须等于代币发行总量。',
      });
      return;
    }
    if (!formData.selectedServiceProviders.length) {
      toast.error('请至少选择一家服务机构');
      return;
    }
    const syncedServiceProviderState = syncRolePrimaryServiceProviders(formData.selectedServiceProviders);
    const invalidPrimaryRole = syncedServiceProviderState.enabledServiceProviderTypes.find((providerType) => (
      syncedServiceProviderState.providers.filter((provider) => provider.type === providerType && provider.isPrimary).length !== 1
    ));
    if (invalidPrimaryRole) {
      toast.error(`${getRoleLabel(invalidPrimaryRole)}必须指定 1 家角色主服务机构`);
      return;
    }
    const missingAgreements = formData.selectedServiceProviders.filter((provider) => !provider.agreement);
    if (missingAgreements.length > 0) {
      toast.error('仍有服务机构未上传合作协议', {
        description: `请先补齐：${missingAgreements.map((provider) => provider.name).join('、')}`,
      });
      return;
    }
    
    setLoading(true);
    
    try {
      // 收集特有字段
      const specificData: Record<string, string> = {};
      currentAssetConfig.specificFields.filter((field) => field.enabled).forEach(field => {
        if (formData.specificFields[field.name]) {
          specificData[field.name] = formData.specificFields[field.name];
        }
      });
      if (formData.specificFields.tokenUnitDescription) {
        specificData.tokenUnitDescription = formData.specificFields.tokenUnitDescription;
      }
      specificData.chainAllocationSummary = formData.chainAllocations
        .map((item) => {
          const chainLabel = chainLabelMap.get(item.chain) || item.chain;
          const supply = formData.chains.length > 1 ? item.supply || '0' : formData.tokenSupply || '0';
          return `${chainLabel}：${supply} 份`;
        })
        .join('；');

      // 调用 createProduct 创建产品
      const selectedServiceProviders = syncedServiceProviderState.providers;
      const primaryServiceProviderIdsByType = syncedServiceProviderState.primaryServiceProviderIdsByType;
      const accountingProvider = selectedServiceProviders.find((provider) => provider.type === 'accounting_firm');
      const product = createProduct({
        name: formData.name,
        code: formData.ticker,
        ticker: formData.ticker,
        bannerImage: formData.bannerImage || undefined,
        issuerName: '当前发行方', // 实际应从登录状态获取
        issuerEmail: 'issuer@example.com', // 实际应从登录状态获取
        type: formData.assetType,
        totalValue: parseFloat(formData.totalValue) || 0,
        expectedReturn: 0,
        riskLevel: formData.riskLevel as 'low' | 'medium' | 'high',
        description: formData.description,
        underlyingAsset: formData.underlyingAsset,
        underlyingAssetJurisdiction: formData.underlyingAssetJurisdiction,
        chains: formData.chains,
        minSubscription: parseFloat(formData.minSubscription) || 100,
        maxSubscription: parseFloat(formData.maxSubscription) || 10000000,
        currency: formData.currency,
        supportedCurrencies: formData.supportedCurrencies.length ? formData.supportedCurrencies : [formData.currency || 'HKDR'],
        primaryServiceProviderId: syncedServiceProviderState.primaryServiceProviderId || undefined,
        primaryServiceProviderIdsByType,
        enabledServiceProviderTypes: syncedServiceProviderState.enabledServiceProviderTypes,
        maturity: formData.maturity,
        manager: formData.manager,
        auditor: accountingProvider?.name || formData.auditor,
        assetManagerProfile: {
          name: formData.manager,
          license: formData.managerLicense,
          aum: parseFloat(formData.managerAum) || undefined,
          established: formData.managerEstablished || undefined,
          rating: formData.managerRating || undefined,
        },
        custodianProfile: {
          name: formData.custodian,
          license: formData.custodianLicense || undefined,
          assetSafeguard: formData.custodianAssetSafeguard || undefined,
        },
        auditorProfile: {
          name: accountingProvider?.name || formData.auditor,
          report: formData.auditorReport || undefined,
          lastAuditDate: formData.auditorLastAuditDate || undefined,
        },
        assetAllocation: formData.assetAllocation
          .filter((item) => item.category.trim() && Number(item.percentage) > 0)
          .map((item) => ({
            category: item.category.trim(),
            percentage: Number(item.percentage),
            supportingFile: item.supportingFile
              ? { name: item.supportingFile.name, size: Number(item.supportingFile.size) }
              : undefined,
        })),
        specificFields: specificData,
        tokenSupply: parseFloat(formData.tokenSupply) || parseFloat(formData.totalValue) || 0,
        availableSubscriptionSupply: parseFloat(formData.tokenSupply) || parseFloat(formData.totalValue) || 0,
        serviceProviders: selectedServiceProviders.map((provider) => ({
          id: provider.id,
          name: provider.name,
          type: provider.type,
          licenseNumber: provider.licenseNumber,
          contactPerson: provider.contactPerson,
          contactEmail: provider.contactEmail,
          isPrimary: primaryServiceProviderIdsByType[provider.type as AssignableIntermediaryType] === provider.id,
          agreement: provider.agreement
            ? { name: provider.agreement.name, size: provider.agreement.size }
            : null,
        })),
        compliance: {
          kycLevel: formData.kycLevel,
          nationalityMode: formData.nationalityMode,
          nationalityList: formData.nationalityList,
          investorTypes: formData.investorTypes,
          minInvestorRiskTolerance: formData.minInvestorRiskTolerance,
          maxHoldingPerInvestor: parseFloat(formData.maxHoldingPerInvestor) || 0,
          maxInvestorCount: parseInt(formData.maxInvestorCount) || 0,
          blacklists: {
            aml: formData.enableAmlBlacklist,
            sanctions: formData.enableSanctionsBlacklist,
            custom: formData.customBlacklists.filter(Boolean),
          },
          extensions: formData.pluggableModules.filter(m => m.enabled).map(m => ({ id: m.id, name: m.name })),
        },
        licensedEntityWalletConfig: {
          managedByLicensedEntity: true,
          mintStatus: 'pending_wallet_setup',
          note: '管理后台审核通过后，由持牌券商在中介后台发起代币铸造并维护募资、备用金、铸造接收及运营钱包。',
          wallets: [],
        },
      });

      console.log('Product created:', product);

      // 按首发任务模板，向发行方选中的各中介角色自动派发首发任务（派到中介机构任务中心）
      const approvedIntermediaries = getAllApprovedIntermediaries();
      const selectedProviderIds = new Set(selectedServiceProviders.map((p) => p.id));
      const matchedTemplates = getEnabledIssuanceTaskTemplatesForAssetType(product.type);
      const todayStr = new Date().toISOString().split('T')[0];
      let dispatchedTaskCount = 0;
      const dispatchedRoleSet = new Set<string>();
      matchedTemplates.forEach((tpl) => {
        const matched = approvedIntermediaries.filter(
          (i) => selectedProviderIds.has(i.id) && i.type === tpl.intermediaryType,
        );
        matched.forEach((intermediary) => {
          const dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + tpl.dueDateOffsetDays);
          const dueDateStr = dueDate.toISOString().split('T')[0];
          const applied = applyIssuanceTemplateVariables(tpl, {
            projectName: product.name,
            issuerName: product.issuerName,
            dueDate: dueDateStr,
            currentDate: todayStr,
          });
          assignTaskAndNotify({
            productId: product.id,
            intermediary,
            taskType: applied.taskType,
            description: applied.description,
            dueDate: dueDateStr,
            assignedBy: '发行方首发提交',
            deliverables: applied.deliverables,
          });
          dispatchedTaskCount += 1;
          dispatchedRoleSet.add(tpl.intermediaryType);
        });
      });

      // 模拟提交
      await new Promise(resolve => setTimeout(resolve, 1500));
      toast.success('RWA 资产发行申请已提交', {
        description: dispatchedTaskCount > 0
          ? `资产资料已提交，并已自动派发 ${dispatchedTaskCount} 项首发任务到 ${dispatchedRoleSet.size} 家参与中介机构任务中心。`
          : '资产资料和服务机构清单已提交；后续运营任务由持牌券商后台统一指派。',
      });
      router.push('/issuer/assets');
    } catch (error) {
      console.error('Failed to create product:', error);
      toast.error('创建产品失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/issuer/assets">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">发行新资产</h1>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <p className="text-gray-500">创建并配置您的 RWA 资产</p>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            {steps.map((s, index) => (
              <div key={s.num} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div className={cn(
                    'w-12 h-12 rounded-full flex items-center justify-center text-lg font-medium transition-all',
                    step >= s.num 
                      ? 'bg-emerald-600 text-white' 
                      : 'bg-gray-200 text-gray-500'
                  )}>
                    {step > s.num ? <CheckCircle2 className="h-6 w-6" /> : <s.icon className="h-5 w-5" />}
                  </div>
                  <span className={cn(
                    'mt-2 text-sm font-medium',
                    step >= s.num ? 'text-emerald-600' : 'text-gray-400'
                  )}>
                    {s.title}
                  </span>
                </div>
                {index < steps.length - 1 && (
                  <div className={cn(
                    'w-16 lg:w-24 h-1 mx-2 rounded',
                    step > s.num ? 'bg-emerald-600' : 'bg-gray-200'
                  )} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Form Content */}
        <Card className="border border-gray-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              <span>{activeStepConfig?.title || '发行新资产'}</span>
              {[1, 2, 3, 6].includes(step) ? <PhaseGoalBadge>一期</PhaseGoalBadge> : null}
            </CardTitle>
            <CardDescription>
              {step === 4
                ? '查看平台预设的投资者准入与黑名单规则，并补充本项目的持仓/申购限制。'
                : activeStepConfig?.description || '请按流程完成本次RWA资产发行申请'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <React.Fragment key="step-wrapper">
            {/* Step 1: Asset Type Selection */}
            {step === 1 && (
              <>
                {/* Asset Type Grid */}
                {isFieldEnabled('assetType') && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {assetTypes.map((type) => {
                    const Icon = type.icon;
                    return (
                      <button
                        key={type.value}
                        onClick={() => updateFormData('assetType', type.value)}
                        className={cn(
                          'p-4 rounded-xl border-2 text-left transition-all hover:border-emerald-300',
                          formData.assetType === type.value
                            ? 'border-emerald-500 bg-emerald-50'
                            : 'border-gray-200 bg-white'
                        )}
                      >
                        <div className={cn('h-10 w-10 rounded-lg flex items-center justify-center mb-3', type.color)}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <p className="font-medium text-gray-900 text-sm">{type.label}</p>
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2">{type.desc}</p>
                      </button>
                    );
                  })}
                </div>
                )}

                {/* Asset Name */}
                {isFieldEnabled('name') && (
                  renderConfiguredScalarField({
                    stepId: 1,
                    fieldId: 'name',
                    value: formData.name,
                    onChange: (value) => updateFormData('name', value),
                  })
                )}

                {/* Other Step 1 Fields (except assetType and name which are handled above) */}
                {getStepFieldOrder(1)
                  .filter((fieldId) => fieldId !== 'assetType' && fieldId !== 'name')
                  .map((fieldId) => (
                    <div key={fieldId}>
                      {renderConfiguredScalarField({
                        stepId: 1,
                        fieldId,
                        value: (formData as Record<string, any>)[fieldId] ?? '',
                        onChange: (value) => updateFormData(fieldId as keyof AssetFormData, value),
                      })}
                    </div>
                  ))}

              </>
            )}

            {/* Step 2: Underlying Asset */}
            {step === 2 && (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">底层资产基础信息</p>
                    <PhaseGoalBadge>一期</PhaseGoalBadge>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">这里填写的是资产本体，不包含代币发行参数。</p>
                </div>

                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {getStepFieldOrder(2).filter((fieldId) => fieldId !== 'assetSpecificFields').map((fieldId) => {
                    const colSpanFields = ['underlyingAsset', 'auditor', 'assetAllocation', 'maturity'];
                    return (
                      <div key={fieldId} className={colSpanFields.includes(fieldId) ? 'lg:col-span-2' : ''}>
                        {renderStep2Field(fieldId)}
                      </div>
                    );
                  })}
                </div>

                {renderSpecificFieldsSection()}
              </>
            )}

            {/* Step 3: Token Terms */}
            {step === 3 && (
              <>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">代币与发行参数</p>
                    <PhaseGoalBadge>一期</PhaseGoalBadge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">这里填写的是投资者在门户中会直接看到的发行参数。</p>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {getStepFieldOrder(3).map((fieldId) => (
                      <div key={fieldId}>{renderStep3Field(fieldId)}</div>
                    ))}
                </div>
              </>
            )}


            {/* Step 4: Compliance Configuration */}
            {step === 4 && (
              <>
                {(() => {
                const step4Meta = assetAttributeConfig.steps.find((s: { id: number }) => s.id === 4)?.meta;
                const complianceModulesFromConfig = step4Meta?.complianceModules || [];
                if (complianceModulesFromConfig.length === 0) {
                  return <p className="text-sm text-gray-500">未配置合规模块</p>;
                }
                const MODULE_ICON_MAP: Record<string, React.ReactNode> = {
                  Users: <Users className="h-5 w-5" />,
                  ShieldCheck: <ShieldCheck className="h-5 w-5" />,
                  AlertTriangle: <AlertTriangle className="h-5 w-5" />,
                  TrendingUp: <TrendingUp className="h-5 w-5" />,
                  Calculator: <Calculator className="h-5 w-5" />,
                  Globe: <Globe className="h-5 w-5" />,
                  Shield: <Shield className="h-5 w-5" />,
                  Lock: <Lock className="h-5 w-5" />,
                  FileText: <FileText className="h-5 w-5" />,
                  Building2: <Building2 className="h-5 w-5" />,
                };
                const defaultIcon = <ShieldCheck className="h-5 w-5" />;
                const MODULE_STYLES: Record<string, { gradient: string; iconBg: string; iconColor: string; border: string; badge: string; shadow: string }> = {
                  module_a: { gradient: 'from-blue-50/50', iconBg: 'bg-blue-100', iconColor: 'text-blue-600', border: 'border-blue-200', badge: 'bg-blue-100 text-blue-700', shadow: 'shadow-blue-200/30' },
                  module_b: { gradient: 'from-amber-50/50', iconBg: 'bg-amber-100', iconColor: 'text-amber-600', border: 'border-amber-200', badge: 'bg-amber-100 text-amber-700', shadow: 'shadow-amber-200/30' },
                  module_c: { gradient: 'from-rose-50/50', iconBg: 'bg-rose-100', iconColor: 'text-rose-600', border: 'border-rose-200', badge: 'bg-rose-100 text-rose-700', shadow: 'shadow-rose-200/30' },
                };
                const getModuleStyle = (id: string) => MODULE_STYLES[id] || { gradient: 'from-slate-50/50', iconBg: 'bg-slate-100', iconColor: 'text-slate-600', border: 'border-slate-200', badge: 'bg-slate-100 text-slate-700', shadow: 'shadow-slate-200/30' };
                const step4Fields = assetAttributeConfig.steps.find((s: { id: number }) => s.id === 4)?.fields || [];
                const formDataAny = formData as unknown as Record<string, unknown>;

                // 完成度统计
                const configuredCount = complianceModulesFromConfig.filter((m: ComplianceModuleConfig) => {
                  if (m.displayMode === 'readonly') return true;
                  const fields = step4Fields.filter((f: IssuanceStepFieldConfig) => m.fieldIds.includes(f.id));
                  return fields.every((f: IssuanceStepFieldConfig) => {
                    if (f.issuerReadOnly) return true;
                    const formMap: Record<string, string> = {
                      kycLevel: formData.kycLevel,
                      investorTypes: formData.investorTypes.length > 0 ? 'set' : '',
                      minInvestorRiskTolerance: formData.minInvestorRiskTolerance,
                      nationalityList: formData.nationalityList.length > 0 ? 'set' : '',
                      complianceMinSubscription: formData.minSubscription,
                      complianceMaxSubscription: formData.maxSubscription,
                      complianceMaxHoldingPerInvestor: formData.maxHoldingPerInvestor,
                      complianceMaxInvestorCount: formData.maxInvestorCount,
                    };
                    const mapped = formMap[f.id];
                    return mapped !== undefined && mapped !== '' && mapped !== '0';
                  });
                }).length;

                const overviewBar = (
                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-gradient-to-r from-slate-50 to-white p-4 mb-2">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-emerald-100">
                        <ShieldCheck className="w-5 h-5 text-emerald-600" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-800">合规模块配置状态</p>
                        <p className="text-xs text-slate-500">共 {complianceModulesFromConfig.length} 个模块，{configuredCount} 个已配置完成</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {complianceModulesFromConfig.map((m: ComplianceModuleConfig, idx: number) => {
                        const isReadonly = m.displayMode === 'readonly';
                        const fields = step4Fields.filter((f: IssuanceStepFieldConfig) => m.fieldIds.includes(f.id));
                        const configured = isReadonly || fields.every((f: IssuanceStepFieldConfig) => {
                          if (f.issuerReadOnly) return true;
                          const formMap: Record<string, string> = {
                            kycLevel: formData.kycLevel,
                            investorTypes: formData.investorTypes.length > 0 ? 'set' : '',
                            minInvestorRiskTolerance: formData.minInvestorRiskTolerance,
                            nationalityList: formData.nationalityList.length > 0 ? 'set' : '',
                            complianceMinSubscription: formData.minSubscription,
                            complianceMaxSubscription: formData.maxSubscription,
                            complianceMaxHoldingPerInvestor: formData.maxHoldingPerInvestor,
                            complianceMaxInvestorCount: formData.maxInvestorCount,
                          };
                          const mapped = formMap[f.id];
                          return mapped !== undefined && mapped !== '' && mapped !== '0';
                        });
                        return (
                          <div key={m.id} className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium"
                            style={{ backgroundColor: configured ? '#ecfdf5' : '#fef3c7', color: configured ? '#047857' : '#b45309' }}>
                            {configured ? <CheckCircle2 className="w-3.5 h-3.5" /> : <div className="w-3.5 h-3.5 rounded-full border-2 border-amber-500" />}
                            <span>{m.title.length > 6 ? m.title.slice(0, 6) + '…' : m.title}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );

                return [overviewBar, ...complianceModulesFromConfig.map((module: ComplianceModuleConfig) => {
                  const isReadonly = module.displayMode === 'readonly';
                  const moduleFields = step4Fields.filter((f: IssuanceStepFieldConfig) => module.fieldIds.includes(f.id));
                  const mc = getModuleStyle(module.id);

                  return (
                    <div key={module.id} className={cn(
                      'rounded-2xl border-2 overflow-hidden shadow-sm',
                      mc.border,
                    )}>
                      <div className={cn(
                        "border-b border-slate-100 px-5 py-4",
                        `bg-gradient-to-r ${mc.gradient} to-transparent`,
                      )}>
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            'w-9 h-9 rounded-lg flex items-center justify-center',
                            mc.iconBg, mc.iconColor,
                          )}>
                            {MODULE_ICON_MAP[module.iconKey] || defaultIcon}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-base font-semibold text-gray-900">{module.title}</p>
                            <p className="text-xs text-gray-500 mt-0.5">{module.description}</p>
                          </div>
                          <Badge className={cn('shrink-0', isReadonly ? 'bg-slate-100 text-slate-700' : mc.badge)}>
                            {isReadonly ? '只读展示' : '可配置'}
                          </Badge>
                        </div>
                      </div>
                      <div className="p-5 space-y-4">

                      {moduleFields.length === 0 && (
                        <p className="text-sm text-gray-400 italic">该模块暂无配置字段</p>
                      )}

                      {isReadonly ? (
                        <div className="grid gap-3 md:grid-cols-2">
                          {moduleFields.map((field: IssuanceStepFieldConfig) => {
                            const fieldConfig = getResolvedFieldConfig(4, field.id);
                            return (
                              <div key={field.id} className="rounded-xl border border-emerald-100 bg-white/80 p-4">
                                <p className="text-xs font-medium text-gray-500">{fieldConfig?.label || field.label}</p>
                                {field.id === 'blacklists' ? (
                                  <div className="mt-3 space-y-3">
                                    <div className="grid grid-cols-2 gap-2">
                                      <div className={cn(
                                        "flex items-center justify-between p-3 rounded-lg border",
                                        formData.enableAmlBlacklist ? "border-emerald-200 bg-emerald-50/50" : "border-gray-200 bg-gray-50/50"
                                      )}>
                                        <div className="flex items-center gap-2">
                                          <div className={cn("w-2 h-2 rounded-full", formData.enableAmlBlacklist ? "bg-emerald-500" : "bg-gray-300")} />
                                          <span className="text-sm font-medium text-gray-900">AML 反洗钱筛查</span>
                                        </div>
                                        <Badge className={formData.enableAmlBlacklist ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"}>
                                          {formData.enableAmlBlacklist ? '已启用' : '未启用'}
                                        </Badge>
                                      </div>
                                      <div className={cn(
                                        "flex items-center justify-between p-3 rounded-lg border",
                                        formData.enableSanctionsBlacklist ? "border-emerald-200 bg-emerald-50/50" : "border-gray-200 bg-gray-50/50"
                                      )}>
                                        <div className="flex items-center gap-2">
                                          <div className={cn("w-2 h-2 rounded-full", formData.enableSanctionsBlacklist ? "bg-emerald-500" : "bg-gray-300")} />
                                          <span className="text-sm font-medium text-gray-900">OFAC 制裁名单筛查</span>
                                        </div>
                                        <Badge className={formData.enableSanctionsBlacklist ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"}>
                                          {formData.enableSanctionsBlacklist ? '已启用' : '未启用'}
                                        </Badge>
                                      </div>
                                    </div>
                                    {formData.customBlacklists.length > 0 && (
                                      <div>
                                        <p className="text-xs font-medium text-gray-500 mb-1.5">自定义黑名单（{formData.customBlacklists.length} 项）</p>
                                        <div className="space-y-0.5">
                                          {formData.customBlacklists.map((item, idx) => (
                                            <div key={idx} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-100 bg-gray-50 text-sm text-gray-700">
                                              <div className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                                              {item}
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <p className="mt-2 text-sm font-medium text-gray-900">
                                    {formDataAny[field.id] as string || fieldConfig?.defaultValue || '-'}
                                  </p>
                                )}
                                {field.issuerReadOnly && (
                                  <p className="mt-1 text-[10px] text-rose-500">系统预设，发行方不可修改</p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="space-y-5">
                          {moduleFields.map((field: IssuanceStepFieldConfig) => {
                            const fieldConfig = getResolvedFieldConfig(4, field.id);
                            const isIssuerReadOnly = field.issuerReadOnly;

                            if (!isFieldEnabled(field.id)) return null;

                            // Map the config field ID to formData key
                            const formDataKeyMap: Record<string, keyof AssetFormData> = {
                              riskLevel: 'riskLevel',
                              kycLevel: 'kycLevel',
                              nationalityList: 'nationalityList',
                              investorTypes: 'investorTypes',
                              minInvestorRiskTolerance: 'minInvestorRiskTolerance',
                              complianceMinSubscription: 'minSubscription',
                              complianceMaxSubscription: 'maxSubscription',
                              complianceMaxHoldingPerInvestor: 'maxHoldingPerInvestor',
                              complianceMaxInvestorCount: 'maxInvestorCount',
                            };
                            const mappedKey = formDataKeyMap[field.id];

                            // holdingLimits 作为段内标题展示
                            if (field.id === 'holdingLimits') {
                              return (
                                <div key={field.id} className="col-span-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                                  <p className="text-sm font-semibold text-gray-900">{fieldConfig?.label || field.label}</p>
                                  {fieldConfig?.description && (
                                    <p className="mt-1 text-xs text-gray-500">{fieldConfig.description}</p>
                                  )}
                                </div>
                              );
                            }

                            if (isIssuerReadOnly) {
                              return (
                                <div key={field.id} className="space-y-1.5">
                                  <Label className="text-xs text-gray-600">
                                    {fieldConfig?.label || field.label}{fieldConfig?.unit ? ` (${fieldConfig.unit})` : formData.currency ? ` (${formData.currency})` : ''}
                                  </Label>
                                  <Input
                                    value={mappedKey ? String(formData[mappedKey] ?? '') : (formDataAny[field.id] as string || '')}
                                    disabled
                                    className="bg-slate-100 cursor-not-allowed"
                                  />
                                  <p className="text-[10px] text-rose-500">系统预设，不可编辑</p>
                                </div>
                              );
                            }

                            // mapped 字段使用 renderConfiguredScalarField 支持 select/textarea/currency 等类型
                            if (mappedKey) {
                              const rawVal = formData[mappedKey];
                              const isArrayVal = Array.isArray(rawVal);
                              return (
                                <div key={field.id}>
                                  {renderConfiguredScalarField({
                                    stepId: 4,
                                    fieldId: field.id,
                                    value: isArrayVal ? (rawVal as string[]).join(',') : String(rawVal ?? ''),
                                    onChange: (value) => {
                                      if (isArrayVal) {
                                        updateFormData(mappedKey, (value ? value.split(',').filter(Boolean) : []) as typeof rawVal);
                                      } else {
                                        updateFormData(mappedKey, value as typeof rawVal);
                                      }
                                    },
                                  })}
                                </div>
                              );
                            }

                            // 未映射字段回退到裸 Input
                            return (
                              <div key={field.id} className="space-y-1.5">
                                <Label className="text-xs text-gray-600">
                                  {fieldConfig?.label || field.label}{fieldConfig?.unit ? ` (${fieldConfig.unit})` : formData.currency ? ` (${formData.currency})` : ''}
                                </Label>
                                <Input
                                  value={formDataAny[field.id] as string || ''}
                                  onChange={e => {
                                    // 未映射字段不做更新
                                  }}
                                  placeholder={fieldConfig?.placeholder || ''}
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}
                      </div>
                    </div>
                  );
                })];
              })()}
              </>
            )}

            {/* Step 5: Service Providers */}
            {step === 5 && (
              <>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-semibold text-slate-900">参与角色配置与提交准备</p>
                  <p className="mt-1 text-xs text-slate-500">
                    在这里选择参与项目的服务机构并上传合作协议。提交后，系统会自动通知各中介机构进入协作任务。
                  </p>
                </div>

                {renderServiceProviderSelectionSection()}

                {isFieldEnabled('issuanceSummary') && (
                <div className="bg-slate-50 rounded-xl p-4 space-y-3">
                  <p className="font-medium text-gray-900">资产发行摘要</p>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-500">资产类型</span>
                      <span className="font-medium">{currentAssetConfig?.label || '-'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">代币符号</span>
                      <span className="font-medium font-mono">{formData.ticker || '-'}</span>
                    </div>
                    <div className="flex justify-between items-start">
                      <span className="text-gray-500">底层资产总规模</span>
                      <span className="font-medium">${formData.totalValue || '0'}</span>
                    </div>
                    <div className="flex justify-between items-start">
                      <span className="text-gray-500">代币发行总量</span>
                      <span className="font-medium">{formData.tokenSupply || '0'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">计价货币</span>
                      <span className="font-medium">{formData.currency || '-'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">申购支持币种</span>
                      <span className="font-medium">{formData.supportedCurrencies.length ? formData.supportedCurrencies.join('、') : (formData.currency || '-')}</span>
                    </div>
                    <div className="flex justify-between items-start">
                      <span className="text-gray-500">代币展示单位</span>
                      <span className="max-w-[280px] text-right font-medium text-xs break-words">
                        {formData.specificFields.tokenUnitDescription || '按份额展示'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">风险等级</span>
                      <span className={cn(
                        'inline-block px-2 py-0.5 rounded text-xs font-medium',
                        configuredRiskLevelOptions.find(r => r.value === formData.riskLevel)?.color
                      )}>
                        {configuredRiskLevelOptions.find(r => r.value === formData.riskLevel)?.label}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">部署链</span>
                      <span className="font-medium">{formData.chains.map((c) => chainLabelMap.get(c) || c).join('、')}</span>
                    </div>
                    <div className="flex justify-between items-start">
                      <span className="text-gray-500">分链发行量</span>
                      <span className="max-w-[320px] text-right font-medium text-xs break-words">
                        {formData.chainAllocations.map((item) => {
                          const chainLabel = chainLabelMap.get(item.chain) || item.chain;
                          const supply = formData.chains.length > 1 ? item.supply || '0' : formData.tokenSupply || '0';
                          return `${chainLabel} ${supply}`;
                        }).join(' / ')}
                      </span>
                    </div>
                    <div className="flex justify-between items-start">
                      <span className="text-gray-500">服务机构协议</span>
                      <span className="text-right font-medium">
                        {formData.selectedServiceProviders.filter((provider) => provider.agreement).length} / {formData.selectedServiceProviders.length} 已上传
                      </span>
                    </div>
                    <div className="flex justify-between items-start">
                      <span className="text-gray-500">各角色主服务机构</span>
                      <span className="max-w-[360px] text-right font-medium text-xs break-words">
                        {PROVIDER_ROLE_ORDER
                          .map((providerType) => {
                            const provider = formData.selectedServiceProviders.find((item) => item.type === providerType && item.isPrimary);
                            return provider ? `${getRoleLabel(providerType)}：${provider.name}` : '';
                          })
                          .filter(Boolean)
                          .join('；') || '-'}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-dashed border-slate-300 bg-white/70 px-3 py-3 text-xs leading-relaxed text-slate-600">
                    钱包录入、RWA 代币化申请、链上部署执行与上线申请，后续都由持牌券商在中介机构后台继续处理。
                  </div>
                </div>
                )}
              </>
            )}

            {/* Step 6: Service Provider Deliverables */}
            {step === 6 && (
              <>
                {isFieldEnabled('deliverableOverview') && (
                <div className="bg-gradient-to-r from-slate-50 to-gray-50 rounded-xl p-6 border border-gray-200 mb-6">
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-gray-900">参与方交付说明</h3>
                    <PhaseGoalBadge>一期</PhaseGoalBadge>
                  </div>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {SERVICE_PROVIDER_DELIVERABLES.map((cat) => (
                      <div key={cat.type} className={`p-3 rounded-lg border ${cat.color}`}>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg">{cat.icon}</span>
                          <span className="font-medium text-sm">{cat.label}</span>
                        </div>
                        <p className="text-xs opacity-80">
                          {cat.items.slice(0, 2).join('、')}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
                )}

                {isFieldEnabled('deliverableMatrix') && (
                <div className="space-y-6">
                  {SERVICE_PROVIDER_DELIVERABLES.map((category) => {
                    const selectedProviders = formData.selectedServiceProviders
                      .filter((provider) => provider.type === category.type)
                      .sort((left, right) => Number(Boolean(right.isPrimary)) - Number(Boolean(left.isPrimary)));
                    const selectedProvider = selectedProviders[0];
                    return (
                      <div key={category.type} className="rounded-xl border border-gray-200 bg-white">
                        <div className="px-4 py-3 border-b border-gray-100 bg-gray-50/50 rounded-t-xl">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{category.icon}</span>
                            <span className="font-semibold">{category.label}</span>
                            <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full">
                              {selectedProvider ? '已选服务机构' : '待选择服务机构'}
                            </span>
                          </div>
                        </div>
                        <div className="p-4 space-y-3">
                          {selectedProvider ? (
                            <>
                              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3">
                                <p className="text-sm font-medium text-emerald-900">
                                  已指派：{selectedProviders.map((provider) => `${provider.name}${provider.isPrimary ? '（角色主服务机构）' : ''}`).join('、')}
                                </p>
                                <p className="mt-1 text-xs text-emerald-700">
                                  该机构将在中介后台收到任务，并由其自行上传以下资料。发行方在本页不再代传专业报告。
                                </p>
                              </div>
                              <div className="space-y-3">
                                {category.items.map((item) => (
                                  <div key={item} className="flex items-start justify-between gap-4 rounded-lg border border-gray-100 p-3">
                                    <div>
                                      <p className="font-medium text-gray-900">{item}</p>
                                      <p className="mt-0.5 text-sm text-gray-500">
                                        {category.type === 'licensed_entity'
                                          ? '由持牌券商在机构后台维护并提交，管理后台可逐项审核。'
                                          : '由对应服务机构在中介后台上传后进入管理后台审核。'}
                                      </p>
                                    </div>
                                    <Badge className="bg-slate-100 text-slate-700">待机构提交</Badge>
                                  </div>
                                ))}
                              </div>
                            </>
                          ) : (
                            <div className="rounded-lg border border-dashed border-gray-300 bg-slate-50 px-4 py-6 text-sm text-muted-foreground">
                              当前尚未选择该角色对应的中介机构。请返回上一页先完成参与角色配置与合作协议上传。
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                )}

                {isFieldEnabled('workflowNotice') && (
                <div className="bg-emerald-50 rounded-xl p-4 mt-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center">
                      <FileText className="h-5 w-5 text-emerald-600" />
                    </div>
                    <div>
                      <p className="font-medium text-emerald-900">发行方提交并指派中介后，将进入“中介协作 + 持牌券商复核 + 管理后台首发审核”流程</p>
                      <p className="text-sm text-emerald-700">
                        管理后台审核通过后，代币铸造与运营钱包维护将由持牌券商在中介后台发起，发行方门户不提供代币铸造能力。
                      </p>
                    </div>
                  </div>
                </div>
                )}
              </>
            )}


            {/* Navigation */}
            <div className="flex items-center justify-between pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => step > 1 ? setStep(step - 1) : router.push('/issuer/assets')}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                {step > 1 ? '上一步' : '取消'}
              </Button>

              {step < 6 ? (
                <Button
                  onClick={() => {
                    if (step === 3) {
                      const missingAgreements = formData.selectedServiceProviders.filter((provider) => !provider.agreement);
                      if (missingAgreements.length > 0) {
                        toast.error('请先上传服务机构合作协议', {
                          description: missingAgreements.map((provider) => provider.name).join('、'),
                        });
                        return;
                      }
                    }
                    setStep(step + 1);
                  }}
                  disabled={false}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  下一步
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              ) : (
                <Button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Plus className="h-4 w-4 mr-2" />
                  )}
                  提交
                </Button>
              )}
            </div>
            {step === 6 && (
              <p className="text-center text-xs text-gray-500">
                提交后会自动通知中介服务机构执行被指派的任务
              </p>
            )}
            </React.Fragment>
          </CardContent>
        </Card>

        {/* Help Text */}
        <div className="mt-6 text-center text-sm text-gray-500">
          <p>提交后会依次进入中介协作、持牌券商复核和管理后台首发审核，预计处理周期通常为 3-5 个工作日</p>
        </div>
      </div>
    </div>
  );
}
