'use client';

import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DocumentPreviewDialog } from '@/components/common/document-preview-dialog';
import { ClipboardCheck, Users, Building2, Eye, Download } from 'lucide-react';
import { toast } from 'sonner';
import { getStoredProducts, type Product } from '@/lib/product-utils';
import { getTopWalletHoldingsForAsset } from '@/lib/rwa-demo-shared';
import { getStoredIssuerTaskAssignments } from '@/lib/intermediary-task-assignments';
import { buildRwaAssetView } from '@/lib/rwa-asset-view';
import { useAssetAttributeConfig } from '@/lib/asset-attribute-config';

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
  if (uploader.includes('评级') || uploader.includes('評級')) return '评级机构';
  if (uploader.includes('评估') || uploader.includes('估值') || uploader.includes('評估')) return '评估机构';
  if (uploader.includes('合约') || uploader.includes('合約') || uploader.includes('Starrysea')) return '合约技术服务机构';
  if (uploader.includes('审计') || uploader.includes('審計')) return '技术审计机构';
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
          { type: 'contract_tech_firm', typeLabel: '合约技术服务机构', name: 'Starrysea Labs 合约技术团队', contact: '郑工', status: '已审核通过', lastDelivery: '2026-06-18' },
          { type: 'rating_agency', typeLabel: '评级机构', name: '中诚信国际评级', contact: '孙分析师', status: '已审核通过', lastDelivery: '2026-06-15' },
          { type: 'valuation_agency', typeLabel: '评估机构', name: '戴德梁行估值顾问', contact: '林评估师', status: '审核中', lastDelivery: '2026-06-24' },
          { type: 'fund_secretary', typeLabel: '基金秘书', name: '时富金融服务有限公司', contact: '周秘书', status: '已审核通过', lastDelivery: '2026-06-22' },
        ],
        documents: [
          { category: 'application', categoryLabel: '发行申请', name: 'RWA资产发行申请书.pdf', uploader: '发行方', uploadTime: '2026-06-01', size: '2.4 MB', status: '已通过' },
          { category: 'audit', categoryLabel: '审计报告', name: '2026年Q1财务审计报告.pdf', uploader: '毕马威会计师事务所', uploadTime: '2026-06-10', size: '5.8 MB', status: '已通过' },
          { category: 'legal', categoryLabel: '法律文件', name: '法律意见书_签章版.pdf', uploader: '环球律师事务所', uploadTime: '2026-06-12', size: '3.2 MB', status: '已通过' },
          { category: 'nav_report', categoryLabel: '净值报告', name: 'NAV净值报告_202606.pdf', uploader: '时富金融服务有限公司', uploadTime: '2026-06-20', size: '1.1 MB', status: '已通过' },
          { category: 'operations', categoryLabel: '运营文件', name: '基金治理文件_董事会纪要.pdf', uploader: '时富金融服务有限公司', uploadTime: '2026-06-22', size: '0.8 MB', status: '审核中' },
          { category: 'security', categoryLabel: '安全审计', name: '智能合约安全审计报告.pdf', uploader: '安全链技术审计公司', uploadTime: '2026-06-25', size: '4.5 MB', status: '审核中' },
          { category: 'contract_tech', categoryLabel: '合约技术', name: '智能合约开发方案与部署记录.pdf', uploader: 'Starrysea Labs 合约技术团队', uploadTime: '2026-06-18', size: '6.2 MB', status: '已通过' },
          { category: 'rating', categoryLabel: '评级报告', name: '资产信用评级报告_中诚信.pdf', uploader: '中诚信国际评级', uploadTime: '2026-06-15', size: '2.8 MB', status: '已通过' },
          { category: 'valuation', categoryLabel: '估值报告', name: '底层资产估值报告_戴德梁行.pdf', uploader: '戴德梁行估值顾问', uploadTime: '2026-06-24', size: '3.6 MB', status: '审核中' },
          { category: 'broker', categoryLabel: '券商文件', name: '首发钱包资料包_持牌券商.pdf', uploader: '香港虚拟资产服务有限公司', uploadTime: '2026-06-28', size: '4.1 MB', status: '已通过' },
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
          { type: 'contract_tech_firm', typeLabel: '合约技术服务机构', name: 'Starrysea Labs 合约技术团队', contact: '郑工', status: '已审核通过', lastDelivery: '2026-06-18' },
          { type: 'rating_agency', typeLabel: '评级机构', name: '中诚信国际评级', contact: '孙分析师', status: '已审核通过', lastDelivery: '2026-06-15' },
          { type: 'valuation_agency', typeLabel: '评估机构', name: '戴德梁行估值顾问', contact: '林评估师', status: '审核中', lastDelivery: '2026-06-24' },
          { type: 'fund_secretary', typeLabel: '基金秘书', name: '时富金融服务有限公司', contact: '周秘书', status: '已审核通过', lastDelivery: '2026-06-22' },
        ],
        documents: [
          { category: 'application', categoryLabel: '发行申请', name: 'RWA资产发行申请书.pdf', uploader: '发行方', uploadTime: '2026-06-01', size: '2.4 MB', status: '已通过' },
          { category: 'audit', categoryLabel: '审计报告', name: '2026年Q1财务审计报告.pdf', uploader: '毕马威会计师事务所', uploadTime: '2026-06-10', size: '5.8 MB', status: '已通过' },
          { category: 'legal', categoryLabel: '法律文件', name: '法律意见书_签章版.pdf', uploader: '环球律师事务所', uploadTime: '2026-06-12', size: '3.2 MB', status: '已通过' },
          { category: 'nav_report', categoryLabel: '净值报告', name: 'NAV净值报告_202606.pdf', uploader: '时富金融服务有限公司', uploadTime: '2026-06-20', size: '1.1 MB', status: '已通过' },
          { category: 'operations', categoryLabel: '运营文件', name: '基金治理文件_董事会纪要.pdf', uploader: '时富金融服务有限公司', uploadTime: '2026-06-22', size: '0.8 MB', status: '审核中' },
          { category: 'security', categoryLabel: '安全审计', name: '智能合约安全审计报告.pdf', uploader: '安全链技术审计公司', uploadTime: '2026-06-25', size: '4.5 MB', status: '审核中' },
          { category: 'contract_tech', categoryLabel: '合约技术', name: '智能合约开发方案与部署记录.pdf', uploader: 'Starrysea Labs 合约技术团队', uploadTime: '2026-06-18', size: '6.2 MB', status: '已通过' },
          { category: 'rating', categoryLabel: '评级报告', name: '资产信用评级报告_中诚信.pdf', uploader: '中诚信国际评级', uploadTime: '2026-06-15', size: '2.8 MB', status: '已通过' },
          { category: 'valuation', categoryLabel: '估值报告', name: '底层资产估值报告_戴德梁行.pdf', uploader: '戴德梁行估值顾问', uploadTime: '2026-06-24', size: '3.6 MB', status: '审核中' },
          { category: 'broker', categoryLabel: '券商文件', name: '首发钱包资料包_持牌券商.pdf', uploader: '香港虚拟资产服务有限公司', uploadTime: '2026-06-28', size: '4.1 MB', status: '已通过' },
        ],
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
}

export default function IntermediarySecretaryOpsPage() {
  const [projects] = useState<SecretaryProject[]>(() => {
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
  const [overviewProviderTab, setOverviewProviderTab] = useState<string>('');
  const { config: assetAttrConfig } = useAssetAttributeConfig();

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

  const handleProjectChange = (projectId: string) => {
    const next = projects.find((item) => item.id === projectId) || null;
    if (!next) return;
    setSelectedId(next.id);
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
                  基金秘书可在这里查看自己负责项目的完整详情，包含发行方提交内容，以及律师事务所、会计师事务所、技术审计机构、基金秘书、合约技术服务机构、评级机构、评估机构、持牌券商等所有参与方提交的资料。
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-5 pb-2">
                  {(() => {
                    const issuerGroup = institutionReviewGroups.find((g) => g.tag === '发行方');
                    const nonIssuerGroups = institutionReviewGroups.filter((g) => g.tag !== '发行方');
                    const providerTabs = [
                      { key: 'issuer', label: '发行方', sub: `${(issuerGroup?.items || []).length} 项` },
                      ...nonIssuerGroups.map((g, i) => ({ key: `provider_${i}`, label: g.tag, sub: `${g.items.length} 项` })),
                    ];
                    const activeTabKey = overviewProviderTab || providerTabs[0]?.key || '';
                    const activeIndex = providerTabs.findIndex((t) => t.key === activeTabKey);
                    const activeGroup = activeTabKey === 'issuer' ? issuerGroup : nonIssuerGroups[activeIndex - 1];
                    const renderDocCard = (doc: SecretaryProject['documents'][number]) => {
                      const statusLabel = doc.status === '已通过' ? '已通过' : doc.status === '已驳回' ? '已驳回' : '待审核';
                      return (
                      <div className="rounded-lg border bg-white p-4">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-medium text-gray-900">{doc.name}</p>
                              <Badge variant="outline">{doc.uploader}</Badge>
                              <Badge className={doc.status === '已通过' ? 'bg-emerald-100 text-emerald-700' : doc.status === '已驳回' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}>
                                {statusLabel}
                              </Badge>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">{doc.categoryLabel} · {doc.uploadTime} · {doc.size}</p>
                            <p className="mt-2 text-sm text-gray-700">已上传{doc.categoryLabel}：{doc.name}</p>
                            <p className="mt-2 text-xs text-muted-foreground">文件：{doc.name}</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button variant="outline" size="sm" onClick={() => handlePreviewDocument(doc)}><Eye className="mr-1 h-3.5 w-3.5" />查看</Button>
                            <Button variant="outline" size="sm" onClick={() => handleDownloadDocument(doc)}><Download className="mr-1 h-3.5 w-3.5" />下载</Button>
                          </div>
                        </div>
                      </div>
                      );
                    };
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
                              className={
                                'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ' +
                                (activeTabKey === tab.key
                                  ? 'bg-cyan-600 text-white shadow-sm'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200')
                              }
                            >
                              {tab.label}
                              <span className={'text-xs ' + (activeTabKey === tab.key ? 'text-white/70' : 'text-slate-400')}>{tab.sub}</span>
                            </button>
                          ))}
                        </div>
                        <div className="mt-4">
                          {activeTabKey === 'issuer' && (
                            <div className="space-y-4">
                              {(() => {
                                const issuerName = selectedProject.issuer || '发行方';
                                const kyb = {
                                  companyName: issuerName,
                                  registrationNumber: `CR-${(selectedProject.code || 'RWA').slice(-6).toUpperCase()}`,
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
                                const kybStatus = selectedProject.status === '已上线/已通过' ? 'verified' : 'pending';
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
                                        <p className="text-sm text-gray-700">{kyb.companyName || selectedProject.issuer}</p>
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
                                  name: selectedProject.name || '湾区物流仓储收益权',
                                  assetType: 'finance_lease',
                                  ticker: selectedProject.code || 'GBLW',
                                  tokenSupply: '35000000',
                                  currency: selectedProject.currency || 'HKDR',
                                  chains: ['ethereum', 'polygon'],
                                  chainAllocationSummary: JSON.stringify({ ethereum: '20000000', polygon: '15000000' }),
                                  totalValue: selectedProject.totalSize || '50000000',
                                  underlyingAsset: '核心企业已确认应收账款、保险覆盖应收账款、保理回购增信份额',
                                  underlyingAssetJurisdiction: '香港 (Hong Kong)',
                                  manager: '湾区资产管理有限公司',
                                  custodian: '中银香港信托托管部',
                                  auditor: '德勤·关黄陈方会计师行',
                                  maturity: selectedProject.term || '36个月',
                                  description: '本资产为湾区物流仓储收益权 RWA，底层资产为核心企业已确认的应收账款组合，覆盖核心企业确权、信用保险及保理回购增信，整体风险可控，适合稳健型合格投资者。',
                                  riskLevel: selectedProject.riskLevel || 'medium',
                                  nationalityList: ['HK', 'SG'],
                                  investorTypes: 'qualified',
                                  holdingLimits: '单笔最低 1万，单笔最高 500万，累计不超过 1000万',
                                  complianceMinSubscription: '10000',
                                  complianceMaxSubscription: '5000000',
                                  complianceMaxHoldingPerInvestor: '10000000',
                                  complianceMaxInvestorCount: '200',
                                  blacklists: '系统强制接入 AML/制裁名单，包含联合国制裁名单、OFAC SDN 名单、EU 制裁名单',
                                };
                                return (
                                  <div className="rounded-lg bg-slate-50 p-4">
                                    <div className="mb-3 flex items-center justify-between">
                                      <p className="text-sm font-semibold text-gray-900">资产资料概览（上线审核提交）</p>
                                      <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">演示数据</Badge>
                                    </div>
                                    <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                                      {orderedFieldIds.map((fieldId) => {
                                        if (!(fieldId in demoData)) return null;
                                        const label = fieldLabelMap.get(fieldId) || fieldId;
                                        const val = demoData[fieldId];
                                        const isLong = fieldId === 'description' || fieldId === 'chainAllocationSummary' || (typeof val === 'string' && val.length > 40);
                                        return (
                                          <div key={fieldId} className={'space-y-1 ' + (isLong ? 'sm:col-span-2' : '')}>
                                            <p className="text-xs text-slate-400">{label}</p>
                                            <p className="text-sm leading-6 text-gray-700">{formatValue(fieldId, val)}</p>
                                          </div>
                                        );
                                      })}
                                    </div>
                                    <div className="mt-3 space-y-1 border-t pt-3 sm:col-span-2">
                                      <p className="text-xs text-slate-400">当前状态</p>
                                      <p className="text-sm text-gray-700">{selectedProject.status}</p>
                                    </div>
                                  </div>
                                );
                              })()}
                              <div className="rounded-xl border bg-slate-50 p-4">
                                <div className="mb-3 flex items-center justify-between">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-semibold text-gray-900">{activeGroup.title}</p>
                                    <Badge variant="outline">{activeGroup.tag}</Badge>
                                  </div>
                                  <Badge variant="outline">{activeGroup.items.length} 项</Badge>
                                </div>
                                <div className="space-y-3">
                                  {activeGroup.items.map((doc, index) => (
                                    <div key={`${activeGroup.key}-${index}`}>{renderDocCard(doc)}</div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}
                          {activeTabKey !== 'issuer' && !activeGroup && (
                            <div className="rounded-md border border-dashed bg-white px-3 py-4 text-sm text-muted-foreground">暂无该机构提交的资料</div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
                </div>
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
