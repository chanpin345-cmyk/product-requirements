'use client';

import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Textarea } from '@/components/ui/textarea';
import { DocumentPreviewDialog } from '@/components/common/document-preview-dialog';
import { CalendarClock, ClipboardList, ClipboardCheck, FileText, LineChart, Users, Building2, Landmark, Scale, Calculator, Shield, FolderOpen, FileCheck, BadgeCheck, Clock, Eye, Download } from 'lucide-react';
import { toast } from 'sonner';
import { getStoredProducts, saveStoredProducts, type Product } from '@/lib/product-utils';
import { getSharedAssetById, getTopWalletHoldingsForAsset, type SharedAdminWhitelistWallet } from '@/lib/rwa-demo-shared';
import {
  getStoredIssuerTaskAssignments,
  type IssuerTaskAssignment,
  updateIssuerTaskAssignmentById,
} from '@/lib/intermediary-task-assignments';
import { buildRwaAssetView } from '@/lib/rwa-asset-view';
import { getRwaWorkflowState, upsertRwaWorkflowState } from '@/lib/rwa-workflow-state';
import { appendTaskOperationLog } from '@/lib/task-operation-log';
import { INTERMEDIARY_UPLOAD_HELPER_TEXT } from '@/lib/intermediary-upload-rules';

// 輕量唯讀信息項，對齊持牌券商「項目詳情總覽」的 ReadOnlyItem 視覺，但不跨檔耦合 _licensed-broker-shared。
function ReadOnlyItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-white px-3 py-2.5">
      <p className="text-xs text-gray-500">{label}</p>
      <div className="mt-1 text-sm font-medium text-gray-900">{children}</div>
    </div>
  );
}

type SecretaryTaskStatus = '待处理' | '进行中' | '已完成' | '需补正';
type SecretaryTaskCategory = 'nav' | 'annual-yield' | 'dividend';

type SecretaryInvestorType = '机构' | '合格个人' | '其他';
interface SecretaryInvestor {
  name: string;
  type: SecretaryInvestorType;
  amount: string;
  status: string;
  statusTone: 'approved' | 'pending' | 'rejected' | 'default';
  holdings?: number;
  nav?: number;
  chain?: string;
  source: 'shared_wallet' | 'mock';
}

interface SecretaryTask {
  id: string;
  title: string;
  dueDate: string;
  status: SecretaryTaskStatus;
  sourceNode: string;
}

interface SecretaryProject {
  id: string;
  name: string;
  code: string;
  issuer: string;
  issuerContact: string;
  issuerEmail: string;
  status: string;
  nav: string;
  annualYield: string;
  dividend: string;
  investorCount: number;
  nextFiling: string;
  latestBoardMeeting: string;
  currency: string;
  totalSize: string;
  minSubscription: string;
  term: string;
  riskLevel: string;
  investors: SecretaryInvestor[];
  filings: Array<{ item: string; deadline: string; owner: string; status: string }>;
  tasks: SecretaryTask[];
  serviceProviders: Array<{
    type: string;
    typeLabel: string;
    name: string;
    contact: string;
    status: string;
    lastDelivery: string;
  }>;
  documents: Array<{
    category: string;
    categoryLabel: string;
    name: string;
    uploader: string;
    uploadTime: string;
    size: string;
    status: string;
  }>;
}

function toSecretaryTaskStatus(status: 'assigned' | 'in_progress' | 'completed' | 'blocked'): SecretaryTaskStatus {
  if (status === 'completed') return '已完成';
  if (status === 'in_progress') return '进行中';
  if (status === 'blocked') return '需补正';
  return '待处理';
}

function toLifecycleLabel(status: Product['status']) {
  if (status === 'approved') return '已上线/已通过';
  if (status === 'pending_review') return '审核中';
  if (status === 'rejected') return '已驳回';
  if (status === 'suspended') return '已暂停';
  return '草稿';
}

// 按資料提供方分組：把 documents 依 uploader 聚合，發行方別名統一歸到 issuer 組，
// 對齊持牌券商「項目詳情總覽」的提供方維度展示。
const SECRETARY_ISSUER_ALIASES = new Set<string>(['发行方', '發行方', 'Issuer']);

function getProviderTagByUploader(uploader: string): string {
  if (SECRETARY_ISSUER_ALIASES.has(uploader)) return '发行方';
  if (uploader.includes('会计') || uploader.includes('會計')) return '会计师事务所';
  if (uploader.includes('律师') || uploader.includes('律師')) return '律师事务所';
  if (uploader.includes('秘书') || uploader.includes('秘書')) return '基金秘书';
  if (uploader.includes('券商') || uploader.includes('虚拟资产') || uploader.includes('虛擬資產')) return '持牌券商';
  if (uploader.includes('审计') || uploader.includes('審計')) return '技术审计';
  return '参与机构';
}

interface SecretaryReviewGroup {
  key: string;
  title: string;
  tag: string;
  items: SecretaryProject['documents'];
}

function buildSecretaryInstitutionReviewGroups(
  project: SecretaryProject,
  serviceProviders: SecretaryProject['serviceProviders'],
): SecretaryReviewGroup[] {
  const providerMeta = new Map(
    serviceProviders.map((provider) => [
      provider.name,
      { tag: provider.typeLabel || provider.type },
    ]),
  );

  const groups = new Map<string, SecretaryReviewGroup>();
  project.documents.forEach((doc) => {
    const isIssuer = SECRETARY_ISSUER_ALIASES.has(doc.uploader);
    const groupKey = isIssuer ? 'issuer' : doc.uploader;
    const groupTitle = isIssuer ? (project.issuer || '发行方') : doc.uploader;
    const groupTag = isIssuer
      ? '发行方'
      : providerMeta.get(doc.uploader)?.tag || getProviderTagByUploader(doc.uploader);
    const existing = groups.get(groupKey) || { key: groupKey, title: groupTitle, tag: groupTag, items: [] };
    existing.items.push(doc);
    groups.set(groupKey, existing);
  });

  const providerOrder = ['issuer', ...serviceProviders.map((provider) => provider.name)];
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
}

// 從共享白名單錢包池中，按 assetId 派生該項目的真實投資者摘要。
// 共享數據裡 holdings 含 assetId，可精確匹配到當前項目；沒有匹配項時回落到 mock。
const ADMIN_WALLET_STATUS_TONE: Record<string, SecretaryInvestor['statusTone']> = {
  active: 'approved',
  pending: 'pending',
  frozen: 'rejected',
  rejected: 'rejected',
};

const ADMIN_WALLET_TYPE_LABEL: Record<string, SecretaryInvestorType> = {
  institutional: '机构',
  accredited: '合格个人',
  retail: '其他',
};

const ADMIN_WALLET_STATUS_LABEL: Record<string, string> = {
  active: '已确认',
  pending: '待份额确认',
  frozen: '已冻结',
  rejected: '已驳回',
};

function deriveInvestorsFromSharedWallets(assetId: string, currency: string): SecretaryInvestor[] {
  const top = getTopWalletHoldingsForAsset(assetId, 6);
  if (top.length === 0) return [];
  return top.map((row) => {
    const tone: SecretaryInvestor['statusTone'] =
      row.status === 'frozen' ? 'rejected'
      : row.status === 'pending' ? 'pending'
      : 'approved';
    const statusLabel = ADMIN_WALLET_STATUS_LABEL[row.status] || row.status;
    return {
      name: row.investorName,
      type: ADMIN_WALLET_TYPE_LABEL[row.investorType] || '其他',
      amount: `${currency} ${row.balance.toLocaleString()}`,
      status: statusLabel,
      statusTone: tone,
      holdings: row.shares,
      chain: row.chain,
      source: 'shared_wallet' as const,
    };
  });
}

function buildMockInvestors(currency: string): SecretaryInvestor[] {
  return [
    { name: 'Harbor Family Office', type: '机构', amount: `${currency} 3,200,000`, status: '已签署认购协议', statusTone: 'approved', source: 'mock' },
    { name: 'Liu Yifan', type: '合格个人', amount: `${currency} 420,000`, status: '待份额确认', statusTone: 'pending', source: 'mock' },
    { name: 'Pacific Pension Fund', type: '机构', amount: `${currency} 5,000,000`, status: '已确认', statusTone: 'approved', source: 'mock' },
    { name: 'Chen Wei', type: '合格个人', amount: `${currency} 150,000`, status: '待KYC审核', statusTone: 'pending', source: 'mock' },
  ];
}

function buildSecretaryProjects(products: Product[]): SecretaryProject[] {
  const assignments = getStoredIssuerTaskAssignments().filter((item) => item.intermediaryType === 'fund_secretary');
  const groupedByAsset = assignments.reduce<Record<string, typeof assignments>>((acc, assignment) => {
    if (!acc[assignment.assetId]) acc[assignment.assetId] = [];
    acc[assignment.assetId].push(assignment);
    return acc;
  }, {});

  const projects: SecretaryProject[] = [];

  Object.entries(groupedByAsset).forEach(([assetId, assetAssignments]) => {
    const product = products.find((item) => item.id === assetId);
    if (!product) return;
    const assetView = buildRwaAssetView(product);
    const sortedByDueDate = [...assetAssignments].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const nextDue = sortedByDueDate.find((item) => item.status !== 'completed') || sortedByDueDate[0];
    const latestTask = assetAssignments.find((item) => item.status === 'in_progress') || assetAssignments[0];

    const currency = product.currency || 'USD';
    const totalNum = (product.targetRaiseAmount || 10000000);
    const totalStr = totalNum >= 10000000 ? `${(totalNum / 1000000).toFixed(0)}M` : totalNum.toLocaleString();
    const nextProject: SecretaryProject = {
        id: product.id,
        name: product.name,
        code: product.code,
        issuer: product.issuerName,
        issuerContact: '张总',
        issuerEmail: 'issuer@company.com',
        status: toLifecycleLabel(product.status),
        nav: (product.initialNav || assetView.nav || 1).toFixed(4),
        annualYield: `${product.expectedReturn.toFixed(1)}%`,
        dividend: '季度分红 4.2%',
        investorCount: assetView.investorCount,
        nextFiling: `${nextDue.dueDate} ${nextDue.taskType}`,
        latestBoardMeeting: `${latestTask.dueDate} ${latestTask.taskType}`,
        currency,
        totalSize: `${currency} ${totalStr}`,
        minSubscription: `${currency} 100,000`,
        term: `${product.termMonths || 24} 个月`,
        riskLevel: product.riskLevel || 'R3 中风险',
        investors: (() => {
          const derived = deriveInvestorsFromSharedWallets(product.id, currency);
          return derived.length > 0 ? derived : buildMockInvestors(currency);
        })(),
        filings: assetAssignments.map((assignment) => ({
          item: assignment.taskType,
          deadline: assignment.dueDate,
          owner: '基金秘书',
          status: toSecretaryTaskStatus(assignment.status),
        })),
        tasks: assetAssignments.map((assignment) => ({
          id: assignment.id,
          title: assignment.taskType,
          dueDate: assignment.dueDate,
          status: toSecretaryTaskStatus(assignment.status),
          sourceNode: assignment.sourceNode,
        })),
        serviceProviders: [
          { type: 'law_firm', typeLabel: '律师事务所', name: '环球律师事务所', contact: '王律师', status: '已审核通过', lastDelivery: '2026-06-20' },
          { type: 'accounting_firm', typeLabel: '会计师事务所', name: '毕马威会计师事务所', contact: '陈总监', status: '已审核通过', lastDelivery: '2026-06-22' },
          { type: 'security_audit_firm', typeLabel: '技术审计机构', name: '安全链技术审计公司', contact: '刘工程师', status: '审核中', lastDelivery: '2026-06-25' },
          { type: 'licensed_entity', typeLabel: '持牌券商', name: '香港虚拟资产服务有限公司', contact: '张明', status: '已审核通过', lastDelivery: '2026-06-28' },
        ],
        documents: [
          { category: 'application', categoryLabel: '发行申请', name: 'RWA资产发行申请书.pdf', uploader: '发行方', uploadTime: '2026-06-01', size: '2.4 MB', status: '已通过' },
          { category: 'audit', categoryLabel: '审计报告', name: '2026年Q1财务审计报告.pdf', uploader: '毕马威会计师事务所', uploadTime: '2026-06-10', size: '5.8 MB', status: '已通过' },
          { category: 'legal', categoryLabel: '法律文件', name: '法律意见书_签章版.pdf', uploader: '环球律师事务所', uploadTime: '2026-06-12', size: '3.2 MB', status: '已通过' },
          { category: 'nav_report', categoryLabel: '净值报告', name: 'NAV净值报告_202606.pdf', uploader: '基金秘书', uploadTime: '2026-06-20', size: '1.1 MB', status: '已通过' },
          { category: 'operations', categoryLabel: '运营文件', name: '基金治理文件_董事会纪要.pdf', uploader: '基金秘书', uploadTime: '2026-06-22', size: '0.8 MB', status: '审核中' },
          { category: 'security', categoryLabel: '安全审计', name: '智能合约安全审计报告.pdf', uploader: '安全链技术审计公司', uploadTime: '2026-06-25', size: '4.5 MB', status: '审核中' },
        ],
      };

    projects.push(nextProject);
  });

  return projects.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
}

function buildSecretaryDemoFallback(products: Product[]): SecretaryProject[] {
  return products
    .slice(0, 4)
    .map((product, index) => {
      const assetView = buildRwaAssetView(product);
      const nowDate = new Date();
      nowDate.setDate(nowDate.getDate() + 7 + index * 2);
      const dueDate = nowDate.toISOString().slice(0, 10);
      const navValue = (product.initialNav || assetView.nav || 1).toFixed(4);
      const currency = product.currency || 'USD';
      const totalNum = (product.targetRaiseAmount || 10000000);
      const totalStr = totalNum >= 10000000 ? `${(totalNum / 1000000).toFixed(0)}M` : totalNum.toLocaleString();
      return {
        id: product.id,
        name: product.name,
        code: product.code,
        issuer: product.issuerName,
        issuerContact: '张总',
        issuerEmail: `issuer${index + 1}@company.com`,
        status: toLifecycleLabel(product.status),
        nav: navValue,
        annualYield: `${product.expectedReturn.toFixed(1)}%`,
        dividend: '季度分红 4.2%',
        investorCount: assetView.investorCount || 2 + index,
        nextFiling: `${dueDate} 基金治理文件更新`,
        latestBoardMeeting: `${dueDate} 净值与分红披露会议`,
        currency,
        totalSize: `${currency} ${totalStr}`,
        minSubscription: `${currency} 100,000`,
        term: `${product.termMonths || 24} 个月`,
        riskLevel: product.riskLevel || 'R3 中风险',
        investors: (() => {
          const derived = deriveInvestorsFromSharedWallets(product.id, currency);
          return derived.length > 0 ? derived : buildMockInvestors(currency);
        })(),
        filings: [
          { item: '更新净值披露说明', deadline: dueDate, owner: '基金秘书', status: '待处理' as SecretaryTaskStatus },
          { item: '维护预估年化收益口径', deadline: dueDate, owner: '基金秘书', status: '进行中' as SecretaryTaskStatus },
          { item: '上传分红方案与董事会纪要', deadline: dueDate, owner: '基金秘书', status: '待处理' as SecretaryTaskStatus },
          { item: 'NAR1 周年申报', deadline: '2026-08-15', owner: '基金秘书', status: '已完成' as SecretaryTaskStatus },
          { item: 'BR 续期', deadline: '2026-09-20', owner: '基金秘书', status: '待处理' as SecretaryTaskStatus },
        ],
        tasks: [
          { id: `fallback_${product.id}_1`, title: '维护净值与分红披露', dueDate, status: '待处理' as SecretaryTaskStatus, sourceNode: '发行方协作 · 基金秘书补件' },
          { id: `fallback_${product.id}_2`, title: '上传基金治理文件', dueDate, status: '进行中' as SecretaryTaskStatus, sourceNode: '发行方协作 · 治理归档' },
          { id: `fallback_${product.id}_3`, title: 'Q2 NAV 净值更新', dueDate: '2026-07-15', status: '待处理' as SecretaryTaskStatus, sourceNode: '持牌券商运营任务' },
          { id: `fallback_${product.id}_4`, title: '预估年化收益口径更新', dueDate: '2026-07-20', status: '进行中' as SecretaryTaskStatus, sourceNode: '持牌券商运营任务' },
          { id: `fallback_${product.id}_5`, title: '季度分红方案维护', dueDate: '2026-07-25', status: '待处理' as SecretaryTaskStatus, sourceNode: '持牌券商运营任务' },
        ],
        serviceProviders: [
          { type: 'law_firm', typeLabel: '律师事务所', name: '环球律师事务所', contact: '王律师', status: '已审核通过', lastDelivery: '2026-06-20' },
          { type: 'accounting_firm', typeLabel: '会计师事务所', name: '毕马威会计师事务所', contact: '陈总监', status: '已审核通过', lastDelivery: '2026-06-22' },
          { type: 'security_audit_firm', typeLabel: '技术审计机构', name: '安全链技术审计公司', contact: '刘工程师', status: '审核中', lastDelivery: '2026-06-25' },
          { type: 'licensed_entity', typeLabel: '持牌券商', name: '香港虚拟资产服务有限公司', contact: '张明', status: '已审核通过', lastDelivery: '2026-06-28' },
        ],
        documents: [
          { category: 'application', categoryLabel: '发行申请', name: 'RWA资产发行申请书.pdf', uploader: '发行方', uploadTime: '2026-06-01', size: '2.4 MB', status: '已通过' },
          { category: 'audit', categoryLabel: '审计报告', name: '2026年Q1财务审计报告.pdf', uploader: '毕马威会计师事务所', uploadTime: '2026-06-10', size: '5.8 MB', status: '已通过' },
          { category: 'legal', categoryLabel: '法律文件', name: '法律意见书_签章版.pdf', uploader: '环球律师事务所', uploadTime: '2026-06-12', size: '3.2 MB', status: '已通过' },
          { category: 'nav_report', categoryLabel: '净值报告', name: 'NAV净值报告_202606.pdf', uploader: '基金秘书', uploadTime: '2026-06-20', size: '1.1 MB', status: '已通过' },
          { category: 'operations', categoryLabel: '运营文件', name: '基金治理文件_董事会纪要.pdf', uploader: '基金秘书', uploadTime: '2026-06-22', size: '0.8 MB', status: '审核中' },
          { category: 'security', categoryLabel: '安全审计', name: '智能合约安全审计报告.pdf', uploader: '安全链技术审计公司', uploadTime: '2026-06-25', size: '4.5 MB', status: '审核中' },
        ],
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
}

function resolveTaskCategory(taskType: string): SecretaryTaskCategory | null {
  const text = taskType.toLowerCase();
  if (text.includes('nav') || text.includes('净值')) return 'nav';
  if (text.includes('年化') || text.includes('收益')) return 'annual-yield';
  if (text.includes('分红')) return 'dividend';
  return null;
}

function findTaskByCategory(tasks: SecretaryTask[], category: SecretaryTaskCategory) {
  return tasks.find((task) => resolveTaskCategory(task.title) === category) || null;
}

export default function IntermediarySecretaryOpsPage() {
  const [projects, setProjects] = useState<SecretaryProject[]>(() => {
    const productStore = getStoredProducts();
    const fromAssignments = buildSecretaryProjects(productStore);
    if (fromAssignments.length >= 3) return fromAssignments;
    const existingIds = new Set(fromAssignments.map((item) => item.id));
    const fallback = buildSecretaryDemoFallback(productStore).filter((item) => !existingIds.has(item.id));
    return [...fromAssignments, ...fallback].slice(0, 4);
  });

  const [selectedId, setSelectedId] = useState(projects[0]?.id || '');
  const selectedProject = useMemo(
    () => projects.find((item) => item.id === selectedId) || projects[0] || null,
    [projects, selectedId],
  );
  const institutionReviewGroups = useMemo(() => {
    if (!selectedProject) return [];
    return buildSecretaryInstitutionReviewGroups(selectedProject, selectedProject.serviceProviders);
  }, [selectedProject]);

  const [investorTypeFilter, setInvestorTypeFilter] = useState<'all' | SecretaryInvestorType>('all');

  const investorSummary = useMemo(() => {
    const list = selectedProject?.investors || [];
    const total = list.length;
    const byType = {
      机构: list.filter((i) => i.type === '机构').length,
      合格个人: list.filter((i) => i.type === '合格个人').length,
      其他: list.filter((i) => i.type === '其他').length,
    };
    const approved = list.filter((i) => i.statusTone === 'approved').length;
    const pending = list.filter((i) => i.statusTone === 'pending').length;
    const frozen = list.filter((i) => i.statusTone === 'rejected').length;
    const totalAmount = list.reduce((sum, inv) => {
      const num = Number.parseFloat(inv.amount.replace(/[^0-9.]/g, ''));
      return sum + (Number.isNaN(num) ? 0 : num);
    }, 0);
    return { total, byType, approved, pending, frozen, totalAmount, hasShared: list.some((i) => i.source === 'shared_wallet') };
  }, [selectedProject]);

  const filteredInvestors = useMemo(() => {
    const list = selectedProject?.investors || [];
    if (investorTypeFilter === 'all') return list;
    return list.filter((i) => i.type === investorTypeFilter);
  }, [investorTypeFilter, selectedProject]);

  const [activeTab, setActiveTab] = useState('overview');

  const [previewDoc, setPreviewDoc] = useState<{
    id: string;
    name: string;
    typeLabel: string;
    source: string;
    updatedAt: string;
    status: 'approved' | 'pending' | 'rejected';
    statusLabel: string;
    summary: string;
    previewUrl: string;
    history: Array<{
      version: string;
      updatedAt: string;
      status: 'approved' | 'pending' | 'rejected';
      summary: string;
      isLatest: boolean;
      previewUrl: string;
    }>;
  } | null>(null);

  const handlePreviewDocument = (doc: { name: string; categoryLabel: string; uploader: string; uploadTime: string; status: string; size: string }) => {
    const status = doc.status === '已通过' ? 'approved' : doc.status === '已驳回' ? 'rejected' : 'pending';
    const statusLabel = doc.status === '已通过' ? '已通过' : doc.status === '已驳回' ? '已驳回' : '待审核';
    setPreviewDoc({
      id: doc.name,
      name: doc.name,
      typeLabel: doc.categoryLabel,
      source: doc.uploader,
      updatedAt: `${doc.uploadTime} · ${doc.size}`,
      status,
      statusLabel,
      summary: `由${doc.uploader}提交的${doc.categoryLabel}，更新于${doc.uploadTime}，文件大小 ${doc.size}。`,
      previewUrl: '/documents/sample-asset-document.pdf',
      history: [
        {
          version: 'v1.0',
          updatedAt: `${doc.uploadTime}`,
          status,
          summary: status === 'approved' ? '已通过审核。' : status === 'rejected' ? '已驳回，待补正。' : '待审核。',
          isLatest: true,
          previewUrl: '/documents/sample-asset-document.pdf',
        },
      ],
    });
  };

  const handleDownloadDocument = (doc: { name: string; categoryLabel: string; uploader: string }) => {
    const content = [
      'Starrysea - 基金秘书项目资料下载',
      `文件：${doc.name}`,
      `分类：${doc.categoryLabel}`,
      `提交方：${doc.uploader}`,
      '',
      '当前下载内容为文件摘要。接入文件服务后，此处将下载原始上传文件。',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = doc.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success('文件下载已开始', { description: doc.name });
  };

  const [navDraft, setNavDraft] = useState(selectedProject?.nav || '1.0000');
  const [yieldDraft, setYieldDraft] = useState(selectedProject?.annualYield || '0.0%');
  const [dividendDraft, setDividendDraft] = useState('季度分红 4.2%');
  const [noteDraft, setNoteDraft] = useState('根据董事会审议结果更新净值与收益披露口径。');
  const [documentDraft, setDocumentDraft] = useState('基金秘书_净值与分红维护说明.pdf');

  const refreshProjects = (projectId?: string) => {
    const latestProducts = getStoredProducts();
    const refreshedFromAssignments = buildSecretaryProjects(latestProducts);
    const refreshed =
      refreshedFromAssignments.length >= 3
        ? refreshedFromAssignments
        : [
            ...refreshedFromAssignments,
            ...buildSecretaryDemoFallback(latestProducts).filter(
              (item) => !new Set(refreshedFromAssignments.map((row) => row.id)).has(item.id),
            ),
          ].slice(0, 4);
    setProjects(refreshed);
    const targetProject = refreshed.find((item) => item.id === (projectId || selectedProject?.id)) || refreshed[0];
    if (!targetProject) return;
    setSelectedId(targetProject.id);
    setNavDraft(targetProject.nav);
    setYieldDraft(targetProject.annualYield);
    const workflow = getRwaWorkflowState(targetProject.id);
    setDividendDraft(workflow.secretaryMaintenance?.dividendRate || '季度分红 4.2%');
    setDocumentDraft(workflow.secretaryMaintenance?.documentNames?.join('；') || '基金秘书_净值与分红维护说明.pdf');
  };

  const getTaskAssignmentById = (taskId: string): IssuerTaskAssignment | null => {
    const assignment = getStoredIssuerTaskAssignments().find((item) => item.id === taskId);
    return assignment || null;
  };

  const getCurrentTask = (category: SecretaryTaskCategory) => {
    if (!selectedProject) return null;
    return findTaskByCategory(selectedProject.tasks, category);
  };

  const handleStartTask = (category: SecretaryTaskCategory) => {
    if (!selectedProject) return;
    const task = getCurrentTask(category);
    if (!task) {
      toast.error('当前项目暂无该类别任务', {
        description: '请先让发行方在任务指派台给基金秘书下发对应任务。',
      });
      return;
    }
    const assignment = getTaskAssignmentById(task.id);
    if (!assignment) {
      toast.warning('当前任务暂不可回传状态');
      return;
    }
    if (assignment.status === 'completed') {
      toast.info('该任务已完成');
      return;
    }
    updateIssuerTaskAssignmentById(assignment.id, {
      status: 'in_progress',
    });
    appendTaskOperationLog({
      assignmentId: assignment.id,
      assetId: assignment.assetId,
      assetName: assignment.assetName,
      intermediaryId: assignment.intermediaryId,
      intermediaryName: assignment.intermediaryName,
      intermediaryType: assignment.intermediaryType,
      taskType: assignment.taskType,
      operation: 'started',
      operator: '基金秘书',
      detail: `基金秘书已开始处理「${assignment.taskType}」。`,
      dueDate: assignment.dueDate,
    });
    refreshProjects(selectedProject.id);
    toast.success('任务已标记为进行中');
  };

  const handleProjectChange = (projectId: string) => {
    const next = projects.find((item) => item.id === projectId) || null;
    if (!next) return;
    setSelectedId(next.id);
    setNavDraft(next.nav);
    setYieldDraft(next.annualYield);
    const workflow = getRwaWorkflowState(next.id);
    setDividendDraft(workflow.secretaryMaintenance?.dividendRate || '季度分红 4.2%');
    setDocumentDraft(workflow.secretaryMaintenance?.documentNames?.join('；') || '基金秘书_净值与分红维护说明.pdf');
    setNoteDraft('根据最新会议决议与项目披露要求更新。');
  };

  const handleSave = (category: SecretaryTaskCategory) => {
    if (!selectedProject) return;
    const navValue = Number.parseFloat(navDraft);
    const normalizedYield = Number.parseFloat(yieldDraft.replace('%', ''));
    if (category === 'nav' && (Number.isNaN(navValue) || navValue <= 0)) {
      toast.error('请填写有效 NAV 数值');
      return;
    }
    if (category === 'annual-yield' && Number.isNaN(normalizedYield)) {
      toast.error('请填写有效年化收益');
      return;
    }
    const fallbackNav = Number.parseFloat(selectedProject.nav);
    const fallbackYield = Number.parseFloat(selectedProject.annualYield.replace('%', ''));
    const finalNav = Number.isNaN(navValue) || navValue <= 0 ? fallbackNav : navValue;
    const finalYield = Number.isNaN(normalizedYield) ? fallbackYield : normalizedYield;

    const products = getStoredProducts();
    const index = products.findIndex((item) => item.id === selectedProject.id);
    if (index >= 0) {
      products[index] = {
        ...products[index],
        initialNav: finalNav,
        expectedReturn: finalYield,
        updatedAt: new Date().toISOString(),
      };
      saveStoredProducts(products);
    }

    upsertRwaWorkflowState(
      selectedProject.id,
      {
        lastUpdatedBy: '基金秘书',
        latestStatusNote: '基金秘书已更新净值、预估年化、分红安排并上传相关说明文件。',
        secretaryMaintenance: {
          nav: finalNav,
          annualYield: finalYield,
          dividendRate: dividendDraft,
          notes: noteDraft,
          documentNames: documentDraft
            .split(/[；;\n]/)
            .map((item) => item.trim())
            .filter(Boolean),
          updatedAt: new Date().toISOString(),
          updatedBy: '基金秘书',
        },
      },
      products[index] || undefined,
    );

    const task = getCurrentTask(category);
    const assignment = task ? getTaskAssignmentById(task.id) : null;
    if (assignment) {
      updateIssuerTaskAssignmentById(assignment.id, {
        status: 'completed',
      });
      appendTaskOperationLog({
        assignmentId: assignment.id,
        assetId: assignment.assetId,
        assetName: assignment.assetName,
        intermediaryId: assignment.intermediaryId,
        intermediaryName: assignment.intermediaryName,
        intermediaryType: assignment.intermediaryType,
        taskType: assignment.taskType,
        operation: 'submitted',
        operator: '基金秘书',
        detail: `基金秘书已完成并提交「${assignment.taskType}」处理结果。`,
        dueDate: assignment.dueDate,
      });
    }

    refreshProjects(selectedProject.id);
    const savedLabel = category === 'nav'
      ? 'NAV净值'
      : category === 'annual-yield'
        ? '预估年化收益'
        : '分红维护';
    toast.success('基金秘书维护结果已保存', {
      description: `${selectedProject.name} 的${savedLabel}内容已同步共享数据，并更新任务状态。`,
    });
  };

  if (!selectedProject) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-gray-900">基金秘书总览</h1>
        <Card>
          <CardContent className="p-8 text-center text-sm text-gray-500">
            暂无已指派给基金秘书的项目。请先在发行方门户为资产指定基金秘书并下发任务。
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">基金秘书总览</h1>
          <p className="mt-1 text-gray-500">查看参与的 RWA 项目全量资料、投资者摘要、法定申报事项，并维护 NAV 与年化收益。</p>
        </div>
        <Badge className="bg-cyan-100 text-cyan-700">基金秘书后台</Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 className="h-5 w-5 text-cyan-600" />
              参与项目
            </CardTitle>
            <CardDescription>基金秘书可查看其参与的 RWA 项目全量信息与治理事项。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {projects.map((project) => (
              <button
                key={project.id}
                type="button"
                onClick={() => handleProjectChange(project.id)}
                className={`w-full rounded-lg border p-4 text-left transition ${selectedId === project.id ? 'border-cyan-400 bg-cyan-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-gray-900">{project.name}</p>
                  <Badge variant="outline">{project.status}</Badge>
                </div>
                <p className="mt-1 text-xs text-gray-500">{project.code} · {project.issuer}</p>
                <p className="mt-2 text-xs text-gray-600">下个申报：{project.nextFiling}</p>
              </button>
            ))}
          </CardContent>
        </Card>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList>
            <TabsTrigger value="overview">项目总览</TabsTrigger>
            <TabsTrigger value="investors">投资者摘要</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-cyan-600" />
                  项目详情总览
                </CardTitle>
                <CardDescription>
                  基金秘书可在这里查看自己负责项目的完整详情，包含发行方提交内容，以及律师事务所、会计师事务所、基金秘书、持牌券商等所有参与方提交的资料。
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Accordion type="single" collapsible className="w-full" defaultValue="project-overview">
                  <AccordionItem value="project-overview" className="border rounded-xl px-4">
                    <AccordionTrigger className="text-left">
                      <div>
                        <p className="text-base font-semibold text-gray-900">展开查看项目全量资料</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          默认收起。这里仅用于查看发行方与各参与方提交的完整资料，不提供审核动作；任务处理请进入「任务中心」。
                        </p>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-4 pb-2">
                        <div className="rounded-lg border border-cyan-100 bg-cyan-50/60 p-4">
                          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                            <div>
                              <p className="text-sm font-semibold text-gray-900">项目全量资料视图</p>
                              <p className="mt-1 text-sm text-gray-500">
                                这里用于先完整查看项目基础信息、发行方资料和各参与方交付内容。需要逐项处理时，请前往「任务中心」。
                              </p>
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                              <ReadOnlyItem label="资料提供方">{institutionReviewGroups.length} 组</ReadOnlyItem>
                              <ReadOnlyItem label="当前工作流">{selectedProject.status}</ReadOnlyItem>
                              <ReadOnlyItem label="部署链">ethereum</ReadOnlyItem>
                              <ReadOnlyItem label="各角色主服务机构">{selectedProject.serviceProviders.length} 家</ReadOnlyItem>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl border bg-white p-4">
                          <p className="text-base font-semibold text-gray-900">发行方提交信息</p>
                          <div className="mt-3 rounded-lg bg-slate-50 px-4 py-3">
                            <p className="text-sm leading-7 text-gray-700">
                              发行方：{selectedProject.issuer}；产品：{selectedProject.name}；
                              代码：{selectedProject.code}；资产类型：money_market_fund；
                              底层资产：美国国库券、银行定期存款、商业票据；
                              法律属地：美国 (United States) - 特拉华州；
                              代币发行总量：120,000,000；计价货币：{selectedProject.currency}；
                              管理人：未维护；托管机构：未维护；审计机构：未维护；
                              最小认购额：100；产品说明：投资于高信用评级的短期美元资产，主要包括美国国库券、银行定期存款和高质量商业票据。；
                              当前状态：{selectedProject.status}。
                            </p>
                          </div>

                          <div className="mt-4 grid gap-4 md:grid-cols-5">
                            <div className="rounded-lg border bg-white p-3">
                              <p className="text-xs text-gray-500">当前 NAV</p>
                              <p className="mt-1 text-xl font-bold text-gray-900">{selectedProject.nav}</p>
                            </div>
                            <div className="rounded-lg border bg-white p-3">
                              <p className="text-xs text-gray-500">预估年化</p>
                              <p className="mt-1 text-xl font-bold text-gray-900">{selectedProject.annualYield}</p>
                            </div>
                            <div className="rounded-lg border bg-white p-3">
                              <p className="text-xs text-gray-500">分红安排</p>
                              <p className="mt-1 text-base font-bold text-gray-900">{selectedProject.dividend}</p>
                            </div>
                            <div className="rounded-lg border bg-white p-3">
                              <p className="text-xs text-gray-500">投资者数量</p>
                              <p className="mt-1 text-xl font-bold text-gray-900">{selectedProject.investorCount}</p>
                            </div>
                            <div className="rounded-lg border bg-white p-3">
                              <p className="text-xs text-gray-500">募集规模</p>
                              <p className="mt-1 text-lg font-bold text-gray-900">{selectedProject.totalSize}</p>
                            </div>
                          </div>

                          <div className="mt-3 space-y-3">
                            {institutionReviewGroups
                              .filter((group) => group.tag === '发行方')
                              .flatMap((group) => group.items)
                              .map((doc, index) => (
                                <div key={`issuer-doc-${index}`} className="rounded-lg border bg-white p-4">
                                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                                    <div>
                                      <div className="flex flex-wrap items-center gap-2">
                                        <p className="font-medium text-gray-900">{doc.name}</p>
                                        <Badge variant="outline">{doc.uploader}</Badge>
                                        <Badge className={doc.status === '已通过' ? 'bg-emerald-100 text-emerald-700' : doc.status === '已驳回' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}>
                                          {doc.status}
                                        </Badge>
                                      </div>
                                      <p className="mt-1 text-xs text-gray-500">{doc.categoryLabel} · {doc.uploadTime} · {doc.size}</p>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                      <Button variant="outline" size="sm" onClick={() => handlePreviewDocument(doc)}><Eye className="mr-1 h-3.5 w-3.5" />查看</Button>
                                      <Button variant="outline" size="sm" onClick={() => handleDownloadDocument(doc)}><Download className="mr-1 h-3.5 w-3.5" />下载</Button>
                                    </div>
                                  </div>
                                </div>
                              ))}
                          </div>
                        </div>

                        <div className="rounded-xl border bg-white p-4">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-gray-900">各参与方提交信息</p>
                              <p className="mt-1 text-xs text-gray-500">
                                按资料提供机构分组查看。基金秘书、律师事务所、会计师事务所、持牌券商等提交内容均在此集中展示。
                              </p>
                            </div>
                            <Badge variant="outline">{institutionReviewGroups.filter((group) => group.tag !== '发行方').length} 家机构</Badge>
                          </div>
                          <div className="mt-3 space-y-4">
                            {(() => {
                              const nonIssuerGroups = institutionReviewGroups.filter((group) => group.tag !== '发行方');
                              const mergedGroups: SecretaryReviewGroup[] = [];
                              const secretaryItems: SecretaryProject['documents'] = [];
                              nonIssuerGroups.forEach((group) => {
                                if (group.tag === '基金秘书') {
                                  secretaryItems.push(...group.items);
                                } else {
                                  mergedGroups.push(group);
                                }
                              });
                              if (secretaryItems.length > 0) {
                                mergedGroups.unshift({
                                  key: 'fund_secretary',
                                  title: '基金秘书',
                                  tag: '基金秘书',
                                  items: secretaryItems,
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
                                  {group.items.map((doc, index) => (
                                    <div key={`${group.key}-${index}`} className="rounded-lg border bg-white p-4">
                                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                                        <div>
                                          <div className="flex flex-wrap items-center gap-2">
                                            <p className="font-medium text-gray-900">{doc.name}</p>
                                            <Badge variant="outline">{doc.uploader}</Badge>
                                            <Badge className={doc.status === '已通过' ? 'bg-emerald-100 text-emerald-700' : doc.status === '已驳回' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}>
                                              {doc.status}
                                            </Badge>
                                          </div>
                                          <p className="mt-1 text-xs text-gray-500">{doc.categoryLabel} · {doc.uploadTime} · {doc.size}</p>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                          <Button variant="outline" size="sm" onClick={() => handlePreviewDocument(doc)}><Eye className="mr-1 h-3.5 w-3.5" />查看</Button>
                                          <Button variant="outline" size="sm" onClick={() => handleDownloadDocument(doc)}><Download className="mr-1 h-3.5 w-3.5" />下载</Button>
                                        </div>
                                      </div>
                                    </div>
                                  ))}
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

            <Card className="mt-4 border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ClipboardList className="h-5 w-5 text-cyan-600" />
                  待办任务（任务中心同步）
                </CardTitle>
                <CardDescription>以下任务来自任务中心，点击可前往任务中心处理</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {selectedProject.tasks.map((task) => (
                  <div key={task.id} className="flex items-center justify-between rounded-lg border bg-white p-3">
                    <div className="flex items-center gap-3">
                      <Clock className="h-4 w-4 text-gray-400" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">{task.title}</p>
                        <p className="mt-0.5 text-xs text-gray-500">来源：{task.sourceNode} · 截止：{task.dueDate}</p>
                      </div>
                    </div>
                    <Badge variant="outline">{task.status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="mt-4 border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <CalendarClock className="h-5 w-5 text-cyan-600" />
                  法定申报与治理档案
                </CardTitle>
                <CardDescription>基金秘书负责的法定申报与治理事务进度</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {selectedProject.filings.map((item) => (
                  <div key={`${selectedProject.id}-${item.item}`} className="flex items-center justify-between rounded-lg border bg-white p-3">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{item.item}</p>
                      <p className="mt-0.5 text-xs text-gray-500">责任人：{item.owner} · 截止：{item.deadline}</p>
                    </div>
                    <Badge variant="outline">{item.status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="investors">
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <Users className="h-5 w-5 text-cyan-600" />
                      投资者摘要（只读）
                    </CardTitle>
                    <CardDescription>基金秘书仅查看参与项目的投资者信息摘要，不直接操作认购与白名单。</CardDescription>
                  </div>
                  {investorSummary.hasShared && (
                    <Badge className="bg-emerald-100 text-emerald-700">数据已联动白名单钱包</Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  <ReadOnlyItem label="投资者总数">{investorSummary.total}</ReadOnlyItem>
                  <ReadOnlyItem label="累计认购金额">{selectedProject.currency} {investorSummary.totalAmount.toLocaleString()}</ReadOnlyItem>
                  <ReadOnlyItem label="已确认 / 待确认">
                    <span className="text-emerald-600">{investorSummary.approved}</span>
                    <span className="mx-1 text-gray-400">/</span>
                    <span className="text-amber-600">{investorSummary.pending}</span>
                    {investorSummary.frozen > 0 && <span className="ml-2 text-red-600">冻结 {investorSummary.frozen}</span>}
                  </ReadOnlyItem>
                  <ReadOnlyItem label="机构 / 合格个人 / 其他">
                    {investorSummary.byType.机构} / {investorSummary.byType.合格个人} / {investorSummary.byType.其他}
                  </ReadOnlyItem>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-gray-500">筛选类型：</span>
                  {(['all', '机构', '合格个人', '其他'] as const).map((t) => {
                    const count = t === 'all' ? investorSummary.total : investorSummary.byType[t];
                    const active = investorTypeFilter === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setInvestorTypeFilter(t)}
                        className={`rounded-full border px-3 py-1 text-xs transition ${active ? 'border-cyan-400 bg-cyan-50 text-cyan-700' : 'border-slate-200 bg-white text-gray-600 hover:bg-slate-50'}`}
                      >
                        {t === 'all' ? '全部' : t} <span className="ml-1 text-gray-400">{count}</span>
                      </button>
                    );
                  })}
                </div>

                {filteredInvestors.length === 0 ? (
                  <div className="rounded-lg border border-dashed bg-slate-50 px-4 py-8 text-center text-sm text-gray-500">
                    当前筛选条件下暂无投资者
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredInvestors.map((investor, index) => {
                      const toneClass = investor.statusTone === 'approved'
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : investor.statusTone === 'pending'
                          ? 'border-amber-200 bg-amber-50/40'
                          : investor.statusTone === 'rejected'
                            ? 'border-red-200 bg-red-50/40'
                            : 'border-slate-200 bg-white';
                      const statusBadgeClass = investor.statusTone === 'approved'
                        ? 'bg-emerald-100 text-emerald-700'
                        : investor.statusTone === 'pending'
                          ? 'bg-amber-100 text-amber-700'
                          : investor.statusTone === 'rejected'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-slate-100 text-slate-700';
                      return (
                        <div key={`${selectedProject.id}-${investor.name}-${index}`} className={`rounded-lg border p-4 ${toneClass}`}>
                          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-medium text-gray-900">{investor.name}</p>
                                <Badge variant="outline">{investor.type}</Badge>
                                <Badge className={statusBadgeClass}>{investor.status}</Badge>
                                {investor.source === 'mock' && (
                                  <Badge variant="outline" className="border-dashed text-gray-400">示例</Badge>
                                )}
                              </div>
                              <div className="mt-2 grid gap-x-6 gap-y-1 text-xs text-gray-600 sm:grid-cols-2 lg:grid-cols-3">
                                <span>认购金额：<span className="font-medium text-gray-900">{investor.amount}</span></span>
                                {investor.holdings !== undefined && (
                                  <span>持仓份额：<span className="font-medium text-gray-900">{investor.holdings.toLocaleString()}</span></span>
                                )}
                                {investor.chain && (
                                  <span>所在链：<span className="font-medium text-gray-900">{investor.chain}</span></span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <DocumentPreviewDialog
        open={!!previewDoc}
        onOpenChange={(open) => !open && setPreviewDoc(null)}
        document={previewDoc}
        description="基金秘书可在此查看项目内容与文件摘要，并据此了解各提供方提交情况。"
        showDownload
        onDownload={(doc) => handleDownloadDocument({ name: doc.name, categoryLabel: doc.typeLabel || '', uploader: doc.source || '' })}
        contentClassName="!max-w-4xl"
      />
    </div>
  );
}
