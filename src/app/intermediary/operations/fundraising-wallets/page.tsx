'use client';

import { useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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
import { getRolePrimaryProviderSummaries, getStoredProducts } from '@/lib/product-utils';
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
import { toast } from 'sonner';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';

const BROKER_REVIEW_STATUS_STORAGE_KEY = 'starrysea_broker_review_status_map';

type BrokerWorkflowActionConfig = {
  key: 'broker_review' | 'initial_review_submit' | 'tokenization_apply' | 'listing_apply';
  label: string;
  enabled: boolean;
  active: boolean;
  tone: 'slate' | 'emerald' | 'blue';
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

  if (workflowState.investorListingStatus === 'pending_admin_review') {
    return {
      launch: { label: '待上线审核', className: 'bg-emerald-100 text-emerald-700' },
      execution: { label: '待后台审核上线', className: 'bg-emerald-100 text-emerald-700' },
    };
  }

  if (workflowState.investorListingStatus === 'ready_to_apply') {
    return {
      launch: { label: '待申请上线', className: 'bg-blue-100 text-blue-700' },
      execution: { label: '待申请上线投资者门户', className: 'bg-blue-100 text-blue-700' },
    };
  }

  if (workflowState.tokenizationStatus === 'tokenizing') {
    return {
      launch: { label: '代币化进行中', className: 'bg-purple-100 text-purple-700' },
      execution: { label: '管理后台部署合约中', className: 'bg-purple-100 text-purple-700' },
    };
  }

  if (workflowState.adminInitialReviewStatus === 'approved' && workflowState.tokenizationStatus === 'pending_tokenization') {
    return {
      launch: { label: '待RWA代币化', className: 'bg-sky-100 text-sky-700' },
      execution: { label: '待提交代币化申请', className: 'bg-sky-100 text-sky-700' },
    };
  }

  if (workflowState.issuerSubmissionStage === 'submitted_to_admin') {
    return {
      launch: { label: '待后台首发审核', className: 'bg-violet-100 text-violet-700' },
      execution: { label: '等待后台审核', className: 'bg-violet-100 text-violet-700' },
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
  };

  const [projects, setProjects] = useState(INITIAL_PROJECTS);
const [selectedProjectId, setSelectedProjectId] = useState(INITIAL_PROJECTS[1].id);
const [savedAt, setSavedAt] = useState<string | null>(null);
const [showTokenizationDialog, setShowTokenizationDialog] = useState(false);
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
  const workflowSignal = useRwaWorkflowStateSignal();

  const selectedProject = projects.find(project => project.id === selectedProjectId) || projects[0];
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
    workflowState.adminInitialReviewStatus === 'approved' &&
    workflowState.tokenizationStatus === 'pending_tokenization';

  useEffect(() => {
    const readyProject = INITIAL_PROJECTS[1];
    const existing = getStoredRwaWorkflowStates().find((item) => item.assetId === readyProject.assetId);
    if (existing) return;
    const product = getStoredProducts().find((entry) => entry.id === readyProject.assetId);
    upsertRwaWorkflowState(readyProject.assetId, {
      collaborationStatus: 'ready_for_broker_review',
      issuerSubmissionStage: 'submitted_to_broker',
      adminInitialReviewStatus: 'pending',
      tokenizationStatus: 'not_ready',
      investorListingStatus: 'not_ready',
      latestStatusNote: '发行方已提交持牌券商后台审核，可由持牌券商逐项审核资料并确认代币化信息。',
      lastUpdatedBy: '系统',
    }, product);
    setWorkflowVersion((prev) => prev + 1);
  }, []);

  useEffect(() => {
    setExtraReviewStatusMap(readBrokerReviewStatusMap(selectedProject.assetId));
  }, [selectedProject.assetId]);

  useEffect(() => {
    writeBrokerReviewStatusMap(selectedProject.assetId, extraReviewStatusMap);
  }, [extraReviewStatusMap, selectedProject.assetId]);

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
        description: '由发行方提交的估值复核报告，用于支持本项目首发审核的估值资料环节。',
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
          description: item.summary || `由${item.owner}提交的${item.title}，用于支持本项目首发审核的对应环节。`,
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
title: '首次代币化 6 类钱包资料包',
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
fileName: walletPackageApprovalFile || `${selectedProject.assetCode}_首次代币化钱包资料包.pdf`,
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

    return Array.from(groups.entries())
      .sort(([a], [b]) => {
        const aIndex = providerOrder.indexOf(a);
        const bIndex = providerOrder.indexOf(b);
        if (aIndex >= 0 && bIndex >= 0) return aIndex - bIndex;
        if (aIndex >= 0) return -1;
        if (bIndex >= 0) return 1;
        return a.localeCompare(b, 'zh-CN');
      })
      .map(([, value]) => value);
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
    () => projectDialogReviewItems.find((item) => item.id === previewReviewItemId) || null,
    [previewReviewItemId, projectDialogReviewItems],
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
                    if (item.status === 'approved' && !isAdminRejected) {
                      updateDialogReviewItemStatus(item, 'approved');
                    } else {
                      updateDialogReviewItemStatus(item, 'approved');
                    }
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
        description: '首次代币化钱包任务包只需上传一份文件，所有钱包共用该附件提交至持牌券商项目审核台流转。',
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

const submitAdminInitialReview = () => {
    if (!reviewStatusSummary.reviewReady) {
      toast.error('请先完成项目资料审核', {
        description: reviewStatusSummary.rejected > 0 ? '当前仍有被驳回资料待补正。' : '当前仍有待审核资料未处理。',
      });
      return;
    }
    if (!mintReady) {
      toast.error('请先完成六类钱包与权限钱包配置', {
        description: '所有当前启用的钱包需先完成录入并提交审核。',
      });
      return;
    }
    upsertRwaWorkflowState(selectedProject.assetId, {
      collaborationStatus: 'ready_for_admin_review',
      issuerSubmissionStage: 'submitted_to_admin',
      adminInitialReviewStatus: 'pending',
      tokenizationStatus: 'pending_admin_initial_review',
      latestStatusNote: '持牌券商已审核项目所有参与方资料，并提交管理后台进行首发审核。',
      lastUpdatedBy: '持牌券商',
    });
    updateProject(project => ({
      ...project,
      mintStatus: 'ready_to_mint',
      launchStatus: 'ready',
      mintNote: '持牌券商已完成项目复核并提交管理后台首发审核。',
    }));
    setSavedAt('已提交管理后台首发审核');
    setWorkflowVersion((prev) => prev + 1);
    toast.success('已提交管理后台首发审核', {
      description: '管理后台资产中心会看到该项目进入首发审核队列。',
    });
  };

  const submitTokenizationApplication = () => {
    if (workflowState.adminInitialReviewStatus !== 'approved') {
      toast.error('请先等待管理后台完成首发审核');
      return;
    }
    if (!reviewStatusSummary.reviewReady || !mintReady) {
      toast.error('当前仍不满足 RWA代币化申请条件', {
        description: '请先确认项目资料逐项审核完成，并确保六类钱包已配置就绪。',
      });
      return;
    }
    upsertRwaWorkflowState(selectedProject.assetId, {
      tokenizationStatus: 'tokenizing',
      latestStatusNote: '持牌券商已提交 RWA 代币化申请，等待管理后台执行合约部署。',
      lastUpdatedBy: '持牌券商',
    });
    updateProject(project => ({
      ...project,
      mintStatus: 'minting',
      launchStatus: 'ready',
      mintNote: '持牌券商已提交 RWA 代币化申请，管理后台正在执行合约部署。',
    }));
    setSavedAt('已提交RWA代币化申请，等待管理后台部署');
    setShowTokenizationDialog(false);
    setWorkflowVersion((prev) => prev + 1);
    toast.success('RWA代币化申请已提交', {
      description: '管理后台将根据当前项目资料和钱包配置执行合约部署。',
    });
  };

  const requestInvestorPortalListing = () => {
    if (workflowState.tokenizationStatus !== 'tokenized') {
      toast.error('项目尚未完成 RWA代币化', {
        description: '请先等待管理后台完成合约部署，再申请上线投资者门户。',
      });
      return;
    }
    upsertRwaWorkflowState(selectedProject.assetId, {
      investorListingStatus: 'pending_admin_review',
      latestStatusNote: '持牌券商已提交投资者门户上线申请，等待管理后台审核。',
      lastUpdatedBy: '持牌券商',
    });
    setWorkflowVersion((prev) => prev + 1);
    setSavedAt('已申请上线投资者门户');
    toast.success('已申请上线投资者门户', {
      description: '管理后台将继续审核该项目的投资者门户上线申请。',
    });
  };

const updateReviewItemStatus = (itemId: string, status: 'approved' | 'rejected', rejectionReason?: string) => {
    setExtraReviewStatusMap((prev) => ({ ...prev, [itemId]: status }));
    updateProject((project) => ({
      ...project,
      reviewItems: (project.reviewItems || []).map((item) => (
        item.id === itemId
          ? {
              ...item,
              status,
              updatedAt: '刚刚',
              history: item.history.map((historyItem, index) => (
                index === item.history.length - 1
                  ? {
                      ...historyItem,
                      status,
                      updatedAt: '刚刚',
summary: status === 'approved' ? '持牌券商已审核通过。' : `持牌券商已驳回，待资料提供方补正。驳回原因：${rejectionReason || '未填写'}`,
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

const updateDialogReviewItemStatus = (item: DialogReviewItem, status: 'approved' | 'rejected', rejectionReason?: string) => {
    if (item.source === 'project_review') {
updateReviewItemStatus(item.id, status, rejectionReason);
      return;
    }
    setExtraReviewStatusMap((prev) => ({ ...prev, [item.id]: status }));
    setSavedAt(status === 'approved' ? '已通过项目资料审核' : '已驳回项目资料');
toast.success(status === 'approved' ? '已通过项目资料审核' : '已驳回项目资料', {
description: status === 'rejected' ? `${item.owner} 提交的「${item.title}」已驳回。原因：${rejectionReason}` : `${item.owner} 提交的「${item.title}」已更新审核状态。`,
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

    const nextStatusMap: Record<string, DialogReviewStatus> = {};
    pendingItems.forEach((item) => {
      if (item.source === 'project_review') {
        updateReviewItemStatus(item.id, 'approved');
      } else {
        nextStatusMap[item.id] = 'approved';
      }
    });

    if (Object.keys(nextStatusMap).length > 0) {
      setExtraReviewStatusMap((prev) => ({ ...prev, ...nextStatusMap }));
    }
    setSavedAt('已批量通过待审核资料');
    toast.success('已批量通过待审核资料', {
      description: `本次共通过 ${pendingItems.length} 项资料。`,
    });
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

  const canSubmitAdminInitialReview =
    walletTaskSummary.canEnterProjectManagement &&
    mintReady &&
    reviewStatusSummary.reviewReady &&
    workflowState.issuerSubmissionStage === 'submitted_to_broker' &&
    workflowState.adminInitialReviewStatus !== 'approved' &&
    workflowState.tokenizationStatus !== 'tokenized';

  const canSubmitTokenizationApplication =
    walletTaskSummary.canEnterProjectManagement &&
    mintReady &&
    reviewStatusSummary.reviewReady &&
    workflowState.adminInitialReviewStatus === 'approved' &&
    workflowState.tokenizationStatus === 'pending_tokenization';

  const workflowActionSteps = useMemo(() => {
    return [
      {
        key: 'broker_review',
        title: '1. 项目审核',
        description: '先逐项审核发行方与各中介机构提交的全部资料。',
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
          workflowState.adminInitialReviewStatus !== 'approved',
      },
      {
        key: 'initial_review_submit',
        title: '2. 提交管理后台首发审核',
        description: '审核资料无误后，提交管理后台进行首发审核。',
        state:
          workflowState.adminInitialReviewStatus === 'approved'
            ? '已通过'
            : workflowState.issuerSubmissionStage === 'submitted_to_admin'
              ? '待后台首发审核'
            : canSubmitAdminInitialReview
              ? '可提交'
              : '未就绪',
        active:
          workflowState.issuerSubmissionStage === 'submitted_to_broker' &&
          workflowState.adminInitialReviewStatus !== 'approved',
      },
      {
        key: 'tokenization_apply',
        title: '3. 提交代币化申请',
        description: '管理后台首发审核通过后，由持牌券商发起RWA代币化申请。',
        state:
          workflowState.tokenizationStatus === 'tokenized'
            ? '已完成'
            : workflowState.tokenizationStatus === 'tokenizing'
              ? '部署合约中'
            : canSubmitTokenizationApplication
              ? '可提交'
              : '未开始',
        active:
          workflowState.adminInitialReviewStatus === 'approved' &&
          workflowState.tokenizationStatus === 'pending_tokenization',
      },
      {
        key: 'listing_apply',
        title: '4. 申请上线投资者门户',
        description: '合约部署完成后，由持牌券商申请上线投资者门户，随后等待管理后台审核。',
        state:
          workflowState.investorListingStatus === 'approved'
            ? '已上线'
            : workflowState.investorListingStatus === 'pending_admin_review'
              ? '待上线申请审核'
            : workflowState.investorListingStatus === 'ready_to_apply'
                ? '待申请上线投资者门户'
                : '未开始',
        active: workflowState.investorListingStatus === 'ready_to_apply',
      },
    ];
  }, [canSubmitAdminInitialReview, canSubmitTokenizationApplication, reviewStatusSummary, workflowState]);

  const brokerNextOwnerLabel =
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
                  : walletTaskSummary.pending > 0
                    ? '发行方'
                    : '持牌券商';

  const brokerBlockingReason =
    workflowState.investorListingStatus === 'pending_admin_review'
      ? '已提交投资者门户上线申请，当前等待管理后台审核。'
      : workflowState.investorListingStatus === 'ready_to_apply'
        ? '项目已完成RWA代币化，当前待持牌券商申请上线投资者门户。'
        : workflowState.tokenizationStatus === 'tokenizing'
          ? 'RWA代币化申请已提交，当前由管理后台执行合约部署。'
          : workflowState.adminInitialReviewStatus === 'approved' && workflowState.tokenizationStatus === 'pending_tokenization'
            ? '管理后台首发审核已通过，当前可由持牌券商提交RWA代币化申请。'
            : workflowState.issuerSubmissionStage === 'submitted_to_admin'
              ? '项目已提交管理后台首发审核，当前等待后台处理。'
              : walletTaskSummary.rejected > 0
                ? '首次代币化钱包任务中存在被发行方驳回项，需补正后重新提交。'
              : walletTaskSummary.draft > 0
    ? '仍有首次代币化钱包任务未在任务中心完成，暂不可进入后续项目管理流程。'
              : walletTaskSummary.pending > 0
                ? '首次代币化钱包任务已提交，当前等待持牌券商复核通过后再进入后续项目管理流程。'
              : reviewStatusSummary.rejected > 0
      ? '存在被驳回资料，需等待发行方或相关中介机构补正后再继续推进。'
        : reviewStatusSummary.pending > 0
          ? '仍有项目资料未完成审核，需先完成全部逐项审核。'
          : !mintReady
            ? '六类钱包或权限钱包尚未完成启用配置并通过审核。'
            : '当前可继续推进下一步。';

  const currentPrimaryAction = useMemo(() => {
    if (!walletTaskSummary.canEnterProjectManagement) {
      return {
        key: 'broker_review',
        label: '当前主动作：完成首次代币化钱包任务并等待持牌券商复核',
        hint: walletTaskSummary.pending > 0
        ? '六类钱包任务已在任务中心提交，请等待复核通过后再进入后续项目管理流程。'
          : walletTaskSummary.rejected > 0
            ? '存在被驳回的钱包任务，请先补正并重新提交。'
          : '请先到任务中心完成六类钱包与权限钱包维护及资料上传。这是发行方指派给持牌券商的首次代币化前置任务。',
      };
    }
    if (workflowState.investorListingStatus === 'pending_admin_review') {
      return {
        key: 'listing_apply',
        label: '当前主动作：等待管理后台审核上线申请',
        hint: '持牌券商已提交投资者门户上线申请，当前等待管理后台审核。',
      };
    }
    if (workflowState.investorListingStatus === 'ready_to_apply') {
      return {
        key: 'listing_apply',
        label: '当前主动作：提交投资者门户上线申请',
        hint: '项目已完成RWA代币化，当前应由持牌券商向管理后台提交投资者门户上线申请。',
      };
    }
    if (workflowState.tokenizationStatus === 'tokenizing') {
      return {
        key: 'tokenization_apply',
        label: '当前主动作：等待管理后台完成合约部署',
        hint: 'RWA代币化申请已提交，当前由管理后台执行合约部署。',
      };
    }
    if (canSubmitTokenizationApplication) {
      return {
        key: 'tokenization_apply',
        label: '当前主动作：提交RWA代币化申请',
        hint: '管理后台首发审核已通过，当前应提交RWA代币化申请，由管理后台执行合约部署。',
      };
    }
    if (canSubmitAdminInitialReview) {
      return {
        key: 'initial_review_submit',
        label: '当前主动作：提交管理后台首发审核',
        hint: '发行方与参与方资料、逐项审核结果及钱包配置已齐备，当前应提交管理后台进入首发审核阶段。',
      };
    }
    if (workflowState.issuerSubmissionStage === 'submitted_to_broker' || reviewStatusSummary.pending > 0 || reviewStatusSummary.rejected > 0) {
      return {
        key: 'broker_review',
        label: '当前主动作：逐项审核发行方与参与方资料',
        hint: '请先逐项审核发行方与各参与机构提交的资料，确认无误后再推进管理后台首发审核。',
      };
    }
    return {
      key: 'broker_review',
      label: '当前主动作：等待发行方提交持牌券商复核',
      hint: '项目尚未进入持牌券商执行阶段，当前应等待发行方完成协作收集、内部复核并提交复核。',
    };
  }, [
    canSubmitAdminInitialReview,
    canSubmitTokenizationApplication,
    walletTaskSummary.canEnterProjectManagement,
    walletTaskSummary.pending,
    walletTaskSummary.rejected,
    reviewStatusSummary.pending,
    reviewStatusSummary.rejected,
    workflowState.adminInitialReviewStatus,
    workflowState.investorListingStatus,
    workflowState.issuerSubmissionStage,
    workflowState.tokenizationStatus,
  ]);

  const brokerActionButtons = useMemo<BrokerWorkflowActionConfig[]>(() => [
    {
      key: 'broker_review',
      label: '进入项目审核台',
      enabled: walletTaskSummary.canEnterProjectManagement,
      active: currentPrimaryAction.key === 'broker_review',
      tone: 'slate',
      hint: !walletTaskSummary.canEnterProjectManagement
        ? '需先完成首次代币化钱包任务，并经持牌券商复核通过后，才能进入项目审核台。'
        : workflowState.issuerSubmissionStage === 'submitted_to_admin' ||
            workflowState.adminInitialReviewStatus === 'approved' ||
            workflowState.tokenizationStatus !== 'not_ready' ||
            workflowState.investorListingStatus !== 'not_ready'
          ? '当前可查看已审核资料、历史结论和参与方提交内容。'
          : '查看并逐项审核发行方与各中介机构提交的资料。',
      stateLabel:
        currentPrimaryAction.key === 'broker_review'
          ? '当前步骤'
          : !walletTaskSummary.canEnterProjectManagement
            ? '未到步骤'
            : workflowState.issuerSubmissionStage === 'submitted_to_admin' ||
                workflowState.adminInitialReviewStatus === 'approved' ||
                workflowState.tokenizationStatus !== 'not_ready' ||
                workflowState.investorListingStatus !== 'not_ready'
              ? '查看区'
              : '可执行',
    },
    {
      key: 'initial_review_submit',
      label: '提交管理后台首发审核',
      enabled: canSubmitAdminInitialReview,
      active: currentPrimaryAction.key === 'initial_review_submit',
      tone: 'emerald',
      hint: canSubmitAdminInitialReview ? '发行方已通过钱包任务，且资料审核已完成，可提交管理后台首发审核。' : '未到提交管理后台首发审核步骤，或前置条件未满足。',
      stateLabel:
        workflowState.adminInitialReviewStatus === 'approved'
          ? '已完成'
          : workflowState.issuerSubmissionStage === 'submitted_to_admin'
            ? '审核中'
          : currentPrimaryAction.key === 'initial_review_submit'
            ? '当前步骤'
            : canSubmitAdminInitialReview
              ? '可执行'
              : '未到步骤',
    },
    {
      key: 'tokenization_apply',
      label: '提交RWA代币化申请',
      enabled: canSubmitTokenizationApplication,
      active: currentPrimaryAction.key === 'tokenization_apply',
      tone: 'blue',
      hint: canSubmitTokenizationApplication ? '管理后台首发审核已通过，可提交RWA代币化申请。' : '未到提交RWA代币化申请步骤。',
      stateLabel:
        workflowState.tokenizationStatus === 'tokenized' || workflowState.investorListingStatus !== 'not_ready'
          ? '已完成'
          : workflowState.tokenizationStatus === 'tokenizing'
            ? '处理中'
            : currentPrimaryAction.key === 'tokenization_apply'
              ? '当前步骤'
              : canSubmitTokenizationApplication
                ? '可执行'
                : '未到步骤',
    },
    {
      key: 'listing_apply',
      label: '申请上线投资者门户',
      enabled: workflowState.investorListingStatus === 'ready_to_apply',
      active: currentPrimaryAction.key === 'listing_apply',
      tone: 'emerald',
      hint: workflowState.investorListingStatus === 'ready_to_apply' ? '项目已完成RWA代币化，可申请上线投资者门户。' : '未到申请上线投资者门户步骤。',
      stateLabel:
        workflowState.investorListingStatus === 'approved'
          ? '已完成'
          : workflowState.investorListingStatus === 'pending_admin_review'
            ? '审核中'
            : currentPrimaryAction.key === 'listing_apply'
              ? '当前步骤'
              : workflowState.investorListingStatus === 'ready_to_apply'
                ? '可执行'
                : '未到步骤',
    },
  ], [
    canSubmitAdminInitialReview,
    canSubmitTokenizationApplication,
    currentPrimaryAction.key,
    walletTaskSummary.canEnterProjectManagement,
    workflowState.adminInitialReviewStatus,
    workflowState.investorListingStatus,
    workflowState.tokenizationStatus,
  ]);

  const effectiveMintStatus = useMemo(() => {
    const status = workflowState.tokenizationStatus;
    if (status === 'tokenized') return 'minted';
    if (status === 'tokenizing') return 'minting';
    return selectedProject.mintStatus;
  }, [workflowState.tokenizationStatus, selectedProject.mintStatus]);

  const tokenizationStatusLabel = useMemo(() => {
    const status = workflowState.tokenizationStatus;
    if (status === 'tokenized') return '已完成铸造';
    if (status === 'tokenizing') return '铸造中';
    if (status === 'pending_tokenization') return '待发起铸造';
    if (status === 'pending_admin_initial_review') return '待管理后台首发审核';
    if (status === 'not_ready') {
      if (!walletTaskSummary.canEnterProjectManagement) return '待钱包准备';
      return '待发起铸造';
    }
    return MINT_STATUS_CONFIG[selectedProject.mintStatus].label;
  }, [workflowState.tokenizationStatus, walletTaskSummary.canEnterProjectManagement, selectedProject.mintStatus]);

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
          <h1 className="text-2xl font-bold text-gray-900">项目管理与代币化执行</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            当前页面已拆为两段：先完成发行方指派的首次代币化钱包任务，并经持牌券商复核通过；随后才进入后续项目管理、项目审核、首发审核提交流程。运营数据总览已独立到「运营数据仪表」页面。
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
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
<p className="text-sm text-muted-foreground">先选项目，首次代币化钱包维护与资料上传需在任务中心完成，通过后再进入项目管理主流程。</p>
          </div>
          <Badge variant="outline" className="w-fit">当前项目：{selectedProject.assetCode}</Badge>
        </div>

        <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
<Card>
<CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                <span>持牌运营项目</span>
                <PhaseGoalBadge>一期</PhaseGoalBadge>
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
                      <PhaseGoalBadge>一期</PhaseGoalBadge>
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
                    <PhaseGoalBadge>一期</PhaseGoalBadge>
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
                    <PhaseGoalBadge>一期</PhaseGoalBadge>
                  </CardTitle>
                  <CardDescription>
                    围绕单个项目按固定顺序推进：项目审核、提交管理后台首发审核、提交RWA代币化申请、申请上线投资者门户并等待管理后台审核。
                    未完成上方首次代币化钱包任务并通过持牌券商复核前，本区仅作预览，不可推进。
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className={cn('space-y-4', !walletTaskSummary.canEnterProjectManagement && 'pointer-events-none opacity-60')}>
                    <div className="grid gap-3 xl:grid-cols-4">
                      {workflowActionSteps.map((step) => (
                        <div
                          key={step.key}
                          className={cn(
                            'rounded-lg border bg-white p-4',
                            step.active && 'border-primary/40 bg-primary/5',
                            step.state === '待后台首发审核' && 'border-amber-200 bg-amber-50/60',
                            step.state === '部署合约中' && 'border-purple-200 bg-purple-50/60',
                            step.state === '已通过' && 'border-emerald-200 bg-emerald-50/60',
                            step.state === '已完成' && 'border-emerald-200 bg-emerald-50/60',
                            step.state === '已上线' && 'border-emerald-200 bg-emerald-50/60',
                            step.state === '可提交' && 'border-blue-200 bg-blue-50/60',
                            step.state === '待申请上线投资者门户' && 'border-blue-200 bg-blue-50/60',
                            step.state === '待补正' && 'border-red-200 bg-red-50/60',
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-gray-900">{step.title}</p>
                            </div>
                            <Badge variant="outline" className={cn(
                              step.state === '已完成' || step.state === '已通过' || step.state === '已上线' ? 'border-emerald-200 text-emerald-700' :
                              step.state === '可提交' || step.state === '待申请上线投资者门户' ? 'border-blue-200 text-blue-700' :
                              step.state === '审核中' || step.state === '进行中' || step.state === '待后台首发审核' ? 'border-amber-200 text-amber-700' :
                              step.state === '部署合约中' ? 'border-purple-200 text-purple-700' :
                              step.state === '待补正' ? 'border-red-200 text-red-700' :
                              'border-slate-200 text-slate-600'
                            )}>
                              {step.state}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
                      <ReadOnlyItem label="审核资料总数">{reviewStatusSummary.total}</ReadOnlyItem>
                      <ReadOnlyItem label="已通过">{reviewStatusSummary.approved}</ReadOnlyItem>
                      <ReadOnlyItem label="待审核">{reviewStatusSummary.pending}</ReadOnlyItem>
                      <ReadOnlyItem label="已驳回">{reviewStatusSummary.rejected}</ReadOnlyItem>
                      <ReadOnlyItem label="当前工作流">{getWorkflowBadgeLabel(workflowState)}</ReadOnlyItem>
                      <ReadOnlyItem label="代币化状态">{tokenizationStatusLabel}</ReadOnlyItem>
                    </div>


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
                                    : button.active
                                      ? 'bg-primary text-white hover:bg-primary/90'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50';

                            const onClick = () => {
                              if (button.key === 'broker_review') return setShowProjectReviewDialog(true);
                              if (button.key === 'initial_review_submit') return submitAdminInitialReview();
                              if (button.key === 'tokenization_apply') return setShowTokenizationDialog(true);
                              if (button.key === 'listing_apply') return requestInvestorPortalListing();
                            };

                            return (
                              <Button
                                key={button.key}
                                data-action-key={button.key}
                                aria-label={`${button.label}（${button.stateLabel}）`}
                                variant={button.enabled ? 'default' : 'outline'}
                                disabled={!button.enabled}
                                title={button.hint}
                                onClick={onClick}
                                className={cn('h-auto min-h-10 flex-col items-start gap-1 px-3 py-2 text-left', className)}
                              >
                                <span className="flex items-center gap-2">
                                  {button.key === 'broker_review' && <ClipboardCheck className="h-4 w-4" />}
                                  {button.key === 'initial_review_submit' && <ShieldCheck className="h-4 w-4" />}
                                  {button.key === 'tokenization_apply' && <Coins className="h-4 w-4" />}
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
                      <div className="mt-3 grid gap-3 md:grid-cols-2">
                        <div className="rounded-lg border bg-slate-50 p-3">
                          <p className="text-xs text-muted-foreground">下一责任方</p>
                          <p className="mt-2 text-sm font-semibold text-gray-900">{brokerNextOwnerLabel}</p>
                        </div>
                        <div className="rounded-lg border bg-slate-50 p-3">
                          <p className="text-xs text-muted-foreground">当前卡点 / 说明</p>
                          <p className="mt-2 text-sm font-semibold text-gray-900">{brokerBlockingReason}</p>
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
                  持牌券商可在这里查看自己负责项目的完整详情，包含发行方提交内容，以及律师事务所、会计师事务所、基金秘书、持牌券商等所有参与方提交的资料。
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Accordion type="single" collapsible className="w-full" defaultValue={undefined}>
                  <AccordionItem value="project-overview" className="border rounded-xl px-4">
                    <AccordionTrigger className="text-left">
                      <div>
                        <p className="text-sm font-semibold text-gray-900">展开查看项目全量资料</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          默认收起。这里仅用于查看发行方与各参与方提交的完整资料，不提供审核动作；审核请进入下方“项目审核台”。
                        </p>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-4 pb-2">
                        <div className="rounded-lg border border-primary/15 bg-primary/5 p-4">
                          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                            <div>
                              <p className="text-sm font-semibold text-gray-900">项目全量资料视图</p>
                              <p className="mt-1 text-sm text-muted-foreground">
                                这里用于先完整查看项目基础信息、发行方资料和各参与方交付内容。需要逐项给出通过/驳回结论时，请进入下方的“项目审核台”。
                              </p>
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                              <ReadOnlyItem label="资料提供方">{institutionReviewGroups.length} 组</ReadOnlyItem>
                              <ReadOnlyItem label="当前工作流">{getWorkflowBadgeLabel(workflowState)}</ReadOnlyItem>
                              <ReadOnlyItem label="部署链">{tokenizationChains.join(' / ') || '未维护'}</ReadOnlyItem>
                              <ReadOnlyItem label="各角色主服务机构">
                                {getRolePrimaryProviderSummaries(linkedProduct || { serviceProviders: [] })
                                  .map((item) => `${item.label}：${item.providerName}`)
                                  .join('；') || '未指定'}
                              </ReadOnlyItem>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl border bg-white p-4">
                          <p className="text-sm font-semibold text-gray-900">发行方提交信息</p>
                          <div className="mt-3 rounded-lg bg-slate-50 px-4 py-3">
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
                          <div className="mt-3 space-y-3">
                            {institutionReviewGroups
                              .filter((group) => group.tag === '发行方')
                              .flatMap((group) => group.items)
                              .map((item) => renderOverviewReviewItem(item))}
                          </div>
                        </div>

                        <div className="rounded-xl border bg-white p-4">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-gray-900">各参与方提交信息</p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                按资料提供机构分组查看。持牌券商自己的运营资料、钱包资料，律师事务所、会计师事务所、基金秘书等提交内容都在这里集中展示。
                              </p>
                            </div>
                            <Badge variant="outline">{institutionReviewGroups.filter((group) => group.tag !== '发行方').length} 家机构</Badge>
                          </div>
                          <div className="mt-3 space-y-4">
                            {(() => {
                              const nonIssuerGroups = institutionReviewGroups.filter((group) => group.tag !== '发行方');
                              const mergedGroups: { title: string; tag: string; items: DialogReviewItem[] }[] = [];
                              const brokerItems: DialogReviewItem[] = [];
                              nonIssuerGroups.forEach((group) => {
                                if (group.tag === '持牌券商') {
                                  brokerItems.push(...group.items);
                                } else {
                                  mergedGroups.push(group);
                                }
                              });
                              if (brokerItems.length > 0) {
                                mergedGroups.unshift({
                                  title: '持牌券商',
                                  tag: '持牌券商',
                                  items: brokerItems,
                                });
                              }
                              return mergedGroups;
                            })().map((group) => (
                              <div key={`overview-${group.tag}-${group.title}`} className="rounded-xl border bg-slate-50 p-4">
                                <div className="mb-3 flex items-center justify-between">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-semibold text-gray-900">{group.tag}</p>
                                    <Badge variant="outline">{group.title}</Badge>
                                  </div>
                                  <Badge variant="outline">{group.items.length} 项</Badge>
                                </div>
                                <div className="space-y-3">
                                  {group.items.map((item) => renderOverviewReviewItem(item))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <Dialog open={showTokenizationDialog} onOpenChange={setShowTokenizationDialog}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>RWA代币化确认</DialogTitle>
            <DialogDescription>
              请确认代币关键信息（部署链、分链发行量、合约地址、代币参数）与六类钱包配置。确认无误后提交RWA代币化申请，由管理后台执行合约部署。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            <div className="rounded-xl border bg-slate-50 p-4">
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                <ReadOnlyItem label="项目">{selectedProject.name}</ReadOnlyItem>
                <ReadOnlyItem label="资产代码">{selectedProject.assetCode}</ReadOnlyItem>
                <ReadOnlyItem label="代币简称">{linkedAssetView?.ticker || linkedProduct?.ticker || linkedProduct?.code || selectedProject.assetCode}</ReadOnlyItem>
                <ReadOnlyItem label="代币标准">RWA Security Token</ReadOnlyItem>
                <ReadOnlyItem label="铸造总量">{selectedProject.tokenSupply.toLocaleString()}</ReadOnlyItem>
                <ReadOnlyItem label="流通量">{circulatingSupply.toLocaleString()}</ReadOnlyItem>
                <ReadOnlyItem label="锁定量">{lockedSupply.toLocaleString()}</ReadOnlyItem>
                <ReadOnlyItem label="当前状态">{getWorkflowBadgeLabel(workflowState)}</ReadOnlyItem>
                <ReadOnlyItem label="合约地址" className="md:col-span-2 lg:col-span-4">
                  <code className="block break-all font-mono text-sm">{linkedAssetView?.contractAddress || '待链上部署后生成'}</code>
                </ReadOnlyItem>
                <ReadOnlyItem label="部署链" className="md:col-span-2 lg:col-span-2">
                  <div className="flex flex-wrap gap-2">
                    {tokenizationChains.length > 0 ? tokenizationChains.map((chain) => (
                      <Badge key={chain} variant="outline">{chain}</Badge>
                    )) : <span className="text-muted-foreground">未配置</span>}
                  </div>
                </ReadOnlyItem>
                <ReadOnlyItem label="分链发行量" className="md:col-span-2 lg:col-span-2">
                  {linkedProduct?.specificFields?.chainAllocationSummary || '未配置'}
                </ReadOnlyItem>
                <ReadOnlyItem label="预计上线">{selectedProject.expectedLaunch}</ReadOnlyItem>
                <ReadOnlyItem label="首发审核状态">{workflowState.adminInitialReviewStatus === 'approved' ? '首发审核已通过' : '待管理后台首发审核'}</ReadOnlyItem>
              </div>
            </div>

            <div className="rounded-xl border bg-white p-4">
              <p className="mb-3 text-sm font-semibold text-gray-900">六类钱包与权限钱包</p>
              <div className="grid gap-3 md:grid-cols-2">
                {selectedProject.wallets.map((wallet) => (
                  <div key={wallet.id} className="rounded-lg border bg-slate-50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-gray-900">{wallet.label}</p>
                      <Badge className={STATUS_CONFIG[wallet.status].className}>{STATUS_CONFIG[wallet.status].label}</Badge>
                    </div>
                    <code className="mt-2 block break-all rounded-md bg-white px-2 py-1 font-mono text-xs text-gray-700">
                      {wallet.address || '未维护钱包地址'}
                    </code>
                    <p className="mt-2 text-xs text-muted-foreground">{wallet.currency} · {wallet.chain}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setShowTokenizationDialog(false)}>取消</Button>
              <Button onClick={submitTokenizationApplication} className="bg-blue-600 hover:bg-blue-700">
                确认并提交RWA代币化申请
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

<Dialog open={showProjectReviewDialog} onOpenChange={setShowProjectReviewDialog}>
<DialogContent className="h-[92vh] !w-[96vw] !max-w-[1800px] overflow-hidden p-0">
          <DialogHeader className="border-b px-6 pt-6 pb-4">
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <span>{isProjectListed ? '持续运营审核台' : '项目审核'}</span>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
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
                    {isProjectListed ? '请查看中介机构提交的变更内容，审核通过后将直接在投资者门户展示。管理后台可进行后置审核，驳回后将退回重审。' : '请先完成发行方与中介机构资料的逐项查看，再在此给出审核结论。只有全部资料通过且无驳回项，才可继续提交管理后台首发审核。'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700"
                    onClick={approveAllPendingReviewItems}
                    disabled={reviewStatusSummary.pending === 0}
                  >
                    批量通过待审核项
                  </Button>
                  <Badge className={cn(
                    'border',
                    reviewStatusSummary.rejected > 0
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : reviewStatusSummary.pending > 0
                        ? 'border-amber-200 bg-amber-50 text-amber-700'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  )}>
                    {reviewStatusSummary.rejected > 0
                      ? '待补正'
                      : reviewStatusSummary.pending > 0
                        ? '当前步骤'
                        : '已审核完成'}
                  </Badge>
                  <Button variant="outline" size="sm" onClick={() => setShowProjectReviewDialog(false)}>
                    关闭审核台
                  </Button>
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
                            <div className="grid gap-2 sm:grid-cols-3">
                              <ReadOnlyItem label="资料总数">{activeInstitutionReviewGroup.items.length}</ReadOnlyItem>
                              <ReadOnlyItem label="待审核">{activeInstitutionReviewGroup.items.filter((item) => item.status === 'pending').length}</ReadOnlyItem>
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
        children={dialogPreviewReviewItem && dialogPreviewReviewItem.id === `${selectedProject.id}-wallet-package` && (
          <div className="rounded-lg border bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-gray-900">6 类钱包地址明细</p>
              <Badge variant="outline">首发任务一次性提交</Badge>
            </div>
            <div className="mt-3 space-y-3">
              {selectedProject.wallets.map((wallet) => (
                <div key={`${dialogPreviewReviewItem.id}-${wallet.id}`} className="rounded-lg border bg-slate-50 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{wallet.label}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{WALLET_TYPE_META[wallet.type].label}</p>
                    </div>
                    <Badge className={STATUS_CONFIG[wallet.status].className}>{STATUS_CONFIG[wallet.status].label}</Badge>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <ReadOnlyItem label="钱包地址">
                      <code className="block break-all font-mono text-xs">{wallet.address || '待持牌券商维护'}</code>
                    </ReadOnlyItem>
                    <ReadOnlyItem label="链与资产">{wallet.chain || '未维护'} · {wallet.currency || '未维护'}</ReadOnlyItem>
                    <ReadOnlyItem label="用途" className="md:col-span-2">
                      <span className="font-normal text-gray-700">{wallet.purpose || '未维护'}</span>
                    </ReadOnlyItem>
                  </div>
                  {wallet.approvalFile && (
                    <p className="mt-2 break-all text-xs text-muted-foreground">钱包附件：{wallet.approvalFile}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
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
                updateDialogReviewItemStatus(dialogPreviewReviewItem, 'approved');
                setPreviewReviewItemId(null);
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
      </div>
  );
}
