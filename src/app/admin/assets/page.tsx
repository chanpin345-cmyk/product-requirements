'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Globe,
  Hash,
  History,
  Layers,
  MoreHorizontal,
  RefreshCw,
  Search,
  Shield,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { DataPagination } from '@/components/common/data-pagination';
import { ADMIN_ASSET_OVERVIEW, type AdminAssetOverview } from '@/lib/admin-asset-overview';
import { getRolePrimaryProviderSummaries, getStoredProducts, updateProductStatus, type Product } from '@/lib/product-utils';
import { updateIssuerTaskAssignmentsForAssetAndType } from '@/lib/intermediary-task-assignments';
import { addReviewFeedback, type ReviewFeedbackAudience } from '@/lib/review-feedback';
import { buildRwaAssetView, getRwaDocumentPreviewSummary, RWA_DOCUMENT_GROUP_META, type RwaDisclosureCoverageItem } from '@/lib/rwa-asset-view';
import { getAssetNotificationSummary, getServiceProviderChangeLogs } from '@/lib/issuer-service-provider-ops';
import { getTaskOperationBadgeClass, getTaskOperationLabel, getTaskOperationLogs } from '@/lib/task-operation-log';
import { getRwaWorkflowState, getWorkflowBadgeLabel, upsertRwaWorkflowState, useRwaWorkflowStateSignal } from '@/lib/rwa-workflow-state';
import { useAssetAttributeConfig } from '@/lib/asset-attribute-config';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';

type AssetStatus = 'pending_launch' | 'active' | 'suspended' | 'closed';
type FileReviewStatus = 'uploaded' | 'approved' | 'pending' | 'missing' | 'rejected';
type WalletReviewStatus = 'approved' | 'pending' | 'draft' | 'rejected';
type WalletRole = 'main' | 'backup';
type LicensedWalletType = 'fundraising' | 'reserve' | 'mint_receipt' | 'operation';
type MintStatus = 'not_started' | 'pending_wallet_setup' | 'ready_to_mint' | 'minting' | 'minted';
type SubmitterReviewStatus = 'pending' | 'approved' | 'rejected';
type SubmitterKey = 'issuer' | IntermediaryAssignment['type'];
type AssetCenterTab = 'initial-review' | 'registry';
type WorkflowFilter =
  | 'all'
  | 'materials_in_progress'
  | 'issuer_reviewing'
  | 'submitted_to_broker'
  | 'submitted_to_admin'
  | 'pending_tokenization_application'
  | 'tokenization_deploying'
  | 'tokenized_ready'
  | 'pending_listing_review';
type ProductUpdateStatus = 'pending' | 'approved' | 'rejected';
type ProductUpdateType = 'info_update' | 'audit_report' | 'dividend_update' | 'contract_update';

interface AssetDocument {
  name: string;
  type: string;
  size: string;
  date?: string;
  reviewStatus?: FileReviewStatus;
  rejectReason?: string;
}

interface AuditReport {
  name: string;
  date: string;
  auditor: string;
  status: string;
  reviewStatus?: FileReviewStatus;
  rejectReason?: string;
}

interface IntermediaryFile {
  name: string;
  required: boolean;
  status: FileReviewStatus;
  fileName?: string;
  uploadedAt?: string;
  rejectReason?: string;
}

interface IntermediaryAssignment {
  type: 'law_firm' | 'accounting_firm' | 'security_audit_firm' | 'fund_secretary' | 'licensed_entity';
  institutionName: string;
  institutionCode: string;
  contactPerson: string;
  serviceScope: string;
  status: 'assigned' | 'in_progress' | 'completed' | 'blocked';
  rejectReason?: string;
  rejectedAt?: string;
  resubmittedAt?: string;
  files: IntermediaryFile[];
}

interface FundraisingWallet {
  id: string;
  role: WalletRole;
  type?: LicensedWalletType;
  label?: string;
  chain: string;
  address: string;
  currency: string;
  purpose: string;
  status: WalletReviewStatus;
  approvalFile?: string;
  submittedAt?: string;
  reviewedAt?: string;
  rejectReason?: string;
  isActive?: boolean;
}

interface ReviewDocument {
  key: string;
  owner: SubmitterKey;
  source: 'issuer_doc' | 'product_doc' | 'audit_report' | 'intermediary_file' | 'wallet_file';
  sourceId: string;
  name: string;
  fileName: string;
  meta: string;
  status: FileReviewStatus;
  rejectReason?: string;
  history?: Array<{
    version: string;
    updatedAt: string;
    status: 'approved' | 'pending' | 'rejected';
    summary: string;
    isLatest: boolean;
  }>;
}

type ReviewDocumentGroupKey = 'issuer' | 'law_firm' | 'accounting_firm' | 'licensed_entity' | 'security_audit_firm' | 'fund_secretary' | 'other';

interface ProductUpdate {
  id: string;
  productId: string;
  productName: string;
  productCode: string;
  productType: string;
  issuerName: string;
  updateType: ProductUpdateType;
  updateTypeLabel: string;
  submittedAt: string;
  status: ProductUpdateStatus;
  reviewer?: string;
  reviewedAt?: string;
  reviewNote?: string;
  changes: {
    field: string;
    fieldLabel: string;
    oldValue: string;
    newValue: string;
  }[];
  documents?: {
    name: string;
    type: string;
    size: string;
    uploadDate: string;
  }[];
}

interface AdminWorkflowActionButtonConfig {
  key: 'review' | 'initial_approve' | 'deployment' | 'listing_approve' | 'reject';
  label: string;
  enabled: boolean;
  active: boolean;
  tone?: 'emerald' | 'purple' | 'blue' | 'red' | 'slate';
  hint: string;
  stateLabel: string;
}

interface Asset {
  id: string;
  source?: 'shared' | 'issuer_submission';
  name: string;
  code: string;
  type: string;
  issuer: string;
  issuerKYB: string;
  issuerRegNo: string;
  issuerAuthSignatory: string;
  issuerSubmissionStatus: SubmitterReviewStatus;
  issuerRejectReason?: string;
  issuerRejectedAt?: string;
  issuerResubmittedAt?: string;
  status: AssetStatus;
  aum: number;
  nav: number;
  navDate: string;
  navChange: string;
  investorCount: number;
  whitelistCount?: number;
  subscribedShares?: number;
  pendingSubscriptionShares?: number;
  submittedAt: string;
  createdAt: string;
  annualYield: string;
  chains: string[];
  totalSupply: string;
  description: string;
  minInvestment: string;
  riskLevel: string;
  lockPeriod: string;
  dividendFrequency: string;
  contractAddresses: { chain: string; address: string }[];
  assetAllocation?: Array<{ category: string; percentage: number; amount: number }>;
  disclosureCoverage?: RwaDisclosureCoverageItem[];
  auditReports: AuditReport[];
  issuerDocs: AssetDocument[];
  productDocs: AssetDocument[];
  intermediaryAssignments: IntermediaryAssignment[];
  fundraisingWallets: FundraisingWallet[];
  mintStatus?: MintStatus;
  mintedAt?: string;
  primaryServiceProviderName?: string;
  rolePrimaryProviderSummary?: string;
  pricingCurrency?: string;
  initialNavReportName?: string;
  serviceAgreementCount?: number;
  rejectReason?: string;
  rejectedAt?: string;
  sourceTypeId?: string;
  underlyingAssetJurisdiction?: string;
  specificFields?: Record<string, string>;
}

const statusConfig: Record<AssetStatus, { label: string; color: string; icon: React.ComponentType<{ className?: string }> }> = {
  pending_launch: { label: '待首发审核', color: 'bg-yellow-100 text-yellow-700', icon: Clock },
  active: { label: '已上线', color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2 },
  suspended: { label: '已驳回/暂停', color: 'bg-red-100 text-red-700', icon: XCircle },
  closed: { label: '已关闭', color: 'bg-gray-100 text-gray-700', icon: FileText },
};

const fileStatusConfig: Record<FileReviewStatus, { label: string; color: string }> = {
  uploaded: { label: '已上传', color: 'bg-blue-100 text-blue-700' },
  approved: { label: '已确认', color: 'bg-emerald-100 text-emerald-700' },
  pending: { label: '待复核', color: 'bg-amber-100 text-amber-700' },
  missing: { label: '缺失', color: 'bg-red-100 text-red-700' },
  rejected: { label: '需补正', color: 'bg-red-100 text-red-700' },
};

const walletStatusConfig: Record<WalletReviewStatus, { label: string; color: string }> = {
  approved: { label: '已报备', color: 'bg-emerald-100 text-emerald-700' },
  pending: { label: '待管理后台审核', color: 'bg-amber-100 text-amber-700' },
  draft: { label: '机构草稿', color: 'bg-slate-100 text-slate-700' },
  rejected: { label: '已驳回', color: 'bg-red-100 text-red-700' },
};

const mintStatusConfig: Record<MintStatus, { label: string; color: string }> = {
  not_started: { label: '未开始', color: 'bg-slate-100 text-slate-700' },
  pending_wallet_setup: { label: '待钱包准备', color: 'bg-amber-100 text-amber-700' },
  ready_to_mint: { label: '待发起铸造', color: 'bg-blue-100 text-blue-700' },
  minting: { label: '铸造中', color: 'bg-purple-100 text-purple-700' },
  minted: { label: '已完成铸造', color: 'bg-emerald-100 text-emerald-700' },
};

const submitterStatusConfig: Record<SubmitterReviewStatus, { label: string; color: string }> = {
  pending: { label: '待审核', color: 'bg-amber-100 text-amber-700' },
  approved: { label: '已通过', color: 'bg-emerald-100 text-emerald-700' },
  rejected: { label: '已驳回', color: 'bg-red-100 text-red-700' },
};

const intermediaryTypeLabel: Record<IntermediaryAssignment['type'], string> = {
  law_firm: '律所',
  accounting_firm: '会计审计机构',
  security_audit_firm: '技术审计机构',
  fund_secretary: '基金秘书',
  licensed_entity: '持牌券商',
};

const submitterAudienceLabel: Record<SubmitterKey, string> = {
  issuer: '发行方',
  law_firm: '律师事务所',
  accounting_firm: '会计事务所',
  security_audit_firm: '技术审计机构',
  fund_secretary: '基金秘书',
  licensed_entity: '持牌券商',
};

const ASSET_CENTER_TABS: Array<{ key: AssetCenterTab; label: string; description: string }> = [
  { key: 'initial-review', label: '首发审核', description: '处理待上架、补正中的首发申请与参与方资料。' },
  { key: 'registry', label: '资产台账', description: '查看所有已建产品的状态、首发审核结果与后续台账信息。' },
];

const WORKFLOW_FILTER_OPTIONS: Array<{
  key: WorkflowFilter;
  label: string;
  description: string;
  badgeClassName: string;
}> = [
  { key: 'all', label: '全部工作流', description: '查看所有首发申请阶段', badgeClassName: 'bg-slate-100 text-slate-700' },
  { key: 'materials_in_progress', label: '机构上传中', description: '中介机构仍在上传或补正材料', badgeClassName: 'bg-amber-100 text-amber-700' },
  { key: 'issuer_reviewing', label: '发行方复核中', description: '发行方正在逐项复核中介资料', badgeClassName: 'bg-cyan-100 text-cyan-700' },
  { key: 'submitted_to_broker', label: '待券商审核', description: '发行方已提交持牌券商后台审核', badgeClassName: 'bg-indigo-100 text-indigo-700' },
  { key: 'submitted_to_admin', label: '待后台首发审核', description: '持牌券商已确认代币化信息并提交后台', badgeClassName: 'bg-violet-100 text-violet-700' },
  { key: 'pending_tokenization_application', label: '待券商发起代币化', description: '管理后台首发审核通过，等待持牌券商提交RWA代币化申请', badgeClassName: 'bg-sky-100 text-sky-700' },
  { key: 'tokenization_deploying', label: '部署合约中', description: '持牌券商已提交RWA代币化申请，管理后台正在部署合约', badgeClassName: 'bg-purple-100 text-purple-700' },
  { key: 'tokenized_ready', label: '待申请上线投资者门户', description: '首发审核通过，代币化完成，待券商提交投资者门户上线申请', badgeClassName: 'bg-blue-100 text-blue-700' },
  { key: 'pending_listing_review', label: '待上线申请审核', description: '持牌券商已申请上线投资者门户', badgeClassName: 'bg-emerald-100 text-emerald-700' },
];

const productUpdateStatusConfig: Record<ProductUpdateStatus, { label: string; color: string }> = {
  pending: { label: '待审核', color: 'bg-amber-100 text-amber-700' },
  approved: { label: '已通过', color: 'bg-emerald-100 text-emerald-700' },
  rejected: { label: '已拒绝', color: 'bg-red-100 text-red-700' },
};

const productUpdateTypeColors: Record<ProductUpdateType, string> = {
  info_update: 'bg-blue-100 text-blue-700',
  audit_report: 'bg-emerald-100 text-emerald-700',
  dividend_update: 'bg-amber-100 text-amber-700',
  contract_update: 'bg-purple-100 text-purple-700',
};

const updatePriorityConfig = {
  high: {
    label: '高优先级',
    badgeClassName: 'bg-red-100 text-red-700',
    panelClassName: 'border-red-200 bg-red-50/70',
    hintClassName: 'text-red-600',
  },
  medium: {
    label: '中优先级',
    badgeClassName: 'bg-amber-100 text-amber-700',
    panelClassName: 'border-amber-200 bg-amber-50/80',
    hintClassName: 'text-amber-700',
  },
  low: {
    label: '低优先级',
    badgeClassName: 'bg-emerald-100 text-emerald-700',
    panelClassName: 'border-emerald-200 bg-emerald-50/80',
    hintClassName: 'text-emerald-700',
  },
} as const;

const MOCK_ASSETS: Asset[] = [
  {
    id: '1',
    name: 'Global USD Money Market Fund',
    code: 'MMF-Global-USD',
    type: '货币市场基金',
    issuer: 'Global Fund Management LLC',
    issuerKYB: '已认证',
    issuerRegNo: 'CR202400123',
    issuerAuthSignatory: 'John Smith (CEO)',
    issuerSubmissionStatus: 'approved',
    status: 'active',
    aum: 15593000,
    nav: 1.0234,
    navDate: '2026-05-22',
    navChange: '+0.12%',
    investorCount: 1523,
    submittedAt: '2026-01-15',
    createdAt: '2026-01-10',
    annualYield: '4.5%',
    chains: ['Ethereum', 'Polygon'],
    totalSupply: '10,000,000',
    description: '本基金主要投资于短期美元货币市场工具，包括国库券、商业票据、银行承兑汇票等，追求稳定的短期收益。',
    minInvestment: '$100',
    riskLevel: '低',
    lockPeriod: '无锁定期',
    dividendFrequency: '月度',
    contractAddresses: [
      { chain: 'Ethereum', address: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD38' },
      { chain: 'Polygon', address: '0x8ba1f109551bD432803012645Ac136ddd64DBA72' },
    ],
    auditReports: [{ name: '2024年度审计报告', date: '2025-03-15', auditor: '德勤 (Deloitte)', status: '已出具' }],
    issuerDocs: [
      { name: '公司注册证书', type: 'PDF', size: '2.1 MB' },
      { name: '公司章程', type: 'PDF', size: '3.5 MB' },
      { name: '授权签字人身份证明', type: 'PDF', size: '1.2 MB' },
    ],
    productDocs: [
      { name: '发行备忘录', type: 'PDF', size: '5.8 MB', date: '2026-01-10' },
      { name: '合规意见书', type: 'PDF', size: '1.5 MB', date: '2026-01-08' },
    ],
    intermediaryAssignments: [
      {
        type: 'law_firm',
        institutionName: '环球合规律师事务所',
        institutionCode: 'RWA-LAW-G7K3D2',
        contactPerson: '陈律师',
        serviceScope: '发行法律意见书与销售辖区限制审查',
        status: 'completed',
        files: [
          { name: '法律意见书', required: true, status: 'approved', fileName: 'MMF_法律意见书.pdf', uploadedAt: '2026-01-08' },
          { name: '合规审查清单', required: true, status: 'approved', fileName: 'MMF_合规清单.pdf', uploadedAt: '2026-01-08' },
        ],
      },
      {
        type: 'licensed_entity',
        institutionName: '香港虚拟资产服务有限公司',
        institutionCode: 'RWA-VASP-H9L2C8',
        contactPerson: '张明',
        serviceScope: '募资钱包报备、白名单与投资者运营',
        status: 'completed',
        files: [
          { name: '运营托管协议', required: true, status: 'approved', fileName: 'MMF_运营托管协议.pdf', uploadedAt: '2026-01-09' },
        ],
      },
    ],
    fundraisingWallets: [
      {
        id: 'w-101',
        role: 'main',
        chain: 'Ethereum',
        address: '0x91aBcD45eF67012aC3dE456789fABcD123456789',
        currency: 'USDC',
        purpose: '主募资钱包，接收投资者认购款。',
        status: 'approved',
        approvalFile: 'MMF_主钱包监管报备回执.pdf',
        submittedAt: '2026-01-09 10:30',
        reviewedAt: '2026-01-09 16:10',
      },
    ],
  },
  {
    id: '2',
    name: 'High Yield Bond Fund',
    code: 'FB-HY-Bond-USD',
    type: '固定收益基金',
    issuer: 'Global Fund Management LLC',
    issuerKYB: '已认证',
    issuerRegNo: 'CR202400123',
    issuerAuthSignatory: 'John Smith (CEO)',
    issuerSubmissionStatus: 'approved',
    status: 'active',
    aum: 13742000,
    nav: 1.0178,
    navDate: '2026-05-22',
    navChange: '+0.08%',
    investorCount: 892,
    submittedAt: '2026-02-01',
    createdAt: '2026-01-25',
    annualYield: '6.2%',
    chains: ['Ethereum'],
    totalSupply: '5,000,000',
    description: '本基金投资于全球高收益债券市场，通过多元化配置降低单一信用风险，追求较高固定收益回报。',
    minInvestment: '$1,000',
    riskLevel: '中',
    lockPeriod: '6个月',
    dividendFrequency: '季度',
    contractAddresses: [{ chain: 'Ethereum', address: '0x1234f109551bD432803012645Ac136ddd64DB567' }],
    auditReports: [{ name: '2024年度审计报告', date: '2025-03-10', auditor: '普华永道 (PwC)', status: '已出具' }],
    issuerDocs: [{ name: '公司注册证书', type: 'PDF', size: '2.1 MB' }],
    productDocs: [{ name: '基金章程', type: 'PDF', size: '6.1 MB', date: '2026-01-25' }],
    intermediaryAssignments: [],
    fundraisingWallets: [],
  },
  {
    id: '3',
    name: 'Emerging Markets Bond Fund',
    code: 'EM-Bond-USD',
    type: '固定收益基金',
    issuer: 'Alpha Structured Products',
    issuerKYB: '已认证',
    issuerRegNo: 'CR202400456',
    issuerAuthSignatory: 'David Wong (CFO)',
    issuerSubmissionStatus: 'pending',
    status: 'pending_launch',
    aum: 0,
    nav: 1.0000,
    navDate: '2026-04-05',
    navChange: '首发',
    investorCount: 0,
    submittedAt: '2026-04-05',
    createdAt: '2026-04-01',
    annualYield: '7.8%',
    chains: ['Ethereum', 'Polygon', 'Arbitrum'],
    totalSupply: '8,000,000',
    description: '本基金聚焦新兴市场债券，覆盖亚太、拉美、中东等区域的主权债及企业债，通过主动管理捕捉新兴市场增长机遇。',
    minInvestment: '$5,000',
    riskLevel: '中高',
    lockPeriod: '12个月',
    dividendFrequency: '半年度',
    contractAddresses: [
      { chain: 'Ethereum', address: '0xabcd35Cc6634C0532925a3b844Bc9e7595f2bA12' },
      { chain: 'Polygon', address: '0xdcba1f109551bD432803012645Ac136ddd64DBD34' },
      { chain: 'Arbitrum', address: '0xefab56789012bD432803012645Ac136ddd64DBE56' },
    ],
    auditReports: [{ name: '初始审计报告', date: '2026-03-28', auditor: '安永 (EY)', status: '已出具' }],
    issuerDocs: [
      { name: '公司注册证书', type: 'PDF', size: '1.8 MB' },
      { name: '公司章程', type: 'PDF', size: '4.0 MB' },
      { name: '授权签字人身份证明', type: 'PDF', size: '1.0 MB' },
    ],
    productDocs: [
      { name: '白皮书', type: 'PDF', size: '8.5 MB', date: '2026-04-01' },
      { name: '代币经济学', type: 'PDF', size: '3.2 MB', date: '2026-04-01' },
      { name: '法律意见书', type: 'PDF', size: '2.0 MB', date: '2026-03-28' },
      { name: '估值报告', type: 'PDF', size: '5.5 MB', date: '2026-03-25' },
    ],
    intermediaryAssignments: [
      {
        type: 'law_firm',
        institutionName: '环球合规律师事务所',
        institutionCode: 'RWA-LAW-G7K3D2',
        contactPerson: '陈律师',
        serviceScope: '发行法律意见书与销售辖区限制审查',
        status: 'completed',
        files: [
          { name: '法律意见书', required: true, status: 'approved', fileName: 'EM_Bond_法律意见书.pdf', uploadedAt: '2026-03-28' },
          { name: '销售辖区限制清单', required: true, status: 'uploaded', fileName: 'EM_Bond_销售限制清单.xlsx', uploadedAt: '2026-03-29' },
        ],
      },
      {
        type: 'accounting_firm',
        institutionName: '华信会计师事务所',
        institutionCode: 'RWA-AUD-Q2M5P9',
        contactPerson: '李审计',
        serviceScope: '底层资产审计与估值复核',
        status: 'completed',
        files: [
          { name: '初始审计报告', required: true, status: 'approved', fileName: 'EM_Bond_初始审计报告.pdf', uploadedAt: '2026-03-28' },
          { name: '估值复核报告', required: true, status: 'approved', fileName: 'EM_Bond_估值复核报告.pdf', uploadedAt: '2026-03-25' },
        ],
      },
      {
        type: 'licensed_entity',
        institutionName: '香港虚拟资产服务有限公司',
        institutionCode: 'RWA-VASP-H9L2C8',
        contactPerson: '张明',
        serviceScope: '募资钱包报备、白名单与投资者运营',
        status: 'in_progress',
        files: [
          { name: '运营托管协议', required: true, status: 'uploaded', fileName: 'EM_Bond_运营托管协议.pdf', uploadedAt: '2026-04-03' },
          { name: '募资钱包内部审批单', required: true, status: 'pending', fileName: 'EM_Bond_募资钱包审批单.pdf', uploadedAt: '2026-04-04' },
        ],
      },
    ],
    fundraisingWallets: [
      {
        id: 'w-301',
        role: 'main',
        chain: 'Ethereum',
        address: '0x8f3A0D4fB9E6cA12F2aB3c45D6E7f8901234A5bC',
        currency: 'USDC',
        purpose: '主募资钱包，接收 Ethereum 认购资金。',
        status: 'pending',
        approvalFile: 'EM_Bond_主钱包报备审批单.pdf',
        submittedAt: '2026-04-04 15:20',
      },
      {
        id: 'w-302',
        role: 'backup',
        chain: 'Polygon',
        address: '0xA772b4F6e8910CcD23456789ABcDef0123456789',
        currency: 'USDC',
        purpose: '备用募资钱包，用于 Polygon 通道。',
        status: 'approved',
        approvalFile: 'EM_Bond_副钱包报备回执.pdf',
        submittedAt: '2026-04-03 11:20',
        reviewedAt: '2026-04-03 17:40',
      },
    ],
  },
  {
    id: '4',
    name: 'Global Real Estate Fund',
    code: 'CE-Global-RE',
    type: '房地产信托',
    issuer: 'Pacific Real Estate Holdings',
    issuerKYB: '已认证',
    issuerRegNo: 'CR202400789',
    issuerAuthSignatory: 'Sarah Chen (Managing Director)',
    issuerSubmissionStatus: 'pending',
    status: 'pending_launch',
    aum: 0,
    nav: 2.3456,
    navDate: '2026-03-28',
    navChange: '首发',
    investorCount: 0,
    submittedAt: '2026-04-01',
    createdAt: '2026-03-28',
    annualYield: '5.1%',
    chains: ['Ethereum', 'Polygon'],
    totalSupply: '20,000,000',
    description: '本基金投资于全球优质商业地产项目，涵盖写字楼、购物中心、物流仓储等资产类别。',
    minInvestment: '$10,000',
    riskLevel: '中',
    lockPeriod: '24个月',
    dividendFrequency: '季度',
    contractAddresses: [
      { chain: 'Ethereum', address: '0x567835Cc6634C0532925a3b844Bc9e7595f2bC90' },
      { chain: 'Polygon', address: '0x90121f109551bD432803012645Ac136ddd64DBF12' },
    ],
    auditReports: [{ name: '初始审计报告', date: '2026-03-25', auditor: '毕马威 (KPMG)', status: '已出具' }],
    issuerDocs: [
      { name: '公司注册证书', type: 'PDF', size: '2.5 MB' },
      { name: '信托契约', type: 'PDF', size: '6.0 MB' },
      { name: '授权签字人身份证明', type: 'PDF', size: '1.3 MB' },
    ],
    productDocs: [
      { name: '物业组合报告', type: 'PDF', size: '12.0 MB', date: '2026-03-28' },
      { name: '估值报告', type: 'PDF', size: '7.8 MB', date: '2026-03-25' },
      { name: '法律意见书', type: 'PDF', size: '2.5 MB', date: '2026-03-22' },
    ],
    intermediaryAssignments: [
      {
        type: 'law_firm',
        institutionName: '环球合规律师事务所',
        institutionCode: 'RWA-LAW-G7K3D2',
        contactPerson: '陈律师',
        serviceScope: '信托结构法律意见书',
        status: 'completed',
        files: [
          { name: '法律意见书', required: true, status: 'approved', fileName: 'REIT_法律意见书.pdf', uploadedAt: '2026-03-22' },
        ],
      },
      {
        type: 'licensed_entity',
        institutionName: '香港虚拟资产服务有限公司',
        institutionCode: 'RWA-VASP-H9L2C8',
        contactPerson: '张明',
        serviceScope: '募资钱包报备与投资者运营',
        status: 'in_progress',
        files: [
          { name: '运营托管协议', required: true, status: 'missing' },
          { name: '募资钱包内部审批单', required: true, status: 'missing' },
        ],
      },
    ],
    fundraisingWallets: [
      {
        id: 'w-401',
        role: 'main',
        chain: 'Ethereum',
        address: '',
        currency: 'USDC',
        purpose: '主募资钱包待持牌机构维护。',
        status: 'draft',
      },
    ],
  },
  {
    id: '5',
    name: 'Tech Growth Equity',
    code: 'TG-Equity-US',
    type: '股票基金',
    issuer: 'Alpha Structured Products',
    issuerKYB: '已认证',
    issuerRegNo: 'CR202400456',
    issuerAuthSignatory: 'David Wong (CFO)',
    issuerSubmissionStatus: 'rejected',
    issuerRejectReason: '发行文件中的风险揭示与锁定期条款不一致，请修订后重新提交。',
    issuerRejectedAt: '2025-11-22 14:30',
    status: 'suspended',
    aum: 5200000,
    nav: 2.3456,
    navDate: '2025-11-15',
    navChange: '-1.20%',
    investorCount: 234,
    submittedAt: '2025-11-20',
    createdAt: '2025-11-15',
    annualYield: '12.5%',
    chains: ['Ethereum'],
    totalSupply: '3,000,000',
    description: '本基金投资于全球科技行业高增长企业股权，聚焦AI、云计算、半导体等赛道。',
    minInvestment: '$50,000',
    riskLevel: '高',
    lockPeriod: '36个月',
    dividendFrequency: '年度',
    contractAddresses: [{ chain: 'Ethereum', address: '0xfedc35Cc6634C0532925a3b844Bc9e7595f2bD78' }],
    auditReports: [{ name: '2025年度审计报告', date: '2025-11-10', auditor: '普华永道 (PwC)', status: '已出具' }],
    issuerDocs: [{ name: '公司注册证书', type: 'PDF', size: '1.8 MB' }],
    productDocs: [{ name: '基金简况', type: 'PDF', size: '2.0 MB', date: '2025-11-15' }],
    intermediaryAssignments: [],
    fundraisingWallets: [],
  },
];

const MOCK_PRODUCT_UPDATES: ProductUpdate[] = [
  {
    id: 'u1',
    productId: '1',
    productName: '全球美元货币市场基金',
    productCode: 'MMF-Global-USD',
    productType: '货币市场基金',
    issuerName: 'Global Fund Management LLC',
    updateType: 'info_update',
    updateTypeLabel: '产品信息更新',
    submittedAt: '2026-05-20 14:30',
    status: 'pending',
    changes: [
      { field: 'annualYield', fieldLabel: '年化收益率', oldValue: '4.2%', newValue: '4.5%' },
      { field: 'minInvestment', fieldLabel: '最低投资金额', oldValue: '$100', newValue: '$500' },
      { field: 'description', fieldLabel: '产品描述', oldValue: '主要投资于短期美元货币市场工具。', newValue: '投资范围扩大至高等级企业债，以提升收益水平。' },
    ],
  },
  {
    id: 'u2',
    productId: '2',
    productName: '高收益债券基金',
    productCode: 'FB-HY-Bond-USD',
    productType: '固定收益基金',
    issuerName: 'Global Fund Management LLC',
    updateType: 'audit_report',
    updateTypeLabel: '审计报告更新',
    submittedAt: '2026-05-19 10:15',
    status: 'pending',
    changes: [
      { field: 'auditReport', fieldLabel: '年度审计报告', oldValue: '2025年度审计报告 v1.0', newValue: '2025年度审计报告 v2.0（修订版）' },
    ],
    documents: [
      { name: '2025_audit_report_v2.pdf', type: 'PDF', size: '2.4 MB', uploadDate: '2026-05-19' },
      { name: 'audit_opinion_letter.pdf', type: 'PDF', size: '856 KB', uploadDate: '2026-05-19' },
    ],
  },
  {
    id: 'u3',
    productId: '5',
    productName: '科技成长股权基金',
    productCode: 'TG-Equity-US',
    productType: '股票基金',
    issuerName: 'Alpha Structured Products',
    updateType: 'dividend_update',
    updateTypeLabel: '分红方案更新',
    submittedAt: '2026-05-18 16:45',
    status: 'rejected',
    reviewer: '管理员B',
    reviewedAt: '2026-05-19 11:10',
    reviewNote: '分红频率调整依据不足，请补充董事会决议与投资者通知方案。',
    changes: [
      { field: 'dividendFrequency', fieldLabel: '分红频率', oldValue: '年度', newValue: '季度' },
      { field: 'nextDividendDate', fieldLabel: '下次分红日', oldValue: '2026-12-31', newValue: '2026-08-31' },
    ],
  },
  {
    id: 'u4',
    productId: '1',
    productName: '全球美元货币市场基金',
    productCode: 'MMF-Global-USD',
    productType: '货币市场基金',
    issuerName: 'Global Fund Management LLC',
    updateType: 'contract_update',
    updateTypeLabel: '合约地址更新',
    submittedAt: '2026-05-12 09:20',
    status: 'approved',
    reviewer: '管理员A',
    reviewedAt: '2026-05-12 15:30',
    reviewNote: '合约迁移审核通过，新合约已部署确认。',
    changes: [
      { field: 'ethereumContract', fieldLabel: '以太坊合约地址', oldValue: '0x742d...bD38', newValue: '0x7abC...9134' },
      { field: 'polygonContract', fieldLabel: 'Polygon合约地址', oldValue: '0x8ba1...BA72', newValue: '0x9dc3...3411' },
    ],
  },
];

const MOCK_ASSETS_BY_ID = new Map(MOCK_ASSETS.map((asset) => [asset.id, asset] as const));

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
  law_firm: '法律意见书、销售辖区限制、风险披露审阅',
  accounting_firm: '初始审计报告、估值复核、财务核验材料',
  security_audit_firm: '智能合约审计、复测报告、权限检查',
  fund_secretary: '基金治理、法定申报、会议档案归集、NAV 与收益披露维护',
  licensed_entity: '运营托管协议、募资钱包报备、白名单与投资者运营方案',
};

const SERVICE_PROVIDER_FILE_TEMPLATES: Record<string, string[]> = {
  law_firm: ['法律意见书', '销售辖区限制清单', '风险披露条款审阅意见'],
  accounting_firm: ['初始审计报告', '估值复核报告', '资产负债核验清单'],
  security_audit_firm: ['智能合约审计报告', '漏洞复测报告', '权限配置检查清单'],
  fund_secretary: ['董事会与投决会纪要', '法定申报台账', 'NAV维护与收益披露记录'],
  licensed_entity: ['运营托管协议', '白名单同步方案', '投资者沟通公告模板'],
};

function formatAssetType(type: string) {
  return PRODUCT_TYPE_LABELS[type] || type;
}

function toAdminAssetStatus(status: Product['status']): AssetStatus {
  if (status === 'approved') return 'active';
  if (status === 'rejected' || status === 'suspended') return 'suspended';
  return 'pending_launch';
}

function toIssuerSubmissionStatus(status: Product['status']): SubmitterReviewStatus {
  if (status === 'approved') return 'approved';
  if (status === 'rejected' || status === 'suspended') return 'rejected';
  return 'pending';
}

function buildIntermediaryAssignmentsFromProduct(product: Product): IntermediaryAssignment[] {
  return (product.serviceProviders || []).map((provider) => {
    const roleFiles = SERVICE_PROVIDER_FILE_TEMPLATES[provider.type] || ['待补充角色资料'];
    const agreementName = provider.agreement?.name || `${provider.name}_合作协议.pdf`;
    const agreementUploaded = Boolean(provider.agreement?.name);
    return {
      type: provider.type as IntermediaryAssignment['type'],
      institutionName: provider.name,
      institutionCode: provider.licenseNumber || provider.id.toUpperCase(),
      contactPerson: provider.contactPerson || '待确认',
      serviceScope: SERVICE_PROVIDER_TYPE_LABELS[provider.type] || '待补充服务范围',
      status: agreementUploaded ? 'in_progress' : 'assigned',
      files: [
        {
          name: '合作协议 / 委托书',
          required: true,
          status: agreementUploaded ? 'uploaded' : 'missing',
          fileName: agreementUploaded ? agreementName : undefined,
          uploadedAt: agreementUploaded ? product.updatedAt.slice(0, 10) : undefined,
        },
        ...roleFiles.map((fileName) => ({
          name: fileName,
          required: true,
          status: 'missing' as FileReviewStatus,
        })),
      ],
    };
  });
}

function buildFundraisingWalletsFromProduct(product: Product): FundraisingWallet[] {
  const licensedProvider = (product.serviceProviders || []).find((provider) => provider.type === 'licensed_entity');
  if (!licensedProvider) return [];
  return [
    {
      id: `${product.id}-wallet-main`,
      role: 'main',
      type: 'fundraising',
      label: '当前募资钱包',
      chain: product.chains?.[0] || 'Ethereum',
      address: '',
      currency: product.currency || 'USDC',
      purpose: `由${licensedProvider.name}维护该 RWA 项目的主募资钱包地址与报备材料。`,
      status: 'draft',
      isActive: true,
    },
    {
      id: `${product.id}-wallet-reserve`,
      role: 'backup',
      type: 'reserve',
      label: '备用金钱包',
      chain: product.chains?.[0] || 'Ethereum',
      address: '',
      currency: product.currency || 'USDC',
      purpose: `由${licensedProvider.name}维护项目运营、手续费及应急备用资金。`,
      status: 'draft',
      isActive: true,
    },
    {
      id: `${product.id}-wallet-mint`,
      role: 'backup',
      type: 'mint_receipt',
      label: '代币铸造接收钱包',
      chain: product.chains?.[0] || 'Ethereum',
      address: '',
      currency: 'RWA Token',
      purpose: `由${licensedProvider.name}在发起代币铸造前维护，用于接收首次铸造份额代币。`,
      status: 'draft',
      isActive: true,
    },
    {
      id: `${product.id}-wallet-operation`,
      role: 'backup',
      type: 'operation',
      label: 'RWA 运营钱包',
      chain: product.chains?.[0] || 'Ethereum',
      address: '',
      currency: 'RWA Token',
      purpose: `由${licensedProvider.name}维护，用于白名单、公告通知、分红与持续运营。`,
      status: 'draft',
      isActive: true,
    },
  ];
}

function createAdminAssetFromProduct(product: Product): Asset {
  const assetView = buildRwaAssetView(product);
  const rolePrimaryProviderSummary = getRolePrimaryProviderSummaries(product)
    .map((item) => `${item.label}：${item.providerName}`)
    .join('；');
  const mappedStatus = toAdminAssetStatus(product.status);
  const issuerSubmissionStatus = toIssuerSubmissionStatus(product.status);
  const navDate = product.navDate || product.createdAt.slice(0, 10);
  const initialNav = assetView.initialNav ?? product.initialNav ?? 1;
  const createdDate = product.createdAt.slice(0, 10);
  const intermediaryAssignments = buildIntermediaryAssignmentsFromProduct(product);
  const fundraisingWallets = buildFundraisingWalletsFromProduct(product);

  return {
    id: product.id,
    source: 'issuer_submission',
    name: product.name,
    code: product.code,
    type: formatAssetType(product.type),
    sourceTypeId: product.type,
    issuer: product.issuerName,
    issuerKYB: '待复核',
    issuerRegNo: `NEW-${product.id.slice(-6)}`,
    issuerAuthSignatory: '当前发行方待确认签字人',
    issuerSubmissionStatus,
    issuerRejectReason: issuerSubmissionStatus === 'rejected' ? '发行方首发申请已被驳回，待重新补正提交。' : undefined,
    status: mappedStatus,
    aum: assetView.marketCap,
    nav: assetView.nav || initialNav,
    navDate,
    navChange: '首发',
    pricingCurrency: product.currency || 'HKDR',
    serviceAgreementCount: (product.serviceProviders || []).filter((provider) => provider.agreement?.name).length,
    primaryServiceProviderName: rolePrimaryProviderSummary || undefined,
    rolePrimaryProviderSummary,
    mintStatus: product.licensedEntityWalletConfig?.mintStatus || 'pending_wallet_setup',
    mintedAt: product.licensedEntityWalletConfig?.mintedAt,
    investorCount: assetView.investorCount,
    whitelistCount: assetView.operationalMetrics.whitelistCount,
    subscribedShares: assetView.operationalMetrics.subscribedShares,
    pendingSubscriptionShares: assetView.operationalMetrics.pendingSubscriptionShares,
    submittedAt: createdDate,
    createdAt: createdDate,
    annualYield: `${product.expectedReturn.toFixed(1)}%`,
    chains: assetView.chains.map((chain) => chain.charAt(0).toUpperCase() + chain.slice(1)),
    totalSupply: assetView.totalShares ? `${Math.round(assetView.totalShares).toLocaleString()}` : (product.totalValue ? `${product.totalValue.toLocaleString()}` : '待确认'),
    description: assetView.description || '发行方新提交的 RWA 资产发行申请，待管理后台完成首发审核。',
    underlyingAssetJurisdiction: assetView.underlyingAssetJurisdiction,
    minInvestment: product.minSubscription ? `${product.currency || ''} ${product.minSubscription.toLocaleString()}`.trim() : '待确认',
    riskLevel: product.riskLevel === 'low' ? '低' : product.riskLevel === 'medium' ? '中' : '高',
    lockPeriod: product.maturity || '待确认',
    dividendFrequency: '待发行方补充',
    contractAddresses: assetView.chains.map((chain) => ({
      chain: chain.charAt(0).toUpperCase() + chain.slice(1),
      address: assetView.contractAddress || '待管理后台完成链上部署后回填',
    })),
    assetAllocation: assetView.underlyingAssetAllocation,
    disclosureCoverage: assetView.disclosureCoverage,
    specificFields: product.specificFields,
    auditReports: [
      {
        name: '初始 NAV 审计/估值报告',
        date: navDate,
        auditor: product.auditor || '待确认审计机构',
        status: '待会计事务所上传',
        reviewStatus: 'pending',
      },
    ],
    issuerDocs: [
      {
        name: '发行方首发申请表',
        type: '表单',
        size: '-',
        date: createdDate,
        reviewStatus: issuerSubmissionStatus === 'approved' ? 'approved' : issuerSubmissionStatus === 'rejected' ? 'rejected' : 'uploaded',
        rejectReason: issuerSubmissionStatus === 'rejected' ? '发行方首发申请已被驳回，待重新补正提交。' : undefined,
      },
    ],
    productDocs: [
      {
        name: '产品基础信息摘要',
        type: '表单',
        size: '-',
        date: createdDate,
        reviewStatus: 'uploaded',
      },
      {
        name: '初始 NAV 数值说明',
        type: '表单',
        size: '-',
        date: navDate,
        reviewStatus: 'uploaded',
      },
    ],
    intermediaryAssignments,
    fundraisingWallets,
    rejectReason: issuerSubmissionStatus === 'rejected' ? '发行方首发申请已被驳回，待重新补正提交。' : undefined,
    rejectedAt: issuerSubmissionStatus === 'rejected' ? '刚刚' : undefined,
  };
}

function buildAdminAssetsFromSources(): Asset[] {
  const sharedAssets = SHARED_ADMIN_ASSETS.map((asset) => ({ ...asset, source: 'shared' as const }));
  const sharedIds = new Set(sharedAssets.map((asset) => asset.id));
  const dynamicAssets = getStoredProducts()
    .filter((product) => !sharedIds.has(product.id))
    .map(createAdminAssetFromProduct);
  return [...dynamicAssets, ...sharedAssets];
}

function createFallbackAdminAsset(overview: AdminAssetOverview): Asset {
  const riskLevel = overview.status === 'active' ? '中' : overview.status === 'suspended' ? '高' : '中';
  const nav = overview.status === 'active' ? 1.0123 : overview.status === 'suspended' ? 0.9821 : 1.0;
  const lifecycleLabel =
    overview.status === 'active'
      ? '已上线运行，待持续监管'
      : overview.status === 'pending_launch'
        ? '资料齐备，待首发审核'
        : overview.status === 'suspended'
          ? '暂停或驳回后待补正'
          : '已进入关闭或清算阶段';

  return {
    id: overview.id,
    name: overview.name,
    code: overview.code,
    type: overview.type,
    issuer: overview.issuer,
    issuerKYB: '已认证',
    issuerRegNo: `REG-${overview.id.padStart(4, '0')}`,
    issuerAuthSignatory: '平台示例授权签字人',
    issuerSubmissionStatus: overview.status === 'suspended' ? 'rejected' : overview.status === 'pending_launch' ? 'pending' : 'approved',
    issuerRejectReason: overview.status === 'suspended' ? '待补充示例资料或整改说明' : undefined,
    status: overview.status,
    aum: overview.status === 'pending_launch' ? 0 : 6800000,
    nav,
    navDate: '2026-05-30',
    navChange: overview.status === 'suspended' ? '-0.35%' : '+0.08%',
    investorCount: overview.status === 'pending_launch' ? 0 : 186,
    whitelistCount: overview.status === 'pending_launch' ? 36 : 220,
    subscribedShares: overview.status === 'pending_launch' ? 3250000 : 4986500,
    pendingSubscriptionShares: overview.status === 'pending_launch' ? 1750000 : 13500,
    submittedAt: overview.submittedAt,
    createdAt: overview.submittedAt,
    annualYield: overview.type.includes('货币') ? '4.5%' : overview.type.includes('固定收益') ? '6.8%' : '8.2%',
    chains: ['Ethereum'],
    totalSupply: '5,000,000',
    mintStatus: overview.status === 'active' ? 'minted' : overview.status === 'pending_launch' ? 'pending_wallet_setup' : 'ready_to_mint',
    mintedAt: overview.status === 'active' ? `${overview.submittedAt} 16:00` : undefined,
    description: `${overview.name}的共享演示详情数据由管理后台自动补全生成，用于避免资产主数据与详情示例不同步时造成页面白屏。当前状态：${lifecycleLabel}。`,
    minInvestment: '$1,000',
    riskLevel,
    lockPeriod: overview.status === 'active' ? '12个月' : '待确认',
    dividendFrequency: overview.type.includes('股权') ? '年度' : '季度',
    contractAddresses: [
      { chain: 'Ethereum', address: '0x1111111111111111111111111111111111111111' },
    ],
    assetAllocation: [
      { category: '核心资产', percentage: 60, amount: 4080000 },
      { category: '增信/储备资产', percentage: 25, amount: 1700000 },
      { category: '现金及流动性储备', percentage: 15, amount: 1020000 },
    ],
    disclosureCoverage: [],
    auditReports: [
      { name: `${overview.name}审计报告`, date: overview.submittedAt, auditor: '平台示例审计机构', status: '已出具' },
    ],
    issuerDocs: [
      { name: '公司注册证书', type: 'PDF', size: '1.8 MB' },
      { name: '授权签字文件', type: 'PDF', size: '1.1 MB' },
    ],
    productDocs: [
        { name: '发行说明书', type: 'PDF', size: '3.2 MB', date: overview.submittedAt },
        { name: '风险揭示书', type: 'PDF', size: '1.4 MB', date: overview.submittedAt },
        { name: '初始 NAV 数值说明', type: '表单', size: '-', date: overview.submittedAt },
      ],
    intermediaryAssignments: [
      {
        type: 'law_firm',
        institutionName: '平台示例律师事务所',
        institutionCode: `LAW-${overview.id}`,
        contactPerson: '陈律师',
        serviceScope: '法律意见书与合规审阅',
        status: overview.status === 'suspended' ? 'blocked' : overview.status === 'pending_launch' ? 'in_progress' : 'completed',
        rejectReason: overview.status === 'suspended' ? '待补充法律补正说明' : undefined,
        files: [
          {
            name: '法律意见书',
            required: true,
            status: overview.status === 'suspended' ? 'rejected' : overview.status === 'pending_launch' ? 'pending' : 'approved',
            fileName: `${overview.code}_法律意见书.pdf`,
            uploadedAt: overview.submittedAt,
            rejectReason: overview.status === 'suspended' ? '需补充销售辖区限制条款' : undefined,
          },
        ],
      },
      {
        type: 'licensed_entity',
        institutionName: '平台示例持牌机构',
        institutionCode: `VASP-${overview.id}`,
        contactPerson: '张明',
        serviceScope: '募资钱包报备与白名单运营',
        status: overview.status === 'pending_launch' ? 'in_progress' : 'completed',
        files: [
          {
            name: '运营托管协议',
            required: true,
            status: overview.status === 'pending_launch' ? 'pending' : 'approved',
            fileName: `${overview.code}_运营托管协议.pdf`,
            uploadedAt: overview.submittedAt,
          },
        ],
      },
    ],
    fundraisingWallets: overview.status === 'closed'
      ? []
      : [
          {
            id: `wallet-${overview.id}`,
            role: 'main',
            type: 'fundraising',
            label: '当前募资钱包',
            chain: 'Ethereum',
            address: '0x2222222222222222222222222222222222222222',
            currency: 'USDC',
            purpose: '演示用主募资钱包',
            status: overview.status === 'pending_launch' ? 'pending' : overview.status === 'suspended' ? 'rejected' : 'approved',
            approvalFile: `${overview.code}_募资钱包报备回执.pdf`,
            submittedAt: `${overview.submittedAt} 10:30`,
            reviewedAt: overview.status === 'active' ? `${overview.submittedAt} 16:00` : undefined,
            rejectReason: overview.status === 'suspended' ? '需补充报备审批依据' : undefined,
            isActive: true,
          },
          {
            id: `reserve-${overview.id}`,
            role: 'backup',
            type: 'reserve',
            label: '备用金钱包',
            chain: 'Ethereum',
            address: overview.status === 'pending_launch' ? '' : '0x3333333333333333333333333333333333333333',
            currency: 'USDC',
            purpose: '运营备用金与应急调度',
            status: overview.status === 'pending_launch' ? 'draft' : overview.status === 'suspended' ? 'pending' : 'approved',
            approvalFile: overview.status === 'pending_launch' ? undefined : `${overview.code}_备用金钱包审批回执.pdf`,
            submittedAt: overview.status === 'pending_launch' ? undefined : `${overview.submittedAt} 11:00`,
            isActive: true,
          },
          {
            id: `mint-${overview.id}`,
            role: 'backup',
            type: 'mint_receipt',
            label: '代币铸造接收钱包',
            chain: 'Ethereum',
            address: overview.status === 'active' ? '0x4444444444444444444444444444444444444444' : '',
            currency: 'RWA Token',
            purpose: '接收首次铸造份额代币',
            status: overview.status === 'active' ? 'approved' : overview.status === 'pending_launch' ? 'draft' : 'pending',
            approvalFile: overview.status === 'active' ? `${overview.code}_铸造接收钱包审批回执.pdf` : undefined,
            submittedAt: overview.status === 'active' ? `${overview.submittedAt} 12:00` : undefined,
            isActive: true,
          },
          {
            id: `operation-${overview.id}`,
            role: 'backup',
            type: 'operation',
            label: 'RWA 运营钱包',
            chain: 'Ethereum',
            address: overview.status === 'active' ? '0x5555555555555555555555555555555555555555' : '',
            currency: 'RWA Token',
            purpose: '白名单、公告通知、分红与持续运营',
            status: overview.status === 'active' ? 'approved' : overview.status === 'pending_launch' ? 'draft' : 'pending',
            approvalFile: overview.status === 'active' ? `${overview.code}_运营钱包审批回执.pdf` : undefined,
            submittedAt: overview.status === 'active' ? `${overview.submittedAt} 12:30` : undefined,
            isActive: true,
          },
        ],
  };
}

const SHARED_ADMIN_ASSETS: Asset[] = ADMIN_ASSET_OVERVIEW.map((overview) => {
  const asset = MOCK_ASSETS_BY_ID.get(overview.id) || createFallbackAdminAsset(overview);
  return {
    ...asset,
    name: overview.name,
    code: overview.code,
    type: overview.type,
    issuer: overview.issuer,
    status: overview.status,
    submittedAt: overview.submittedAt,
  };
});

function SectionTitle({ icon: Icon, title }: { icon: React.ComponentType<{ className?: string }>; title: string }) {
  return (
    <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-gray-500">
      <Icon className="h-4 w-4" />
      {title}
    </h3>
  );
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <span className="text-xs text-gray-500">{label}</span>
      <div className="mt-1 text-sm font-medium text-gray-900">{value}</div>
    </div>
  );
}

function getReviewSummary(asset: Asset) {
  const files = asset.intermediaryAssignments.flatMap(item => item.files.filter(file => file.required));
  const uploadedFiles = files.filter(file => file.status === 'approved').length;
  const missingFiles = files.filter(file => file.status === 'missing' || file.status === 'rejected').length;
  const unapprovedRequiredFiles = files.filter(file => file.status !== 'approved').length;
  const approvedWallets = asset.fundraisingWallets.filter(wallet => wallet.status === 'approved').length;
  const pendingWallets = asset.fundraisingWallets.filter(wallet => wallet.status === 'pending').length;
  const incompleteWallets = asset.fundraisingWallets.filter(wallet => wallet.status === 'draft' || wallet.status === 'rejected' || !wallet.address || !wallet.approvalFile).length;
  const totalChecks = Math.max(files.length + asset.fundraisingWallets.length, 1);
  const completedChecks = files.filter(file => file.status === 'approved').length + approvedWallets;
  return {
    files,
    uploadedFiles,
    missingFiles,
    approvedWallets,
    pendingWallets,
    incompleteWallets,
    score: Math.round((completedChecks / totalChecks) * 100),
    canApproveAsset: asset.issuerSubmissionStatus === 'approved' && missingFiles === 0 && unapprovedRequiredFiles === 0 && pendingWallets === 0 && incompleteWallets === 0,
  };
}

function getCompletenessIssues(asset: Asset) {
  const issues: { type: '缺失' | '待审核' | '需补正'; owner: string; title: string; action: string }[] = [];

  if (asset.issuerSubmissionStatus !== 'approved') {
    issues.push({
      type: asset.issuerSubmissionStatus === 'rejected' ? '需补正' : '待审核',
      owner: '发行方',
      title: `${asset.issuer} 发行申请资料${asset.issuerSubmissionStatus === 'rejected' ? '需补正' : '待审核'}`,
      action: asset.issuerSubmissionStatus === 'rejected' ? '发行方重新提交资产发行资料' : '管理员审核发行方提交内容',
    });
  }

  asset.intermediaryAssignments.forEach((assignment) => {
    assignment.files.filter(file => file.required && file.status !== 'approved').forEach((file) => {
      issues.push({
        type: file.status === 'missing' ? '缺失' : file.status === 'rejected' ? '需补正' : '待审核',
        owner: intermediaryTypeLabel[assignment.type],
        title: `${assignment.institutionName} · ${file.name}`,
        action: file.status === 'missing' ? '资料提供方上传文件' : file.status === 'rejected' ? '资料提供方按驳回原因重新提交' : '管理员逐项审核文件',
      });
    });
  });

  asset.fundraisingWallets.forEach((wallet) => {
    if (!wallet.address || !wallet.approvalFile || wallet.status !== 'approved') {
      issues.push({
        type: wallet.status === 'rejected' ? '需补正' : wallet.status === 'draft' || !wallet.address || !wallet.approvalFile ? '缺失' : '待审核',
        owner: '持牌券商',
        title: `${wallet.role === 'main' ? '主募资钱包' : '副募资钱包'} · ${wallet.chain}`,
        action: !wallet.address || !wallet.approvalFile ? '维护钱包地址并上传报备审批文件' : wallet.status === 'rejected' ? '按驳回原因重新提交钱包报备' : '管理员审核钱包报备',
      });
    }
  });

  return issues;
}

function getAssignmentReviewStatus(assignment: IntermediaryAssignment): SubmitterReviewStatus {
  const requiredFiles = assignment.files.filter(file => file.required);
  if (requiredFiles.some(file => file.status === 'rejected' || file.status === 'missing')) return 'rejected';
  if (requiredFiles.length > 0 && requiredFiles.every(file => file.status === 'approved')) return 'approved';
  return 'pending';
}

function getParticipantProgress(asset: Asset) {
  const submitters = [
    asset.issuerSubmissionStatus,
    ...asset.intermediaryAssignments.map(getAssignmentReviewStatus),
  ];
  const approved = submitters.filter(status => status === 'approved').length;
  const rejected = submitters.filter(status => status === 'rejected').length;
  return {
    approved,
    rejected,
    pending: submitters.length - approved - rejected,
    total: submitters.length,
    percent: submitters.length > 0 ? Math.round((approved / submitters.length) * 100) : 0,
  };
}

function getAssetCollaborationSummary(asset: Asset) {
  const notificationSummary = getAssetNotificationSummary(asset.id);
  const changeLogs = getServiceProviderChangeLogs(asset.id);
  const taskOperations = getTaskOperationLogs({ assetId: asset.id });
  const openProviderIssues = asset.intermediaryAssignments.reduce((count, assignment) => (
    count + assignment.files.filter((file) => file.required && file.status !== 'approved').length
  ), 0);
  const openWalletIssues = asset.fundraisingWallets.filter((wallet) => wallet.status !== 'approved').length;

  return {
    notificationSummary,
    changeLogs,
    taskOperations,
    openProviderIssues,
    openWalletIssues,
  };
}

function deriveIntermediaryAssignmentStatus(asset: Asset, assignment: IntermediaryAssignment): IntermediaryAssignment['status'] {
  const requiredFiles = assignment.files.filter(file => file.required);
  const relatedWallets = assignment.type === 'licensed_entity' ? asset.fundraisingWallets : [];
  const hasRejected = requiredFiles.some(file => file.status === 'rejected') || relatedWallets.some(wallet => wallet.status === 'rejected');
  if (hasRejected) return 'blocked';

  const allFilesApproved = requiredFiles.length > 0 && requiredFiles.every(file => file.status === 'approved');
  const walletsApproved = assignment.type !== 'licensed_entity'
    ? true
    : relatedWallets.length > 0 && relatedWallets.every(wallet => wallet.status === 'approved' && Boolean(wallet.address) && Boolean(wallet.approvalFile));

  if (allFilesApproved && walletsApproved) return 'completed';

  const hasStartedFile = requiredFiles.some(file => ['uploaded', 'pending', 'approved'].includes(file.status));
  const hasStartedWallet = relatedWallets.some(wallet => wallet.status !== 'draft' || Boolean(wallet.address) || Boolean(wallet.approvalFile));
  if (hasStartedFile || hasStartedWallet) return 'in_progress';

  return 'assigned';
}

function recomputeIntermediaryAssignments(asset: Asset): IntermediaryAssignment[] {
  return asset.intermediaryAssignments.map((assignment) => {
    const status = deriveIntermediaryAssignmentStatus(asset, assignment);
    return {
      ...assignment,
      status,
      rejectReason: status === 'blocked' ? assignment.rejectReason : undefined,
      rejectedAt: status === 'blocked' ? assignment.rejectedAt : undefined,
    };
  });
}

function isLegalDocument(name: string) {
  return /法律|合规|销售辖区|销售限制|意见书/.test(name);
}

function isAccountingDocument(name: string) {
  return /审计|估值|复核|财务/.test(name);
}

function toAssetReviewDocument(
  doc: AssetDocument,
  source: ReviewDocument['source'],
  owner: SubmitterKey,
  status: FileReviewStatus = doc.reviewStatus || 'uploaded',
): ReviewDocument {
  const normalizedStatus = normalizeHistoryStatus(status);
  return {
    key: `${source}:${owner}:${doc.name}`,
    owner,
    source,
    sourceId: doc.name,
    name: doc.name,
    fileName: doc.name,
    meta: `${doc.type} · ${doc.size}${doc.date ? ` · ${doc.date}` : ''}`,
    status,
    rejectReason: doc.rejectReason,
    history: [
      { version: 'v1.0', updatedAt: doc.date || '2026-01-01', status: normalizedStatus === 'approved' ? 'pending' : normalizedStatus, summary: '初版资料提交。', isLatest: false },
      { version: 'v2.0', updatedAt: doc.date || '2026-01-16', status: normalizedStatus, summary: '当前审核资料版本。', isLatest: true },
    ],
  };
}

function normalizeHistoryStatus(status: FileReviewStatus): 'approved' | 'pending' | 'rejected' {
  if (status === 'approved') return 'approved';
  if (status === 'rejected') return 'rejected';
  return 'pending';
}

function toAuditReviewDocument(report: AuditReport, owner: SubmitterKey): ReviewDocument {
  const normalizedStatus = normalizeHistoryStatus(report.reviewStatus || 'uploaded');
  return {
    key: `audit_report:${owner}:${report.name}`,
    owner,
    source: 'audit_report',
    sourceId: report.name,
    name: report.name,
    fileName: report.name,
    meta: `${report.auditor} · ${report.date} · ${report.status}`,
    status: report.reviewStatus || 'uploaded',
    rejectReason: report.rejectReason,
    history: [
      { version: 'v1.0', updatedAt: report.date, status: 'pending', summary: '初版审计/估值资料上传。', isLatest: false },
      { version: 'v2.0', updatedAt: report.date, status: normalizedStatus, summary: '当前审计/估值资料版本。', isLatest: true },
    ],
  };
}

function toIntermediaryReviewDocument(file: IntermediaryFile, owner: IntermediaryAssignment['type']): ReviewDocument {
  const normalizedStatus = normalizeHistoryStatus(file.status);
  return {
    key: `intermediary_file:${owner}:${file.name}`,
    owner,
    source: 'intermediary_file',
    sourceId: file.name,
    name: file.name,
    fileName: file.fileName || '未上传',
    meta: `${file.required ? '必需' : '可选'}${file.uploadedAt ? ` · ${file.uploadedAt}` : ''}`,
    status: file.status,
    rejectReason: file.rejectReason,
    history: [
      { version: 'v1.0', updatedAt: file.uploadedAt || '2026-01-01', status: normalizedStatus === 'approved' ? 'pending' : normalizedStatus, summary: '初版文件提交。', isLatest: false },
      { version: 'v2.0', updatedAt: file.uploadedAt || '2026-01-16', status: normalizedStatus, summary: '当前文件版本。', isLatest: true },
    ],
  };
}

function dedupeReviewDocuments(documents: ReviewDocument[]): ReviewDocument[] {
  const seen = new Set<string>();
  return documents.filter(doc => {
    const key = doc.name.replace(/\s+/g, '').toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function getWalletFileStatus(status: WalletReviewStatus): FileReviewStatus {
  if (status === 'approved') return 'approved';
  if (status === 'rejected') return 'rejected';
  if (status === 'pending') return 'pending';
  return 'missing';
}

function isReviewDocumentAvailable(doc: ReviewDocument) {
  return doc.status !== 'missing' && doc.fileName !== '未上传';
}

function getReviewDocumentGroup(doc: ReviewDocument): ReviewDocumentGroupKey {
  if (doc.owner === 'issuer') return 'issuer';
  if (doc.owner === 'law_firm') return 'law_firm';
  if (doc.owner === 'accounting_firm') return 'accounting_firm';
  if (doc.owner === 'licensed_entity') return 'licensed_entity';
  if (doc.owner === 'security_audit_firm') return 'security_audit_firm';
  if (doc.owner === 'fund_secretary') return 'fund_secretary';
  return 'other';
}

function getReviewDocumentPreviewSummary(doc: ReviewDocument) {
  const mappedType =
    doc.source === 'wallet_file'
      ? 'wallet'
      : doc.source === 'audit_report'
        ? 'audit'
        : doc.owner === 'law_firm'
          ? 'legal'
          : doc.owner === 'accounting_firm'
            ? 'audit'
            : doc.owner === 'licensed_entity'
              ? 'operations'
              : doc.owner === 'fund_secretary'
                ? 'operations'
              : doc.owner === 'security_audit_firm'
                ? 'security'
                : doc.name.includes('NAV')
                  ? 'nav_report'
                  : doc.name.includes('发行') || doc.name.includes('申请')
                    ? 'application'
                    : doc.name.includes('KYB')
                      ? 'issuer'
                      : 'product';
  return getRwaDocumentPreviewSummary({
    type: mappedType,
    description: '管理后台资料预览',
  });
}

function getIssuerReviewDocuments(asset: Asset): ReviewDocument[] {
  const hasLawFirm = asset.intermediaryAssignments.some(assignment => assignment.type === 'law_firm');
  const hasAccountingFirm = asset.intermediaryAssignments.some(assignment => assignment.type === 'accounting_firm');
  const issuerProductDocs = asset.productDocs.filter(doc => {
    if (hasLawFirm && isLegalDocument(doc.name)) return false;
    if (hasAccountingFirm && isAccountingDocument(doc.name)) return false;
    return true;
  });
  const fallbackAuditReports = hasAccountingFirm ? [] : asset.auditReports.map(report => toAuditReviewDocument(report, 'issuer'));

  return dedupeReviewDocuments([
    ...asset.issuerDocs.map(doc => toAssetReviewDocument(doc, 'issuer_doc', 'issuer')),
    ...issuerProductDocs.map(doc => toAssetReviewDocument(doc, 'product_doc', 'issuer')),
    ...fallbackAuditReports,
  ]);
}

function getAssignmentReviewDocuments(asset: Asset, assignment: IntermediaryAssignment): ReviewDocument[] {
  const relatedProductDocs = asset.productDocs.filter(doc => {
    if (assignment.type === 'law_firm') return isLegalDocument(doc.name);
    if (assignment.type === 'accounting_firm') return isAccountingDocument(doc.name);
    if (assignment.type === 'fund_secretary') return /秘书|基金秘书|会议纪要|法定申报|NAV|净值|收益/.test(doc.name);
    return false;
  });
  const auditDocuments = assignment.type === 'accounting_firm' ? asset.auditReports.map(report => toAuditReviewDocument(report, assignment.type)) : [];
  const walletDocuments = assignment.type === 'licensed_entity'
    ? asset.fundraisingWallets
        .filter(wallet => Boolean(wallet.approvalFile))
        .map<ReviewDocument>(wallet => {
          const walletStatus = normalizeHistoryStatus(getWalletFileStatus(wallet.status));
          return {
          key: `wallet_file:${assignment.type}:${wallet.id}`,
          owner: assignment.type,
          source: 'wallet_file' as const,
          sourceId: wallet.id,
          name: `${wallet.role === 'main' ? '主募资钱包' : '副募资钱包'}报备审批文件`,
          fileName: wallet.approvalFile || '未上传',
          meta: `${wallet.chain} · ${wallet.currency}${wallet.submittedAt ? ` · ${wallet.submittedAt}` : ''}`,
          status: getWalletFileStatus(wallet.status),
          rejectReason: wallet.rejectReason,
          history: [
            { version: 'v1.0', updatedAt: wallet.submittedAt || '2026-01-01', status: 'pending' as const, summary: '初版钱包报备文件提交。', isLatest: false },
            { version: 'v2.0', updatedAt: wallet.submittedAt || '2026-01-16', status: walletStatus, summary: '当前钱包报备文件版本。', isLatest: true },
          ],
        };
        })
    : [];

  return dedupeReviewDocuments([
    ...assignment.files.map(file => toIntermediaryReviewDocument(file, assignment.type)),
    ...relatedProductDocs.map(doc => toAssetReviewDocument(doc, 'product_doc', assignment.type)),
    ...auditDocuments,
    ...walletDocuments,
  ]);
}

function isValidAddress(address: string) {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

function matchesWorkflowFilter(asset: Asset, workflowFilter: WorkflowFilter) {
  if (workflowFilter === 'all') return true;
  const workflow = getRwaWorkflowState(asset.id);
  if (workflowFilter === 'materials_in_progress') return workflow.collaborationStatus === 'materials_in_progress';
  if (workflowFilter === 'issuer_reviewing') return workflow.collaborationStatus === 'issuer_reviewing';
  if (workflowFilter === 'submitted_to_broker') return workflow.issuerSubmissionStage === 'submitted_to_broker';
  if (workflowFilter === 'submitted_to_admin') return workflow.issuerSubmissionStage === 'submitted_to_admin';
  if (workflowFilter === 'pending_tokenization_application') return workflow.adminInitialReviewStatus === 'approved' && workflow.tokenizationStatus === 'pending_tokenization';
  if (workflowFilter === 'tokenization_deploying') return workflow.tokenizationStatus === 'tokenizing';
  if (workflowFilter === 'tokenized_ready') return workflow.tokenizationStatus === 'tokenized' && workflow.investorListingStatus === 'ready_to_apply';
  if (workflowFilter === 'pending_listing_review') return workflow.investorListingStatus === 'pending_admin_review';
  return true;
}

function isAssetInInitialReviewScope(asset: Asset) {
  const workflow = getRwaWorkflowState(asset.id);
  return (
    asset.status === 'pending_launch' ||
    asset.status === 'suspended' ||
    workflow.collaborationStatus === 'materials_in_progress' ||
    workflow.collaborationStatus === 'issuer_reviewing' ||
    workflow.issuerSubmissionStage === 'submitted_to_broker' ||
    workflow.issuerSubmissionStage === 'submitted_to_admin' ||
    (workflow.adminInitialReviewStatus === 'approved' && workflow.tokenizationStatus === 'pending_tokenization') ||
    workflow.tokenizationStatus === 'tokenizing' ||
    (workflow.tokenizationStatus === 'tokenized' && workflow.investorListingStatus === 'ready_to_apply') ||
    workflow.investorListingStatus === 'pending_admin_review'
  );
}

function getAdminWorkflowActionButtons(
  asset: Asset,
  review: ReturnType<typeof getReviewSummary>,
  workflow: ReturnType<typeof getRwaWorkflowState>,
): AdminWorkflowActionButtonConfig[] {
  const isListingStage = workflow.investorListingStatus === 'pending_admin_review';
  const isDeploymentStage = workflow.tokenizationStatus === 'tokenizing';
  const isInitialApprovalStage = workflow.issuerSubmissionStage === 'submitted_to_admin';
  const hasPassedInitialReview =
    workflow.adminInitialReviewStatus === 'approved' ||
    workflow.tokenizationStatus === 'tokenizing' ||
    workflow.tokenizationStatus === 'tokenized' ||
    workflow.investorListingStatus !== 'not_ready';
  const hasPassedDeployment =
    workflow.tokenizationStatus === 'tokenized' ||
    workflow.investorListingStatus !== 'not_ready';

  return [
    {
      key: 'review',
      label: '审核资料',
      enabled: true,
      active: !isInitialApprovalStage && !isDeploymentStage && !isListingStage,
      tone: !isInitialApprovalStage && !isDeploymentStage && !isListingStage ? 'slate' : 'slate',
      hint: '查看当前项目资料、参与方文件、钱包报备和审核台账。',
      stateLabel: !isInitialApprovalStage && !isDeploymentStage && !isListingStage ? '当前步骤' : '查看区',
    },
    {
      key: 'initial_approve',
      label: '通过首发审核',
      enabled: isInitialApprovalStage && review.canApproveAsset,
      active: isInitialApprovalStage,
      tone: 'emerald',
      hint: isInitialApprovalStage
        ? review.canApproveAsset
          ? '当前已进入管理后台首发审核步骤，可执行通过。'
          : '已到首发审核步骤，但资料或钱包仍有阻断项，暂不可通过。'
        : '未到管理后台首发审核步骤。',
      stateLabel:
        workflow.adminInitialReviewStatus === 'approved'
          ? '已完成'
          : isInitialApprovalStage
            ? review.canApproveAsset ? '当前步骤' : '待补正'
            : '未到步骤',
    },
    {
      key: 'deployment',
      label: '完成合约部署',
      enabled: isDeploymentStage,
      active: isDeploymentStage,
      tone: 'purple',
      hint: isDeploymentStage ? '持牌券商已提交RWA代币化申请，当前应由管理后台完成合约部署。' : '未到合约部署步骤。',
      stateLabel:
        hasPassedDeployment
          ? '已完成'
          : isDeploymentStage
            ? '当前步骤'
            : '未到步骤',
    },
    {
      key: 'listing_approve',
      label: '通过上线申请',
      enabled: isListingStage,
      active: isListingStage,
      tone: 'blue',
      hint: isListingStage ? '持牌券商已申请上线投资者门户，当前应由管理后台完成上线审核。' : '未到投资者门户上线审核步骤。',
      stateLabel:
        workflow.investorListingStatus === 'approved'
          ? '已完成'
          : workflow.investorListingStatus === 'rejected'
            ? '待重提'
            : isListingStage
              ? '当前步骤'
            : '未到步骤',
    },
    {
      key: 'reject',
      label: isListingStage ? '驳回上线申请' : '驳回',
      enabled: isInitialApprovalStage || isListingStage,
      active: isInitialApprovalStage || isListingStage,
      tone: 'red',
      hint: isListingStage ? '如上线申请资料不满足要求，可在此驳回并通知持牌券商补正。' : isInitialApprovalStage ? '如首发申请资料不满足要求，可在此驳回并通知发行方补正。' : '当前步骤不属于管理后台可驳回节点。',
      stateLabel: isInitialApprovalStage || isListingStage ? '当前可用' : '未到步骤',
    },
  ];
}

function getWorkflowUrgency(asset: Asset) {
  const review = getReviewSummary(asset);
  const workflow = getRwaWorkflowState(asset.id);
  const issues = getCompletenessIssues(asset);

  if (asset.status === 'suspended' || workflow.adminInitialReviewStatus === 'rejected') {
    return {
      level: 'high' as const,
      label: '需立即补正',
      tone: 'bg-red-100 text-red-700',
      reason: issues[0]?.title || '该资产已被驳回或存在高优先级补正项',
    };
  }

  if (workflow.investorListingStatus === 'pending_admin_review') {
    return {
      level: 'high' as const,
      label: '待上线申请审核',
      tone: 'bg-emerald-100 text-emerald-700',
      reason: '持牌券商已提交上线投资者门户申请，需尽快给出上线结论',
    };
  }

  if (workflow.tokenizationStatus === 'tokenizing') {
    return {
      level: 'high' as const,
      label: '管理后台部署中',
      tone: 'bg-purple-100 text-purple-700',
      reason: '持牌券商已提交RWA代币化申请，当前需由管理后台执行合约部署并确认结果。',
    };
  }

  if (workflow.adminInitialReviewStatus === 'approved' && workflow.tokenizationStatus === 'pending_tokenization') {
    return {
      level: 'medium' as const,
      label: '待券商发起代币化',
      tone: 'bg-sky-100 text-sky-700',
      reason: '管理后台首发审核已通过，等待持牌券商确认项目资料后发起RWA代币化申请。',
    };
  }

  if (workflow.tokenizationStatus === 'tokenized' && workflow.investorListingStatus === 'ready_to_apply') {
    return {
      level: 'medium' as const,
      label: '待申请上线投资者门户',
      tone: 'bg-blue-100 text-blue-700',
      reason: '管理后台已完成合约部署，项目已完成RWA代币化，待持牌券商申请上线投资者门户。',
    };
  }

  if (workflow.issuerSubmissionStage === 'submitted_to_admin') {
    return {
      level: 'medium' as const,
      label: '待后台首发审核',
      tone: 'bg-violet-100 text-violet-700',
      reason: '持牌券商已完成项目复核并提交管理后台，管理员可开始首发审核。',
    };
  }

  if (workflow.issuerSubmissionStage === 'submitted_to_broker') {
    return {
      level: 'medium' as const,
      label: '待持牌券商复核',
      tone: 'bg-indigo-100 text-indigo-700',
      reason: '发行方已完成内部复核，当前等待持牌券商逐项审核项目资料、合作关系与参与方交付物。',
    };
  }

  if (review.pendingWallets > 0 || review.incompleteWallets > 0) {
    return {
      level: 'medium' as const,
      label: '钱包报备待跟进',
      tone: 'bg-amber-100 text-amber-700',
      reason: '募资钱包或运营钱包资料未齐备，会阻断首发审核闭环',
    };
  }

  if (workflow.collaborationStatus === 'issuer_reviewing') {
    return {
      level: 'low' as const,
      label: '等待发行方复核',
      tone: 'bg-cyan-100 text-cyan-700',
      reason: '中介机构资料已回传，当前由发行方先做内部复核',
    };
  }

  return {
    level: 'low' as const,
    label: '机构资料上传中',
    tone: 'bg-slate-100 text-slate-700',
    reason: '当前主要等待参与机构继续上传或补正材料',
  };
}

export default function AdminAssetsPage() {
  const PAGE_SIZE = 10;
  const workflowSignal = useRwaWorkflowStateSignal();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  void workflowSignal;
  const [loading, setLoading] = useState(true);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [productUpdates, setProductUpdates] = useState<ProductUpdate[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [workflowFilter, setWorkflowFilter] = useState<WorkflowFilter>('all');
  const [initialReviewPage, setInitialReviewPage] = useState(1);
  const [registryPage, setRegistryPage] = useState(1);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [docAsset, setDocAsset] = useState<Asset | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{
    asset: Asset;
    submitter: SubmitterKey;
    document?: ReviewDocument;
    title: string;
    description: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const rawTab = searchParams.get('tab');
  const currentTab = rawTab === 'updates' ? 'registry' : ((rawTab as AssetCenterTab) || 'initial-review');
  const safeTab: AssetCenterTab = ASSET_CENTER_TABS.some(tab => tab.key === currentTab) ? currentTab : 'initial-review';
  const statusParam = searchParams.get('status');

  useEffect(() => {
    const loadAssets = async () => {
      await new Promise(resolve => setTimeout(resolve, 500));
      setAssets(buildAdminAssetsFromSources());
      setProductUpdates(MOCK_PRODUCT_UPDATES);
      setLoading(false);
    };
    loadAssets();
  }, []);

  useEffect(() => {
    if (currentTab !== safeTab) {
      const next = new URLSearchParams(searchParams.toString());
      next.set('tab', safeTab);
      router.replace(`${pathname}?${next.toString()}`);
    }
  }, [currentTab, pathname, router, safeTab, searchParams]);

  const searchedAssets = assets.filter(asset => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = asset.name.toLowerCase().includes(q) || asset.code.toLowerCase().includes(q) || asset.issuer.toLowerCase().includes(q);
    return matchesSearch;
  });

  const initialReviewAssets = searchedAssets.filter(asset => {
    const inScope = isAssetInInitialReviewScope(asset);
    const matchesStatus = statusFilter === 'all' || asset.status === statusFilter;
    const matchesStatusParam = !statusParam || asset.status === statusParam;
    const matchesWorkflow = matchesWorkflowFilter(asset, workflowFilter);
    return inScope && matchesStatus && matchesStatusParam && matchesWorkflow;
  });

  const registryAssets = searchedAssets.filter(asset => {
    const matchesStatus = statusFilter === 'all' || asset.status === statusFilter;
    const matchesStatusParam = !statusParam || asset.status === statusParam;
    return matchesStatus && matchesStatusParam;
  });

  const paginatedInitialReviewAssets = useMemo(
    () => initialReviewAssets.slice((initialReviewPage - 1) * PAGE_SIZE, initialReviewPage * PAGE_SIZE),
    [initialReviewAssets, initialReviewPage]
  );

  const paginatedRegistryAssets = useMemo(
    () => registryAssets.slice((registryPage - 1) * PAGE_SIZE, registryPage * PAGE_SIZE),
    [registryAssets, registryPage]
  );

  useEffect(() => {
    setInitialReviewPage(1);
  }, [searchQuery, statusFilter, workflowFilter, safeTab]);

  useEffect(() => {
    setRegistryPage(1);
  }, [searchQuery, statusFilter, safeTab]);

  const summary = useMemo(() => {
    const pendingAssets = assets.filter(asset => asset.status === 'pending_launch');
    const pendingWallets = assets.flatMap(asset => asset.fundraisingWallets).filter(wallet => wallet.status === 'pending').length;
    const pendingTokenizationApplication = assets.filter((asset) => {
      const state = getRwaWorkflowState(asset.id);
      return state.adminInitialReviewStatus === 'approved' && state.tokenizationStatus === 'pending_tokenization';
    }).length;
    const tokenizationDeploying = assets.filter((asset) => getRwaWorkflowState(asset.id).tokenizationStatus === 'tokenizing').length;
    const tokenizedReady = assets.filter((asset) => {
      const state = getRwaWorkflowState(asset.id);
      return state.tokenizationStatus === 'tokenized' && state.investorListingStatus === 'ready_to_apply';
    }).length;
    const pendingListing = assets.filter((asset) => getRwaWorkflowState(asset.id).investorListingStatus === 'pending_admin_review').length;
    return {
      total: assets.length,
      pending: pendingAssets.length,
      pendingWallets,
      investors: assets.reduce((sum, asset) => sum + asset.investorCount, 0),
      pendingTokenizationApplication,
      tokenizationDeploying,
      tokenizedReady,
      pendingListing,
    };
  }, [assets]);

  const initialReviewDashboard = useMemo(() => {
    const inScopeAssets = assets.filter((asset) => isAssetInInitialReviewScope(asset));
    const blockedAssets = inScopeAssets.filter((asset) => {
      const workflow = getRwaWorkflowState(asset.id);
      return asset.status === 'suspended' || workflow.adminInitialReviewStatus === 'rejected';
    });
    const brokerReviewAssets = inScopeAssets.filter((asset) => getRwaWorkflowState(asset.id).issuerSubmissionStage === 'submitted_to_broker');
    const readyForAdminAssets = inScopeAssets.filter((asset) => getRwaWorkflowState(asset.id).issuerSubmissionStage === 'submitted_to_admin');
    const pendingTokenizationApplicationAssets = inScopeAssets.filter((asset) => {
      const state = getRwaWorkflowState(asset.id);
      return state.adminInitialReviewStatus === 'approved' && state.tokenizationStatus === 'pending_tokenization';
    });
    const tokenizationDeployingAssets = inScopeAssets.filter((asset) => getRwaWorkflowState(asset.id).tokenizationStatus === 'tokenizing');
    const tokenizedReadyAssets = inScopeAssets.filter((asset) => {
      const state = getRwaWorkflowState(asset.id);
      return state.tokenizationStatus === 'tokenized' && state.investorListingStatus === 'ready_to_apply';
    });
    const pendingListingAssets = inScopeAssets.filter((asset) => getRwaWorkflowState(asset.id).investorListingStatus === 'pending_admin_review');
    const topUrgentAssets = [...inScopeAssets]
      .sort((left, right) => {
        const leftUrgency = getWorkflowUrgency(left);
        const rightUrgency = getWorkflowUrgency(right);
        const urgencyScore = { high: 3, medium: 2, low: 1 };
        const leftScore = urgencyScore[leftUrgency.level];
        const rightScore = urgencyScore[rightUrgency.level];
        if (leftScore !== rightScore) return rightScore - leftScore;
        return getCompletenessIssues(right).length - getCompletenessIssues(left).length;
      })
      .slice(0, 4);

    return {
      blockedAssets,
      brokerReviewAssets,
      readyForAdminAssets,
      pendingTokenizationApplicationAssets,
      tokenizationDeployingAssets,
      tokenizedReadyAssets,
      pendingListingAssets,
      topUrgentAssets,
    };
  }, [assets]);

  const activeTabMeta = ASSET_CENTER_TABS.find(tab => tab.key === safeTab) || ASSET_CENTER_TABS[0];

  const updateAsset = (assetId: string, updater: (asset: Asset) => Asset) => {
    setAssets(prev => prev.map(asset => asset.id === assetId ? updater(asset) : asset));
    setSelectedAsset(prev => prev && prev.id === assetId ? updater(prev) : prev);
    setDocAsset(prev => prev && prev.id === assetId ? updater(prev) : prev);
  };

  const updateAssetCenterTab = (tab: AssetCenterTab) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set('tab', tab);
    if (tab !== 'initial-review' && next.get('status') === 'pending_launch') {
      next.delete('status');
    }
    router.replace(`${pathname}?${next.toString()}`);
  };

  const setSharedStatusFilter = (nextStatus: string) => {
    setStatusFilter(nextStatus);
  };

  const handleApproveAsset = (asset: Asset) => {
    updateProductStatus(asset.id, 'approved');
    upsertRwaWorkflowState(asset.id, {
      collaborationStatus: 'ready_for_admin_review',
      issuerSubmissionStage: 'admin_approved',
      adminInitialReviewStatus: 'approved',
      tokenizationStatus: 'pending_tokenization',
      investorListingStatus: 'not_ready',
      latestStatusNote: '管理后台已通过首发审核，待持牌券商提交RWA代币化申请，随后由管理后台执行合约部署。',
      lastUpdatedBy: '管理后台',
    });
    updateAsset(asset.id, current => ({
      ...current,
      status: 'pending_launch',
      mintStatus: 'ready_to_mint',
    }));
    setSelectedAsset(null);
    toast.success('首发审核已通过', {
      description: `${asset.name} 已进入待持牌券商发起 RWA代币化申请阶段。`,
    });
  };

  const openRejectDialog = (asset: Asset, submitter: SubmitterKey = 'issuer') => {
    const isAssetReject = submitter === 'issuer';
    setRejectTarget({
      asset,
      submitter,
      title: isAssetReject ? `驳回资产 - ${asset.name}` : `驳回${submitterAudienceLabel[submitter]}提交内容`,
      description: isAssetReject
        ? '驳回后，发行方会在后台看到补正意见，并可修改资料后重新提交审核。'
        : `驳回后，${submitterAudienceLabel[submitter]}会在自己的后台看到补正意见，并可重新提交对应资料。`,
    });
    setRejectReason('');
  };

  const openRejectDocumentDialog = (asset: Asset, document: ReviewDocument) => {
    setRejectTarget({
      asset,
      submitter: document.owner,
      document,
      title: `驳回文件 - ${document.name}`,
      description: `驳回后，${submitterAudienceLabel[document.owner]}会在自己的后台看到该文件的补正意见，并可重新提交审核。`,
    });
    setRejectReason('');
  };

  const confirmReject = () => {
    if (!rejectTarget || !rejectReason.trim()) {
      toast.error('请填写驳回原因');
      return;
    }
    const reason = rejectReason.trim();
    const { asset, submitter, document } = rejectTarget;

    if (document) {
      updateDocumentReviewStatus(asset.id, document, 'rejected', reason);
      if (document.owner !== 'issuer') {
        updateIssuerTaskAssignmentsForAssetAndType(asset.id, document.owner, { status: 'blocked' }, reason);
      }
    } else if (submitter === 'issuer') {
      updateProductStatus(asset.id, 'rejected');
      upsertRwaWorkflowState(asset.id, {
        adminInitialReviewStatus: 'rejected',
        issuerSubmissionStage: 'admin_rejected',
        latestStatusNote: `管理后台已驳回该项目：${reason}`,
        lastUpdatedBy: '管理后台',
      });
      updateAsset(asset.id, current => ({
        ...current,
        status: 'suspended',
        issuerSubmissionStatus: 'rejected',
        issuerRejectReason: reason,
        issuerRejectedAt: '刚刚',
        rejectReason: reason,
        rejectedAt: '刚刚',
      }));
    } else {
      updateSubmitterStatus(asset.id, submitter, 'rejected', reason);
      updateIssuerTaskAssignmentsForAssetAndType(asset.id, submitter, { status: 'blocked' }, reason);
    }

    addReviewFeedback({
      assetId: asset.id,
      assetName: asset.name,
      assetCode: asset.code,
      audience: submitter as ReviewFeedbackAudience,
      audienceLabel: submitterAudienceLabel[submitter],
      title: document ? `文件「${document.name}」被驳回` : submitter === 'issuer' ? '资产发行申请被驳回' : `${submitterAudienceLabel[submitter]}交付资料被驳回`,
      reason,
      fileName: document?.name,
    });

    setRejectTarget(null);
    setRejectReason('');
    if (submitter === 'issuer' && !document) setSelectedAsset(null);
    toast.success('驳回意见已发送', {
      description: document ? `补正意见已同步到 ${submitterAudienceLabel[submitter]} 的文件处理页。` : `补正意见已同步到 ${submitterAudienceLabel[submitter]} 后台。`,
    });
  };

  const updateDocumentReviewStatus = (
    assetId: string,
    document: ReviewDocument,
    status: Extract<FileReviewStatus, 'approved' | 'rejected' | 'pending'>,
    reason?: string,
  ) => {
    updateAsset(assetId, asset => {
      const patchDoc = <T extends { name: string; reviewStatus?: FileReviewStatus; rejectReason?: string }>(doc: T): T => (
        doc.name === document.sourceId
          ? {
              ...doc,
              reviewStatus: status,
              rejectReason: status === 'rejected' ? reason : undefined,
            }
          : doc
      );

      if (document.source === 'issuer_doc') {
        return {
          ...asset,
          issuerDocs: asset.issuerDocs.map(patchDoc),
          issuerSubmissionStatus: status === 'rejected' ? 'rejected' : asset.issuerSubmissionStatus,
          issuerRejectReason: status === 'rejected' ? reason : asset.issuerRejectReason,
        };
      }

      if (document.source === 'product_doc') {
        const nextAsset = {
          ...asset,
          productDocs: asset.productDocs.map(patchDoc),
          issuerSubmissionStatus: document.owner === 'issuer' && status === 'rejected' ? 'rejected' : asset.issuerSubmissionStatus,
          issuerRejectReason: document.owner === 'issuer' && status === 'rejected' ? reason : asset.issuerRejectReason,
          intermediaryAssignments: document.owner !== 'issuer'
            ? asset.intermediaryAssignments.map(assignment => assignment.type === document.owner
              ? {
                  ...assignment,
                  status: status === 'rejected' ? 'blocked' : assignment.status,
                  rejectReason: status === 'rejected' ? reason : undefined,
                  rejectedAt: status === 'rejected' ? '刚刚' : undefined,
                }
              : assignment)
            : asset.intermediaryAssignments,
        };
        return {
          ...nextAsset,
          intermediaryAssignments: recomputeIntermediaryAssignments(nextAsset),
        };
      }

      if (document.source === 'audit_report') {
        const nextAsset = {
          ...asset,
          auditReports: asset.auditReports.map(patchDoc),
          intermediaryAssignments: document.owner !== 'issuer'
            ? asset.intermediaryAssignments.map(assignment => assignment.type === document.owner
              ? {
                  ...assignment,
                  status: status === 'rejected' ? 'blocked' : assignment.status,
                  rejectReason: status === 'rejected' ? reason : undefined,
                  rejectedAt: status === 'rejected' ? '刚刚' : undefined,
                }
              : assignment)
            : asset.intermediaryAssignments,
        };
        return {
          ...nextAsset,
          intermediaryAssignments: recomputeIntermediaryAssignments(nextAsset),
        };
      }

      if (document.source === 'wallet_file') {
        const nextWalletStatus: WalletReviewStatus = status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'pending';
        const nextAsset = {
          ...asset,
          fundraisingWallets: asset.fundraisingWallets.map(wallet => wallet.id === document.sourceId
            ? {
                ...wallet,
                status: nextWalletStatus,
                rejectReason: status === 'rejected' ? reason : undefined,
                reviewedAt: status === 'approved' || status === 'rejected' ? '刚刚' : wallet.reviewedAt,
              }
            : wallet),
        };
        return {
          ...nextAsset,
          intermediaryAssignments: recomputeIntermediaryAssignments(nextAsset),
        };
      }

      const nextAsset = {
        ...asset,
        intermediaryAssignments: asset.intermediaryAssignments.map(assignment => assignment.type === document.owner
          ? {
              ...assignment,
              status: status === 'rejected' ? 'blocked' : assignment.status,
              rejectReason: status === 'rejected' ? reason : undefined,
              rejectedAt: status === 'rejected' ? '刚刚' : undefined,
              files: assignment.files.map(file => file.name === document.sourceId
                ? {
                    ...file,
                    status,
                    rejectReason: status === 'rejected' ? reason : undefined,
                  }
                : file),
            }
          : assignment),
      };
      return {
        ...nextAsset,
        intermediaryAssignments: recomputeIntermediaryAssignments(nextAsset),
      };
    });
  };

  const updateWalletStatus = (assetId: string, walletId: string, status: WalletReviewStatus) => {
    updateAsset(assetId, asset => {
      const nextAsset = {
        ...asset,
        fundraisingWallets: asset.fundraisingWallets.map(wallet => wallet.id === walletId
          ? {
              ...wallet,
              status,
              reviewedAt: status === 'approved' || status === 'rejected' ? '刚刚' : wallet.reviewedAt,
              rejectReason: status === 'rejected' ? '管理员要求补充报备审批依据' : undefined,
            }
          : wallet),
      };
      return {
        ...nextAsset,
        intermediaryAssignments: recomputeIntermediaryAssignments(nextAsset),
      };
    });
  };

  const updateSubmitterStatus = (
    assetId: string,
    submitter: SubmitterKey,
    status: SubmitterReviewStatus,
    reason?: string,
  ) => {
    updateAsset(assetId, asset => {
      if (submitter === 'issuer') {
        if (status === 'approved') {
          upsertRwaWorkflowState(assetId, {
            collaborationStatus: 'issuer_reviewing',
            latestStatusNote: '发行方提交内容已通过管理员逐项复核，等待整体项目审核结论。',
            lastUpdatedBy: '管理后台',
          });
        }
        return {
          ...asset,
          issuerSubmissionStatus: status,
          issuerRejectReason: status === 'rejected' ? reason : undefined,
          issuerRejectedAt: status === 'rejected' ? '刚刚' : undefined,
          issuerResubmittedAt: status === 'pending' ? '刚刚' : asset.issuerResubmittedAt,
        };
      }
      updateIssuerTaskAssignmentsForAssetAndType(
        assetId,
        submitter,
        { status: status === 'approved' ? 'completed' : status === 'rejected' ? 'blocked' : 'in_progress' },
        reason,
      );
      return {
        ...asset,
        intermediaryAssignments: asset.intermediaryAssignments.map(assignment => assignment.type === submitter
          ? {
              ...assignment,
              status: status === 'approved' ? 'completed' : status === 'rejected' ? 'blocked' : 'in_progress',
              rejectReason: status === 'rejected' ? reason : undefined,
              rejectedAt: status === 'rejected' ? '刚刚' : undefined,
              resubmittedAt: status === 'pending' ? '刚刚' : assignment.resubmittedAt,
              files: assignment.files.map(file => file.required
                ? {
                    ...file,
                    status: status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'pending',
                  }
                : file),
            }
          : assignment),
      };
    });
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Card className="border-0 shadow-lg">
          <CardContent className="pt-6">
            <Skeleton className="mb-4 h-10 w-full" />
            <Skeleton className="h-64" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">资产中心</h1>
        <p className="mt-1 text-gray-500">统一处理发行方产品的首发审核与资产台账。已上线资产的资料更新、文件补充和更新确认由发行方在发行方后台处理。</p>
        <p className="mt-2 text-sm text-primary">当前视图：{activeTabMeta.label} · {activeTabMeta.description}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Card className="border-0 shadow-lg">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100">
                <FileText className="h-5 w-5 text-emerald-600" />
              </div>
              <div><p className="text-2xl font-bold">{summary.total}</p><p className="text-sm text-gray-500">产品主记录</p></div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-lg">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-yellow-100">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{summary.pending}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-gray-500">首发待审核</p>
                  <PhaseGoalBadge>一期</PhaseGoalBadge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-lg">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
                <Wallet className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{summary.tokenizedReady}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-gray-500">待申请上线投资者门户</p>
                  <PhaseGoalBadge>一期</PhaseGoalBadge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-lg">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{summary.pendingListing}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm text-gray-500">待投资者门户上线审核</p>
                  <PhaseGoalBadge>一期</PhaseGoalBadge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-lg">
        <CardContent className="pt-6">
          <div className="grid gap-3 lg:grid-cols-3">
            {ASSET_CENTER_TABS.map(tab => {
              const active = safeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => updateAssetCenterTab(tab.key)}
                  className={cn(
                    'rounded-xl border px-4 py-4 text-left transition-all',
                    active ? 'border-primary bg-primary/5 shadow-sm' : 'border-border bg-card hover:border-primary/40'
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold text-gray-900">{tab.label}</p>
                    {active && <Badge className="bg-primary/10 text-primary">当前</Badge>}
                  </div>
                  <p className="mt-2 text-sm text-gray-500">{tab.description}</p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-lg">
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="搜索资产名称、代码或发行方..."
                value={searchQuery}
                onChange={event => setSearchQuery(event.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'all', label: '全部' },
                { key: 'pending_launch', label: '待审核' },
                { key: 'active', label: '已上线' },
                { key: 'suspended', label: '已驳回/暂停' },
              ].map(item => (
                    <Button
                      key={item.key}
                      variant={statusFilter === item.key ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setSharedStatusFilter(item.key)}
                    >
                      {item.label}
                    </Button>
                  ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {safeTab === 'initial-review' && (
        <div className="grid gap-3 lg:grid-cols-3 xl:grid-cols-6">
          {WORKFLOW_FILTER_OPTIONS.map((item) => {
            const count = assets.filter((asset) => {
              const inScope = isAssetInInitialReviewScope(asset);
              return inScope && matchesWorkflowFilter(asset, item.key);
            }).length;
            const active = workflowFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setWorkflowFilter(item.key)}
                className={cn(
                  'rounded-xl border px-4 py-4 text-left transition-all',
                  active ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/10' : 'border-border bg-card hover:border-primary/40'
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-900">{item.label}</p>
                    <p className="mt-1 text-xs leading-5 text-gray-500">{item.description}</p>
                  </div>
                  <Badge className={cn(item.badgeClassName, 'shrink-0')}>{count}</Badge>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {safeTab === 'initial-review' && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
          <Card className="border-red-100 bg-red-50/30 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                <span>首发审核驾驶舱</span>
                <PhaseGoalBadge>一期</PhaseGoalBadge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
                <div className="rounded-lg border bg-white p-4">
                  <p className="text-sm text-gray-500">需补正</p>
                  <p className="mt-2 text-2xl font-bold text-red-600">{initialReviewDashboard.blockedAssets.length}</p>
                  <p className="mt-1 text-xs text-gray-500">已驳回或存在阻断项</p>
                </div>
                <div className="rounded-lg border bg-white p-4">
                  <p className="text-sm text-gray-500">待券商审核</p>
                  <p className="mt-2 text-2xl font-bold text-indigo-600">{initialReviewDashboard.brokerReviewAssets.length}</p>
                  <p className="mt-1 text-xs text-gray-500">发行方已提交持牌券商后台审核</p>
                </div>
                <div className="rounded-lg border bg-white p-4">
                  <p className="text-sm text-gray-500">待后台首发审核</p>
                  <p className="mt-2 text-2xl font-bold text-violet-600">{initialReviewDashboard.readyForAdminAssets.length}</p>
                  <p className="mt-1 text-xs text-gray-500">持牌券商已确认并提交后台</p>
                </div>
                <div className="rounded-lg border bg-white p-4">
                  <p className="text-sm text-gray-500">待券商发起代币化</p>
                  <p className="mt-2 text-2xl font-bold text-sky-600">{initialReviewDashboard.pendingTokenizationApplicationAssets.length}</p>
                  <p className="mt-1 text-xs text-gray-500">首发审核已通过，等待持牌券商提交RWA代币化申请</p>
                </div>
                <div className="rounded-lg border bg-white p-4">
                  <p className="text-sm text-gray-500">代币化与上线阶段</p>
                  <p className="mt-2 text-2xl font-bold text-blue-600">{initialReviewDashboard.tokenizationDeployingAssets.length + initialReviewDashboard.tokenizedReadyAssets.length + initialReviewDashboard.pendingListingAssets.length}</p>
                  <p className="mt-1 text-xs text-gray-500">含合约部署中、待券商申请上线、待投资者门户上线审核</p>
                </div>
              </div>

              <div className="grid gap-3 xl:grid-cols-3">
                <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-red-900">最紧急</p>
                      <p className="mt-1 text-xs text-red-700">资料被驳回、存在阻断项，需优先补正</p>
                    </div>
                    <Badge className="bg-red-100 text-red-700">{initialReviewDashboard.blockedAssets.length} 项</Badge>
                  </div>
                </div>
                <div className="rounded-lg border border-sky-200 bg-sky-50 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-sky-900">最容易卡住</p>
                      <p className="mt-1 text-xs text-sky-700">首发审核已过，但仍等待持牌券商发起RWA代币化申请</p>
                    </div>
                    <Badge className="bg-sky-100 text-sky-700">{initialReviewDashboard.pendingTokenizationApplicationAssets.length} 项</Badge>
                  </div>
                </div>
                <div className="rounded-lg border border-purple-200 bg-purple-50 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-purple-900">当前后台动作</p>
                      <p className="mt-1 text-xs text-purple-700">已收到代币化申请，等待管理后台完成合约部署</p>
                    </div>
                    <Badge className="bg-purple-100 text-purple-700">{initialReviewDashboard.tokenizationDeployingAssets.length} 项</Badge>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-900">优先处理资产</p>
                    <p className="mt-1 text-sm text-gray-500">按补正风险、首发审核卡点、代币化进度与上线节奏自动排序</p>
                  </div>
                  <Badge className="bg-red-100 text-red-700">{initialReviewDashboard.topUrgentAssets.length} 项</Badge>
                </div>
                <div className="mt-4 space-y-3">
                  {initialReviewDashboard.topUrgentAssets.map((asset) => {
                    const urgency = getWorkflowUrgency(asset);
                    const workflow = getRwaWorkflowState(asset.id);
                    const issues = getCompletenessIssues(asset);
                    return (
                      <button
                        key={`urgent-${asset.id}`}
                        type="button"
                        onClick={() => setSelectedAsset(asset)}
                        className="w-full rounded-lg border bg-slate-50 p-4 text-left transition hover:border-primary/40 hover:bg-white"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-medium text-gray-900">{asset.name}</p>
                              <Badge variant="outline">{asset.code}</Badge>
                              <Badge className={urgency.tone}>{urgency.label}</Badge>
                            </div>
                            <p className="mt-2 text-sm text-gray-600">{urgency.reason}</p>
                            <p className="mt-1 text-xs text-gray-500">
                              当前工作流：{getWorkflowBadgeLabel(workflow)} · 待处理事项 {issues.length} 项
                            </p>
                          </div>
                          <span className="inline-flex shrink-0 items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium text-foreground shadow-xs">
                            查看审核
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-blue-100 bg-blue-50/30 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                <span>当前审核节奏</span>
                <PhaseGoalBadge>一期</PhaseGoalBadge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
                <p className="text-sm font-semibold text-violet-900">三段审核边界</p>
                <div className="mt-3 grid gap-3">
                  <div className="rounded-lg border border-violet-100 bg-white p-3">
                    <p className="text-sm font-semibold text-gray-900">首发审核</p>
                    <p className="mt-1 text-xs leading-5 text-gray-500">只判断资产真实性、资料完整性、参与方文件完整性，通过后进入待券商发起代币化。</p>
                  </div>
                  <div className="rounded-lg border border-purple-100 bg-white p-3">
                    <p className="text-sm font-semibold text-gray-900">代币化审核</p>
                    <p className="mt-1 text-xs leading-5 text-gray-500">只处理链、代币参数、钱包权限与合约部署准备，确认完成后进入待申请上线。</p>
                  </div>
                  <div className="rounded-lg border border-emerald-100 bg-white p-3">
                    <p className="text-sm font-semibold text-gray-900">上线审核</p>
                    <p className="mt-1 text-xs leading-5 text-gray-500">只检查投资者披露、认购准入、文件可见性和风险提示，通过后才对投资者可见。</p>
                  </div>
                </div>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm font-semibold text-gray-900">1. 发行方与参与机构补齐资料</p>
                <p className="mt-1 text-sm text-gray-500">资料未齐或被驳回的项目，会持续停留在“机构上传中 / 发行方复核中”。</p>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm font-semibold text-gray-900">2. 发行方提交持牌券商后台审核</p>
                <p className="mt-1 text-sm text-gray-500">发行方确认参与方文件、合作关系和钱包报备齐备后，提交给持牌券商复核。</p>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm font-semibold text-gray-900">3. 持牌券商确认代币化信息并提交后台</p>
                <p className="mt-1 text-sm text-gray-500">发行方内部复核通过后，先由持牌券商逐项审核发行方与各参与方资料，再提交管理后台进行首发审核。</p>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm font-semibold text-gray-900">4. 首发审核通过后等待券商发起RWA代币化申请</p>
                <p className="mt-1 text-sm text-gray-500">管理后台通过首发审核后，项目进入“待持牌券商提交RWA代币化申请”状态，等待券商确认并发起申请。</p>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm font-semibold text-gray-900">5. 管理后台执行合约部署并进入待申请上线投资者门户阶段</p>
                <p className="mt-1 text-sm text-gray-500">持牌券商提交RWA代币化申请后，管理后台执行合约部署；部署完成后项目变为“已完成RWA代币化，待申请上线投资者门户”。</p>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm font-semibold text-gray-900">6. 持牌券商申请上线投资者门户，管理后台再做上线审核</p>
                <p className="mt-1 text-sm text-gray-500">上线审核是首发审核后的独立环节。持牌券商发起上线申请后，管理后台审核通过，项目才会正式对投资者可见。</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {safeTab === 'initial-review' && (
        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              <span>首发审核队列 ({initialReviewAssets.length})</span>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>资产</TableHead>
                  <TableHead>发行方</TableHead>
                  <TableHead>类型</TableHead>
                  <TableHead>首发工作流</TableHead>
                  <TableHead>中介文件</TableHead>
                  <TableHead>募资钱包</TableHead>
                  <TableHead className="text-right">NAV</TableHead>
                  <TableHead className="text-right">AUM</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedInitialReviewAssets.map(asset => {
                  const status = statusConfig[asset.status];
                  const StatusIcon = status.icon;
                  const review = getReviewSummary(asset);
                  const workflow = getRwaWorkflowState(asset.id);
                  const workflowLabel = getWorkflowBadgeLabel(workflow);
                  const workflowTone =
                    workflow.adminInitialReviewStatus === 'rejected'
                      ? 'bg-red-100 text-red-700'
                      : workflow.tokenizationStatus === 'tokenizing'
                        ? 'bg-purple-100 text-purple-700'
                        : workflow.adminInitialReviewStatus === 'approved' && workflow.tokenizationStatus === 'pending_tokenization'
                          ? 'bg-sky-100 text-sky-700'
                      : workflow.tokenizationStatus === 'pending_tokenization'
                        ? 'bg-blue-100 text-blue-700'
                        : workflow.collaborationStatus === 'ready_for_admin_review'
                          ? 'bg-emerald-100 text-emerald-700'
                          : workflow.collaborationStatus === 'issuer_reviewing'
                            ? 'bg-cyan-100 text-cyan-700'
                            : workflow.collaborationStatus === 'materials_in_progress'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-slate-100 text-slate-700';
                  return (
                    <TableRow key={asset.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{asset.code}</p>
                          <p className="text-sm text-gray-500">{asset.name}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-gray-400" />
                          <span className="text-sm">{asset.issuer}</span>
                        </div>
                      </TableCell>
                      <TableCell><span className="text-sm text-gray-600">{asset.type}</span></TableCell>
                      <TableCell>
                        <div className="space-y-2">
                          <Badge className={workflowTone}>{workflowLabel}</Badge>
                          <div className="flex flex-wrap gap-1">
                            <Badge className={status.color}>
                              <StatusIcon className="mr-1 h-3 w-3" />
                              {status.label}
                            </Badge>
                            {workflow.collaborationStatus === 'materials_in_progress' && <Badge className="bg-amber-50 text-amber-700 border border-amber-200">机构上传中</Badge>}
                            {workflow.collaborationStatus === 'issuer_reviewing' && <Badge className="bg-cyan-50 text-cyan-700 border border-cyan-200">发行方复核中</Badge>}
                            {workflow.issuerSubmissionStage === 'submitted_to_broker' && <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200">待券商审核</Badge>}
                            {workflow.issuerSubmissionStage === 'submitted_to_admin' && <Badge className="bg-violet-50 text-violet-700 border border-violet-200">待后台首发审核</Badge>}
                            {workflow.adminInitialReviewStatus === 'approved' && workflow.tokenizationStatus === 'pending_tokenization' && <Badge className="bg-sky-50 text-sky-700 border border-sky-200">待券商发起代币化</Badge>}
                            {workflow.tokenizationStatus === 'tokenizing' && <Badge className="bg-purple-50 text-purple-700 border border-purple-200">部署合约中</Badge>}
                            {workflow.tokenizationStatus === 'tokenized' && workflow.investorListingStatus === 'ready_to_apply' && <Badge className="bg-blue-50 text-blue-700 border border-blue-200">待申请上线投资者门户</Badge>}
                            {workflow.investorListingStatus === 'pending_admin_review' && <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200">待上线申请审核</Badge>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className={cn('text-sm', review.missingFiles > 0 ? 'text-red-600' : 'text-emerald-600')}>
                          {review.uploadedFiles}/{review.files.length || 0}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className={cn('text-sm', review.pendingWallets > 0 ? 'text-amber-600' : review.incompleteWallets > 0 ? 'text-red-600' : 'text-emerald-600')}>
                          {review.approvedWallets}/{asset.fundraisingWallets.length || 0}
                          {review.pendingWallets > 0 && ` · ${review.pendingWallets}待审`}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="font-semibold">${asset.nav.toFixed(4)}</div>
                        <div className={cn('text-xs', asset.navChange.startsWith('-') ? 'text-red-500' : 'text-emerald-600')}>
                          {asset.navChange}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {asset.aum > 0 ? `$${asset.aum.toLocaleString()}` : '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="space-y-2">
                          <div className="flex flex-wrap justify-end gap-2">
                          {getAdminWorkflowActionButtons(asset, review, workflow).map((button) => {
                            const className =
                              !button.enabled
                                ? 'border-slate-200 bg-slate-100 text-slate-400 hover:bg-slate-100'
                                : button.tone === 'emerald'
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  : button.tone === 'purple'
                                    ? 'bg-purple-600 text-white hover:bg-purple-700'
                                    : button.tone === 'blue'
                                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                                      : button.tone === 'red'
                                        ? 'bg-red-600 text-white hover:bg-red-700'
                                        : button.active
                                          ? 'border-slate-300 bg-slate-900 text-white hover:bg-slate-800'
                                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';

                            const onClick = () => {
                              if (button.key === 'review') {
                                setSelectedAsset(asset);
                                return;
                              }
                              if (button.key === 'initial_approve') {
                                handleApproveAsset(asset);
                                return;
                              }
                              if (button.key === 'deployment') {
                                upsertRwaWorkflowState(asset.id, {
                                  tokenizationStatus: 'tokenized',
                                  investorListingStatus: 'ready_to_apply',
                                  latestStatusNote: '管理后台已完成合约部署，项目已完成RWA代币化，进入待上线状态。',
                                  lastUpdatedBy: '管理后台',
                                });
                                toast.success('合约部署已完成', {
                                  description: `${asset.name} 已完成 RWA代币化，待持牌券商申请上线投资者门户。`,
                                });
                                return;
                              }
                              if (button.key === 'listing_approve') {
                                upsertRwaWorkflowState(asset.id, {
                                  investorListingStatus: 'approved',
                                  latestStatusNote: '管理后台已通过投资者门户上线申请，项目现已在投资者门户展示。',
                                  lastUpdatedBy: '管理后台',
                                });
                                toast.success('已通过投资者门户上线申请', {
                                  description: `${asset.name} 现已在投资者门户展示。`,
                                });
                                return;
                              }
                              if (button.key === 'reject') {
                                if (workflow.investorListingStatus === 'pending_admin_review') {
                                  upsertRwaWorkflowState(asset.id, {
                                    investorListingStatus: 'rejected',
                                    latestStatusNote: '管理后台驳回了投资者门户上线申请，待持牌券商补充说明后重新申请。',
                                    lastUpdatedBy: '管理后台',
                                  });
                                  toast.success('已驳回投资者门户上线申请', {
                                    description: '持牌券商将在其中介后台看到补正要求并重新提交。',
                                  });
                                  return;
                                }
                                openRejectDialog(asset, 'issuer');
                              }
                            };

                            return (
                              <Button
                                key={`${asset.id}-${button.key}`}
                                data-action-key={button.key}
                                aria-label={`${button.label}（${button.stateLabel}）`}
                                size="sm"
                                variant={button.enabled ? 'default' : 'outline'}
                                className={cn('gap-1', className)}
                                disabled={!button.enabled}
                                onClick={onClick}
                              >
                                {button.key === 'review' && <Eye className="h-3.5 w-3.5" />}
                                {button.key === 'initial_approve' && <CheckCircle2 className="h-3.5 w-3.5" />}
                                {button.key === 'deployment' && <RefreshCw className="h-3.5 w-3.5" />}
                                {button.key === 'listing_approve' && <CheckCircle2 className="h-3.5 w-3.5" />}
                                {button.key === 'reject' && <XCircle className="h-3.5 w-3.5" />}
                                {button.label}
                              </Button>
                            );
                          })}
                          </div>
                          <p className="text-right text-xs text-slate-500">
                            {getAdminWorkflowActionButtons(asset, review, workflow).find((button) => button.active)?.hint
                              || '当前可先进入审核资料，查看项目资料与历史审核记录。'}
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <DataPagination
              currentPage={initialReviewPage}
              pageSize={PAGE_SIZE}
              totalItems={initialReviewAssets.length}
              onPageChange={setInitialReviewPage}
            />
          </CardContent>
        </Card>
      )}

      {safeTab === 'registry' && (
        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle>资产台账 ({registryAssets.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>产品</TableHead>
                  <TableHead>发行方</TableHead>
                  <TableHead>当前状态</TableHead>
                  <TableHead>当前版本</TableHead>
                  <TableHead>最近首发结论</TableHead>
                  <TableHead>最近更新</TableHead>
                  <TableHead>最近更新时间</TableHead>
                  <TableHead className="text-right">NAV</TableHead>
                  <TableHead className="text-right">AUM</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedRegistryAssets.map(asset => {
                  const status = statusConfig[asset.status];
                  const StatusIcon = status.icon;
                  const relatedUpdates = productUpdates.filter(update => update.productId === asset.id);
                  const latestUpdate = relatedUpdates[0];
                  return (
                    <TableRow key={asset.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{asset.code}</p>
                          <p className="text-sm text-gray-500">{asset.name}</p>
                        </div>
                      </TableCell>
                      <TableCell>{asset.issuer}</TableCell>
                      <TableCell>
                        <Badge className={status.color}>
                          <StatusIcon className="mr-1 h-3 w-3" />
                          {status.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <p className="font-medium text-gray-800">v{relatedUpdates.length > 0 ? relatedUpdates.length + 1 : 1}.0</p>
                          <p className="text-xs text-gray-400">{relatedUpdates.length > 0 ? '当前生效版本' : '初始版本'}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {asset.issuerSubmissionStatus === 'approved' ? '首发审核通过' : asset.issuerSubmissionStatus === 'rejected' ? '首发驳回待补正' : '首发待审核'}
                        </div>
                      </TableCell>
                      <TableCell>
                        {latestUpdate ? (
                          <div className="text-sm">
                            <p className="font-medium text-gray-800">{latestUpdate.updateTypeLabel}</p>
                            <p className="text-xs text-gray-400">{latestUpdate.submittedAt}</p>
                          </div>
                        ) : (
                          <span className="text-sm text-gray-400">暂无更新记录</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">
                        {latestUpdate?.reviewedAt || latestUpdate?.submittedAt || asset.navDate}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="font-semibold">${asset.nav.toFixed(4)}</div>
                        <div className={cn('text-xs', asset.navChange.startsWith('-') ? 'text-red-500' : 'text-emerald-600')}>
                          {asset.navChange}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {asset.aum > 0 ? `$${asset.aum.toLocaleString()}` : '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" className="gap-1" onClick={() => setSelectedAsset(asset)}>
                            <Eye className="h-3.5 w-3.5" />
                            详情
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setDocAsset(asset)}>
                                <FileText className="mr-2 h-4 w-4" />
                                查看文档
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <DataPagination
              currentPage={registryPage}
              pageSize={PAGE_SIZE}
              totalItems={registryAssets.length}
              onPageChange={setRegistryPage}
            />
          </CardContent>
        </Card>
      )}

      <Dialog open={!!selectedAsset} onOpenChange={open => !open && setSelectedAsset(null)}>
        <DialogContent
          className="max-h-[90vh] overflow-y-auto"
          style={{ width: 'calc(100vw - 48px)', maxWidth: '1600px' }}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              {selectedAsset?.name}
              {selectedAsset && <Badge>{selectedAsset.code}</Badge>}
            </DialogTitle>
            <DialogDescription>资产中心详情：统一查看首发审核、参与方交付物、募资钱包、历史更新台账与资产状态。</DialogDescription>
          </DialogHeader>
          {selectedAsset && (
            <AssetReviewDetail
              asset={selectedAsset}
              updateHistory={productUpdates.filter(update => update.productId === selectedAsset.id)}
              onApproveAsset={handleApproveAsset}
              onRejectAsset={(asset) => openRejectDialog(asset, 'issuer')}
              onUpdateWalletStatus={updateWalletStatus}
              onUpdateSubmitterStatus={updateSubmitterStatus}
              onRequestRejectSubmitter={openRejectDialog}
              onUpdateDocumentStatus={updateDocumentReviewStatus}
              onRequestRejectDocument={openRejectDocumentDialog}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!rejectTarget} onOpenChange={open => !open && setRejectTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{rejectTarget?.title}</DialogTitle>
            <DialogDescription>{rejectTarget?.description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Textarea
              value={rejectReason}
              onChange={event => setRejectReason(event.target.value)}
              placeholder="请输入驳回原因，例如：募资钱包报备文件缺失、指定中介机构交付物未确认..."
              rows={4}
            />
            <div className="flex gap-3">
              <Button variant="destructive" onClick={confirmReject} disabled={!rejectReason.trim()}>确认驳回并通知</Button>
              <Button variant="outline" onClick={() => setRejectTarget(null)}>取消</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!docAsset} onOpenChange={open => !open && setDocAsset(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>资产文档 - {docAsset?.name}</DialogTitle>
          </DialogHeader>
          {docAsset && (
            <div className="space-y-2">
              {[...docAsset.productDocs, ...docAsset.issuerDocs].map((doc, index) => (
                <DocumentRow key={`${doc.name}-${index}`} doc={doc} tone={index < docAsset.productDocs.length ? 'product' : 'issuer'} />
              ))}
              {docAsset.auditReports.map((report, index) => (
                <div key={`${report.name}-${index}`} className="flex items-center justify-between rounded-md border p-3">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-amber-500" />
                    <div>
                      <span className="text-sm">{report.name}</span>
                      <p className="text-xs text-gray-400">{report.auditor} · {report.date}</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-xs text-emerald-600">{report.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AssetReviewDetail({
  asset,
  updateHistory,
  onApproveAsset,
  onRejectAsset,
  onUpdateWalletStatus,
  onUpdateSubmitterStatus,
  onRequestRejectSubmitter,
  onUpdateDocumentStatus,
  onRequestRejectDocument,
}: {
  asset: Asset;
  updateHistory: ProductUpdate[];
  onApproveAsset: (asset: Asset) => void;
  onRejectAsset: (asset: Asset) => void;
  onUpdateWalletStatus: (assetId: string, walletId: string, status: WalletReviewStatus) => void;
  onUpdateSubmitterStatus: (assetId: string, submitter: SubmitterKey, status: SubmitterReviewStatus) => void;
  onRequestRejectSubmitter: (asset: Asset, submitter: SubmitterKey) => void;
  onUpdateDocumentStatus: (assetId: string, document: ReviewDocument, status: Extract<FileReviewStatus, 'approved' | 'rejected' | 'pending'>, reason?: string) => void;
  onRequestRejectDocument: (asset: Asset, document: ReviewDocument) => void;
}) {
  const { config: assetAttributeConfig } = useAssetAttributeConfig();
  const review = getReviewSummary(asset);
  const participantProgress = getParticipantProgress(asset);
  const completenessIssues = getCompletenessIssues(asset);
  const collaborationSummary = getAssetCollaborationSummary(asset);
  const [previewDocument, setPreviewDocument] = useState<ReviewDocument | null>(null);
  const assetAllocation = asset.assetAllocation ?? [];
  const disclosureCoverage = asset.disclosureCoverage ?? [];
  const parsedTotalSupply = Number(String(asset.totalSupply).replace(/,/g, '')) || 0;
  const fallbackSubscribedShares = Math.round((asset.aum / Math.max(asset.nav, 0.0001)) * 100) / 100;
  const operationalMetrics = {
    whitelistCount: asset.whitelistCount ?? Math.ceil(asset.investorCount * 1.18),
    subscribedShares: asset.subscribedShares ?? fallbackSubscribedShares,
    pendingSubscriptionShares: asset.pendingSubscriptionShares ?? Math.max(0, Math.round((parsedTotalSupply - fallbackSubscribedShares) * 100) / 100),
  };
  const currentAssetTypeConfig = useMemo(
    () => assetAttributeConfig.assetTypes.find((item) => item.id === asset.sourceTypeId) ?? null,
    [asset.sourceTypeId, assetAttributeConfig.assetTypes],
  );
  const fieldMap = useMemo(() => {
    const overrideMap = currentAssetTypeConfig?.stepFieldOverrides ?? {};
    const entries = assetAttributeConfig.steps.flatMap((step) =>
      step.fields.map((field) => {
        const override = overrideMap[String(step.id)]?.find((item) => item.fieldId === field.id);
        return [
          field.id,
          {
            ...field,
            enabled: override?.enabled ?? field.enabled,
            required: override?.required ?? field.required,
            investorVisible: override?.investorVisible ?? field.investorVisible,
          },
        ] as const;
      }),
    );
    return new Map(entries);
  }, [assetAttributeConfig.steps, currentAssetTypeConfig]);
  const isFieldVisible = (fieldId: string) => fieldMap.get(fieldId)?.investorVisible !== false;
  const visibleSpecificFields = (currentAssetTypeConfig?.specificFields || [])
    .filter((field) => field.enabled && asset.specificFields?.[field.name]);
  const visibleAssetDetailFields = [
    isFieldVisible('annualYield') ? { label: '年化收益率', value: <span className="text-emerald-600">{asset.annualYield}</span> } : null,
    isFieldVisible('navDate') ? { label: 'NAV日期', value: asset.navDate } : null,
    isFieldVisible('tokenTotalSupply') ? { label: '发行总量', value: `${asset.totalSupply} 份` } : null,
    isFieldVisible('minSubscription') ? { label: '最低投资', value: asset.minInvestment } : null,
    isFieldVisible('underlyingAssetJurisdiction') ? { label: '底层资产法律属地', value: asset.underlyingAssetJurisdiction || '-' } : null,
  ].filter(Boolean) as Array<{ label: string; value: React.ReactNode }>;

  const handleDownloadDocument = (doc: ReviewDocument) => {
    if (!isReviewDocumentAvailable(doc)) return;

    const content = [
      'RWA资产发行系统 - 审核文件下载',
      `资产名称：${asset.name}`,
      `资产代码：${asset.code}`,
      `文件名称：${doc.name}`,
      `文件：${doc.fileName}`,
      `文件信息：${doc.meta}`,
      `审核状态：${fileStatusConfig[doc.status].label}`,
      '',
      '演示环境下载文件。接入真实文件存储后，此处将下载原始上传文件。',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = doc.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };
  const workflowState = getRwaWorkflowState(asset.id);
  const canApproveListing = workflowState.investorListingStatus === 'pending_admin_review';
  const canCompleteTokenizationDeployment = workflowState.tokenizationStatus === 'tokenizing';
  const actionButtons = getAdminWorkflowActionButtons(asset, review, workflowState);
  const currentWorkflowBlocker =
    completenessIssues.length > 0
      ? completenessIssues[0]?.action || '仍有资料或钱包阻断项待补正。'
      : workflowState.tokenizationStatus === 'tokenizing'
        ? '持牌券商已提交RWA代币化申请，当前需由管理后台完成合约部署。'
        : workflowState.adminInitialReviewStatus === 'approved' && workflowState.tokenizationStatus === 'pending_tokenization'
          ? '管理后台首发审核已通过，当前等待持牌券商提交RWA代币化申请。'
          : workflowState.issuerSubmissionStage === 'submitted_to_admin'
            ? '持牌券商已完成项目复核，当前等待管理后台进行首发审核。'
            : workflowState.issuerSubmissionStage === 'submitted_to_broker'
              ? '发行方已提交持牌券商复核，当前等待券商逐项复核资料。'
              : workflowState.investorListingStatus === 'ready_to_apply'
                ? '项目已完成RWA代币化，当前等待持牌券商申请上线投资者门户。'
      : workflowState.investorListingStatus === 'pending_admin_review'
        ? '持牌券商已提交上线申请，当前等待管理后台审核结论。'
        : '当前流程可继续推进。';

  const nextResponsibleParty =
    workflowState.investorListingStatus === 'approved'
      ? '投资者门户 / 持续运营'
      : workflowState.investorListingStatus === 'pending_admin_review'
        ? '管理后台'
        : workflowState.investorListingStatus === 'ready_to_apply'
          ? '持牌券商'
          : workflowState.tokenizationStatus === 'tokenizing'
            ? '管理后台'
            : workflowState.adminInitialReviewStatus === 'approved' && workflowState.tokenizationStatus === 'pending_tokenization'
              ? '持牌券商'
              : workflowState.issuerSubmissionStage === 'submitted_to_admin'
                ? '管理后台'
                : workflowState.issuerSubmissionStage === 'submitted_to_broker'
                  ? '持牌券商'
                  : completenessIssues.length > 0
                    ? '发行方 / 相关中介机构'
                    : '发行方';

  const currentAdminPrimaryAction =
    canApproveListing
      ? {
          key: 'listing_review',
          label: '当前主动作：审核投资者门户上线申请',
          hint: '持牌券商已提交投资者门户上线申请，当前应由管理后台给出上线审核结论。',
        }
      : canCompleteTokenizationDeployment
        ? {
            key: 'deployment',
            label: '当前主动作：完成合约部署并更新状态',
            hint: '持牌券商已提交RWA代币化申请，当前应由管理后台完成合约部署，并将项目推进到待申请上线投资者门户阶段。',
          }
        : workflowState.issuerSubmissionStage === 'submitted_to_admin'
          ? {
              key: 'initial_review',
              label: '当前主动作：执行首发审核',
              hint: review.canApproveAsset
                ? '发行方、参与方、钱包报备与逐项审核结果已齐备，当前可直接给出首发审核结论。'
                : '当前仍有首发审核阻断项，请先逐项查看并处理缺失或补正内容，再决定是否通过首发审核。',
            }
          : workflowState.issuerSubmissionStage === 'submitted_to_broker'
            ? {
                key: 'monitoring',
                label: '当前主动作：等待持牌券商复核完成',
                hint: '发行方已提交持牌券商复核，管理后台当前以查看状态和台账为主，待券商提交首发审核后再处理。',
              }
            : workflowState.adminInitialReviewStatus === 'approved' && workflowState.tokenizationStatus === 'pending_tokenization'
              ? {
                  key: 'monitoring',
                  label: '当前主动作：等待持牌券商发起RWA代币化申请',
                  hint: '管理后台首发审核已完成，当前等待持牌券商提交RWA代币化申请。',
                }
          : {
              key: 'monitoring',
              label: '当前主动作：持续监管与台账查看',
              hint: '该项目当前不处于可操作审核节点，可继续查看资料、历史台账与跨端状态。',
            };

  const handleApproveInvestorListing = () => {
    upsertRwaWorkflowState(asset.id, {
      investorListingStatus: 'approved',
      latestStatusNote: '管理后台已通过投资者门户上线申请，项目现已在投资者门户展示。',
      lastUpdatedBy: '管理后台',
    });
    toast.success('已通过投资者门户上线申请', {
      description: `${asset.name} 现已在投资者门户展示。`,
    });
  };

  const handleRejectInvestorListing = () => {
    upsertRwaWorkflowState(asset.id, {
      investorListingStatus: 'rejected',
      latestStatusNote: '管理后台驳回了投资者门户上线申请，待持牌券商补充说明后重新申请。',
      lastUpdatedBy: '管理后台',
    });
    toast.success('已驳回投资者门户上线申请', {
      description: '持牌券商将在其中介后台看到补正要求并重新提交。',
    });
  };

  const handleCompleteTokenizationDeployment = () => {
    upsertRwaWorkflowState(asset.id, {
      tokenizationStatus: 'tokenized',
      investorListingStatus: 'ready_to_apply',
      latestStatusNote: '管理后台已完成合约部署，项目已完成RWA代币化，进入待上线状态。',
      lastUpdatedBy: '管理后台',
    });
    toast.success('合约部署已完成', {
      description: `${asset.name} 已完成 RWA代币化，待持牌券商申请上线投资者门户。`,
    });
  };

  const getActionButtonClassName = (button: AdminWorkflowActionButtonConfig) => {
    if (!button.enabled) return 'border-slate-200 bg-slate-100 text-slate-400 hover:bg-slate-100';
    if (button.tone === 'emerald') return 'bg-emerald-600 text-white hover:bg-emerald-700';
    if (button.tone === 'purple') return 'bg-purple-600 text-white hover:bg-purple-700';
    if (button.tone === 'blue') return 'bg-blue-600 text-white hover:bg-blue-700';
    if (button.tone === 'red') return 'bg-red-600 text-white hover:bg-red-700';
    return button.active ? 'border-slate-300 bg-slate-900 text-white hover:bg-slate-800' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';
  };

  const handleWorkflowAction = (button: AdminWorkflowActionButtonConfig) => {
    if (!button.enabled) return;
    if (button.key === 'review') return;
    if (button.key === 'initial_approve') return onApproveAsset(asset);
    if (button.key === 'deployment') return handleCompleteTokenizationDeployment();
    if (button.key === 'listing_approve') return handleApproveInvestorListing();
    if (button.key === 'reject') {
      if (workflowState.investorListingStatus === 'pending_admin_review') {
        return handleRejectInvestorListing();
      }
      return onRejectAsset(asset);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-4">
          <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)_220px] lg:items-center">
            <div>
              <p className="text-sm text-muted-foreground">审核完整度</p>
              <p className="mt-1 text-3xl font-bold text-primary">{review.score}%</p>
            </div>
            <div>
              <Progress value={review.score} />
              <div className="mt-2 grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                <span>中介文件：{review.uploadedFiles}/{review.files.length}</span>
                <span>钱包已报备：{review.approvedWallets}/{asset.fundraisingWallets.length}</span>
                <span>提交方审核：{participantProgress.approved}/{participantProgress.total}</span>
              </div>
            </div>
            <Badge className={review.canApproveAsset ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}>
              {review.canApproveAsset ? '满足首发审核通过条件' : '仍有待处理项'}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <section>
        <SectionTitle icon={AlertTriangle} title="资料完整性检查" />
        <Card className={cn(completenessIssues.length > 0 ? 'border-amber-200 bg-amber-50/40' : 'border-emerald-200 bg-emerald-50/40')}>
          <CardContent className="p-4">
            {completenessIssues.length > 0 ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-amber-900">发现 {completenessIssues.length} 个首发审核阻断项</p>
                    <p className="mt-1 text-sm text-amber-800">系统按发行方、律师事务所、会计事务所、持牌券商逐项检查必备资料。</p>
                  </div>
                  <Badge className="bg-amber-100 text-amber-700">暂不可通过首发审核</Badge>
                </div>
                <div className="grid gap-3 lg:grid-cols-2">
                  {completenessIssues.map((issue, index) => (
                    <div key={`${issue.owner}-${issue.title}-${index}`} className="rounded-lg border bg-white p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline">{issue.owner}</Badge>
                            <Badge className={
                              issue.type === '缺失' ? 'bg-red-100 text-red-700' :
                              issue.type === '需补正' ? 'bg-red-100 text-red-700' :
                              'bg-amber-100 text-amber-700'
                            }>{issue.type}</Badge>
                          </div>
                          <p className="mt-2 font-medium text-gray-900">{issue.title}</p>
                          <p className="mt-1 text-xs text-gray-500">下一步：{issue.action}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
                <div>
                  <p className="font-semibold text-emerald-900">资料完整，满足首发审核通过条件</p>
                  <p className="mt-1 text-sm text-emerald-800">所有参与方必备文件、募资钱包报备和提交者审核均已通过，可进入首发审核通过动作。</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <section>
        <SectionTitle icon={Users} title="参与方共享审核进度" />
        <Card className="border-blue-100 bg-blue-50/40">
          <CardContent className="p-4">
            <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-center">
              <div>
                <p className="text-sm text-muted-foreground">所有参与方可见进度</p>
                <p className="mt-1 text-2xl font-bold text-blue-700">{participantProgress.percent}%</p>
              </div>
              <div>
                <Progress value={participantProgress.percent} className="bg-blue-100" />
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <Badge className="bg-emerald-100 text-emerald-700">已通过 {participantProgress.approved}</Badge>
                  <Badge className="bg-amber-100 text-amber-700">待审核 {participantProgress.pending}</Badge>
                  <Badge className="bg-red-100 text-red-700">已驳回 {participantProgress.rejected}</Badge>
                  <span className="text-muted-foreground">该状态同步给发行方、持牌券商、律所和会计事务所后台。</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <section>
        <SectionTitle icon={BarChart3} title="持牌运营总览" />
        <Card className="border-slate-200 bg-slate-50/70">
          <CardContent className="p-4">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
              <div className="rounded-lg border bg-white p-4">
              <p className="text-sm text-muted-foreground">管理市值</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">${asset.aum.toLocaleString()}</p>
            </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm text-muted-foreground">投资者数量</p>
                <p className="mt-2 text-2xl font-bold text-gray-900">{asset.investorCount.toLocaleString()}</p>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm text-muted-foreground">白名单数量</p>
                <p className="mt-2 text-2xl font-bold text-gray-900">{operationalMetrics.whitelistCount.toLocaleString()}</p>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm text-muted-foreground">发行总量</p>
                <p className="mt-2 text-2xl font-bold text-gray-900">{asset.totalSupply}</p>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm text-muted-foreground">已认购数量</p>
                <p className="mt-2 text-2xl font-bold text-gray-900">{operationalMetrics.subscribedShares.toLocaleString()}</p>
              </div>
              <div className="rounded-lg border bg-white p-4">
              <p className="text-sm text-muted-foreground">待认购数</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">{operationalMetrics.pendingSubscriptionShares.toLocaleString()}</p>
            </div>
          </div>
          <div className="mt-4 rounded-lg border bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm text-muted-foreground">统一工作流状态</p>
                <p className="mt-1 text-lg font-semibold text-gray-900">{getWorkflowBadgeLabel(workflowState)}</p>
                <p className="mt-1 text-xs text-muted-foreground">{workflowState.latestStatusNote}</p>
              </div>
              <div className="grid min-w-[340px] gap-2 sm:grid-cols-2">
                {actionButtons.map((button) => (
                  <Button
                    key={`detail-${asset.id}-${button.key}`}
                    size="sm"
                    variant={button.enabled ? 'default' : 'outline'}
                    className={cn('h-auto min-h-10 flex-col items-start gap-1 px-3 py-2 text-left', getActionButtonClassName(button))}
                    disabled={!button.enabled}
                    onClick={() => handleWorkflowAction(button)}
                  >
                    <span className="flex items-center gap-2">
                      {button.key === 'review' && <Eye className="h-4 w-4" />}
                      {button.key === 'initial_approve' && <CheckCircle2 className="h-4 w-4" />}
                      {button.key === 'deployment' && <RefreshCw className="h-4 w-4" />}
                      {button.key === 'listing_approve' && <CheckCircle2 className="h-4 w-4" />}
                      {button.key === 'reject' && <XCircle className="h-4 w-4" />}
                      <span>{button.label}</span>
                    </span>
                    <span className="text-[11px] font-medium opacity-90">{button.stateLabel}</span>
                  </Button>
                ))}
              </div>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border bg-slate-50 p-3">
                <p className="text-xs text-muted-foreground">当前流程卡点</p>
                <p className="mt-2 text-sm font-semibold text-gray-900">{currentWorkflowBlocker}</p>
              </div>
              <div className="rounded-lg border bg-slate-50 p-3">
                <p className="text-xs text-muted-foreground">下一责任方</p>
                <p className="mt-2 text-sm font-semibold text-gray-900">{nextResponsibleParty}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      </section>

      <section>
        <SectionTitle icon={History} title="服务机构协作与任务动态" />
        <Card className="border-slate-200 bg-slate-50/70">
          <CardContent className="p-4">
            <div className="grid gap-4 lg:grid-cols-4">
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm text-muted-foreground">服务机构变更</p>
                <p className="mt-2 text-2xl font-bold text-gray-900">{collaborationSummary.changeLogs.length}</p>
                <p className="mt-1 text-xs text-gray-500">发行方发起的机构新增、移除、主机构调整</p>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm text-muted-foreground">协作通知</p>
                <p className="mt-2 text-2xl font-bold text-gray-900">{collaborationSummary.notificationSummary.total}</p>
                <p className="mt-1 text-xs text-gray-500">已同步给中介机构工作台的任务与机构调整通知</p>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm text-muted-foreground">未读通知</p>
                <p className="mt-2 text-2xl font-bold text-red-600">{collaborationSummary.notificationSummary.unread}</p>
                <p className="mt-1 text-xs text-gray-500">可用于判断对方是否尚未处理新任务</p>
              </div>
              <div className="rounded-lg border bg-white p-4">
                <p className="text-sm text-muted-foreground">待处理协作项</p>
                <p className="mt-2 text-2xl font-bold text-amber-600">{collaborationSummary.openProviderIssues + collaborationSummary.openWalletIssues}</p>
                <p className="mt-1 text-xs text-gray-500">参与方文件与钱包报备仍待审核/补正</p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              <div className="rounded-lg border bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-gray-900">最近服务机构变更</p>
                  <Badge variant="outline">{collaborationSummary.changeLogs.length} 条</Badge>
                </div>
                <div className="mt-3 space-y-2">
                  {collaborationSummary.changeLogs.length > 0 ? collaborationSummary.changeLogs.slice(0, 5).map((log) => (
                    <div key={log.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-gray-900">{log.providerName}</p>
                        {log.providerRoleLabel && <Badge variant="outline">{log.providerRoleLabel}</Badge>}
                        <Badge className="bg-slate-100 text-slate-700">
                          {log.action === 'added' ? '新增' : log.action === 'removed' ? '移除' : '角色主服务机构调整'}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-gray-500">{new Date(log.changedAt).toLocaleString('zh-CN', { hour12: false })} · {log.changedBy}</p>
                      <p className="mt-2 text-gray-700">{log.reason}</p>
                    </div>
                  )) : (
                    <div className="rounded-lg border border-dashed p-4 text-sm text-gray-500">当前资产暂无服务机构变更记录。</div>
                  )}
                </div>
              </div>

              <div className="rounded-lg border bg-white p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-gray-900">最近协作通知</p>
                  <div className="flex gap-2">
                    <Badge className="bg-amber-100 text-amber-700">任务 {collaborationSummary.notificationSummary.taskCount}</Badge>
                    <Badge className="bg-emerald-100 text-emerald-700">机构调整 {collaborationSummary.notificationSummary.providerChangeCount}</Badge>
                  </div>
                </div>
                <div className="mt-3 space-y-2">
                  {collaborationSummary.notificationSummary.latest.length > 0 ? collaborationSummary.notificationSummary.latest.map((item) => (
                    <div key={item.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-gray-900">{item.title}</p>
                        {!item.read && <Badge className="bg-red-100 text-red-700">未读</Badge>}
                        <Badge variant="outline">{item.kind === 'task' ? '执行任务' : '机构调整'}</Badge>
                      </div>
                      <p className="mt-1 text-gray-700">{item.message}</p>
                      <p className="mt-2 text-xs text-gray-500">{new Date(item.createdAt).toLocaleString('zh-CN', { hour12: false })}</p>
                    </div>
                  )) : (
                    <div className="rounded-lg border border-dashed p-4 text-sm text-gray-500">当前资产暂无新的协作通知。</div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-lg border bg-white p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold text-gray-900">任务操作留痕</p>
                <Badge variant="outline">{collaborationSummary.taskOperations.length} 条</Badge>
              </div>
              <div className="mt-3 space-y-2">
                {collaborationSummary.taskOperations.length > 0 ? collaborationSummary.taskOperations.slice(0, 6).map((item) => (
                  <div key={item.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-gray-900">{item.intermediaryName} · {item.taskType}</p>
                      <Badge className={getTaskOperationBadgeClass(item.operation)}>
                        {getTaskOperationLabel(item.operation)}
                      </Badge>
                    </div>
                    <p className="mt-1 text-gray-700">{item.detail}</p>
                    <p className="mt-2 text-xs text-gray-500">
                      {new Date(item.createdAt).toLocaleString('zh-CN', { hour12: false })} · {item.operator}
                      {item.dueDate ? ` · 截止 ${item.dueDate}` : ''}
                    </p>
                  </div>
                )) : (
                  <div className="rounded-lg border border-dashed p-4 text-sm text-gray-500">当前资产暂无任务操作记录。</div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {(asset.rejectReason || asset.issuerRejectReason) && (
        <Card className="border-red-200 bg-red-50/70">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <XCircle className="mt-0.5 h-5 w-5 text-red-600" />
              <div>
                <p className="font-semibold text-red-900">当前驳回/补正意见</p>
                <p className="mt-1 text-sm text-red-700">{asset.rejectReason || asset.issuerRejectReason}</p>
                <p className="mt-1 text-xs text-red-600">该意见会同步给对应资料提供方后台，资料方重新提交后状态回到待审核。</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <section>
        <SectionTitle icon={FileCheck2} title="按提交者身份逐个审核" />
        <div className="space-y-3">
          <SubmitterReviewCard
            title="发行方"
            subtitle={`${asset.issuer} · ${asset.issuerRegNo} · 授权签字人 ${asset.issuerAuthSignatory}`}
            status={asset.issuerSubmissionStatus}
            description="提交资产基础信息、发行资料、KYB材料、产品文件和链上部署信息。"
            rejectReason={asset.issuerRejectReason}
            submittedItems={[
              { label: '资产名称', value: asset.name },
              { label: '资产代码', value: asset.code },
              { label: '产品类型', value: asset.type },
              { label: '发行规模', value: `${asset.totalSupply} 份` },
              { label: '计价货币', value: asset.pricingCurrency || '-' },
              { label: '初始 NAV', value: asset.nav.toFixed(4) },
              { label: 'NAV 生效日期', value: asset.navDate },
              { label: '初始 NAV 报告', value: asset.initialNavReportName || '未上传' },
              { label: '最低投资', value: asset.minInvestment },
              { label: '风险等级', value: asset.riskLevel },
              { label: '锁定期', value: asset.lockPeriod },
              { label: '分红频率', value: asset.dividendFrequency },
              { label: '发行方KYB', value: asset.issuerKYB },
              { label: '授权签字人', value: asset.issuerAuthSignatory },
              { label: '部署链', value: asset.chains.join('、') },
              { label: '分链发行量', value: asset.specificFields?.chainAllocationSummary || '未配置' },
              { label: '合约数量', value: `${asset.contractAddresses.length} 个` },
              { label: '各角色主服务机构', value: asset.rolePrimaryProviderSummary || '未设置' },
              { label: '已上传合作协议', value: `${asset.serviceAgreementCount || 0} 份` },
            ]}
            documents={getIssuerReviewDocuments(asset)}
            onViewDocument={setPreviewDocument}
            onDownloadDocument={handleDownloadDocument}
            onApproveDocument={(doc) => onUpdateDocumentStatus(asset.id, doc, 'approved')}
            onRejectDocument={(doc) => onRequestRejectDocument(asset, doc)}
            onApprove={() => onUpdateSubmitterStatus(asset.id, 'issuer', 'approved')}
            onReject={() => onRequestRejectSubmitter(asset, 'issuer')}
          />

          {asset.intermediaryAssignments.map(assignment => (
            <SubmitterReviewCard
              key={`${assignment.type}-${assignment.institutionCode}`}
              title={intermediaryTypeLabel[assignment.type]}
              subtitle={`${assignment.institutionName} · ${assignment.institutionCode} · 联系人 ${assignment.contactPerson}`}
              status={getAssignmentReviewStatus(assignment)}
              description={assignment.serviceScope}
              rejectReason={assignment.rejectReason}
              submittedItems={[
                { label: '机构名称', value: assignment.institutionName },
                { label: '机构码', value: assignment.institutionCode },
                { label: '联系人', value: assignment.contactPerson },
                { label: '服务范围', value: assignment.serviceScope },
                { label: '合作协议', value: assignment.files.find(file => file.name.includes('合作协议') || file.name.includes('委托书'))?.fileName || '未上传' },
                { label: '协作状态', value: assignment.status === 'completed' ? '已完成' : assignment.status === 'in_progress' ? '进行中' : assignment.status === 'blocked' ? '阻塞' : '已指定' },
                { label: '必传文件', value: `${assignment.files.filter(file => file.required).length} 项` },
              ]}
              documents={getAssignmentReviewDocuments(asset, assignment)}
              onViewDocument={setPreviewDocument}
              onDownloadDocument={handleDownloadDocument}
              onApproveDocument={(doc) => onUpdateDocumentStatus(asset.id, doc, 'approved')}
              onRejectDocument={(doc) => onRequestRejectDocument(asset, doc)}
              extra={assignment.type === 'licensed_entity' ? (
                <div className="mt-3 rounded-lg border bg-white p-3">
                  <p className="mb-2 text-xs font-semibold text-gray-500">关联持牌券商铸造与钱包准备</p>
                  <div className="mb-3 flex flex-wrap gap-2">
                    <Badge className={mintStatusConfig[asset.mintStatus || 'pending_wallet_setup'].color}>
                      铸造状态：{mintStatusConfig[asset.mintStatus || 'pending_wallet_setup'].label}
                    </Badge>
                    {asset.mintedAt && <Badge variant="outline">完成时间：{asset.mintedAt}</Badge>}
                  </div>
                  <div className="space-y-2">
                    {asset.fundraisingWallets.length > 0 ? asset.fundraisingWallets.map(wallet => (
                      <div key={wallet.id} className="rounded-md bg-slate-50 p-3">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <span className="text-sm font-medium">{wallet.label || (wallet.role === 'main' ? '主募资钱包' : '副募资钱包')} · {wallet.chain} · {wallet.currency}</span>
                            <code className="mt-1 block break-all rounded bg-white px-2 py-1 text-xs">{wallet.address || '未维护钱包地址'}</code>
                          </div>
                          <Badge className={walletStatusConfig[wallet.status].color}>{walletStatusConfig[wallet.status].label}</Badge>
                        </div>
                        <div className="mt-2 grid gap-2 text-xs text-muted-foreground md:grid-cols-3">
                          <span>用途：{wallet.purpose}</span>
                          <span>报备文件：{wallet.approvalFile || '未上传'}</span>
                          <span>提交时间：{wallet.submittedAt || '-'}</span>
                          <span>当前启用：{wallet.isActive ? '是' : '否'}</span>
                        </div>
                      </div>
                    )) : <p className="text-xs text-muted-foreground">暂无钱包报备</p>}
                  </div>
                </div>
              ) : null}
              onApprove={() => onUpdateSubmitterStatus(asset.id, assignment.type, 'approved')}
              onReject={() => onRequestRejectSubmitter(asset, assignment.type)}
            />
          ))}
        </div>
      </section>

      <section>
        <SectionTitle icon={Shield} title="动态资料分组预览" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="border-blue-100 bg-blue-50/30">
            <CardContent className="p-4">
              <p className="text-sm font-semibold text-blue-900">发行方核心提交</p>
              <div className="mt-3 space-y-2 text-sm text-blue-900">
                <p>计价货币：{asset.pricingCurrency || '-'}</p>
                <p>初始 NAV：{asset.nav.toFixed(4)}</p>
                <p>NAV 日期：{asset.navDate}</p>
                <p>初始 NAV 报告：{asset.initialNavReportName || '未上传'}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-amber-100 bg-amber-50/30">
            <CardContent className="p-4">
              <p className="text-sm font-semibold text-amber-900">服务机构协作</p>
              <div className="mt-3 space-y-2 text-sm text-amber-900">
                <p>各角色主服务机构：{asset.rolePrimaryProviderSummary || '未设置'}</p>
                <p>合作协议：{asset.serviceAgreementCount || 0} 份已上传</p>
                <p>参与方数量：{asset.intermediaryAssignments.length} 家</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-emerald-100 bg-emerald-50/30">
            <CardContent className="p-4">
              <p className="text-sm font-semibold text-emerald-900">持牌运营材料</p>
              <div className="mt-3 space-y-2 text-sm text-emerald-900">
                <p>运营钱包总数：{asset.fundraisingWallets.length} 个</p>
                <p>已报备：{asset.fundraisingWallets.filter((wallet) => wallet.status === 'approved').length} 个</p>
                <p>待审核/补正：{asset.fundraisingWallets.filter((wallet) => wallet.status === 'pending' || wallet.status === 'rejected' || wallet.status === 'draft').length} 个</p>
                <p>代币铸造：{mintStatusConfig[asset.mintStatus || 'pending_wallet_setup'].label}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section>
        <SectionTitle icon={Layers} title="资产配置与披露依据" />
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <Card>
            <CardContent className="p-4">
              <p className="mb-3 text-sm font-semibold text-gray-900">发行方维护的资产配置</p>
              <div className="space-y-3">
                {isFieldVisible('assetAllocation') && assetAllocation.length > 0 ? assetAllocation.map((item) => (
                  <div key={`${asset.id}-${item.category}`} className="rounded-lg border bg-slate-50 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-900">{item.category}</p>
                        <p className="mt-1 text-xs text-gray-500">对应估值金额约 {(item.amount / 10000).toLocaleString()} 万</p>
                      </div>
                      <Badge className="bg-emerald-100 text-emerald-700">{item.percentage}%</Badge>
                    </div>
                    <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-200">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${item.percentage}%` }} />
                    </div>
                  </div>
                )) : (
                  <p className="rounded-lg bg-slate-50 p-3 text-sm text-muted-foreground">当前发行申请尚未维护资产配置明细。</p>
                )}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="mb-3 text-sm font-semibold text-gray-900">配置展示对应的支持文件</p>
              <div className="space-y-3">
                {disclosureCoverage.length > 0 ? disclosureCoverage.map((coverage) => (
                  <div key={`${asset.id}-${coverage.key}`} className="rounded-lg border bg-white p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{coverage.title}</p>
                        <p className="mt-1 text-xs leading-relaxed text-gray-500">{coverage.description}</p>
                      </div>
                      <Badge variant="outline">{coverage.supportingDocuments.length} 份</Badge>
                    </div>
                    <div className="mt-3 space-y-2">
                      {coverage.supportingDocuments.length > 0 ? coverage.supportingDocuments.map((document) => (
                        <div key={document.id} className="flex flex-col gap-2 rounded-md bg-slate-50 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-gray-900">{document.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{document.typeLabel} · {document.source} · {document.updatedAt}</p>
                          </div>
                          <Badge className={document.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : document.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}>
                            {document.status === 'approved' ? '已通过' : document.status === 'rejected' ? '已驳回' : '待审核'}
                          </Badge>
                        </div>
                      )) : (
                        <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-muted-foreground">当前分类下暂无支持文件。</p>
                      )}
                    </div>
                  </div>
                )) : (
                  <p className="rounded-lg bg-slate-50 p-3 text-sm text-muted-foreground">当前示例资产暂未沉淀披露映射，后续会统一按共享资产主数据收口。</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section>
        <SectionTitle icon={BarChart3} title="资产完整信息" />
        <Card className="mb-4 border-blue-200 bg-blue-50/40">
          <CardContent className="p-4">
            <div className="grid gap-3 md:grid-cols-4">
              <div>
                <p className="text-xs text-gray-500">当前版本</p>
                <p className="mt-1 text-lg font-semibold text-gray-900">v{updateHistory.length > 0 ? updateHistory.length + 1 : 1}.0</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">最近更新类型</p>
                <p className="mt-1 text-sm font-medium text-gray-900">{updateHistory[0]?.updateTypeLabel || '首发版本'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">最近确认结论</p>
                <p className="mt-1 text-sm font-medium text-gray-900">{updateHistory[0] ? productUpdateStatusConfig[updateHistory[0].status].label : '尚无历史更新'}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">最近变更字段数</p>
                <p className="mt-1 text-sm font-medium text-gray-900">{updateHistory[0]?.changes.length || 0} 项</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <div className="grid grid-cols-2 gap-4 rounded-lg bg-gray-50 p-4 md:grid-cols-4">
          <Field label="产品类型" value={asset.type} />
          <Field label="产品状态" value={<Badge className={statusConfig[asset.status].color}>{statusConfig[asset.status].label}</Badge>} />
          <Field label="当前NAV" value={<span>${asset.nav.toFixed(4)}</span>} />
          <Field label="NAV变动" value={<span className={asset.navChange.startsWith('-') ? 'text-red-600' : 'text-emerald-600'}>{asset.navChange}</span>} />
          <Field label="风险等级" value={asset.riskLevel} />
          <Field label="锁定期" value={asset.lockPeriod} />
          <Field label="分红频率" value={asset.dividendFrequency} />
          <Field label="提交时间" value={asset.submittedAt} />
          <Field label="创建时间" value={asset.createdAt} />
          <Field label="当前AUM" value={asset.aum > 0 ? `$${asset.aum.toLocaleString()}` : '-'} />
          <Field label="投资者数" value={asset.investorCount > 0 ? asset.investorCount.toLocaleString() : '-'} />
          {visibleAssetDetailFields.map((field) => (
            <Field key={`${asset.id}-${field.label}`} label={field.label} value={field.value} />
          ))}
        </div>
        <p className="mt-3 rounded-lg bg-gray-50 p-4 text-sm leading-relaxed text-gray-700">{asset.description}</p>
        {visibleSpecificFields.length > 0 && (
          <div className="mt-3 rounded-lg bg-gray-50 p-4">
            <p className="text-sm font-semibold text-gray-900">该资产类型专属参数</p>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {visibleSpecificFields.map((field) => (
                <div key={`${asset.id}-${field.id}`} className="rounded-lg border bg-white p-3">
                  <p className="text-xs text-gray-500">{field.label}</p>
                  <p className="mt-1 text-sm font-medium text-gray-900">{asset.specificFields?.[field.name]}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <section>
        <SectionTitle icon={Building2} title="发行方信息" />
        <div className="grid grid-cols-2 gap-4 rounded-lg bg-gray-50 p-4 md:grid-cols-4">
          <Field label="发行方名称" value={asset.issuer} />
          <Field label="KYB认证" value={asset.issuerKYB} />
          <Field label="注册编号" value={asset.issuerRegNo} />
          <Field label="授权签字人" value={asset.issuerAuthSignatory} />
        </div>
      </section>

      <section>
        <SectionTitle icon={Globe} title="链上部署与合约" />
        <div className="space-y-2">
          {asset.contractAddresses.map(contract => (
            <div key={`${contract.chain}-${contract.address}`} className="flex items-center justify-between rounded-lg bg-gray-50 p-3">
              <span className="flex items-center gap-2 text-sm font-medium"><Layers className="h-4 w-4 text-gray-400" />{contract.chain}</span>
              <code className="flex items-center gap-2 rounded bg-white px-2 py-1 text-xs"><Hash className="h-3 w-3 text-gray-400" />{contract.address}</code>
            </div>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle icon={History} title="历史更新台账" />
        {updateHistory.length > 0 ? (
          <div className="space-y-4">
            <Card className="border-emerald-200 bg-emerald-50/30">
              <CardContent className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-emerald-100 text-emerald-700">当前版本</Badge>
                  <Badge className={productUpdateTypeColors[updateHistory[0].updateType]}>{updateHistory[0].updateTypeLabel}</Badge>
                  <Badge className={productUpdateStatusConfig[updateHistory[0].status].color}>{productUpdateStatusConfig[updateHistory[0].status].label}</Badge>
                  <span className="text-xs text-gray-400">{updateHistory[0].submittedAt}</span>
                </div>
                <div className="mt-3 space-y-2">
                  {updateHistory[0].changes.map(change => (
                    <div key={`${updateHistory[0].id}-${change.field}`} className="rounded-lg bg-white p-3 text-sm">
                      <p className="font-medium text-gray-800">{change.fieldLabel}</p>
                      <p className="mt-1 text-gray-600">{change.oldValue} <ArrowRight className="mx-1 inline h-3.5 w-3.5" /> {change.newValue}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 rounded-lg bg-white px-3 py-2 text-sm text-gray-600">
                  <p>确认人：{updateHistory[0].reviewer || '发行方 / 历史记录未补齐'}</p>
                  <p>确认时间：{updateHistory[0].reviewedAt || '-'}</p>
                  <p>更新备注：{updateHistory[0].reviewNote || '当前仅保留历史更新记录，后续更新由发行方在发行方后台确认。'}</p>
                </div>
              </CardContent>
            </Card>

            <div>
              <h4 className="mb-2 text-sm font-semibold text-gray-500">历史版本</h4>
              <div className="space-y-3">
                {updateHistory.slice(1).length > 0 ? updateHistory.slice(1).map(update => (
                  <Card key={update.id}>
                    <CardContent className="p-4">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge className="bg-slate-100 text-slate-700">历史版本</Badge>
                            <Badge className={productUpdateTypeColors[update.updateType]}>{update.updateTypeLabel}</Badge>
                            <Badge className={productUpdateStatusConfig[update.status].color}>{productUpdateStatusConfig[update.status].label}</Badge>
                            <span className="text-xs text-gray-400">{update.submittedAt}</span>
                          </div>
                          <div className="mt-3 space-y-2">
                            {update.changes.map(change => (
                              <div key={`${update.id}-${change.field}`} className="rounded-lg bg-slate-50 p-3 text-sm">
                                <p className="font-medium text-gray-800">{change.fieldLabel}</p>
                                <p className="mt-1 text-gray-600">{change.oldValue} <ArrowRight className="mx-1 inline h-3.5 w-3.5" /> {change.newValue}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="shrink-0 rounded-lg bg-slate-50 px-3 py-2 text-sm text-gray-600">
                          <p>确认人：{update.reviewer || '发行方 / 历史记录未补齐'}</p>
                          <p>确认时间：{update.reviewedAt || '-'}</p>
                          <p>更新备注：{update.reviewNote || '当前仅保留历史更新记录，后续更新由发行方在发行方后台确认。'}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )) : (
                  <div className="rounded-lg border border-dashed p-4 text-sm text-gray-500">当前仅有 1 个已归档版本</div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-400">暂无历史更新记录</p>
        )}
      </section>

      <section>
        <SectionTitle icon={FileCheck2} title="指定中介机构与交付物" />
        <div className="space-y-3">
          {asset.intermediaryAssignments.length > 0 ? asset.intermediaryAssignments.map(item => (
            <Card key={`${item.type}-${item.institutionCode}`}>
              <CardContent className="p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{intermediaryTypeLabel[item.type]}</Badge>
                      <p className="font-semibold text-gray-900">{item.institutionName}</p>
                      <Badge className={item.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}>
                        {item.status === 'completed' ? '已完成' : item.status === 'in_progress' ? '进行中' : item.status === 'blocked' ? '阻塞' : '已指定'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      机构码 {item.institutionCode} · 联系人 {item.contactPerson} · {item.serviceScope}
                    </p>
                  </div>
                </div>
                <div className="mt-4 space-y-2">
                  {item.files.map(file => (
                    <div key={`${item.institutionCode}-${file.name}`} className="flex flex-col gap-2 rounded-lg border bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-blue-500" />
                        <div>
                          <p className="text-sm font-medium">
                            {file.name}
                            {file.required && <span className="ml-1 text-xs text-red-500">必需</span>}
                          </p>
                          <p className="text-xs text-muted-foreground">{file.fileName || '未上传'}{file.uploadedAt ? ` · ${file.uploadedAt}` : ''}</p>
                        </div>
                      </div>
                      <Badge className={fileStatusConfig[file.status].color}>{fileStatusConfig[file.status].label}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )) : (
            <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-400">暂无指定中介机构</p>
          )}
        </div>
      </section>

      <section>
        <SectionTitle icon={Wallet} title="持牌券商铸造与钱包审核" />
        <div className="space-y-3">
          {asset.fundraisingWallets.length > 0 ? asset.fundraisingWallets.map(wallet => (
            <Card key={wallet.id} className={cn(wallet.status === 'pending' && 'border-amber-200', wallet.status === 'approved' && 'border-emerald-200')}>
              <CardContent className="p-4">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{wallet.label || (wallet.role === 'main' ? '主募资钱包' : '副募资钱包')}</Badge>
                      <Badge className={walletStatusConfig[wallet.status].color}>{walletStatusConfig[wallet.status].label}</Badge>
                      {wallet.isActive && <Badge className="bg-blue-100 text-blue-700">当前使用</Badge>}
                      <span className="text-sm text-muted-foreground">{wallet.chain} · {wallet.currency}</span>
                    </div>
                    <code className="mt-3 block break-all rounded bg-slate-50 px-3 py-2 text-xs">{wallet.address || '持牌券商尚未维护钱包地址'}</code>
                    <p className="mt-2 text-sm text-gray-700">{wallet.purpose}</p>
                    <div className="mt-3 grid gap-2 text-xs text-muted-foreground md:grid-cols-3">
                      <span>地址校验：{isValidAddress(wallet.address) ? '通过' : '未通过'}</span>
                      <span>报备文件：{wallet.approvalFile || '未上传'}</span>
                      <span>提交时间：{wallet.submittedAt || '-'}</span>
                    </div>
                    {wallet.rejectReason && <p className="mt-2 text-xs text-red-600">驳回原因：{wallet.rejectReason}</p>}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {wallet.approvalFile && (
                      <Button size="sm" variant="outline" className="gap-1">
                        <Download className="h-3 w-3" />
                        查看文件
                      </Button>
                    )}
                    {wallet.status === 'pending' && (
                      <>
                        <Button size="sm" className="gap-1 bg-emerald-600 hover:bg-emerald-700" onClick={() => onUpdateWalletStatus(asset.id, wallet.id, 'approved')}>
                          <CheckCircle2 className="h-3 w-3" />
                          通过
                        </Button>
                        <Button size="sm" variant="destructive" className="gap-1" onClick={() => onUpdateWalletStatus(asset.id, wallet.id, 'rejected')}>
                          <XCircle className="h-3 w-3" />
                          驳回
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )) : (
            <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-400">暂无持牌券商钱包与铸造准备信息</p>
          )}
        </div>
      </section>

      {asset.status === 'pending_launch' && (
        <div className="border-t pt-4">
          <div className="flex gap-3">
          <Button
            className={cn(
              'flex-1',
              currentAdminPrimaryAction.key === 'initial_review' && review.canApproveAsset
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : '',
            )}
            variant={currentAdminPrimaryAction.key === 'initial_review' ? 'default' : 'outline'}
            disabled={!review.canApproveAsset}
            onClick={() => onApproveAsset(asset)}
          >
            <CheckCircle2 className="mr-2 h-4 w-4" />
            通过首发审核
          </Button>
          <Button variant="destructive" className="flex-1" onClick={() => onRejectAsset(asset)}>
            <XCircle className="mr-2 h-4 w-4" />
            驳回资产
          </Button>
          </div>
        </div>
      )}

      <Dialog open={!!previewDocument} onOpenChange={open => !open && setPreviewDocument(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {previewDocument?.name}
            </DialogTitle>
            <DialogDescription>管理员可在此查看文件摘要，并下载原始上传文件用于线下复核。</DialogDescription>
          </DialogHeader>
          {previewDocument && (
            <div className="space-y-4">
              <div className="grid gap-3 rounded-lg bg-slate-50 p-4 text-sm md:grid-cols-2">
                <Field label="文件名称" value={previewDocument.name} />
                <Field label="文件" value={previewDocument.fileName} />
                <Field label="文件信息" value={previewDocument.meta} />
                <Field label="文件状态" value={<Badge className={fileStatusConfig[previewDocument.status].color}>{fileStatusConfig[previewDocument.status].label}</Badge>} />
              </div>
              <div className="min-h-[260px] rounded-lg border bg-white p-5">
                <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-md border border-dashed bg-slate-50 text-center">
                  <FileText className="mb-3 h-10 w-10 text-slate-400" />
                  <p className="text-sm font-semibold text-gray-900">{previewDocument.fileName}</p>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-gray-600">
                    {getReviewDocumentPreviewSummary(previewDocument)}
                  </p>
                  {previewDocument.history && previewDocument.history.length > 0 && (
                    <div className="mt-4 w-full max-w-xl space-y-2 text-left">
                      <p className="text-xs font-semibold text-gray-500">历史更新记录</p>
                      {previewDocument.history.map((historyItem) => (
                        <div key={`${previewDocument.key}-${historyItem.version}`} className="rounded-md border bg-white px-3 py-2 text-xs text-gray-600">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-gray-900">{historyItem.version}</span>
                            <span>{historyItem.updatedAt}</span>
                          </div>
                          <p className="mt-1">{historyItem.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                    当前为演示预览，占位展示文件元信息。接入对象存储或文档服务后，这里可展示 PDF、图片或 Office 在线预览。
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPreviewDocument(null)}>关闭</Button>
                <Button className="gap-1" onClick={() => handleDownloadDocument(previewDocument)}>
                  <Download className="h-4 w-4" />
                  下载文件
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SubmitterReviewCard({
  title,
  subtitle,
  status,
  description,
  rejectReason,
  submittedItems,
  documents,
  extra,
  onViewDocument,
  onDownloadDocument,
  onApproveDocument,
  onRejectDocument,
  onApprove,
  onReject,
}: {
  title: string;
  subtitle: string;
  status: SubmitterReviewStatus;
  description: string;
  rejectReason?: string;
  submittedItems: Array<{ label: string; value: React.ReactNode }>;
  documents: ReviewDocument[];
  extra?: React.ReactNode;
  onViewDocument: (doc: ReviewDocument) => void;
  onDownloadDocument: (doc: ReviewDocument) => void;
  onApproveDocument: (doc: ReviewDocument) => void;
  onRejectDocument: (doc: ReviewDocument) => void;
  onApprove: () => void;
  onReject: () => void;
}) {
  const groupedDocuments = documents.reduce<Record<ReviewDocumentGroupKey, ReviewDocument[]>>((groups, document) => {
    const key = getReviewDocumentGroup(document);
    if (!groups[key]) groups[key] = [];
    groups[key].push(document);
    return groups;
  }, {
    issuer: [],
    law_firm: [],
    accounting_firm: [],
    licensed_entity: [],
    security_audit_firm: [],
    fund_secretary: [],
    other: [],
  });
  const visibleDocumentGroups = (Object.keys(groupedDocuments) as ReviewDocumentGroupKey[]).filter((key) => groupedDocuments[key].length > 0);
  const submitterStageLabel =
    status === 'approved'
      ? '已完成'
      : status === 'rejected'
        ? '待补正'
        : '当前步骤';

  return (
    <Card className={cn(
      status === 'approved' && 'border-emerald-200 bg-emerald-50/30',
      status === 'pending' && 'border-amber-200 bg-amber-50/20',
      status === 'rejected' && 'border-red-200 bg-red-50/20'
    )}>
      <CardContent className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{title}</Badge>
              <Badge className={submitterStatusConfig[status].color}>{submitterStatusConfig[status].label}</Badge>
            </div>
            <p className="mt-2 text-sm font-semibold text-gray-900">{subtitle}</p>
            <p className="mt-1 text-xs text-muted-foreground">{description}</p>
            {status === 'rejected' && rejectReason && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                <span className="font-semibold">驳回原因：</span>{rejectReason}
              </div>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-stretch gap-2">
            <Badge
              className={cn(
                'justify-center',
                status === 'approved'
                  ? 'bg-emerald-100 text-emerald-700'
                  : status === 'rejected'
                    ? 'bg-red-100 text-red-700'
                    : 'bg-amber-100 text-amber-700'
              )}
            >
              {submitterStageLabel}
            </Badge>
            <Button
              size="sm"
              className="gap-1 bg-emerald-600 hover:bg-emerald-700"
              onClick={onApprove}
              disabled={status === 'approved'}
            >
              <CheckCircle2 className="h-3 w-3" />
              通过该提交方
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="gap-1"
              onClick={onReject}
              disabled={status === 'rejected'}
            >
              <XCircle className="h-3 w-3" />
              驳回该提交方
            </Button>
          </div>
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="rounded-lg border bg-white p-3">
            <p className="mb-3 text-xs font-semibold text-gray-500">后台提交内容</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {submittedItems.map(item => (
                <div key={`${title}-${item.label}`} className="min-w-0">
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                  <div className="mt-1 break-words text-sm font-medium text-gray-900">{item.value}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-lg border bg-white p-3">
            <p className="mb-3 text-xs font-semibold text-gray-500">上传文件与附件</p>
            <div className="space-y-2">
              {documents.length > 0 ? visibleDocumentGroups.map((groupKey) => {
                const group = RWA_DOCUMENT_GROUP_META[groupKey];
                const items = groupedDocuments[groupKey];
                return (
                  <div key={`${title}-${groupKey}`} className="rounded-lg border border-gray-200 bg-white">
                    <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-3 py-2">
                      <p className="text-xs font-semibold text-gray-700">{group.title}</p>
                      <Badge className={group.badgeClassName}>{items.length} 份</Badge>
                    </div>
                    <div className="divide-y divide-gray-100">
                      {items.map((doc) => (
                        <div
                          key={`${title}-${doc.key}-${doc.fileName}`}
                          className={cn(
                            'flex items-center justify-between gap-3 p-3',
                            doc.status === 'approved' && 'bg-emerald-50/50',
                            doc.status === 'rejected' && 'bg-red-50/50',
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-gray-900">{doc.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{doc.fileName} · {doc.meta}</p>
                            {doc.status === 'rejected' && doc.rejectReason && (
                              <p className="mt-1 truncate text-xs text-red-600">驳回原因：{doc.rejectReason}</p>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <Badge className={fileStatusConfig[doc.status].color}>{fileStatusConfig[doc.status].label}</Badge>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 text-blue-600"
                              disabled={!isReviewDocumentAvailable(doc)}
                              onClick={() => onViewDocument(doc)}
                              title="查看文件"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 text-blue-600"
                              disabled={!isReviewDocumentAvailable(doc)}
                              onClick={() => onDownloadDocument(doc)}
                              title="下载文件"
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 text-emerald-600"
                              disabled={!isReviewDocumentAvailable(doc) || doc.status === 'approved'}
                              onClick={() => onApproveDocument(doc)}
                              title="通过文件"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 p-0 text-red-600"
                              disabled={!isReviewDocumentAvailable(doc) || doc.status === 'rejected'}
                              onClick={() => onRejectDocument(doc)}
                              title="驳回文件"
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              }) : (
                <p className="rounded-lg bg-slate-50 p-3 text-xs text-muted-foreground">暂无上传文件</p>
              )}
            </div>
          </div>
        </div>
        {extra}
      </CardContent>
    </Card>
  );
}

function DocumentRow({ doc, tone }: { doc: AssetDocument; tone: 'product' | 'issuer' }) {
  return (
    <div className="flex items-center justify-between rounded-md border p-3">
      <div className="flex items-center gap-2">
        <FileText className={cn('h-4 w-4', tone === 'product' ? 'text-emerald-500' : 'text-blue-500')} />
        <span className="text-sm">{doc.name}</span>
        <Badge variant="outline" className="text-xs">{doc.type}</Badge>
        <span className="text-xs text-gray-400">{doc.size}</span>
        {doc.date && <span className="flex items-center gap-1 text-xs text-gray-400"><Calendar className="h-3 w-3" />{doc.date}</span>}
      </div>
      <Button size="sm" variant="ghost" className="gap-1 text-blue-600">
        <Download className="h-3 w-3" />
        下载
      </Button>
    </div>
  );
}
