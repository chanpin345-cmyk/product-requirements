'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  DollarSign,
  FileText,
  Shield,
  ExternalLink,
  Copy,
  CheckCircle2,
  AlertCircle,
  Users,
  Clock,
  Download,
  Eye,
  Plus,
  History,
  Edit,
  Trash2,
  X,
  CalendarDays,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useNAVData } from '@/contexts/nav-data-context';
import {
  getGroupedProductServiceProviders,
  getProductPrimaryProviderIdsByType,
  getRolePrimaryProviderSummaries,
  getStoredProducts,
  type Product,
} from '@/lib/product-utils';
import {
  getStoredIssuerTaskAssignments,
  type IssuerTaskAssignment,
  updateIssuerTaskAssignmentsForAssetAndType,
} from '@/lib/intermediary-task-assignments';
import { SHARED_RWA_ASSETS } from '@/lib/rwa-demo-shared';
import { getReviewFeedbacks } from '@/lib/review-feedback';
import { buildRwaAssetView, getRwaDocumentPreviewSummary, RWA_DOCUMENT_GROUP_META } from '@/lib/rwa-asset-view';
import {
  ASSIGNABLE_INTERMEDIARY_TYPES,
  getAllApprovedIntermediaries,
  INTERMEDIARY_TYPE_CONFIG,
  type AssignableIntermediaryType,
  type Intermediary,
} from '@/lib/intermediary-utils';
import { assignTaskAndNotify, getAssetNotificationSummary, getServiceProviderChangeLogs, updateProductServiceProviders } from '@/lib/issuer-service-provider-ops';
import { getTaskOperationBadgeClass, getTaskOperationLabel, getTaskOperationLogs } from '@/lib/task-operation-log';
import { getRwaWorkflowState, getWorkflowBadgeLabel, getWorkflowStepSummary, upsertRwaWorkflowState, useRwaWorkflowStateSignal } from '@/lib/rwa-workflow-state';
import { getLicensedBrokerWalletPackage, upsertLicensedBrokerWalletPackage, useLicensedBrokerWalletPackageSignal } from '@/lib/licensed-broker-wallets';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

function formatFutureDate(daysFromNow: number) {
  const next = new Date();
  next.setDate(next.getDate() + daysFromNow);
  return next.toISOString().slice(0, 10);
}

interface Investor {
  id: string;
  name: string;
  type: string;
  investmentAmount: number;
  shares: number;
  joinDate: string;
  status: string;
}

interface Transaction {
  id: string;
  type: 'subscription' | 'redemption' | 'dividend';
  investorName: string;
  amount: number;
  shares?: number;
  nav: number;
  date: string;
  status: string;
}

interface AssetDocumentRecord {
  id: string;
  name: string;
  url: string;
  source: string;
  typeLabel: string;
  updatedAt: string;
  status: 'approved' | 'pending' | 'rejected';
  isLatest: boolean;
  history: Array<{
    version: string;
    updatedAt: string;
    status: 'approved' | 'pending' | 'rejected';
    summary: string;
    isLatest: boolean;
  }>;
}

function createFallbackDocumentRecord(
  id: string,
  name: string,
  source: string,
  typeLabel: string,
  updatedAt: string,
  status: AssetDocumentRecord['status'],
  summary: string,
): AssetDocumentRecord {
  const latestStatus = status;
  const previousStatus: AssetDocumentRecord['status'] = status === 'approved' ? 'pending' : status;
  return {
    id,
    name,
    url: '#',
    source,
    typeLabel,
    updatedAt,
    status,
    isLatest: true,
    history: [
      {
        version: 'v1.0',
        updatedAt: '2026-01-15',
        status: previousStatus,
        summary: `初版${summary}`,
        isLatest: false,
      },
      {
        version: 'v2.0',
        updatedAt,
        status: latestStatus,
        summary: `当前${summary}`,
        isLatest: true,
      },
    ],
  };
}

interface Asset {
  id: string;
  name: string;
  code: string;
  type: string;
  status: string;
  auditStatus?: string;
  description: string;
  totalShares: number;
  nav: number;
  navChange24h: number;
  marketCap: number;
  investorCount: number;
  whitelistCount?: number;
  subscribedShares?: number;
  pendingSubscriptionShares?: number;
  chainId: string;
  contractAddress: string;
  createdAt: string;
  underlyingAssetJurisdiction?: string;
  currency?: string;
  initialNav?: number;
  navDate?: string;
  initialNavReportName?: string;
  serviceProviders?: Array<{
    id: string;
    name: string;
    type: string;
    licenseNumber?: string;
    contactPerson?: string;
    contactEmail?: string;
    isPrimary?: boolean;
    agreementName?: string;
    primaryScopeLabel?: string;
  }>;
  documents: AssetDocumentRecord[];
}

type ProviderSelectionState = { selected: boolean; isPrimary: boolean };
type GroupedProviderBucket = {
  type: AssignableIntermediaryType;
  label: string;
  description: string;
  providers: Array<NonNullable<Asset['serviceProviders']>[number]>;
};

type IssuerDocumentGroupKey = 'issuer' | 'law_firm' | 'accounting_firm' | 'licensed_entity' | 'security_audit_firm' | 'other';

type DeliveryStatus = 'completed' | 'pending' | 'rejected' | 'not_started';

interface IntermediaryDelivery {
  intermediaryType: IssuerTaskAssignment['intermediaryType'];
  role: string;
  institution: string;
  ownerCode: string;
  status: DeliveryStatus;
  progress: number;
  requiredFiles: number;
  uploadedFiles: number;
  approvedFiles: number;
  latestUpdate: string;
  pendingAction: string;
  files: {
    name: string;
    status: DeliveryStatus;
    updatedAt: string;
    note: string;
    reviewSource?: 'wallet_package';
    walletType?: string;
  }[];
}

interface ProjectUpdateRecord {
  id: string;
  title: string;
  source: string;
  updatedAt: string;
  status: DeliveryStatus;
  description: string;
}

interface IssuerUpdateReviewRecord {
  id: string;
  title: string;
  source: string;
  updatedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  description: string;
  reviewer?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

interface LifecycleStep {
  key: string;
  step: string;
  date: string;
  status: 'completed' | 'current' | 'upcoming';
  icon: string;
  desc: string;
}

interface PendingTaskHint {
  institution: string;
  role: string;
  taskType: string;
  status: 'pending' | 'blocked';
  reason: string;
  fileName?: string;
}

const PRODUCT_TYPE_LABELS: Record<string, string> = {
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

const SERVICE_PROVIDER_TYPE_LABELS: Record<string, string> = {
  law_firm: '律师事务所',
  accounting_firm: '会计事务所',
  security_audit_firm: '技术审计机构',
  fund_secretary: '基金秘书',
  licensed_entity: '持牌券商',
};

const DELIVERY_LABELS: Record<IssuerTaskAssignment['intermediaryType'], string[]> = {
  law_firm: ['合作协议', '法律意见书', '销售辖区限制说明'],
  accounting_firm: ['合作协议', '审计报告', '估值复核说明'],
  security_audit_firm: ['合作协议', '智能合约安全审计', '漏洞复测报告'],
  fund_secretary: ['合作协议', '董事会纪要', 'NAV维护记录', '法定申报台账'],
  licensed_entity: ['合作协议', '募资钱包报备文件', '白名单与投资者运营方案', '公告通知模板'],
};

const LICENSED_BROKER_WALLET_REQUIREMENTS = [
  { type: 'fundraising_primary', label: '主募资钱包（项目方）' },
  { type: 'reserve_issuer', label: '备用金钱包（项目方）' },
  { type: 'mint_receipt_broker', label: 'RWA代币铸币接收钱包（持牌券商）' },
  { type: 'operation_broker', label: 'RWA代币运营钱包（持牌券商）' },
  { type: 'owner_issuer', label: 'Owner权限钱包（项目方）' },
  { type: 'agent_broker', label: 'Agent权限钱包（持牌券商）' },
] as const;

const DELIVERY_ROLE_NOTE: Record<IssuerTaskAssignment['intermediaryType'], string> = {
  law_firm: '负责法律合规意见、销售限制与风险披露审核。',
  accounting_firm: '负责底层资产审计、估值复核与财务鉴证。',
  security_audit_firm: '负责合约安全审计、漏洞复测与链上技术检查。',
  fund_secretary: '负责基金治理、法定申报、会议归档以及 NAV / 年化收益维护。',
  licensed_entity: '负责代币运营、募资钱包、白名单、投资者与公告通知等运营事项。',
};

const PROVIDER_ROLE_ORDER = [...ASSIGNABLE_INTERMEDIARY_TYPES];

const ISSUER_UPDATE_REVIEW_STORAGE_KEY = 'starrysea_issuer_update_reviews';
const ISSUER_DOCUMENT_REVIEW_STORAGE_KEY = 'starrysea_issuer_document_reviews';

function readIssuerUpdateReviews(): IssuerUpdateReviewRecord[] {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(ISSUER_UPDATE_REVIEW_STORAGE_KEY);
  if (!stored) return [];
  try {
    return JSON.parse(stored) as IssuerUpdateReviewRecord[];
  } catch {
    return [];
  }
}

function saveIssuerUpdateReviews(records: IssuerUpdateReviewRecord[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ISSUER_UPDATE_REVIEW_STORAGE_KEY, JSON.stringify(records));
}

function readIssuerDocumentReviews(): Record<string, Record<string, AssetDocumentRecord['status']>> {
  if (typeof window === 'undefined') return {};
  const stored = localStorage.getItem(ISSUER_DOCUMENT_REVIEW_STORAGE_KEY);
  if (!stored) return {};
  try {
    return JSON.parse(stored) as Record<string, Record<string, AssetDocumentRecord['status']>>;
  } catch {
    return {};
  }
}

function saveIssuerDocumentReviews(
  assetId: string,
  reviews: Record<string, AssetDocumentRecord['status']>,
) {
  if (typeof window === 'undefined') return;
  const allReviews = readIssuerDocumentReviews();
  allReviews[assetId] = reviews;
  localStorage.setItem(ISSUER_DOCUMENT_REVIEW_STORAGE_KEY, JSON.stringify(allReviews));
}

function mapIssuerDocumentSourceToIntermediaryType(source: string): IssuerTaskAssignment['intermediaryType'] | null {
  if (source.includes('律师')) return 'law_firm';
  if (source.includes('会计')) return 'accounting_firm';
  if (source.includes('基金秘书')) return 'fund_secretary';
  if (source.includes('持牌券商') || source.includes('持牌机构')) return 'licensed_entity';
  if (source.includes('技术') || source.includes('审计机构')) return 'security_audit_firm';
  return null;
}

function formatProductType(type: string) {
  return PRODUCT_TYPE_LABELS[type] || type;
}

function getProviderRoleLabel(type: string) {
  return SERVICE_PROVIDER_TYPE_LABELS[type] || INTERMEDIARY_TYPE_CONFIG[type as AssignableIntermediaryType]?.label || type;
}

function groupProvidersByRole<T extends { type: string }>(providers: T[]): Partial<Record<AssignableIntermediaryType, T[]>> {
  return providers.reduce<Partial<Record<AssignableIntermediaryType, T[]>>>((groups, provider) => {
    const providerType = provider.type as AssignableIntermediaryType;
    if (!groups[providerType]) {
      groups[providerType] = [];
    }
    groups[providerType]!.push(provider);
    return groups;
  }, {});
}

function getSharedAssetStatusConfig(assetId: string) {
  const shared = SHARED_RWA_ASSETS.find((item) => item.id === assetId);
  if (!shared) return null;
  return {
    status: shared.issuerStatus,
    auditStatus: shared.auditStatus,
    totalShares: shared.totalShares,
    nav: shared.nav,
    marketCap: shared.marketCap,
    investorCount: shared.investorCount,
    chainId: shared.chainId,
    description: shared.description,
  };
}

function deriveInvestorCount(product: Product) {
  const minSubscription = Math.max(product.minSubscription || 1000, 100);
  return Math.max(32, Math.round((product.totalValue / minSubscription) * 0.015));
}

function createDemoContractAddress(seed: string) {
  const hex = Array.from(seed)
    .map((char) => char.charCodeAt(0).toString(16))
    .join('')
    .replace(/[^0-9a-f]/gi, '')
    .slice(0, 40)
    .padEnd(40, '0');
  return `0x${hex}`;
}

function derivePendingMarketCap(product: Product) {
  return Math.round(product.totalValue * 0.35);
}

function derivePendingInvestorCount(product: Product) {
  return Math.max(12, Math.round((product.totalValue / Math.max(product.minSubscription || 10000, 1000)) * 0.025));
}

function buildPendingServiceProviders(product: Product): NonNullable<Asset['serviceProviders']> {
  const providerSeed = product.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'RWA001';
  return [
    {
      id: `${product.id}_law`,
      name: '环球合规律师事务所',
      type: 'law_firm',
      licenseNumber: `LAW-${providerSeed}`,
      contactPerson: '陈律师',
      contactEmail: 'legal@rwa-law.example',
      isPrimary: true,
      agreementName: `${product.code}_法律顾问合作协议.pdf`,
    },
    {
      id: `${product.id}_audit`,
      name: '华信会计师事务所',
      type: 'accounting_firm',
      licenseNumber: `AUD-${providerSeed}`,
      contactPerson: '李审计',
      contactEmail: 'audit@rwa-audit.example',
      agreementName: `${product.code}_审计服务协议.pdf`,
    },
    {
      id: `${product.id}_secretary`,
      name: '维港基金秘书服务有限公司',
      type: 'fund_secretary',
      licenseNumber: `SEC-${providerSeed}`,
      contactPerson: '黄秘书',
      contactEmail: 'secretary@rwa-fs.example',
      agreementName: `${product.code}_基金秘书服务协议.pdf`,
    },
    {
      id: `${product.id}_licensed`,
      name: '香港虚拟资产服务有限公司',
      type: 'licensed_entity',
      licenseNumber: `VASP-${providerSeed}`,
      contactPerson: '张明',
      contactEmail: 'ops@rwa-vasp.example',
      agreementName: `${product.code}_代币托管与运营协议.pdf`,
    },
  ];
}

function getPendingIntermediaryDeliveries(product: Product): IntermediaryDelivery[] {
  const providers = buildPendingServiceProviders(product);
  return [
    {
      intermediaryType: 'law_firm',
      role: '律师事务所',
      institution: providers[0].name,
      ownerCode: providers[0].licenseNumber || providers[0].id,
      status: 'pending',
      progress: 66,
      requiredFiles: 3,
      uploadedFiles: 2,
      approvedFiles: 1,
      latestUpdate: '2026-06-01 09:30',
      pendingAction: '待补充销售辖区限制说明，并由发行方确认后再流转持牌券商复核。',
      files: [
        { name: providers[0].agreementName || '合作协议', status: 'completed', updatedAt: '2026-05-30 16:20', note: '合作协议已归档' },
        { name: '法律意见书', status: 'pending', updatedAt: '2026-06-01 09:30', note: '已上传，等待发行方确认' },
        { name: '销售辖区限制说明', status: 'not_started', updatedAt: '-', note: '待律师事务所补传' },
      ],
    },
    {
      intermediaryType: 'accounting_firm',
      role: '会计事务所',
      institution: providers[1].name,
      ownerCode: providers[1].licenseNumber || providers[1].id,
      status: 'pending',
      progress: 67,
      requiredFiles: 3,
      uploadedFiles: 2,
      approvedFiles: 2,
      latestUpdate: '2026-05-31 18:10',
      pendingAction: '底层碳信用估值报告待平台审核，初始审计报告已通过。',
      files: [
        { name: providers[1].agreementName || '合作协议', status: 'completed', updatedAt: '2026-05-28 15:10', note: '合作协议已归档' },
        { name: '初始审计报告', status: 'completed', updatedAt: '2026-05-31 10:00', note: '已通过平台审核' },
        { name: '估值复核说明', status: 'pending', updatedAt: '2026-05-31 18:10', note: '待平台复核碳信用估值模型' },
      ],
    },
    {
      intermediaryType: 'fund_secretary',
      role: '基金秘书',
      institution: providers[2].name,
      ownerCode: providers[2].licenseNumber || providers[2].id,
      status: 'pending',
      progress: 50,
      requiredFiles: 4,
      uploadedFiles: 2,
      approvedFiles: 1,
      latestUpdate: '2026-06-01 10:20',
      pendingAction: '董事会纪要与 NAV 维护台账待补传，法定申报计划待管理后台复核。',
      files: [
        { name: providers[2].agreementName || '合作协议', status: 'completed', updatedAt: '2026-05-29 10:50', note: '合作协议已归档' },
        { name: '董事会纪要', status: 'pending', updatedAt: '2026-06-01 10:20', note: '已上传，等待发行方确认' },
        { name: 'NAV维护记录', status: 'not_started', updatedAt: '-', note: '待基金秘书上传' },
        { name: '法定申报台账', status: 'not_started', updatedAt: '-', note: '待基金秘书上传' },
      ],
    },
    {
      intermediaryType: 'licensed_entity',
      role: '持牌券商',
      institution: providers[3].name,
      ownerCode: providers[3].licenseNumber || providers[3].id,
      status: 'pending',
      progress: 50,
      requiredFiles: 4,
      uploadedFiles: 2,
      approvedFiles: 1,
      latestUpdate: '2026-06-01 11:20',
      pendingAction: '主募资钱包已维护，副钱包报备文件与白名单方案待上传。',
      files: [
        { name: providers[2].agreementName || '合作协议', status: 'completed', updatedAt: '2026-05-29 11:50', note: '合作协议已归档' },
        { name: '募资钱包报备文件', status: 'pending', updatedAt: '2026-06-01 11:20', note: '主钱包已提交，等待发行方确认' },
        { name: '白名单与投资者运营方案', status: 'not_started', updatedAt: '-', note: '待持牌券商上传' },
        { name: '公告通知模板', status: 'not_started', updatedAt: '-', note: '待持牌券商上传' },
      ],
    },
  ];
}

function getPendingProjectUpdates(product: Product): ProjectUpdateRecord[] {
  return [
    {
      id: `pending_update_${product.id}_issuer`,
      title: '发行方提交资产发行申请',
      source: product.issuerName,
      updatedAt: product.updatedAt.split('T')[0],
      status: 'pending',
      description: '资产基础信息、底层资产说明与发行条款已提交，当前等待发行方汇总各参与方资料后流转持牌券商复核。',
    },
    {
      id: `pending_update_${product.id}_law`,
      title: '律师事务所上传法律意见书',
      source: '环球合规律师事务所',
      updatedAt: '2026-06-01 09:30',
      status: 'pending',
      description: '法律意见书已上传，销售辖区限制说明仍待补充。',
    },
    {
      id: `pending_update_${product.id}_secretary`,
      title: '基金秘书补充治理与披露材料',
      source: '维港基金秘书服务有限公司',
      updatedAt: '2026-06-01 10:20',
      status: 'pending',
      description: '董事会纪要已上传，NAV 维护记录与法定申报台账待补充。',
    },
    {
      id: `pending_update_${product.id}_wallet`,
      title: '持牌券商维护募资钱包',
      source: '香港虚拟资产服务有限公司',
      updatedAt: '2026-06-01 11:20',
      status: 'pending',
      description: '主募资钱包和审批文件已提交，副钱包及白名单方案待补充。',
    },
  ];
}

function mapProductToAsset(product: Product): Asset {
  const assetView = buildRwaAssetView(product);
  const primaryIdsByType = getProductPrimaryProviderIdsByType(product);
  const sharedConfig = getSharedAssetStatusConfig(product.id);
  const derivedNav = assetView.nav || product.initialNav || sharedConfig?.nav || 1;
  const derivedStatus =
    assetView.issuerStatus === 'active' || product.status === 'approved'
      ? 'active'
      : assetView.issuerStatus === 'suspended'
        ? 'suspended'
        : assetView.issuerStatus === 'rejected' || product.status === 'rejected'
          ? 'pending_review'
          : product.status === 'pending_review'
            ? 'pending_review'
        : 'pending_review';
  const derivedAuditStatus = sharedConfig?.auditStatus || assetView.auditStatus || (
    product.status === 'approved'
      ? 'trading'
      : product.status === 'rejected'
        ? 'platform_rejected'
        : 'pending_platform_review'
  );
  const derivedTotalShares = assetView.totalShares || sharedConfig?.totalShares || Math.round((product.totalValue / derivedNav) * 100) / 100;
  const derivedMarketCap = assetView.marketCap || sharedConfig?.marketCap || (product.status === 'approved' ? (product.totalValue || 0) : derivePendingMarketCap(product));
  const derivedInvestorCount = assetView.investorCount || sharedConfig?.investorCount || (product.status === 'approved' ? deriveInvestorCount(product) : derivePendingInvestorCount(product));
  const derivedServiceProviders = assetView.serviceProviders;
  return {
    id: product.id,
    name: product.name,
    code: product.code,
    type: formatProductType(product.type),
    status: derivedStatus,
    auditStatus: derivedAuditStatus,
    description: assetView.description || product.description || sharedConfig?.description || '发行方已提交资产发行申请，等待参与方持续补充资料。',
    totalShares: derivedTotalShares,
    nav: derivedNav,
    navChange24h: 0,
    marketCap: derivedMarketCap,
    investorCount: derivedInvestorCount,
    whitelistCount: assetView.operationalMetrics.whitelistCount,
    subscribedShares: assetView.operationalMetrics.subscribedShares,
    pendingSubscriptionShares: assetView.operationalMetrics.pendingSubscriptionShares,
    chainId: assetView.chainId || product.chains?.[0]?.toLowerCase() || sharedConfig?.chainId || 'ethereum',
    contractAddress: assetView.contractAddress || createDemoContractAddress(product.code),
    createdAt: assetView.createdAt || product.createdAt.split('T')[0],
    underlyingAssetJurisdiction: assetView.underlyingAssetJurisdiction || product.underlyingAssetJurisdiction,
    currency: assetView.currency || product.currency,
    initialNav: assetView.initialNav ?? product.initialNav,
    navDate: assetView.navDate || product.navDate,
    initialNavReportName: assetView.initialNavReportName || product.initialNavReport?.name,
    serviceProviders: derivedServiceProviders?.map((provider) => ({
      id: provider.id,
      name: provider.name,
      type: provider.type,
      licenseNumber: provider.licenseNumber,
      contactPerson: provider.contactPerson,
      contactEmail: provider.contactEmail,
      isPrimary: provider.isPrimary,
      agreementName: getProviderAgreementName(provider),
      primaryScopeLabel:
        primaryIdsByType[provider.type as AssignableIntermediaryType] === provider.id
          ? `${getProviderRoleLabel(provider.type)}角色主服务机构`
          : provider.primaryScopeLabel,
    })),
    documents: assetView.documents.map((document) => ({
      id: document.id,
      name: `${document.typeLabel} - ${document.name}`,
      url: document.downloadUrl || '#',
      source: document.source,
      typeLabel: document.typeLabel,
      updatedAt: document.updatedAt,
      status: document.status,
      isLatest: document.isLatest,
      history: document.history,
    })),
  };
}

function getProviderAgreementName(
  provider:
    | NonNullable<Product['serviceProviders']>[number]
    | NonNullable<Asset['serviceProviders']>[number],
) {
  const dynamicProvider = provider as NonNullable<Product['serviceProviders']>[number];
  const displayProvider = provider as NonNullable<Asset['serviceProviders']>[number];
  return displayProvider.agreementName || dynamicProvider.agreement?.name;
}

function getDynamicIntermediaryDeliveries(product: Product): IntermediaryDelivery[] {
  const assetView = buildRwaAssetView(product);
  if ((!product.serviceProviders || product.serviceProviders.length === 0) && product.status === 'pending_review') {
    return getPendingIntermediaryDeliveries(product);
  }
  const assignments = getStoredIssuerTaskAssignments().filter((item) => item.assetId === product.id);
  const providers = (product.serviceProviders?.length ? product.serviceProviders : assetView.serviceProviders) || [];

  return providers.map((provider) => {
    const providerType = provider.type as IssuerTaskAssignment['intermediaryType'];
    const matchedAssignments = assignments.filter((assignment) => assignment.intermediaryType === providerType);
    const primaryAssignment = matchedAssignments[0];
    const baseRequiredFileNames = DELIVERY_LABELS[providerType] || ['合作协议'];
    const walletPackage = providerType === 'licensed_entity' ? getLicensedBrokerWalletPackage(product.id) : null;
    const agreementName = getProviderAgreementName(provider);
    const agreementUploaded = Boolean(agreementName);
    const hasRealAssignment = Boolean(primaryAssignment);
    const baseApprovedFiles =
      primaryAssignment?.status === 'completed'
        ? baseRequiredFileNames.length
        : primaryAssignment?.status === 'blocked'
          ? Math.max(agreementUploaded ? 1 : 0, baseRequiredFileNames.length - 2)
          : hasRealAssignment
            ? agreementUploaded
              ? 1
              : 0
            : product.status === 'approved'
              ? baseRequiredFileNames.length
              : product.status === 'rejected'
                ? Math.max(agreementUploaded ? 1 : 0, baseRequiredFileNames.length - 2)
                : agreementUploaded
                  ? 1
                  : 0;
    const baseUploadedFiles =
      primaryAssignment?.status === 'completed'
        ? baseRequiredFileNames.length
        : primaryAssignment?.status === 'blocked'
          ? Math.max(agreementUploaded ? 2 : 1, baseRequiredFileNames.length - 1)
          : hasRealAssignment
            ? agreementUploaded
              ? Math.min(baseRequiredFileNames.length - (providerType === 'licensed_entity' ? 1 : 0), baseRequiredFileNames.length)
              : 0
            : product.status === 'approved'
              ? baseRequiredFileNames.length
              : product.status === 'rejected'
                ? Math.max(agreementUploaded ? 2 : 1, baseRequiredFileNames.length - 1)
                : Math.max(agreementUploaded ? 2 : 1, baseRequiredFileNames.length - 1);

    const walletFiles = providerType === 'licensed_entity'
      ? LICENSED_BROKER_WALLET_REQUIREMENTS.map((walletRequirement) => {
          const matchedWallet = walletPackage?.wallets.find((wallet) => wallet.type === walletRequirement.type);
          const walletStatus: DeliveryStatus =
            matchedWallet?.status === 'approved'
              ? 'completed'
              : matchedWallet?.status === 'rejected'
                ? 'rejected'
                : matchedWallet?.status === 'pending'
                  ? 'pending'
                  : 'not_started';
          return {
            name: `${walletRequirement.label}报备`,
            status: walletStatus,
            updatedAt: matchedWallet?.updatedAt || '-',
            note:
              walletStatus === 'completed'
                ? `钱包地址 ${matchedWallet?.address || '-'} 已维护并通过发行方审核`
                : walletStatus === 'pending'
                  ? `钱包地址 ${matchedWallet?.address || '-'} 已提交，待发行方审核`
                  : walletStatus === 'rejected'
                    ? `钱包地址 ${matchedWallet?.address || '-'} 已被退回，请持牌券商补正后重新提交`
                    : '待持牌券商录入对应钱包并提交',
            reviewSource: 'wallet_package' as const,
            walletType: walletRequirement.type,
          };
        })
      : [];
    const walletUploadedFiles = walletFiles.filter((item) => item.status !== 'not_started').length;
    const walletApprovedFiles = walletFiles.filter((item) => item.status === 'completed').length;
    const requiredFileNames = baseRequiredFileNames;
    const approvedFiles = baseApprovedFiles + walletApprovedFiles;
    const uploadedFiles = baseUploadedFiles + walletUploadedFiles;
    const totalRequiredFiles = requiredFileNames.length + walletFiles.length;
    const baseStatus: DeliveryStatus =
      primaryAssignment?.status === 'completed'
        ? 'completed'
        : primaryAssignment?.status === 'blocked'
          ? 'rejected'
          : primaryAssignment?.status === 'in_progress' || primaryAssignment?.status === 'assigned'
            ? 'pending'
            : product.status === 'approved'
            ? 'completed'
            : product.status === 'rejected'
              ? 'rejected'
              : 'pending';
    const hasWalletPending = walletFiles.some((item) => item.status === 'pending' || item.status === 'not_started');
    const hasWalletRejected = walletFiles.some((item) => item.status === 'rejected');
    const status: DeliveryStatus =
      providerType !== 'licensed_entity'
        ? baseStatus
        : hasWalletRejected
          ? 'rejected'
          : baseStatus === 'rejected'
            ? 'rejected'
            : hasWalletPending
              ? 'pending'
              : baseStatus === 'completed'
                ? 'completed'
                : 'pending';

    const baseFiles = requiredFileNames.map((fileName, index) => {
      const completed =
        primaryAssignment?.status === 'completed'
          ? true
          : fileName === '合作协议'
            ? agreementUploaded
            : index < uploadedFiles;
      const fileStatus: DeliveryStatus =
        primaryAssignment?.status === 'blocked' && index === uploadedFiles - 1
          ? 'rejected'
          : completed
            ? approvedFiles > index
              ? 'completed'
              : 'pending'
            : 'not_started';

      return {
        name: fileName === '合作协议' && agreementName ? agreementName : fileName,
        status: fileStatus,
        updatedAt:
          primaryAssignment?.status === 'completed'
            ? '刚刚'
            : primaryAssignment?.status === 'blocked'
              ? '待补正'
              : product.status === 'approved'
                ? product.updatedAt.slice(0, 10)
                : agreementUploaded
                  ? '已上传'
                  : '-',
        note:
          fileStatus === 'completed'
            ? '已上传并通过审核'
            : fileStatus === 'pending'
              ? '已上传，等待发行方/管理后台继续审核'
              : fileStatus === 'rejected'
                ? primaryAssignment?.rejectReason || '管理后台要求补充修订'
                : '待上传',
      };
    });

    const files = providerType === 'licensed_entity' ? [...baseFiles, ...walletFiles] : baseFiles;
    const progress = totalRequiredFiles > 0 ? Math.round((approvedFiles / totalRequiredFiles) * 100) : 0;

    return {
      intermediaryType: providerType,
      role: SERVICE_PROVIDER_TYPE_LABELS[providerType] || provider.type,
      institution: provider.name,
      ownerCode: provider.licenseNumber || provider.id,
      status,
      progress,
      requiredFiles: totalRequiredFiles,
      uploadedFiles,
      approvedFiles,
      latestUpdate:
        providerType === 'licensed_entity' && walletPackage?.lastUpdatedAt
          ? `${walletPackage.lastUpdatedAt.slice(0, 10)} 钱包资料已更新`
          : 
        primaryAssignment?.resubmittedAt
          ? '已重新提交'
          : primaryAssignment?.rejectedAt
            ? '驳回后待补正'
            : agreementUploaded
              ? '已上传合作协议'
              : '待开始',
      pendingAction:
        primaryAssignment?.status === 'blocked'
          ? `补正后重新提交：${primaryAssignment.rejectReason || primaryAssignment.description}`
          : providerType === 'licensed_entity' && hasWalletRejected
            ? '持牌券商提交的 6 类钱包资料中存在被驳回项，请补正后重新提交，发行方会与其他中介资料一并复核。'
          : primaryAssignment?.status === 'completed' && providerType === 'licensed_entity' && hasWalletPending
            ? '持牌券商文档已提交，但 6 类钱包资料尚未全部通过发行方审核，请先完成统一复核。'
          : primaryAssignment?.status === 'completed'
            ? providerType === 'licensed_entity'
              ? '已完成持牌券商资料包提交，包含运营文件与 6 类钱包报备，待发行方统一复核'
              : '该参与方资料已齐备'
            : !hasRealAssignment && product.status === 'approved'
              ? providerType === 'licensed_entity'
                ? '历史上线产品的持牌券商资料包（含钱包报备、白名单与投资者运营资料）已归档齐备'
                : '该参与方历史交付资料已归档完成'
              : !hasRealAssignment && product.status === 'rejected'
                ? '该参与方需根据平台驳回意见补充资料后重新提交'
            : providerType === 'licensed_entity'
              ? '继续提交持牌券商资料包，含运营文件与 6 类钱包报备，发行方会与其他中介资料统一审核'
              : `${DELIVERY_ROLE_NOTE[providerType]} 当前仍需补充交付文件`,
      files,
    };
  });
}

function getDynamicProjectUpdates(product: Product, deliveries: IntermediaryDelivery[]): ProjectUpdateRecord[] {
  if ((!product.serviceProviders || product.serviceProviders.length === 0) && product.status === 'pending_review') {
    return getPendingProjectUpdates(product);
  }
  const providerUpdates: ProjectUpdateRecord[] = deliveries.map((delivery, index) => ({
    id: `provider_update_${product.id}_${index}`,
    title: `${delivery.role}资料交付更新`,
    source: delivery.institution,
    updatedAt: delivery.latestUpdate,
    status: delivery.status === 'completed' ? 'completed' : delivery.status === 'rejected' ? 'rejected' : 'pending',
    description: delivery.pendingAction,
  }));

  const taskUpdates = getTaskOperationLogs({ assetId: product.id }).slice(0, 4).map((item) => ({
    id: item.id,
    title: `${item.intermediaryName}${getTaskOperationLabel(item.operation)}`,
    source: item.operator,
    updatedAt: item.createdAt.slice(0, 16).replace('T', ' '),
    status: item.operation === 'withdrawn' ? 'rejected' as const : 'pending' as const,
    description: item.detail,
  }));

  return [
    {
      id: `issuer_update_${product.id}`,
      title: '发行方提交资产发行申请',
      source: product.issuerName,
      updatedAt: product.updatedAt.split('T')[0],
      status: product.status === 'rejected' ? 'rejected' : product.status === 'approved' ? 'completed' : 'pending',
      description:
        product.status === 'rejected'
          ? '发行方资料被驳回后已进入补正阶段。'
          : '发行方已提交基础信息与服务机构合作协议，等待各参与方补充资料与专业文件。',
    },
    ...providerUpdates,
    ...taskUpdates,
  ];
}

function getIssuerUpdateReviewRecords(product: Product, updates: ProjectUpdateRecord[]): IssuerUpdateReviewRecord[] {
  const stored = readIssuerUpdateReviews();
  const related = stored.filter((item) => item.id.startsWith(`${product.id}::`));
  if (related.length > 0) {
    return related.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  return updates.map((update) => ({
    id: `${product.id}::${update.id}`,
    title: update.title,
    source: update.source,
    updatedAt: update.updatedAt,
    status: update.status === 'completed' ? 'approved' : update.status === 'rejected' ? 'rejected' : 'pending',
    description: update.description,
    reviewer: update.status === 'completed' ? '发行方产品经理' : undefined,
    reviewedAt: update.status === 'completed' ? update.updatedAt : undefined,
    reviewNote: update.status === 'completed' ? '发行方已确认该更新内容并归档。' : undefined,
  }));
}

function getPendingTaskHints(productId: string): PendingTaskHint[] {
  const feedbacks = getReviewFeedbacks().filter((feedback) => feedback.assetId === productId && feedback.status === 'rejected');
  return getStoredIssuerTaskAssignments()
    .filter((assignment) => assignment.assetId === productId && (assignment.status === 'assigned' || assignment.status === 'in_progress' || assignment.status === 'blocked'))
    .map((assignment) => ({
      fileName: feedbacks.find(
        (feedback) =>
          feedback.audience === assignment.intermediaryType &&
          (!feedback.fileName || assignment.deliverables.some((deliverable) => feedback.fileName?.includes(deliverable) || deliverable.includes(feedback.fileName || ''))),
      )?.fileName || feedbacks.find((feedback) => feedback.audience === assignment.intermediaryType)?.fileName,
      institution: assignment.intermediaryName,
      role: SERVICE_PROVIDER_TYPE_LABELS[assignment.intermediaryType] || assignment.intermediaryType,
      taskType: assignment.taskType,
      status: assignment.status === 'blocked' ? 'blocked' : 'pending',
      reason: assignment.rejectReason || assignment.description,
    }));
}

function getIssuerDocumentGroup(documentName: string): IssuerDocumentGroupKey {
  if (documentName.includes('法律') || documentName.includes('销售辖区') || documentName.includes('风险披露')) {
    return 'law_firm';
  }
  if (documentName.includes('审计') || documentName.includes('估值') || documentName.includes('核验')) {
    return 'accounting_firm';
  }
  if (documentName.includes('募资钱包') || documentName.includes('白名单') || documentName.includes('运营') || documentName.includes('托管')) {
    return 'licensed_entity';
  }
  if (documentName.includes('智能合约') || documentName.includes('漏洞') || documentName.includes('部署')) {
    return 'security_audit_firm';
  }
  if (documentName.includes('发行') || documentName.includes('NAV') || documentName.includes('产品') || documentName.includes('申请')) {
    return 'issuer';
  }
  return 'other';
}

function getIssuerDocumentPreviewSummary(documentName: string) {
  return getRwaDocumentPreviewSummary({
    type:
      getIssuerDocumentGroup(documentName) === 'law_firm'
        ? 'legal'
        : getIssuerDocumentGroup(documentName) === 'accounting_firm'
          ? 'audit'
          : getIssuerDocumentGroup(documentName) === 'licensed_entity'
            ? 'operations'
            : getIssuerDocumentGroup(documentName) === 'security_audit_firm'
              ? 'security'
              : documentName.includes('NAV')
                ? 'nav_report'
                : documentName.includes('发行') || documentName.includes('申请')
                  ? 'application'
                  : 'product',
    description: '发行方资料归档预览',
  });
}

// 已上线产品的投资者和交易数据
const ACTIVE_INVESTORS: Investor[] = [
  { id: '1', name: 'Zhang Wei', type: 'Accredited', investmentAmount: 500000, shares: 488750, joinDate: '2024-03-15', status: 'active' },
  { id: '2', name: 'Li Ming Capital', type: 'Institutional', investmentAmount: 2000000, shares: 1955000, joinDate: '2024-01-20', status: 'active' },
  { id: '3', name: 'Wang Family Office', type: 'Institutional', investmentAmount: 1500000, shares: 1466000, joinDate: '2024-02-10', status: 'active' },
  { id: '4', name: 'Chen Xiaoming', type: 'Accredited', investmentAmount: 250000, shares: 244300, joinDate: '2024-04-05', status: 'active' },
  { id: '5', name: 'Global Tech Fund', type: 'Institutional', investmentAmount: 3000000, shares: 2932000, joinDate: '2024-01-08', status: 'active' },
];

const ACTIVE_TRANSACTIONS: Transaction[] = [
  { id: 't1', type: 'subscription', investorName: 'Zhang Wei', amount: 50000, shares: 48875, nav: 1.0234, date: '2026-01-20 14:30', status: 'completed' },
  { id: 't2', type: 'redemption', investorName: 'Li Ming Capital', amount: 12500, shares: 12220, nav: 1.0234, date: '2026-01-20 11:15', status: 'completed' },
  { id: 't3', type: 'dividend', investorName: 'All Investors', amount: 425508, nav: 1.0234, date: '2026-01-19 18:00', status: 'completed' },
  { id: 't4', type: 'subscription', investorName: 'Wang Family Office', amount: 100000, shares: 97720, nav: 1.0232, date: '2026-01-19 09:45', status: 'completed' },
  { id: 't5', type: 'subscription', investorName: 'Chen Xiaoming', amount: 25000, shares: 24430, nav: 1.0230, date: '2026-01-18 16:20', status: 'pending' },
];

// 待审核/待上线产品的模拟数据
const PENDING_INVESTORS: Investor[] = [
  { id: '1', name: 'Zhang Wei', type: 'Accredited', investmentAmount: 500000, shares: 488750, joinDate: '2024-03-15', status: 'pending_subscription' },
];

const PENDING_TRANSACTIONS: Transaction[] = [
  { id: 't1', type: 'subscription', investorName: 'Zhang Wei', amount: 50000, shares: 48875, nav: 1.0000, date: '2026-01-20 14:30', status: 'pending' },
  { id: 't2', type: 'subscription', investorName: 'Li Ming Capital', amount: 200000, shares: 200000, nav: 1.0000, date: '2026-01-19 10:00', status: 'pending' },
];

const REVISION_INVESTORS: Investor[] = [
  { id: 'rv1', name: 'Harbor Family Office', type: 'Institutional', investmentAmount: 350000, shares: 345000, joinDate: '2026-04-16', status: 'awaiting_revision' },
  { id: 'rv2', name: 'Liu Yifan', type: 'Accredited', investmentAmount: 80000, shares: 79000, joinDate: '2026-04-17', status: 'awaiting_revision' },
];

const REVISION_TRANSACTIONS: Transaction[] = [
  { id: 'rt1', type: 'subscription', investorName: 'Harbor Family Office', amount: 350000, shares: 345000, nav: 1.0000, date: '2026-04-16 13:20', status: 'pending' },
  { id: 'rt2', type: 'subscription', investorName: 'Liu Yifan', amount: 80000, shares: 79000, nav: 1.0000, date: '2026-04-17 09:40', status: 'pending' },
];

function buildInvestorsForAssetState(asset: Asset): Investor[] {
  if (isAssetLaunched(asset.status, asset.auditStatus)) {
    return ACTIVE_INVESTORS;
  }
  if (asset.auditStatus === 'platform_rejected' || asset.auditStatus === 'revision') {
    return REVISION_INVESTORS;
  }
  return PENDING_INVESTORS;
}

function buildTransactionsForAssetState(asset: Asset): Transaction[] {
  if (isAssetLaunched(asset.status, asset.auditStatus)) {
    return ACTIVE_TRANSACTIONS;
  }
  if (asset.auditStatus === 'platform_rejected' || asset.auditStatus === 'revision') {
    return REVISION_TRANSACTIONS;
  }
  return PENDING_TRANSACTIONS;
}

// 获取产品状态对应的中文标签
const getStatusLabel = (status: string) => {
  const labels: Record<string, string> = {
    active: '交易中',
    pending_launch: '待首发审核',
    suspended: '已暂停',
    closed: '已结束',
    draft: '草稿',
    pending_review: '待审核',
    approved: '已通过',
    rejected: '已驳回',
  };
  return labels[status] || status;
};

// 判断资产是否已上线（可交易状态）
const isAssetLaunched = (status: string, auditStatus?: string) => {
  return status === 'active' || auditStatus === 'trading';
};

// 判断资产是否正在审核中
const isAssetPending = (status: string, auditStatus?: string) => {
  const pendingStatuses = ['pending_review', 'pending_platform_review', 'platform_approved', 'pending_sfc_review', 'revision', 'approved'];
  return pendingStatuses.includes(auditStatus || '') || status === 'pending_review';
};

// 获取审核状态标签
const getAuditStatusLabel = (auditStatus?: string) => {
  const labels: Record<string, string> = {
    draft: '草稿',
    pending_platform_review: '待发行方复核',
    platform_approved: '待持牌券商复核',
    platform_rejected: '发行方退回补正',
    pending_sfc_review: '持牌券商复核中',
    sfc_approved: '待管理后台首发审核',
    sfc_rejected: '持牌券商退回补正',
    approved: '首发审核通过',
    rejected: '已拒绝',
    revision: '待修改',
    minting: 'RWA代币化中',
    trading: '已上线投资者门户',
  };
  return labels[auditStatus || ''] || '';
};

// 获取审核状态徽章样式
const getAuditStatusBadgeClass = (auditStatus?: string) => {
  const classes: Record<string, string> = {
    draft: 'bg-gray-100 text-gray-700',
    pending_platform_review: 'bg-violet-100 text-violet-700',
    platform_approved: 'bg-sky-100 text-sky-700',
    platform_rejected: 'bg-orange-100 text-orange-700',
    pending_sfc_review: 'bg-indigo-100 text-indigo-700',
    sfc_approved: 'bg-emerald-100 text-emerald-700',
    sfc_rejected: 'bg-red-100 text-red-700',
    approved: 'bg-emerald-100 text-emerald-700',
    rejected: 'bg-red-100 text-red-700',
    revision: 'bg-amber-100 text-amber-700',
    minting: 'bg-purple-100 text-purple-700',
    trading: 'bg-emerald-100 text-emerald-700',
  };
  return classes[auditStatus || ''] || 'bg-gray-100 text-gray-700';
};

const deliveryStatusConfig: Record<DeliveryStatus, { label: string; className: string }> = {
  completed: { label: '已完成', className: 'bg-emerald-100 text-emerald-700' },
  pending: { label: '进行中', className: 'bg-blue-100 text-blue-700' },
  rejected: { label: '需补正', className: 'bg-red-100 text-red-700' },
  not_started: { label: '未开始', className: 'bg-slate-100 text-slate-700' },
};

function getIntermediaryDeliveries(assetId: string): IntermediaryDelivery[] {
  const base: IntermediaryDelivery[] = [
    {
      intermediaryType: 'law_firm',
      role: '律师事务所',
      institution: '金杜律师事务所',
      ownerCode: 'RWA-LAW-KING-002',
      status: 'completed',
      progress: 100,
      requiredFiles: 3,
      uploadedFiles: 3,
      approvedFiles: 3,
      latestUpdate: '2026-05-23 12:40',
      pendingAction: '无待处理事项',
      files: [
        { name: '法律意见书.pdf', status: 'completed', updatedAt: '2026-05-22 10:20', note: '已通过管理后台文件审核' },
        { name: '风险披露条款审阅意见.docx', status: 'completed', updatedAt: '2026-05-23 12:40', note: '已归档至资产资料包' },
        { name: '销售辖区限制说明.pdf', status: 'completed', updatedAt: '2026-05-23 09:30', note: '已通过' },
      ],
    },
    {
      intermediaryType: 'accounting_firm',
      role: '会计事务所',
      institution: '德勤会计师事务所',
      ownerCode: 'RWA-ACC-DTT-004',
      status: assetId === '2' ? 'rejected' : 'pending',
      progress: assetId === '2' ? 67 : 80,
      requiredFiles: 3,
      uploadedFiles: assetId === '2' ? 2 : 3,
      approvedFiles: assetId === '2' ? 1 : 2,
      latestUpdate: assetId === '2' ? '2026-05-29 16:20' : '2026-05-26 11:00',
      pendingAction: assetId === '2' ? '补充底层债券估值复核说明' : '等待管理后台审核最新审计报告',
      files: [
        { name: '底层资产估值报告.pdf', status: assetId === '2' ? 'rejected' : 'pending', updatedAt: '2026-05-29 16:20', note: assetId === '2' ? '管理后台要求补充估值模型假设' : '待审核' },
        { name: '审计报告.pdf', status: 'completed', updatedAt: '2026-05-25 14:15', note: '已通过' },
        { name: '资产负债核验清单.xlsx', status: assetId === '2' ? 'not_started' : 'completed', updatedAt: assetId === '2' ? '-' : '2026-05-26 11:00', note: assetId === '2' ? '待上传' : '已通过' },
      ],
    },
    {
      intermediaryType: 'licensed_entity',
      role: '持牌券商',
      institution: '香港虚拟资产服务有限公司',
      ownerCode: 'RWA-LIC-HKVA-001',
      status: assetId === '2' ? 'pending' : 'completed',
      progress: assetId === '2' ? 75 : 100,
      requiredFiles: 4,
      uploadedFiles: assetId === '2' ? 3 : 4,
      approvedFiles: assetId === '2' ? 2 : 4,
      latestUpdate: '2026-05-30 10:10',
      pendingAction: assetId === '2' ? '等待副募资钱包报备文件审核' : '无待处理事项',
      files: [
        { name: '主募资钱包地址报备.pdf', status: 'completed', updatedAt: '2026-05-25 16:10', note: '主钱包已报备' },
        { name: '副募资钱包地址报备.pdf', status: assetId === '2' ? 'pending' : 'completed', updatedAt: '2026-05-30 10:10', note: assetId === '2' ? '待管理后台审核' : '已通过' },
        { name: '代币托管协议.pdf', status: 'completed', updatedAt: '2026-05-24 15:00', note: '已归档' },
        { name: '链上合约部署确认.pdf', status: assetId === '2' ? 'not_started' : 'completed', updatedAt: assetId === '2' ? '-' : '2026-05-31 09:20', note: assetId === '2' ? '审核通过后生成' : '已完成' },
      ],
    },
  ];

  return base;
}

function getProjectUpdates(assetId: string): ProjectUpdateRecord[] {
  return [
    {
      id: 'upd-issuer-001',
      title: '发行方更新资产发行申请资料',
      source: '发行方',
      updatedAt: '2026-05-28 09:30',
      status: 'pending',
      description: assetId === '2' ? '已补充销售限制说明和投资者适当性条款，等待平台复核。' : '发行申请资料已同步至管理后台。',
    },
    {
      id: 'upd-law-001',
      title: '律师事务所上传法律意见书',
      source: '金杜律师事务所',
      updatedAt: '2026-05-23 12:40',
      status: 'completed',
      description: '法律意见书、销售辖区限制和风险披露审阅意见已完成。',
    },
    {
      id: 'upd-wallet-001',
      title: '持牌券商维护募资钱包',
      source: '香港虚拟资产服务有限公司',
      updatedAt: '2026-05-30 10:10',
      status: assetId === '2' ? 'pending' : 'completed',
      description: assetId === '2' ? '主钱包已通过，副钱包报备文件待管理后台审核。' : '主副募资钱包均已报备。',
    },
  ];
}

function getDynamicLifecycleSteps(
  asset: Asset,
  deliveries: IntermediaryDelivery[],
  projectUpdates: ProjectUpdateRecord[],
  pendingTaskHints: PendingTaskHint[],
): LifecycleStep[] {
  const completedDeliveries = deliveries.filter((item) => item.status === 'completed').length;
  const blockedDeliveries = deliveries.filter((item) => item.status === 'rejected').length;
  const pendingDeliveries = deliveries.filter((item) => item.status === 'pending' || item.status === 'not_started').length;
  const latestUpdate = projectUpdates[0]?.updatedAt || asset.createdAt;

  return [
    {
      key: 'issuer-submit',
      step: '发行申请提交',
      date: asset.createdAt,
      status: 'completed',
      icon: '📝',
      desc: '发行方已提交RWA资产基础资料、底层资产信息、代币参数与参与中介机构指派方案。',
    },
    {
      key: 'intermediary-collaboration',
      step: '中介机构协作',
      date: latestUpdate,
      status: blockedDeliveries > 0 ? 'current' : pendingDeliveries > 0 ? 'current' : 'completed',
      icon: blockedDeliveries > 0 ? '⚠️' : pendingDeliveries > 0 ? '🤝' : '✅',
      desc:
        blockedDeliveries > 0
          ? `当前有 ${blockedDeliveries} 个参与方存在补正事项，${pendingTaskHints.length > 0 ? '请优先跟进待补文件。' : '请协调相关机构重新提交资料。'}`
          : pendingDeliveries > 0
            ? `已有 ${completedDeliveries} 个参与方完成交付，仍有 ${pendingDeliveries} 个参与方任务、文件或钱包报备在处理中。`
            : `全部 ${deliveries.length} 个参与方交付已完成，发行方可发起内部复核并提交持牌券商复核。`,
    },
    {
      key: 'broker-review',
      step: '持牌券商复核',
      date: latestUpdate,
      status: blockedDeliveries > 0 || pendingDeliveries > 0 ? 'upcoming' : 'current',
      icon: blockedDeliveries > 0 || pendingDeliveries > 0 ? '🧾' : '🔍',
      desc:
        blockedDeliveries > 0 || pendingDeliveries > 0
          ? '待全部中介任务完成并由发行方复核通过后，提交持牌券商逐项审核发行方与各参与方资料。'
          : '发行方复核完成后，持牌券商将审核项目所有参与方提交的全部资料，并确认后续代币化准备。',
    },
    {
      key: 'admin-review',
      step: '管理后台首发审核',
      date: asset.auditStatus === 'trading' ? asset.createdAt : latestUpdate,
      status: asset.auditStatus === 'approved' || asset.auditStatus === 'trading' ? 'completed' : blockedDeliveries > 0 || pendingDeliveries > 0 ? 'upcoming' : 'current',
      icon: asset.auditStatus === 'approved' || asset.auditStatus === 'trading' ? '🏢' : '📋',
      desc:
        asset.auditStatus === 'approved' || asset.auditStatus === 'trading'
          ? '管理后台已完成首发审核，项目进入待持牌券商发起 RWA代币化申请阶段。'
          : blockedDeliveries > 0 || pendingDeliveries > 0
            ? '待持牌券商复核通过后，由管理后台逐项审核发行申请、参与方资料与协作状态。'
            : '持牌券商复核通过后，项目将提交管理后台进行首发审核。',
    },
    {
      key: 'tokenization-and-listing',
      step: 'RWA代币化、申请上线与上线审核',
      date: asset.auditStatus === 'trading' ? asset.createdAt : '待首发审核通过',
      status: asset.auditStatus === 'trading' ? 'current' : asset.auditStatus === 'approved' ? 'current' : 'upcoming',
      icon: asset.auditStatus === 'trading' ? '🚀' : asset.auditStatus === 'approved' ? '⛓️' : '🏪',
      desc:
        asset.auditStatus === 'trading'
          ? '项目已完成RWA代币化并上线投资者门户，进入认购、持仓、分红与持续信息披露阶段。'
          : asset.auditStatus === 'approved'
            ? '首发审核通过后，持牌券商将发起 RWA代币化申请；管理后台完成合约部署后，持牌券商再申请上线投资者门户，并由管理后台完成上线审核。'
            : '待管理后台首发审核通过后，项目才会进入 RWA代币化申请、合约部署、上线申请和上线审核流程。',
    },
  ];
}

export default function IssuerAssetDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [investors, setInvestors] = useState<Investor[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [showInvestorList, setShowInvestorList] = useState(false);
  const [issuerUpdateReviews, setIssuerUpdateReviews] = useState<IssuerUpdateReviewRecord[]>([]);
  const [previewDocument, setPreviewDocument] = useState<AssetDocumentRecord | null>(null);
  const [showProviderDialog, setShowProviderDialog] = useState(false);
  const [showTaskDialog, setShowTaskDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [providerReason, setProviderReason] = useState('根据当前项目进度调整服务机构分工与主协作机构。');
  const [taskTypeDraft, setTaskTypeDraft] = useState('补充更新审计报告');
  const [taskDescriptionDraft, setTaskDescriptionDraft] = useState('请结合当前 RWA 资产审核意见，更新并重新提交审计报告及说明材料。');
  const [taskDueDate, setTaskDueDate] = useState(() => formatFutureDate(7));
  const [selectedTaskProviderId, setSelectedTaskProviderId] = useState('');
  const [providerSelectionMap, setProviderSelectionMap] = useState<Record<string, { selected: boolean; isPrimary: boolean }>>({});
  const [changeLogsVersion, setChangeLogsVersion] = useState(0);
  const [issuerDocumentReviews, setIssuerDocumentReviews] = useState<Record<string, AssetDocumentRecord['status']>>({});
  const { getProductNAV, getNAVHistory } = useNAVData();
  const workflowSignal = useRwaWorkflowStateSignal();
  const walletPackageSignal = useLicensedBrokerWalletPackageSignal();

  useEffect(() => {
    setMounted(true);
    const loadAsset = async () => {
      await new Promise(resolve => setTimeout(resolve, 500));

      const dynamicProduct = getStoredProducts().find((product) => product.id === params.id);
      if (dynamicProduct) {
        const loadedDynamicAsset = mapProductToAsset(dynamicProduct);
        const navSummary = getProductNAV(params.id as string);
        if (navSummary) {
          loadedDynamicAsset.nav = navSummary.currentNAV;
          loadedDynamicAsset.navChange24h = navSummary.change24h;
        }
        setAsset(loadedDynamicAsset);
        setInvestors(buildInvestorsForAssetState(loadedDynamicAsset));
        setTransactions(buildTransactionsForAssetState(loadedDynamicAsset));
        const dynamicDeliveries = getDynamicIntermediaryDeliveries(dynamicProduct);
        const dynamicUpdates = getDynamicProjectUpdates(dynamicProduct, dynamicDeliveries);
        setIssuerUpdateReviews(getIssuerUpdateReviewRecords(dynamicProduct, dynamicUpdates));
        setLoading(false);
        return;
      }

      // 根据产品ID返回不同状态的数据
      const productConfigs: Record<string, Partial<Asset>> = {
        '1': { status: 'active', auditStatus: 'trading', name: 'Global USD Money Market Fund', code: 'MMF-Global-USD' },
        '2': { status: 'pending_review', auditStatus: 'revision', name: '亚洲美元债券优选基金', code: 'ASF-Asia-USD' },
        '3': { status: 'pending_review', auditStatus: 'pending_sfc_review', name: '亚太科技股权基金', code: 'APE-Tech-APAC' },
        '5': { status: 'approved', auditStatus: 'approved', name: '全球AI算力ETF', code: 'AIE-ETF-Global' },
        '4': { status: 'pending_launch', auditStatus: undefined, name: 'Global Real Estate Fund', code: 'CE-Global-RE' },
      };
      
      const config = productConfigs[params.id as string] || productConfigs['1'];
      
      // 从 NAV 上下文获取数据
      const navSummary = getProductNAV(params.id as string);
      const currentNAV = navSummary?.currentNAV ?? (config.status === 'active' ? 1.0234 : 0);
      const change24h = navSummary?.change24h ?? (config.status === 'active' ? 0.0012 : 0);
      
      const loadedAsset: Asset = {
        id: params.id as string,
        name: config.name || 'Global USD Money Market Fund',
        code: config.code || 'MMF-Global-USD',
        type: 'Money Market Fund',
        status: config.status || 'active',
        auditStatus: config.auditStatus,
        description: 'A diversified money market fund investing in high-quality short-term debt instruments, including government securities, commercial paper, and bank deposits.',
        totalShares: config.status === 'active' ? 15234789.23 : 0,
        nav: currentNAV,
        navChange24h: change24h,
        marketCap: config.status === 'active' ? 15593000 : 0,
        investorCount: config.status === 'active' ? 1523 : 0,
        whitelistCount: config.status === 'active' ? 1860 : config.status === 'pending_review' ? 128 : 0,
        subscribedShares: config.status === 'active' ? 15234789.23 : config.status === 'pending_review' ? 4280000 : 0,
        pendingSubscriptionShares: config.status === 'active' ? 0 : config.status === 'pending_review' ? 8570000 : 0,
        chainId: 'ethereum',
        contractAddress: config.status === 'active' ? '0x1234567890abcdef1234567890abcdef12345678' : '',
        createdAt: '2026-01-15',
        underlyingAssetJurisdiction: params.id === '2' ? '中国香港 / 新加坡' : '中国香港',
        documents: [
          createFallbackDocumentRecord(`${params.id}_issuer_memorandum`, '发行说明书', '发行方', '产品披露', '2026-02-18', 'approved', '发行说明书版本，补充募集结构与风险揭示。'),
          createFallbackDocumentRecord(`${params.id}_issuer_kyb`, '发行方 KYB 资料包', '发行方', '主体资料', '2026-02-12', 'approved', 'KYB 主体资料版本，补充授权签字人与注册证明。'),
          createFallbackDocumentRecord(`${params.id}_initial_nav`, '估值复核报告', '会计事务所', '估值报告', '2026-02-20', config.status === 'pending_review' ? 'pending' : 'approved', '估值复核报告版本，补充估值假设、净值口径与复核说明。'),
          createFallbackDocumentRecord(`${params.id}_legal_opinion`, '法律意见书', '律师事务所', '法律意见', '2026-02-17', config.status === 'pending_review' ? 'pending' : 'approved', '法律意见版本，补充销售辖区与合规限制说明。'),
          createFallbackDocumentRecord(`${params.id}_wallet_filing`, '主募资钱包报备审批文件', '持牌券商', '钱包报备', '2026-02-16', config.status === 'pending_review' ? 'pending' : 'approved', '钱包报备文件版本，补充主副钱包安排与回执。'),
          createFallbackDocumentRecord(`${params.id}_ops_plan`, '代币运营与白名单方案', '持牌券商', '运营方案', '2026-02-21', config.status === 'pending_review' ? 'pending' : 'approved', '运营方案版本，补充投资者运营与公告通知流程。'),
        ],
      };
      
      setAsset(loadedAsset);
      setInvestors(buildInvestorsForAssetState(loadedAsset));
      setTransactions(buildTransactionsForAssetState(loadedAsset));
      setIssuerUpdateReviews([]);
      
      setLoading(false);
    };
    loadAsset();
  }, [getProductNAV, params.id]);

  const approvedIntermediaries = getAllApprovedIntermediaries();
  const availableProvidersForAsset = approvedIntermediaries.filter((item) => (
    item.type === 'law_firm' ||
    item.type === 'accounting_firm' ||
    item.type === 'security_audit_firm' ||
    item.type === 'fund_secretary' ||
    item.type === 'licensed_entity'
  ));
  const selectableProvidersForAsset = [
    ...availableProvidersForAsset,
    ...((asset?.serviceProviders || [])
      .filter((provider) => (
        PROVIDER_ROLE_ORDER.includes(provider.type as AssignableIntermediaryType) &&
        !availableProvidersForAsset.some((item) => (
          item.id === provider.id || (item.type === provider.type && item.name === provider.name)
        ))
      ))
      .map((provider): Intermediary => ({
        id: provider.id,
        name: provider.name,
        type: provider.type as AssignableIntermediaryType,
        licenseNumber: provider.licenseNumber,
        contactPerson: provider.contactPerson || '待补充联系人',
        contactEmail: provider.contactEmail || 'pending@example.com',
        address: '当前资产历史服务机构',
        documents: [],
        status: 'approved',
        registeredAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }))),
  ];
  const dynamicProduct = asset ? getStoredProducts().find((product) => product.id === asset.id) || null : null;
  const enabledProviderTypes = dynamicProduct ? new Set(dynamicProduct.enabledServiceProviderTypes || []) : new Set<AssignableIntermediaryType>();
  const activeProjectProviders = selectableProvidersForAsset.filter((provider) => asset?.serviceProviders?.some((item) => (
    item.id === provider.id || (item.type === provider.type && item.name === provider.name)
  )));
  const groupedAssetProviders = groupProvidersByRole(
    [...(asset?.serviceProviders || [])].sort((left, right) => {
      if (left.isPrimary !== right.isPrimary) return left.isPrimary ? -1 : 1;
      return left.name.localeCompare(right.name, 'zh-CN');
    }),
  );
  const groupedAvailableProviders = PROVIDER_ROLE_ORDER.map((providerType) => {
    const selectedIds = new Set(
      (asset?.serviceProviders || [])
        .filter((provider) => provider.type === providerType)
        .map((provider) => provider.id),
    );
    const selectedNames = new Set(
      (asset?.serviceProviders || [])
        .filter((provider) => provider.type === providerType)
        .map((provider) => provider.name),
    );
    const providers = selectableProvidersForAsset
      .filter((provider) => provider.type === providerType)
      .sort((left, right) => {
        const leftSelected = selectedIds.has(left.id) || selectedNames.has(left.name);
        const rightSelected = selectedIds.has(right.id) || selectedNames.has(right.name);
        if (leftSelected !== rightSelected) return leftSelected ? -1 : 1;
        return left.name.localeCompare(right.name, 'zh-CN');
      })
      .map((provider) => {
        const matched = asset?.serviceProviders?.find((item) => (
          item.id === provider.id || (item.type === provider.type && item.name === provider.name)
        ));
        return {
          id: provider.id,
          name: provider.name,
          type: provider.type,
          licenseNumber: provider.licenseNumber,
          contactPerson: provider.contactPerson,
          contactEmail: provider.contactEmail,
          isPrimary: Boolean(matched?.isPrimary),
          agreementName: matched?.agreementName,
          primaryScopeLabel: matched?.primaryScopeLabel,
        };
      });

    return {
      type: providerType,
      label: INTERMEDIARY_TYPE_CONFIG[providerType].label,
      description: DELIVERY_ROLE_NOTE[providerType],
      providers,
    } satisfies GroupedProviderBucket;
  });
  const providerDialogSelectedCount = Object.values(providerSelectionMap).filter((item) => item.selected).length;
  const providerDialogEnabledRoleCount = PROVIDER_ROLE_ORDER.filter((providerType) => (
    selectableProvidersForAsset.some((provider) => provider.type === providerType && providerSelectionMap[provider.id]?.selected)
  )).length;
  const providerDialogMissingPrimaryRoles = PROVIDER_ROLE_ORDER.filter((providerType) => {
    const selectedInRole = selectableProvidersForAsset.filter((provider) => provider.type === providerType && providerSelectionMap[provider.id]?.selected);
    return selectedInRole.length > 0 && !selectedInRole.some((provider) => providerSelectionMap[provider.id]?.isPrimary);
  }).map((providerType) => INTERMEDIARY_TYPE_CONFIG[providerType].label);
  const effectiveSelectedTaskProviderId = useMemo(() => {
    if (selectedTaskProviderId && activeProjectProviders.some((provider) => provider.id === selectedTaskProviderId)) {
      return selectedTaskProviderId;
    }
    return asset?.serviceProviders?.[0]?.id || activeProjectProviders[0]?.id || '';
  }, [activeProjectProviders, asset?.serviceProviders, selectedTaskProviderId]);

  useEffect(() => {
    if (!asset) return;
    const nextMap: Record<string, { selected: boolean; isPrimary: boolean }> = {};
    selectableProvidersForAsset.forEach((provider) => {
      const matched = asset.serviceProviders?.find((item) => (
        item.id === provider.id || (item.type === provider.type && item.name === provider.name)
      ));
      nextMap[provider.id] = {
        selected: !!matched,
        isPrimary: !!matched?.isPrimary,
      };
    });
    setProviderSelectionMap(nextMap);
    setSelectedTaskProviderId((prev) => prev || asset.serviceProviders?.[0]?.id || activeProjectProviders[0]?.id || '');
  }, [asset, changeLogsVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!showTaskDialog) return;
    if (!effectiveSelectedTaskProviderId) return;
    if (selectedTaskProviderId === effectiveSelectedTaskProviderId) return;
    setSelectedTaskProviderId(effectiveSelectedTaskProviderId);
  }, [effectiveSelectedTaskProviderId, selectedTaskProviderId, showTaskDialog]);

  useEffect(() => {
    const storedReviews = readIssuerDocumentReviews();
    setIssuerDocumentReviews(storedReviews[params.id as string] || {});
  }, [params.id]);

  // Show loading spinner during SSR or while data is loading
  if (!mounted || loading || !asset) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center">
        <div className="text-center">
          <div className="h-12 w-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-500">加载中...</p>
        </div>
      </div>
    );
  }

  const launched = isAssetLaunched(asset.status, asset.auditStatus);
  const pending = isAssetPending(asset.status, asset.auditStatus);
  const intermediaryDeliveries = dynamicProduct ? getDynamicIntermediaryDeliveries(dynamicProduct) : getIntermediaryDeliveries(asset.id);
  const projectUpdates = dynamicProduct ? getDynamicProjectUpdates(dynamicProduct, intermediaryDeliveries) : getProjectUpdates(asset.id);
  const completedDeliveries = intermediaryDeliveries.filter(item => item.status === 'completed').length;
  const blockedDeliveries = intermediaryDeliveries.filter(item => item.status === 'rejected').length;
  const pendingDeliveries = intermediaryDeliveries.filter(item => item.status === 'pending' || item.status === 'not_started').length;
  const overallProgress = intermediaryDeliveries.length > 0
    ? Math.round(intermediaryDeliveries.reduce((sum, item) => sum + item.progress, 0) / intermediaryDeliveries.length)
    : 0;
  const pendingTaskHints = getPendingTaskHints(asset.id);
  const providerChangeLogs = getServiceProviderChangeLogs(asset.id);
  const notificationSummary = getAssetNotificationSummary(asset.id);
  const taskOperations = getTaskOperationLogs({ assetId: asset.id });
  void workflowSignal;
  void walletPackageSignal;
  const workflowState = getRwaWorkflowState(asset.id, dynamicProduct);
  const workflowSteps = getWorkflowStepSummary(workflowState);
  const activeAssignments = getStoredIssuerTaskAssignments().filter((assignment) => assignment.assetId === asset.id);
  const taskStatusSummary = {
    assigned: activeAssignments.filter((assignment) => assignment.status === 'assigned').length,
    inProgress: activeAssignments.filter((assignment) => assignment.status === 'in_progress').length,
    completed: activeAssignments.filter((assignment) => assignment.status === 'completed').length,
    blocked: activeAssignments.filter((assignment) => assignment.status === 'blocked').length,
  };
  const groupedPendingTaskHints = pendingTaskHints.reduce<Record<string, PendingTaskHint[]>>((groups, task) => {
    if (!groups[task.role]) groups[task.role] = [];
    groups[task.role].push(task);
    return groups;
  }, {});
  const incompleteDeliveries = intermediaryDeliveries.filter((item) => item.status !== 'completed');
  const lifecycleSteps = getDynamicLifecycleSteps(asset, intermediaryDeliveries, projectUpdates, pendingTaskHints);
  const hasCollaborationData = intermediaryDeliveries.length > 0;
  const licensedBrokerDelivery = intermediaryDeliveries.find((delivery) => delivery.intermediaryType === 'licensed_entity');
  const licensedBrokerWalletFiles = licensedBrokerDelivery?.files.filter((file) => file.reviewSource === 'wallet_package') || [];
  const licensedBrokerWalletSummary = {
    total: LICENSED_BROKER_WALLET_REQUIREMENTS.length,
    pending: licensedBrokerWalletFiles.filter((file) => file.status === 'pending' || file.status === 'not_started').length,
    approved: licensedBrokerWalletFiles.filter((file) => file.status === 'completed').length,
    rejected: licensedBrokerWalletFiles.filter((file) => file.status === 'rejected').length,
  };
  const licensedBrokerWalletBlocked =
    workflowState.issuerSubmissionStage === 'submitted_to_broker' ||
    workflowState.issuerSubmissionStage === 'submitted_to_admin' ||
    workflowState.adminInitialReviewStatus === 'approved';
  const showOperationalMetrics = Boolean(dynamicProduct) || launched || pending;
  const hasWorkflowDemoData = Boolean(dynamicProduct) || launched || pending;
  const navSummaryForView = getProductNAV(params.id as string);
  const navHistoryForView = getNAVHistory(params.id as string);
  const demoNavDate = new Date().toISOString().slice(0, 10);
  const fallbackNavSummary = {
    currentNAV: asset.nav,
    previousNAV: Math.max(asset.nav - 0.0042, 0.0001),
    change24h: asset.navChange24h || 0.41,
    lastUpdateDate: asset.navDate || demoNavDate,
    lastUpdateTime: `${asset.navDate || demoNavDate} 18:00:00`,
  };
  const displayNavSummary = navSummaryForView || fallbackNavSummary;
  const fallbackNavHistory = navHistoryForView.length > 0 ? navHistoryForView : [
    {
      id: `fallback_nav_${asset.id}_1`,
      productId: asset.id,
      productCode: asset.code,
      nav: asset.nav,
      previousNav: Math.max(asset.nav - 0.003, 0.0001),
      changeRate: 0.3,
      navDate: asset.navDate || demoNavDate,
      updateTime: `${asset.navDate || demoNavDate} 18:00:00`,
      updatedBy: '基金秘书',
      note: '基金秘书维护并同步的净值披露样例',
      type: 'manual' as const,
      auditReportName: asset.initialNavReportName || `${asset.code}_估值复核报告.pdf`,
      auditReportSize: '2.1 MB',
      auditReportUploadedAt: `${asset.navDate || demoNavDate} 17:10:00`,
    },
    {
      id: `fallback_nav_${asset.id}_2`,
      productId: asset.id,
      productCode: asset.code,
      nav: Math.max(asset.nav - 0.003, 0.0001),
      previousNav: Math.max(asset.nav - 0.007, 0.0001),
      changeRate: 0.4,
      navDate: demoNavDate,
      updateTime: `${demoNavDate} 18:00:00`,
      updatedBy: '基金秘书',
      note: '基金秘书维护并同步的历史净值样例',
      type: 'manual' as const,
      auditReportName: `${asset.code}_历史估值复核说明.pdf`,
      auditReportSize: '1.9 MB',
      auditReportUploadedAt: `${demoNavDate} 16:40:00`,
    },
  ];
  const fallbackLiquidationRecords = [
    {
      id: `liquidation_demo_${asset.id}_1`,
      title: '阶段性清算评估记录',
      date: '2026-05-20',
      status: '评估中',
      detail: '已完成底层资产估值核对，等待基金秘书与会计事务所确认最终分配口径。',
    },
    {
      id: `liquidation_demo_${asset.id}_2`,
      title: '投资者通知预案',
      date: '2026-05-24',
      status: '待发布',
      detail: '持牌券商已准备清算通知模板，待管理后台确认后批量发送。',
    },
  ];
  const groupedDocuments = asset.documents.reduce<Record<IssuerDocumentGroupKey, Asset['documents']>>((groups, document) => {
    const key = getIssuerDocumentGroup(document.name);
    if (!groups[key]) groups[key] = [];
    groups[key].push(document);
    return groups;
  }, {
    issuer: [],
    law_firm: [],
    accounting_firm: [],
    licensed_entity: [],
    security_audit_firm: [],
    other: [],
  });
  const visibleDocumentGroups = (Object.keys(groupedDocuments) as IssuerDocumentGroupKey[]).filter((key) => groupedDocuments[key].length > 0);

  const handleDownloadDocument = (doc: { name: string; url: string }) => {
    const content = [
      'RWA 资产发行系统 - 发行方资料下载',
      `资产名称：${asset.name}`,
      `资产代码：${asset.code}`,
      `资料名称：${doc.name}`,
      '',
      getIssuerDocumentPreviewSummary(doc.name),
      '',
      '当前为演示环境下载内容。接入真实文件服务后，此处将下载原始归档文件。',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${doc.name}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const operationalMetrics = {
    whitelistCount: asset.whitelistCount ?? Math.ceil(asset.investorCount * 1.18),
    subscribedShares: asset.subscribedShares ?? Math.max(0, Math.round((asset.marketCap / Math.max(asset.nav, 0.0001)) * 100) / 100),
    pendingSubscriptionShares: asset.pendingSubscriptionShares ?? Math.max(
      0,
      Math.round((Math.max(asset.totalShares, Math.round((asset.marketCap / Math.max(asset.nav, 0.0001)) * 100) / 100) - Math.round((asset.marketCap / Math.max(asset.nav, 0.0001)) * 100) / 100) * 100) / 100,
    ),
  };

  const handleSaveProviders = () => {
    if (!dynamicProduct) {
      toast.error('当前资产暂不支持变更服务机构');
      return;
    }
    const nextGroups: Partial<Record<AssignableIntermediaryType, Array<{ intermediary: Intermediary; isPrimary: boolean }>>> = {};
    let totalSelected = 0;
    let hasValidationError = false;

    PROVIDER_ROLE_ORDER.forEach((providerType) => {
      if (hasValidationError) return;
      const selectedInRole = selectableProvidersForAsset
        .filter((provider) => provider.type === providerType && providerSelectionMap[provider.id]?.selected)
        .map((provider) => ({
          intermediary: provider,
          isPrimary: Boolean(providerSelectionMap[provider.id]?.isPrimary),
        }));

      if (selectedInRole.length === 1 && !selectedInRole[0].isPrimary) {
        selectedInRole[0] = { ...selectedInRole[0], isPrimary: true };
      }

      const primaryCount = selectedInRole.filter((item) => item.isPrimary).length;
      if (selectedInRole.length > 0 && primaryCount === 0) {
        selectedInRole[0] = { ...selectedInRole[0], isPrimary: true };
      }

      if (selectedInRole.length > 0 && selectedInRole.filter((item) => item.isPrimary).length > 1) {
        toast.error(`${INTERMEDIARY_TYPE_CONFIG[providerType].label}只能保留 1 家角色主服务机构`);
        hasValidationError = true;
        return;
      }

      if (enabledProviderTypes.has(providerType) && selectedInRole.length === 0) {
        toast.error(`请至少保留 1 家${INTERMEDIARY_TYPE_CONFIG[providerType].label}`, {
          description: '已启用过的中介角色不能被清空，请先补充新的机构再保存。',
        });
        hasValidationError = true;
        return;
      }

      nextGroups[providerType] = selectedInRole;
      totalSelected += selectedInRole.length;
    });

    if (hasValidationError) {
      return;
    }

    if (totalSelected === 0) {
      toast.error('请至少选择一家服务机构', {
        description: '当前资产需要至少保留一个参与服务机构。',
      });
      return;
    }
    if (!providerReason.trim()) {
      toast.error('请填写变更原因');
      return;
    }

    updateProductServiceProviders({
      productId: dynamicProduct.id,
      providerGroups: nextGroups,
      changedBy: 'RWA项目方运营经理',
      reason: providerReason.trim(),
    });

    const refreshed = getStoredProducts().find((product) => product.id === dynamicProduct.id);
    if (refreshed) {
      const nextAsset = mapProductToAsset(refreshed);
      const navSummary = getProductNAV(params.id as string);
      if (navSummary) {
        nextAsset.nav = navSummary.currentNAV;
        nextAsset.navChange24h = navSummary.change24h;
      }
      setAsset(nextAsset);
    }
    setChangeLogsVersion((prev) => prev + 1);
    toast.success('服务机构变更已同步', {
      description: `${asset.name} 的服务机构名单已更新，并已同步到对应机构后台。`,
    });
    setShowProviderDialog(false);
  };

  const handleAssignTaskFromAsset = () => {
    const target = activeProjectProviders.find((provider) => provider.id === effectiveSelectedTaskProviderId);
    if (!target) {
      toast.error('请先选择目标服务机构', {
        description: '当前资产下暂无可接收任务的服务机构，或目标机构未正确选中。',
      });
      return;
    }
    if (!taskTypeDraft.trim()) {
      toast.error('请填写任务名称');
      return;
    }
    if (!taskDescriptionDraft.trim()) {
      toast.error('请填写任务说明');
      return;
    }
    if (!taskDueDate.trim()) {
      toast.error('请填写截止日期');
      return;
    }

    const createdAssignment = assignTaskAndNotify({
      productId: asset.id,
      intermediary: target as Intermediary,
      taskType: taskTypeDraft.trim(),
      description: taskDescriptionDraft.trim(),
      dueDate: taskDueDate,
      assignedBy: 'RWA项目方运营经理',
      deliverables: ['执行回执', '更新文件', '补充说明'],
    });
    if (!createdAssignment) {
      toast.error('任务发布失败', {
        description: '当前服务机构类型暂不支持接收该任务，请更换目标机构后重试。',
      });
      return;
    }
    toast.success('任务已同步到服务机构后台', {
      description: `${target.name} 已收到 ${asset.name} 的「${taskTypeDraft}」任务。`,
    });
    upsertRwaWorkflowState(asset.id, {
      collaborationStatus: 'materials_in_progress',
      issuerSubmissionStage: 'collaboration_in_progress',
      latestStatusNote: `发行方已向 ${target.name} 下发协作任务：${taskTypeDraft}。`,
      lastUpdatedBy: '发行方',
    }, dynamicProduct);
    setChangeLogsVersion((prev) => prev + 1);
    setShowTaskDialog(false);
  };

  const handleSubmitToBrokerReview = () => {
    if (!dynamicProduct) return;
    const hasBlocking = blockedDeliveries > 0 || pendingDeliveries > 0;
    if (hasBlocking) {
      toast.error('仍有中介机构资料待处理', {
        description: '请先完成所有中介机构文件审核并确认协作状态为已齐备。',
      });
      return;
    }
    upsertRwaWorkflowState(asset.id, {
      collaborationStatus: 'ready_for_broker_review',
      issuerSubmissionStage: 'submitted_to_broker',
      adminInitialReviewStatus: 'pending',
      tokenizationStatus: 'not_ready',
      latestStatusNote: '发行方已完成全部中介机构文件复核，并提交持牌券商后台审核。',
      lastUpdatedBy: '发行方',
    }, dynamicProduct);
    toast.success('已提交持牌券商后台审核', {
      description: '持牌券商会在项目管理与代币化执行页看到该项目进入待审核状态。',
    });
  };

  const handleIssuerReviewUpdate = (recordId: string, action: 'approve' | 'reject') => {
    const next: IssuerUpdateReviewRecord[] = issuerUpdateReviews.map((record) => (
      record.id === recordId
        ? {
            ...record,
            status: (action === 'approve' ? 'approved' : 'rejected') as IssuerUpdateReviewRecord['status'],
            reviewer: '发行方产品经理',
            reviewedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
            reviewNote: action === 'approve' ? '发行方已确认该更新内容并允许继续生效。' : '发行方已驳回该更新，请相关服务机构按要求重新提交。',
          }
        : record
    ));
    setIssuerUpdateReviews(next);
    saveIssuerUpdateReviews(next);
    toast.success(action === 'approve' ? '发行方已通过更新' : '发行方已驳回更新');
  };

  const handleIssuerDocumentReview = (documentId: string, status: AssetDocumentRecord['status']) => {
    const targetDoc = asset.documents.find((doc) => doc.id === documentId);
    const nextReviews = {
      ...issuerDocumentReviews,
      [documentId]: status,
    };
    setIssuerDocumentReviews(nextReviews);
    saveIssuerDocumentReviews(asset.id, nextReviews);

    const intermediaryType = targetDoc ? mapIssuerDocumentSourceToIntermediaryType(targetDoc.source) : null;
    if (intermediaryType) {
      updateIssuerTaskAssignmentsForAssetAndType(
        asset.id,
        intermediaryType,
        {
          status: status === 'approved' ? 'completed' : 'blocked',
          rejectReason: status === 'rejected' ? `发行方已驳回文件「${targetDoc?.name || documentId}」，请补正后重新提交。` : undefined,
        },
        status === 'rejected' ? `发行方已驳回文件「${targetDoc?.name || documentId}」，请补正后重新提交。` : undefined,
      );
    }

    toast.success(status === 'approved' ? '发行方已通过文件' : '发行方已驳回文件', {
      description: targetDoc ? `${targetDoc.name} 的审核结果已同步保存。` : '当前文件的审核结果已同步保存。',
    });
  };

  const handleLicensedBrokerWalletReview = (walletType: string, status: AssetDocumentRecord['status']) => {
    const walletPackage = getLicensedBrokerWalletPackage(asset.id);
    if (!walletPackage) {
      toast.error('尚未找到持牌券商提交的钱包资料包');
      return;
    }
    const nextWallets = walletPackage.wallets.map((wallet) => (
      wallet.type === walletType
        ? { ...wallet, status, updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') }
        : wallet
    ));
    upsertLicensedBrokerWalletPackage(asset.id, nextWallets, '发行方审核');
    toast.success(status === 'approved' ? '发行方已通过钱包资料' : '发行方已驳回钱包资料', {
      description:
        status === 'approved'
          ? '该钱包报备已纳入持牌券商资料包，并与其他中介资料一并完成复核。'
          : '该钱包报备已退回给持牌券商补正，发行方需待其重新提交后再继续推进。',
    });
  };

  const canSubmitBrokerReview = Boolean(dynamicProduct) && blockedDeliveries === 0 && pendingDeliveries === 0 && workflowState.issuerSubmissionStage !== 'submitted_to_broker' && workflowState.issuerSubmissionStage !== 'submitted_to_admin' && workflowState.adminInitialReviewStatus !== 'approved';

  const issuerNextStepHint =
    workflowState.investorListingStatus === 'approved'
      ? '项目已完成RWA代币化并上线投资者门户，当前进入持续运营与信息披露阶段。'
      : workflowState.investorListingStatus === 'pending_admin_review'
        ? '持牌券商已提交上线投资者门户申请，当前等待管理后台审核。'
        : workflowState.investorListingStatus === 'ready_to_apply'
          ? '项目已完成RWA代币化，当前由持牌券商申请上线投资者门户。'
          : workflowState.tokenizationStatus === 'tokenizing'
            ? '持牌券商已提交RWA代币化申请，当前由管理后台执行合约部署。'
            : workflowState.adminInitialReviewStatus === 'approved' && workflowState.tokenizationStatus === 'pending_tokenization'
              ? '管理后台首发审核已通过，当前等待持牌券商提交RWA代币化申请。'
              : workflowState.issuerSubmissionStage === 'submitted_to_admin'
                ? '持牌券商已完成复核并提交管理后台，当前等待管理后台首发审核。'
                : workflowState.issuerSubmissionStage === 'submitted_to_broker'
                  ? '发行方已完成内部复核，当前等待持牌券商逐项审核全部资料。'
                  : blockedDeliveries > 0
                    ? '当前存在被驳回或待补正的中介资料，请先协调对应机构补件后再推进。'
                    : pendingDeliveries > 0
                      ? '当前仍有中介协作任务未完成，请继续跟进机构上传文件、钱包报备或维护数据。'
                      : '所有中介协作资料已齐备，发行方可提交给持牌券商后台审核。';

  const currentOwnerLabel =
    workflowState.investorListingStatus === 'approved'
      ? '发行方 / 持牌券商 / 基金秘书'
      : workflowState.investorListingStatus === 'pending_admin_review' || workflowState.tokenizationStatus === 'tokenizing' || workflowState.issuerSubmissionStage === 'submitted_to_admin'
        ? '管理后台'
        : workflowState.investorListingStatus === 'ready_to_apply' || workflowState.adminInitialReviewStatus === 'approved' || workflowState.issuerSubmissionStage === 'submitted_to_broker'
          ? '持牌券商'
          : pendingDeliveries > 0 || blockedDeliveries > 0
          ? '中介机构 / 发行方'
            : '发行方';

  const issuerPrimaryAction =
    workflowState.issuerSubmissionStage === 'submitted_to_broker'
      ? {
          key: 'wait_broker',
          label: '当前主动作：等待持牌券商逐项审核资料',
          hint: '发行方已完成内部复核并提交持牌券商后台审核，当前应关注券商逐项审核进度，并及时响应补件或驳回意见。',
        }
      : workflowState.issuerSubmissionStage === 'submitted_to_admin'
        ? {
            key: 'wait_admin',
            label: '当前主动作：等待管理后台完成首发审核',
            hint: '持牌券商已完成项目复核并提交管理后台首发审核，当前应重点关注后台审核结论与补正反馈。',
          }
        : workflowState.adminInitialReviewStatus === 'approved' && workflowState.tokenizationStatus === 'pending_tokenization'
          ? {
              key: 'wait_tokenization_apply',
              label: '当前主动作：等待持牌券商提交RWA代币化申请',
              hint: '管理后台首发审核已通过，后续应由持牌券商发起RWA代币化申请。',
            }
          : workflowState.tokenizationStatus === 'tokenizing'
            ? {
                key: 'wait_deployment',
                label: '当前主动作：等待管理后台完成合约部署',
                hint: '持牌券商已提交RWA代币化申请，当前由管理后台执行合约部署。',
              }
            : workflowState.investorListingStatus === 'ready_to_apply'
              ? {
                  key: 'wait_listing_apply',
                  label: '当前主动作：等待持牌券商申请上线投资者门户',
                  hint: '项目已完成RWA代币化，下一步应由持牌券商提交上线申请。',
                }
              : workflowState.investorListingStatus === 'pending_admin_review'
              ? {
                  key: 'wait_listing_review',
                  label: '当前主动作：等待管理后台审核投资者门户上线申请',
                  hint: '持牌券商已提交投资者门户上线申请，当前由管理后台给出上线审核结论。',
                }
                : blockedDeliveries > 0
                  ? {
                      key: 'fix_deliveries',
                      label: '当前主动作：协调中介机构补正资料',
                      hint: '当前存在被驳回或待补正的协作资料，请先推进对应机构补件后再继续流转。',
                    }
                  : pendingDeliveries > 0
                    ? {
                        key: 'follow_deliveries',
                        label: '当前主动作：继续跟进中介协作交付',
                        hint: '仍有中介机构任务、文件或钱包报备未完成，发行方需继续催办并查看最新进度。',
                      }
                    : {
                        key: 'submit_broker',
                        label: '当前主动作：提交持牌券商后台审核',
                        hint: '所有中介协作资料已齐备，发行方可将项目正式提交给持牌券商后台，进入券商逐项审核阶段。',
                      };

  const issuerSubmitButtonStateLabel =
    workflowState.adminInitialReviewStatus === 'approved'
      ? '已完成'
      : workflowState.issuerSubmissionStage === 'submitted_to_admin'
        ? '已流转后台'
        : workflowState.issuerSubmissionStage === 'submitted_to_broker'
          ? '审核中'
          : canSubmitBrokerReview
            ? '可执行'
            : issuerPrimaryAction.key === 'submit_broker'
              ? '当前步骤'
              : '未到步骤';

  const issuerUpdateReviewSummary = launched && issuerUpdateReviews.length > 0
    ? issuerUpdateReviews.reduce(
        (summary, record) => {
          if (record.status === 'approved') summary.approved += 1;
          else if (record.status === 'rejected') summary.rejected += 1;
          else summary.pending += 1;
          return summary;
        },
        { approved: 0, rejected: 0, pending: 0 },
      )
    : null;

  const issuerApplicationFlowSteps = [
    {
      key: 'issuer_collaboration',
      title: '1. 中介协作与发行方复核',
      description: '发行方跟进各中介机构上传资料、钱包报备与维护数据，并完成内部复核。',
      state:
        blockedDeliveries > 0
          ? '待补正'
          : pendingDeliveries > 0
            ? '进行中'
            : workflowState.issuerSubmissionStage === 'submitted_to_broker' || workflowState.issuerSubmissionStage === 'submitted_to_admin' || workflowState.adminInitialReviewStatus === 'approved'
              ? '已完成'
              : '待开始',
      active:
        workflowState.issuerSubmissionStage !== 'submitted_to_broker' &&
        workflowState.issuerSubmissionStage !== 'submitted_to_admin' &&
        workflowState.adminInitialReviewStatus !== 'approved',
    },
    {
      key: 'broker_review',
      title: '2. 持牌券商复核',
      description: '发行方提交后，由持牌券商逐项复核发行方与参与机构资料。',
      state:
        workflowState.issuerSubmissionStage === 'submitted_to_admin' || workflowState.adminInitialReviewStatus === 'approved'
          ? '已通过'
          : workflowState.issuerSubmissionStage === 'submitted_to_broker'
            ? '审核中'
            : canSubmitBrokerReview
              ? '可提交'
              : '未开始',
      active: workflowState.issuerSubmissionStage === 'submitted_to_broker',
    },
    {
      key: 'admin_initial_review',
      title: '3. 管理后台首发审核',
      description: '持牌券商通过后，项目进入管理后台首发审核。',
      state:
        workflowState.adminInitialReviewStatus === 'approved'
          ? '已通过'
          : workflowState.issuerSubmissionStage === 'submitted_to_admin'
            ? '审核中'
            : '未开始',
      active: workflowState.issuerSubmissionStage === 'submitted_to_admin' && workflowState.adminInitialReviewStatus !== 'approved',
    },
    {
      key: 'tokenization_and_listing',
      title: '4. 代币化与上线申请',
      description: '首发审核通过后，由持牌券商发起RWA代币化申请、等待管理后台部署，并申请上线投资者门户。',
      state:
        workflowState.investorListingStatus === 'approved'
          ? '已上线'
          : workflowState.investorListingStatus === 'pending_admin_review'
            ? '待上线审核'
            : workflowState.investorListingStatus === 'ready_to_apply'
              ? '待券商申请上线'
              : workflowState.tokenizationStatus === 'tokenizing'
                ? '部署合约中'
                : workflowState.adminInitialReviewStatus === 'approved' && workflowState.tokenizationStatus === 'pending_tokenization'
                  ? '待券商发起代币化'
                  : '未开始',
      active:
        workflowState.adminInitialReviewStatus === 'approved' &&
        workflowState.investorListingStatus !== 'approved',
    },
  ];

  const issuerUpdatePrimaryAction = !launched
    ? null
    : issuerUpdateReviewSummary && issuerUpdateReviewSummary.pending > 0
      ? {
          label: '当前主动作：审核已上线资产的最新更新',
          hint: '已上线后的文件补充、资料更新、分红与运营类更新由发行方在此逐项审核，通过后才会作为最新版本对外展示。',
        }
      : {
          label: '当前主动作：持续查看更新与留痕',
          hint: '当前没有待发行方确认的更新项，可继续查看历史更新记录、已通过内容和驳回意见。',
        };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push('/issuer/assets')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">{asset.code}</h1>
              {asset.auditStatus ? (
                <Badge className={getAuditStatusBadgeClass(asset.auditStatus)}>
                  {getAuditStatusLabel(asset.auditStatus)}
                </Badge>
              ) : (
                <Badge className={asset.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-yellow-100 text-yellow-700'}>
                  {getStatusLabel(asset.status)}
                </Badge>
              )}
            </div>
            <p className="text-gray-500">{asset.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {asset.auditStatus === 'revision' && (
            <Link href={`/issuer/assets/${params.id}/edit`}>
              <Button variant="outline" className="gap-2">
                <Edit className="h-4 w-4" />
                修改产品
              </Button>
            </Link>
          )}
          <Link href={`/issuer/assets/${params.id}/audit-progress`}>
            <Button variant="outline" className="gap-2">
              <Clock className="h-4 w-4" />
              审核进度
            </Button>
          </Link>
          {launched ? (
            <Link href={`/issuer/assets/${params.id}/liquidation`}>
              <Button variant="outline" className="gap-2 text-amber-600 border-amber-200 hover:bg-amber-50">
                <FileText className="h-4 w-4" />
                清算/结束
              </Button>
            </Link>
          ) : (
            <Button 
              variant="outline" 
              className="gap-2 text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => setShowDeleteDialog(true)}
            >
              <Trash2 className="h-4 w-4" />
              删除
            </Button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardDescription>总资产管理规模</CardDescription>
          </CardHeader>
          <CardContent>
            {showOperationalMetrics ? (
              <p className="text-2xl font-bold">${asset.marketCap.toLocaleString()}</p>
            ) : (
              <p className="text-2xl font-bold text-gray-400">-</p>
            )}
          </CardContent>
        </Card>
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardDescription>最新净值（基金秘书维护）</CardDescription>
          </CardHeader>
          <CardContent>
            {showOperationalMetrics ? (
              <div className="flex items-center gap-2">
                <p className="text-2xl font-bold">${asset.nav.toFixed(4)}</p>
                <div className={`flex items-center gap-1 text-sm ${asset.navChange24h >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {asset.navChange24h >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {asset.navChange24h >= 0 ? '+' : ''}{(asset.navChange24h * 100).toFixed(2)}%
                </div>
              </div>
            ) : (
              <p className="text-2xl font-bold text-gray-400">-</p>
            )}
          </CardContent>
        </Card>
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardDescription>总份额</CardDescription>
          </CardHeader>
          <CardContent>
            {showOperationalMetrics ? (
              <p className="text-2xl font-bold">{asset.totalShares.toLocaleString()}</p>
            ) : (
              <p className="text-2xl font-bold text-gray-400">-</p>
            )}
          </CardContent>
        </Card>
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardDescription>投资者数量</CardDescription>
          </CardHeader>
          <CardContent>
            {launched || pending ? (
              <p className="text-2xl font-bold">{asset.investorCount.toLocaleString()}</p>
            ) : (
              <p className="text-2xl font-bold text-gray-400">-</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-lg">
        <CardHeader>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <CardTitle>当前资产项目状态</CardTitle>
              <CardDescription>发行方可查看本资产从发行申请、参与方交付、持牌券商复核、管理后台首发审核到上线申请的全链路状态。</CardDescription>
            </div>
            <Badge className={!hasCollaborationData ? 'bg-slate-100 text-slate-700' : blockedDeliveries > 0 ? 'bg-red-100 text-red-700' : pendingDeliveries > 0 ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'}>
              {!hasCollaborationData ? '待补充协作链路' : blockedDeliveries > 0 ? '存在需补正事项' : pendingDeliveries > 0 ? '机构交付进行中' : '资料已齐备'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div className="rounded-lg border bg-slate-50 p-4">
              <p className="text-sm text-muted-foreground">整体资料进度</p>
              <p className="mt-2 text-2xl font-bold">{overallProgress}%</p>
              <p className="mt-1 text-xs text-muted-foreground">{hasCollaborationData ? '按参与方交付进度汇总' : '当前资产尚未补充服务机构协作与审核节点数据'}</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <p className="text-sm text-muted-foreground">当前主状态</p>
              <p className="mt-2 text-lg font-bold text-gray-900">{getWorkflowBadgeLabel(workflowState)}</p>
              <p className="mt-1 text-xs text-muted-foreground">{workflowState.latestStatusNote}</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <p className="text-sm text-muted-foreground">当前处理责任方</p>
              <p className="mt-2 text-lg font-bold text-gray-900">{currentOwnerLabel}</p>
              <p className="mt-1 text-xs text-muted-foreground">{issuerNextStepHint}</p>
            </div>
            <div className="rounded-lg border bg-emerald-50 p-4">
              <p className="text-sm text-emerald-700">已完成参与方</p>
              <p className="mt-2 text-2xl font-bold text-emerald-700">{completedDeliveries}</p>
              <p className="mt-1 text-xs text-emerald-700/80">文件已上传并通过审核</p>
            </div>
            <div className="rounded-lg border bg-blue-50 p-4">
              <p className="text-sm text-blue-700">进行中/待上传</p>
              <p className="mt-2 text-2xl font-bold text-blue-700">{pendingDeliveries}</p>
              <p className="mt-1 text-xs text-blue-700/80">需继续跟进中介机构</p>
            </div>
            <div className="rounded-lg border bg-red-50 p-4">
              <p className="text-sm text-red-700">需补正事项</p>
              <p className="mt-2 text-2xl font-bold text-red-700">{blockedDeliveries}</p>
              <p className="mt-1 text-xs text-red-700/80">管理后台已给出补正意见</p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-4">
            {issuerApplicationFlowSteps.map((step) => (
              <div key={step.key} className="rounded-lg border bg-white p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-gray-500">{step.title}</p>
                    <p className="mt-2 text-sm font-semibold text-gray-900">{step.state}</p>
                    <p className="mt-2 text-xs leading-5 text-muted-foreground">{step.description}</p>
                  </div>
                  <Badge className={
                    step.state === '已完成' || step.state === '已通过' || step.state === '已上线'
                      ? 'bg-emerald-100 text-emerald-700'
                      : step.state === '可提交'
                        ? 'bg-blue-100 text-blue-700'
                        : step.state === '审核中' || step.state === '进行中' || step.state === '待上线审核'
                          ? 'bg-amber-100 text-amber-700'
                          : step.state === '部署合约中'
                            ? 'bg-purple-100 text-purple-700'
                            : step.state === '待券商发起代币化' || step.state === '待券商申请上线'
                              ? 'bg-sky-100 text-sky-700'
                              : step.state === '待补正'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-slate-100 text-slate-700'
                  }>
                    {step.state}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <p className="text-sm font-semibold text-blue-900">主流程动作区</p>
                <p className="mt-1 text-xs leading-5 text-blue-800">
                  发行方在这里统一处理当前项目的协作管理、资料复核和流程推进，不再分散在页面顶部多个入口里。
                </p>
              </div>
              <Badge className="w-fit bg-white text-blue-700 border border-blue-200 shadow-none">
                当前阶段：{getWorkflowBadgeLabel(workflowState)}
              </Badge>
            </div>
            <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)_minmax(0,0.8fr)]">
              <div className="rounded-lg border bg-white p-4">
                <p className="text-xs text-gray-500">流程推进</p>
                <p className="mt-2 text-sm font-semibold text-gray-900">提交给持牌券商后台审核</p>
                <p className="mt-1 text-xs text-gray-500">
                  仅当发行方已完成内部复核，且各参与方资料、合作关系与关键交付全部齐备后，才能提交下一审核环节。
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <Button
                    variant={issuerPrimaryAction.key === 'submit_broker' ? 'default' : 'outline'}
                    onClick={handleSubmitToBrokerReview}
                    disabled={!canSubmitBrokerReview}
                    className="h-auto min-h-10 flex-col items-start gap-1 bg-blue-600 px-3 py-2 text-left hover:bg-blue-700"
                  >
                    <span>提交给持牌券商后台审核</span>
                    <span className="text-[11px] font-medium opacity-90">{issuerSubmitButtonStateLabel}</span>
                  </Button>
                  {!canSubmitBrokerReview && (
                    <span className="text-xs text-muted-foreground">
                      {workflowState.issuerSubmissionStage === 'submitted_to_broker'
                        ? '已提交持牌券商复核，当前等待券商处理。'
                        : workflowState.issuerSubmissionStage === 'submitted_to_admin'
                          ? '持牌券商已提交管理后台首发审核，当前等待后台处理。'
                          : workflowState.adminInitialReviewStatus === 'approved'
                            ? '管理后台首发审核已通过，后续由持牌券商发起RWA代币化申请。'
                            : blockedDeliveries > 0
                              ? '存在补正事项，暂不可提交。'
                              : pendingDeliveries > 0
                                ? '仍有中介协作任务未完成，暂不可提交。'
                                : '当前资产暂不可提交。'}
                    </span>
                  )}
                </div>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-xs text-gray-500">协作管理</p>
                <p className="mt-2 text-sm font-semibold text-gray-900">服务机构与执行任务</p>
                <p className="mt-1 text-xs text-gray-500">
                  当项目需要新增任务、调整角色主服务机构或更换参与机构时，从这里发起并同步通知到中介机构后台。
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {dynamicProduct && (
                    <Button variant="outline" className="gap-2" onClick={() => setShowProviderDialog(true)}>
                      <Users className="h-4 w-4" />
                      变更服务机构
                    </Button>
                  )}
                  <Button variant="outline" className="gap-2" onClick={() => setShowTaskDialog(true)}>
                    <Plus className="h-4 w-4" />
                    发布执行任务
                  </Button>
                </div>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-xs text-gray-500">辅助操作</p>
                <p className="mt-2 text-sm font-semibold text-gray-900">查看进度与补正</p>
                <p className="mt-1 text-xs text-gray-500">
                  用于查看持牌券商复核、管理后台首发审核、上线审核的进度与补正意见。
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={`/issuer/assets/${params.id}/audit-progress`}>
                    <Button variant="outline" className="gap-2">
                      <Clock className="h-4 w-4" />
                      审核进度
                    </Button>
                  </Link>
                  {asset.auditStatus === 'revision' && (
                    <Link href={`/issuer/assets/${params.id}/edit`}>
                      <Button variant="outline" className="gap-2">
                        <Edit className="h-4 w-4" />
                        修改产品
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
          {!canSubmitBrokerReview && incompleteDeliveries.length > 0 && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-amber-900">当前仍有中介协作项未完成，暂不可提交持牌券商复核</p>
                  <p className="mt-1 text-xs text-amber-700">以下机构的任务、文件或钱包报备尚未全部完成，请先补齐。</p>
                </div>
                <Badge className="bg-amber-100 text-amber-700">{incompleteDeliveries.length} 家机构/节点</Badge>
              </div>
              <div className="mt-3 grid gap-3 lg:grid-cols-2">
                {incompleteDeliveries.map((delivery) => (
                  <div key={`${delivery.role}-${delivery.institution}`} className="rounded-lg border bg-white p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-gray-900">{delivery.role}</p>
                        <p className="mt-1 text-xs text-gray-500">{delivery.institution}</p>
                      </div>
                      <Badge className={deliveryStatusConfig[delivery.status].className}>
                        {deliveryStatusConfig[delivery.status].label}
                      </Badge>
                    </div>
                    <p className="mt-2 text-xs text-gray-600">已上传 {delivery.uploadedFiles}/{delivery.requiredFiles} · 已通过 {delivery.approvedFiles}</p>
                    <p className="mt-2 text-sm text-amber-800">{delivery.pendingAction}</p>
                    <p className="mt-1 text-xs text-gray-500">最近更新：{delivery.latestUpdate}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {hasCollaborationData ? intermediaryDeliveries.map((delivery) => (
              <div key={delivery.role} className="rounded-lg border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-900">{delivery.role}</p>
                    <p className="mt-1 text-sm text-gray-500">{delivery.institution}</p>
                    <p className="mt-1 text-xs text-gray-400">{delivery.ownerCode}</p>
                  </div>
                  <Badge className={deliveryStatusConfig[delivery.status].className}>
                    {deliveryStatusConfig[delivery.status].label}
                  </Badge>
                </div>
                <div className="mt-4">
                  <div className="mb-1 flex items-center justify-between text-xs text-gray-500">
                    <span>交付进度</span>
                    <span>{delivery.progress}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-indigo-500" style={{ width: `${delivery.progress}%` }} />
                  </div>
                </div>
                <p className="mt-3 text-xs text-gray-500">
                  文件：{delivery.uploadedFiles}/{delivery.requiredFiles} 已上传 · {delivery.approvedFiles} 已通过
                </p>
                <p className="mt-2 text-xs text-gray-500">最近更新：{delivery.latestUpdate}</p>
                <p className="mt-2 text-sm text-gray-700">{delivery.pendingAction}</p>
              </div>
            )) : (
              <div className="rounded-lg border border-dashed bg-slate-50 p-5 text-sm text-slate-600 lg:col-span-3">
                该资产为已上线历史产品，当前展示产品基础数据与运营指标。服务机构分工、钱包报备和文件审核链路可在后续资料归档中继续补充。
              </div>
            )}
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-4">
            <div className="rounded-lg border bg-white p-4">
              <p className="text-sm text-gray-500">已指派任务</p>
              <p className="mt-2 text-2xl font-bold text-blue-700">{taskStatusSummary.assigned}</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <p className="text-sm text-gray-500">进行中任务</p>
              <p className="mt-2 text-2xl font-bold text-indigo-700">{taskStatusSummary.inProgress}</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <p className="text-sm text-gray-500">已完成任务</p>
              <p className="mt-2 text-2xl font-bold text-emerald-700">{taskStatusSummary.completed}</p>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <p className="text-sm text-gray-500">阻塞/补正</p>
              <p className="mt-2 text-2xl font-bold text-red-700">{taskStatusSummary.blocked}</p>
            </div>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="rounded-lg border bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold text-gray-900">各机构任务执行总览</p>
                <Badge variant="outline">{activeAssignments.length} 项</Badge>
              </div>
              <div className="mt-3 space-y-2">
                {activeAssignments.length > 0 ? activeAssignments.map((assignment) => (
                  <div key={assignment.id} className="rounded-lg border bg-slate-50 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-gray-900">{assignment.intermediaryName}</p>
                      <Badge variant="outline">{assignment.taskType}</Badge>
                      <Badge className={
                        assignment.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-700'
                          : assignment.status === 'blocked'
                            ? 'bg-red-100 text-red-700'
                            : assignment.status === 'in_progress'
                              ? 'bg-indigo-100 text-indigo-700'
                              : 'bg-blue-100 text-blue-700'
                      }>
                        {assignment.status === 'completed' ? '已完成' : assignment.status === 'blocked' ? '阻塞' : assignment.status === 'in_progress' ? '进行中' : '已指派'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-gray-600">{assignment.description}</p>
                    <p className="mt-2 text-xs text-gray-500">截止 {assignment.dueDate}</p>
                  </div>
                )) : (
                  <div className="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-slate-600">
                    当前资产还没有新增的服务机构执行任务。
                  </div>
                )}
              </div>
            </div>
            <div className="rounded-lg border bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold text-gray-900">最近任务动态</p>
                <Badge variant="outline">{taskOperations.length} 条</Badge>
              </div>
              <div className="mt-3 space-y-2">
                {taskOperations.length > 0 ? taskOperations.slice(0, 6).map((item) => (
                  <div key={item.id} className="rounded-lg border bg-slate-50 p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-gray-900">{item.intermediaryName} · {item.taskType}</p>
                      <Badge className={getTaskOperationBadgeClass(item.operation)}>{getTaskOperationLabel(item.operation)}</Badge>
                    </div>
                    <p className="mt-1 text-gray-700">{item.detail}</p>
                    <p className="mt-2 text-xs text-gray-500">
                      {new Date(item.createdAt).toLocaleString('zh-CN', { hour12: false })}
                      {item.dueDate ? ` · 截止 ${item.dueDate}` : ''}
                    </p>
                  </div>
                )) : (
                  <div className="rounded-lg border border-dashed bg-slate-50 p-4 text-sm text-slate-600">
                    当前资产暂无新的任务动态。
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">概览</TabsTrigger>
          <TabsTrigger value="project-status">项目状态</TabsTrigger>
          <TabsTrigger value="investors">投资者同步数据</TabsTrigger>
          <TabsTrigger value="transactions">交易同步记录</TabsTrigger>
          <TabsTrigger value="documents">文件资料</TabsTrigger>
          <TabsTrigger value="nav-history">净值披露历史</TabsTrigger>
          <TabsTrigger value="liquidation">清算记录</TabsTrigger>
          <TabsTrigger value="lifecycle">生命周期</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Info */}
            <div className="lg:col-span-2 space-y-4">
              <Card className="border-0 shadow-lg">
                <CardHeader>
                  <CardTitle>资产信息</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-gray-500">资产类型</p>
                      <p className="font-medium">{asset.type}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">区块链</p>
                      <p className="font-medium capitalize">{asset.chainId}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">上线日期</p>
                      <p className="font-medium">{asset.createdAt}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">代币标准</p>
                      <p className="font-medium">ERC-3643</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">底层资产法律属地</p>
                      <p className="font-medium">{asset.underlyingAssetJurisdiction || '未披露'}</p>
                    </div>
                    {asset.currency && (
                      <div>
                        <p className="text-sm text-gray-500">计价货币</p>
                        <p className="font-medium">{asset.currency}</p>
                      </div>
                    )}
                    {typeof asset.initialNav === 'number' && (
                      <div>
                        <p className="text-sm text-gray-500">发行估值参考值</p>
                        <p className="font-medium">{asset.initialNav.toFixed(4)}</p>
                      </div>
                    )}
                    {asset.navDate && (
                      <div>
                        <p className="text-sm text-gray-500">最近估值披露日</p>
                        <p className="font-medium">{asset.navDate}</p>
                      </div>
                    )}
                    {asset.initialNavReportName && (
                      <div>
                        <p className="text-sm text-gray-500">估值复核报告</p>
                        <p className="font-medium">{asset.initialNavReportName}</p>
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 mb-2">描述</p>
                    <p className="text-sm text-gray-600">{asset.description}</p>
                  </div>
                  {asset.serviceProviders && asset.serviceProviders.length > 0 && (
                    <div className="rounded-xl border bg-slate-50 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-gray-900">已选服务机构</p>
                          <p className="mt-1 text-sm text-gray-500">发行方按中介角色管理当前参与机构，每个角色可配置多家机构，并指定 1 家角色主服务机构。</p>
                        </div>
                        <Badge className="bg-blue-100 text-blue-700">{asset.serviceProviders.length} 家</Badge>
                      </div>
                      <div className="mt-4 space-y-4">
                        {PROVIDER_ROLE_ORDER.filter((providerType) => (groupedAssetProviders[providerType] || []).length > 0).map((providerType) => (
                          <div key={providerType} className="rounded-xl border bg-white p-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-semibold text-gray-900">{INTERMEDIARY_TYPE_CONFIG[providerType].label}</p>
                                  <Badge variant="outline">{(groupedAssetProviders[providerType] || []).length} 家</Badge>
                                </div>
                                <p className="mt-1 text-xs text-gray-500">
                                  角色主服务机构：{(groupedAssetProviders[providerType] || []).find((provider) => provider.isPrimary)?.name || '未设置'}
                                </p>
                              </div>
                            </div>
                            <div className="mt-3 grid gap-3 md:grid-cols-2">
                              {(groupedAssetProviders[providerType] || []).map((provider) => (
                                <div key={provider.id} className="rounded-lg border bg-slate-50 p-3">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="font-medium text-gray-900">{provider.name}</p>
                                    {provider.isPrimary && (
                                      <Badge className="bg-amber-100 text-amber-700">
                                        {provider.primaryScopeLabel || '角色主服务机构'}
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="mt-1 text-xs text-gray-500">
                                    {provider.licenseNumber || provider.id}
                                    {provider.contactPerson ? ` · ${provider.contactPerson}` : ''}
                                  </p>
                                  {provider.contactEmail && <p className="mt-1 text-xs text-gray-500">{provider.contactEmail}</p>}
                                  <p className="mt-2 text-sm text-gray-700">
                                    {provider.agreementName ? `合作协议：${provider.agreementName}` : '待上传合作协议'}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                      {providerChangeLogs.length > 0 && (
                        <div className="mt-4 rounded-lg border border-blue-100 bg-white p-4">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="font-semibold text-gray-900">服务机构变更记录</p>
                              <p className="mt-1 text-sm text-gray-500">发行方调整服务机构后，会同步通知对应机构后台。</p>
                            </div>
                            <Badge variant="outline">{providerChangeLogs.length} 条</Badge>
                          </div>
                          <div className="mt-3 space-y-2">
                            {providerChangeLogs.slice(0, 4).map((log) => (
                              <div key={log.id} className="rounded-lg border bg-slate-50 p-3 text-sm">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-medium text-gray-900">{log.providerName}</p>
                                  {log.providerRoleLabel && <Badge variant="outline">{log.providerRoleLabel}</Badge>}
                                  <Badge className="bg-slate-100 text-slate-700">
                                    {log.action === 'added' ? '新增' : log.action === 'removed' ? '移除' : '角色主服务机构调整'}
                                  </Badge>
                                </div>
                                <p className="mt-1 text-xs text-gray-500">{new Date(log.changedAt).toLocaleString('zh-CN', { hour12: false })} · {log.changedBy}</p>
                                <p className="mt-2 text-sm text-gray-700">{log.reason}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {(providerChangeLogs.length > 0 || notificationSummary.total > 0) && (
                        <div className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50/50 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <p className="font-semibold text-gray-900">协作通知与任务下发</p>
                              <p className="mt-1 text-sm text-gray-500">发行方在此页调整服务机构、发布执行任务后，会同步到对应中介机构工作台。</p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Badge className="bg-blue-100 text-blue-700">通知 {notificationSummary.total}</Badge>
                              <Badge className="bg-red-100 text-red-700">未读 {notificationSummary.unread}</Badge>
                              <Badge className="bg-amber-100 text-amber-700">任务 {notificationSummary.taskCount}</Badge>
                              <Badge className="bg-emerald-100 text-emerald-700">机构调整 {notificationSummary.providerChangeCount}</Badge>
                            </div>
                          </div>
                          <div className="mt-3 space-y-2">
                            {notificationSummary.latest.length > 0 ? notificationSummary.latest.map((item) => (
                              <div key={item.id} className="rounded-lg border bg-white p-3 text-sm">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-medium text-gray-900">{item.title}</p>
                                  {!item.read && <Badge className="bg-red-100 text-red-700">未读</Badge>}
                                  <Badge variant="outline">{item.kind === 'task' ? '执行任务' : '机构调整'}</Badge>
                                </div>
                                <p className="mt-1 text-gray-600">{item.message}</p>
                                <p className="mt-2 text-xs text-gray-500">{new Date(item.createdAt).toLocaleString('zh-CN', { hour12: false })}</p>
                              </div>
                            )) : (
                              <div className="rounded-lg border border-dashed bg-white p-4 text-sm text-gray-500">
                                当前资产暂无新的协作通知。
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
              </CardContent>
              </Card>

              <Card className="border-0 shadow-lg">
                <CardHeader>
                  <CardTitle>持牌运营同步数据</CardTitle>
                  <CardDescription>概览页仅保留关键摘要，帮助发行方快速了解持牌券商侧同步过来的运营结果。</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="mb-4 rounded-lg border border-emerald-100 bg-emerald-50/60 p-4 text-sm text-emerald-800">
                    该模块用于快速摘要查看。更完整的运营联动指标、当前阶段含义和跟流程状态的关系，请看「项目状态」页中的运营联动观察。
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-gray-500">白名单数量</p>
                      <p className="font-medium">{operationalMetrics.whitelistCount.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">已认购数量</p>
                      <p className="font-medium">{operationalMetrics.subscribedShares.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">待认购数量</p>
                      <p className="font-medium">{operationalMetrics.pendingSubscriptionShares.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">当前管理市值</p>
                      <p className="font-medium">${asset.marketCap.toLocaleString()}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Contract Info */}
              <Card className="border-0 shadow-lg">
                <CardHeader>
                  <CardTitle>智能合约信息</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div>
                        <p className="text-sm text-gray-500">合约地址</p>
                        <p className="font-mono text-sm">{asset.contractAddress}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="ghost" size="icon" onClick={() => navigator.clipboard.writeText(asset.contractAddress)}>
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon">
                          <ExternalLink className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-green-600" />
                      <span className="text-sm">合约已验证</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="space-y-4">
              <Card className="border-0 shadow-lg">
                <CardHeader>
                  <CardTitle>项目合规与流程状态</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-green-600" />
                      <span className="text-sm">发行方企业证照已生效</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-green-600" />
                      <span className="text-sm">服务机构协作链路已建立</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-blue-600" />
                      <span className="text-sm">当前首发流程状态：{getWorkflowBadgeLabel(workflowState)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle>快捷操作</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="rounded-lg border border-dashed bg-slate-50 px-3 py-4 text-sm text-gray-600">
                  发行方门户当前聚焦查看协作进度、复核资料、调整服务机构与提交下一审核环节；文件上传、NAV/分红维护、白名单与投资者运营均由对应中介机构后台完成。
                </div>
              </CardContent>
            </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="project-status" className="space-y-4">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
            <div className="space-y-4">
              {licensedBrokerDelivery && (
                <Card className="border-0 shadow-lg">
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <CardTitle>持牌券商首次代币化钱包任务审核台</CardTitle>
                        <CardDescription>发行方需先审核持牌券商提交的 6 类钱包报备资料，全部通过后项目才可进入持牌券商项目审核台。</CardDescription>
                      </div>
                      <Badge className="bg-amber-100 text-amber-800">
                        首次任务包审核
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                      这 6 项钱包资料属于持牌券商首次代币化任务包，需与其他中介资料一起完成复核。只有当发行方确认全部钱包报备无误后，项目才可以提交给持牌券商进入后续项目审核与代币化流程。
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      <div className="rounded-xl border bg-white p-4">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">任务总数</p>
                        <p className="mt-2 text-2xl font-semibold text-slate-900">{licensedBrokerWalletSummary.total}</p>
                      </div>
                      <div className="rounded-xl border bg-white p-4">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">待发行方处理</p>
                        <p className="mt-2 text-2xl font-semibold text-amber-700">{licensedBrokerWalletSummary.pending}</p>
                      </div>
                      <div className="rounded-xl border bg-white p-4">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">已通过</p>
                        <p className="mt-2 text-2xl font-semibold text-emerald-700">{licensedBrokerWalletSummary.approved}</p>
                      </div>
                      <div className="rounded-xl border bg-white p-4">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">已驳回</p>
                        <p className="mt-2 text-2xl font-semibold text-red-700">{licensedBrokerWalletSummary.rejected}</p>
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white">
                      <div className="border-b border-slate-200 px-4 py-3 text-sm text-slate-600">
                        当前资料包来源：{licensedBrokerDelivery.institution} · {licensedBrokerDelivery.ownerCode}
                      </div>
                      <div className="divide-y divide-slate-200">
                        {licensedBrokerWalletFiles.map((file) => (
                          <div key={file.name} className="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-start lg:justify-between">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <FileText className="h-4 w-4 text-slate-400" />
                                <p className="font-medium text-slate-900">{file.name}</p>
                                <Badge className={deliveryStatusConfig[file.status].className}>
                                  {deliveryStatusConfig[file.status].label}
                                </Badge>
                              </div>
                              <p className="mt-2 text-sm text-slate-600">{file.note}</p>
                              <p className="mt-1 text-xs text-slate-500">最近更新：{file.updatedAt}</p>
                            </div>
                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              {licensedBrokerWalletBlocked ? (
                                <Badge className="bg-slate-100 text-slate-600">当前阶段仅查看</Badge>
                              ) : (
                                <>
                                  <Button
                                    size="sm"
                                    className="bg-emerald-600 hover:bg-emerald-700"
                                    disabled={!file.walletType || file.status === 'completed'}
                                    onClick={() => handleLicensedBrokerWalletReview(file.walletType || '', 'approved')}
                                  >
                                    审核通过
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    disabled={!file.walletType || file.status === 'rejected'}
                                    onClick={() => handleLicensedBrokerWalletReview(file.walletType || '', 'rejected')}
                                  >
                                    驳回补正
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card className="border-0 shadow-lg">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle>中介机构交付详情</CardTitle>
                      <CardDescription>只读查看每个被指派机构的资料上传、审核、补正和最新更新时间。</CardDescription>
                    </div>
                    <Badge className="bg-slate-100 text-slate-700">信息查看区</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                    这里用于集中查看各参与方当前交付到了哪一步、哪些文件已通过、哪些文件仍待补充。持牌券商提交的 6 类钱包报备已被抽到上方单独审核台，这里保留全量交付总览，方便发行方统一回看协作状态。
                  </div>
                  {intermediaryDeliveries.map((delivery) => (
                    <div key={delivery.role} className="rounded-xl border p-4">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-gray-900">{delivery.role}</p>
                            <Badge className={deliveryStatusConfig[delivery.status].className}>
                              {deliveryStatusConfig[delivery.status].label}
                            </Badge>
                          </div>
                          <p className="mt-1 text-sm text-gray-500">{delivery.institution} · {delivery.ownerCode}</p>
                          <p className="mt-2 text-sm text-gray-700">{delivery.pendingAction}</p>
                        </div>
                        <div className="text-sm text-gray-500 lg:text-right">
                          <p>{delivery.uploadedFiles}/{delivery.requiredFiles} 已上传</p>
                          <p className="mt-1">{delivery.approvedFiles} 个文件已通过</p>
                        </div>
                      </div>
                      <div className="mt-4 space-y-2">
                        {delivery.files.map((file) => (
                          <div key={file.name} className="flex flex-col gap-2 rounded-lg bg-slate-50 p-3 md:flex-row md:items-center md:justify-between">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <FileText className="h-4 w-4 text-gray-400" />
                                <p className="font-medium text-gray-900">{file.name}</p>
                                <Badge className={deliveryStatusConfig[file.status].className}>
                                  {deliveryStatusConfig[file.status].label}
                                </Badge>
                              </div>
                              <p className="mt-1 text-xs text-gray-500">{file.note}</p>
                            </div>
                            <div className="flex shrink-0 flex-col items-start gap-2 md:items-end">
                              <p className="text-xs text-gray-500">更新：{file.updatedAt}</p>
                              {delivery.intermediaryType === 'licensed_entity' && file.reviewSource === 'wallet_package' && (
                                <Badge className="bg-slate-100 text-slate-600">请在上方钱包审核台处理</Badge>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <div className="space-y-4">
              <Card className="border-0 shadow-lg">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle>资料更新动态</CardTitle>
                      <CardDescription>按同一条项目审核链跟踪发行方、参与方、钱包报备与平台复核的最新动态。</CardDescription>
                    </div>
                    <Badge className="bg-slate-100 text-slate-700">信息查看区</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                    这部分是项目协作与审核链路的时间线留痕，帮助发行方快速回看最近是谁提交了什么、当前卡在哪个节点。
                  </div>
                  <div className="relative pl-5">
                    <div className="absolute bottom-0 left-[7px] top-1 w-0.5 bg-slate-200" />
                    {projectUpdates.map((update) => (
                      <div key={update.id} className="relative pb-4 last:pb-0">
                        <div className={`absolute left-[-20px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white ${
                          update.status === 'completed' ? 'bg-emerald-500' : update.status === 'rejected' ? 'bg-red-500' : 'bg-blue-500'
                        }`} />
                        <div className="rounded-lg border p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-medium text-gray-900">{update.title}</p>
                              <p className="mt-1 text-xs text-gray-500">{update.source} · {update.updatedAt}</p>
                            </div>
                            <Badge className={deliveryStatusConfig[update.status].className}>
                              {deliveryStatusConfig[update.status].label}
                            </Badge>
                          </div>
                          <p className="mt-2 text-sm text-gray-600">{update.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {launched && issuerUpdateReviews.length > 0 && (
                <Card className="border border-amber-200 shadow-lg">
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <CardTitle>发行方更新审核</CardTitle>
                        <CardDescription>已上线资产的文件更新、资料补充、分红与运营类更新由发行方审核，管理后台不再处理。</CardDescription>
                      </div>
                      <Badge className="bg-amber-100 text-amber-700">待处理动作区</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {issuerUpdateReviews.map((record) => (
                      <div key={record.id} className="rounded-lg border bg-white p-4">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-medium text-gray-900">{record.title}</p>
                              <Badge className={record.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : record.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}>
                                {record.status === 'approved' ? '已通过' : record.status === 'rejected' ? '已驳回' : '待发行方审核'}
                              </Badge>
                            </div>
                            <p className="mt-1 text-xs text-gray-500">{record.source} · {record.updatedAt}</p>
                            <p className="mt-2 text-sm text-gray-700">{record.description}</p>
                            {record.reviewNote && <p className="mt-2 text-xs text-gray-500">审核意见：{record.reviewNote}</p>}
                          </div>
                          {record.status === 'pending' && (
                            <div className="flex gap-2">
                              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handleIssuerReviewUpdate(record.id, 'approve')}>
                                通过
                              </Button>
                              <Button size="sm" variant="destructive" onClick={() => handleIssuerReviewUpdate(record.id, 'reject')}>
                                驳回
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Card className="border border-blue-200 shadow-lg">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle>发行方下一步</CardTitle>
                      <CardDescription>根据当前项目状态给出发行方需要优先处理的动作。</CardDescription>
                    </div>
                    <Badge className="bg-blue-100 text-blue-700">待处理动作区</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
                    如果你要找“这一刻发行方应该做什么”，优先看这个区域。它会根据项目所处阶段，直接给出当前最应推进的动作与对应入口。
                  </div>
                  {blockedDeliveries > 0 ? (
                    <div className="rounded-lg border border-red-100 bg-red-50 p-4 text-sm text-red-800">
                      当前存在中介机构资料需补正，建议联系对应机构补充文件后再等待管理后台复核。
                    </div>
                  ) : workflowState.issuerSubmissionStage === 'submitted_to_broker' ? (
                    <div className="rounded-lg border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-800">
                      发行方已完成内部复核，当前由持牌券商逐项审核项目资料、合作关系与参与方交付物。
                    </div>
                  ) : workflowState.issuerSubmissionStage === 'submitted_to_admin' ? (
                    <div className="rounded-lg border border-violet-100 bg-violet-50 p-4 text-sm text-violet-800">
                      持牌券商已完成复核并提交管理后台首发审核，当前等待后台审核结论。
                    </div>
                  ) : workflowState.adminInitialReviewStatus === 'approved' && workflowState.tokenizationStatus === 'pending_tokenization' ? (
                    <div className="rounded-lg border border-sky-100 bg-sky-50 p-4 text-sm text-sky-800">
                      管理后台首发审核已通过，当前等待持牌券商发起RWA代币化申请。
                    </div>
                  ) : workflowState.tokenizationStatus === 'tokenizing' ? (
                    <div className="rounded-lg border border-purple-100 bg-purple-50 p-4 text-sm text-purple-800">
                      持牌券商已提交RWA代币化申请，当前由管理后台执行合约部署，完成后将进入待上线状态。
                    </div>
                  ) : workflowState.investorListingStatus === 'ready_to_apply' ? (
                    <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
                      项目已完成RWA代币化，当前由持牌券商申请上线投资者门户。
                    </div>
                  ) : workflowState.investorListingStatus === 'pending_admin_review' ? (
                    <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800">
                      持牌券商已提交上线投资者门户申请，当前等待管理后台审核。
                    </div>
                  ) : pendingDeliveries > 0 ? (
                    <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
                      当前仍有参与方资料或钱包报备在处理中，请关注最新更新时间和待审核文件。
                    </div>
                  ) : (
                    <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800">
                      所有参与方资料已齐备，发行方可提交给持牌券商后台审核。
                    </div>
                  )}
                  <Link href={`/issuer/assets/${params.id}/audit-progress`}>
                    <Button variant="outline" className="w-full gap-2">
                      <Clock className="h-4 w-4" />
                      查看平台审核进度
                    </Button>
                  </Link>
                  <Link href="/issuer/intermediaries">
                    <Button variant="outline" className="w-full gap-2">
                      <Users className="h-4 w-4" />
                      管理中介机构指派
                    </Button>
                  </Link>
                  {pendingTaskHints.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                      <p className="text-sm font-semibold text-amber-900">本资产当前新增/待处理补件任务</p>
                      <div className="mt-3 space-y-3">
                        {Object.entries(groupedPendingTaskHints).map(([role, tasks]) => (
                          <div key={role} className="rounded-lg border border-amber-100 bg-white p-3">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-gray-900">{role}</p>
                              <Badge variant="outline" className="text-xs">{tasks.length} 项</Badge>
                            </div>
                            <div className="mt-2 space-y-2">
                              {tasks.map((task, index) => (
                                <div key={`${task.institution}-${task.taskType}-${index}`} className="rounded-md bg-slate-50 px-3 py-2 text-sm">
                                  <p className="font-medium text-gray-900">{task.institution}</p>
                                  <p className="mt-1 text-xs text-gray-600">任务：{task.taskType}</p>
                                  {task.fileName && <p className="mt-1 text-xs text-gray-600">待补文件：{task.fileName}</p>}
                                  <p className={`mt-1 text-xs ${task.status === 'blocked' ? 'text-red-600' : 'text-amber-700'}`}>{task.reason}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border-0 shadow-lg">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle>运营联动观察</CardTitle>
                      <CardDescription>这里展示发行方在当前项目阶段最需要同步关注的持牌券商侧运营指标，用于判断项目是否具备进入下一流程节点的条件。</CardDescription>
                    </div>
                    <Badge className="bg-slate-100 text-slate-700">信息查看区</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="mb-4 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
                    该区域不是发行方直接维护的数据，而是持牌券商后台同步回来的只读运营视角。发行方可结合白名单数量、认购进度和投资者数量，判断项目当前的上线准备度和运营成熟度。
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs text-gray-500">管理市值</p>
                      <p className="mt-1 text-lg font-semibold text-gray-900">${asset.marketCap.toLocaleString()}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs text-gray-500">投资者数量</p>
                      <p className="mt-1 text-lg font-semibold text-gray-900">{asset.investorCount.toLocaleString()}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs text-gray-500">白名单数量</p>
                      <p className="mt-1 text-lg font-semibold text-gray-900">{operationalMetrics.whitelistCount.toLocaleString()}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs text-gray-500">发行总量</p>
                      <p className="mt-1 text-lg font-semibold text-gray-900">{asset.totalShares.toLocaleString()}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs text-gray-500">已认购数量</p>
                      <p className="mt-1 text-lg font-semibold text-gray-900">{operationalMetrics.subscribedShares.toLocaleString()}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs text-gray-500">待认购数量</p>
                      <p className="mt-1 text-lg font-semibold text-gray-900">{operationalMetrics.pendingSubscriptionShares.toLocaleString()}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="investors" className="space-y-4">
          {hasWorkflowDemoData ? (
            <>
              <Card className="border-0 shadow-lg">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>投资者同步数据</CardTitle>
                    <CardDescription>仅同步展示持牌券商与投资者门户侧的投资者数据，发行方在此不可直接维护。</CardDescription>
                  </div>
                  <Button variant="outline" onClick={() => setShowInvestorList(!showInvestorList)}>
                    {showInvestorList ? '收起列表' : '展开全部'}
                  </Button>
                </CardHeader>
                <CardContent>
                  <div className="mb-4 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
                    该模块用于发行方查看已上线后同步回来的投资者结构、持仓分布和认购情况；投资者准入、白名单与账户运营仍由持牌券商后台负责。
                  </div>
                  <div className="space-y-3">
                    {/* Top Investors */}
                    {investors.slice(0, showInvestorList ? investors.length : 3).map((investor) => (
                      <div key={investor.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                        <div className="flex items-center gap-4">
                          <div className="h-10 w-10 bg-indigo-100 rounded-full flex items-center justify-center">
                            <Users className="h-5 w-5 text-indigo-600" />
                          </div>
                          <div>
                            <p className="font-medium">{investor.name}</p>
                            <div className="flex items-center gap-2 text-sm text-gray-500">
                              <Badge variant="outline" className="text-xs">{investor.type}</Badge>
                              <span>持有 {investor.shares.toLocaleString()} 份额</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">${investor.investmentAmount.toLocaleString()}</p>
                          <p className="text-sm text-gray-500">投资金额</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Investor Stats */}
              {(launched || dynamicProduct?.status === 'approved') && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card className="border-0 shadow-lg">
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <p className="text-3xl font-bold text-indigo-600">5</p>
                        <p className="text-sm text-gray-500">机构投资者</p>
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="border-0 shadow-lg">
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <p className="text-3xl font-bold text-emerald-600">1,518</p>
                        <p className="text-sm text-gray-500">个人投资者</p>
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="border-0 shadow-lg">
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <p className="text-3xl font-bold text-amber-600">$15.59M</p>
                        <p className="text-sm text-gray-500">总认购金额</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </>
          ) : (
            <Card className="border-0 shadow-lg">
              <CardContent className="py-16">
                <div className="text-center">
                  <div className="h-16 w-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Users className="h-8 w-8 text-gray-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">暂无投资者</h3>
                  <p className="text-gray-500 mb-4">产品通过审核并上线后，投资者信息将在此展示</p>
                  <Link href={`/issuer/assets/${params.id}/audit-progress`}>
                    <Button variant="outline" className="gap-2">
                      <Clock className="h-4 w-4" />
                      查看审核进度
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="transactions" className="space-y-4">
          {hasWorkflowDemoData ? (
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle>交易同步记录</CardTitle>
                <CardDescription>{launched ? '同步展示最近的认购、赎回和分红记录，便于发行方查看项目运营结果。' : '产品上线后将同步展示交易记录'}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                  当前列表为投资者门户与持牌券商后台联动后的只读记录，发行方可据此核对项目表现，但不直接处理支付、白名单或账户操作。
                </div>
                <div className="space-y-3">
                  {transactions.length > 0 ? (
                    transactions.map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                        <div className="flex items-center gap-4">
                          <div className={`h-10 w-10 rounded-full flex items-center justify-center ${
                            tx.type === 'subscription' ? 'bg-green-100' : 
                            tx.type === 'redemption' ? 'bg-purple-100' : 'bg-amber-100'
                          }`}>
                            {tx.type === 'subscription' && <TrendingUp className="h-5 w-5 text-green-600" />}
                            {tx.type === 'redemption' && <TrendingDown className="h-5 w-5 text-purple-600" />}
                            {tx.type === 'dividend' && <DollarSign className="h-5 w-5 text-amber-600" />}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-medium">
                                {tx.type === 'subscription' && '认购'}
                                {tx.type === 'redemption' && '赎回'}
                                {tx.type === 'dividend' && '分红派息'}
                              </p>
                              <Badge className={`text-xs ${
                                tx.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                              }`}>
                                {tx.status === 'completed' ? '已完成' : '处理中'}
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-500">
                              {tx.investorName} · {tx.date}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">${tx.amount.toLocaleString()}</p>
                          {tx.shares && (
                            <p className="text-sm text-gray-500">{tx.shares.toLocaleString()} 份额 @ NAV {tx.nav}</p>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8">
                      <History className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-500">暂无交易记录</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-0 shadow-lg">
              <CardContent className="py-16">
                <div className="text-center">
                  <div className="h-16 w-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <History className="h-8 w-8 text-gray-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">暂无交易记录</h3>
                  <p className="text-gray-500 mb-4">产品通过审核并上线后，交易记录将在此展示</p>
                  <Link href={`/issuer/assets/${params.id}/audit-progress`}>
                    <Button variant="outline" className="gap-2">
                      <Clock className="h-4 w-4" />
                      查看审核进度
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="documents" className="space-y-4">
          <Card className="border-0 shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>项目文件</CardTitle>
                <CardDescription>按发行方 / 律所 / 会计所 / 持牌券商分组管理产品相关文档</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {visibleDocumentGroups.map((groupKey) => {
                  const group = RWA_DOCUMENT_GROUP_META[groupKey];
                  const documents = groupedDocuments[groupKey];
                  return (
                    <div key={groupKey} className="rounded-xl border border-gray-200 bg-white">
                      <div className="flex flex-col gap-2 border-b border-gray-100 px-4 py-4 md:flex-row md:items-center md:justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-gray-900">{group.title}</p>
                            <Badge className={group.badgeClassName}>{documents.length} 份</Badge>
                          </div>
                          <p className="mt-1 text-sm text-gray-500">{RWA_DOCUMENT_GROUP_META[groupKey].description}</p>
                        </div>
                      </div>
                      <div className="divide-y divide-gray-100">
                        {documents.map((doc) => (
                          <div key={doc.id} className="flex items-center justify-between gap-3 px-4 py-4 hover:bg-gray-50/50">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <FileText className="h-4 w-4 text-gray-400" />
                                <p className="font-medium text-gray-900">{doc.name}</p>
                                <Badge variant="outline">{doc.typeLabel}</Badge>
                                <Badge className={(issuerDocumentReviews[doc.id] || doc.status) === 'approved' ? 'bg-emerald-100 text-emerald-700' : (issuerDocumentReviews[doc.id] || doc.status) === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}>
                                  {(issuerDocumentReviews[doc.id] || doc.status) === 'approved' ? '已通过' : (issuerDocumentReviews[doc.id] || doc.status) === 'rejected' ? '已驳回' : '审核中'}
                                </Badge>
                              </div>
                              <p className="mt-1 text-sm text-gray-500">提交方：{doc.source} · 更新时间：{doc.updatedAt} · {doc.isLatest ? '当前最新版本' : '历史版本'}</p>
                              <p className="mt-1 text-sm text-gray-500">{getIssuerDocumentPreviewSummary(doc.name)}</p>
                              {doc.history.length > 1 && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {doc.history.map((historyItem) => (
                                    <Badge key={`${doc.id}-${historyItem.version}`} variant="outline" className={historyItem.isLatest ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-600'}>
                                      {historyItem.version} · {historyItem.updatedAt}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <Button variant="outline" size="sm" onClick={() => setPreviewDocument(doc)}>
                                <Eye className="mr-1 h-4 w-4" />
                                查看
                              </Button>
                              <Button variant="outline" size="sm" onClick={() => handleDownloadDocument(doc)}>
                                <Download className="mr-1 h-4 w-4" />
                                下载
                              </Button>
                              {(issuerDocumentReviews[doc.id] || doc.status) === 'pending' && (
                                <>
                                  <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handleIssuerDocumentReview(doc.id, 'approved')}>
                                    通过
                                  </Button>
                                  <Button size="sm" variant="destructive" onClick={() => handleIssuerDocumentReview(doc.id, 'rejected')}>
                                    驳回
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {dynamicProduct && (
                  <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-4 text-sm text-blue-800">
                    当前页面文件资料已联动展示发行方提交的基础资料与合作协议，以及会计事务所、基金秘书、持牌券商等参与方后续交付状态。管理后台与中介机构后台会看到同一资产下对应的资料轨迹。
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="nav-history" className="space-y-4">
          <Card className="border-0 shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>净值披露历史</CardTitle>
                <CardDescription>查看由基金秘书在中介机构后台维护并同步到发行方侧的净值披露历史记录。</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-4 rounded-lg border border-cyan-100 bg-cyan-50 p-4 text-sm text-cyan-800">
                净值、预估年化收益与分红维护均由基金秘书负责。发行方可在这里查看最新同步结果、对应报告和更新时间，但不直接修改数据。
              </div>
              {/* 当前 NAV 概览 */}
              {(() => {
                return (
                  <div className="mb-6 grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div className="rounded-lg border p-4">
                      <p className="text-sm text-muted-foreground">当前净值</p>
                      <p className="text-2xl font-bold">${displayNavSummary.currentNAV.toFixed(4)}</p>
                    </div>
                    <div className="rounded-lg border p-4">
                      <p className="text-sm text-muted-foreground">前次净值</p>
                      <p className="text-2xl font-bold">${displayNavSummary.previousNAV.toFixed(4)}</p>
                    </div>
                    <div className="rounded-lg border p-4">
                      <p className="text-sm text-muted-foreground">24h 涨跌幅</p>
                      <p className={`text-2xl font-bold ${displayNavSummary.change24h >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {displayNavSummary.change24h >= 0 ? '+' : ''}{displayNavSummary.change24h.toFixed(2)}%
                      </p>
                    </div>
                    <div className="rounded-lg border p-4">
                      <p className="text-sm text-muted-foreground">最近更新</p>
                      <p className="text-sm font-medium">{displayNavSummary.lastUpdateDate}</p>
                      <p className="text-xs text-muted-foreground">{displayNavSummary.lastUpdateTime}</p>
                    </div>
                  </div>
                );
              })()}

              {/* 净值披露走势简易图 */}
              {(() => {
                const maxNav = Math.max(...fallbackNavHistory.map(h => h.nav));
                const minNav = Math.min(...fallbackNavHistory.map(h => h.nav));
                const range = maxNav - minNav || 0.01;
                return (
                  <div className="mb-6">
                    <h3 className="text-sm font-medium mb-3">净值披露走势</h3>
                    <div className="flex items-end gap-1 h-32">
                      {[...fallbackNavHistory].reverse().map((record) => {
                        const height = Math.max(8, ((record.nav - minNav) / range) * 100);
                        const isUp = record.changeRate >= 0;
                        return (
                          <div key={record.id} className="flex-1 flex flex-col items-center gap-1" title={`${record.navDate}: $${record.nav.toFixed(4)} (${isUp ? '+' : ''}${record.changeRate.toFixed(2)}%)`}>
                            <span className="text-[10px] text-muted-foreground">{record.nav.toFixed(4)}</span>
                            <div
                              className={`w-full rounded-t ${isUp ? 'bg-green-400' : 'bg-red-400'}`}
                              style={{ height: `${height}%`, minHeight: '4px' }}
                            />
                            <span className="text-[10px] text-muted-foreground">{record.navDate.slice(5)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* 净值披露历史记录表 */}
              <div className="rounded-lg border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-4 py-3 text-left font-medium">净值日期</th>
                      <th className="px-4 py-3 text-left font-medium">净值</th>
                      <th className="px-4 py-3 text-left font-medium">前次净值</th>
                      <th className="px-4 py-3 text-left font-medium">涨跌幅</th>
                      <th className="px-4 py-3 text-left font-medium">更新方式</th>
                      <th className="px-4 py-3 text-left font-medium">对应审计报告</th>
                      <th className="px-4 py-3 text-left font-medium">更新人</th>
                      <th className="px-4 py-3 text-left font-medium">备注</th>
                      <th className="px-4 py-3 text-left font-medium">更新时间</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fallbackNavHistory.map((record) => (
                      <tr key={record.id} className="border-b hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                            {record.navDate}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono font-medium">${record.nav.toFixed(4)}</td>
                        <td className="px-4 py-3 font-mono text-muted-foreground">${record.previousNav.toFixed(4)}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1 ${record.changeRate >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {record.changeRate >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                            {record.changeRate >= 0 ? '+' : ''}{record.changeRate.toFixed(2)}%
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className={record.type === 'manual' ? 'bg-blue-50 text-blue-700' : 'bg-gray-50 text-gray-700'}>
                            {record.type === 'manual' ? '手动' : '自动'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          {record.auditReportName ? (
                            <div className="space-y-1">
                              <p className="max-w-[220px] truncate font-medium text-gray-900">{record.auditReportName}</p>
                              <p className="text-xs text-muted-foreground">
                                {record.auditReportSize ? `${record.auditReportSize} · ` : ''}{record.auditReportUploadedAt || '已上传'}
                              </p>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">自动更新无需上传</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{record.updatedBy}</td>
                        <td className="px-4 py-3 text-muted-foreground max-w-[200px] truncate">{record.note}</td>
                        <td className="px-4 py-3 text-muted-foreground text-xs">{record.updateTime}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="liquidation" className="space-y-4">
          <Card className="border-0 shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>清算/结束申请</CardTitle>
                <CardDescription>提交产品清算申请，审核通过后产品将进入清算流程</CardDescription>
              </div>
              <Link href={`/issuer/assets/${params.id}/liquidation`}>
                <Button className="gap-2 bg-amber-600 hover:bg-amber-700">
                  <FileText className="h-4 w-4" />
                  新建清算申请
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {fallbackLiquidationRecords.map((record) => (
                  <div key={record.id} className="rounded-lg border bg-slate-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-gray-900">{record.title}</p>
                      <Badge variant="outline">{record.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">{record.date}</p>
                    <p className="mt-2 text-sm text-gray-600">{record.detail}</p>
                  </div>
                ))}
                <div className="flex justify-end">
                  <Link href={`/issuer/assets/${params.id}/liquidation`}>
                    <Button className="gap-2 bg-amber-600 hover:bg-amber-700">
                      <Plus className="h-4 w-4" />
                      发起清算申请
                    </Button>
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Liquidation Guidelines */}
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="py-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
                <div className="text-sm text-amber-800">
                  <p className="font-medium mb-1">清算流程说明</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>提交清算申请及所需文件</li>
                    <li>平台管理员审核（1-3个工作日）</li>
                    <li>审核通过后进入清算流程</li>
                    <li>按最终净值完成投资者份额赎回</li>
                    <li>清算周期预计30-60个工作日</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="lifecycle" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                RWA 资产全生命周期
              </CardTitle>
              <CardDescription>从创建到到期的完整流程追踪</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="relative">
                  {/* Timeline line */}
                  <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-gray-200" />
                {lifecycleSteps.map((item, idx) => (
                  <div key={idx} className="relative flex items-start gap-4 pb-8 last:pb-0">
                    <div className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full text-lg ${
                      item.status === 'completed' ? 'bg-emerald-100' :
                      item.status === 'current' ? 'bg-blue-100 ring-2 ring-blue-400 ring-offset-2' :
                      'bg-gray-100'
                    }`}>
                      {item.icon}
                    </div>
                    <div className="flex-1 pt-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-gray-900">{item.step}</h4>
                        <Badge variant={item.status === 'completed' ? 'default' : item.status === 'current' ? 'secondary' : 'outline'} className={
                          item.status === 'completed' ? 'bg-emerald-100 text-emerald-700' :
                          item.status === 'current' ? 'bg-blue-100 text-blue-700' : ''
                        }>
                          {item.status === 'completed' ? '已完成' : item.status === 'current' ? '当前阶段' : '待进行'}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-500 mt-0.5">{item.date}</p>
                      <p className="text-sm text-gray-600 mt-1">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* NAV 更新对话框 */}
      <Dialog open={!!previewDocument} onOpenChange={(open) => !open && setPreviewDocument(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{previewDocument?.name}</DialogTitle>
            <DialogDescription>发行方可在此预览该资产资料的摘要内容，并下载归档文件。</DialogDescription>
          </DialogHeader>
          {previewDocument && (
            <div className="space-y-4">
              <div className="grid gap-3 rounded-lg bg-slate-50 p-4 text-sm md:grid-cols-2">
                <div>
                  <p className="text-xs text-gray-500">所属分组</p>
                  <p className="mt-1 font-medium text-gray-900">{RWA_DOCUMENT_GROUP_META[getIssuerDocumentGroup(previewDocument.name)].title}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">资产代码</p>
                  <p className="mt-1 font-medium text-gray-900">{asset.code}</p>
                </div>
              </div>
              <div className="min-h-[240px] rounded-lg border bg-white p-5">
                <div className="flex h-full min-h-[200px] flex-col justify-center rounded-lg border border-dashed bg-slate-50 px-6 py-8">
                  <FileText className="mb-4 h-10 w-10 text-slate-400" />
                  <p className="text-base font-semibold text-gray-900">{previewDocument.name}</p>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">{getIssuerDocumentPreviewSummary(previewDocument.name)}</p>
                  <div className="mt-4 space-y-2 self-stretch">
                    <p className="text-xs font-semibold text-gray-500">历史更新记录</p>
                    {previewDocument.history.map((historyItem) => (
                      <div key={`${previewDocument.id}-${historyItem.version}`} className="rounded-md border bg-white px-3 py-2 text-left text-xs text-gray-600">
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-medium text-gray-900">{historyItem.version}</span>
                          <span>{historyItem.updatedAt}</span>
                        </div>
                        <p className="mt-1">{historyItem.summary}</p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-4 text-xs leading-relaxed text-gray-500">
                    当前为演示预览内容。接入真实文件服务后，此处可展示同一份 PDF / 图片 / Office 文档，并与管理后台、投资者门户联动查看。
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPreviewDocument(null)}>关闭</Button>
                <Button onClick={() => handleDownloadDocument(previewDocument)}>
                  <Download className="mr-2 h-4 w-4" />
                  下载文件
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showProviderDialog} onOpenChange={setShowProviderDialog}>
        <DialogContent className="flex h-[min(880px,calc(100vh-40px))] w-[min(1360px,calc(100vw-40px))] max-w-[calc(100vw-40px)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(1360px,calc(100vw-40px))]">
          <DialogHeader className="shrink-0 border-b bg-white px-6 py-5 pr-12">
            <DialogTitle>变更服务机构</DialogTitle>
            <DialogDescription>按中介机构角色调整当前资产的参与机构，每个角色可配置多家机构，并需保留 1 家角色主服务机构。</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/70 px-6 py-4">
            <div className="mb-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
              <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                <p className="font-medium text-blue-900">当前资产：{asset.name} · {asset.code}</p>
                <p className="mt-1 text-xs text-blue-700">已选机构会同步到中介机构后台；历史移除记录、任务和文件继续保留。</p>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-lg border bg-white px-3 py-2">
                  <p className="text-gray-500">已选机构</p>
                  <p className="mt-1 text-lg font-semibold text-gray-900">{providerDialogSelectedCount}</p>
                </div>
                <div className="rounded-lg border bg-white px-3 py-2">
                  <p className="text-gray-500">启用角色</p>
                  <p className="mt-1 text-lg font-semibold text-gray-900">{providerDialogEnabledRoleCount}</p>
                </div>
                <div className={cn(
                  'rounded-lg border px-3 py-2',
                  providerDialogMissingPrimaryRoles.length > 0 ? 'border-amber-200 bg-amber-50 text-amber-800' : 'bg-white text-gray-900',
                )}>
                  <p className="text-gray-500">主机构检查</p>
                  <p className="mt-1 truncate text-sm font-semibold">
                    {providerDialogMissingPrimaryRoles.length > 0 ? providerDialogMissingPrimaryRoles.join('、') : '已就绪'}
                  </p>
                </div>
              </div>
            </div>
            <div className="space-y-3">
              {groupedAvailableProviders.map((group) => {
                const selectedInRole = group.providers.filter((provider) => providerSelectionMap[provider.id]?.selected);
                const rolePrimary = selectedInRole.find((provider) => providerSelectionMap[provider.id]?.isPrimary);
                return (
                  <div key={group.type} className="rounded-lg border bg-white p-4 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-gray-900">{group.label}</p>
                          <Badge variant="outline">{selectedInRole.length} 家已选</Badge>
                          {rolePrimary && (
                            <Badge className="max-w-full bg-amber-100 text-amber-700">
                              <span className="truncate">主：{rolePrimary.name}</span>
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-gray-500">{group.description}</p>
                      </div>
                      <p className="text-xs text-gray-500">可选 {group.providers.length} 家</p>
                    </div>
                    <div className="mt-3 rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-2">
                      {selectedInRole.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-slate-600">本角色已选</span>
                          {selectedInRole.map((provider) => (
                            <span
                              key={`${group.type}-${provider.id}-selected`}
                              className={cn(
                                'inline-flex max-w-[260px] items-center gap-1 rounded-full border px-2.5 py-1 text-xs',
                                providerSelectionMap[provider.id]?.isPrimary
                                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                                  : 'border-blue-100 bg-white text-blue-800',
                              )}
                              title={provider.name}
                            >
                              <span className="truncate">{provider.name}</span>
                              {providerSelectionMap[provider.id]?.isPrimary && <span className="shrink-0 font-semibold">主</span>}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">本角色暂未选择机构。</p>
                      )}
                    </div>
                    <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                      {group.providers.length > 0 ? group.providers.map((provider) => {
                        const current = providerSelectionMap[provider.id] || { selected: false, isPrimary: false };
                        return (
                          <div
                            key={provider.id}
                            className={cn(
                              'flex min-h-[152px] min-w-0 flex-col justify-between overflow-hidden rounded-lg border p-3 transition-colors',
                              current.isPrimary
                                ? 'border-amber-300 bg-amber-50/60 ring-1 ring-amber-200'
                                : current.selected
                                  ? 'border-blue-300 bg-blue-50/60 ring-1 ring-blue-100'
                                  : 'bg-white hover:border-gray-300',
                            )}
                          >
                            <div className="min-w-0">
                              <div className="flex min-w-0 items-start justify-between gap-3">
                                <label className="flex min-w-0 flex-1 items-start gap-3">
                                  <input
                                    type="checkbox"
                                    checked={current.selected}
                                    onChange={(event) => {
                                      const checked = event.target.checked;
                                      setProviderSelectionMap((prev) => {
                                        const next = { ...prev };
                                        next[provider.id] = {
                                          selected: checked,
                                          isPrimary: checked ? prev[provider.id]?.isPrimary || false : false,
                                        };
                                        const roleProviderIds = group.providers.map((item) => item.id);
                                        const selectedRoleProviders = roleProviderIds.filter((providerId) => next[providerId]?.selected);
                                        const primaryRoleProviders = selectedRoleProviders.filter((providerId) => next[providerId]?.isPrimary);

                                        if (checked && selectedRoleProviders.length === 1) {
                                          next[provider.id] = { selected: true, isPrimary: true };
                                        } else if (!checked && current.isPrimary && selectedRoleProviders.length > 0) {
                                          const fallbackId = selectedRoleProviders[0];
                                          next[fallbackId] = { ...next[fallbackId], isPrimary: true };
                                        } else if (checked && primaryRoleProviders.length === 0) {
                                          next[provider.id] = { selected: true, isPrimary: true };
                                        }

                                        return next;
                                      });
                                    }}
                                    className="mt-1 h-4 w-4 shrink-0"
                                  />
                                  <span className="min-w-0">
                                    <span className="block truncate text-sm font-semibold text-gray-900" title={provider.name}>
                                      {provider.name}
                                    </span>
                                    <span className="mt-1 block truncate text-xs text-gray-500" title={provider.licenseNumber || provider.id}>
                                      {provider.licenseNumber || provider.id}
                                    </span>
                                  </span>
                                </label>
                                <div className="flex shrink-0 flex-col items-end gap-1">
                                  {current.selected && (
                                    <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">已选</Badge>
                                  )}
                                  {current.isPrimary && (
                                    <Badge className="bg-amber-100 text-amber-700">角色主机构</Badge>
                                  )}
                                </div>
                              </div>
                              <p className="mt-3 truncate text-xs text-gray-500" title={`${provider.contactPerson || '待补充联系人'} · ${provider.contactEmail || '待补充邮箱'}`}>
                                {provider.contactPerson || '待补充联系人'} · {provider.contactEmail || '待补充邮箱'}
                              </p>
                            </div>
                            <div className="mt-3">
                              <Button
                                type="button"
                                size="sm"
                                variant={current.isPrimary ? 'default' : 'outline'}
                                disabled={!current.selected}
                                className="h-8 w-full min-w-0 px-3 text-xs"
                                title={current.isPrimary ? '当前角色主服务机构' : '设为该角色主服务机构'}
                                aria-label={current.isPrimary ? `${provider.name} 是当前角色主服务机构` : `将 ${provider.name} 设为该角色主服务机构`}
                                onClick={() => {
                                  setProviderSelectionMap((prev) => {
                                    const next = { ...prev };
                                    group.providers.forEach((item) => {
                                      if (!next[item.id]) {
                                        next[item.id] = { selected: false, isPrimary: false };
                                      }
                                      if (next[item.id].selected) {
                                        next[item.id] = {
                                          ...next[item.id],
                                          isPrimary: item.id === provider.id,
                                        };
                                      }
                                    });
                                    return next;
                                  });
                                }}
                              >
                                <span className="truncate">{current.isPrimary ? '当前主机构' : '设为主机构'}</span>
                              </Button>
                            </div>
                          </div>
                        );
                      }) : (
                        <div className="rounded-lg border border-dashed bg-white p-4 text-sm text-gray-500">
                          当前暂无可分配的{group.label}，请先在中介机构后台完成审核入驻。
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="shrink-0 border-t bg-white px-6 py-4">
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div className="space-y-2">
                <Label>变更原因</Label>
                <Textarea
                  value={providerReason}
                  onChange={(event) => setProviderReason(event.target.value)}
                  className="min-h-20 resize-none"
                  placeholder="例如：根据本轮资产发行阶段调整各中介角色分工，并保留历史服务记录。"
                />
              </div>
              <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowProviderDialog(false)}>取消</Button>
              <Button onClick={handleSaveProviders} className="bg-blue-600 hover:bg-blue-700">保存变更并同步通知</Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showTaskDialog} onOpenChange={setShowTaskDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>发布执行任务</DialogTitle>
            <DialogDescription>给当前资产下的服务机构下发执行任务，例如更新审计报告、法律意见或钱包报备文件。</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>目标服务机构</Label>
                <select
                  className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm"
                  value={effectiveSelectedTaskProviderId}
                  onChange={(event) => setSelectedTaskProviderId(event.target.value)}
                >
                  {activeProjectProviders.map((provider) => (
                    <option key={provider.id} value={provider.id}>
                      {provider.name} · {getProviderRoleLabel(provider.type)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>截止日期</Label>
                <Input value={taskDueDate} onChange={(event) => setTaskDueDate(event.target.value)} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>任务名称</Label>
              <Input value={taskTypeDraft} onChange={(event) => setTaskTypeDraft(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>任务说明</Label>
              <Textarea value={taskDescriptionDraft} onChange={(event) => setTaskDescriptionDraft(event.target.value)} />
            </div>
            <div className="rounded-lg border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800">
              任务同步后，中介机构工作台和项目协作页会看到该资产的新任务，便于演示“项目方下发任务 到 服务机构处理 到 上传资料”的闭环。
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowTaskDialog(false)}>取消</Button>
              <Button onClick={handleAssignTaskFromAsset} className="bg-blue-600 hover:bg-blue-700">发布任务并同步通知</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>确认删除资产</DialogTitle>
            <DialogDescription>删除后当前演示资产将从发行方资产列表中移除，且该操作不可撤销。</DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p className="font-medium">{asset.name}</p>
            <p className="mt-1">资产代码：{asset.code}</p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>取消</Button>
            <Button
              variant="destructive"
              onClick={() => {
                setShowDeleteDialog(false);
                toast.success('演示资产已删除', {
                  description: '已从当前发行方资产列表中移除该项目。',
                });
                router.push('/issuer/assets');
              }}
            >
              确认删除
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
