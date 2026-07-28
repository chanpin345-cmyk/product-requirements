'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Bell,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Download,
  Eye,
  ExternalLink,
  FileCheck2,
  FileCode2,
  FileUp,
  Landmark,
  Mail,
  MessageSquare,
  Plus,
  Save,
  ClipboardCheck,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  Scale,
  XCircle,
  ImagePlus,
  Upload,
  Pencil,
  ChevronDown,
  ArrowLeft,
  RefreshCw,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DocumentPreviewDialog } from '@/components/common/document-preview-dialog';
import {
  INITIAL_PROJECTS,
  buildDynamicProjects,
  isValidEvmAddress,
  LAUNCH_CONFIG,
  type LicensedWallet,
  type RwaProject,
  type WalletType,
  MINT_STATUS_CONFIG,
  ReadOnlyItem,
  shortAddress,
  STATUS_CONFIG,
  WALLET_TYPE_META,
} from '@/app/intermediary/operations/_licensed-broker-shared';
import { getRolePrimaryProviderSummaries, getStoredProducts, saveStoredProducts } from '@/lib/product-utils';
import { buildRwaAssetView } from '@/lib/rwa-asset-view';
import { INTERMEDIARY_UPLOAD_HELPER_TEXT } from '@/lib/intermediary-upload-rules';
import { cn } from '@/lib/utils';
import {
  getRwaWorkflowState,
  getStoredRwaWorkflowStates,
  getWorkflowBadgeLabel,
  upsertRwaWorkflowState,
  useRwaWorkflowStateSignal,
} from '@/lib/rwa-workflow-state';
import { upsertLicensedBrokerWalletPackage } from '@/lib/licensed-broker-wallets';
import {
  useAssetAttributeConfig,
  type IssuanceStepFieldConfig,
  type AssetTypeConfig,
} from '@/lib/asset-attribute-config';
import { toast } from 'sonner';
import {
  ASSIGNABLE_INTERMEDIARY_TYPES,
  getAllApprovedIntermediaries,
  INTERMEDIARY_TYPE_CONFIG,
  type AssignableIntermediaryType,
  type Intermediary,
} from '@/lib/intermediary-utils';
import { assignTaskAndNotify, updateProductServiceProviders } from '@/lib/issuer-service-provider-ops';
import { getStoredIssuerTaskAssignments, getAssignmentStatusLabel } from '@/lib/intermediary-task-assignments';
import { submitToSFCReview, simulateSFCReviewProcess, type SFCReviewRequest } from '@/lib/sfc-service';
import { getEnabledIssuanceTaskTemplates, applyIssuanceTemplateVariables } from '@/lib/issuance-task-template-config';

const BROKER_REVIEW_STATUS_STORAGE_KEY = 'starrysea_broker_review_status_map';

type BrokerWorkflowActionConfig = {
  key: 'broker_review' | 'sfc_submit' | 'listing_apply';
  label: string;
  enabled: boolean;
  active: boolean;
  tone: 'slate' | 'emerald' | 'blue' | 'amber';
  hint: string;
  stateLabel: string;
};

const WALLET_TASK_TYPES: WalletType[] = [
  'fundraising_primary',
  'reserve_issuer',
  'mint_receipt_broker',
  'operation_broker',
  'owner_issuer',
  'agent_broker',
];

function supportsPrimarySecondary(walletType: WalletType) {
  return walletType === 'fundraising_primary' || walletType === 'reserve_issuer';
}

function getWalletRoleLabel(wallet: LicensedWallet) {
  if (wallet.type === 'fundraising_primary') return wallet.isPrimary ? '主募资钱包' : '副募资钱包';
  if (wallet.type === 'reserve_issuer') return wallet.isPrimary ? '主备用金钱包' : '副备用金钱包';
  return wallet.isActive ? '当前使用' : '未启用';
}

function getNewWalletLabel(type: WalletType, existingWallets: LicensedWallet[]) {
  if (type === 'fundraising_primary') {
    return existingWallets.some((wallet) => wallet.isPrimary) ? '副募资钱包（项目方）' : '主募资钱包（项目方）';
  }
  if (type === 'reserve_issuer') {
    return existingWallets.some((wallet) => wallet.isPrimary) ? '副备用金钱包（项目方）' : '主备用金钱包（项目方）';
  }
  return WALLET_TYPE_META[type].label;
}

function readBrokerReviewStatusMap(assetId: string): Record<string, 'pending' | 'approved' | 'rejected'> {
  if (typeof window === 'undefined') return {};
  const stored = localStorage.getItem(BROKER_REVIEW_STATUS_STORAGE_KEY);
  if (!stored) return {};
  try {
    const parsed = JSON.parse(stored) as Record<string, Record<string, 'pending' | 'approved' | 'rejected'>>;
    return parsed[assetId] || {};
  } catch {
    return {};
  }
}

function writeBrokerReviewStatusMap(assetId: string, statusMap: Record<string, 'pending' | 'approved' | 'rejected' | 'uncompleted'>) {
  if (typeof window === 'undefined') return;
  const stored = localStorage.getItem(BROKER_REVIEW_STATUS_STORAGE_KEY);
  let parsed: Record<string, Record<string, 'pending' | 'approved' | 'rejected' | 'uncompleted'>> = {};
  if (stored) {
    try {
      parsed = JSON.parse(stored) as Record<string, Record<string, 'pending' | 'approved' | 'rejected' | 'uncompleted'>>;
    } catch {
      parsed = {};
    }
  }
  parsed[assetId] = statusMap;
  localStorage.setItem(BROKER_REVIEW_STATUS_STORAGE_KEY, JSON.stringify(parsed));
}

function getBrokerWorkflowStatusMeta(
  workflowState: ReturnType<typeof getRwaWorkflowState>,
  launchClassName: string,
  launchLabel: string,
  mintClassName: string,
  mintLabel: string,
) {
  if (workflowState.investorListingStatus === 'approved') {
    return {
      launch: { label: '已上线投资者门户', className: 'bg-emerald-100 text-emerald-700' },
      execution: { label: '已完成上线', className: 'bg-emerald-100 text-emerald-700' },
    };
  }

  if (workflowState.investorListingStatus === 'rejected') {
    return {
      launch: { label: '上线审核已驳回', className: 'bg-red-100 text-red-700' },
      execution: { label: '管理后台已拒绝上线', className: 'bg-red-100 text-red-700' },
    };
  }

  if (workflowState.investorListingStatus === 'pending_admin_review') {
    return {
      launch: { label: '待上线审核', className: 'bg-emerald-100 text-emerald-700' },
      execution: { label: '待后台审核上线', className: 'bg-emerald-100 text-emerald-700' },
    };
  }

  if (workflowState.investorListingStatus === 'ready_to_apply') {
    return {
      launch: { label: '待提交上线审核', className: 'bg-blue-100 text-blue-700' },
      execution: { label: '待提交管理后台上线审核', className: 'bg-blue-100 text-blue-700' },
    };
  }

  if (workflowState.issuerSubmissionStage === 'submitted_to_admin') {
    return {
      launch: { label: '待上线审核', className: 'bg-violet-100 text-violet-700' },
      execution: { label: '等待管理后台上线审核', className: 'bg-violet-100 text-violet-700' },
    };
  }

  if (workflowState.issuerSubmissionStage === 'submitted_to_broker') {
    return {
      launch: { label: '券商审核中', className: 'bg-indigo-100 text-indigo-700' },
      execution: { label: '待资料审核', className: 'bg-indigo-100 text-indigo-700' },
    };
  }

  return {
    launch: { label: launchLabel, className: launchClassName },
    execution: { label: mintLabel, className: mintClassName },
  };
}

export default function FundraisingWalletsPage() {
  type DialogReviewStatus = 'pending' | 'approved' | 'rejected' | 'uncompleted';
  type DialogReviewItem = {
    id: string;
    title: string;
    owner: string;
    category: string;
    summary: string;
    updatedAt: string;
    status: DialogReviewStatus;
    adminReviewStatus?: 'pending' | 'approved' | 'rejected';
    adminRejectReason?: string;
    fileName: string;
    description?: string;
    startAt?: string;
    dueAt?: string;
    completedAt?: string;
    fileMeta?: string;
    history: Array<{
      version: string;
      updatedAt: string;
      status: DialogReviewStatus;
      summary: string;
      isLatest: boolean;
    }>;
    source: 'project_review' | 'issuer_submission' | 'intermediary_submission';
    discloseToInvestor?: boolean;
  };

  const [projects, setProjects] = useState<RwaProject[]>(() => {
    if (typeof window !== 'undefined') return buildDynamicProjects();
    return INITIAL_PROJECTS;
  });
const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id || '');
const [savedAt, setSavedAt] = useState<string | null>(null);
const [showProjectReviewDialog, setShowProjectReviewDialog] = useState(false);
const [selectedReviewGroupKey, setSelectedReviewGroupKey] = useState<string | null>(null);
const [previewReviewItemId, setPreviewReviewItemId] = useState<string | null>(null);
const [rejectingReviewItem, setRejectingReviewItem] = useState<DialogReviewItem | null>(null);
const [rejectionReasonInput, setRejectionReasonInput] = useState('');
const [rejectionReasonError, setRejectionReasonError] = useState<string | null>(null);
const [extraReviewStatusMap, setExtraReviewStatusMap] = useState<Record<string, DialogReviewStatus>>({});
const [workflowVersion, setWorkflowVersion] = useState(0);
const [showRemindDialog, setShowRemindDialog] = useState(false);
const [remindingItem, setRemindingItem] = useState<DialogReviewItem | null>(null);
const [remindMethods, setRemindMethods] = useState<string[]>(['站内信']);
const [remindMessage, setRemindMessage] = useState('');
const [remindSent, setRemindSent] = useState<Record<string, boolean>>({});
const [discloseConfirmItem, setDiscloseConfirmItem] = useState<DialogReviewItem | null>(null);
const [discloseConfirmItems, setDiscloseConfirmItems] = useState<DialogReviewItem[]>([]);
const [discloseToInvestor, setDiscloseToInvestor] = useState(true);
  // 证监会审核弹框：是否通过 + 审核通过图片
  const [showSfcSubmitDialog, setShowSfcSubmitDialog] = useState(false);
  const [sfcReviewApproved, setSfcReviewApproved] = useState<'yes' | 'no' | ''>('');
  const [sfcReviewImage, setSfcReviewImage] = useState('');
  const sfcReviewImageInputRef = useRef<HTMLInputElement>(null);
  // 提交上线审核：确认弹框
  const [showListingSubmitDialog, setShowListingSubmitDialog] = useState(false);
  const [listingFormTab, setListingFormTab] = useState<'overview' | 'underlying' | 'token' | 'compliance'>('overview');
  const [listingWalletConnected, setListingWalletConnected] = useState(false);
  const [listingWalletAddress, setListingWalletAddress] = useState('');
  const [listingWalletMethod, setListingWalletMethod] = useState<'plugin' | 'walletconnect'>('plugin');
  const [listingWalletError, setListingWalletError] = useState<{ address: string; method: 'plugin' | 'walletconnect' } | null>(null);
  const [listingSubmitting, setListingSubmitting] = useState(false);
  const [showListingSignOverlay, setShowListingSignOverlay] = useState(false);
  const [overviewProviderTab, setOverviewProviderTab] = useState<string>('');
  const [listingFormData, setListingFormData] = useState<Record<string, string | string[]>>({});
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [listingSubmissionData, setListingSubmissionData] = useState<Record<string, string | string[]>>({});
  const { config: assetAttrConfig } = useAssetAttributeConfig();

  const listingConfigSteps = useMemo(() => {
    const steps = assetAttrConfig.steps;
    return {
      overview: steps.find((s) => s.id === 1),
      underlying: steps.find((s) => s.id === 2),
      token: steps.find((s) => s.id === 3),
      compliance: steps.find((s) => s.id === 4),
    };
  }, [assetAttrConfig.steps]);

  const listingAssetTypes = useMemo(
    () => assetAttrConfig.assetTypes.filter((t) => t.enabled),
    [assetAttrConfig.assetTypes],
  );

  const updateListingForm = (fieldId: string, value: string | string[]) => {
    setListingFormData((prev) => ({ ...prev, [fieldId]: value }));
  };

  const listingFormErrors = useMemo(() => {
    const errors: Record<string, string> = {};
    const allSteps = [listingConfigSteps.overview, listingConfigSteps.underlying, listingConfigSteps.token, listingConfigSteps.compliance];
    for (const step of allSteps) {
      if (!step) continue;
      for (const field of step.fields) {
        if (!field.enabled || !field.required) continue;
        const val = listingFormData[field.id];
        const isEmpty = val === undefined || val === '' || (Array.isArray(val) && val.length === 0);
        if (isEmpty) errors[field.id] = `请填写${field.label}`;
      }
    }
    return errors;
  }, [listingConfigSteps, listingFormData]);

  const listingFormValid = Object.keys(listingFormErrors).length === 0;
  const listingFormErrorCount = Object.keys(listingFormErrors).length;
  const [sfcAgentConnected, setSfcAgentConnected] = useState(false);
  const [sfcAgentAddress, setSfcAgentAddress] = useState('');
  const [sfcAgentMethod, setSfcAgentMethod] = useState<'plugin' | 'walletconnect'>('plugin');
  const [sfcSubmitting, setSfcSubmitting] = useState(false);
  // 券商指派中介机构 + 派发首发任务
  const [showAssignIntermediaryDialog, setShowAssignIntermediaryDialog] = useState(false);
  const [assignIntermediaryType, setAssignIntermediaryType] = useState<AssignableIntermediaryType>('law_firm');
  const [assignIntermediaryId, setAssignIntermediaryId] = useState('');
  const [assignTaskTemplateId, setAssignTaskTemplateId] = useState('');
  const [assignDueDate, setAssignDueDate] = useState('');
  const [expandedProviders, setExpandedProviders] = useState<Record<string, boolean>>({});
  const workflowSignal = useRwaWorkflowStateSignal();

  const selectedProject = projects.find(project => project.id === selectedProjectId) || projects[0];
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`starrysea_listing_submission_${selectedProject.assetId}`);
      setListingSubmissionData(raw ? JSON.parse(raw) : {});
    } catch {
      setListingSubmissionData({});
    }
  }, [selectedProject.assetId]);
  const walletPackageApprovalFile = selectedProject.walletPackageApprovalFile || selectedProject.wallets.find(wallet => wallet.approvalFile)?.approvalFile || '';
  const linkedProduct = getStoredProducts().find((product) => product.id === selectedProject.assetId);
  const linkedAssetView = useMemo(() => (linkedProduct ? buildRwaAssetView(linkedProduct) : null), [linkedProduct]);
  const reviewProviders = useMemo(
    () => linkedProduct?.serviceProviders?.length ? linkedProduct.serviceProviders : (linkedAssetView?.serviceProviders || []),
    [linkedAssetView?.serviceProviders, linkedProduct?.serviceProviders],
  );
void workflowVersion;
  const workflowState = getRwaWorkflowState(selectedProject.assetId, linkedProduct);
  const useApprovedReviewDefaultsForCurrentProject =
    selectedProject.assetId === '1' &&
    (workflowState.investorListingStatus === 'approved' ||
      workflowState.issuerSubmissionStage === 'admin_approved');

  useEffect(() => {
    const readyProject = projects.find((p) => p.assetId === '1') || projects[0];
    if (!readyProject) return;
    const existing = getStoredRwaWorkflowStates().find((item) => item.assetId === readyProject.assetId);
    if (existing) return;
    const product = getStoredProducts().find((entry) => entry.id === readyProject.assetId);
    upsertRwaWorkflowState(readyProject.assetId, {
      collaborationStatus: 'ready_for_broker_review',
      issuerSubmissionStage: 'submitted_to_broker',
      adminInitialReviewStatus: 'pending',
      tokenizationStatus: 'not_ready',
      investorListingStatus: 'not_ready',
      latestStatusNote: '发行方已提交持牌券商后台审核，可由持牌券商逐项审核资料并确认上线信息。',
      lastUpdatedBy: '系统',
    }, product);
    setWorkflowVersion((prev) => prev + 1);
  }, []);

  // 演示场景：标普500指数ETF（assetId='4'）被管理后台拒绝上线，券商可在此查看拒绝原因
  useEffect(() => {
    const demoProject = projects.find((p) => p.assetId === '4');
    if (!demoProject) return;
    const stored = getStoredRwaWorkflowStates().find((item) => item.assetId === '4');
    if (stored && stored.investorListingStatus === 'rejected') return;
    const product = getStoredProducts().find((entry) => entry.id === '4');
    upsertRwaWorkflowState('4', {
      collaborationStatus: 'broker_review_pending',
      issuerSubmissionStage: 'admin_rejected',
      adminInitialReviewStatus: 'rejected',
      tokenizationStatus: 'not_ready',
      investorListingStatus: 'rejected',
      latestStatusNote: '底层资产估值报告与最新审计报告存在数据差异，且代币化技术审计未完成。请券商协调律所与会计师事务所补正估值依据，并完成技术审计后再重新提交上线审核。',
      lastUpdatedBy: '管理后台',
    }, product);
    setWorkflowVersion((prev) => prev + 1);
  }, []);

  useEffect(() => {
    setExtraReviewStatusMap(readBrokerReviewStatusMap(selectedProject.assetId));
  }, [selectedProject.assetId]);

  useEffect(() => {
    writeBrokerReviewStatusMap(selectedProject.assetId, extraReviewStatusMap);
  }, [extraReviewStatusMap, selectedProject.assetId]);

  // 切换项目时，用已保存的产品资料回填"补全资产资料"表单
  void workflowSignal;
  const updateProject = (updater: (project: RwaProject) => RwaProject) => {
    setProjects(prev => prev.map(project => (project.id === selectedProject.id ? updater(project) : project)));
  };

  const issuerSubmissionItems = useMemo<DialogReviewItem[]>(() => {
    if (!linkedProduct) return [];
    const updatedAt = linkedProduct.updatedAt ? new Date(linkedProduct.updatedAt).toLocaleString('zh-CN') : '刚刚';
    const items: DialogReviewItem[] = [];

    if (linkedProduct.initialNavReport?.name) {
      const navId = `issuer-${linkedProduct.id}-nav-report`;
      const navStatus = extraReviewStatusMap[navId] || (useApprovedReviewDefaultsForCurrentProject ? 'approved' : 'pending');
      items.push({
        id: navId,
        title: '估值复核报告',
        owner: '发行方',
        category: '估值资料',
        summary: `会计事务所提交的估值复核报告：${linkedProduct.initialNavReport.name}`,
        description: '由发行方提交的估值复核报告，用于支持本项目上线审核的估值资料环节。',
        startAt: '2026-01-05',
        dueAt: '2026-04-30',
        completedAt: navStatus === 'approved' ? updatedAt : undefined,
        fileMeta: 'PDF 报告',
        updatedAt,
        status: navStatus,
        fileName: linkedProduct.initialNavReport.name,
        source: 'issuer_submission',
        history: [
          {
            version: 'v1.0',
            updatedAt,
            status: navStatus,
            summary: navStatus === 'approved' ? '持牌券商已复核通过。' : navStatus === 'rejected' ? '持牌券商已驳回，待发行方补正。' : '待持牌券商复核。',
            isLatest: true,
          },
        ],
      });
    }

    const assetAllocationItems: DialogReviewItem[] = (linkedAssetView?.underlyingAssetAllocation || []).map((allocation, index) => {
      const allocId = `issuer-${linkedProduct.id}-asset-allocation-${index}`;
      const allocStatus = extraReviewStatusMap[allocId] || (useApprovedReviewDefaultsForCurrentProject ? 'approved' : 'pending');
      const supportingFile = allocation.supportingFile;
      return {
        id: allocId,
        title: `资产配置：${allocation.category}`,
        owner: '发行方',
        category: '资产配置明细',
        summary: `底层资产配置：${allocation.category}，配置比例：${allocation.percentage}%${supportingFile ? `，支持文件：${supportingFile.name}` : ''}`,
        description: `发行方配置的底层资产明细，${allocation.category}占比${allocation.percentage}%，需上传对应的支持文件（如资产证明、估值报告等）。`,
        startAt: '2026-01-05',
        dueAt: '2026-04-30',
        completedAt: allocStatus === 'approved' ? updatedAt : undefined,
        fileMeta: supportingFile ? `文件 · ${supportingFile.name.split('.').pop()?.toUpperCase() || '未知'}` : '未上传支持文件',
        updatedAt,
        status: allocStatus,
        fileName: supportingFile ? supportingFile.name : `${allocation.category}_支持文件.pdf`,
        source: 'issuer_submission',
        history: [
          {
            version: 'v1.0',
            updatedAt,
            status: allocStatus,
            summary: allocStatus === 'approved' ? '持牌券商已复核通过。' : allocStatus === 'rejected' ? '持牌券商已驳回，待发行方补正。' : '待持牌券商复核。',
            isLatest: true,
          },
        ],
      };
    });

    return [...items, ...assetAllocationItems];
  }, [extraReviewStatusMap, linkedProduct, useApprovedReviewDefaultsForCurrentProject]);

  const intermediarySubmissionItems = useMemo<DialogReviewItem[]>(() => {
    const providers = reviewProviders;
    const updatedAt = linkedProduct?.updatedAt ? new Date(linkedProduct.updatedAt).toLocaleString('zh-CN') : '刚刚';
    return providers.flatMap((provider, index) => {
      const agreementId = `intermediary-${provider.id}-agreement-${index}`;
      const agreementStatus = extraReviewStatusMap[agreementId] || (useApprovedReviewDefaultsForCurrentProject ? 'approved' : 'pending');
      const agreementName =
        'agreement' in provider
          ? provider.agreement?.name
          : ('agreementName' in provider ? provider.agreementName : undefined);
      const items: DialogReviewItem[] = [];
      if (agreementName) {
        items.push({
          id: agreementId,
          title: `${provider.name} 合作协议`,
          owner: provider.name,
          category: '合作协议',
          summary: `已上传合作协议：${agreementName}`,
          description: `${provider.name} 提供的合作协议，用于在首发任务中明确各方权责、保密义务与服务边界。`,
          startAt: '2026-01-05',
          dueAt: '2026-04-30',
          completedAt: agreementStatus === 'approved' ? updatedAt : undefined,
          fileMeta: 'PDF 协议',
          updatedAt,
          status: agreementStatus,
          fileName: agreementName,
          source: 'intermediary_submission',
          history: [
            {
              version: 'v1.0',
              updatedAt,
              status: agreementStatus,
              summary: agreementStatus === 'approved' ? '持牌券商已复核通过。' : agreementStatus === 'rejected' ? '持牌券商已驳回，待机构补正。' : '待持牌券商复核。',
              isLatest: true,
            },
          ],
        });
      }
      return items;
    });
  }, [extraReviewStatusMap, linkedProduct, reviewProviders, useApprovedReviewDefaultsForCurrentProject]);

const projectDialogReviewItems = useMemo<DialogReviewItem[]>(() => {
const nativeItems = (selectedProject.reviewItems || [])
.map((item) => {
        const status = extraReviewStatusMap[item.id] || (useApprovedReviewDefaultsForCurrentProject && item.status === 'pending' ? 'approved' : item.status);
        return {
          ...item,
          status,
          description: item.summary || `由${item.owner}提交的${item.title}，用于支持本项目上线审核的对应环节。`,
          startAt: item.updatedAt,
          dueAt: '2026-04-30',
          completedAt: status === 'approved' ? item.updatedAt : undefined,
          fileMeta: item.fileName?.split('.').pop()?.toUpperCase() || 'FILE',
          history: item.history.map((historyItem, index) => (
            index === item.history.length - 1
              ? {
                  ...historyItem,
                  status,
                  summary:
                    status === 'approved'
                        ? '持牌券商已复核通过。'
                      : status === 'rejected'
                        ? '持牌券商已驳回，待资料提供方补正。'
                        : '待持牌券商复核。',
                }
              : historyItem
          )),
          source: 'project_review' as const,
        };
});
const walletOwner = '持牌券商';
const walletUpdatedAt = selectedProject.wallets[0]?.updatedAt || '刚刚';
const walletPackageStatus = extraReviewStatusMap[`${selectedProject.id}-wallet-package`] || (useApprovedReviewDefaultsForCurrentProject ? 'approved' : 'pending');
const walletPackageItem: DialogReviewItem = {
id: `${selectedProject.id}-wallet-package`,
title: '首发钱包配置 6 类钱包资料包',
owner: walletOwner,
category: '钱包与权限资料',
summary: `由持牌券商在首发任务中一次性提交。共用审批/报备文件：${walletPackageApprovalFile || '待在任务中心上传'}；包含钱包/权限项：${selectedProject.wallets.map((wallet) => wallet.label).join('、')}。`,
description: '由持牌券商在首发任务中一次性提交 6 类钱包资料包，用于完成钱包地址、签名策略、权限分配及链上操作授权的统一报备。',
startAt: '2026-01-10',
dueAt: '2026-04-30',
completedAt: walletPackageStatus === 'approved' ? walletUpdatedAt : undefined,
fileMeta: 'PDF 资料包',
updatedAt: walletUpdatedAt,
status: walletPackageStatus,
fileName: walletPackageApprovalFile || `${selectedProject.assetCode}_首发钱包资料包.pdf`,
source: 'intermediary_submission',
history: [
{ version: 'v1.0', updatedAt: walletUpdatedAt, status: walletPackageStatus, summary: walletPackageStatus === 'approved' ? '持牌券商钱包资料包已复核通过。' : walletPackageStatus === 'rejected' ? '钱包资料包已驳回，待持牌券商补正。' : '待持牌券商提交或复核。', isLatest: true },
],
};
const walletItems: DialogReviewItem[] = selectedProject.wallets.map((wallet) => {
const status = extraReviewStatusMap[`${selectedProject.id}-${wallet.id}-review`] || (useApprovedReviewDefaultsForCurrentProject ? 'approved' : wallet.status === 'approved' ? 'approved' : wallet.status === 'rejected' ? 'rejected' : 'pending');
return {
id: `${selectedProject.id}-${wallet.id}-review`,
title: wallet.label,
owner: walletOwner,
category: WALLET_TYPE_META[wallet.type].label,
summary: `地址：${wallet.address || '未维护'}；链：${wallet.chain}；资产/币种：${wallet.currency}；用途：${wallet.purpose || '-'}。`,
description: `${wallet.label} 用于 ${wallet.purpose || '对应业务环节'}，链：${wallet.chain}，币种：${wallet.currency}，由持牌券商按首发任务要求提交地址确认与签名授权。`,
startAt: '2026-01-10',
dueAt: '2026-04-30',
completedAt: status === 'approved' ? wallet.updatedAt : undefined,
fileMeta: '地址确认资料',
updatedAt: wallet.updatedAt,
status,
fileName: wallet.approvalFile || walletPackageApprovalFile || `${wallet.label}_地址确认资料.pdf`,
source: 'intermediary_submission' as const,
history: [
{ version: 'v1.0', updatedAt: wallet.updatedAt, status, summary: status === 'approved' ? '钱包信息已复核通过。' : status === 'rejected' ? '钱包信息已驳回，待持牌券商补正。' : '待持牌券商复核钱包信息。', isLatest: true },
],
};
});
const brokerGeneralFileStatus = extraReviewStatusMap[`${selectedProject.id}-broker-general-files`] || 'pending';
const brokerGeneralFileItem: DialogReviewItem = {
id: `${selectedProject.id}-broker-general-files`,
title: '首发任务常规文件资料',
owner: walletOwner,
category: '任务补充资料',
summary: '持牌券商在首发任务中上传的常规文件资料，用于补充说明钱包维护依据、内部审批记录、链上操作授权与任务执行留痕。',
description: '持牌券商在首发任务中上传的常规文件资料，用于补充说明钱包维护依据、内部审批记录、链上操作授权与任务执行留痕。',
startAt: '2026-01-10',
dueAt: '2026-04-30',
completedAt: brokerGeneralFileStatus === 'approved' ? walletUpdatedAt : undefined,
fileMeta: 'ZIP 压缩包',
updatedAt: walletUpdatedAt,
status: brokerGeneralFileStatus,
fileName: `${selectedProject.assetCode}_首发任务补充资料.zip`,
source: 'intermediary_submission',
history: [
{ version: 'v1.0', updatedAt: walletUpdatedAt, status: brokerGeneralFileStatus, summary: brokerGeneralFileStatus === 'approved' ? '首发任务常规文件资料已复核通过。' : brokerGeneralFileStatus === 'rejected' ? '常规文件资料已驳回，待持牌券商补正。' : '待持牌券商复核常规文件资料。', isLatest: true },
],
};
const adminRejectedDemoItems: DialogReviewItem[] = selectedProject.assetId === '6' ? [
{
id: `${selectedProject.id}-admin-rejected-nav-update`,
title: 'Q2 基金净值更新报告',
owner: '基金秘书',
category: '运营披露',
summary: 'Q2 基金净值更新至 105.68 元，年化收益率 8.25%，含审计机构确认函。',
description: '基金秘书提交的 Q2 基金净值更新报告，包含净值计算表、审计确认函、估值依据说明。',
startAt: '2026-07-01',
dueAt: '2026-07-15',
completedAt: '2026-07-10',
fileMeta: 'PDF 报告',
updatedAt: '2026-07-10',
status: 'approved',
adminReviewStatus: 'rejected',
adminRejectReason: '管理后台后置审核认为审计确认函缺少签字页，已驳回要求补充完整签字页后重新提交。',
fileName: `${selectedProject.assetCode}_Q2_Nav_Report.pdf`,
source: 'intermediary_submission',
history: [
{ version: 'v1.0', updatedAt: '2026-07-10', status: 'approved', summary: '持牌券商已审核通过，变更内容已在投资者门户展示。', isLatest: true },
{ version: 'v0.9', updatedAt: '2026-07-08', status: 'pending', summary: '基金秘书提交更新报告，等待持牌券商审核。', isLatest: false },
],
},
{
id: `${selectedProject.id}-admin-rejected-audit-update`,
title: '中期审计报告补充版',
owner: '会计师事务所',
category: '审计资料',
summary: '2026 年度中期审计报告补充版，修正了关联方交易披露部分。',
description: '会计师事务所提交的中期审计报告补充版，针对管理后台前置审核指出的关联方交易披露不完整问题进行补充。',
startAt: '2026-07-05',
dueAt: '2026-07-20',
completedAt: '2026-07-12',
fileMeta: 'PDF 报告',
updatedAt: '2026-07-12',
status: 'approved',
adminReviewStatus: 'rejected',
adminRejectReason: '管理后台后置审核认为仍有两项关联方交易未披露（关联方A和关联方B的交易明细），已驳回要求进一步补充完整披露内容。',
fileName: `${selectedProject.assetCode}_2026_Mid_Audit_Supplement.pdf`,
source: 'intermediary_submission',
history: [
{ version: 'v2.0', updatedAt: '2026-07-12', status: 'approved', summary: '持牌券商已审核通过，变更内容已在投资者门户展示。', isLatest: true },
{ version: 'v1.0', updatedAt: '2026-07-05', status: 'approved', summary: '持牌券商已审核通过，管理后台前置审核要求补充关联方交易披露。', isLatest: false },
],
},
{
id: `${selectedProject.id}-admin-rejected-legal-update`,
title: '法律意见书更新版',
owner: '律师事务所',
category: '法律意见',
summary: '法律意见书更新版，补充了最新监管政策合规说明。',
description: '律师事务所提交的法律意见书更新版，针对最新发布的监管政策进行合规性说明补充。',
startAt: '2026-07-08',
dueAt: '2026-07-22',
completedAt: '2026-07-14',
fileMeta: 'PDF 意见书',
updatedAt: '2026-07-14',
status: 'approved',
adminReviewStatus: 'rejected',
adminRejectReason: '管理后台后置审核认为政策引用不完整，缺少《数字资产交易细则（2026年修订）》和《跨境合规指引第3号》两项最新发布的监管细则引用，已驳回要求补充。',
fileName: `${selectedProject.assetCode}_Legal_Opinion_Update.pdf`,
source: 'intermediary_submission',
history: [
{ version: 'v1.1', updatedAt: '2026-07-14', status: 'approved', summary: '持牌券商已审核通过，变更内容已在投资者门户展示。', isLatest: true },
{ version: 'v1.0', updatedAt: '2026-07-08', status: 'pending', summary: '律师事务所提交更新版法律意见书，等待持牌券商审核。', isLatest: false },
],
},
{
id: `${selectedProject.id}-uncompleted-q3-nav`,
title: 'Q3 基金净值更新报告',
owner: '基金秘书',
category: '运营披露',
summary: 'Q3 基金净值更新任务，需提交净值计算表和审计确认函。',
description: '基金秘书需提交 Q3 基金净值更新报告，包含净值计算表、审计确认函、估值依据说明。当前任务尚未开始处理。',
startAt: '2026-07-20',
dueAt: '2026-08-05',
fileMeta: '',
updatedAt: '2026-07-15',
status: 'uncompleted',
fileName: '',
source: 'intermediary_submission',
history: [],
},
{
id: `${selectedProject.id}-uncompleted-q3-audit`,
title: 'Q3 财务审计报告',
owner: '会计师事务所',
category: '审计资料',
summary: '2026 年度 Q3 财务审计报告，需完成底层资产抽样核验。',
description: '会计师事务所需提交 Q3 财务审计报告，包含财务报表、底层资产抽样核验、关联方交易披露。当前任务尚未开始处理。',
startAt: '2026-07-25',
dueAt: '2026-08-10',
fileMeta: '',
updatedAt: '2026-07-18',
status: 'uncompleted',
fileName: '',
source: 'intermediary_submission',
history: [],
},
{
id: `${selectedProject.id}-uncompleted-compliance-update`,
title: '季度合规报告',
owner: '律师事务所',
category: '法律意见',
summary: '季度合规报告，需确认基金运作符合最新监管要求。',
description: '律师事务所需提交季度合规报告，确认基金运作符合最新监管要求，包含合规检查清单、风险评估说明。当前任务尚未开始处理。',
startAt: '2026-07-28',
dueAt: '2026-08-12',
fileMeta: '',
updatedAt: '2026-07-20',
status: 'uncompleted',
fileName: '',
source: 'intermediary_submission',
history: [],
},
] : [];
return [...issuerSubmissionItems, ...intermediarySubmissionItems, walletPackageItem, brokerGeneralFileItem, ...nativeItems, ...adminRejectedDemoItems];
}, [extraReviewStatusMap, issuerSubmissionItems, intermediarySubmissionItems, selectedProject.assetCode, selectedProject.id, selectedProject.reviewItems, selectedProject.wallets, useApprovedReviewDefaultsForCurrentProject, walletPackageApprovalFile]);

  const intermediaryReviewGroups = useMemo(() => {
    const issuerNames = new Set<string>(['发行方']);
    if (linkedProduct?.issuerName) issuerNames.add(linkedProduct.issuerName);
    if (selectedProject.issuer) issuerNames.add(selectedProject.issuer);

    const groups = new Map<string, DialogReviewItem[]>();
    projectDialogReviewItems.forEach((item) => {
      if (issuerNames.has(item.owner)) return;
      if (!groups.has(item.owner)) groups.set(item.owner, []);
      groups.get(item.owner)!.push(item);
    });

    const providerOrder = reviewProviders.map((provider) => provider.name);
    const sortedOwners = Array.from(groups.keys()).sort((a, b) => {
      const aIndex = providerOrder.indexOf(a);
      const bIndex = providerOrder.indexOf(b);
      if (aIndex >= 0 && bIndex >= 0) return aIndex - bIndex;
      if (aIndex >= 0) return -1;
      if (bIndex >= 0) return 1;
      return a.localeCompare(b, 'zh-CN');
    });

    return sortedOwners.map((owner) => ({ owner, items: groups.get(owner) || [] }));
  }, [linkedProduct?.issuerName, projectDialogReviewItems, reviewProviders, selectedProject.issuer]);

const institutionReviewGroups = useMemo(() => {
    const issuerAliases = new Set<string>(['发行方']);
    if (linkedProduct?.issuerName) issuerAliases.add(linkedProduct.issuerName);
    if (selectedProject.issuer) issuerAliases.add(selectedProject.issuer);

    const providerMeta = new Map(
      reviewProviders.map((provider) => [
        provider.name,
        {
          displayName: provider.name,
          tag:
            provider.type === 'licensed_entity'
              ? '持牌券商'
              : provider.type === 'law_firm'
                ? '律师事务所'
                : provider.type === 'accounting_firm'
                  ? '会计师事务所'
                  : provider.type === 'fund_secretary'
                    ? '基金秘书'
                    : provider.type,
        },
      ]),
    );

    const groups = new Map<string, { title: string; tag: string; items: DialogReviewItem[] }>();
    projectDialogReviewItems.forEach((item) => {
      const isIssuer = issuerAliases.has(item.owner);
      const providerInfo = providerMeta.get(item.owner);
      const groupKey = isIssuer ? 'issuer' : item.owner;
      const groupTitle = isIssuer ? (linkedProduct?.issuerName || selectedProject.issuer || '发行方') : item.owner;
      const groupTag = isIssuer
        ? '发行方'
        : item.owner === '持牌券商'
          ? '持牌券商'
          : providerInfo?.tag
            ? providerInfo.tag
            : item.owner.includes('会计')
              ? '会计师事务所'
              : item.owner.includes('律师')
                ? '律师事务所'
                : item.owner.includes('秘书')
                  ? '基金秘书'
                  : item.owner.includes('审计')
                    ? '技术审计'
                    : '参与机构';
      const existing = groups.get(groupKey) || {
        title: groupTitle,
        tag: groupTag,
        items: [],
      };
      existing.items.push(item);
      groups.set(groupKey, existing);
    });

    const providerOrder = [
      'issuer',
      ...(reviewProviders.map((provider) => provider.name)),
    ];

    const result = Array.from(groups.entries())
      .sort(([a], [b]) => {
        const aIndex = providerOrder.indexOf(a);
        const bIndex = providerOrder.indexOf(b);
        if (aIndex >= 0 && bIndex >= 0) return aIndex - bIndex;
        if (aIndex >= 0) return -1;
        if (bIndex >= 0) return 1;
        return a.localeCompare(b, 'zh-CN');
      })
      .map(([, value]) => value);

    const demoRoleSpecs: { tag: string; providerName: string; items: DialogReviewItem[] }[] = [];
    const existingTags = new Set(result.map((g) => g.tag));
    const demoDefinitions: { tag: string; providerName: string; title: string; desc: string; fileName: string }[] = [
      { tag: '律师事务所', providerName: '金杜律师事务所（香港）', title: '法律意见书与销售辖区合规报告', desc: '律师事务所出具的资产合规法律意见书，包含底层资产权属确认、销售辖区限制清单、风险披露条款审阅意见，确认资产发行符合香港证券法及目标销售辖区监管要求。', fileName: 'GBLW-2026_法律意见书_金杜.pdf' },
      { tag: '会计师事务所', providerName: '德勤·关黄陈方会计师行', title: '初始审计报告与估值复核报告', desc: '会计师事务所对底层资产财务状况进行审计，出具初始审计报告与估值复核报告，核实资产规模、应收账款真实性及资产配置比例。', fileName: 'GBLW-2026_审计报告_德勤.pdf' },
      { tag: '基金秘书', providerName: '时富金融服务有限公司', title: '董事会纪要与NAV维护机制说明', desc: '基金秘书负责董事会/投决会纪要、法定申报计划、NAV维护机制说明及年化收益披露口径，确保基金治理与信息披露合规。', fileName: 'GBLW-2026_基金秘书文件_时富.pdf' },
      { tag: '合约技术服务', providerName: 'Starrysea Labs 合约技术团队', title: '智能合约开发方案与部署记录', desc: '合约技术服务机构提交智能合约开发方案、合约部署与初始化记录、合约升级与维护说明，涵盖代币合约、权限管理合约及资金流向合约。', fileName: 'GBLW-2026_合约技术方案_Starrysea.pdf' },
      { tag: '安全审计机构', providerName: 'CertiK 安全审计', title: '智能合约安全审计报告', desc: '安全审计机构对智能合约进行代码审计，出具审计报告与漏洞复测报告、权限配置检查清单，确认合约无高危漏洞、权限配置合理。', fileName: 'GBLW-2026_安全审计报告_CertiK.pdf' },
      { tag: '评级机构', providerName: '中诚信国际评级', title: '资产信用评级报告与风险等级评估', desc: '评级机构对底层资产及 RWA 代币进行信用评级，出具初始评级报告与跟踪评级说明，包含信用等级、风险评分、评级展望与主要风险因素分析。', fileName: 'GBLW-2026_信用评级报告_中诚信.pdf' },
      { tag: '评估机构', providerName: '戴德梁行估值顾问', title: '底层资产估值报告与估值方法说明', desc: '评估机构对底层资产进行独立估值，出具估值报告与估值方法说明，包含市场法/收益法/成本法估值过程、关键假设、估值结论与敏感性分析。', fileName: 'GBLW-2026_资产估值报告_戴德梁行.pdf' },
    ];
    for (const def of demoDefinitions) {
      if (existingTags.has(def.tag)) continue;
      const extraItems: { id: string; title: string; desc: string; fileName: string }[] = def.tag === '合约技术服务' ? [
        { id: `demo-合约技术服务-file`, title: '合约源代码与部署记录文件包', desc: '合约技术服务机构上传的合约源代码压缩包、部署脚本、初始化参数配置文件及部署交易记录，包含代币合约、权限管理合约、资金流向合约、白名单合约与预言机喂价合约的完整源码与 ABI。', fileName: 'GBLW-2026_合约源码与部署记录_Starrysea.zip' },
        { id: `demo-合约技术服务-contract`, title: '已部署合约信息登记表（链上地址与权限配置）', desc: '合约技术服务机构录入的已部署合约信息，包含5个合约的链上地址、部署交易哈希、合约标准、版本号、权限配置与用途说明，用于链上资产核验与权限管理。', fileName: 'GBLW-2026_合约信息登记表_Starrysea.xlsx' },
        { id: `demo-合约技术服务-token-entry`, title: '录入代币合约信息（代币名称、符号、精度、供应量）', desc: '合约技术服务机构根据持牌券商提供的代币参数录入的 RWA 代币合约信息，包含代币名称、代币符号、精度、供应量、合约地址、所在链及合约 ABI，已提交审核并同步至合约工作台。', fileName: 'GBLW-2026_代币合约信息录入_Starrysea.json' },
      ] : [];
      const allDefs = [
        { id: `demo-${def.tag}`, title: def.title, desc: def.desc, fileName: def.fileName },
        ...extraItems,
      ];
      demoRoleSpecs.push({
        tag: def.tag,
        providerName: def.providerName,
        items: allDefs.map((d) => ({
          id: d.id,
          title: d.title,
          owner: def.providerName,
          submittedAt: '2026-06-16 10:30',
          updatedAt: '2026-06-16 10:30',
          category: def.tag,
          description: d.desc,
          summary: d.desc,
          fileName: d.fileName,
          status: 'pending',
          adminReviewStatus: 'pending',
          history: [
            { version: 1, uploadedAt: '2026-06-16 10:30', uploadedBy: def.providerName, note: `${def.tag}首次提交${d.title}`, previewUrl: '/documents/sample-asset-document.pdf' },
          ],
        } as DialogReviewItem)),
      });
    }
    const demoGroups = demoRoleSpecs.map((spec) => ({ title: spec.providerName, tag: spec.tag, items: spec.items }));
    return [...result, ...demoGroups];
}, [linkedProduct?.issuerName, projectDialogReviewItems, reviewProviders, selectedProject.issuer]);

const activeInstitutionReviewGroup = useMemo(() => {
  if (institutionReviewGroups.length === 0) return null;
  return institutionReviewGroups.find((group) => group.title === selectedReviewGroupKey) || institutionReviewGroups[0];
}, [institutionReviewGroups, selectedReviewGroupKey]);

useEffect(() => {
  if (institutionReviewGroups.length === 0) {
    if (selectedReviewGroupKey !== null) setSelectedReviewGroupKey(null);
    return;
  }
  if (!selectedReviewGroupKey || !institutionReviewGroups.some((group) => group.title === selectedReviewGroupKey)) {
    // 优先选择有管理后台驳回项目的组，其次选择有待审核项目的组
    const adminRejectedGroup = institutionReviewGroups.find((group) => group.items.some((item) => item.adminReviewStatus === 'rejected'));
    const pendingGroup = institutionReviewGroups.find((group) => group.items.some((item) => item.status === 'pending'));
    setSelectedReviewGroupKey(adminRejectedGroup?.title || pendingGroup?.title || institutionReviewGroups[0].title);
  }
}, [institutionReviewGroups, selectedReviewGroupKey]);

const dialogPreviewReviewItem = useMemo(
    () => {
      const fromProject = projectDialogReviewItems.find((item) => item.id === previewReviewItemId);
      if (fromProject) return fromProject;
      for (const group of institutionReviewGroups) {
        const found = group.items.find((item) => item.id === previewReviewItemId);
        if (found) return found;
      }
      return null;
    },
    [previewReviewItemId, projectDialogReviewItems, institutionReviewGroups],
  );

  const renderDialogReviewItem = (item: DialogReviewItem) => {
    const isAdminRejected = item.adminReviewStatus === 'rejected';
    const isUncompleted = item.status === 'uncompleted';
    const displayStatus = isAdminRejected ? '待重审' : (item.status === 'approved' ? '已通过' : item.status === 'rejected' ? '已驳回' : item.status === 'uncompleted' ? '未完成' : '待审核');
    const statusClass = isAdminRejected ? 'bg-purple-100 text-purple-700' : (item.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : item.status === 'rejected' ? 'bg-red-100 text-red-700' : item.status === 'uncompleted' ? 'bg-gray-100 text-gray-700' : 'bg-amber-100 text-amber-700');

    return (
      <div key={item.id} className="rounded-lg border bg-white p-4">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-gray-900">任务名称：{item.title}</p>
                <Badge className={statusClass}>
                  {displayStatus}
                </Badge>
                {isAdminRejected && (
                  <Badge className="bg-red-100 text-red-700">
                    管理后台已驳回
                  </Badge>
                )}
              </div>
              {item.description && (
                <p className="mt-1 text-sm text-gray-700">任务描述：{item.description}</p>
              )}
              {isAdminRejected && (
                <div className="mt-2 rounded-md border border-red-200 bg-red-50 p-3">
                  <p className="text-sm font-semibold text-red-800">管理后台后置审核已驳回</p>
                  <p className="mt-1 text-sm text-red-700">
                    驳回原因：{item.adminRejectReason || '变更内容不符合平台合规要求，请重新审核该任务。'}
                  </p>
                </div>
              )}
              {isUncompleted && (
                <div className="mt-2 rounded-md border border-gray-200 bg-gray-50 p-3">
                  <p className="text-sm font-semibold text-gray-800">任务尚未开始处理</p>
                  <p className="mt-1 text-sm text-gray-700">
                    中介机构尚未提交该任务的交付材料，请催促其尽快完成。
                  </p>
                </div>
              )}
            </div>
            {!isUncompleted && (
              <div className="rounded-md bg-slate-50 px-3 py-2 text-xs text-gray-700">
                <p className="break-all">
                  <span className="text-muted-foreground">已上传文件：</span>
                  {item.fileName || '-'}
                  {item.fileMeta ? <span className="ml-2 text-muted-foreground">（{item.fileMeta}）</span> : null}
                </p>
                <p className="mt-1 text-muted-foreground">资料分类：{item.category}</p>
              </div>
            )}
            <div className="grid gap-2 text-xs sm:grid-cols-3">
              <div>
                <p className="text-muted-foreground">任务开始时间</p>
                <p className="mt-0.5 text-gray-900">{item.startAt || '-'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">任务截止时间</p>
                <p className="mt-0.5 text-gray-900">{item.dueAt || '-'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">任务完成时间</p>
                <p className="mt-0.5 text-gray-900">{item.completedAt || (item.status === 'rejected' ? '已驳回，需补正' : '尚未完成')}</p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 xl:w-44 xl:shrink-0 xl:flex-col">
            {isUncompleted ? (
              <Button
                size="sm"
                variant="outline"
                className="border-amber-200 text-amber-700 hover:bg-amber-50"
                onClick={() => {
                  setRemindingItem(item);
                  setShowRemindDialog(true);
                  setRemindMessage(`请尽快完成「${item.title}」任务，截止时间为 ${item.dueAt || '未设置'}。`);
                }}
              >
                <Bell className="mr-1 h-4 w-4" />
                {remindSent[item.id] ? '已提醒' : '提醒'}
              </Button>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={() => setPreviewReviewItemId(item.id)}>
                  <Eye className="mr-1 h-4 w-4" />
                  查看
                </Button>
                {item.fileName && (
                  <Button variant="outline" size="sm" onClick={() => handleDownloadReviewItem(item.fileName)}>
                    <Download className="mr-1 h-4 w-4" />
                    下载
                  </Button>
                )}
                {isProjectListed && (item.status === 'pending' || item.status === 'rejected' || item.status === 'uncompleted') && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-amber-200 text-amber-700 hover:bg-amber-50"
                    onClick={() => {
                      setRemindingItem(item);
                      setShowRemindDialog(true);
                      setRemindMessage(`请尽快完成「${item.title}」任务，截止时间为 ${item.dueAt || '未设置'}。`);
                    }}
                  >
                    <Bell className="mr-1 h-4 w-4" />
                    {remindSent[item.id] ? '已提醒' : '提醒'}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant={isAdminRejected ? 'default' : item.status === 'approved' ? 'default' : item.status === 'rejected' ? 'destructive' : 'outline'}
                  className={cn(
                    isAdminRejected
                      ? 'bg-purple-600 hover:bg-purple-700'
                      : item.status === 'approved'
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : item.status === 'rejected'
                          ? ''
                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50',
                  )}
                  onClick={() => {
                    setDiscloseConfirmItem(item);
                    setDiscloseConfirmItems([]);
                    setDiscloseToInvestor(true);
                  }}
                >
                  {isAdminRejected ? '重审通过' : item.status === 'approved' ? '再次通过' : '通过'}
                </Button>
                <Button
                  size="sm"
                  variant={item.status === 'rejected' ? 'destructive' : 'outline'}
                  className={cn(item.status !== 'rejected' && 'border-red-200 text-red-700 hover:bg-red-50')}
                  onClick={() => openRejectReviewDialog(item)}
                >
                  驳回
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderOverviewReviewItem = (item: DialogReviewItem) => (
    <div key={`overview-${item.id}`} className="rounded-lg border bg-white p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-gray-900">{item.title}</p>
            <Badge variant="outline">{item.owner}</Badge>
            <Badge className={item.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : item.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}>
              {item.status === 'approved' ? '已通过' : item.status === 'rejected' ? '已驳回' : '待审核'}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{item.category} · {item.updatedAt}</p>
          <p className="mt-2 text-sm text-gray-700">{item.summary}</p>
          <p className="mt-2 text-xs text-muted-foreground">文件：{item.fileName}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setPreviewReviewItemId(item.id)}>
            <Eye className="mr-1 h-4 w-4" />
            查看
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleDownloadReviewItem(item.fileName)}>
            <Download className="mr-1 h-4 w-4" />
            下载
          </Button>
        </div>
      </div>
    </div>
  );

  const projectReviewSummary = useMemo(() => {
    return [
      { label: '项目名称', value: selectedProject.name },
      { label: '资产代码', value: selectedProject.assetCode },
      { label: '发行方', value: selectedProject.issuer },
      { label: '目标募集', value: selectedProject.targetRaise },
      { label: '代币总量', value: selectedProject.tokenSupply.toLocaleString() },
      { label: '当前工作流', value: getWorkflowBadgeLabel(workflowState) },
      { label: '上线状态', value: selectedProject.launchStatus },
    ];
  }, [selectedProject, workflowState]);

  const updateWallet = (walletId: string, patch: Partial<LicensedWallet>) => {
    updateProject(project => ({
      ...project,
      wallets: project.wallets.map(wallet =>
        wallet.id === walletId ? { ...wallet, ...patch, updatedAt: '刚刚' } : wallet,
      ),
    }));
  };

  const addWallet = (type: WalletType) => {
    const meta = WALLET_TYPE_META[type];
    const sameTypeWallets = selectedProject.wallets.filter((wallet) => wallet.type === type);
    const label = getNewWalletLabel(type, sameTypeWallets);
    const nextWallet: LicensedWallet = {
      id: `w-${Date.now()}`,
      type,
      label,
      chain: 'Ethereum',
      address: '',
      currency: type === 'mint_receipt_broker' || type === 'operation_broker'
        ? 'RWA Token'
        : type === 'owner_issuer'
          ? 'Owner Role'
          : type === 'agent_broker'
            ? 'Agent Role'
            : 'USDC',
      purpose: `${label}待维护，请补充用途说明并上传对应审批文件。`,
      status: 'draft',
      updatedAt: '刚刚',
      isActive: true,
      isPrimary: supportsPrimarySecondary(type) ? sameTypeWallets.length === 0 : undefined,
    };
    updateProject(project => ({ ...project, wallets: [...project.wallets, nextWallet] }));
  };

  const removeWallet = (walletId: string) => {
    updateProject(project => ({ ...project, wallets: project.wallets.filter(wallet => wallet.id !== walletId) }));
  };

  const setPrimarySecondaryWallet = (type: Extract<WalletType, 'fundraising_primary' | 'reserve_issuer'>, walletId: string, primary: boolean) => {
    updateProject(project => ({
      ...project,
      wallets: project.wallets.map(wallet => {
        if (wallet.type !== type) return wallet;
        if (primary) {
          return wallet.id === walletId
            ? { ...wallet, isActive: true, isPrimary: true, updatedAt: '刚刚' }
            : { ...wallet, isActive: true, isPrimary: false, updatedAt: '刚刚' };
        }
        if (!primary && wallet.type === type && wallet.id !== walletId) {
          const targetWallet = project.wallets.find((candidate) => candidate.id === walletId);
          const hasOtherPrimary = project.wallets.some((candidate) => candidate.type === type && candidate.id !== walletId && candidate.isPrimary);
          if (!hasOtherPrimary && targetWallet) {
            const firstOtherWallet = project.wallets.find((candidate) => candidate.type === type && candidate.id !== walletId);
            if (firstOtherWallet?.id === wallet.id) return { ...wallet, isActive: true, isPrimary: true, updatedAt: '刚刚' };
          }
        }
        return wallet.id === walletId
          ? { ...wallet, isActive: true, isPrimary: false, updatedAt: '刚刚' }
          : wallet;
      }),
    }));
    setSavedAt(primary ? '已切换主钱包' : '已设置副钱包');
  };

  const setSingleWalletActive = (type: Exclude<WalletType, 'fundraising_primary'>, walletId: string) => {
    updateProject(project => ({
      ...project,
      wallets: project.wallets.map(wallet =>
        wallet.type === type
          ? { ...wallet, isActive: wallet.id === walletId, updatedAt: '刚刚' }
          : wallet,
      ),
    }));
    setSavedAt('已更新当前启用钱包');
  };

  const withdrawWallet = (walletId: string) => {
    removeWallet(walletId);
    setSavedAt('已撤回并删除提交记录');
    toast.success('已撤回钱包提交', {
      description: '该钱包记录已从当前项目移除，可重新录入后再次提交审核。',
    });
  };

  const submitForReview = (walletId: string) => {
    const targetWallet = selectedProject.wallets.find((wallet) => wallet.id === walletId);
    if (!targetWallet) {
      toast.error('未找到待提交的钱包记录');
      return;
    }
    if (!targetWallet.address || !isValidEvmAddress(targetWallet.address)) {
      toast.error('请先填写有效的钱包地址');
      return;
    }
    if (!targetWallet.purpose?.trim()) {
      toast.error('请先填写钱包用途说明');
      return;
    }
    if (!walletPackageApprovalFile) {
      toast.error('请先上传共用审批/报备文件', {
        description: '首发钱包任务包只需上传一份文件，所有钱包共用该附件提交至持牌券商项目审核台流转。',
      });
      return;
    }
    updateWallet(walletId, { status: 'pending' });
    setSavedAt('已提交持牌券商审核流转');
    toast.success('钱包任务已提交至持牌券商审核流转', {
      description: `${WALLET_TYPE_META[targetWallet.type].label} 将与共用审批/报备文件一并进入持牌券商项目审核台复核。`,
    });
  };

  const saveDraft = () => {
    upsertLicensedBrokerWalletPackage(selectedProject.assetId, selectedProject.wallets, '持牌券商');
    setSavedAt(new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }));
    toast.success('草稿已保存', {
      description: '当前项目管理配置与 6 类钱包资料包已保存。',
    });
  };

const openListingSubmitDialog = () => {
    if (!reviewStatusSummary.reviewReady) {
      toast.info('当前资料审核尚未完成', {
        description: reviewStatusSummary.rejected > 0 ? '当前仍有被驳回资料待补正，可先预览上线资料表单。' : '当前仍有待审核资料未处理，可先预览上线资料表单。',
      });
    } else if (workflowState.sfcReviewStatus !== 'sfc_approved') {
      toast.info('证监会尚未审批通过', {
        description: '证监会审批通过后才能正式提交，可先预览上线资料表单。',
      });
    }
    const initial: Record<string, string | string[]> = {};
    for (const step of assetAttrConfig.steps) {
      if (![1, 2, 3, 4].includes(step.id)) continue;
      for (const field of step.fields) {
        if (!field.enabled) continue;
        if (field.id === 'name') {
          initial[field.id] = selectedProject.name || field.defaultValue || '';
        } else if (field.defaultValue) {
          initial[field.id] = field.selectionMode === 'multiple'
            ? field.defaultValue.split(',').filter(Boolean)
            : field.defaultValue;
        } else if (field.selectionMode === 'multiple') {
          initial[field.id] = [];
        } else {
          initial[field.id] = '';
        }
      }
    }
    setListingFormData(initial);
    setListingFormTab('overview');
    setListingWalletConnected(false);
    setListingWalletAddress('');
    setShowListingSubmitDialog(true);
  };

  // 提交上线审核前连接签名钱包（复用 Agent 权限钱包地址校验）
  const connectListingWallet = (method: 'plugin' | 'walletconnect') => {
    const isCorrectWallet = Math.random() > 0.3;
    const actualAddress = isCorrectWallet
      ? brokerAgentWalletAddress
      : `0xWrong${Math.random().toString(16).slice(2, 10).padEnd(8, '0').toUpperCase()}1234567890AbCdEf`;
    if (!isCorrectWallet) {
      setListingWalletError({ address: actualAddress, method });
      setListingWalletConnected(false);
      setListingWalletAddress('');
      toast.error('签名钱包连接错误', {
        description: `当前连接的钱包地址（${actualAddress.slice(0, 10)}…${actualAddress.slice(-6)}）与该 RWA 资产备案的 Agent 权限钱包不匹配，请切换至正确钱包后重试。`,
      });
      return;
    }
    setListingWalletError(null);
    setListingWalletAddress(brokerAgentWalletAddress);
    setListingWalletMethod(method);
    setListingWalletConnected(true);
    toast.success(method === 'plugin' ? '插件钱包连接成功' : 'WalletConnect 连接成功', {
      description: '签名钱包已登录，可对本次上线审核提交进行签名。',
    });
  };

  // 点击"签名并提交上线审核"：先校验表单，再切换到签名视图
  const handleListingSubmitClick = () => {
    if (!listingFormValid) {
      toast.error('请先填写完整的上线审核资料', {
        description: `还有 ${listingFormErrorCount} 项必填字段未填写，请逐项补全后再提交。`,
      });
      return;
    }
    setListingWalletConnected(false);
    setListingWalletAddress('');
    setListingWalletError(null);
    setShowListingSignOverlay(true);
  };

  // 钱包签名连接成功后执行最终提交
  const confirmListingSubmit = async () => {
    if (!listingWalletConnected) {
      toast.error('请先连接签名钱包', { description: '提交上线审核需券商使用 Agent 权限钱包签名授权。' });
      return;
    }
    setListingSubmitting(true);
    try {
      localStorage.setItem(`starrysea_listing_submission_${selectedProject.assetId}`, JSON.stringify(listingFormData));
      setListingSubmissionData(listingFormData);
    } catch {}
    upsertRwaWorkflowState(selectedProject.assetId, {
      collaborationStatus: 'ready_for_admin_review',
      issuerSubmissionStage: 'submitted_to_admin',
      adminInitialReviewStatus: 'pending',
      tokenizationStatus: 'not_ready',
      investorListingStatus: 'pending_admin_review',
      latestStatusNote: '持牌券商已通过 Agent 钱包签名，提交资产概况、底层资产信息、代币参数与合规信息，等待管理后台上线审核。',
      lastUpdatedBy: '持牌券商',
    }, linkedProduct);
    updateProject(project => ({
      ...project,
      mintStatus: 'ready_to_mint',
      launchStatus: 'ready',
      mintNote: '持牌券商已提交上线审核申请，管理后台将审核资产概况、底层资产信息、代币参数与合规信息。',
    }));
    setWorkflowVersion((prev) => prev + 1);
    setSavedAt('已提交上线审核');
    setShowListingSubmitDialog(false);
    setShowListingSignOverlay(false);
    setListingWalletConnected(false);
    setListingWalletAddress('');
    setListingSubmitting(false);
    toast.success('已提交上线审核', {
      description: '签名成功，管理后台资产中心会看到该项目进入上线审核队列。',
    });
  };

  // 当前项目备案的 Agent 权限钱包地址（演示用：基于 assetId 派生稳定地址）
  const brokerAgentWalletAddress = useMemo(() => {
    const base = selectedProject.assetId === '1'
      ? '0x7c7D8e8F9a9B0011223344556677889900AaBbCc'
      : `0x${String(selectedProject.assetId || '0').slice(0, 2).padStart(2, '0')}AA0011223344556677889900AaBbCcDdEeFf`;
    return base;
  }, [selectedProject.assetId]);

  // 券商可指派的中介机构候选（按当前所选类型过滤已审核通过的机构）
  const approvedIntermediaries = useMemo(() => getAllApprovedIntermediaries(), [workflowVersion]);
  const assignableIntermediaryOptions = useMemo(
    () => approvedIntermediaries.filter((item) => item.type === assignIntermediaryType),
    [approvedIntermediaries, assignIntermediaryType],
  );
  // 当前所选中介类型下可用的首发任务模板
  const assignableTaskTemplates = useMemo(
    () => getEnabledIssuanceTaskTemplates().filter((t) => t.intermediaryType === assignIntermediaryType),
    [],
  );

  // 当前项目下所有已派发任务（用于按中介机构聚合展示）
  const projectTaskAssignments = useMemo(
    () => linkedProduct ? getStoredIssuerTaskAssignments().filter((a) => a.assetId === linkedProduct.id) : [],
    [linkedProduct, workflowVersion],
  );

  // 已指派服务机构（按 ID 去重，确保一个中介机构只展示一行）
  const dedupedServiceProviders = useMemo(() => {
    const seen = new Set<string>();
    return (linkedProduct?.serviceProviders || []).filter((sp) => {
      if (sp.isRemoved) return false;
      if (seen.has(sp.id)) return false;
      seen.add(sp.id);
      return true;
    });
  }, [linkedProduct]);

  // 券商把选定中介加入项目服务机构，并派发首发任务
  const handleAssignIntermediary = () => {
    if (!linkedProduct) return;
    const intermediary = approvedIntermediaries.find((item) => item.id === assignIntermediaryId);
    if (!intermediary) {
      toast.error('请选择一家中介机构');
      return;
    }
    // 组装新的 providerGroups：保留现有各类型，追加本次新增
    const providerGroups: Partial<Record<AssignableIntermediaryType, Array<{ intermediary: Intermediary; isPrimary: boolean }>>> = {};
    const existingByType = new Map<AssignableIntermediaryType, Intermediary[]>();
    (linkedProduct.serviceProviders || []).forEach((sp) => {
      if (sp.isRemoved) return;
      if (!ASSIGNABLE_INTERMEDIARY_TYPES.includes(sp.type as AssignableIntermediaryType)) return;
      const t = sp.type as AssignableIntermediaryType;
      const inter: Intermediary = {
        id: sp.id, name: sp.name, type: t,
        licenseNumber: sp.licenseNumber, contactPerson: sp.contactPerson, contactEmail: sp.contactEmail,
      } as Intermediary;
      if (!existingByType.has(t)) existingByType.set(t, []);
      existingByType.get(t)!.push(inter);
    });
    ASSIGNABLE_INTERMEDIARY_TYPES.forEach((t) => {
      const list = existingByType.get(t) || [];
      if (t === assignIntermediaryType && !list.some((i) => i.id === intermediary.id)) list.push(intermediary);
      if (list.length) providerGroups[t] = list.map((i, idx) => ({ intermediary: i, isPrimary: idx === 0 }));
    });
    updateProductServiceProviders({
      productId: linkedProduct.id,
      providerGroups,
      changedBy: '持牌券商',
      reason: `持牌券商在项目管理页指派 ${INTERMEDIARY_TYPE_CONFIG[assignIntermediaryType].label}（${intermediary.name}）参与本项目。`,
    });

    // 派发首发任务：优先用所选模板，否则用该类型的所有启用模板
    const templates = assignTaskTemplateId
      ? assignableTaskTemplates.filter((t) => t.id === assignTaskTemplateId)
      : assignableTaskTemplates;
    const due = assignDueDate || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    templates.forEach((tpl) => {
      const filled = applyIssuanceTemplateVariables(tpl, {
        projectName: linkedProduct.name,
        issuerName: linkedProduct.issuerName,
        dueDate: due,
      });
      assignTaskAndNotify({
        productId: linkedProduct.id,
        intermediary,
        taskType: filled.taskType,
        description: filled.description,
        dueDate: due,
        assignedBy: '持牌券商',
        deliverables: filled.deliverables,
      });
    });
    setWorkflowVersion((prev) => prev + 1);
    setSavedAt(`已指派 ${INTERMEDIARY_TYPE_CONFIG[assignIntermediaryType].label} 并派发任务`);
    toast.success('已指派中介机构并派发首发任务', {
      description: `${intermediary.name} 已收到通知，请前往其任务中心处理。`,
    });
    setShowAssignIntermediaryDialog(false);
    setAssignIntermediaryId('');
    setAssignTaskTemplateId('');
    setAssignDueDate('');
  };

  // 券商补全资产资料：把表单回写到 product 持久化
  // 提交证监会前连接 Agent 权限钱包（复用 whitelist 的连接+错误提示模式）
  const connectSfcAgentWallet = (method: 'plugin' | 'walletconnect') => {
    const isCorrectWallet = Math.random() > 0.3;
    const actualAddress = isCorrectWallet
      ? brokerAgentWalletAddress
      : `0xWrong${Math.random().toString(16).slice(2, 10).padEnd(8, '0').toUpperCase()}1234567890AbCdEf`;
    if (!isCorrectWallet) {
      toast.error('Agent 钱包连接错误', {
        description: `当前连接的钱包地址（${actualAddress.slice(0, 10)}…${actualAddress.slice(-6)}）与该 RWA 资产备案的 Agent 权限钱包不匹配，请切换至正确钱包后重试。`,
      });
      return;
    }
    setSfcAgentAddress(brokerAgentWalletAddress);
    setSfcAgentMethod(method);
    setSfcAgentConnected(true);
    toast.success(method === 'plugin' ? '插件钱包连接成功' : 'WalletConnect 连接成功', {
      description: 'Agent 权限钱包已登录，可对本次证监会提交进行签名。',
    });
  };

  // 证监会审核：根据券商选择的审核结论直接写状态
  const submitSfcReview = async () => {
    if (!linkedProduct) return;
    if (!sfcReviewApproved) {
      toast.error('请选择是否通过证监会审核');
      return;
    }
    setSfcSubmitting(true);
    const approved = sfcReviewApproved === 'yes';
    const referenceNumber = `${Date.now().toString().slice(-6)}`;
    // 写回 SFC 审核编号与审核通过图片到产品
    const products = getStoredProducts();
    const idx = products.findIndex((p) => p.id === linkedProduct.id);
    if (idx >= 0) {
      products[idx] = {
        ...products[idx],
        sfcReferenceNumber: referenceNumber,
        sfcApprovalImage: approved ? (sfcReviewImage || undefined) : undefined,
        updatedAt: new Date().toISOString(),
      };
      saveStoredProducts(products);
    }
    upsertRwaWorkflowState(selectedProject.assetId, {
      sfcReviewStatus: approved ? 'sfc_approved' : 'sfc_rejected',
      investorListingStatus: approved ? 'ready_to_apply' : workflowState.investorListingStatus,
      latestStatusNote: approved
        ? `证监会审核已通过（编号 ${referenceNumber}），券商可发起上线投资者门户申请并同步提交项目基础信息资料，由管理后台进行单次上线审核。`
        : `证监会审核未通过（编号 ${referenceNumber}），请根据反馈修改后重新提交。`,
      lastUpdatedBy: '证监会',
    }, linkedProduct);
    setWorkflowVersion((prev) => prev + 1);
    setSavedAt(approved ? '证监会审核已通过' : '证监会审核未通过');
    toast[approved ? 'success' : 'error'](approved ? '证监会审核已通过' : '证监会审核未通过', {
      description: approved ? '现在可发起上线投资者门户申请并同步提交项目基础信息资料，由管理后台进行单次上线审核。' : '请根据反馈修改资料后重新提交证监会审核。',
    });
    setShowSfcSubmitDialog(false);
    setSfcSubmitting(false);
    setSfcReviewApproved('');
    setSfcReviewImage('');
  };

  // 证监会审核通过图片选择（非必填）
  const handleSfcReviewImageSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('请上传图片格式的文件');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('图片大小不能超过 5MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSfcReviewImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

const updateReviewItemStatus = (itemId: string, status: 'approved' | 'rejected', rejectionReason?: string, discloseToInvestorFlag?: boolean) => {
    setExtraReviewStatusMap((prev) => ({ ...prev, [itemId]: status }));
    updateProject((project) => ({
      ...project,
      reviewItems: (project.reviewItems || []).map((item) => (
        item.id === itemId
          ? {
              ...item,
              status,
              updatedAt: '刚刚',
              discloseToInvestor: status === 'approved' ? (discloseToInvestorFlag ?? true) : item.discloseToInvestor,
              history: item.history.map((historyItem, index) => (
                index === item.history.length - 1
                  ? {
                      ...historyItem,
                      status,
                      updatedAt: '刚刚',
summary: status === 'approved' ? `持牌券商已审核通过。${discloseToInvestorFlag === false ? '不向投资者披露。' : '向投资者披露。'}` : `持牌券商已驳回，待资料提供方补正。驳回原因：${rejectionReason || '未填写'}`,
                    }
                  : historyItem
              )),
            }
          : item
      )),
    }));
    setSavedAt(status === 'approved' ? '已通过项目资料审核' : '已驳回项目资料');
    toast.success(status === 'approved' ? '已通过项目资料审核' : '已驳回项目资料');
  };

const updateDialogReviewItemStatus = (item: DialogReviewItem, status: 'approved' | 'rejected', rejectionReason?: string, discloseToInvestorFlag?: boolean) => {
    if (item.source === 'project_review') {
updateReviewItemStatus(item.id, status, rejectionReason, discloseToInvestorFlag);
      return;
    }
    setExtraReviewStatusMap((prev) => ({ ...prev, [item.id]: status }));
    setSavedAt(status === 'approved' ? '已通过项目资料审核' : '已驳回项目资料');
toast.success(status === 'approved' ? '已通过项目资料审核' : '已驳回项目资料', {
description: status === 'rejected' ? `${item.owner} 提交的「${item.title}」已驳回。原因：${rejectionReason}` : `${item.owner} 提交的「${item.title}」已更新审核状态。${discloseToInvestorFlag === false ? '不向投资者披露。' : '向投资者披露。'}`,
});
};
const openRejectReviewDialog = (item: DialogReviewItem) => {
setRejectingReviewItem(item);
setRejectionReasonInput('');
setRejectionReasonError(null);
};
const confirmRejectReviewItem = () => {
if (!rejectingReviewItem) return;
const reason = rejectionReasonInput.trim();
if (!reason) {
setRejectionReasonError('驳回原因不能为空');
return;
}
updateDialogReviewItemStatus(rejectingReviewItem, 'rejected', reason);
setRejectingReviewItem(null);
setRejectionReasonInput('');
setRejectionReasonError(null);
if (previewReviewItemId === rejectingReviewItem.id) {
setPreviewReviewItemId(null);
}
};

const approveAllPendingReviewItems = () => {
    const pendingItems = projectDialogReviewItems.filter((item) => item.status === 'pending');
    if (pendingItems.length === 0) {
      toast.success('当前没有待审核资料');
      return;
    }

    setDiscloseConfirmItem(null);
    setDiscloseConfirmItems(pendingItems);
    setDiscloseToInvestor(true);
  };

  const handleDownloadReviewItem = (fileName: string) => {
    const content = [
      'Starrysea - 持牌券商项目审核资料下载',
      `项目：${selectedProject.name}`,
      `文件：${fileName}`,
      '当前下载内容为文件摘要。接入文件服务后，此处将下载原始上传文件。',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success('文件下载已开始', {
      description: fileName,
    });
  };

  const groupedWallets = useMemo(() => {
    return {
      fundraising_primary: selectedProject.wallets.filter(wallet => wallet.type === 'fundraising_primary'),
      reserve_issuer: selectedProject.wallets.filter(wallet => wallet.type === 'reserve_issuer'),
      mint_receipt_broker: selectedProject.wallets.filter(wallet => wallet.type === 'mint_receipt_broker'),
      operation_broker: selectedProject.wallets.filter(wallet => wallet.type === 'operation_broker'),
      owner_issuer: selectedProject.wallets.filter(wallet => wallet.type === 'owner_issuer'),
      agent_broker: selectedProject.wallets.filter(wallet => wallet.type === 'agent_broker'),
    } satisfies Record<WalletType, LicensedWallet[]>;
  }, [selectedProject.wallets]);

  const walletTaskSummary = useMemo(() => {
    const requiredWallets = WALLET_TASK_TYPES.map((walletType) => groupedWallets[walletType][0]).filter(Boolean) as LicensedWallet[];
    const approved = requiredWallets.filter((wallet) => wallet.status === 'approved').length;
    const pending = requiredWallets.filter((wallet) => wallet.status === 'pending').length;
    const draft = requiredWallets.filter((wallet) => wallet.status === 'draft').length;
    const rejected = requiredWallets.filter((wallet) => wallet.status === 'rejected').length;
    const allConfigured = requiredWallets.length === WALLET_TASK_TYPES.length;
    const issuerApproved = approved === WALLET_TASK_TYPES.length;
    const canEnterProjectManagement = issuerApproved;
    return {
      total: WALLET_TASK_TYPES.length,
      configured: requiredWallets.length,
      approved,
      pending,
      draft,
      rejected,
      allConfigured,
      issuerApproved,
      canEnterProjectManagement,
    };
  }, [groupedWallets]);

  const mintReady = useMemo(() => {
    const fundraisingReady = groupedWallets.fundraising_primary.some(wallet => wallet.status === 'approved' && wallet.isActive);
    const reserveReady = groupedWallets.reserve_issuer.some(wallet => wallet.status === 'approved' && wallet.isActive);
    const mintReceiptReady = groupedWallets.mint_receipt_broker.some(wallet => wallet.status === 'approved' && wallet.isActive);
    const operationReady = groupedWallets.operation_broker.some(wallet => wallet.status === 'approved' && wallet.isActive);
    const ownerReady = groupedWallets.owner_issuer.some(wallet => wallet.status === 'approved' && wallet.isActive);
    const agentReady = groupedWallets.agent_broker.some(wallet => wallet.status === 'approved' && wallet.isActive);
    return fundraisingReady && reserveReady && mintReceiptReady && operationReady && ownerReady && agentReady;
  }, [groupedWallets]);

  const reviewStatusSummary = useMemo(() => {
    const items = projectDialogReviewItems;
    const approved = items.filter((item) => item.status === 'approved').length;
    const pending = items.filter((item) => item.status === 'pending').length;
    const rejected = items.filter((item) => item.status === 'rejected').length;
    return {
      total: items.length,
      approved,
      pending,
      rejected,
      reviewReady: pending === 0 && rejected === 0 && items.length > 0,
    };
  }, [projectDialogReviewItems]);

  const canSubmitSfcReview =
    workflowState.issuerSubmissionStage === 'submitted_to_broker' &&
    reviewStatusSummary.rejected === 0 &&
    workflowState.sfcReviewStatus !== 'sfc_approved' &&
    workflowState.sfcReviewStatus !== 'pending_sfc_review' &&
    workflowState.investorListingStatus !== 'pending_admin_review' &&
    workflowState.investorListingStatus !== 'approved';

  const canSubmitListingReview =
    walletTaskSummary.canEnterProjectManagement &&
    reviewStatusSummary.reviewReady &&
    workflowState.sfcReviewStatus === 'sfc_approved' &&
    workflowState.investorListingStatus === 'ready_to_apply';

  const workflowActionSteps = useMemo(() => {
    return [
      {
        key: 'broker_review',
        title: '1. 资料准备与任务审核',
        description: '券商指定中介机构、分配任务，并逐项审核发行方与各中介机构提交的资料。',
        state:
          reviewStatusSummary.reviewReady
            ? '已完成'
            : reviewStatusSummary.rejected > 0
              ? '待补正'
              : reviewStatusSummary.pending > 0
                ? '进行中'
                : '待开始',
        active:
          workflowState.issuerSubmissionStage === 'submitted_to_broker' &&
          workflowState.sfcReviewStatus !== 'sfc_approved' &&
          workflowState.investorListingStatus !== 'pending_admin_review' &&
          workflowState.investorListingStatus !== 'approved',
      },
      {
        key: 'sfc_submit',
        title: '2. 提交证监会审核',
        description: '任务审核全部通过后，券商用 Agent 权限钱包签名，并通过 API 提交证监会审批。',
        state:
          workflowState.sfcReviewStatus === 'sfc_approved'
            ? '已通过'
            : workflowState.sfcReviewStatus === 'sfc_rejected'
              ? '待补正'
              : workflowState.sfcReviewStatus === 'pending_sfc_review'
                ? '证监会审核中'
                : canSubmitSfcReview
                  ? '可提交'
                  : '未就绪',
        active:
          reviewStatusSummary.reviewReady &&
          workflowState.sfcReviewStatus !== 'sfc_approved' &&
          workflowState.investorListingStatus !== 'pending_admin_review' &&
          workflowState.investorListingStatus !== 'approved',
      },
      {
        key: 'listing_apply',
        title: '3. 发起上线申请并同步提交项目基础信息资料',
        description: '证监会审批通过后，券商发起上线投资者门户申请，同步提交资产概况、底层资产信息、代币参数与合规信息等项目基础信息资料，由管理后台进行单次上线审核，通过后完成上线投资者门户。',
        state:
          workflowState.investorListingStatus === 'approved'
            ? '已上线'
            : workflowState.investorListingStatus === 'pending_admin_review'
              ? '待上线审核'
              : canSubmitListingReview
                ? '可提交'
                : '未开始',
        active: workflowState.investorListingStatus === 'ready_to_apply',
      },
    ];
  }, [canSubmitListingReview, canSubmitSfcReview, reviewStatusSummary, workflowState]);

  const brokerNextOwnerLabel =
    workflowState.investorListingStatus === 'approved'
      ? '投资者门户 / 持续运营'
      : workflowState.investorListingStatus === 'pending_admin_review'
        ? '管理后台'
        : workflowState.sfcReviewStatus === 'sfc_approved'
          ? '持牌券商'
          : workflowState.sfcReviewStatus === 'pending_sfc_review'
            ? '证监会'
            : workflowState.issuerSubmissionStage === 'submitted_to_broker'
              ? '持牌券商'
              : walletTaskSummary.pending > 0
                ? '发行方'
                : '持牌券商';

  const brokerBlockingReason =
    workflowState.investorListingStatus === 'pending_admin_review'
      ? '已提交管理后台上线审核，当前等待管理员审核资产概况、底层资产信息、代币参数与合规信息。'
      : workflowState.investorListingStatus === 'ready_to_apply'
        ? '证监会已通过，当前可发起上线投资者门户申请并同步提交项目基础信息资料，由管理后台进行单次上线审核。'
        : workflowState.sfcReviewStatus === 'pending_sfc_review'
          ? '证监会审核中，请等待审批结果。'
          : workflowState.sfcReviewStatus === 'sfc_rejected'
            ? '证监会审核未通过，请根据驳回原因修改资料后重新提交证监会审核。'
            : workflowState.sfcReviewStatus !== 'sfc_approved' && reviewStatusSummary.reviewReady && canSubmitSfcReview
              ? '项目资料已逐项审核通过，当前可由持牌券商提交证监会审核。'
              : walletTaskSummary.rejected > 0
                ? '首次钱包任务中存在被发行方驳回项，需补正后重新提交。'
                : walletTaskSummary.draft > 0
                  ? '仍有钱包任务未在任务中心完成，暂不可进入后续项目管理流程。'
                  : walletTaskSummary.pending > 0
                    ? '钱包任务已提交，当前等待持牌券商复核通过后再进入后续项目管理流程。'
                    : reviewStatusSummary.rejected > 0
                      ? '存在被驳回资料，需等待发行方或相关中介机构补正后再继续推进。'
                      : reviewStatusSummary.pending > 0
                        ? '仍有项目资料未完成审核，需先完成全部逐项审核。'
                        : '当前可继续推进下一步。';

  const currentPrimaryAction = useMemo(() => {
    if (!walletTaskSummary.canEnterProjectManagement) {
      return {
        key: 'broker_review',
        label: '当前主动作：完成钱包资料准备并等待持牌券商复核',
        hint: walletTaskSummary.pending > 0
          ? '钱包任务已在任务中心提交，请等待复核通过后再进入后续项目管理流程。'
          : walletTaskSummary.rejected > 0
            ? '存在被驳回的钱包任务，请先补正并重新提交。'
            : '请先到任务中心完成钱包与权限钱包维护及资料上传。',
      };
    }
    if (workflowState.investorListingStatus === 'rejected') {
      return {
        key: 'listing_apply',
        label: '当前主动作：管理后台已拒绝上线',
        hint: workflowState.latestStatusNote || '管理后台已拒绝该项目上线申请，请查看拒绝原因并补正后重新提交。',
      };
    }
    if (workflowState.investorListingStatus === 'pending_admin_review') {
      return {
        key: 'listing_apply',
        label: '当前主动作：等待管理后台上线审核',
        hint: '持牌券商已提交上线审核申请，当前等待管理后台审核。',
      };
    }
    if (canSubmitListingReview) {
      return {
        key: 'listing_apply',
        label: '当前主动作：提交管理后台上线审核',
        hint: '证监会审批已通过，请确认资产概况、底层资产信息、代币参数与合规信息后提交上线审核。',
      };
    }
    if (workflowState.sfcReviewStatus === 'pending_sfc_review') {
      return {
        key: 'sfc_submit',
        label: '当前主动作：等待证监会审核结果',
        hint: '项目资料已通过 Agent 钱包签名提交证监会，当前等待证监会审核结果。',
      };
    }
    if (canSubmitSfcReview) {
      return {
        key: 'sfc_submit',
        label: '当前主动作：提交证监会审核',
        hint: '项目资料已逐项审核通过，当前应由持牌券商连接 Agent 权限钱包签名后提交证监会审核。',
      };
    }
    if (workflowState.issuerSubmissionStage === 'submitted_to_broker' || reviewStatusSummary.pending > 0 || reviewStatusSummary.rejected > 0) {
      return {
        key: 'broker_review',
        label: '当前主动作：逐项审核发行方与参与方资料',
        hint: '请先逐项审核发行方与各参与机构提交的资料，确认无误后再提交证监会审核。',
      };
    }
    return {
      key: 'broker_review',
      label: '当前主动作：等待发行方提交持牌券商接管',
      hint: '项目尚未进入持牌券商执行阶段，当前应等待发行方创建资产并指定持牌券商。',
    };
  }, [
    canSubmitListingReview,
    canSubmitSfcReview,
    walletTaskSummary.canEnterProjectManagement,
    walletTaskSummary.pending,
    walletTaskSummary.rejected,
    reviewStatusSummary.pending,
    reviewStatusSummary.rejected,
    workflowState.investorListingStatus,
    workflowState.issuerSubmissionStage,
    workflowState.sfcReviewStatus,
  ]);

  const brokerActionButtons = useMemo<BrokerWorkflowActionConfig[]>(() => [
    {
      key: 'broker_review',
      label: '进入项目审核台',
      enabled: walletTaskSummary.canEnterProjectManagement,
      active: currentPrimaryAction.key === 'broker_review',
      tone: 'slate',
      hint: !walletTaskSummary.canEnterProjectManagement
        ? '需先完成钱包资料任务，并经持牌券商复核通过后，才能进入项目审核台。'
        : workflowState.investorListingStatus === 'pending_admin_review' || workflowState.investorListingStatus === 'approved'
          ? '当前可查看已审核资料、历史结论和参与方提交内容。'
          : '查看并逐项审核发行方与各中介机构提交的资料。',
      stateLabel:
        currentPrimaryAction.key === 'broker_review'
          ? '当前步骤'
          : !walletTaskSummary.canEnterProjectManagement
            ? '未到步骤'
            : workflowState.investorListingStatus === 'pending_admin_review' || workflowState.investorListingStatus === 'approved'
              ? '查看区'
              : '可执行',
    },
    {
      key: 'sfc_submit',
      label: '证监会审核',
      enabled: canSubmitSfcReview,
      active: currentPrimaryAction.key === 'sfc_submit',
      tone: 'amber',
      hint: canSubmitSfcReview
        ? '资料逐项审核已通过，连接 Agent 权限钱包签名后提交证监会审批。'
        : workflowState.sfcReviewStatus === 'sfc_approved'
          ? '证监会审核已通过，可继续提交管理后台上线审核。'
          : workflowState.sfcReviewStatus === 'pending_sfc_review'
            ? '证监会审核中，请等待审核结果。'
            : '需先完成项目资料逐项审核，才能提交证监会审核。',
      stateLabel:
        workflowState.sfcReviewStatus === 'sfc_approved'
          ? '已通过'
          : workflowState.sfcReviewStatus === 'sfc_rejected'
            ? '待补正'
            : workflowState.sfcReviewStatus === 'pending_sfc_review'
              ? '审核中'
              : currentPrimaryAction.key === 'sfc_submit'
                ? '当前步骤'
                : canSubmitSfcReview
                  ? '可执行'
                  : '未到步骤',
    },
    {
      key: 'listing_apply',
      label: '提交上线审核',
      enabled: canSubmitListingReview,
      active: currentPrimaryAction.key === 'listing_apply',
      tone: 'emerald',
      hint: canSubmitListingReview
        ? '证监会审批已通过，可将资产概况、底层资产信息、代币参数与合规信息提交管理后台上线审核。'
        : workflowState.investorListingStatus === 'pending_admin_review'
          ? '上线审核申请已提交，等待管理后台审核。'
          : workflowState.investorListingStatus === 'approved'
            ? '项目已上线投资者门户。'
            : '需先完成资料审核并通过证监会审批。',
      stateLabel:
        workflowState.investorListingStatus === 'approved'
          ? '已完成'
          : workflowState.investorListingStatus === 'pending_admin_review'
            ? '审核中'
            : currentPrimaryAction.key === 'listing_apply'
              ? '当前步骤'
              : canSubmitListingReview
                ? '可执行'
                : '未到步骤',
    },
  ], [
    canSubmitListingReview,
    canSubmitSfcReview,
    currentPrimaryAction.key,
    walletTaskSummary.canEnterProjectManagement,
    workflowState.investorListingStatus,
    workflowState.sfcReviewStatus,
  ]);

  const effectiveMintStatus = useMemo(() => {
    const status = workflowState.tokenizationStatus;
    if (status === 'tokenized') return 'minted';
    if (status === 'tokenizing') return 'minting';
    return selectedProject.mintStatus;
  }, [workflowState.tokenizationStatus, selectedProject.mintStatus]);

  const tokenizationStatusLabel = useMemo(() => {
    const listingStatus = workflowState.investorListingStatus;
    if (listingStatus === 'approved') return '已上线';
    if (listingStatus === 'pending_admin_review') return '待上线审核';
    if (listingStatus === 'ready_to_apply') return '待提交上线审核';
    if (listingStatus === 'rejected') return '上线审核已驳回';
    if (!walletTaskSummary.canEnterProjectManagement) return '待钱包准备';
    return '未准备';
  }, [workflowState.investorListingStatus, walletTaskSummary.canEnterProjectManagement]);

  const mintedSupply = useMemo(() => {
    switch (effectiveMintStatus) {
      case 'minted':
        return selectedProject.tokenSupply;
      case 'minting':
        return selectedProject.subscribedShares;
      default:
        return 0;
    }
  }, [effectiveMintStatus, selectedProject.subscribedShares, selectedProject.tokenSupply]);

  const circulatingSupply = useMemo(() => {
    if (effectiveMintStatus !== 'minted') {
      return 0;
    }
    return selectedProject.subscribedShares;
  }, [effectiveMintStatus, selectedProject.subscribedShares]);

  const lockedSupply = useMemo(
    () => Math.max(mintedSupply - circulatingSupply, 0),
    [circulatingSupply, mintedSupply],
  );

  const tokenizationChains = useMemo(() => {
    const fromProduct = (linkedProduct?.chains || []).filter(Boolean);
    if (fromProduct.length > 0) return fromProduct;
    return Array.from(new Set(selectedProject.wallets.map((wallet) => wallet.chain).filter(Boolean)));
  }, [linkedProduct?.chains, selectedProject.wallets]);

  const isProjectListed = workflowState.investorListingStatus === 'approved';
  const hasPendingIntermediaryTasks = projectDialogReviewItems.some(item => item.status === 'pending' && item.source !== 'project_review');
  const hasAdminRejectedTasks = projectDialogReviewItems.some(item => item.adminReviewStatus === 'rejected' && item.source !== 'project_review');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">项目管理与上线执行</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            当前页面已拆为两段：先完成发行方指派的首发钱包任务，并经持牌券商复核通过；随后才进入后续项目管理、项目审核、证监会审核与上线审核提交流程。运营数据总览已独立到「运营数据仪表」页面。
          </p>
        </div>
        <div className="flex items-center gap-2">
          {savedAt && <span className="text-xs text-emerald-600">{savedAt}</span>}
        </div>
      </div>

      <section className="space-y-6 rounded-xl border bg-white p-4 md:p-5">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-gray-900">当前项目执行面板</h2>
            </div>
<p className="text-sm text-muted-foreground">先选项目，首发钱包维护与资料上传需在任务中心完成，通过后再进入项目管理主流程。</p>
          </div>
          <Badge variant="outline" className="w-fit">当前项目：{selectedProject.assetCode}</Badge>
        </div>

        <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
<Card>
<CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                <span>持牌运营项目</span>
              </CardTitle>
              <CardDescription>选择待铸造或待运营的 RWA 资产</CardDescription>
            </CardHeader>
<CardContent className="space-y-3">
              {projects.map(project => {
                const config = LAUNCH_CONFIG[project.launchStatus];
                const mintConfig = MINT_STATUS_CONFIG[project.mintStatus];
                const projectWorkflow = getRwaWorkflowState(project.assetId, getStoredProducts().find((product) => product.id === project.assetId));
                const workflowMeta = getBrokerWorkflowStatusMeta(
                  projectWorkflow,
                  config.className,
                  config.label,
                  mintConfig.className,
                  mintConfig.label,
                );
                const active = project.id === selectedProject.id;
                const hasPackageFile = Boolean(project.walletPackageApprovalFile || project.wallets.some(wallet => wallet.approvalFile));
                const incomplete = project.wallets.some(wallet => !wallet.address) || !hasPackageFile;
                return (
                  <button
                    key={project.id}
                    onClick={() => setSelectedProjectId(project.id)}
                    className={cn(
                      'w-full rounded-lg border p-3 text-left transition',
                      active ? 'border-primary bg-primary/5' : 'hover:bg-muted/60'
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-900">{project.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{project.assetCode} · {project.issuer}</p>
                      </div>
                      {incomplete && <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Badge className={workflowMeta.launch.className}>{workflowMeta.launch.label}</Badge>
                      <Badge className={workflowMeta.execution.className}>{workflowMeta.execution.label}</Badge>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">代币计划上线 {project.expectedLaunch}</p>
                  </button>
                );
              })}
</CardContent>
</Card>
          <div className="space-y-6">
            <Card>
              <CardContent className="p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <Landmark className="h-5 w-5 text-primary" />
                      <h2 className="text-lg font-semibold text-gray-900">{selectedProject.name}</h2>
                      <Badge className={getBrokerWorkflowStatusMeta(
                        workflowState,
                        LAUNCH_CONFIG[selectedProject.launchStatus].className,
                        LAUNCH_CONFIG[selectedProject.launchStatus].label,
                        MINT_STATUS_CONFIG[selectedProject.mintStatus].className,
                        MINT_STATUS_CONFIG[selectedProject.mintStatus].label,
                      ).launch.className}>
                        {getBrokerWorkflowStatusMeta(
                          workflowState,
                          LAUNCH_CONFIG[selectedProject.launchStatus].className,
                          LAUNCH_CONFIG[selectedProject.launchStatus].label,
                          MINT_STATUS_CONFIG[selectedProject.mintStatus].className,
                          MINT_STATUS_CONFIG[selectedProject.mintStatus].label,
                        ).launch.label}
                      </Badge>
                      <Badge className={getBrokerWorkflowStatusMeta(
                        workflowState,
                        LAUNCH_CONFIG[selectedProject.launchStatus].className,
                        LAUNCH_CONFIG[selectedProject.launchStatus].label,
                        MINT_STATUS_CONFIG[selectedProject.mintStatus].className,
                        MINT_STATUS_CONFIG[selectedProject.mintStatus].label,
                      ).execution.className}>
                        {getBrokerWorkflowStatusMeta(
                          workflowState,
                          LAUNCH_CONFIG[selectedProject.launchStatus].className,
                          LAUNCH_CONFIG[selectedProject.launchStatus].label,
                          MINT_STATUS_CONFIG[selectedProject.mintStatus].className,
                          MINT_STATUS_CONFIG[selectedProject.mintStatus].label,
                        ).execution.label}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {selectedProject.issuer} · {selectedProject.assetCode} · 目标募集 {selectedProject.targetRaise}
                    </p>
                    <p className="mt-2 text-sm text-gray-700">{selectedProject.mintNote}</p>
                    <p className="mt-2 text-sm text-primary">当前工作流：{getWorkflowBadgeLabel(workflowState)}</p>
                  </div>
                </div>
                <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  <ReadOnlyItem label="发行总量">
                    <div className="flex items-center gap-2">
                      <Coins className="h-4 w-4 text-amber-600" />
                      {selectedProject.tokenSupply.toLocaleString()}
                    </div>
                  </ReadOnlyItem>
                  <ReadOnlyItem label="流通量">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      {circulatingSupply.toLocaleString()}
                    </div>
                  </ReadOnlyItem>
                  <ReadOnlyItem label="锁定量">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-amber-600" />
                      {lockedSupply.toLocaleString()}
                    </div>
                  </ReadOnlyItem>
                  <ReadOnlyItem label="已铸造量">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-blue-600" />
                      {mintedSupply.toLocaleString()}
                    </div>
                  </ReadOnlyItem>
                </div>

              </CardContent>
            </Card>

            {isProjectListed ? (
              <Card className="border-primary/20 bg-primary/5">
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    <Sparkles className="h-4 w-4 text-primary" />
                    <span>持续运营审核</span>
                  </CardTitle>
                  <CardDescription>
                    项目已上线投资者门户，当前仅处理中介机构提交的变更审核任务。管理后台可对已展示的变更内容进行后置审核。
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {hasAdminRejectedTasks ? (
                    <div className="rounded-lg border border-red-200 bg-red-50/60 p-4">
                      <div className="flex flex-col items-center gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                          <p className="text-sm font-semibold text-red-900">存在管理后台驳回的任务，需重审</p>
                          <p className="mt-1 text-sm text-red-700">
                            管理后台对已展示的变更内容进行后置审核后驳回，请进入审核台重新审核。审核通过后将再次在投资者门户展示，管理后台可再次进行后置审核。
                          </p>
                        </div>
                        <Button onClick={() => setShowProjectReviewDialog(true)} className="bg-red-600 text-white hover:bg-red-700">
                          <ClipboardCheck className="mr-2 h-4 w-4" />
                          进入审核台重审
                        </Button>
                      </div>
                      <div className="mt-4 grid gap-3 md:grid-cols-3">
                        <ReadOnlyItem label="待重审任务">{projectDialogReviewItems.filter(item => item.adminReviewStatus === 'rejected').length}</ReadOnlyItem>
                        <ReadOnlyItem label="待审核任务">{projectDialogReviewItems.filter(item => item.status === 'pending').length}</ReadOnlyItem>
                        <ReadOnlyItem label="已通过">{projectDialogReviewItems.filter(item => item.status === 'approved' && item.adminReviewStatus !== 'rejected').length}</ReadOnlyItem>
                      </div>
                    </div>
                  ) : hasPendingIntermediaryTasks ? (
                    <div className="rounded-lg border bg-white p-4">
                      <div className="flex flex-col items-center gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">存在待审核的中介机构任务</p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            中介机构提交了新的变更内容，请进入审核台处理。审核通过后将直接在投资者门户展示。
                          </p>
                        </div>
                        <Button onClick={() => setShowProjectReviewDialog(true)} className="bg-primary text-white hover:bg-primary/90">
                          <ClipboardCheck className="mr-2 h-4 w-4" />
                          进入审核台
                        </Button>
                      </div>
                      <div className="mt-4 grid gap-3 md:grid-cols-3">
                        <ReadOnlyItem label="待审核任务">{projectDialogReviewItems.filter(item => item.status === 'pending').length}</ReadOnlyItem>
                        <ReadOnlyItem label="已通过">{projectDialogReviewItems.filter(item => item.status === 'approved').length}</ReadOnlyItem>
                        <ReadOnlyItem label="已驳回">{projectDialogReviewItems.filter(item => item.status === 'rejected').length}</ReadOnlyItem>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border bg-white p-4 text-center">
                      <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                      <p className="mt-3 text-sm font-semibold text-gray-900">当前无待审核任务</p>
                      <p className="mt-1 text-sm text-muted-foreground">项目运行正常，等待中介机构提交新的变更内容。</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : (
              <Card className="border-primary/20 bg-primary/5">
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                    <Sparkles className="h-4 w-4 text-primary" />
                    <span>项目管理主流程</span>
                  </CardTitle>
                  <CardDescription>
                    围绕单个项目按固定顺序推进：资料准备与任务审核、提交证监会审核、发起上线申请并同步提交项目基础信息资料由管理后台上线审核。
                    发行方新流程只填资产名称并选择持牌券商，后续由券商在此接管补全资料、选派中介、逐项审核后提交证监会，证监会通过后再提交一次上线审核。
                    未完成钱包资料任务并通过持牌券商复核前，本区仅作预览，不可推进。
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className={cn('space-y-4', workflowState.issuerSubmissionStage !== 'submitted_to_broker' && workflowState.investorListingStatus !== 'approved' && workflowState.issuerSubmissionStage !== 'submitted_to_admin' && 'pointer-events-none opacity-60')}>
                    <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
                      <ReadOnlyItem label="审核资料总数">{reviewStatusSummary.total}</ReadOnlyItem>
                      <ReadOnlyItem label="已通过">{reviewStatusSummary.approved}</ReadOnlyItem>
                      <ReadOnlyItem label="待审核">{reviewStatusSummary.pending}</ReadOnlyItem>
                      <ReadOnlyItem label="已驳回">{reviewStatusSummary.rejected}</ReadOnlyItem>
                      <ReadOnlyItem label="当前工作流">{getWorkflowBadgeLabel(workflowState)}</ReadOnlyItem>
                      <ReadOnlyItem label="上线准备状态">{tokenizationStatusLabel}</ReadOnlyItem>
                    </div>

                    {workflowState.investorListingStatus === 'rejected' && (
                      <div className="rounded-lg border border-red-300 bg-red-50 p-4">
                        <div className="flex items-start gap-3">
                          <XCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600" />
                          <div className="flex-1">
                            <p className="text-sm font-semibold text-red-900">管理后台已拒绝上线</p>
                            <p className="mt-1 text-xs text-red-700">
                              管理后台已拒绝该项目的上线申请，请阅读以下拒绝原因，补正资料后在下方"提交上线审核"重新发起申请。
                            </p>
                            <div className="mt-3 rounded-md border border-red-200 bg-white p-3">
                              <p className="text-xs font-medium text-red-800">拒绝原因</p>
                              <p className="mt-1 text-sm text-red-900">
                                {workflowState.latestStatusNote || '管理后台未填写具体拒绝原因，请联系平台管理员确认补正要求。'}
                              </p>
                              <p className="mt-2 text-xs text-red-600">
                                拒绝时间：{workflowState.lastUpdatedAt || '—'}　·　操作方：{workflowState.lastUpdatedBy || '管理后台'}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {linkedProduct && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <Users className="h-4 w-4 text-amber-700" />
                            <p className="text-sm font-semibold text-gray-900">指派中介机构 & 派发首发任务</p>
                          </div>
                          <Button
                            size="sm"
                            className="bg-amber-600 hover:bg-amber-700"
                            onClick={() => { setAssignIntermediaryType('law_firm'); setAssignIntermediaryId(''); setAssignTaskTemplateId(''); setAssignDueDate(''); setShowAssignIntermediaryDialog(true); }}
                          >
                            <Plus className="h-4 w-4 mr-1" />
                            指派中介机构
                          </Button>
                        </div>
                        <p className="mt-1 text-xs text-amber-800">
                          发行方新流程只选了持牌券商，其余中介（律所/会所/技术审计/基金秘书等）由券商在此指派，并按首发任务模板派发任务到各中介任务中心。
                        </p>
                        <div className="mt-3 space-y-2">
                          {dedupedServiceProviders.length === 0 ? (
                            <p className="text-xs text-slate-500">暂无已指派的服务机构，点击右上角"指派中介机构"开始选派。</p>
                          ) : (
                            dedupedServiceProviders.map((sp) => {
                              const spTasks = projectTaskAssignments.filter((a) => a.intermediaryId === sp.id);
                              const isExpanded = !!expandedProviders[sp.id];
                              const inProgressCount = spTasks.filter((a) => a.status === 'in_progress').length;
                              const completedCount = spTasks.filter((a) => a.status === 'completed').length;
                              return (
                                <div key={sp.id} className="overflow-hidden rounded-md border bg-white">
                                  <button
                                    type="button"
                                    className="flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-50"
                                    onClick={() => setExpandedProviders((prev) => ({ ...prev, [sp.id]: !prev[sp.id] }))}
                                  >
                                    <div className="flex items-center gap-2 text-sm">
                                      <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', isExpanded ? '' : '-rotate-90')} />
                                      <span className="font-medium text-gray-900">{sp.name}</span>
                                      <span className="text-xs text-slate-500">
                                        {INTERMEDIARY_TYPE_CONFIG[sp.type as AssignableIntermediaryType]?.label || sp.type}
                                        {sp.isPrimary ? ' · 主服务机构' : ''}
                                      </span>
                                      {spTasks.length > 0 && (
                                        <Badge variant="secondary" className="ml-1 text-xs">
                                          {spTasks.length} 项任务{inProgressCount > 0 ? ` · ${inProgressCount} 进行中` : ''}{completedCount > 0 ? ` · ${completedCount} 已完成` : ''}
                                        </Badge>
                                      )}
                                    </div>
                                    <div className="text-xs text-slate-500">
                                      {sp.contactPerson ? `联系人：${sp.contactPerson}` : ''}
                                      {sp.contactEmail ? ` · ${sp.contactEmail}` : ''}
                                    </div>
                                  </button>
                                  {isExpanded && (
                                    <div className="border-t bg-slate-50/50 px-3 py-2">
                                      {spTasks.length === 0 ? (
                                        <p className="py-2 text-center text-xs text-slate-400">暂无已派发任务</p>
                                      ) : (
                                        <div className="space-y-2">
                                          {spTasks.map((task) => (
                                            <div key={task.id} className="rounded border bg-white px-3 py-2">
                                              <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="text-sm font-medium text-gray-900">{task.taskType}</div>
                                                <Badge
                                                  variant="outline"
                                                  className={cn(
                                                    'text-xs',
                                                    task.status === 'completed' && 'border-emerald-300 text-emerald-700',
                                                    task.status === 'in_progress' && 'border-blue-300 text-blue-700',
                                                    task.status === 'assigned' && 'border-amber-300 text-amber-700',
                                                    task.status === 'blocked' && 'border-red-300 text-red-700',
                                                  )}
                                                >
                                                  {getAssignmentStatusLabel(task.status)}
                                                </Badge>
                                              </div>
                                              {task.description && (
                                                <p className="mt-1 text-xs text-slate-600">{task.description}</p>
                                              )}
                                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                                                <span>截止日期：{task.dueDate || '—'}</span>
                                                <span>指派人：{task.assignedBy || '—'}</span>
                                                {task.sourceRecord && <span>编号：{task.sourceRecord}</span>}
                                              </div>
                                              {task.deliverables && task.deliverables.length > 0 && (
                                                <div className="mt-1 flex flex-wrap gap-1">
                                                  {task.deliverables.map((d, idx) => (
                                                    <span key={idx} className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{d}</span>
                                                  ))}
                                                </div>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}

                    <div className="rounded-lg border bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">流程操作</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {brokerActionButtons.map((button) => {
                            const className =
                              !button.enabled
                                ? 'border-slate-200 bg-slate-100 text-slate-400 hover:bg-slate-100'
                                : button.tone === 'emerald'
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  : button.tone === 'blue'
                                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                                    : button.tone === 'amber'
                                      ? 'bg-amber-600 text-white hover:bg-amber-700'
                                      : button.active
                                        ? 'bg-primary text-white hover:bg-primary/90'
                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';

                            const onClick = () => {
                              if (!button.enabled) {
                                toast.info(button.label, { description: button.hint });
                              }
                              if (button.key === 'broker_review') return setShowProjectReviewDialog(true);
                              if (button.key === 'sfc_submit') return setShowSfcSubmitDialog(true);
                              if (button.key === 'listing_apply') return openListingSubmitDialog();
                            };

                            return (
                              <Button
                                key={button.key}
                                data-action-key={button.key}
                                aria-label={`${button.label}（${button.stateLabel}）`}
                                variant={button.enabled ? 'default' : 'outline'}
                                title={button.hint}
                                onClick={onClick}
                                className={cn('h-auto min-h-10 flex-col items-start gap-1 px-3 py-2 text-left', className)}
                              >
                                <span className="flex items-center gap-2">
                                  {button.key === 'broker_review' && <ClipboardCheck className="h-4 w-4" />}
                                  {button.key === 'sfc_submit' && <Scale className="h-4 w-4" />}
                                  {button.key === 'listing_apply' && <ExternalLink className="h-4 w-4" />}
                                  <span>{button.label}</span>
                                </span>
                                <span className="rounded border border-current/20 px-1.5 py-0.5 text-[11px] font-medium opacity-90">
                                  {button.stateLabel}
                                </span>
                              </Button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ClipboardCheck className="h-4 w-4 text-primary" />
                  项目详情总览
                </CardTitle>
                <CardDescription>
                  持牌券商可在这里查看自己负责项目的完整详情，包含发行方提交内容，以及律师事务所、会计师事务所、技术审计机构、基金秘书、合约技术服务机构、评级机构、评估机构、持牌券商等所有参与方提交的资料。
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-5 pb-2">
                  {(() => {
                          const issuerGroup = institutionReviewGroups.find((g) => g.tag === '发行方');
                          const nonIssuerGroups = (() => {
                            const groups = institutionReviewGroups.filter((g) => g.tag !== '发行方');
                            const merged: { title: string; tag: string; items: DialogReviewItem[] }[] = [];
                            const brokerItems: DialogReviewItem[] = [];
                            groups.forEach((group) => {
                              if (group.tag === '持牌券商') {
                                brokerItems.push(...group.items);
                              } else {
                                merged.push(group);
                              }
                            });
                            if (brokerItems.length > 0) {
                              merged.unshift({ title: '持牌券商', tag: '持牌券商', items: brokerItems });
                            }
                            return merged;
                          })();
                          const providerTabs = [
                            { key: 'issuer', label: '发行方', sub: `${(issuerGroup?.items || []).length} 项` },
                            ...nonIssuerGroups.map((g, i) => ({ key: `provider_${i}`, label: g.tag, sub: `${g.items.length} 项` })),
                          ];
                          const activeTabKey = overviewProviderTab || providerTabs[0]?.key || '';
                          const activeIndex = providerTabs.findIndex((t) => t.key === activeTabKey);
                          const activeGroup = activeTabKey === 'issuer' ? issuerGroup : nonIssuerGroups[activeIndex - 1];
                          return (
                            <div>
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-sm font-semibold text-gray-900">资料提供方</p>
                                  <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                                    按资料提供方切换查看。发行方、持牌券商、律师事务所、会计师事务所、技术审计机构、基金秘书、合约技术服务机构、评级机构、评估机构等提交内容都在这里集中展示。
                                  </p>
                                </div>
                                <Badge variant="outline" className="shrink-0">{providerTabs.length} 个提供方</Badge>
                              </div>
                              <div className="mt-4 flex flex-wrap gap-2.5 border-b pb-3">
                                {providerTabs.map((tab) => (
                                  <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setOverviewProviderTab(tab.key)}
                                    className={cn(
                                      'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors',
                                      activeTabKey === tab.key
                                        ? 'bg-primary text-primary-foreground shadow-sm'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                                    )}
                                  >
                                    {tab.label}
                                    <span className={cn('text-xs', activeTabKey === tab.key ? 'text-primary-foreground/70' : 'text-slate-400')}>{tab.sub}</span>
                                  </button>
                                ))}
                              </div>
                              <div className="mt-4">
                                {activeTabKey === 'issuer' && (
                                  <div className="space-y-4">
                                    {(() => {
                                      const issuerName = linkedProduct?.issuerName || selectedProject.issuer || '发行方';
                                      const storedKyb = linkedProduct?.issuerKYB;
                                      const kyb = storedKyb || {
                                        companyName: issuerName,
                                        registrationNumber: `CR-${(selectedProject.assetCode || 'RWA').slice(-6).toUpperCase()}`,
                                        jurisdiction: '香港 (Hong Kong)',
                                        registrationDate: '2023-06-15',
                                        registeredAddress: '香港中环金融街8号国际金融中心二期18楼',
                                        website: `www.${issuerName.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`,
                                        authorizedSignatory: '张伟',
                                        signatoryId: 'HK-ID-******1234',
                                        uboInfo: [
                                          { name: '李建国', ownership: '45%', id: 'HK-ID-******5678' },
                                          { name: '王秀英', ownership: '20%', id: 'HK-ID-******9012' },
                                        ],
                                      };
                                      const kybStatus = linkedProduct && (linkedProduct.status === 'approved' || linkedProduct.status === 'suspended') ? 'verified' : 'pending';
                                      return (
                                        <div className="rounded-lg bg-slate-50 p-4">
                                          <div className="mb-3 flex items-center justify-between">
                                            <p className="text-sm font-semibold text-gray-900">发行方 KYB 认证信息</p>
                                            <Badge variant={kybStatus === 'verified' ? 'default' : 'secondary'} className={kybStatus === 'verified' ? 'bg-emerald-600' : ''}>
                                              {kybStatus === 'verified' ? '已认证' : '待认证'}
                                            </Badge>
                                          </div>
                                          <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                                            <div className="space-y-1">
                                              <p className="text-xs text-slate-400">公司名称</p>
                                              <p className="text-sm text-gray-700">{kyb.companyName || linkedProduct?.issuerName || selectedProject.issuer}</p>
                                            </div>
                                            <div className="space-y-1">
                                              <p className="text-xs text-slate-400">注册编号</p>
                                              <p className="text-sm text-gray-700">{kyb.registrationNumber || '未维护'}</p>
                                            </div>
                                            <div className="space-y-1">
                                              <p className="text-xs text-slate-400">注册司法辖区</p>
                                              <p className="text-sm text-gray-700">{kyb.jurisdiction || '未维护'}</p>
                                            </div>
                                            <div className="space-y-1">
                                              <p className="text-xs text-slate-400">注册日期</p>
                                              <p className="text-sm text-gray-700">{kyb.registrationDate || '未维护'}</p>
                                            </div>
                                            <div className="space-y-1 sm:col-span-2">
                                              <p className="text-xs text-slate-400">注册地址</p>
                                              <p className="text-sm leading-6 text-gray-700">{kyb.registeredAddress || '未维护'}</p>
                                            </div>
                                            <div className="space-y-1">
                                              <p className="text-xs text-slate-400">官方网站</p>
                                              <p className="text-sm text-gray-700">{kyb.website || '未维护'}</p>
                                            </div>
                                            <div className="space-y-1">
                                              <p className="text-xs text-slate-400">授权签字人</p>
                                              <p className="text-sm text-gray-700">{kyb.authorizedSignatory || '未维护'}</p>
                                            </div>
                                            <div className="space-y-1">
                                              <p className="text-xs text-slate-400">签字人证件号</p>
                                              <p className="text-sm text-gray-700">{kyb.signatoryId || '未维护'}</p>
                                            </div>
                                            {kyb.uboInfo && kyb.uboInfo.length > 0 && (
                                              <div className="space-y-1 sm:col-span-2">
                                                <p className="text-xs text-slate-400">最终受益人（UBO）</p>
                                                <div className="space-y-1.5">
                                                  {kyb.uboInfo.map((ubo, i) => (
                                                    <p key={i} className="text-sm text-gray-700">{ubo.name}（持股 {ubo.ownership}，证件号 {ubo.id}）</p>
                                                  ))}
                                                </div>
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })()}
                                  </div>
                                )}
                                {activeTabKey !== 'issuer' && activeGroup && (
                                  <div className="space-y-4">
                                    {activeGroup.tag === '持牌券商' && (() => {
                                      const hasSubmission = Object.keys(listingSubmissionData).length > 0;
                                      const allFields = assetAttrConfig.steps
                                        .filter((s) => [1, 2, 3, 4].includes(s.id))
                                        .flatMap((s) => s.fields.filter((f) => f.enabled));
                                      const fieldLabelMap = new Map(allFields.map((f) => [f.id, f.label]));
                                      const formatValue = (fieldId: string, val: string | string[] | undefined): string => {
                                        if (val === undefined || val === '' || (Array.isArray(val) && val.length === 0)) return '未维护';
                                        if (Array.isArray(val)) {
                                          if (fieldId === 'chainAllocationSummary') {
                                            try {
                                              const map: Record<string, string> = JSON.parse(val[0] || '{}');
                                              return Object.entries(map).map(([k, v]) => `${k}: ${Number(v).toLocaleString()} 份`).join('；');
                                            } catch { return '未维护'; }
                                          }
                                          const opts = allFields.find((f) => f.id === fieldId)?.options;
                                          if (opts) return val.map((v) => opts.find((o) => o.value === v)?.label || v).join('、');
                                          return val.join('、');
                                        }
                                        if (fieldId === 'chainAllocationSummary') {
                                          try {
                                            const map: Record<string, string> = JSON.parse(val);
                                            return Object.entries(map).map(([k, v]) => `${k}: ${Number(v).toLocaleString()} 份`).join('；');
                                          } catch { return '未维护'; }
                                        }
                                        const opts = allFields.find((f) => f.id === fieldId)?.options;
                                        if (opts) return opts.find((o) => o.value === val)?.label || val;
                                        return val;
                                      };
                                      const orderedFieldIds = ['name', 'assetType', 'ticker', 'tokenSupply', 'currency', 'chains', 'chainAllocationSummary', 'totalValue', 'underlyingAsset', 'underlyingAssetJurisdiction', 'manager', 'custodian', 'auditor', 'maturity', 'description', 'riskLevel', 'nationalityList', 'investorTypes', 'holdingLimits', 'complianceMinSubscription', 'complianceMaxSubscription', 'complianceMaxHoldingPerInvestor', 'complianceMaxInvestorCount', 'blacklists'];
                                      const demoData: Record<string, string | string[]> = {
                                        name: linkedProduct?.name || selectedProject.name || '湾区物流仓储收益权',
                                        assetType: 'finance_lease',
                                        ticker: 'GBLW',
                                        tokenSupply: '35000000',
                                        currency: ['HKDR', 'USDC'],
                                        chains: ['ethereum', 'polygon'],
                                        chainAllocationSummary: JSON.stringify({ ethereum: '20000000', polygon: '15000000' }),
                                        totalValue: '50000000',
                                        underlyingAsset: '核心企业已确认应收账款、保险覆盖应收账款、保理回购增信份额',
                                        underlyingAssetJurisdiction: '香港 (Hong Kong)',
                                        manager: '湾区资产管理有限公司',
                                        custodian: '中银香港信托托管部',
                                        auditor: '德勤·关黄陈方会计师行',
                                        maturity: '36个月',
                                        description: '本资产为湾区物流仓储收益权 RWA，底层资产为核心企业已确认的应收账款组合，覆盖核心企业确权、信用保险及保理回购增信，整体风险可控，适合稳健型合格投资者。',
                                        riskLevel: 'medium',
                                        nationalityList: ['HK', 'SG'],
                                        investorTypes: 'qualified',
                                        holdingLimits: '单笔最低 1万，单笔最高 500万，累计不超过 1000万',
                                        complianceMinSubscription: '10000',
                                        complianceMaxSubscription: '5000000',
                                        complianceMaxHoldingPerInvestor: '10000000',
                                        complianceMaxInvestorCount: '200',
                                        blacklists: '系统强制接入 AML/制裁名单，包含联合国制裁名单、OFAC SDN 名单、EU 制裁名单',
                                      };
                                      const displayData = hasSubmission ? listingSubmissionData : demoData;
                                      return (
                                        <div className="rounded-lg bg-slate-50 p-4">
                                          <div className="mb-3 flex items-center justify-between">
                                            <p className="text-sm font-semibold text-gray-900">资产资料概览（上线审核提交）</p>
                                            <Badge variant="outline" className={hasSubmission ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}>
                                              {hasSubmission ? '已提交' : '演示数据'}
                                            </Badge>
                                          </div>
                                          <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                                            {orderedFieldIds.map((fieldId) => {
                                              if (!(fieldId in displayData)) return null;
                                              const label = fieldLabelMap.get(fieldId) || fieldId;
                                              const val = displayData[fieldId];
                                              const isLong = fieldId === 'description' || fieldId === 'chainAllocationSummary' || (typeof val === 'string' && val.length > 40);
                                              return (
                                                <div key={fieldId} className={cn('space-y-1', isLong && 'sm:col-span-2')}>
                                                  <p className="text-xs text-slate-400">{label}</p>
                                                  <p className="text-sm leading-6 text-gray-700">{formatValue(fieldId, val)}</p>
                                                </div>
                                              );
                                            })}
                                            {Object.keys(displayData).filter((k) => !orderedFieldIds.includes(k) && !k.startsWith('sf_')).map((fieldId) => {
                                              const label = fieldLabelMap.get(fieldId) || fieldId;
                                              const val = displayData[fieldId];
                                              return (
                                                <div key={fieldId} className="space-y-1">
                                                  <p className="text-xs text-slate-400">{label}</p>
                                                  <p className="text-sm text-gray-700">{formatValue(fieldId, val)}</p>
                                                </div>
                                              );
                                            })}
                                          </div>
                                          <div className="mt-3 space-y-1 border-t pt-3 sm:col-span-2">
                                            <p className="text-xs text-slate-400">当前状态</p>
                                            <p className="text-sm text-gray-700">{getWorkflowBadgeLabel(workflowState)}</p>
                                          </div>
                                        </div>
                                      );
                                    })()}
                                    <div className="rounded-xl border bg-slate-50 p-4">
                                      <div className="mb-3 flex items-center justify-between">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <p className="text-sm font-semibold text-gray-900">
                                            {activeGroup.tag === '持牌券商'
                                              ? (linkedProduct?.serviceProviders?.find((provider) => provider.type === 'licensed_entity')?.name
                                                || activeGroup.items[0]?.owner
                                                || activeGroup.title)
                                              : activeGroup.title}
                                          </p>
                                        </div>
                                        <Badge variant="outline">{activeGroup.items.length} 项</Badge>
                                      </div>
                                      <div className="space-y-3">
                                        {activeGroup.items.map((item) => renderOverviewReviewItem(item))}
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

<Dialog open={showProjectReviewDialog} onOpenChange={setShowProjectReviewDialog}>
<DialogContent className="h-[92vh] !w-[96vw] !max-w-[1800px] overflow-hidden p-0">
          <DialogHeader className="border-b px-6 pt-6 pb-4">
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <span>{isProjectListed ? '持续运营审核台' : '项目审核'}</span>
            </DialogTitle>
            <DialogDescription>{isProjectListed ? '审核中介机构提交的变更内容，审核通过后将直接在投资者门户展示。管理后台可进行后置审核。' : '持牌券商可在这里逐项查看发行方提交信息与各中介机构提交信息，并逐项审核。'}</DialogDescription>
          </DialogHeader>
<div className="h-[calc(92vh-96px)] overflow-y-auto px-6 pt-5 pb-6">
            <div className="space-y-5">
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-900">审核操作台</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {isProjectListed ? '请查看中介机构提交的变更内容，审核通过后将直接在投资者门户展示。管理后台可进行后置审核，驳回后将退回重审。' : '请先完成发行方与中介机构资料的逐项查看，再在此给出审核结论。只有全部资料通过且无驳回项，才可继续提交证监会审核。'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                </div>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
                {isProjectListed ? (
                  <>
                    <ReadOnlyItem label="审核资料总数">{projectDialogReviewItems.length}</ReadOnlyItem>
                    <ReadOnlyItem label="未完成">{projectDialogReviewItems.filter((item) => item.status === 'uncompleted').length}</ReadOnlyItem>
                    <ReadOnlyItem label="待重审">{projectDialogReviewItems.filter((item) => item.adminReviewStatus === 'rejected').length}</ReadOnlyItem>
                    <ReadOnlyItem label="待审核">{projectDialogReviewItems.filter((item) => item.status === 'pending').length}</ReadOnlyItem>
                    <ReadOnlyItem label="已通过">{projectDialogReviewItems.filter((item) => item.status === 'approved' && item.adminReviewStatus !== 'rejected').length}</ReadOnlyItem>
                  </>
                ) : (
                  <>
                    <ReadOnlyItem label="审核资料总数">{reviewStatusSummary.total}</ReadOnlyItem>
                    <ReadOnlyItem label="已通过">{reviewStatusSummary.approved}</ReadOnlyItem>
                    <ReadOnlyItem label="待审核">{reviewStatusSummary.pending}</ReadOnlyItem>
                    <ReadOnlyItem label="已驳回">{reviewStatusSummary.rejected}</ReadOnlyItem>
                    <ReadOnlyItem label="下一责任方">{brokerNextOwnerLabel}</ReadOnlyItem>
                    <ReadOnlyItem label="当前卡点">{brokerBlockingReason}</ReadOnlyItem>
                  </>
                )}
              </div>
            </div>

            {!isProjectListed && (
              <div className="rounded-xl border bg-white p-4">
                <p className="text-sm font-semibold text-gray-900">项目基础信息</p>
                <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                  {projectReviewSummary.map((item) => (
                    <ReadOnlyItem key={item.label} label={item.label}>{item.value}</ReadOnlyItem>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl border bg-white p-4">
              <div className="flex flex-col gap-4">
                <div>
                  <p className="text-sm font-semibold text-gray-900">{isProjectListed ? '中介机构变更审核' : '按机构维度逐项审核'}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{isProjectListed ? '查看中介机构提交的变更内容，审核通过后将直接在投资者门户展示。' : '左侧选择资料提供机构，右侧集中查看该机构在当前 RWA 项目下提交的全部资料、钱包信息与审核状态。'}</p>
                </div>
                {!isProjectListed && (
                  <div className="grid gap-2 md:grid-cols-2 2xl:grid-cols-4">
                    <ReadOnlyItem label="机构分组数">{institutionReviewGroups.length}</ReadOnlyItem>
                    <ReadOnlyItem label="各角色主服务机构">
                      {getRolePrimaryProviderSummaries(linkedProduct || { serviceProviders: [] })
                        .map((item) => `${item.label}：${item.providerName}`)
                        .join('；') || '未指定'}
                    </ReadOnlyItem>
                    <ReadOnlyItem label="净值维护机构">
                      {linkedProduct?.serviceProviders?.find((provider) => provider.isNavMaintainer)?.name || '未指定'}
                    </ReadOnlyItem>
                    <ReadOnlyItem label="部署链">{tokenizationChains.join(' / ') || '未维护'}</ReadOnlyItem>
                  </div>
                )}
              </div>
              <div className="mt-4 grid gap-4 xl:grid-cols-[280px_minmax(0,1fr)]">
                <div className="rounded-xl border bg-slate-50 p-3">
                  <p className="mb-3 text-sm font-semibold text-gray-900">{isProjectListed ? '变更提交机构' : '资料提供机构'}</p>
                  <div className="space-y-2">
                    {institutionReviewGroups.length > 0 ? institutionReviewGroups.map((group) => {
                      const isActive = activeInstitutionReviewGroup?.title === group.title;
                      const approvedCount = group.items.filter((item) => item.status === 'approved').length;
                      const pendingCount = group.items.filter((item) => item.status === 'pending').length;
                      const rejectedCount = group.items.filter((item) => item.status === 'rejected').length;
                      const adminRejectedCount = group.items.filter((item) => item.adminReviewStatus === 'rejected').length;
                      const uncompletedCount = group.items.filter((item) => item.status === 'uncompleted').length;
                      if (isProjectListed && group.tag === '发行方') return null;
                      if (isProjectListed && pendingCount === 0 && adminRejectedCount === 0 && uncompletedCount === 0) return null;
                      return (
                        <button
                          key={`${group.tag}-${group.title}`}
                          type="button"
                          onClick={() => setSelectedReviewGroupKey(group.title)}
                          className={cn(
                            'w-full rounded-lg border px-3 py-3 text-left transition-colors',
                            isActive ? 'border-primary bg-white shadow-sm' : 'border-transparent bg-white/70 hover:border-slate-200 hover:bg-white',
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-gray-900">{group.title}</p>
                              <p className="mt-1 text-xs text-muted-foreground">{group.tag}</p>
                            </div>
                            <Badge variant="outline">{group.items.length} 项</Badge>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2 text-xs">
                            {isProjectListed ? (
                              <>
                                <span className="rounded-full bg-gray-50 px-2 py-1 text-gray-700">未完成 {uncompletedCount}</span>
                                <span className="rounded-full bg-purple-50 px-2 py-1 text-purple-700">待重审 {adminRejectedCount}</span>
                                <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-700">待审核 {pendingCount}</span>
                                <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-700">已通过 {approvedCount}</span>
                              </>
                            ) : (
                              <>
                                <span className="rounded-full bg-gray-50 px-2 py-1 text-gray-700">待完成 {uncompletedCount}</span>
                                <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-700">已通过 {approvedCount}</span>
                                <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-700">待审核 {pendingCount}</span>
                                <span className="rounded-full bg-red-50 px-2 py-1 text-red-700">已驳回 {rejectedCount}</span>
                              </>
                            )}
                          </div>
                        </button>
                      );
                    }) : (
                      <div className="rounded-md border border-dashed bg-white px-3 py-4 text-sm text-muted-foreground">{isProjectListed ? '暂无中介机构变更内容' : '暂无可审核资料'}</div>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border bg-slate-50 p-4">
                  {activeInstitutionReviewGroup ? (
                    <div className="space-y-4">
                      <div className="rounded-lg bg-white p-4">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-base font-semibold text-gray-900">{activeInstitutionReviewGroup.title}</p>
                              <Badge variant="outline">{activeInstitutionReviewGroup.tag}</Badge>
                            </div>
                            <p className="mt-1 text-sm text-muted-foreground">{isProjectListed ? '查看该机构提交的变更内容，审核通过后将直接在投资者门户展示。' : '当前查看该机构在本项目下提交的全部资料与审核状态。'}</p>
                          </div>
                          {isProjectListed ? (
                            <div className="grid gap-2 sm:grid-cols-5">
                              <ReadOnlyItem label="资料总数">{activeInstitutionReviewGroup.items.length}</ReadOnlyItem>
                              <ReadOnlyItem label="未完成">{activeInstitutionReviewGroup.items.filter((item) => item.status === 'uncompleted').length}</ReadOnlyItem>
                              <ReadOnlyItem label="待重审">{activeInstitutionReviewGroup.items.filter((item) => item.adminReviewStatus === 'rejected').length}</ReadOnlyItem>
                              <ReadOnlyItem label="待审核">{activeInstitutionReviewGroup.items.filter((item) => item.status === 'pending').length}</ReadOnlyItem>
                              <ReadOnlyItem label="已通过">{activeInstitutionReviewGroup.items.filter((item) => item.status === 'approved' && item.adminReviewStatus !== 'rejected').length}</ReadOnlyItem>
                            </div>
                          ) : (
                            <div className="grid gap-2 sm:grid-cols-5">
                              <ReadOnlyItem label="资料总数">{activeInstitutionReviewGroup.items.length}</ReadOnlyItem>
                              <ReadOnlyItem label="待完成">{activeInstitutionReviewGroup.items.filter((item) => item.status === 'uncompleted').length}</ReadOnlyItem>
                              <ReadOnlyItem label="待审核">{activeInstitutionReviewGroup.items.filter((item) => item.status === 'pending').length}</ReadOnlyItem>
                              <ReadOnlyItem label="已通过">{activeInstitutionReviewGroup.items.filter((item) => item.status === 'approved' && item.adminReviewStatus !== 'rejected').length}</ReadOnlyItem>
                              <ReadOnlyItem label="已驳回">{activeInstitutionReviewGroup.items.filter((item) => item.status === 'rejected').length}</ReadOnlyItem>
                            </div>
                          )}
                        </div>
                        {!isProjectListed && activeInstitutionReviewGroup.tag === '发行方' && (
                          <div className="mt-4 rounded-lg border bg-slate-50 px-4 py-3">
                            <p className="text-sm leading-7 text-gray-700">
                              发行方：{linkedProduct?.issuerName || selectedProject.issuer}；产品：{linkedProduct?.name || selectedProject.name}；
                              代码：{linkedProduct?.code || selectedProject.assetCode}；资产类型：{linkedProduct?.type || '未同步'}；
                              底层资产：{linkedProduct?.underlyingAsset || '未维护'}；法律属地：{linkedProduct?.underlyingAssetJurisdiction || '未维护'}；
                              代币发行总量：{(linkedProduct?.tokenSupply || selectedProject.tokenSupply || 0).toLocaleString()}；
                              计价货币：{linkedProduct?.currency || '未维护'}；管理人：{linkedProduct?.manager || '未维护'}；
                              托管机构：{linkedProduct?.custodian || '未维护'}；审计机构：{linkedProduct?.auditor || '未维护'}；
                              最小认购额：{linkedProduct?.minSubscription || '未维护'}；产品说明：{linkedProduct?.description || '未维护'}；
                              当前状态：{getWorkflowBadgeLabel(workflowState)}。
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="space-y-3">
                        {activeInstitutionReviewGroup.items.map((item) => {
                          return renderDialogReviewItem(item);
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-md border border-dashed bg-white px-3 py-4 text-sm text-muted-foreground">{isProjectListed ? '暂无中介机构变更内容' : '暂无可审核资料'}</div>
                  )}
                </div>
              </div>
            </div>
          </div>
          </div>
        </DialogContent>
      </Dialog>

      <DocumentPreviewDialog
        open={!!dialogPreviewReviewItem}
        onOpenChange={(open) => !open && setPreviewReviewItemId(null)}
        document={dialogPreviewReviewItem ? {
          id: dialogPreviewReviewItem.id,
          name: dialogPreviewReviewItem.title,
          typeLabel: dialogPreviewReviewItem.category,
          source: dialogPreviewReviewItem.owner,
          updatedAt: dialogPreviewReviewItem.updatedAt,
          status: dialogPreviewReviewItem.status as 'approved' | 'pending' | 'rejected' | 'uncompleted',
          statusLabel: dialogPreviewReviewItem.status === 'approved' ? '已通过' : dialogPreviewReviewItem.status === 'rejected' ? '已驳回' : dialogPreviewReviewItem.status === 'uncompleted' ? '未完成' : '待审核',
          summary: dialogPreviewReviewItem.summary,
          previewUrl: '/documents/sample-asset-document.pdf',
          history: dialogPreviewReviewItem.history.map(h => ({
            ...h,
            isLatest: h.version === (dialogPreviewReviewItem.history[dialogPreviewReviewItem.history.length - 1]?.version),
            previewUrl: '/documents/sample-asset-document.pdf',
          })),
        } : null}
        description="持牌券商可在此查看项目内容与文件摘要，并据此逐项完成审核。"
        showDownload={true}
        onDownload={() => dialogPreviewReviewItem && handleDownloadReviewItem(dialogPreviewReviewItem.fileName)}
        contentClassName="!max-w-4xl"
        children={dialogPreviewReviewItem && (
          <>
            {dialogPreviewReviewItem.id === `${selectedProject.id}-wallet-package` && (() => {
          const demoWalletAddresses: Record<string, string> = {
            fundraising_primary: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1',
            reserve_issuer: '0x89205A4D5B6d8472bE1cE4cd8a3F69F1F4a9C2e8',
            mint_receipt_broker: '0x3F8E2a1B5c6D7e8F9a0B1c2D3e4F5a6B7c8D9e0F',
            operation_broker: '0xA1B2c3D4e5F6a7B8c9D0e1F2a3B4c5D6e7F8a9B0',
            owner_issuer: '0xC0fFee1234aBcD5678eF9012aBcD3456eF7890aB',
            agent_broker: '0xDeAd0123aBcD4567eF89012aBcD3456eF7890cD',
          };
          const displayWallets = selectedProject.wallets.length > 0 ? selectedProject.wallets : [
            { id: 'demo-1', type: 'fundraising_primary' as WalletType, label: '主募资钱包', chain: 'Ethereum', address: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1', currency: 'USDC', purpose: '项目方主募资钱包，用于接收投资者认购资金', status: 'pending' as const, updatedAt: '2026-06-16', isActive: true, isPrimary: true, approvalFile: '' },
            { id: 'demo-2', type: 'reserve_issuer' as WalletType, label: '主备用金钱包', chain: 'Ethereum', address: '0x89205A4D5B6d8472bE1cE4cd8a3F69F1F4a9C2e8', currency: 'USDC', purpose: '项目方备用金钱包，用于资金调剂与应急拨付', status: 'pending' as const, updatedAt: '2026-06-16', isActive: true, isPrimary: true, approvalFile: '' },
            { id: 'demo-3', type: 'mint_receipt_broker' as WalletType, label: 'RWA代币铸币接收钱包', chain: 'Ethereum', address: '0x3F8E2a1B5c6D7e8F9a0B1c2D3e4F5a6B7c8D9e0F', currency: 'RWA Token', purpose: '持牌券商铸币接收钱包，用于接收铸造的RWA代币', status: 'pending' as const, updatedAt: '2026-06-16', isActive: true, approvalFile: '' },
            { id: 'demo-4', type: 'operation_broker' as WalletType, label: 'RWA代币运营钱包', chain: 'Ethereum', address: '0xA1B2c3D4e5F6a7B8c9D0e1F2a3B4c5D6e7F8a9B0', currency: 'RWA Token', purpose: '持牌券商运营钱包，用于代币转让、回购等运营操作', status: 'pending' as const, updatedAt: '2026-06-16', isActive: true, approvalFile: '' },
            { id: 'demo-5', type: 'owner_issuer' as WalletType, label: 'Owner权限钱包', chain: 'Ethereum', address: '0xC0fFee1234aBcD5678eF9012aBcD3456eF7890aB', currency: 'Owner Role', purpose: '项目方Owner权限钱包，拥有合约最高管理权限', status: 'pending' as const, updatedAt: '2026-06-16', isActive: true, approvalFile: '' },
            { id: 'demo-6', type: 'agent_broker' as WalletType, label: 'Agent权限钱包', chain: 'Ethereum', address: '0xDeAd0123aBcD4567eF89012aBcD3456eF7890cD', currency: 'Agent Role', purpose: '持牌券商Agent权限钱包，用于链上操作授权与执行', status: 'pending' as const, updatedAt: '2026-06-16', isActive: true, approvalFile: '' },
          ];
          return (
            <div className="rounded-lg border-2 border-primary/20 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-primary" />
                  <p className="text-base font-semibold text-gray-900">6 类钱包地址明细</p>
                </div>
                <Badge variant="outline" className="bg-primary/5">{displayWallets.length} 个钱包 · 首发任务一次性提交</Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">由持牌券商在首发任务中一次性提交 6 类钱包地址，覆盖募资、备用金、铸币接收、运营、Owner权限、Agent权限，用于完成钱包地址报备与链上操作授权。</p>
              <div className="mt-4 space-y-3">
                {displayWallets.map((wallet) => {
                  const meta = WALLET_TYPE_META[wallet.type];
                  const demoAddr = demoWalletAddresses[wallet.type] || wallet.address;
                  return (
                    <div key={`${dialogPreviewReviewItem.id}-${wallet.id}`} className="rounded-lg border bg-slate-50 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md', meta.color)}>
                            <Wallet className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-gray-900">{wallet.label}</p>
                            <p className="mt-0.5 text-xs text-muted-foreground">{meta.label}</p>
                          </div>
                        </div>
                        <Badge className={STATUS_CONFIG[wallet.status as keyof typeof STATUS_CONFIG]?.className || 'bg-amber-100 text-amber-700'}>
                          {STATUS_CONFIG[wallet.status as keyof typeof STATUS_CONFIG]?.label || '待审核'}
                        </Badge>
                      </div>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <p className="text-xs text-slate-400">钱包地址</p>
                          <code className="block break-all rounded bg-white px-2 py-1 font-mono text-xs text-gray-700">{demoAddr || '待维护'}</code>
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs text-slate-400">链与资产</p>
                          <p className="text-sm text-gray-700">{wallet.chain || 'Ethereum'} · {wallet.currency || 'USDC'}</p>
                        </div>
                        <div className="space-y-1 sm:col-span-2">
                          <p className="text-xs text-slate-400">用途</p>
                          <p className="text-sm leading-6 text-gray-700">{wallet.purpose || '未维护'}</p>
                        </div>
                      </div>
                      {wallet.approvalFile && (
                        <p className="mt-2 break-all text-xs text-muted-foreground">钱包附件：{wallet.approvalFile}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            );
          })()}
            {dialogPreviewReviewItem.id === 'demo-合约技术服务-contract' && (
              <div className="rounded-lg border-2 border-primary/20 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="h-5 w-5 text-primary" />
                    <p className="text-base font-semibold text-gray-900">合约信息明细</p>
                  </div>
                  <Badge variant="outline" className="bg-primary/5">5 个合约 · 已部署</Badge>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">由合约技术服务机构（Starrysea Labs）录入并部署的智能合约清单，涵盖代币合约、权限管理、资金流向、白名单及预言机喂价合约。</p>
                <div className="mt-4 space-y-3">
                  {(() => {
                    const contracts = [
                      { name: 'GBLW Token 代币合约', address: '0x4A2b3C1d5E6f7A8b9C0d1E2f3A4b5C6d7E8f9A0b', chain: 'Ethereum', standard: 'ERC-3643', version: 'v1.2.0', deployTx: '0xab12cd34ef56...7890', purpose: 'RWA 代币主体合约，实现代币铸造、转移、销毁与强制合规检查' },
                      { name: '权限管理合约 (AccessManager)', address: '0x8F7e6D5c4B3a2A1b0C9d8E7f6A5b4C3d2E1f0A9b', chain: 'Ethereum', standard: '自定义', version: 'v1.0.3', deployTx: '0xcd34ef56ab12...9078', purpose: '管理 Owner / Agent / 操作员角色与权限，控制铸币、暂停、冻结等敏感操作' },
                      { name: '资金流向合约 (FundFlow)', address: '0x1a2B3c4D5e6F7a8B9c0D1e2F3a4B5c6D7e8F9a0B', chain: 'Ethereum', standard: '自定义', version: 'v1.1.0', deployTx: '0xef56ab12cd34...0789', purpose: '控制认购资金流向主募资钱包、备用金钱包及托管账户，支持拨付审批与对账' },
                      { name: '投资者白名单合约 (Whitelist)', address: '0x6D5c4B3a2A1b0C9d8E7f6A5b4C3d2E1f0A9b8F7e', chain: 'Ethereum', standard: '自定义', version: 'v2.0.1', deployTx: '0x56ab12cd34ef...8907', purpose: '链上投资者白名单，与 KYC/AML 系统联动，限制非合格投资者转账' },
                      { name: '预言机喂价合约 (PriceOracle)', address: '0x9c0D1e2F3a4B5c6D7e8F9a0B1a2B3c4D5e6F7a8B', chain: 'Ethereum', standard: 'Chainlink', version: 'v1.0.0', deployTx: '0x34ef56ab12cd...9078', purpose: '接入链下资产估值数据，为 NAV 披露与代币净值计算提供喂价' },
                    ];
                    return contracts.map((c) => (
                      <div key={c.address} className="rounded-lg border bg-slate-50 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                              <FileCode2 className="h-4 w-4" />
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-gray-900">{c.name}</p>
                              <p className="mt-0.5 text-xs text-muted-foreground">{c.standard} · {c.version} · {c.chain}</p>
                            </div>
                          </div>
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">已部署</Badge>
                        </div>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          <div className="space-y-1">
                            <p className="text-xs text-slate-400">合约地址</p>
                            <code className="block break-all rounded bg-white px-2 py-1 font-mono text-xs text-gray-700">{c.address}</code>
                          </div>
                          <div className="space-y-1">
                            <p className="text-xs text-slate-400">部署交易哈希</p>
                            <code className="block break-all rounded bg-white px-2 py-1 font-mono text-xs text-gray-700">{c.deployTx}</code>
                          </div>
                          <div className="space-y-1 sm:col-span-2">
                            <p className="text-xs text-slate-400">合约用途</p>
                            <p className="text-sm leading-6 text-gray-700">{c.purpose}</p>
                          </div>
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            )}
            {dialogPreviewReviewItem.id === 'demo-合约技术服务-token-entry' && (
              <div className="rounded-lg border-2 border-blue-200 bg-blue-50/30 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="h-5 w-5 text-blue-600" />
                    <p className="text-base font-semibold text-gray-900">代币合约信息录入详情</p>
                  </div>
                  <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">已录入 · 待审核</Badge>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">由合约技术服务机构（Starrysea Labs）根据持牌券商提供的代币参数录入的 RWA 代币合约信息，已同步至合约工作台。</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border bg-white p-4">
                    <p className="text-xs text-slate-400">代币名称</p>
                    <p className="mt-1 text-sm font-semibold text-gray-900">亚太投资级债券基金代币</p>
                  </div>
                  <div className="rounded-lg border bg-white p-4">
                    <p className="text-xs text-slate-400">代币符号</p>
                    <p className="mt-1 text-sm font-semibold text-gray-900">APBF</p>
                  </div>
                  <div className="rounded-lg border bg-white p-4">
                    <p className="text-xs text-slate-400">精度 (Decimals)</p>
                    <p className="mt-1 text-sm font-semibold text-gray-900">18</p>
                  </div>
                  <div className="rounded-lg border bg-white p-4">
                    <p className="text-xs text-slate-400">供应量 (Total Supply)</p>
                    <p className="mt-1 text-sm font-semibold text-gray-900">100,000,000 APBF</p>
                  </div>
                  <div className="rounded-lg border bg-white p-4">
                    <p className="text-xs text-slate-400">所在链</p>
                    <p className="mt-1 text-sm font-semibold text-gray-900">Ethereum</p>
                  </div>
                  <div className="rounded-lg border bg-white p-4">
                    <p className="text-xs text-slate-400">版本号</p>
                    <p className="mt-1 text-sm font-semibold text-gray-900">v1.0.0</p>
                  </div>
                  <div className="rounded-lg border bg-white p-4 sm:col-span-2">
                    <p className="text-xs text-slate-400">合约地址</p>
                    <code className="mt-1 block break-all rounded bg-slate-50 px-2 py-1 font-mono text-xs text-gray-700">0x4A2b3C1d5E6f7A8b9C0d1E2f3A4b5C6d7E8f9A0b</code>
                  </div>
                  <div className="rounded-lg border bg-white p-4 sm:col-span-2">
                    <p className="text-xs text-slate-400">合约 ABI（摘要）</p>
                    <code className="mt-1 block break-all rounded bg-slate-50 px-2 py-1 font-mono text-xs text-gray-700">{`[{"inputs":[],"name":"totalSupply","outputs":[{"type":"uint256"}],"stateMutability":"view","type":"function"},{"inputs":[],"name":"decimals","outputs":[{"type":"uint8"}],"stateMutability":"view","type":"function"},{"inputs":[{"name":"account","type":"address"}],"name":"balanceOf","outputs":[{"type":"uint256"}],"stateMutability":"view","type":"function"}]`}</code>
                  </div>
                  <div className="rounded-lg border bg-white p-4 sm:col-span-2">
                    <p className="text-xs text-slate-400">合约说明</p>
                    <p className="mt-1 text-sm leading-6 text-gray-700">基于 ERC-3643 标准的 RWA 代币合约，实现代币铸造、转移、销毁与强制合规检查，部署于 Ethereum 主网，由持牌券商审核后上线投资者门户。</p>
                  </div>
                </div>
                <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50/50 p-3 text-xs text-blue-700">
                  <p>该代币合约信息已同步至合约工作台，券商审核通过后将作为资产上线投资者门户的链上代币依据。</p>
                </div>
              </div>
            )}
          </>
        )}
        footer={dialogPreviewReviewItem && (
          <div className="flex justify-end gap-2 border-t bg-white px-6 py-4">
            <Button variant="outline" onClick={() => setPreviewReviewItemId(null)}>关闭</Button>
            <Button variant="outline" onClick={() => handleDownloadReviewItem(dialogPreviewReviewItem.fileName)}>
              <Download className="mr-2 h-4 w-4" />
              下载文件
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700"
              onClick={() => {
                setDiscloseConfirmItem(dialogPreviewReviewItem);
                setDiscloseConfirmItems([]);
                setDiscloseToInvestor(true);
              }}
            >
              通过资料
            </Button>
            <Button
              variant="destructive"
              onClick={() => openRejectReviewDialog(dialogPreviewReviewItem)}
            >
              驳回资料
            </Button>
          </div>
        )}
      />

      <Dialog open={!!rejectingReviewItem} onOpenChange={(open) => {
        if (!open) {
          setRejectingReviewItem(null);
          setRejectionReasonInput('');
          setRejectionReasonError(null);
        }
      }}>
        <DialogContent className="!max-w-lg">
          <DialogHeader>
            <DialogTitle>填写驳回原因</DialogTitle>
            <DialogDescription>
              驳回资料前必须填写原因，资料提供方将根据该原因补正后重新提交。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg border bg-slate-50 px-4 py-3">
              <p className="text-xs text-muted-foreground">当前资料</p>
              <p className="mt-1 text-sm font-medium text-gray-900">{rejectingReviewItem?.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{rejectingReviewItem?.owner} · {rejectingReviewItem?.category}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="broker-rejection-reason">驳回原因</Label>
              <Textarea
                id="broker-rejection-reason"
                value={rejectionReasonInput}
                onChange={(event) => {
                  setRejectionReasonInput(event.target.value);
                  if (rejectionReasonError) setRejectionReasonError(null);
                }}
                placeholder="请输入需要补正的问题、缺失资料或审核不通过依据"
                className="min-h-28"
              />
              {rejectionReasonError && <p className="text-xs text-red-600">{rejectionReasonError}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setRejectingReviewItem(null);
                  setRejectionReasonInput('');
                  setRejectionReasonError(null);
                }}
              >
                取消
              </Button>
              <Button variant="destructive" onClick={confirmRejectReviewItem}>
                确认驳回
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!discloseConfirmItem || discloseConfirmItems.length > 0} onOpenChange={(open) => {
        if (!open) {
          setDiscloseConfirmItem(null);
          setDiscloseConfirmItems([]);
        }
      }}>
        <DialogContent className="!max-w-lg">
          <DialogHeader>
            <DialogTitle>确认通过并设置投资者披露</DialogTitle>
            <DialogDescription>
              审核通过后，请确认是否将该资料向投资者门户披露。默认为披露状态。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg border bg-slate-50 px-4 py-3">
              <p className="text-xs text-muted-foreground">
                {discloseConfirmItem ? '当前资料' : `待批量通过资料（共 ${discloseConfirmItems.length} 项）`}
              </p>
              {discloseConfirmItem ? (
                <>
                  <p className="mt-1 text-sm font-medium text-gray-900">{discloseConfirmItem.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{discloseConfirmItem.owner} · {discloseConfirmItem.category}</p>
                </>
              ) : (
                <ul className="mt-1 space-y-1">
                  {discloseConfirmItems.slice(0, 5).map((item) => (
                    <li key={item.id} className="text-sm text-gray-900">
                      {item.title}
                      <span className="ml-1 text-xs text-muted-foreground">· {item.owner}</span>
                    </li>
                  ))}
                  {discloseConfirmItems.length > 5 && (
                    <li className="text-xs text-muted-foreground">…还有 {discloseConfirmItems.length - 5} 项</li>
                  )}
                </ul>
              )}
            </div>
            <div className="flex items-start space-x-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
              <Checkbox
                id="disclose-to-investor"
                checked={discloseToInvestor}
                onCheckedChange={(checked) => setDiscloseToInvestor(checked as boolean)}
              />
              <div className="space-y-1">
                <Label htmlFor="disclose-to-investor" className="text-sm font-medium text-gray-900">
                  向投资者门户披露
                </Label>
                <p className="text-xs text-muted-foreground">
                  勾选后，该资料将在投资者门户的项目详情页中展示；取消勾选则仅内部管理可见。
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setDiscloseConfirmItem(null);
                  setDiscloseConfirmItems([]);
                }}
              >
                取消
              </Button>
              <Button
                className="bg-emerald-600 hover:bg-emerald-700"
                onClick={() => {
                  if (discloseConfirmItem) {
                    updateDialogReviewItemStatus(discloseConfirmItem, 'approved', undefined, discloseToInvestor);
                    if (previewReviewItemId === discloseConfirmItem.id) {
                      setPreviewReviewItemId(null);
                    }
                  } else if (discloseConfirmItems.length > 0) {
                    const nextStatusMap: Record<string, DialogReviewStatus> = {};
                    discloseConfirmItems.forEach((item) => {
                      if (item.source === 'project_review') {
                        updateReviewItemStatus(item.id, 'approved', undefined, discloseToInvestor);
                      } else {
                        nextStatusMap[item.id] = 'approved';
                      }
                    });
                    if (Object.keys(nextStatusMap).length > 0) {
                      setExtraReviewStatusMap((prev) => ({ ...prev, ...nextStatusMap }));
                    }
                    setSavedAt('已批量通过待审核资料');
                    toast.success('已批量通过待审核资料', {
                      description: `本次共通过 ${discloseConfirmItems.length} 项资料。${discloseToInvestor ? '全部向投资者披露。' : '全部不向投资者披露。'}`,
                    });
                  }
                  setDiscloseConfirmItem(null);
                  setDiscloseConfirmItems([]);
                }}
              >
                确认通过
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showRemindDialog} onOpenChange={(open) => {
        if (!open) {
          setShowRemindDialog(false);
          setRemindingItem(null);
        }
      }}>
        <DialogContent className="!max-w-lg">
          <DialogHeader>
            <DialogTitle>提醒中介机构</DialogTitle>
            <DialogDescription>
              向 {remindingItem?.owner} 发送提醒，催促其尽快完成「{remindingItem?.title}」任务。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg border bg-slate-50 px-4 py-3">
              <p className="text-xs text-muted-foreground">当前任务</p>
              <p className="mt-1 text-sm font-medium text-gray-900">{remindingItem?.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{remindingItem?.owner} · {remindingItem?.category}</p>
              <p className="mt-1 text-xs text-muted-foreground">截止时间：{remindingItem?.dueAt || '未设置'}</p>
            </div>
            <div className="space-y-2">
              <Label>提醒方式</Label>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: '站内信', icon: MessageSquare },
                  { key: '邮件', icon: Mail },
                  { key: '短信', icon: Smartphone },
                ].map(({ key, icon: Icon }) => (
                  <Button
                    key={key}
                    type="button"
                    size="sm"
                    variant={remindMethods.includes(key) ? 'default' : 'outline'}
                    className={cn(remindMethods.includes(key) && 'bg-primary')}
                    onClick={() => {
                      setRemindMethods((prev) =>
                        prev.includes(key) ? prev.filter((m) => m !== key) : [...prev, key],
                      );
                    }}
                  >
                    <Icon className="mr-1 h-4 w-4" />
                    {key}
                  </Button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="remind-message">提醒内容</Label>
              <Textarea
                id="remind-message"
                value={remindMessage}
                onChange={(event) => setRemindMessage(event.target.value)}
                placeholder="请输入提醒内容"
                className="min-h-28"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowRemindDialog(false);
                  setRemindingItem(null);
                }}
              >
                取消
              </Button>
              <Button
                onClick={() => {
                  if (remindingItem) {
                    setRemindSent((prev) => ({ ...prev, [remindingItem.id]: true }));
                    setShowRemindDialog(false);
                    setRemindingItem(null);
                  }
                }}
              >
                发送提醒
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 证监会审核弹框：是否通过 + 审核通过图片 */}
      <Dialog open={showSfcSubmitDialog} onOpenChange={(open) => { if (!open) { setShowSfcSubmitDialog(false); setSfcReviewApproved(''); setSfcReviewImage(''); } }}>
        <DialogContent className="!max-w-xl">
          <DialogHeader>
            <DialogTitle>证监会审核</DialogTitle>
            <DialogDescription>
              请选择证监会审核结论，如审核通过可上传审核通过图片作为凭证（非必填）。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>是否通过证监会审核 <span className="text-red-500">*</span></Label>
              <div className="flex gap-3">
                <button
                  type="button"
                  className={cn(
                    'flex flex-1 items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium transition-colors',
                    sfcReviewApproved === 'yes'
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                  )}
                  onClick={() => setSfcReviewApproved('yes')}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  是，审核通过
                </button>
                <button
                  type="button"
                  className={cn(
                    'flex flex-1 items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium transition-colors',
                    sfcReviewApproved === 'no'
                      ? 'border-red-500 bg-red-50 text-red-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                  )}
                  onClick={() => setSfcReviewApproved('no')}
                >
                  <XCircle className="h-4 w-4" />
                  否，审核未通过
                </button>
              </div>
            </div>
            {sfcReviewApproved === 'yes' && (
              <div className="space-y-2">
                <Label>提交审核通过图片（非必填）</Label>
                <input
                  ref={sfcReviewImageInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleSfcReviewImageSelect(file);
                    e.target.value = '';
                  }}
                />
                {sfcReviewImage ? (
                  <div className="relative rounded-md border bg-white p-2">
                    <img src={sfcReviewImage} alt="审核通过图片" className="max-h-48 w-full rounded object-contain" />
                    <Button
                      size="sm"
                      variant="outline"
                      className="absolute right-2 top-2"
                      onClick={() => setSfcReviewImage('')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => sfcReviewImageInputRef.current?.click()}
                    className="group flex w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-6 text-center transition-colors hover:border-amber-400 hover:bg-amber-50/50"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors group-hover:bg-amber-100 group-hover:text-amber-600">
                      <ImagePlus className="h-5 w-5" />
                    </div>
                    <p className="mt-2 text-sm font-medium text-slate-700">
                      点击上传审核通过图片
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      支持 JPG / PNG / WebP · 最大 5MB
                    </p>
                  </button>
                )}
              </div>
            )}
            <div className="rounded-lg border bg-slate-50 p-3 text-xs text-slate-600">
              <p>提交后将记录证监会审核结论。审核通过后才能发起上线投资者门户申请并同步提交项目基础信息资料，由管理后台进行单次上线审核。</p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => { setShowSfcSubmitDialog(false); setSfcReviewApproved(''); setSfcReviewImage(''); }}>取消</Button>
            <Button className="bg-amber-600 hover:bg-amber-700" disabled={!sfcReviewApproved || sfcSubmitting} onClick={submitSfcReview}>
              <Scale className="h-4 w-4 mr-1" />
              {sfcSubmitting ? '提交中…' : '确认审核结论'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* 提交上线审核确认弹框 */}
      <Dialog open={showListingSubmitDialog} onOpenChange={(open) => { if (!open) { setShowListingSubmitDialog(false); } }}>
        <DialogContent className="!max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>提交管理后台上线审核</DialogTitle>
            <DialogDescription>
              请根据管理后台资产属性配置逐项填写上线审核资料，填写完整后提交管理后台审核。通过后资产将上线投资者门户。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
          <div>
            <div className="flex flex-wrap gap-2 border-b pb-2">
              {([
                { key: 'overview', label: listingConfigSteps.overview?.title || '资产概况' },
                { key: 'underlying', label: listingConfigSteps.underlying?.title || '底层资产' },
                { key: 'token', label: listingConfigSteps.token?.title || '代币参数' },
                { key: 'compliance', label: listingConfigSteps.compliance?.title || '合规配置' },
              ] as const).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setListingFormTab(tab.key)}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                    listingFormTab === tab.key
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {listingFormTab === 'overview' && listingConfigSteps.overview && (
              <div className="space-y-4">
                {listingConfigSteps.overview.fields.filter((f) => f.enabled).map((field) => {
                  if (field.id === 'assetType') {
                    const currentVal = (listingFormData[field.id] as string) || '';
                    return (
                      <div key={field.id} className="space-y-2">
                        <Label>{field.label} {field.required && <span className="text-red-500">*</span>}</Label>
                        {field.description && <p className="text-xs text-slate-400">{field.description}</p>}
                        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                          {listingAssetTypes.map((at) => (
                            <button
                              key={at.id}
                              type="button"
                              onClick={() => updateListingForm(field.id, at.id)}
                              className={cn(
                                'rounded-lg border-2 p-3 text-left transition-all',
                                currentVal === at.id ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white hover:border-slate-300',
                              )}
                            >
                              <p className="text-sm font-medium text-slate-900">{at.label}</p>
                              <p className="text-xs text-slate-400">{at.labelEn}</p>
                            </button>
                          ))}
                        </div>
                        {listingFormErrors[field.id] && <p className="text-xs text-red-500">{listingFormErrors[field.id]}</p>}
                      </div>
                    );
                  }
                  if (field.id === 'bannerImage') {
                    const bannerValue = (listingFormData[field.id] as string) || '';
                    const handleBannerFileSelect = (file: File) => {
                      if (!file.type.startsWith('image/')) {
                        toast.error('请上传图片格式的文件');
                        return;
                      }
                      if (file.size > 5 * 1024 * 1024) {
                        toast.error('图片大小不能超过 5MB');
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () => {
                        updateListingForm(field.id, reader.result as string);
                      };
                      reader.readAsDataURL(file);
                    };
                    return (
                      <div key={field.id} className="space-y-2">
                        <Label>{field.label} {field.required && <span className="text-red-500">*</span>}</Label>
                        {field.description && <p className="text-xs text-slate-400">{field.description}</p>}
                        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
                          <p className="text-xs text-amber-800">
                            <span className="font-medium">推荐图片尺寸：1200 × 224 像素</span>
                            （宽 1200px，高 224px，宽高比约 5:1）
                          </p>
                          <p className="mt-0.5 text-xs text-amber-700">
                            该图片将作为投资者门户-资产详情页顶部的 Banner 宣传图，按 object-cover 模式裁剪展示（桌面端高度 224px，移动端高度 192px）。建议上传 2 倍尺寸（2400 × 448）以保证高清屏显示清晰。支持 JPG / PNG / WebP，单张不超过 5MB。
                          </p>
                        </div>
                        <input
                          ref={bannerInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleBannerFileSelect(file);
                            e.target.value = '';
                          }}
                        />
                        {bannerValue ? (
                          <div className="space-y-2">
                            <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                              <img
                                src={bannerValue}
                                alt="Banner 预览"
                                className="h-28 w-full object-cover"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                              <div className="absolute bottom-2 left-3 flex items-center gap-2">
                                <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
                                  <CheckCircle2 className="mr-1 h-3 w-3" />
                                  已上传
                                </Badge>
                                <span className="text-xs text-white/90">预览效果（按 5:1 宽高比展示）</span>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => bannerInputRef.current?.click()}
                              >
                                <Pencil className="mr-1 h-4 w-4" />
                                替换图片
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="border-red-200 text-red-700 hover:bg-red-50"
                                onClick={() => updateListingForm(field.id, '')}
                              >
                                <Trash2 className="mr-1 h-4 w-4" />
                                删除
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => bannerInputRef.current?.click()}
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.currentTarget.classList.add('border-emerald-400', 'bg-emerald-50');
                            }}
                            onDragLeave={(e) => {
                              e.currentTarget.classList.remove('border-emerald-400', 'bg-emerald-50');
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.currentTarget.classList.remove('border-emerald-400', 'bg-emerald-50');
                              const file = e.dataTransfer.files?.[0];
                              if (file) handleBannerFileSelect(file);
                            }}
                            className="group flex w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition-colors hover:border-emerald-400 hover:bg-emerald-50/50"
                          >
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors group-hover:bg-emerald-100 group-hover:text-emerald-600">
                              <ImagePlus className="h-6 w-6" />
                            </div>
                            <p className="mt-3 text-sm font-medium text-slate-700">
                              点击上传或拖拽 Banner 宣传图到此区域
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              推荐 1200 × 224 像素 · 支持 JPG / PNG / WebP · 最大 5MB
                            </p>
                          </button>
                        )}
                      </div>
                    );
                  }
                  return (
                    <div key={field.id} className="space-y-1">
                      <Label>{field.label} {field.required && <span className="text-red-500">*</span>}</Label>
                      <Input
                        value={(listingFormData[field.id] as string) || ''}
                        onChange={(e) => updateListingForm(field.id, e.target.value)}
                        placeholder={field.placeholder}
                      />
                      {listingFormErrors[field.id] && <p className="text-xs text-red-500">{listingFormErrors[field.id]}</p>}
                    </div>
                  );
                })}
                {(() => {
                  const selectedTypeId = listingFormData['assetType'] as string;
                  if (!selectedTypeId) return null;
                  const selectedType = listingAssetTypes.find((t) => t.id === selectedTypeId);
                  if (!selectedType || !selectedType.specificFields || selectedType.specificFields.length === 0) return null;
                  return (
                    <div className="border-t pt-4">
                      <p className="text-sm font-medium text-slate-900 mb-3">{selectedType.label} 特有信息</p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {selectedType.specificFields.filter((f) => f.enabled).map((sf) => (
                          <div key={sf.id} className="space-y-1">
                            <Label>{sf.label} {sf.required && <span className="text-red-500">*</span>}</Label>
                            {sf.type === 'textarea' ? (
                              <Textarea
                                value={(listingFormData[`sf_${sf.name}`] as string) || ''}
                                onChange={(e) => updateListingForm(`sf_${sf.name}`, e.target.value)}
                                placeholder={sf.placeholder}
                                rows={2}
                              />
                            ) : (
                              <Input
                                type={sf.type === 'number' ? 'number' : 'text'}
                                value={(listingFormData[`sf_${sf.name}`] as string) || ''}
                                onChange={(e) => updateListingForm(`sf_${sf.name}`, e.target.value)}
                                placeholder={sf.placeholder}
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {listingFormTab === 'underlying' && listingConfigSteps.underlying && (
              <div className="space-y-3">
                {listingConfigSteps.underlying.fields.filter((f) => f.enabled && f.id !== 'assetSpecificFields' && f.id !== 'assetAllocation').map((field) => {
                  const val = (listingFormData[field.id] as string) || '';
                  const inputType = field.dataType === 'number' || field.dataType === 'currency' || field.dataType === 'percentage' ? 'number' : field.dataType === 'date' ? 'date' : 'text';
                  return (
                    <div key={field.id} className="space-y-1">
                      <Label>{field.label} {field.required && <span className="text-red-500">*</span>}</Label>
                      {field.description && <p className="text-xs text-slate-400">{field.description}</p>}
                      {field.dataType === 'textarea' ? (
                        <Textarea
                          value={val}
                          onChange={(e) => updateListingForm(field.id, e.target.value)}
                          placeholder={field.placeholder}
                          rows={2}
                        />
                      ) : (
                        <div className="relative">
                          <Input
                            type={inputType}
                            value={val}
                            onChange={(e) => updateListingForm(field.id, e.target.value)}
                            placeholder={field.placeholder}
                          />
                          {field.unit && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{field.unit}</span>}
                        </div>
                      )}
                      {listingFormErrors[field.id] && <p className="text-xs text-red-500">{listingFormErrors[field.id]}</p>}
                    </div>
                  );
                })}
              </div>
            )}

            {listingFormTab === 'token' && listingConfigSteps.token && (() => {
              const chainsField = listingConfigSteps.token.fields.find((f) => f.id === 'chains');
              const chainsValue = (Array.isArray(listingFormData['chains']) ? listingFormData['chains'] : (listingFormData['chains'] ? [listingFormData['chains'] as string] : [])) as string[];
              const chainOptions = chainsField?.options || [];
              const chainAllocRaw = listingFormData['chainAllocationSummary'] as string | undefined;
              const chainAllocMap: Record<string, string> = chainAllocRaw ? (() => { try { return JSON.parse(chainAllocRaw); } catch { return {}; } })() : {};
              return (
              <div className="space-y-3">
                {listingConfigSteps.token.fields.filter((f) => f.enabled && f.id !== 'chainAllocationSummary' && f.id !== 'minSubscription' && f.id !== 'maxSubscription' && f.id !== 'description').map((field) => {
                  const val = listingFormData[field.id];
                  if (field.id === 'chains') {
                    return (
                      <div key={field.id} className="space-y-2">
                        <Label>{field.label} {field.required && <span className="text-red-500">*</span>}</Label>
                        {field.description && <p className="text-xs text-slate-400">{field.description}</p>}
                        <div className="flex flex-wrap gap-2">
                          {chainOptions.map((opt) => {
                            const selected = chainsValue.includes(opt.value);
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  const next = selected ? chainsValue.filter((v) => v !== opt.value) : [...chainsValue, opt.value];
                                  updateListingForm(field.id, next);
                                  const nextAlloc: Record<string, string> = {};
                                  for (const v of next) nextAlloc[v] = chainAllocMap[v] || '';
                                  updateListingForm('chainAllocationSummary', JSON.stringify(nextAlloc));
                                }}
                                className={cn(
                                  'rounded-lg border-2 px-3 py-2 text-left transition-all',
                                  selected ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white hover:border-slate-300',
                                )}
                              >
                                <p className="text-sm font-medium text-slate-900">{opt.label}</p>
                              </button>
                            );
                          })}
                        </div>
                        {chainsValue.length > 0 && (
                          <div className="space-y-2 rounded-lg border bg-slate-50 p-3">
                            <Label>分链发行量配置</Label>
                            <p className="text-xs text-slate-400">为已选择的每条链分别填写发行量，各链发行量之和应等于代币发行总量。</p>
                            <div className="space-y-2">
                              {chainsValue.map((chainId) => {
                                const opt = chainOptions.find((o) => o.value === chainId);
                                return (
                                  <div key={chainId} className="flex items-center gap-2">
                                    <span className="w-24 shrink-0 text-sm text-slate-700">{opt?.label || chainId}</span>
                                    <Input
                                      type="number"
                                      value={chainAllocMap[chainId] || ''}
                                      onChange={(e) => {
                                        const next = { ...chainAllocMap, [chainId]: e.target.value };
                                        updateListingForm('chainAllocationSummary', JSON.stringify(next));
                                      }}
                                      placeholder="如：10000000"
                                      className="h-9"
                                    />
                                    <span className="shrink-0 text-xs text-slate-400">份</span>
                                  </div>
                                );
                              })}
                            </div>
                            {(() => {
                              const total = Object.values(chainAllocMap).reduce((sum, v) => sum + (Number(v) || 0), 0);
                              return total > 0 ? (
                                <p className="text-xs text-slate-500">各链发行量合计：<span className="font-medium text-slate-700">{total.toLocaleString()} 份</span></p>
                              ) : null;
                            })()}
                          </div>
                        )}
                        {listingFormErrors[field.id] && <p className="text-xs text-red-500">{listingFormErrors[field.id]}</p>}
                      </div>
                    );
                  }
                  if (field.options && field.options.length > 0) {
                    const isMultiple = field.selectionMode === 'multiple';
                    const currentArr = isMultiple ? (Array.isArray(val) ? val : []) : [];
                    const currentSingle = !isMultiple ? (val as string) || '' : '';
                    return (
                      <div key={field.id} className="space-y-2">
                        <Label>{field.label} {field.required && <span className="text-red-500">*</span>}</Label>
                        {field.description && <p className="text-xs text-slate-400">{field.description}</p>}
                        {field.enumDisplay === 'cards' ? (
                          <div className="flex flex-wrap gap-2">
                            {field.options.map((opt) => {
                              const selected = isMultiple ? currentArr.includes(opt.value) : currentSingle === opt.value;
                              const disabled = field.locked && !selected;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => {
                                    if (isMultiple) {
                                      updateListingForm(field.id, selected ? currentArr.filter((v) => v !== opt.value) : [...currentArr, opt.value]);
                                    } else {
                                      updateListingForm(field.id, opt.value);
                                    }
                                  }}
                                  className={cn(
                                    'rounded-lg border-2 px-3 py-2 text-left transition-all',
                                    selected ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white hover:border-slate-300',
                                    disabled && 'cursor-not-allowed opacity-50',
                                  )}
                                >
                                  <p className="text-sm font-medium text-slate-900">{opt.label}</p>
                                  {opt.description && <p className="text-xs text-slate-400">{opt.description}</p>}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <Select
                            value={currentSingle}
                            onValueChange={(v) => updateListingForm(field.id, v)}
                          >
                            <SelectTrigger><SelectValue placeholder="请选择" /></SelectTrigger>
                            <SelectContent>
                              {field.options.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        {listingFormErrors[field.id] && <p className="text-xs text-red-500">{listingFormErrors[field.id]}</p>}
                      </div>
                    );
                  }
                  const inputType = field.dataType === 'number' || field.dataType === 'currency' || field.dataType === 'percentage' ? 'number' : field.dataType === 'date' ? 'date' : 'text';
                  return (
                    <div key={field.id} className="space-y-1">
                      <Label>{field.label} {field.required && <span className="text-red-500">*</span>}</Label>
                      {field.description && <p className="text-xs text-slate-400">{field.description}</p>}
                      {field.dataType === 'textarea' ? (
                        <Textarea
                          value={(val as string) || ''}
                          onChange={(e) => updateListingForm(field.id, e.target.value)}
                          placeholder={field.placeholder}
                          rows={2}
                        />
                      ) : (
                        <div className="relative">
                          <Input
                            type={inputType}
                            value={(val as string) || ''}
                            onChange={(e) => updateListingForm(field.id, e.target.value)}
                            placeholder={field.placeholder}
                          />
                          {field.unit && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{field.unit}</span>}
                        </div>
                      )}
                      {listingFormErrors[field.id] && <p className="text-xs text-red-500">{listingFormErrors[field.id]}</p>}
                    </div>
                  );
                })}
                <p className="text-xs text-slate-400">代币参数仅作为上线审核资料字段，不触发平台部署合约。</p>
              </div>
              );
            })()}

            {listingFormTab === 'compliance' && listingConfigSteps.compliance && (() => {
              const step = listingConfigSteps.compliance;
              const modules = step.meta?.complianceModules || [];
              const fieldMap = new Map(step.fields.map((f) => [f.id, f]));
              if (modules.length === 0) {
                return (
                  <div className="space-y-3">
                    {step.fields.filter((f) => f.enabled && f.id !== 'holdingLimits').map((field) => {
                      const val = (listingFormData[field.id] as string) || '';
                      return (
                        <div key={field.id} className="space-y-1">
                          <Label>{field.label} {field.required && <span className="text-red-500">*</span>}</Label>
                          <Input
                            value={val}
                            onChange={(e) => updateListingForm(field.id, e.target.value)}
                            placeholder={field.placeholder}
                            disabled={field.locked}
                          />
                          {listingFormErrors[field.id] && <p className="text-xs text-red-500">{listingFormErrors[field.id]}</p>}
                        </div>
                      );
                    })}
                  </div>
                );
              }
              return (
                <div className="space-y-4">
                  {modules.map((mod) => {
                    const modFields = mod.fieldIds.map((fid) => fieldMap.get(fid)).filter((f): f is NonNullable<typeof f> => !!f && f.enabled && f.id !== 'holdingLimits');
                    return (
                      <div key={mod.id} className={cn('rounded-lg border p-4', mod.borderColor || 'border-slate-200')}>
                        <p className="text-sm font-semibold text-slate-900">{mod.title}</p>
                        <p className="text-xs text-slate-400 mb-3">{mod.description}</p>
                        {mod.displayMode === 'readonly' ? (
                          <p className="text-xs text-slate-500 italic">该模块为系统强制接入，仅在投资者门户展示，发行流程中不可修改。</p>
                        ) : (
                          <div className="grid gap-3 sm:grid-cols-2">
                            {modFields.map((field) => {
                              const val = listingFormData[field.id];
                              if (field.options && field.options.length > 0) {
                                const isMultiple = field.selectionMode === 'multiple';
                                const currentArr = isMultiple ? (Array.isArray(val) ? val : []) : [];
                                const currentSingle = !isMultiple ? (val as string) || '' : '';
                                return (
                                  <div key={field.id} className={cn('space-y-2', isMultiple && 'sm:col-span-2')}>
                                    <Label>{field.label} {field.required && <span className="text-red-500">*</span>}</Label>
                                    {field.enumDisplay === 'cards' ? (
                                      <div className="flex flex-wrap gap-2">
                                        {field.options.map((opt) => {
                                          const selected = isMultiple ? currentArr.includes(opt.value) : currentSingle === opt.value;
                                          const disabled = field.locked && !selected;
                                          return (
                                            <button
                                              key={opt.value}
                                              type="button"
                                              disabled={disabled}
                                              onClick={() => {
                                                if (isMultiple) {
                                                  updateListingForm(field.id, selected ? currentArr.filter((v) => v !== opt.value) : [...currentArr, opt.value]);
                                                } else {
                                                  updateListingForm(field.id, opt.value);
                                                }
                                              }}
                                              className={cn(
                                                'rounded-lg border-2 px-3 py-1.5 text-left transition-all',
                                                selected ? 'border-emerald-500 bg-emerald-50' : 'border-slate-200 bg-white hover:border-slate-300',
                                                disabled && 'cursor-not-allowed opacity-50',
                                              )}
                                            >
                                              <span className="text-sm font-medium text-slate-900">{opt.label}</span>
                                              {opt.description && <span className="ml-1 text-xs text-slate-400">{opt.description}</span>}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <Select value={currentSingle} onValueChange={(v) => updateListingForm(field.id, v)}>
                                        <SelectTrigger><SelectValue placeholder="请选择" /></SelectTrigger>
                                        <SelectContent>
                                          {field.options.map((opt) => (
                                            <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    )}
                                    {listingFormErrors[field.id] && <p className="text-xs text-red-500">{listingFormErrors[field.id]}</p>}
                                  </div>
                                );
                              }
                              const inputType = field.dataType === 'number' || field.dataType === 'currency' || field.dataType === 'percentage' ? 'number' : field.dataType === 'date' ? 'date' : 'text';
                              return (
                                <div key={field.id} className="space-y-1">
                                  <Label>{field.label} {field.required && <span className="text-red-500">*</span>}</Label>
                                  <div className="relative">
                                    <Input
                                      type={inputType}
                                      value={(val as string) || ''}
                                      onChange={(e) => updateListingForm(field.id, e.target.value)}
                                      placeholder={field.placeholder}
                                      disabled={field.locked}
                                    />
                                    {field.unit && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{field.unit}</span>}
                                  </div>
                                  {listingFormErrors[field.id] && <p className="text-xs text-red-500">{listingFormErrors[field.id]}</p>}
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

            <div className="flex items-center justify-between rounded-lg border bg-slate-50 p-3">
              <div className="text-xs text-slate-600">
                <p>证监会审批状态：<span className="font-medium text-emerald-600">已通过</span></p>
                <p className="mt-0.5">表单字段严格参照管理后台「资产属性配置」动态渲染。管理后台通过后资产直接上线投资者门户。</p>
              </div>
              <Badge variant={listingFormValid ? 'default' : 'secondary'} className="shrink-0">
                {listingFormValid ? '资料已齐' : `还差 ${listingFormErrorCount} 项`}
              </Badge>
            </div>
          </div>
          {(() => {
            const tabOrder = ['overview', 'underlying', 'token', 'compliance'] as const;
            const currentTabIndex = tabOrder.indexOf(listingFormTab);
            const isLastTab = currentTabIndex === tabOrder.length - 1;
            return (
              <div className="flex items-center justify-between gap-2">
                <div>
                  {currentTabIndex > 0 && (
                    <Button
                      variant="outline"
                      onClick={() => setListingFormTab(tabOrder[currentTabIndex - 1])}
                    >
                      上一步
                    </Button>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setShowListingSubmitDialog(false)}>取消</Button>
                  {isLastTab ? (
                    <Button
                      className="bg-emerald-600 hover:bg-emerald-700"
                      disabled={listingSubmitting}
                      onClick={handleListingSubmitClick}
                    >
                      <ExternalLink className="h-4 w-4 mr-1" />
                      {listingSubmitting ? '签名提交中…' : '签名并提交上线审核'}
                    </Button>
                  ) : (
                    <Button
                      className="bg-slate-900 hover:bg-slate-800"
                      onClick={() => setListingFormTab(tabOrder[currentTabIndex + 1])}
                    >
                      下一步
                    </Button>
                  )}
                </div>
              </div>
            );
          })()}
          </div>
        </DialogContent>
      </Dialog>

      {/* 签名并提交上线审核 - 钱包签名弹窗（使用 Radix Dialog，正确处理 portal 和焦点管理） */}
      <Dialog open={showListingSignOverlay} onOpenChange={(open) => { if (!listingSubmitting) setShowListingSignOverlay(open); }}>
        <DialogContent className="max-w-lg" showCloseButton={false} onInteractOutside={(e) => { if (listingSubmitting) e.preventDefault(); }}>
            <DialogTitle className="sr-only">签名并提交上线审核</DialogTitle>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">签名并提交上线审核</h3>
              {!listingSubmitting && (
                <button className="text-slate-400 hover:text-slate-600" onClick={() => setShowListingSignOverlay(false)}>✕</button>
              )}
            </div>
            <div className="space-y-4">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                <p className="text-xs font-medium text-emerald-900">本资产应连接的 Agent 权限钱包地址</p>
                <p className="mt-1 break-all font-mono text-xs text-emerald-950">{brokerAgentWalletAddress}</p>
              </div>
              <div className="rounded-lg border bg-white p-3">
                <p className="text-sm font-medium text-gray-900">签名钱包连接状态</p>
                {listingWalletConnected ? (
                  <div className="mt-2 space-y-1 text-xs text-slate-600">
                    <p>连接钱包：<span className="font-mono">{listingWalletAddress}</span></p>
                    <p>连接方式：{listingWalletMethod === 'plugin' ? '插件钱包' : 'WalletConnect'}</p>
                    <p className="text-emerald-600">已连接，点击下方按钮签名并提交。</p>
                  </div>
                ) : listingWalletError ? (
                  <div className="mt-2 space-y-2">
                    <div className="rounded-md border border-red-200 bg-red-50/80 p-2.5 text-xs text-red-700">
                      <div className="flex items-start gap-1.5">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <div className="space-y-1">
                          <p className="font-medium text-red-800">钱包地址不匹配</p>
                          <p>当前连接钱包：<span className="font-mono break-all">{listingWalletError.address}</span></p>
                          <p>应连接的 Agent 权限钱包：<span className="font-mono break-all text-red-900">{brokerAgentWalletAddress}</span></p>
                          <p>请断开当前钱包，切换至正确的 Agent 权限钱包后重新连接。</p>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => connectListingWallet(listingWalletError.method)}>
                        <RefreshCw className="h-4 w-4 mr-1" />重新连接{listingWalletError.method === 'plugin' ? '（插件钱包）' : '（WalletConnect）'}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => connectListingWallet(listingWalletError.method === 'plugin' ? 'walletconnect' : 'plugin')}>
                        {listingWalletError.method === 'plugin' ? <Smartphone className="h-4 w-4 mr-1" /> : <Wallet className="h-4 w-4 mr-1" />}
                        换一种方式连接
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => connectListingWallet('plugin')}>
                      <Wallet className="h-4 w-4 mr-1" />插件钱包连接
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => connectListingWallet('walletconnect')}>
                      <Smartphone className="h-4 w-4 mr-1" />WalletConnect 连接
                    </Button>
                  </div>
                )}
              </div>
              <div className="rounded-lg border bg-slate-50 p-3 text-xs text-slate-600">
                <p>签名后将提交资产概况、底层资产信息、代币参数与合规信息到管理后台进行单次上线审核，通过后资产将上线投资者门户。</p>
              </div>
              <div className="flex items-center justify-between gap-2">
                <Button variant="outline" disabled={listingSubmitting} onClick={() => setShowListingSignOverlay(false)}>
                  <ArrowLeft className="h-4 w-4 mr-1" />返回修改
                </Button>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700"
                  disabled={!listingWalletConnected || listingSubmitting}
                  onClick={confirmListingSubmit}
                >
                  <ShieldCheck className="h-4 w-4 mr-1" />
                  {listingSubmitting ? '签名提交中…' : '确认签名并提交'}
                </Button>
              </div>
            </div>
        </DialogContent>
      </Dialog>

      {/* 指派中介机构 + 派发首发任务弹框 */}
      <Dialog open={showAssignIntermediaryDialog} onOpenChange={setShowAssignIntermediaryDialog}>
        <DialogContent className="!max-w-xl">
          <DialogHeader>
            <DialogTitle>指派中介机构 & 派发首发任务</DialogTitle>
            <DialogDescription>
              选择中介类型与机构，将其加入本项目服务机构，并按首发任务模板派发任务到其任务中心。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label>中介类型</Label>
              <Select value={assignIntermediaryType} onValueChange={(v) => { setAssignIntermediaryType(v as AssignableIntermediaryType); setAssignIntermediaryId(''); setAssignTaskTemplateId(''); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ASSIGNABLE_INTERMEDIARY_TYPES.filter((t) => t !== 'licensed_entity').map((t) => (
                    <SelectItem key={t} value={t}>{INTERMEDIARY_TYPE_CONFIG[t].label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>选择机构</Label>
              <Select value={assignIntermediaryId} onValueChange={setAssignIntermediaryId}>
                <SelectTrigger><SelectValue placeholder={assignableIntermediaryOptions.length ? '请选择已审核通过的机构' : '该类型暂无已审核机构'} /></SelectTrigger>
                <SelectContent>
                  {assignableIntermediaryOptions.map((item) => (
                    <SelectItem key={item.id} value={item.id}>{item.name}{item.contactPerson ? ` · ${item.contactPerson}` : ''}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>首发任务模板（可选，留空则派发该类型全部启用模板）</Label>
              <Select value={assignTaskTemplateId} onValueChange={setAssignTaskTemplateId}>
                <SelectTrigger><SelectValue placeholder="使用该类型全部启用模板" /></SelectTrigger>
                <SelectContent>
                  {assignableTaskTemplates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name} · {t.taskType}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {assignableTaskTemplates.length === 0 && (
                <p className="text-xs text-amber-700">该类型暂无启用的首发任务模板，将在管理后台"首发任务模板配置"中创建后可选。</p>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowAssignIntermediaryDialog(false)}>取消</Button>
            <Button className="bg-amber-600 hover:bg-amber-700" onClick={handleAssignIntermediary}>
              <Plus className="h-4 w-4 mr-1" />指派并派发任务
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      </div>
  );
}
