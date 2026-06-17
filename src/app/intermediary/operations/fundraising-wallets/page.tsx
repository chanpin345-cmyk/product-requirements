'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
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
  Plus,
  Save,
  ClipboardCheck,
  ShieldCheck,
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

function writeBrokerReviewStatusMap(assetId: string, statusMap: Record<string, 'pending' | 'approved' | 'rejected'>) {
  if (typeof window === 'undefined') return;
  const stored = localStorage.getItem(BROKER_REVIEW_STATUS_STORAGE_KEY);
  let parsed: Record<string, Record<string, 'pending' | 'approved' | 'rejected'>> = {};
  if (stored) {
    try {
      parsed = JSON.parse(stored) as Record<string, Record<string, 'pending' | 'approved' | 'rejected'>>;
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
  type DialogReviewStatus = 'pending' | 'approved' | 'rejected';
  type DialogReviewItem = {
    id: string;
    title: string;
    owner: string;
    category: string;
    summary: string;
    updatedAt: string;
    status: DialogReviewStatus;
    fileName: string;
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
  const [previewReviewItemId, setPreviewReviewItemId] = useState<string | null>(null);
  const [extraReviewStatusMap, setExtraReviewStatusMap] = useState<Record<string, DialogReviewStatus>>({});
  const [workflowVersion, setWorkflowVersion] = useState(0);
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
  void workflowSignal;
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
      lastUpdatedBy: '系统演示',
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
    const baseItems: Array<{
      key: string;
      title: string;
      category: string;
      summary: string;
      fileName?: string;
    }> = [
      {
        key: 'issuer-basic',
        title: '发行方基础资料',
        category: '项目基础资料',
        summary: `发行方：${linkedProduct.issuerName || selectedProject.issuer}；产品：${linkedProduct.name || selectedProject.name}；代码：${linkedProduct.code || selectedProject.assetCode}。`,
      },
      {
        key: 'issuer-asset',
        title: '底层资产与结构说明',
        category: '资产结构',
        summary: `资产类型：${linkedProduct.type || '-'}；底层资产：${linkedProduct.underlyingAsset || '-'}；司法辖区：${linkedProduct.underlyingAssetJurisdiction || '-'}`,
      },
      {
        key: 'issuer-token',
        title: '代币参数',
        category: '代币化参数',
        summary: `发行总量：${(linkedProduct.tokenSupply || selectedProject.tokenSupply || 0).toLocaleString()}；币种：${linkedProduct.currency || '-'}；最低认购：${linkedProduct.minSubscription || '-'}`,
      },
      {
        key: 'issuer-compliance',
        title: '合规与披露信息',
        category: '合规资料',
        summary: `管理人：${linkedProduct.manager || '-'}；托管：${linkedProduct.custodian || '-'}；审计：${linkedProduct.auditor || '-'}`,
      },
    ];

    if (linkedProduct.initialNavReport?.name) {
      baseItems.push({
        key: 'issuer-nav-report',
        title: '估值复核报告',
        category: '估值资料',
        summary: `会计事务所提交的估值复核报告：${linkedProduct.initialNavReport.name}`,
        fileName: linkedProduct.initialNavReport.name,
      });
    }

    return baseItems.map((item, index) => {
      const id = `issuer-${linkedProduct.id}-${item.key}-${index}`;
      const status = extraReviewStatusMap[id] || (useApprovedReviewDefaultsForCurrentProject ? 'approved' : 'pending');
      return {
        id,
        title: item.title,
        owner: '发行方',
        category: item.category,
        summary: item.summary,
        updatedAt,
        status,
        fileName: item.fileName || `${item.title}.txt`,
        source: 'issuer_submission',
        history: [
          {
            version: 'v1.0',
            updatedAt,
            status,
            summary: status === 'approved' ? '持牌券商已复核通过。' : status === 'rejected' ? '持牌券商已驳回，待发行方补正。' : '待持牌券商复核。',
            isLatest: true,
          },
        ],
      };
    });
  }, [extraReviewStatusMap, linkedProduct, selectedProject.assetCode, selectedProject.issuer, selectedProject.name, selectedProject.tokenSupply, useApprovedReviewDefaultsForCurrentProject]);

  const intermediarySubmissionItems = useMemo<DialogReviewItem[]>(() => {
    const providers = reviewProviders;
    const updatedAt = linkedProduct?.updatedAt ? new Date(linkedProduct.updatedAt).toLocaleString('zh-CN') : '刚刚';
    return providers.flatMap((provider, index) => {
      const profileId = `intermediary-${provider.id}-profile-${index}`;
      const agreementId = `intermediary-${provider.id}-agreement-${index}`;
      const profileStatus = extraReviewStatusMap[profileId] || (useApprovedReviewDefaultsForCurrentProject ? 'approved' : 'pending');
      const agreementStatus = extraReviewStatusMap[agreementId] || (useApprovedReviewDefaultsForCurrentProject ? 'approved' : 'pending');
      const agreementName =
        'agreement' in provider
          ? provider.agreement?.name
          : ('agreementName' in provider ? provider.agreementName : undefined);
      const items: DialogReviewItem[] = [
        {
          id: profileId,
          title: `${provider.name} 机构信息与职责说明`,
          owner: provider.name,
          category: '中介机构资料',
          summary: `角色：${provider.type}；联系人：${provider.contactPerson || '-'}；邮箱：${provider.contactEmail || '-'}。`,
          updatedAt,
          status: profileStatus,
          fileName: `${provider.name}_机构信息.txt`,
          source: 'intermediary_submission',
          history: [
            {
              version: 'v1.0',
              updatedAt,
              status: profileStatus,
              summary: profileStatus === 'approved' ? '持牌券商已复核通过。' : profileStatus === 'rejected' ? '持牌券商已驳回，待机构补正。' : '待持牌券商复核。',
              isLatest: true,
            },
          ],
        },
      ];
      if (agreementName) {
        items.push({
          id: agreementId,
          title: `${provider.name} 合作协议`,
          owner: provider.name,
          category: '合作协议',
          summary: `已上传合作协议：${agreementName}`,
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
      .filter((item) => !item.title.includes('钱包') && !item.category.includes('钱包'))
      .map((item) => {
        const status = extraReviewStatusMap[item.id] || (useApprovedReviewDefaultsForCurrentProject && item.status === 'pending' ? 'approved' : item.status);
        return {
          ...item,
          status,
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
    return [...issuerSubmissionItems, ...intermediarySubmissionItems, ...nativeItems];
  }, [extraReviewStatusMap, issuerSubmissionItems, intermediarySubmissionItems, selectedProject.reviewItems, useApprovedReviewDefaultsForCurrentProject]);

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
      const groupTag = isIssuer ? '发行方' : providerInfo?.tag || '参与机构';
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

  const dialogPreviewReviewItem = useMemo(
    () => projectDialogReviewItems.find((item) => item.id === previewReviewItemId) || null,
    [previewReviewItemId, projectDialogReviewItems],
  );

  const renderDialogReviewItem = (item: DialogReviewItem) => (
    <div key={item.id} className="rounded-lg border bg-white p-4">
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
          <Button
            size="sm"
            variant={item.status === 'approved' ? 'default' : 'outline'}
            className={cn(
              item.status === 'approved'
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50',
            )}
            onClick={() => updateDialogReviewItemStatus(item, 'approved')}
          >
            通过
          </Button>
          <Button
            size="sm"
            variant={item.status === 'rejected' ? 'destructive' : 'outline'}
            className={cn(item.status !== 'rejected' && 'border-red-200 text-red-700 hover:bg-red-50')}
            onClick={() => updateDialogReviewItemStatus(item, 'rejected')}
          >
            驳回
          </Button>
        </div>
      </div>
    </div>
  );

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
        description: '首次代币化钱包任务包只需上传一份文件，所有钱包共用该附件提交给发行方审核。',
      });
      return;
    }
    updateWallet(walletId, { status: 'pending' });
    setSavedAt('已提交发行方审核');
    toast.success('钱包任务已提交给发行方审核', {
      description: `${WALLET_TYPE_META[targetWallet.type].label} 将与共用审批/报备文件一并提交给发行方统一复核。`,
    });
  };

  const saveDraft = () => {
    upsertLicensedBrokerWalletPackage(selectedProject.assetId, selectedProject.wallets, '持牌券商');
    setSavedAt(new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }));
    toast.success('草稿已保存', {
      description: '当前项目管理配置与 6 类钱包资料包已保存到本地演示数据。',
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

  const updateReviewItemStatus = (itemId: string, status: 'approved' | 'rejected') => {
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
                      summary: status === 'approved' ? '持牌券商已审核通过。' : '持牌券商已驳回，待资料提供方补正。',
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

  const updateDialogReviewItemStatus = (item: DialogReviewItem, status: 'approved' | 'rejected') => {
    if (item.source === 'project_review') {
      updateReviewItemStatus(item.id, status);
      return;
    }
    setExtraReviewStatusMap((prev) => ({ ...prev, [item.id]: status }));
    setSavedAt(status === 'approved' ? '已通过项目资料审核' : '已驳回项目资料');
    toast.success(status === 'approved' ? '已通过项目资料审核' : '已驳回项目资料', {
      description: `${item.owner} 提交的「${item.title}」已更新审核状态。`,
    });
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
      '当前为演示环境下载内容。接入真实文件服务后，此处将下载原始上传文件。',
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
                ? '仍有首次代币化钱包任务未完成录入或未提交，暂不可进入后续项目管理流程。'
              : walletTaskSummary.pending > 0
                ? '首次代币化钱包任务已提交，当前等待发行方审核通过后再进入后续项目管理流程。'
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
        label: '当前主动作：完成首次代币化钱包任务并等待发行方审核',
        hint: walletTaskSummary.pending > 0
          ? '六类钱包任务已提交给发行方审核，请等待发行方统一复核通过后再进入后续项目管理流程。'
          : walletTaskSummary.rejected > 0
            ? '存在被发行方驳回的钱包任务，请先补正并重新提交。'
            : '请先完成六类钱包与权限钱包录入，并提交给发行方审核。这是发行方指派给持牌券商的首次代币化前置任务。',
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
        ? '需先完成首次代币化钱包任务，并由发行方审核通过后，才能进入项目审核台。'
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

  const mintedSupply = useMemo(() => {
    switch (selectedProject.mintStatus) {
      case 'minted':
        return selectedProject.tokenSupply;
      case 'minting':
        return selectedProject.subscribedShares;
      default:
        return 0;
    }
  }, [selectedProject.mintStatus, selectedProject.subscribedShares, selectedProject.tokenSupply]);

  const circulatingSupply = useMemo(() => {
    if (selectedProject.mintStatus !== 'minted') {
      return 0;
    }
    return selectedProject.subscribedShares;
  }, [selectedProject.mintStatus, selectedProject.subscribedShares]);

  const lockedSupply = useMemo(
    () => Math.max(mintedSupply - circulatingSupply, 0),
    [circulatingSupply, mintedSupply],
  );

  const tokenizationChains = useMemo(() => {
    const fromProduct = (linkedProduct?.chains || []).filter(Boolean);
    if (fromProduct.length > 0) return fromProduct;
    return Array.from(new Set(selectedProject.wallets.map((wallet) => wallet.chain).filter(Boolean)));
  }, [linkedProduct?.chains, selectedProject.wallets]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">项目管理与代币化执行</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            当前页面已拆为两段：先完成发行方指派的首次代币化钱包任务，并经发行方审核通过；随后才进入后续项目管理、项目审核、首发审核提交流程。运营数据总览已独立到「运营数据仪表」页面。
          </p>
        </div>
        <div className="flex items-center gap-2">
          {savedAt && <span className="text-xs text-emerald-600">{savedAt}</span>}
          <Button onClick={saveDraft} variant="outline" className="gap-2">
            <Save className="h-4 w-4" />
            保存维护草稿
          </Button>
        </div>
      </div>

      <section className="space-y-6 rounded-xl border bg-white p-4 md:p-5">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-gray-900">当前项目执行面板</h2>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <p className="text-sm text-muted-foreground">先选项目，先完成首次代币化钱包任务并提交给发行方审核，通过后再进入项目管理主流程。</p>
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
                <div className="mt-4 rounded-lg border border-primary/15 bg-primary/5 p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">当前阶段定位</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        当前页面先处理首次代币化钱包任务。只有当 6 类钱包与权限钱包都由持牌券商维护完毕并经发行方审核通过后，下面的项目审核、首发审核提交、RWA代币化申请、上线申请这些主流程才会解锁。
                      </p>
                    </div>
                    <Badge className="w-fit bg-white text-primary border border-primary/20">{getWorkflowBadgeLabel(workflowState)}</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-amber-200 bg-amber-50/60">
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  <Wallet className="h-4 w-4 text-amber-700" />
                  <span>第一部分：首次代币化钱包任务</span>
                  <PhaseGoalBadge>一期</PhaseGoalBadge>
                </CardTitle>
                <CardDescription>
                  这是发行方指派给持牌券商的首次代币化前置任务。持牌券商需维护 6 类钱包并提交给发行方审核，通过后才可进入后续项目管理主流程。
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
                  <ReadOnlyItem label="任务总数">{walletTaskSummary.total}</ReadOnlyItem>
                  <ReadOnlyItem label="已配置">{walletTaskSummary.configured}</ReadOnlyItem>
                  <ReadOnlyItem label="待发行方审核">{walletTaskSummary.pending}</ReadOnlyItem>
                  <ReadOnlyItem label="发行方已通过">{walletTaskSummary.approved}</ReadOnlyItem>
                  <ReadOnlyItem label="被驳回">{walletTaskSummary.rejected}</ReadOnlyItem>
                  <ReadOnlyItem label="当前状态">
                    {walletTaskSummary.canEnterProjectManagement ? '已通过，可进入项目管理' : walletTaskSummary.pending > 0 ? '待发行方审核' : walletTaskSummary.rejected > 0 ? '待补正' : '待提交'}
                  </ReadOnlyItem>
                </div>
                <div className="rounded-lg border bg-white p-4">
                  <p className="text-sm font-semibold text-gray-900">任务说明</p>
                  <p className="mt-2 text-sm text-gray-700">
                    募资钱包与备用金钱包均支持多地址维护，并可指定主募资钱包/副募资钱包、主备用金钱包/副备用金钱包。
                    RWA代币铸币接收钱包、RWA代币运营钱包、Owner 权限钱包、Agent 权限钱包也属于首次代币化任务包的一部分。
                    所有钱包共用一份审批/报备文件。持牌券商完成录入并提交后，由发行方在发行方后台统一审核；审核通过后，本页下方的项目管理相关流程才会正式开启。
                  </p>
                </div>
                <div className="rounded-lg border bg-white p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex items-start gap-3">
                      <FileCheck2 className={cn('mt-0.5 h-5 w-5', walletPackageApprovalFile ? 'text-emerald-600' : 'text-amber-600')} />
                      <div>
                        <p className="text-sm font-semibold text-gray-900">共用审批/报备文件</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          首次代币化钱包任务包只需上传一份文件，覆盖主/副募资钱包、主/副备用金钱包、铸币接收钱包、运营钱包和权限钱包。
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">{INTERMEDIARY_UPLOAD_HELPER_TEXT}</p>
                        <p className="mt-2 text-sm">
                          {walletPackageApprovalFile ? (
                            <span className="font-medium text-emerald-700">{walletPackageApprovalFile}</span>
                          ) : (
                            <span className="text-amber-700">尚未上传共用审批/报备文件</span>
                          )}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      className="gap-2"
                      onClick={() => updateProject(project => ({
                        ...project,
                        walletPackageApprovalFile: `${project.assetCode}_首次代币化钱包任务包审批报备文件.pdf`,
                      }))}
                    >
                      <FileUp className="h-4 w-4" />
                      {walletPackageApprovalFile ? '替换文件' : '上传文件'}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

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
                            {institutionReviewGroups.filter((group) => group.tag !== '发行方').map((group) => (
                              <div key={`overview-${group.tag}-${group.title}`} className="rounded-xl border bg-slate-50 p-4">
                                <div className="mb-3 flex items-center justify-between">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-semibold text-gray-900">{group.title}</p>
                                    <Badge variant="outline">{group.tag}</Badge>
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

            <Card className="border-primary/20 bg-primary/5">
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span>第二部分：项目管理主流程</span>
                  <PhaseGoalBadge>一期</PhaseGoalBadge>
                </CardTitle>
                <CardDescription>
                  围绕单个项目按固定顺序推进：项目审核、提交管理后台首发审核、提交RWA代币化申请、申请上线投资者门户并等待管理后台审核。
                  未完成上方首次代币化钱包任务并通过发行方审核前，本区仅作预览，不可推进。
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {!walletTaskSummary.canEnterProjectManagement && (
                  <div className="rounded-xl border border-amber-300 bg-amber-100/80 p-4">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div>
                        <p className="text-sm font-semibold text-amber-900">当前主流程已锁定</p>
                        <p className="mt-1 text-sm leading-6 text-amber-800">
                          需先完成上方“首次代币化钱包任务”，并由发行方在发行方后台统一审核通过后，才可进入项目审核台、提交管理后台首发审核、提交 RWA代币化申请等后续主流程。
                        </p>
                      </div>
                      <Badge className="w-fit border border-amber-300 bg-white text-amber-800 shadow-none">
                        当前卡点：等待发行方通过首次钱包任务
                      </Badge>
                    </div>
                  </div>
                )}
                <div className="grid gap-3 lg:grid-cols-3">
                  {[
                    {
                      title: '首发审核边界',
                      detail: '资产真实性、资料完整性、参与方文件完整性，由持牌券商复核后提交管理后台。',
                      tone: 'border-violet-200 bg-violet-50 text-violet-800',
                    },
                    {
                      title: '代币化审核边界',
                      detail: '链、代币参数、钱包权限、合约部署准备，首发通过后由持牌券商发起申请。',
                      tone: 'border-purple-200 bg-purple-50 text-purple-800',
                    },
                    {
                      title: '上线审核边界',
                      detail: '投资者披露、认购准入、文件可见性、风险提示，代币化完成后再申请上线。',
                      tone: 'border-emerald-200 bg-emerald-50 text-emerald-800',
                    },
                  ].map((item) => (
                    <div key={item.title} className={cn('rounded-xl border p-4', item.tone)}>
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="mt-2 text-xs leading-5">{item.detail}</p>
                    </div>
                  ))}
                </div>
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
                            <p className="mt-2 text-xs leading-5 text-muted-foreground">{step.description}</p>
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
                    <ReadOnlyItem label="代币化状态">{MINT_STATUS_CONFIG[selectedProject.mintStatus].label}</ReadOnlyItem>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
                    <ReadOnlyItem label="主募资钱包">{groupedWallets.fundraising_primary.find(wallet => wallet.isPrimary)?.label || '未指定'}</ReadOnlyItem>
                    <ReadOnlyItem label="副募资钱包">{groupedWallets.fundraising_primary.filter(wallet => !wallet.isPrimary).length} 个</ReadOnlyItem>
                    <ReadOnlyItem label="主备用金钱包">{groupedWallets.reserve_issuer.find(wallet => wallet.isPrimary)?.label || '未指定'}</ReadOnlyItem>
                    <ReadOnlyItem label="副备用金钱包">{groupedWallets.reserve_issuer.filter(wallet => !wallet.isPrimary).length} 个</ReadOnlyItem>
                    <ReadOnlyItem label="铸币接收钱包">{groupedWallets.mint_receipt_broker.find(wallet => wallet.isActive)?.label || '未指定'}</ReadOnlyItem>
                    <ReadOnlyItem label="运营钱包">{groupedWallets.operation_broker.find(wallet => wallet.isActive)?.label || '未指定'}</ReadOnlyItem>
                    <ReadOnlyItem label="Owner权限钱包">{groupedWallets.owner_issuer.find(wallet => wallet.isActive)?.label || '未指定'}</ReadOnlyItem>
                    <ReadOnlyItem label="Agent权限钱包">{groupedWallets.agent_broker.find(wallet => wallet.isActive)?.label || '未指定'}</ReadOnlyItem>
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
                    <p className="mt-3 text-xs text-slate-500">
                      {brokerActionButtons.find((button) => button.active)?.hint || '当前可先进入项目审核台，查看资料与审核历史。'}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      {!walletTaskSummary.canEnterProjectManagement && <span className="text-amber-700">需先完成首次代币化钱包任务，并经发行方审核通过后，才能进入本区主流程。</span>}
                      {!mintReady && <span className="text-amber-700">需先完成六类钱包/权限钱包的当前启用配置并通过审核。</span>}
                      {reviewStatusSummary.pending > 0 && workflowState.issuerSubmissionStage === 'submitted_to_broker' && (
                        <span className="text-amber-700">仍有项目资料待审核，建议先完成“项目审核”。</span>
                      )}
                      {reviewStatusSummary.rejected > 0 && (
                        <span className="text-red-700">存在被驳回资料，需等待资料提供方补正后再继续推进。</span>
                      )}
                      {workflowState.issuerSubmissionStage === 'submitted_to_admin' && <span className="text-blue-700">已提交管理后台首发审核，等待平台确认。</span>}
                      {workflowState.adminInitialReviewStatus === 'approved' && workflowState.tokenizationStatus === 'pending_tokenization' && <span className="text-sky-700">管理后台首发审核已通过，当前需由持牌券商提交RWA代币化申请。</span>}
                      {workflowState.tokenizationStatus === 'tokenizing' && <span className="text-purple-700">RWA代币化申请已提交，当前由管理后台执行合约部署。</span>}
                      {workflowState.investorListingStatus === 'ready_to_apply' && <span className="text-blue-700">项目已完成RWA代币化，当前待持牌券商申请上线投资者门户。</span>}
                      {workflowState.investorListingStatus === 'pending_admin_review' && <span className="text-emerald-700">已提交上线申请，等待管理后台审核。</span>}
                    </div>
                    </div>
                  </div>
              </CardContent>
            </Card>

            {WALLET_TASK_TYPES.map(walletType => {
              const wallets = groupedWallets[walletType];
              const meta = WALLET_TYPE_META[walletType];
              return (
                <div key={walletType} className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-gray-900">{meta.label}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">{meta.help}</p>
                    </div>
                    {(meta.allowMultiple || wallets.length === 0) && (
                      <Button variant="outline" className="gap-2" onClick={() => addWallet(walletType)}>
                        <Plus className="h-4 w-4" />
                        新增{meta.label}
                      </Button>
                    )}
                  </div>

                  {wallets.map(wallet => {
                    const status = STATUS_CONFIG[wallet.status];
                    const StatusIcon = status.icon;
                    const addressReady = isValidEvmAddress(wallet.address);
                    const canSubmit = addressReady && Boolean(walletPackageApprovalFile);
                    const isApproved = wallet.status === 'approved';
                    const isPending = wallet.status === 'pending';
                    const isReadOnly = isApproved || isPending;

                    return (
                      <Card key={wallet.id} className={cn(wallet.isActive && 'border-primary/40', isReadOnly && 'bg-slate-50/70')}>
                        <CardHeader>
                          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                            <div>
                              <CardTitle className="flex items-center gap-2 text-base">
                                <Wallet className="h-4 w-4 text-primary" />
                                {wallet.label}
                                <Badge variant="outline">{wallet.chain}</Badge>
                                <Badge className={status.className}>
                                  <StatusIcon className="mr-1 h-3 w-3" />
                                  {status.label}
                                </Badge>
                                {supportsPrimarySecondary(walletType) ? (
                                  <Badge className={wallet.isPrimary ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-700'}>
                                    {getWalletRoleLabel(wallet)}
                                  </Badge>
                                ) : (
                                  wallet.isActive && <Badge className="bg-blue-100 text-blue-700">当前使用</Badge>
                                )}
                              </CardTitle>
                              <CardDescription className="mt-1">
                                {isApproved
                                  ? '该钱包已完成报备，不再以表单方式编辑。如需变更，请发起新的钱包报备流程。'
                                  : isPending
                                    ? '该钱包已提交至发行方审核，审核通过前不可编辑，可撤回并删除后重新提交。'
                                    : '请维护钱包地址、用途说明并上传对应报备/审批文件。'}
                              </CardDescription>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {wallet.status === 'approved' && supportsPrimarySecondary(walletType) && !wallet.isPrimary && (
                                <Button size="sm" variant="outline" onClick={() => setPrimarySecondaryWallet(walletType as Extract<WalletType, 'fundraising_primary' | 'reserve_issuer'>, wallet.id, true)} className="gap-1 border-emerald-200 text-emerald-700 hover:bg-emerald-50">
                                  <ShieldCheck className="h-4 w-4" />
                                  设为主钱包
                                </Button>
                              )}
                              {wallet.status === 'approved' && supportsPrimarySecondary(walletType) && wallet.isPrimary && groupedWallets[walletType].length > 1 && (
                                <Button size="sm" variant="outline" onClick={() => setPrimarySecondaryWallet(walletType as Extract<WalletType, 'fundraising_primary' | 'reserve_issuer'>, wallet.id, false)} className="gap-1">
                                  <ShieldCheck className="h-4 w-4" />
                                  设为副钱包
                                </Button>
                              )}
                              {wallet.status === 'approved' && !supportsPrimarySecondary(walletType) && !wallet.isActive && (
                                <Button size="sm" variant="outline" onClick={() => setSingleWalletActive(walletType as Exclude<WalletType, 'fundraising_primary'>, wallet.id)} className="gap-1 border-emerald-200 text-emerald-700 hover:bg-emerald-50">
                                  <ShieldCheck className="h-4 w-4" />
                                  设为当前使用
                                </Button>
                              )}
                              {isPending && (
                                <Button variant="outline" size="sm" onClick={() => withdrawWallet(wallet.id)} className="gap-1 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700">
                                  <Trash2 className="h-4 w-4" />
                                  撤回并删除
                                </Button>
                              )}
                              {!isReadOnly && (
                                <Button variant="ghost" size="sm" onClick={() => removeWallet(wallet.id)} className="gap-1 text-red-600 hover:text-red-700">
                                  <Trash2 className="h-4 w-4" />
                                  删除
                                </Button>
                              )}
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-5">
                          {isReadOnly ? (
                            <div className="space-y-4">
                              <div className="grid gap-3 md:grid-cols-3">
                                <ReadOnlyItem label="部署链">{wallet.chain}</ReadOnlyItem>
                                <ReadOnlyItem label="钱包类型">{meta.label}</ReadOnlyItem>
                                <ReadOnlyItem label="校验状态" className={addressReady ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}>
                                  <span className={cn('inline-flex items-center gap-1', addressReady ? 'text-emerald-700' : 'text-amber-700')}>
                                    {addressReady ? <ShieldCheck className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                                    {addressReady ? '地址格式有效' : '地址待补正'}
                                  </span>
                                </ReadOnlyItem>
                              </div>
                              <ReadOnlyItem label="钱包地址">
                                <div className="flex flex-wrap items-center gap-2">
                                  <code className="break-all font-mono text-sm">{wallet.address || '未维护'}</code>
                                  <Button variant="ghost" size="icon" className="h-7 w-7" disabled={!wallet.address} onClick={() => navigator.clipboard?.writeText(wallet.address)}>
                                    <Copy className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7" disabled={!wallet.address}>
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                                <p className="mt-1 text-xs font-normal text-muted-foreground">简称：{shortAddress(wallet.address)}</p>
                              </ReadOnlyItem>
                              <ReadOnlyItem label="钱包用途说明">
                                <p className="font-normal leading-relaxed text-gray-700">{wallet.purpose}</p>
                              </ReadOnlyItem>
                            </div>
                          ) : (
                            <>
                              <div className={cn('grid gap-4', supportsPrimarySecondary(walletType) ? 'md:grid-cols-2' : 'md:grid-cols-3')}>
                                <div className="space-y-2">
                                  <Label>部署链</Label>
                                  <Select value={wallet.chain} onValueChange={value => updateWallet(wallet.id, { chain: value })}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="Ethereum">Ethereum</SelectItem>
                                      <SelectItem value="Polygon">Polygon</SelectItem>
                                      <SelectItem value="Arbitrum">Arbitrum</SelectItem>
                                      <SelectItem value="Base">Base</SelectItem>
                                      <SelectItem value="Optimism">Optimism</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                                {!supportsPrimarySecondary(walletType) && (
                                  <div className="space-y-2">
                                    <Label>币种/资产</Label>
                                    <Select value={wallet.currency} onValueChange={value => updateWallet(wallet.id, { currency: value })}>
                                      <SelectTrigger><SelectValue /></SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="USDC">USDC</SelectItem>
                                        <SelectItem value="USDT">USDT</SelectItem>
                                        <SelectItem value="HKDR">HKDR</SelectItem>
                                        <SelectItem value="RWA Token">RWA Token</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                )}
                                <div className="space-y-2">
                                  <Label>校验状态</Label>
                                  <div className={cn(
                                    'flex h-10 items-center gap-2 rounded-md border px-3 text-sm',
                                    addressReady ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'
                                  )}>
                                    {addressReady ? <ShieldCheck className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                                    {addressReady ? '地址格式有效' : '待填写有效地址'}
                                  </div>
                                </div>
                              </div>

                              <div className="space-y-2">
                                <Label>钱包地址</Label>
                                <div className="flex gap-2">
                                  <Input
                                    value={wallet.address}
                                    onChange={event => updateWallet(wallet.id, { address: event.target.value })}
                                    placeholder="0x 开头的钱包地址"
                                    className="font-mono"
                                  />
                                  <Button variant="outline" size="icon" disabled={!wallet.address} onClick={() => navigator.clipboard?.writeText(wallet.address)}>
                                    <Copy className="h-4 w-4" />
                                  </Button>
                                  <Button variant="outline" size="icon" disabled={!wallet.address}>
                                    <ExternalLink className="h-4 w-4" />
                                  </Button>
                                </div>
                                <p className="text-xs text-muted-foreground">当前展示：{shortAddress(wallet.address)}</p>
                              </div>

                              <div className="space-y-2">
                                <Label>钱包用途说明</Label>
                                <Textarea
                                  value={wallet.purpose}
                                  onChange={event => updateWallet(wallet.id, { purpose: event.target.value })}
                                  rows={3}
                                  placeholder="说明资金用途、托管安排、启用场景、管理权限等"
                                />
                              </div>
                            </>
                          )}

                          <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-xs text-muted-foreground">最后维护：{wallet.updatedAt}</p>
                            <div className="flex gap-2">
                              {isReadOnly ? (
                                <Badge variant="outline" className={cn('h-9 px-3', isApproved ? 'border-emerald-200 text-emerald-700' : 'border-amber-200 text-amber-700')}>
                                  {isApproved ? '审批信息已锁定' : '等待发行方审核'}
                                </Badge>
                              ) : (
                                <>
                                  <Button variant="outline" onClick={saveDraft}>保存草稿</Button>
                                  <Button disabled={!canSubmit} onClick={() => submitForReview(wallet.id)} className="gap-2">
                                    <ShieldCheck className="h-4 w-4" />
                                    提交给发行方审核
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              );
            })}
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
        <DialogContent className="w-[92vw] max-w-[1400px]">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <span>项目审核</span>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </DialogTitle>
            <DialogDescription>持牌券商可在这里逐项查看发行方提交信息与各中介机构提交信息，并逐项审核。</DialogDescription>
          </DialogHeader>
          <div className="max-h-[72vh] space-y-5 overflow-y-auto pr-1">
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-900">审核操作台</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    请先完成发行方与中介机构资料的逐项查看，再在此给出审核结论。只有全部资料通过且无驳回项，才可继续提交管理后台首发审核。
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
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-6">
                <ReadOnlyItem label="审核资料总数">{reviewStatusSummary.total}</ReadOnlyItem>
                <ReadOnlyItem label="已通过">{reviewStatusSummary.approved}</ReadOnlyItem>
                <ReadOnlyItem label="待审核">{reviewStatusSummary.pending}</ReadOnlyItem>
                <ReadOnlyItem label="已驳回">{reviewStatusSummary.rejected}</ReadOnlyItem>
                <ReadOnlyItem label="下一责任方">{brokerNextOwnerLabel}</ReadOnlyItem>
                <ReadOnlyItem label="当前卡点">{brokerBlockingReason}</ReadOnlyItem>
              </div>
            </div>

            <div className="rounded-xl border bg-white p-4">
              <p className="text-sm font-semibold text-gray-900">项目基础信息</p>
              <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                {projectReviewSummary.map((item) => (
                  <ReadOnlyItem key={item.label} label={item.label}>{item.value}</ReadOnlyItem>
                ))}
              </div>
            </div>

            <div className="rounded-xl border bg-white p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-900">按机构维度逐项审核</p>
                  <p className="mt-1 text-xs text-muted-foreground">现在审核台主体只按资料提供机构分组展示。发行方资料、持牌券商资料、律师事务所资料、会计师事务所资料、基金秘书资料分别独立成组，更适合演示真实审核链路。</p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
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
              </div>
              <div className="mt-3 space-y-4">
                {institutionReviewGroups.length > 0 ? institutionReviewGroups.map((group) => (
                  <div key={`${group.tag}-${group.title}`} className="rounded-xl border bg-slate-50 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-gray-900">{group.title}</p>
                        <Badge variant="outline">{group.tag}</Badge>
                      </div>
                      <Badge variant="outline">{group.items.length} 项</Badge>
                    </div>
                    {group.tag === '发行方' && (
                      <div className="mb-3 rounded-lg bg-white px-4 py-3">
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
                    <div className="space-y-3">
                      {group.items.map((item) => renderDialogReviewItem(item))}
                    </div>
                  </div>
                )) : (
                  <div className="rounded-md border border-dashed bg-white px-3 py-4 text-sm text-muted-foreground">暂无可审核资料</div>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!dialogPreviewReviewItem} onOpenChange={(open) => !open && setPreviewReviewItemId(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{dialogPreviewReviewItem?.title}</DialogTitle>
            <DialogDescription>持牌券商可在此查看项目内容与文件摘要，并据此逐项完成审核。</DialogDescription>
          </DialogHeader>
          {dialogPreviewReviewItem && (
            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <ReadOnlyItem label="提交方">{dialogPreviewReviewItem.owner}</ReadOnlyItem>
                <ReadOnlyItem label="资料分类">{dialogPreviewReviewItem.category}</ReadOnlyItem>
                <ReadOnlyItem label="文件">{dialogPreviewReviewItem.fileName}</ReadOnlyItem>
                <ReadOnlyItem label="当前状态">
                  <Badge className={dialogPreviewReviewItem.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : dialogPreviewReviewItem.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}>
                    {dialogPreviewReviewItem.status === 'approved' ? '已通过' : dialogPreviewReviewItem.status === 'rejected' ? '已驳回' : '待审核'}
                  </Badge>
                </ReadOnlyItem>
              </div>
              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="text-sm font-semibold text-gray-900">资料摘要</p>
                <p className="mt-2 text-sm leading-relaxed text-gray-700">{dialogPreviewReviewItem.summary}</p>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-semibold text-gray-900">历史版本</p>
                {dialogPreviewReviewItem.history.map((historyItem) => (
                  <div key={`${dialogPreviewReviewItem.id}-${historyItem.version}`} className="rounded-md border bg-white px-3 py-2 text-sm text-gray-600">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium text-gray-900">{historyItem.version}</span>
                      <span>{historyItem.updatedAt}</span>
                    </div>
                    <p className="mt-1">{historyItem.summary}</p>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2">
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
                  onClick={() => {
                    updateDialogReviewItemStatus(dialogPreviewReviewItem, 'rejected');
                    setPreviewReviewItemId(null);
                  }}
                >
                  驳回资料
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
