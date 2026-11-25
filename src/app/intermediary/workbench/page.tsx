'use client';

import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Briefcase,
  AlertCircle,
  ArrowRight,
  Calendar,
  Scale,
  Calculator,
  Shield,
  Landmark,
  FileText,
  Wallet,
  Snowflake,
  ClipboardList,
  Upload,
  LineChart,
  Cog,
  FileCode,
  Package,
  Bot,
  CheckCircle2,
  Loader2,
  ReceiptText,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { getIntermediaryType, useDemoMode, type IntermediaryType } from '@/contexts/demo-mode-context';
import {
  getReviewFeedbacksForAudience,
  markReviewFeedbackResubmitted,
  type ReviewFeedback,
} from '@/lib/review-feedback';
import {
  getStoredIssuerTaskAssignments,
  updateIssuerTaskAssignmentById,
  updateIssuerTaskAssignmentsForAssetAndType,
} from '@/lib/intermediary-task-assignments';
import {
  appendTaskOperationLog,
} from '@/lib/task-operation-log';
import { getCurrentIntermediaryRecord, isCustomRegisteredIntermediary } from '@/lib/intermediary-session';
import { getEnterpriseOnboardingCleanupStatus, getEnterpriseOnboardingRecord } from '@/lib/enterprise-onboarding';
import { INTERMEDIARY_TYPE_CONFIG } from '@/lib/intermediary-utils';
import {
  INTERMEDIARY_UPLOAD_ACCEPTED_FORMATS,
  INTERMEDIARY_UPLOAD_MAX_SIZE_MB,
} from '@/lib/intermediary-upload-rules';
import { getStatusClassName, getStatusLabel } from '@/lib/status-dictionary';
import { getStoredProducts, saveStoredProducts } from '@/lib/product-utils';
import { getRwaWorkflowState, upsertRwaWorkflowState } from '@/lib/rwa-workflow-state';
import { startContractDeployment, completeMintDelivery, getReceiptWithState, useWarehouseTokenizationSignal, completeDebtCertMint, getPledgeAnnualRate, getPledgeLoanTermDays } from '@/lib/warehouse-tokenization';
import { formatReceiptValue } from '@/lib/warehouse-receipts';
import { MintMaterialsInlineList } from '@/components/warehouse/mint-materials';
import { toast } from 'sonner';

interface Task {
  id: string;
  project: string;
  taskName?: string;
  intermediaryType: IntermediaryType;
  type: 'audit' | 'legal_opinion' | 'valuation' | 'compliance' | 'security_audit' | 'operation' | 'whitelist' | 'investor_management' | 'fundraising_wallet';
  status: 'pending' | 'review' | 'rejected' | 'submitted' | 'completed';
  priority: 'high' | 'medium' | 'low';
  deadline: string;
  client: string;
  description: string;
  rejectReason?: string;
}

interface TaskAttachment {
taskId: string;
fileName: string;
size: string;
note?: string;
uploadedAt: string;
status: 'submitted';
}

type WalletMaintenanceKey =
  | 'fundraisingPrimary'
  | 'reserveIssuer'
  | 'mintReceipt'
  | 'operation'
  | 'owner'
  | 'agent';

type WalletMaintenanceForm = Record<WalletMaintenanceKey, string[]>;

type SecretaryTaskCategory = 'nav' | 'annual-yield' | 'dividend' | 'general';

interface SecretaryMaintenanceForm {
  nav: string;
  annualYield: string;
  dividend: string;
  documents: string;
  note: string;
}

const FIRST_LAUNCH_WALLET_FIELDS: Array<{
  key: WalletMaintenanceKey;
  label: string;
  helper: string;
  allowMultiple: boolean;
}> = [
  { key: 'fundraisingPrimary', label: '募资钱包（项目方）', helper: '项目方募资入口，可维护多个钱包，并指定主募资钱包与副募资钱包用于收款、分账和容灾对账。', allowMultiple: true },
  { key: 'reserveIssuer', label: '备用金钱包（项目方）', helper: '项目方备用金与应急资金钱包，可维护多个钱包，并指定主备用金钱包与副备用金钱包用于手续费、垫资和应急流动性。', allowMultiple: true },
  { key: 'mintReceipt', label: '仓单数字化凭证创建接收钱包（持牌券商）', helper: '由持牌券商维护，仓单数字化凭证化完成后首先接收凭证数量数字凭证。', allowMultiple: false },
  { key: 'operation', label: '仓单数字化凭证运营钱包（持牌券商）', helper: '由持牌券商维护，负责白名单、公告通知、分红发放与后续运营调度。', allowMultiple: false },
  { key: 'owner', label: 'Owner权限钱包（项目方）', helper: '项目方 Owner 权限钱包，用于保留核心治理权限与关键参数确认。', allowMultiple: false },
  { key: 'agent', label: 'Agent权限钱包（持牌券商）', helper: '持牌券商 Agent 权限钱包，用于执行白名单、投资者运营与链上运营动作。', allowMultiple: false },
];

const DEFAULT_FIRST_LAUNCH_WALLET_FORM: WalletMaintenanceForm = {
  fundraisingPrimary: [
    '0xA15F3c92D6a8e7F10B5A6f3C9E2b4d1F7cB90101',
    '0xB27E4a03C9f2D8A11F6b3C2e0A7d5E9b4cF81202',
  ],
  reserveIssuer: [
    '0xC39A5b14E0d3F9B22A7c4D3f1B8e6F0c5dA72303',
    '0xD41B6c25F1e4A0C33B8d5E4a2C9f7A1d6eB63404',
  ],
  mintReceipt: ['0xE52C7d36A2f5B1D44C9e6F5b3D0a8B2e7fC74505'],
  operation: ['0xF63D8e47B3a6C2E55D0f7A6c4E1b9C3f8aD85606'],
  owner: ['0xA74E9f58C4b7D3F66E1a8B7d5F2c0D4a9bE96707'],
  agent: ['0xB85F0a69D5c8E4A77F2b9C8e6A3d1E5b0cF07808'],
};

const DEFAULT_SECRETARY_FORM: SecretaryMaintenanceForm = {
  nav: '1.0000',
  annualYield: '0.0%',
  dividend: '季度分红 4.2%',
  documents: '基金秘书_净值与分红维护说明.pdf',
  note: '根据董事会审议结果更新净值与收益披露口径。',
};

function resolveSecretaryTaskCategory(taskTitle: string, taskType: string): SecretaryTaskCategory {
  const text = `${taskTitle} ${taskType}`.toLowerCase();
  if (text.includes('nav') || text.includes('净值')) return 'nav';
  if (text.includes('年化') || text.includes('收益') || text.includes('yield')) return 'annual-yield';
  if (text.includes('分红') || text.includes('dividend')) return 'dividend';
  return 'general';
}

const TASK_ATTACHMENT_STORAGE_KEY = 'rwa_platform_intermediary_task_attachments';

function readTaskAttachments() {
  if (typeof window === 'undefined') return [] as TaskAttachment[];
  const stored = localStorage.getItem(TASK_ATTACHMENT_STORAGE_KEY);
  if (!stored) return [];
  try {
    return JSON.parse(stored) as TaskAttachment[];
  } catch {
    return [];
  }
}

function saveTaskAttachments(attachments: TaskAttachment[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(TASK_ATTACHMENT_STORAGE_KEY, JSON.stringify(attachments));
}

const mockTasks: Task[] = [
  { id: '1', intermediaryType: 'accounting_firm', project: '亚太绿色债券基金审计', type: 'audit', status: 'pending', priority: 'high', deadline: '2026-06-15', client: 'Green Finance Ltd.', description: '2026年Q2财务审计与底层资产抽样核验' },
  { id: '2', intermediaryType: 'law_firm', project: '全球货币市场基金合规审查', type: 'legal_opinion', status: 'pending', priority: 'medium', deadline: '2026-06-20', client: 'Global Asset Management', description: 'SFC合规法律意见书与销售辖区限制确认' },
 { id: '3', intermediaryType: 'accounting_firm', project: '科技创新股权基金估值', type: 'valuation', status: 'rejected', priority: 'high', deadline: '2026-06-10', client: 'TechVenture Capital', description: '基金资产独立估值报告复核', rejectReason: '估值模型缺少最近一期底层资产现金流假设，请补充估值依据后重新提交。' },
  { id: '4', intermediaryType: 'law_firm', project: '绿色能源基础设施基金', type: 'compliance', status: 'completed', priority: 'low', deadline: '2026-05-30', client: 'Green Finance Ltd.', description: '发行文件合规条款与风险揭示检查' },
  { id: '5', intermediaryType: 'accounting_firm', project: '亚太投资级债券基金', type: 'audit', status: 'pending', priority: 'medium', deadline: '2026-07-01', client: 'Asia Bond Partners', description: '半年度审计报告' },
  { id: '6', intermediaryType: 'security_audit_firm', project: '全球美元货币市场基金', type: 'security_audit', status: 'pending', priority: 'high', deadline: '2026-06-12', client: '富通资管', description: '申购合约与白名单合约安全审计' },
  { id: '7', intermediaryType: 'security_audit_firm', project: '亚太投资级债券基金', type: 'security_audit', status: 'pending', priority: 'medium', deadline: '2026-06-26', client: '环球资本', description: '跨链部署脚本与管理员权限复测' },
{ id: '8', intermediaryType: 'licensed_entity', project: '绿色能源基础设施基金', taskName: '首发任务 - 维护数字化凭证6类钱包', type: 'fundraising_wallet', status: 'pending', priority: 'high', deadline: '2026-06-05', client: '绿源资本', description: '在首发任务中维护当前 数字化凭证的 6 类钱包地址，并上传钱包地址确认表、内部审批或链上地址截图等资料。' },
{ id: '8-wallet-demo-unsubmitted', intermediaryType: 'licensed_entity', project: '亚太投资级债券基金', taskName: '首发任务 - 未提交6类钱包维护', type: 'fundraising_wallet', status: 'pending', priority: 'high', deadline: '2026-06-28', client: '环球资本', description: '持牌券商需维护该 数字化凭证的 6 类钱包地址，并上传钱包地址确认表、内部审批或链上地址截图后提交审核。' },

{ id: '9', intermediaryType: 'licensed_entity', project: '全球美元货币市场基金', type: 'investor_management', status: 'pending', priority: 'medium', deadline: '2026-06-18', client: '富通资管', description: '机构投资者额度调整与异常交易复核' },
  { id: '10', intermediaryType: 'licensed_entity', project: '标普500指数ETF', type: 'operation', status: 'pending', priority: 'medium', deadline: '2026-06-22', client: 'Index Fund Partners', description: '月度运营报告和投资者沟通公告' },
  { id: '11', intermediaryType: 'fund_secretary', project: '全球不动产收益基金秘书治理', type: 'operation', status: 'pending', priority: 'high', deadline: '2026-06-09', client: '环球资产管理有限公司', description: '更新 NAV 披露、董事会纪要与周年申报日历' },
  { id: '12', intermediaryType: 'fund_secretary', project: '亚太科技股权基金秘书档案', type: 'compliance', status: 'pending', priority: 'medium', deadline: '2026-06-18', client: '科创投资管理有限公司', description: '整理股东决议、SCR 与项目披露档案' },
  { id: '13', intermediaryType: 'fund_secretary', project: '亚太绿色债券基金', type: 'operation', status: 'rejected', priority: 'high', deadline: '2026-07-15', client: 'Green Finance Ltd.', description: 'Q2 基金净值更新报告', rejectReason: '管理后台后置审核认为审计确认函缺少签字页，持牌券商已驳回，请补充完整签字页后重新提交。' },
  { id: '14', intermediaryType: 'accounting_firm', project: '亚太绿色债券基金', type: 'audit', status: 'rejected', priority: 'high', deadline: '2026-07-20', client: 'Green Finance Ltd.', description: '2026 年度中期审计报告补充版', rejectReason: '管理后台后置审核认为仍有两项关联方交易未披露，持牌券商已驳回，请进一步补充关联方交易披露内容。' },
  { id: '15', intermediaryType: 'law_firm', project: '亚太绿色债券基金', type: 'legal_opinion', status: 'rejected', priority: 'high', deadline: '2026-07-22', client: 'Green Finance Ltd.', description: '法律意见书更新版', rejectReason: '管理后台后置审核认为政策引用不完整，缺少最新发布的两项细则，持牌券商已驳回，请补充政策引用依据。' },
  { id: '16', intermediaryType: 'fund_secretary', project: '科技创新股权基金', type: 'operation', status: 'rejected', priority: 'high', deadline: '2026-07-18', client: 'TechVenture Capital', description: 'Q2 NAV 净值更新', rejectReason: '估值依据不充分，缺少底层资产公允价值评估报告，请补充后重新提交。' },
  { id: '17', intermediaryType: 'security_audit_firm', project: '全球不动产收益基金', type: 'security_audit', status: 'rejected', priority: 'high', deadline: '2026-07-16', client: '环球资产管理有限公司', description: '智能合约安全审计报告', rejectReason: '存在高危漏洞 CVE-2026-12345，请修复后重新提交复测报告。' },
  { id: '18', intermediaryType: 'accounting_firm', project: '全球美元货币市场基金', type: 'audit', status: 'pending', priority: 'high', deadline: '2026-07-25', client: '富通资管', description: 'Q3 财务审计报告（待审核）' },
  { id: '19', intermediaryType: 'law_firm', project: '全球不动产收益基金', type: 'legal_opinion', status: 'pending', priority: 'medium', deadline: '2026-07-28', client: '环球资产管理有限公司', description: '年度合规法律意见书（待审核）' },
  { id: '20', intermediaryType: 'fund_secretary', project: '全球美元货币市场基金', type: 'operation', status: 'pending', priority: 'high', deadline: '2026-07-30', client: '富通资管', description: 'Q3 NAV 净值更新（待审核）' },
  { id: '21', intermediaryType: 'fund_secretary', project: '亚太绿色债券基金', taskName: 'Q2 预估年化收益更新', type: 'operation', status: 'pending', priority: 'high', deadline: '2026-07-12', client: 'Green Finance Ltd.', description: '根据最新市场利率和底层资产收益情况，更新 Q2 预估年化收益率，并上传收益测算说明和董事会确认函。' },
  { id: '22', intermediaryType: 'fund_secretary', project: '亚太绿色债券基金', taskName: '季度分红方案维护', type: 'operation', status: 'review', priority: 'high', deadline: '2026-07-18', client: 'Green Finance Ltd.', description: '提交 2026 年 Q2 季度分红方案，包括分红比例、除息日、派息日等信息，并上传董事会决议和分红测算说明。' },
  { id: '23', intermediaryType: 'fund_secretary', project: '全球不动产收益基金', taskName: '月度 NAV 净值披露', type: 'operation', status: 'pending', priority: 'medium', deadline: '2026-07-15', client: '环球资产管理有限公司', description: '更新 6 月末 NAV 净值，上传估值底稿和托管行确认函，同步到投资者披露页。' },
  { id: '24', intermediaryType: 'fund_secretary', project: '科技创新股权基金', taskName: '年化收益口径更新', type: 'operation', status: 'pending', priority: 'medium', deadline: '2026-07-20', client: 'TechVenture Capital', description: '根据最新项目退出预期调整预估年化收益口径，更新收益测算模型说明文件并上传。' },
  { id: '25', intermediaryType: 'fund_secretary', project: '全球美元货币市场基金', taskName: '半年分红公告维护', type: 'operation', status: 'completed', priority: 'high', deadline: '2026-06-30', client: '富通资管', description: '2026 年上半年分红公告已完成维护并同步披露，包括分红金额、到账时间和税务说明。' },
  { id: '26', intermediaryType: 'fund_secretary', project: '亚太投资级债券基金', taskName: 'Q2 NAV 净值更新', type: 'operation', status: 'rejected', priority: 'high', deadline: '2026-07-08', client: '环球资本', description: 'Q2 末 NAV 净值更新', rejectReason: '净值波动较大（超过 3%），请补充底层资产估值变动说明及外部审计师确认函后重新提交。' },
  { id: '27', intermediaryType: 'fund_secretary', project: '亚太投资级债券基金', taskName: '分红政策更新', type: 'compliance', status: 'pending', priority: 'low', deadline: '2026-07-25', client: '环球资本', description: '更新基金分红政策说明文档，明确分红频率、分红比例和分红条件，并上传合规审核确认。' },
  { id: '28', intermediaryType: 'contract_tech_firm', project: '亚太投资级债券基金', taskName: '智能合约开发方案评审', type: 'security_audit', status: 'pending', priority: 'high', deadline: '2026-07-19', client: '环球资本', description: '基于 ERC-3643 标准完成数字凭证合约开发方案评审，含白名单、强制赎回与转让限制逻辑设计稿。' },
  { id: '29', intermediaryType: 'contract_tech_firm', project: '全球美元货币市场基金', taskName: '资金池合约部署与初始化', type: 'security_audit', status: 'review', priority: 'high', deadline: '2026-07-22', client: 'Global Asset Management', description: '部署资金池合约至 Ethereum 主网，完成 HKDAP/USDT 双币种入金、凭证数量记账与 NAV 同步初始化。' },
  { id: '30', intermediaryType: 'contract_tech_firm', project: '绿色能源基础设施基金', taskName: '白名单注册合约升级', type: 'operation', status: 'pending', priority: 'medium', deadline: '2026-07-26', client: '绿源资本', description: '升级 Polygon 白名单注册合约至 v1.2.0，新增 KYC 到期自动失效与批量同步优化逻辑。' },
  { id: '31', intermediaryType: 'contract_tech_firm', project: '科技创新股权基金', taskName: '治理合约部署', type: 'security_audit', status: 'completed', priority: 'high', deadline: '2026-06-30', client: '科创投资管理有限公司', description: '基于 Arbitrum 部署股权基金治理合约，集成提案、投票、执行三段式流程与多重签名时间锁。' },
  { id: '32', intermediaryType: 'contract_tech_firm', project: '标普500指数ETF', taskName: 'NAV预言机合约开发', type: 'security_audit', status: 'rejected', priority: 'high', deadline: '2026-07-10', client: '富通资管', description: 'NAV 预言机合约开发与多签保护方案评审。', rejectReason: '多签阈值设置偏低（2/3），安全审计建议提升为 3/5 多签后再重新部署。' },
  { id: '33', intermediaryType: 'contract_tech_firm', project: '全球不动产收益基金', taskName: '收益分配合约草稿', type: 'operation', status: 'pending', priority: 'medium', deadline: '2026-08-05', client: '基金秘书', description: '面向不动产基金的收益分配合约草稿评审，尚未正式部署上链，待内部评审通过后安排部署。' },
  { id: '34', intermediaryType: 'contract_tech_firm', project: '亚太投资级债券基金', taskName: '合约升级与维护说明', type: 'operation', status: 'review', priority: 'medium', deadline: '2026-07-28', client: '环球资本', description: '将数字凭证合约从 v2.1.0 升级到 v2.2.0，修复批量转让事件顺序问题并优化 Gas 消耗。' },
  { id: '35', intermediaryType: 'contract_tech_firm', project: '全球美元货币市场基金', taskName: '合约部署与初始化记录归档', type: 'operation', status: 'completed', priority: 'high', deadline: '2026-06-15', client: 'Global Asset Management', description: '资金池合约部署记录、初始化参数与 TxHash 已整理归档并交付发行方存档。' },
  { id: '36', intermediaryType: 'contract_tech_firm', project: '亚太投资级债券基金', taskName: '录入数字凭证合约信息', type: 'operation', status: 'pending', priority: 'high', deadline: '2026-07-30', client: '环球资本', description: '根据持牌券商提供的数字凭证参数，录入 仓单数字化凭证合约信息，包括合约地址、数字凭证名称、数字凭证符号、精度、供应量、链 ID 及合约 ABI，并提交审核后同步至合约工作台。' },
];

const INTERMEDIARY_PROFILE: Record<IntermediaryType, {
  name: string;
  type: string;
  institutionCode: string;
  approvedAt: string;
  contactPerson: string;
  accent: string;
  icon: typeof Scale;
  quickNav: Array<{ label: string; href: string; icon: typeof FileText }>;
}> = {
  law_firm: {
    name: '环球律师事务所',
    type: '律师事务所',
    institutionCode: 'RWA-LAW-G8Q2D6',
    approvedAt: '2026-03-18 10:20',
    contactPerson: '王律师',
    accent: 'from-blue-500 via-indigo-500 to-sky-600',
    icon: Scale,
    quickNav: [
      { label: '法律意见书', href: '/intermediary/reports', icon: FileText },
      { label: '电子签章', href: '/intermediary/e-signature', icon: Scale },
      { label: '知识库', href: '/intermediary/knowledge-base', icon: Briefcase },
    ],
  },
  accounting_firm: {
    name: '毕马威会计师事务所',
    type: '会计师事务所',
    institutionCode: 'RWA-ACC-K7M3P9',
    approvedAt: '2026-04-22 16:30',
    contactPerson: '陈总监',
    accent: 'from-amber-500 via-orange-500 to-yellow-600',
    icon: Calculator,
    quickNav: [
      { label: '审计报告', href: '/intermediary/reports', icon: FileText },
      { label: '尽调模板', href: '/intermediary/due-diligence', icon: Calculator },
      { label: '收入统计', href: '/intermediary/revenue', icon: Briefcase },
    ],
  },
  security_audit_firm: {
    name: '安全链技术审计公司',
    type: '技术审计机构',
    institutionCode: 'RWA-SEC-S4N8X1',
    approvedAt: '2026-04-08 14:10',
    contactPerson: '刘工程师',
    accent: 'from-violet-500 via-purple-500 to-fuchsia-600',
    icon: Shield,
    quickNav: [
 { label: '资料中心', href: '/intermediary/files', icon: FileText },
      { label: '合约审计', href: '/intermediary/reports', icon: Shield },
 { label: '合约资料', href: '/intermediary/files', icon: FileText },
    ],
  },
  fund_secretary: {
    name: '维港基金秘书服务有限公司',
    type: '基金秘书',
    institutionCode: 'RWA-FSC-V2H8K4',
    approvedAt: '2026-04-18 11:20',
    contactPerson: '周秘书',
    accent: 'from-cyan-500 via-sky-500 to-blue-600',
    icon: ClipboardList,
    quickNav: [
      { label: '任务中心', href: '/intermediary/workbench', icon: ClipboardList },
      { label: '秘书总览', href: '/intermediary/secretary-ops', icon: FileText },
 { label: '资料中心', href: '/intermediary/files', icon: FileText },
    ],
  },
  licensed_entity: {
    name: '香港数字凭证服务有限公司',
    type: '持牌券商',
    institutionCode: 'RWA-VASP-H9L2C8',
    approvedAt: '2026-02-26 09:45',
    contactPerson: '张明',
    accent: 'from-emerald-500 via-teal-500 to-cyan-600',
    icon: Landmark,
    quickNav: [
      { label: '运营数据', href: '/intermediary/operations/operations-dashboard', icon: Wallet },
      { label: '项目管理', href: '/intermediary/operations/fundraising-wallets', icon: Landmark },
      { label: '白名单管理', href: '/intermediary/operations/whitelist', icon: Snowflake },
    ],
  },
  contract_tech_firm: {
    name: '链合约技术服务有限公司',
    type: '合约技术服务机构',
    institutionCode: 'RWA-TECH-T3C9H7',
    approvedAt: '2026-03-15 14:30',
    contactPerson: '孙工',
    accent: 'from-orange-500 via-amber-500 to-yellow-600',
    icon: Cog,
    quickNav: [
      { label: '合约工作台', href: '/intermediary/contract-projects', icon: Cog },
      { label: '资料中心', href: '/intermediary/files', icon: FileText },
      { label: '任务中心', href: '/intermediary/workbench', icon: Briefcase },
      { label: '知识库', href: '/intermediary/knowledge-base', icon: FileText },
    ],
  },
};

const INTERMEDIARY_ROLE_LINK_SLUG: Record<IntermediaryType, string> = {
  licensed_entity: 'licensed-broker',
  law_firm: 'law-firm',
  accounting_firm: 'accounting-firm',
  security_audit_firm: 'security-audit',
  fund_secretary: 'fund-secretary',
  contract_tech_firm: 'contract-tech',
};

function withRoleParam(href: string, type: IntermediaryType) {
  const [path, query = ''] = href.split('?');
  const params = new URLSearchParams(query);
  params.set('role', INTERMEDIARY_ROLE_LINK_SLUG[type]);
  const nextQuery = params.toString();
  return nextQuery ? `${path}?${nextQuery}` : path;
}

/** 数字凭证创建成功后同步合约工作台记录到 localStorage；放组件外避免渲染期调用 Date.now 等不纯函数 */
function appendContractRecord(input: {
  assetName: string; project: string; client: string; chain: string; contractAddress: string;
  tokenSymbol: string; mintTxHash: string; mintedAmount: number; note: string;
  techLead: string;
}) {
  const timestamp = Date.now();
  const newRecord = {
    id: `contract_${timestamp}`,
    name: `仓单凭证数字化合约 · ${input.assetName}`,
    project: input.project,
    client: input.client,
    type: 'erc3643_token',
    chain: input.chain,
    address: input.contractAddress,
    version: 'v1.0.0',
    status: 'deployed',
    tokenInfo: {
      tokenName: `${input.assetName} RWA`,
      tokenSymbol: input.tokenSymbol || 'WHR',
      decimals: '18',
      totalSupply: input.mintedAmount,
    },
    deployer: '0xA6B7...8C9E',
    deployDate: new Date().toISOString().slice(0, 10),
    techLead: input.techLead,
    description: `仓单凭证数字化数字凭证创建：${input.note || '合约部署与创建完成，数字凭证已交付发行方'}`,
    upgradeHistory: [
      {
        version: 'v1.0.0',
        date: new Date().toISOString().slice(0, 10),
        summary: `初始部署：仓单凭证数字化创建（TxHash ${input.mintTxHash.slice(0, 18)}…）`,
        txHash: input.mintTxHash,
      },
    ],
  };
  try {
    const stored = localStorage.getItem('starrysea_contract_records');
    const existing = stored ? JSON.parse(stored) : [];
    localStorage.setItem('starrysea_contract_records', JSON.stringify([newRecord, ...existing]));
  } catch {
    // 本地记录失败不阻塞主流程
  }
}

export default function IntermediaryWorkbenchPage() {
  const router = useRouter();
  const { currentRole } = useDemoMode();
  const myType = getIntermediaryType(currentRole) || 'accounting_firm';
  const registeredIntermediary = getCurrentIntermediaryRecord();
  const isCustomIntermediary =
    registeredIntermediary && isCustomRegisteredIntermediary(registeredIntermediary.contactEmail);
  const customProfileType: keyof typeof INTERMEDIARY_PROFILE =
    registeredIntermediary?.type === 'rating_agency' || registeredIntermediary?.type === 'valuation_agency'
      ? 'licensed_entity'
      : (registeredIntermediary?.type as keyof typeof INTERMEDIARY_PROFILE);
  const currentIntermediary = isCustomIntermediary
    ? {
        ...INTERMEDIARY_PROFILE[customProfileType],
        name: registeredIntermediary.name,
        type: INTERMEDIARY_TYPE_CONFIG[registeredIntermediary.type].label,
        institutionCode: registeredIntermediary.licenseNumber || registeredIntermediary.id,
        approvedAt: registeredIntermediary.updatedAt.slice(0, 10),
        contactPerson: registeredIntermediary.contactPerson,
      }
    : INTERMEDIARY_PROFILE[myType];
  const [assignmentRefreshKey, setAssignmentRefreshKey] = useState(0);
  // 监听仓单凭证数字化状态信号：发行方提交数字凭证创建申请 → 任务列表实时出现新任务
  const warehouseSignal = useWarehouseTokenizationSignal();
  useEffect(() => {
    if (warehouseSignal > 0) setAssignmentRefreshKey((prev) => prev + 1);
  }, [warehouseSignal]);
  const dynamicAssignments = useMemo(
    () => {
      void assignmentRefreshKey;
      return getStoredIssuerTaskAssignments().filter((assignment) => assignment.intermediaryType === myType);
    },
    [myType, assignmentRefreshKey],
  );
  const dynamicTasks: Task[] = dynamicAssignments.map((assignment) => ({
    id: assignment.id,
    project: assignment.assetName,
    taskName: assignment.taskType,
    intermediaryType: myType,
    type:
      myType === 'law_firm'
        ? 'legal_opinion'
        : myType === 'accounting_firm'
          ? 'audit'
          : myType === 'security_audit_firm'
            ? 'security_audit'
            : myType === 'fund_secretary'
              ? 'operation'
            : assignment.taskType.includes('钱包')
              ? 'fundraising_wallet'
              : 'operation',
    status:
      assignment.status === 'completed'
        ? (myType === 'contract_tech_firm' && assignment.taskType.includes('仓单凭证数字化创建') ? 'completed' : 'submitted')
        : assignment.status === 'blocked'
        ? 'rejected'
        : 'pending',
    priority: assignment.status === 'blocked' ? 'high' : assignment.status === 'assigned' ? 'medium' : 'high',
    deadline: assignment.dueDate,
    client: assignment.assignedBy,
 description: assignment.description,
 rejectReason: assignment.rejectReason,
  }));
  const [taskStatusOverrides, setTaskStatusOverrides] = useState<Record<string, Task['status']>>({});
  const rawTasks = isCustomIntermediary ? dynamicTasks : [...dynamicTasks, ...mockTasks.filter(task => task.intermediaryType === myType)];
  const tasks = rawTasks.map((task) => ({
    ...task,
    status: taskStatusOverrides[task.id] || task.status,
  }));
  const [statusFilter, setStatusFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [showTaskDialog, setShowTaskDialog] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [reviewFeedbacks, setReviewFeedbacks] = useState<ReviewFeedback[]>([]);
const [taskAttachments, setTaskAttachments] = useState<TaskAttachment[]>(() => readTaskAttachments());
const [uploadFile, setUploadFile] = useState<File | null>(null);
const [uploadNote, setUploadNote] = useState('');
const [walletMaintenanceForm, setWalletMaintenanceForm] = useState<WalletMaintenanceForm>(DEFAULT_FIRST_LAUNCH_WALLET_FORM);
  const [secretaryForm, setSecretaryForm] = useState<SecretaryMaintenanceForm>(DEFAULT_SECRETARY_FORM);
  /** 仓单凭证数字化数字凭证创建表单：合约地址 / 链 / 数字凭证符号 / 创建 TxHash / 创建数量 / 交付钱包地址 */
  const [warehouseMintForm, setWarehouseMintForm] = useState({
    contractAddress: '',
    chain: 'starrysea' as 'starrysea' | 'ethereum' | 'polygon' | 'arbitrum' | 'optimism',
    tokenSymbol: '',
    mintTxHash: '',
    mintedAmount: '1',
    note: '',
  });
  /** 合约自动化部署（V5.9，V7.8 扩为 10 环节逐步点亮）：9 个链上操作步骤 + 完成 */
  const AUTO_DEPLOY_STEPS = [
    '部署数字凭证合约',
    '部署商家身份',
    '添加商家钱包到数字凭证白名单',
    '创建给商家',
    '部署金融机构身份（质押池钱包）',
    '添加质押池钱包到数字凭证白名单',
    '添加金融机构身份（销毁池钱包）',
    '添加销毁池钱包到数字凭证白名单',
    '解禁数字凭证',
    '完成',
  ] as const;
  const [autoDeployStep, setAutoDeployStep] = useState(-1); // -1=未开始，0..9=进行中索引，10=全部完成
  const [autoDeployRunning, setAutoDeployRunning] = useState(false);
  const autoDeployDone = autoDeployStep >= AUTO_DEPLOY_STEPS.length;

  const [contractEntryForm, setContractEntryForm] = useState({
    name: '',
    type: 'erc3643_token' as 'erc20_token' | 'erc3643_token' | 'dividend' | 'fund_pool' | 'whitelist_registry' | 'nav_oracle' | 'governance' | 'other',
    chain: 'starrysea' as 'starrysea' | 'ethereum' | 'polygon' | 'arbitrum' | 'optimism' | 'bitcoin',
    address: '',
    version: 'v1.0.0',
    techLead: '',
    deployDate: new Date().toISOString().slice(0, 10),
    description: '',
    tokenInfo: {
      tokenName: '',
      tokenSymbol: '',
      decimals: '18',
      totalSupply: '',
    },
    dividendInfo: {
      dividendFrequency: '',
      dividendRatio: '',
      exDividendDate: '',
      paymentDate: '',
      dividendToken: '',
    },
    governanceInfo: {
      votingPeriod: '',
      votingThreshold: '',
      proposalThreshold: '',
      executionDelay: '',
      timelockAddress: '',
      quorum: '',
    },
    navOracleInfo: {
      navUpdateFrequency: '',
      dataSource: '',
      dataFeeder: '',
      deviationThreshold: '',
      heartbeatInterval: '',
      backupFeeder: '',
    },
  });

 useEffect(() => {
 setReviewFeedbacks(getReviewFeedbacksForAudience(myType));
 setTaskAttachments(readTaskAttachments());
 }, [myType, assignmentRefreshKey]);

const getAssignmentByTaskId = (taskId: string) =>
dynamicAssignments.find((assignment) => assignment.id === taskId);

const isFirstLaunchWalletTask = (task: Task) =>
  myType === 'licensed_entity' && task.type === 'fundraising_wallet';

const isSecretaryTask = (task: Task) =>
  myType === 'fund_secretary' && (task.type === 'operation' || task.type === 'compliance');
const isContractInfoEntryTask = (task: Task) =>
  myType === 'contract_tech_firm' && (task.taskName || '').includes('录入') && (task.taskName || '').includes('合约');

/** 仓单凭证数字化数字凭证创建任务：发行方（金融机构联合登录）提交数字凭证创建申请后自动派发给合约技术服务机构 */
const isWarehouseMintTask = (task: Task) =>
  myType === 'contract_tech_firm' && (task.taskName || '').includes('仓单凭证数字化创建');

/** V9.111 修订八：债权收益权数字凭证铸造任务（金融机构财务主管放款后派发 → 合约技术服务方交付） */
const isDebtCertMintTask = (task: Task) =>
  myType === 'contract_tech_firm' && (task.taskName || '').includes('债权收益权数字凭证铸造');

const getSecretaryTaskCategory = (task: Task): SecretaryTaskCategory => {
  return resolveSecretaryTaskCategory(task.taskName || task.project, task.type);
};

const updateWalletMaintenanceField = (key: WalletMaintenanceKey, index: number, value: string) => {
  setWalletMaintenanceForm((prev) => ({
    ...prev,
    [key]: prev[key].map((item, itemIndex) => (itemIndex === index ? value : item)),
  }));
};

const addWalletMaintenanceAddress = (key: WalletMaintenanceKey) => {
  setWalletMaintenanceForm((prev) => ({
    ...prev,
    [key]: [...prev[key], ''],
  }));
};

const handleWalletMaintenanceSubmit = (task: Task, file: File | null, note: string) => {
  const missingWallet = FIRST_LAUNCH_WALLET_FIELDS.find((field) => !walletMaintenanceForm[field.key].some((address) => address.trim()));
  if (missingWallet) {
    toast.error(`请先维护${missingWallet.label}`);
    return;
  }

  const walletLines = FIRST_LAUNCH_WALLET_FIELDS.map(
    (field) => `${field.label}：${walletMaintenanceForm[field.key].filter((address) => address.trim()).map((address, index) => `${index + 1}. ${address.trim()}`).join('；')}`,
  );
  const mergedNote = [
    '首发任务钱包地址维护完成',
    ...walletLines,
    note.trim() ? `资料说明：${note.trim()}` : '',
  ].filter(Boolean).join('\n');

  handleTaskSubmit(task, file as File, mergedNote);
};

const handleSecretaryMaintenanceSubmit = (task: Task, file: File | null, note: string) => {
  const category = getSecretaryTaskCategory(task);
  const navValue = Number.parseFloat(secretaryForm.nav);
  const annualYieldValue = Number.parseFloat(secretaryForm.annualYield.replace('%', ''));

  if (category === 'nav' && (Number.isNaN(navValue) || navValue <= 0)) {
    toast.error('请填写有效 NAV 数值');
    return;
  }
  if (category === 'annual-yield' && Number.isNaN(annualYieldValue)) {
    toast.error('请填写有效年化收益');
    return;
  }

  const assignment = getAssignmentByTaskId(task.id);
  if (assignment) {
    const products = getStoredProducts();
    const productIndex = products.findIndex((p) => p.id === assignment.assetId);
    if (productIndex >= 0) {
      if (category === 'nav' || category === 'general') {
        products[productIndex].initialNav = navValue > 0 ? navValue : products[productIndex].initialNav;
      }
      if (category === 'annual-yield' || category === 'general') {
        products[productIndex].expectedReturn = !Number.isNaN(annualYieldValue) ? annualYieldValue : products[productIndex].expectedReturn;
      }
      products[productIndex].updatedAt = new Date().toISOString();
      saveStoredProducts(products);
    }

    upsertRwaWorkflowState(
      assignment.assetId,
      {
        lastUpdatedBy: '基金秘书',
        latestStatusNote: '基金秘书已更新净值、预估年化、分红安排并上传相关说明文件。',
        secretaryMaintenance: {
          nav: navValue > 0 ? navValue : undefined,
          annualYield: !Number.isNaN(annualYieldValue) ? annualYieldValue : undefined,
          dividendRate: secretaryForm.dividend,
          notes: secretaryForm.note || note,
          documentNames: secretaryForm.documents
            .split(/[；;\n]/)
            .map((item) => item.trim())
            .filter(Boolean),
          updatedAt: new Date().toISOString(),
          updatedBy: '基金秘书',
        },
      },
      products[productIndex] || undefined,
    );
  }

  const maintenanceLines: string[] = [];
  if (category === 'nav' || category === 'general') {
    maintenanceLines.push(`NAV净值：${secretaryForm.nav}`);
  }
  if (category === 'annual-yield' || category === 'general') {
    maintenanceLines.push(`预估年化：${secretaryForm.annualYield}`);
  }
  if (category === 'dividend' || category === 'general') {
    maintenanceLines.push(`分红安排：${secretaryForm.dividend}`);
  }
  maintenanceLines.push(`相关文件：${secretaryForm.documents}`);

  const mergedNote = [
    '基金秘书数据维护完成',
    ...maintenanceLines,
    note.trim() ? `补充说明：${note.trim()}` : '',
    secretaryForm.note ? `维护说明：${secretaryForm.note}` : '',
  ].filter(Boolean).join('\n');

  handleTaskSubmit(task, file as File, mergedNote);
};

  const handleContractEntrySubmit = (task: Task, file: File | null, note: string) => {
    if (!contractEntryForm.name.trim() || !contractEntryForm.address.trim()) {
      toast.error('请填写合约名称与合约地址');
      return;
    }
    if (contractEntryForm.type === 'erc3643_token' &&
      (!contractEntryForm.tokenInfo.tokenName.trim() || !contractEntryForm.tokenInfo.tokenSymbol.trim())) {
      toast.error('请填写数字凭证名称与数字凭证符号');
      return;
    }
    if (contractEntryForm.type === 'dividend' &&
      (!contractEntryForm.dividendInfo.dividendFrequency || !contractEntryForm.dividendInfo.dividendRatio.trim())) {
      toast.error('请填写分红频率与分红比例');
      return;
    }
    if (contractEntryForm.type === 'governance' &&
      (!contractEntryForm.governanceInfo.votingPeriod.trim() || !contractEntryForm.governanceInfo.votingThreshold.trim())) {
      toast.error('请填写投票周期与投票通过阈值');
      return;
    }
    if (contractEntryForm.type === 'nav_oracle' &&
      (!contractEntryForm.navOracleInfo.navUpdateFrequency || !contractEntryForm.navOracleInfo.dataSource.trim() || !contractEntryForm.navOracleInfo.dataFeeder.trim())) {
      toast.error('请填写 NAV 更新频率、数据来源与数据写入者地址');
      return;
    }
    try {
      const now = new Date();
      const timestamp = now.getTime();
      const txHash = `0x${timestamp.toString(16).slice(0, 8)}...${now.getMilliseconds().toString(16).padStart(4, '0')}`;
      const stored = localStorage.getItem('starrysea_contract_records');
      const existing = stored ? JSON.parse(stored) : [];
      const newRecord = {
        id: `contract_${timestamp}`,
        name: contractEntryForm.name.trim(),
        project: task.project,
        client: task.client,
        type: contractEntryForm.type,
        chain: contractEntryForm.chain,
        address: contractEntryForm.address.trim(),
        version: contractEntryForm.version.trim() || 'v1.0.0',
        status: 'deployed',
        tokenInfo: contractEntryForm.type === 'erc3643_token' ? {
          tokenName: contractEntryForm.tokenInfo.tokenName.trim(),
          tokenSymbol: contractEntryForm.tokenInfo.tokenSymbol.trim(),
          decimals: contractEntryForm.tokenInfo.decimals,
          totalSupply: contractEntryForm.tokenInfo.totalSupply.trim(),
        } : undefined,
        dividendInfo: contractEntryForm.type === 'dividend' ? {
          dividendFrequency: contractEntryForm.dividendInfo.dividendFrequency,
          dividendRatio: contractEntryForm.dividendInfo.dividendRatio.trim(),
          exDividendDate: contractEntryForm.dividendInfo.exDividendDate,
          paymentDate: contractEntryForm.dividendInfo.paymentDate,
          dividendToken: contractEntryForm.dividendInfo.dividendToken.trim(),
        } : undefined,
        governanceInfo: contractEntryForm.type === 'governance' ? {
          votingPeriod: contractEntryForm.governanceInfo.votingPeriod.trim(),
          votingThreshold: contractEntryForm.governanceInfo.votingThreshold.trim(),
          proposalThreshold: contractEntryForm.governanceInfo.proposalThreshold.trim(),
          executionDelay: contractEntryForm.governanceInfo.executionDelay.trim(),
          timelockAddress: contractEntryForm.governanceInfo.timelockAddress.trim(),
          quorum: contractEntryForm.governanceInfo.quorum.trim(),
        } : undefined,
        navOracleInfo: contractEntryForm.type === 'nav_oracle' ? {
          navUpdateFrequency: contractEntryForm.navOracleInfo.navUpdateFrequency,
          dataSource: contractEntryForm.navOracleInfo.dataSource.trim(),
          dataFeeder: contractEntryForm.navOracleInfo.dataFeeder.trim(),
          deviationThreshold: contractEntryForm.navOracleInfo.deviationThreshold.trim(),
          heartbeatInterval: contractEntryForm.navOracleInfo.heartbeatInterval.trim(),
          backupFeeder: contractEntryForm.navOracleInfo.backupFeeder.trim(),
        } : undefined,
        deployer: '0xA6B7...8C9E',
        deployDate: contractEntryForm.deployDate,
        techLead: contractEntryForm.techLead.trim() || currentIntermediary?.contactPerson || '孙工',
        description: contractEntryForm.description.trim() || task.description,
        upgradeHistory: [
          {
            version: contractEntryForm.version.trim() || 'v1.0.0',
            date: contractEntryForm.deployDate,
            summary: '初始部署：合约开发完成并部署上链',
            txHash,
          },
        ],
      };
      const updated = [newRecord, ...existing];
      localStorage.setItem('starrysea_contract_records', JSON.stringify(updated));
      toast.success('合约信息已录入并同步至合约工作台', {
        description: `${contractEntryForm.name} 已保存，可在合约工作台查看。`,
      });
    } catch (_e) {
      toast.success('合约信息已录入（本地模式）');
    }
    handleTaskSubmit(task, file as File, note);
  };

  /** 仓单凭证数字化数字凭证创建任务提交：填写交付信息 → 推进仓单状态机（部署中 → 已交付）→ 同步合约工作台 */
  const handleWarehouseMintSubmit = (task: Task, file: File | null, note: string) => {
    if (!warehouseMintForm.contractAddress.trim() || !warehouseMintForm.mintTxHash.trim()) {
      toast.error('请填写合约地址与创建交易哈希');
      return;
    }
    if (!warehouseMintForm.tokenSymbol.trim()) {
      toast.error('请填写数字凭证符号（如 WHR001）');
      return;
    }
    const assignment = getAssignmentByTaskId(task.id);
    // receiptId 存在 assignment.assetId（发行方提交时以仓单 id 作为 assetId）
    const receiptId = assignment?.assetId || '';
    // 第一步：开始部署（deploying）
    startContractDeployment(receiptId, currentIntermediary?.contactPerson || '合约技术服务机构');
    // 第二步：完成数字凭证创建（delivered_to_issuer）
    const deliveredWallet = assignment?.description.match(/接收钱包：(.+)$/m)?.[1]?.trim() || '（见任务描述）';
    completeMintDelivery(
      receiptId,
      {
        contractAddress: warehouseMintForm.contractAddress.trim(),
        chain: warehouseMintForm.chain,
        tokenSymbol: warehouseMintForm.tokenSymbol.trim().toUpperCase(),
        mintTxHash: warehouseMintForm.mintTxHash.trim(),
        mintedAmount: Number(warehouseMintForm.mintedAmount) || 1,
        deliveredWallet,
        note: note.trim() || warehouseMintForm.note.trim() || undefined,
      },
      currentIntermediary?.contactPerson || '合约技术服务机构',
    );
    // 同步合约工作台记录（starrysea_contract_records，读取端在合约工作台页面）
    appendContractRecord({
      assetName: assignment?.assetName || task.project,
      project: task.project,
      client: task.client,
      chain: warehouseMintForm.chain,
      contractAddress: warehouseMintForm.contractAddress.trim(),
      tokenSymbol: warehouseMintForm.tokenSymbol.trim().toUpperCase(),
      mintTxHash: warehouseMintForm.mintTxHash.trim(),
      mintedAmount: Number(warehouseMintForm.mintedAmount) || 1,
      note: warehouseMintForm.note.trim() || note.trim(),
      techLead: currentIntermediary?.contactPerson || '孙工',
    });
    toast.success('仓单数字凭证创建任务已完成，数字凭证已交付发行方', {
      description: '仓单状态已推进至「数字凭证已交付发行方」，发行方门户与金融机构供应链金融后台实时同步。',
    });
    handleTaskSubmit(task, file as File, note);
  };

  /** 合约自动化部署：逐步推进 5 个环节，每步生成演示数据；全部完成后自动填写交付材料（V5.9；V9.114 债权凭证任务同款流程） */
  const startAutoDeploy = async () => {
    if (autoDeployRunning || autoDeployDone) return;
    const debtTask = selectedTask ? isDebtCertMintTask(selectedTask) : false;
    setAutoDeployRunning(true);
    const stamp = Date.now().toString(16);
    // 阶段性演示数据：每步完成落一个产物
    const artifacts = {
      contractAddress: `0xA${stamp}c4E8b3d6F5a2C7b0E9f1A4c8D3b6F5a9E2c7`.slice(0, 42),
      identityContract: `0xB${stamp}1F4b7A2e6D9a3C5b0E8f1d4A7c2B9e6F3a8D0c`.slice(0, 42),
      claimId: `claim_${stamp}`,
      whitelistTx: `0xC${stamp}9C6e1B8d4F7a2C5b0E9f3A6d8C1b4E7a2F5d9B`.slice(0, 42),
      mintTxHash: `0xD${stamp}8d4aC2b7E9f1A3c6B0d8E2f4A7c9B1e3F5a7D9c`.slice(0, 42),
      poolWalletAddress: `0xE${stamp}2A7d5C9b1F4e8D0a3C6f9B2e5A8c1D4f7B0e3a6`.slice(0, 42),
      whitelistTx2: `0xF${stamp}4B8e2C6a0D5f9A3c7E1b4F8d2A6c0E9f3B5d7a1`.slice(0, 42),
      burnWalletAddress: `0xA${stamp}9C3f6B0d4E8a2F5c1D7b0E9f4A2c6D8e1F3b5a7`.slice(0, 42),
      whitelistTx3: `0xB${stamp}6E1a4C8f2D7b0A5e3F9c6B1d8A4e0F7c2B5d9a3`.slice(0, 42),
    };
    for (let step = 0; step < AUTO_DEPLOY_STEPS.length - 1; step++) {
      setAutoDeployStep(step);
      // 每步模拟链上/运维执行耗时
      await new Promise((resolve) => setTimeout(resolve, 900));
      // 步骤完成即回填对应交付字段
      if (debtTask) {
        // 债权收益权凭证：同款 10 环节——产物落凭证合约地址 / 凭证符号 / 铸造 TxHash / 交付说明
        if (step === 0) setWarehouseMintForm((f) => ({ ...f, contractAddress: artifacts.contractAddress }));
        if (step === 1) setWarehouseMintForm((f) => ({ ...f, note: `已部署金融机构身份合约 ${artifacts.identityContract.slice(0, 18)}…（ERC-3643 合规套件）` }));
        if (step === 2) setWarehouseMintForm((f) => ({ ...f, note: `金融机构托管钱包已添加到凭证合约白名单（TxHash ${artifacts.whitelistTx.slice(0, 18)}…）` }));
        if (step === 3) {
          setWarehouseMintForm((f) => ({
            ...f,
            tokenSymbol: `DC-${stamp.slice(-4).toUpperCase()}`,
            mintTxHash: artifacts.mintTxHash,
            note: `已铸造债权收益权凭证给金融机构托管钱包——到账 1 张凭证（TxHash ${artifacts.mintTxHash.slice(0, 18)}…）`,
          }));
        }
        if (step === 4) setWarehouseMintForm((f) => ({ ...f, note: `已部署销毁池身份合约，销毁池钱包 ${artifacts.burnWalletAddress.slice(0, 18)}…（到期强制锁定/逾期处置）` }));
        if (step === 5) setWarehouseMintForm((f) => ({ ...f, note: `销毁池钱包已添加到凭证合约白名单（TxHash ${artifacts.whitelistTx2.slice(0, 18)}…）` }));
        if (step === 6) setWarehouseMintForm((f) => ({ ...f, note: `已配置到期强制锁定策略（结清失效 / 到期 ERC-3643 强制锁定）` }));
        if (step === 7) setWarehouseMintForm((f) => ({ ...f, note: `已配置锁定与转账策略白名单（TxHash ${artifacts.whitelistTx3.slice(0, 18)}…）` }));
        if (step === 8) setWarehouseMintForm((f) => ({ ...f, note: `凭证已解禁——转账限制已解除，可正常入托管钱包` }));
        continue;
      }
      if (step === 0) setWarehouseMintForm((f) => ({ ...f, contractAddress: artifacts.contractAddress }));
      if (step === 1) setWarehouseMintForm((f) => ({ ...f, note: `已部署商家身份合约 ${artifacts.identityContract.slice(0, 18)}…（ERC-3643 合规套件）` }));
      if (step === 2) setWarehouseMintForm((f) => ({ ...f, note: `商家钱包已添加到数字凭证白名单（TxHash ${artifacts.whitelistTx.slice(0, 18)}…）` }));
      if (step === 3) {
        setWarehouseMintForm((f) => ({
          ...f,
          tokenSymbol: `WHR${stamp.slice(-3).toUpperCase()}`,
          mintTxHash: artifacts.mintTxHash,
          note: `已创建给商家钱包——到账 1 个仓单 仓单数字化凭证（TxHash ${artifacts.mintTxHash.slice(0, 18)}…）`,
        }));
      }
      if (step === 4) setWarehouseMintForm((f) => ({ ...f, note: `已部署金融机构身份合约，质押池钱包 ${artifacts.poolWalletAddress.slice(0, 18)}…（质押池托管/放款/还款收款）` }));
      if (step === 5) setWarehouseMintForm((f) => ({ ...f, note: `质押池钱包已添加到数字凭证白名单（TxHash ${artifacts.whitelistTx2.slice(0, 18)}…）` }));
      if (step === 6) setWarehouseMintForm((f) => ({ ...f, note: `已添加金融机构身份（销毁池钱包 ${artifacts.burnWalletAddress.slice(0, 18)}…）` }));
      if (step === 7) setWarehouseMintForm((f) => ({ ...f, note: `销毁池钱包已添加到数字凭证白名单（TxHash ${artifacts.whitelistTx3.slice(0, 18)}…）` }));
      if (step === 8) setWarehouseMintForm((f) => ({ ...f, note: `数字凭证已解禁——管理限制已解除，可正常转账交易` }));
    }
    setAutoDeployStep(AUTO_DEPLOY_STEPS.length);
    setAutoDeployRunning(false);
  };

  const openTaskDialog = (task: Task) => {
    setSelectedTask(task);
    setUploadFile(null);
    // 演示预填：说明文案按任务类型填拟真样例（可修改）
    setUploadNote(
      isFirstLaunchWalletTask(task) ? '钱包地址确认表已维护：商家/质押池/销毁池三地址已核对（演示样例）'
      : isSecretaryTask(task) ? '本期 NAV 与年化数据按托管行对账单口径维护（演示样例）'
      : isWarehouseMintTask(task) ? '合约部署记录与链上截图见交付说明（演示样例）'
      : isContractInfoEntryTask(task) ? '合约部署环境与审批编号已核对（演示样例）'
      : '报告覆盖范围与版本说明见附件（演示样例）',
    );
    if (isWarehouseMintTask(task) || isDebtCertMintTask(task)) {
      const stamp = Date.now().toString(16);
      setWarehouseMintForm({
        contractAddress: `0xA${stamp}c4E8b3d6F5a2C7b0E9f1A4c8D3b6F5a9E2c7`.slice(0, 42),
        chain: 'starrysea',
        tokenSymbol: `WHR${stamp.slice(-3).toUpperCase()}`,
        mintTxHash: `0xD${stamp}8d4aC2b7E9f1A3c6B0d8E2f4A7c9B1e3F5a7D9c`.slice(0, 66),
        mintedAmount: '1',
        note: '已部署 ERC-3643 合规套件并完成数字凭证创建（演示样例）',
      });
      setAutoDeployStep(-1);
      setAutoDeployRunning(false);
    }
    if (isContractInfoEntryTask(task)) {
      setContractEntryForm({
        name: '',
        type: 'erc3643_token',
        chain: 'starrysea',
        address: '',
        version: 'v1.0.0',
        techLead: currentIntermediary?.contactPerson || '孙工',
        deployDate: new Date().toISOString().slice(0, 10),
        description: '',
        tokenInfo: {
          tokenName: '',
          tokenSymbol: '',
          decimals: '18',
          totalSupply: '',
        },
        dividendInfo: {
          dividendFrequency: '',
          dividendRatio: '',
          exDividendDate: '',
          paymentDate: '',
          dividendToken: '',
        },
        governanceInfo: {
          votingPeriod: '',
          votingThreshold: '',
          proposalThreshold: '',
          executionDelay: '',
          timelockAddress: '',
          quorum: '',
        },
        navOracleInfo: {
          navUpdateFrequency: '',
          dataSource: '',
          dataFeeder: '',
          deviationThreshold: '',
          heartbeatInterval: '',
          backupFeeder: '',
        },
      });
    }
    if (isSecretaryTask(task)) {
      const assignment = getAssignmentByTaskId(task.id);
      let nav = '1.0000';
      let annualYield = '0.0%';
      let dividend = '季度分红 4.2%';
      let documents = '基金秘书_净值与分红维护说明.pdf';
      let note = '根据董事会审议结果更新净值与收益披露口径。';
      if (assignment) {
        const products = getStoredProducts();
        const product = products.find((p) => p.id === assignment.assetId);
        if (product) {
          nav = (product.initialNav || 1).toFixed(4);
          annualYield = `${product.expectedReturn.toFixed(1)}%`;
        }
        const workflow = getRwaWorkflowState(assignment.assetId);
        if (workflow.secretaryMaintenance) {
          if (workflow.secretaryMaintenance.nav) nav = workflow.secretaryMaintenance.nav.toFixed(4);
          if (workflow.secretaryMaintenance.annualYield) annualYield = `${workflow.secretaryMaintenance.annualYield.toFixed(1)}%`;
          if (workflow.secretaryMaintenance.dividendRate) dividend = workflow.secretaryMaintenance.dividendRate;
          if (workflow.secretaryMaintenance.documentNames?.length) documents = workflow.secretaryMaintenance.documentNames.join('；');
          if (workflow.secretaryMaintenance.notes) note = workflow.secretaryMaintenance.notes;
        }
      }
      setSecretaryForm({ nav, annualYield, dividend, documents, note });
    }
    setShowTaskDialog(true);
  };

  const handleTaskSubmit = (task: Task, file: File, note: string) => {
    // 仓单创建等任务允许不传附件（file 为 null）
    const sizeMb = file ? file.size / 1024 / 1024 : 0;
    if (file && sizeMb > INTERMEDIARY_UPLOAD_MAX_SIZE_MB) {
      toast.error(`单文件不能超过 ${INTERMEDIARY_UPLOAD_MAX_SIZE_MB}MB`);
      return;
    }

    // V9.111 修订八：债权收益权凭证铸造任务免审核——交付信息直接铸造 DebtCertificate（进金融机构托管钱包），任务即时完成
    if (isDebtCertMintTask(task)) {
      const debtAssignment = getAssignmentByTaskId(task.id);
      const debtReceiptId = debtAssignment?.assetId || '';
      if (!warehouseMintForm.contractAddress.trim() || !warehouseMintForm.mintTxHash.trim() || !warehouseMintForm.tokenSymbol.trim()) {
        toast.error('请填写凭证合约地址、铸造交易哈希与凭证符号');
        return;
      }
      const cert = completeDebtCertMint(
        debtReceiptId,
        {
          contractAddress: warehouseMintForm.contractAddress.trim(),
          tokenSymbol: warehouseMintForm.tokenSymbol.trim(),
          mintTxHash: warehouseMintForm.mintTxHash.trim(),
        },
        currentIntermediary?.contactPerson || 'Starry 合约技术服务机构',
      );
      if (!cert) {
        toast.error('凭证铸造失败', { description: '该借款单的任务状态已变更（可能已交付），请刷新后重试' });
        return;
      }
      // 铸造成功后才标记任务 completed（失败早退不标记——避免任务卡成 completed 无法重试）
      if (debtAssignment) {
        updateIssuerTaskAssignmentById(debtAssignment.id, { status: 'completed' });
        appendTaskOperationLog({
          assignmentId: debtAssignment.id,
          assetId: debtAssignment.assetId,
          assetName: debtAssignment.assetName,
          intermediaryId: debtAssignment.intermediaryId,
          intermediaryName: debtAssignment.intermediaryName,
          intermediaryType: myType,
          taskType: debtAssignment.taskType,
          operation: 'submitted',
          operator: currentIntermediary.contactPerson,
          detail: '债权收益权数字凭证铸造交付完成，凭证进入金融机构托管钱包。',
        });
        setAssignmentRefreshKey((prev) => prev + 1);
      }
      // 同步合约工作台记录（starrysea_contract_records）
      appendContractRecord({
        assetName: debtAssignment?.assetName || task.project,
        project: task.project,
        client: task.client,
        chain: 'starrysea',
        contractAddress: cert.contractAddress,
        tokenSymbol: cert.tokenSymbol,
        mintTxHash: cert.mintTxHash,
        mintedAmount: 1,
        note: warehouseMintForm.note.trim() || note.trim(),
        techLead: currentIntermediary?.contactPerson || '孙工',
      });
      setTaskStatusOverrides((prev) => ({ ...prev, [task.id]: 'completed' }));
      setSelectedTask((prev) => (prev?.id === task.id ? { ...prev, status: 'completed' } : prev));
      setUploadFile(null);
      setSelectedTask(null);
      setShowTaskDialog(false);
      toast.success('债权收益权凭证铸造完成', {
        description: `${cert.certNo}（${cert.tokenSymbol}）已进入金融机构托管钱包，金融机构 SCF 债权凭证页实时可见。`,
      });
      return;
    }
    const assignment = getAssignmentByTaskId(task.id);

    if (assignment) {
      updateIssuerTaskAssignmentById(assignment.id, { status: 'completed' });
      appendTaskOperationLog({
        assignmentId: assignment.id,
        assetId: assignment.assetId,
        assetName: assignment.assetName,
        intermediaryId: assignment.intermediaryId,
        intermediaryName: assignment.intermediaryName,
        intermediaryType: myType,
        taskType: assignment.taskType,
        operation: 'submitted',
        operator: currentIntermediary.contactPerson,
        detail: '中介机构已在任务中心处理任务并提交，等待审核。',
      });
      setAssignmentRefreshKey((prev) => prev + 1);
    }

    if (file) {
      const attachment: TaskAttachment = {
        taskId: task.id,
        fileName: file.name,
        size: `${sizeMb.toFixed(1)} MB`,
        note: note.trim() || undefined,
        uploadedAt: new Date().toISOString(),
        status: 'submitted',
      };
      const nextAttachments = [attachment, ...taskAttachments.filter((item) => item.taskId !== task.id)];
      setTaskAttachments(nextAttachments);
      saveTaskAttachments(nextAttachments);
    }
    // 仓单凭证数字化数字凭证创建任务免审核（V5.9）：交付信息直接生效（推进仓单状态机），任务即时完成，不进「已处理请等待审核」
    if (isWarehouseMintTask(task)) {
      setTaskStatusOverrides((prev) => ({ ...prev, [task.id]: 'completed' }));
      setSelectedTask((prev) => (prev?.id === task.id ? { ...prev, status: 'completed' } : prev));
      setUploadFile(null);
      setSelectedTask(null);
      setShowTaskDialog(false);
      toast.success('数字凭证创建任务已完成', {
        description: `${task.project} 交付信息已生效（免审核），仓单数字凭证已交付发行方，可在「已处理」列表查看。`,
      });
      return;
    }
    setTaskStatusOverrides((prev) => ({ ...prev, [task.id]: 'submitted' }));
    setSelectedTask((prev) => (prev?.id === task.id ? { ...prev, status: 'submitted' } : prev));
    setUploadFile(null);
    toast.success('任务文件已上传', {
      description: `${task.project} 已处理并提交，当前状态为“已处理请等待审核”。`,
    });
  };

  const getTaskAttachment = (taskId: string) =>
    taskAttachments.find((attachment) => attachment.taskId === taskId);

  const uniqueProjects = useMemo(
    () => Array.from(new Set(tasks.map((task) => task.project).filter(Boolean))),
    [tasks]
  );
  const filtered = tasks.filter((task) => {
    const matchStatus =
      statusFilter === 'all' ? true
      : statusFilter === 'todo' ? (task.status !== 'completed' && task.status !== 'submitted')
      : statusFilter === 'processed' ? (task.status === 'completed' || task.status === 'submitted')
      : task.status === statusFilter;
    const matchProject = projectFilter === 'all' || task.project === projectFilter;
    return matchStatus && matchProject;
  });
  const todoCount = tasks.filter((task) => task.status !== 'completed' && task.status !== 'submitted').length;
  const processedCount = tasks.filter((task) => task.status === 'completed' || task.status === 'submitted').length;
  const handleResubmitFeedback = (feedback: ReviewFeedback) => {
    markReviewFeedbackResubmitted(feedback.id);
    updateIssuerTaskAssignmentsForAssetAndType(
      feedback.assetId,
      myType,
      { status: 'assigned' },
    );
    setReviewFeedbacks(getReviewFeedbacksForAudience(myType));
  };

  const statusLabel = (s: string) => {
    return getStatusLabel('task', s);
  };

  const statusColor = (s: string) => {
    return getStatusClassName('task', s);
  };

  const typeLabel = (t: string) => {
    switch (t) {
      case 'audit': return '审计';
      case 'legal_opinion': return '法律意见书';
      case 'valuation': return '估值';
      case 'compliance': return '合规';
      case 'security_audit': return '技术审计';
      case 'operation': return '运营';
      case 'whitelist': return '白名单';
      case 'investor_management': return '投资者管理';
      case 'fundraising_wallet': return '募资钱包';
      default: return t;
    }
  };

const taskCenterCard = (
<Card>
      <CardHeader>
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-lg">任务中心</CardTitle>
            </div>
            <p className="mt-1 text-sm text-gray-500">
              当前{currentIntermediary.type}被指派的任务在此统一处理，待处理和已处理记录都可在这里查看。
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge variant="outline">待处理 {todoCount}</Badge>
              <Badge variant="outline">已处理 {processedCount}</Badge>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Select value={projectFilter} onValueChange={setProjectFilter}>
              <SelectTrigger className="w-full md:w-[200px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部项目</SelectItem>
                {uniqueProjects.map((project) => (
                  <SelectItem key={project} value={project}>{project}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部任务</SelectItem>
                <SelectItem value="todo">待处理</SelectItem>
                <SelectItem value="processed">已处理</SelectItem>
                <SelectItem value="pending">待接收</SelectItem>
                <SelectItem value="review">待补正/审核中</SelectItem>
                <SelectItem value="submitted">已处理请等待审核</SelectItem>
                <SelectItem value="completed">已完成</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {filtered.map(task => (
            <div
              key={task.id}
              className="flex flex-col gap-3 rounded-lg border p-3 hover:bg-gray-50 md:flex-row md:items-center md:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className={`w-2 h-2 rounded-full ${task.priority === 'high' ? 'bg-red-500' : task.priority === 'medium' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-sm">
                      {task.project}{task.taskName ? ` · ${task.taskName}` : ''}
                    </p>
                    <Badge variant="outline" className="text-xs">{typeLabel(task.type)}</Badge>
                  </div>
                  <p className="text-xs text-gray-500">{task.description} | 客户: {task.client}</p>
                  {task.status === 'rejected' && task.rejectReason && (
                    <p className="mt-1 rounded-md border border-red-100 bg-red-50 px-2 py-1 text-xs text-red-700">
                      驳回原因：{task.rejectReason}
                    </p>
                  )}
                  {getTaskAttachment(task.id) && (
                    <p className="mt-1 text-xs text-emerald-700">
                      已上传：{getTaskAttachment(task.id)?.fileName} · {getTaskAttachment(task.id)?.size}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 md:justify-end">
                <Badge className={statusColor(task.status)}>{statusLabel(task.status)}</Badge>
                <div className="flex items-center gap-1 text-xs text-gray-400">
                  <Calendar className="h-3 w-3" />{task.deadline}
                </div>
                {task.status === 'rejected' && (
                  <Button size="sm" variant="destructive" onClick={() => openTaskDialog(task)}>
                    <Upload className="mr-1 h-4 w-4" />
                    {(isWarehouseMintTask(task) || isDebtCertMintTask(task)) ? '重新启动自动化部署' : '重新处理并提交'}
                  </Button>
                )}
                {task.status !== 'completed' && task.status !== 'submitted' && task.status !== 'review' && task.status !== 'rejected' && (
                  <Button size="sm" onClick={() => openTaskDialog(task)}>
                    <Upload className="mr-1 h-4 w-4" />
                    {(isWarehouseMintTask(task) || isDebtCertMintTask(task)) ? '启动自动化部署' : '上传并提交审核'}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openTaskDialog(task)}
                >
                  详情
                  <ArrowRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="rounded-lg border border-dashed bg-white p-6 text-center text-sm text-gray-500">
              当前筛选条件下暂无任务。
            </div>
          )}
        </div>
      </CardContent>
</Card>
);

const onboardingRecord = registeredIntermediary
    ? getEnterpriseOnboardingRecord('intermediary', registeredIntermediary.contactEmail)
    : null;
  const onboardingStatus = registeredIntermediary
    ? getEnterpriseOnboardingCleanupStatus(onboardingRecord, registeredIntermediary.registeredAt)
    : null;

  if (isCustomIntermediary) {
    const isRejected = registeredIntermediary.status === 'rejected';
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">中介机构任务中心</h1>
          <p className="mt-1 text-gray-500">新注册机构默认暂无业务数据，请先补齐企业材料并提交审核，状态将更新为审核中。</p>
        </div>

        <Card className={isRejected ? 'border-red-200 bg-red-50/70' : 'border-amber-200 bg-amber-50/70'}>
          <CardContent className="p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <p className={isRejected ? 'text-base font-semibold text-red-900' : 'text-base font-semibold text-amber-900'}>
                  当前账户状态：{isRejected ? '管理后台审核未通过' : onboardingStatus?.label || '待提交材料'}
                </p>
                <p className={isRejected ? 'text-sm text-red-800' : 'text-sm text-amber-800'}>
                  {isRejected ? '请根据驳回原因补正企业材料，并重新提交管理后台审核。' : onboardingStatus?.description || '请先补齐企业材料。'}
                </p>
                {isRejected && (
                  <p className="rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700">
                    <span className="font-semibold">驳回原因：</span>{registeredIntermediary.rejectionReason || '企业资质文件不完整，请补充营业执照、专业资质文件或授权材料后重新提交。'}
                  </p>
                )}
                <div className={isRejected ? 'grid gap-2 pt-2 text-sm text-red-900' : 'grid gap-2 pt-2 text-sm text-amber-900'}>
                  <p>机构名称：{registeredIntermediary.name}</p>
                  <p>机构类型：{currentIntermediary.type}</p>
                  <p>登录邮箱：{registeredIntermediary.contactEmail}</p>
                  <p>联系人：{registeredIntermediary.contactPerson}</p>
                </div>
              </div>
              <div className="flex flex-col items-start gap-3 lg:items-end">
                <Badge className={isRejected ? 'w-fit bg-white text-red-700' : 'w-fit bg-white text-amber-700'}>
                  {registeredIntermediary.status === 'approved' ? '已生效' : isRejected ? '已驳回' : '待生效'}
                </Badge>
                <Button
                  size="sm"
                  className={isRejected ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-amber-600 text-white hover:bg-amber-700'}
                  onClick={() =>
                    router.push(
                      `/auth/intermediary/onboarding?email=${encodeURIComponent(registeredIntermediary.contactEmail)}&role=${currentRole}&redirect=${encodeURIComponent(withRoleParam('/intermediary/workbench', myType))}`,
                    )
                  }
                >
                  {isRejected ? '重新提交企业材料' : '去补齐企业材料'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-1">
          <Card>
            <CardHeader><CardTitle className="text-base">任务中心</CardTitle></CardHeader>
            <CardContent><p className="text-sm text-muted-foreground">当前暂无任务。发行方指派后，待处理和已处理任务都会在这里展示。</p></CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900">中介机构任务中心</h1>
        </div>
        <p className="text-gray-500 mt-1">{currentIntermediary.type}后台 · 在这里集中查看待处理和已处理任务，并直接完成被指派事项</p>
      </div>

      {reviewFeedbacks.length > 0 && (
        <Card className="border-red-200 bg-red-50/70">
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-red-600" />
                <div>
                  <p className="font-semibold text-red-900">平台审核驳回待补正</p>
                  <p className="text-xs text-red-700">管理后台驳回的资料会出现在本机构任务中心，可重新提交审核。</p>
                </div>
              </div>
              <Badge className="bg-red-100 text-red-700">{reviewFeedbacks.length} 项待处理</Badge>
            </div>
            <div className="space-y-2">
              {reviewFeedbacks.map(feedback => (
                <div key={feedback.id} className="flex flex-col gap-3 rounded-lg border border-red-100 bg-white p-3 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{feedback.assetCode} · {feedback.assetName}</p>
                    {feedback.fileName && <p className="mt-1 text-xs text-gray-600">被驳回文件：{feedback.fileName}</p>}
                    <p className="mt-1 text-xs text-red-700"><span className="font-semibold">驳回原因：</span>{feedback.reason}</p>
                  </div>
                  <Button size="sm" className="gap-1" onClick={() => handleResubmitFeedback(feedback)}>
                    <FileText className="h-3.5 w-3.5" />
                    重新提交审核
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

{taskCenterCard}

      {/* Task Detail Dialog */}
      <Dialog open={showTaskDialog} onOpenChange={setShowTaskDialog}>
<DialogContent className="max-h-[90vh] max-w-4xl sm:max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>任务详情</DialogTitle>
          </DialogHeader>
          {selectedTask && (
            <div className="space-y-4">
              <div className="rounded-lg border bg-gray-50/70 p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <p className="text-xs text-gray-500">任务所属项目</p>
                    <p className="mt-1 text-base font-semibold text-gray-900">{selectedTask.project}</p>
                  </div>
                  <Badge className={statusColor(selectedTask.status)}>{statusLabel(selectedTask.status)}</Badge>
                </div>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div><p className="text-xs text-gray-400">任务名称</p><p className="font-medium">{selectedTask.taskName || typeLabel(selectedTask.type)}</p></div>
                  <div><p className="text-xs text-gray-400">客户/指派方</p><p className="font-medium">{selectedTask.client}</p></div>
                  <div><p className="text-xs text-gray-400">优先级</p><p className="font-medium">{selectedTask.priority === 'high' ? '高' : selectedTask.priority === 'medium' ? '中' : '低'}</p></div>
                  <div><p className="text-xs text-gray-400">截止日期</p><p className="font-medium">{selectedTask.deadline}</p></div>
                </div>
                <div className="mt-4">
                  <p className="text-xs text-gray-400">任务描述</p>
                  <p className="mt-1 text-sm leading-6 text-gray-700">{selectedTask.description}</p>
                </div>
              </div>
              {getTaskAttachment(selectedTask.id) && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                  <p className="text-xs font-semibold text-emerald-700">已提交文件</p>
                  <p className="mt-1 text-sm text-emerald-800">
                    {getTaskAttachment(selectedTask.id)?.fileName} · {getTaskAttachment(selectedTask.id)?.size}
                  </p>
                  {getTaskAttachment(selectedTask.id)?.note && (
                    <p className="mt-1 text-xs text-emerald-700">交付说明：{getTaskAttachment(selectedTask.id)?.note}</p>
                  )}
                  <p className="mt-1 text-xs text-emerald-700">任务已处理，请等待审核。</p>
                </div>
              )}
              {selectedTask.status === 'rejected' && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                  <p className="text-xs font-semibold text-red-700">任务资料被驳回</p>
                  <p className="mt-1 text-sm text-red-800">{selectedTask.rejectReason || '审核方要求补正后重新提交。'}</p>
                  {reviewFeedbacks.find((feedback) => feedback.assetName && selectedTask.project.includes(feedback.assetName))?.fileName && (
                    <p className="mt-2 text-xs text-red-700">
                      对应文件：{reviewFeedbacks.find((feedback) => feedback.assetName && selectedTask.project.includes(feedback.assetName))?.fileName}
                    </p>
                  )}
                </div>
              )}
	              {selectedTask.status !== 'completed' && selectedTask.status !== 'submitted' && selectedTask.status !== 'review' && (
	                <div className="space-y-3 rounded-lg border p-4">
	                  <div>
	                    <p className="text-sm font-semibold text-gray-900">
	                      {isFirstLaunchWalletTask(selectedTask) ? '维护首发任务钱包地址并上传资料' : isSecretaryTask(selectedTask) ? '维护基金秘书数据并上传资料' : '上传任务交付材料'}
	                    </p>
	                    <p className="mt-1 text-xs text-gray-500">
	                      {isFirstLaunchWalletTask(selectedTask)
? `请维护当前 数字化凭证首发任务所需的 6 类钱包地址，并上传钱包地址确认表、审批文件或链上截图。单文件不超过 ${INTERMEDIARY_UPLOAD_MAX_SIZE_MB}MB。`
                        : isSecretaryTask(selectedTask)
                          ? `请填写上方的维护数据，并上传对应的说明文件或审批材料。支持 ${INTERMEDIARY_UPLOAD_ACCEPTED_FORMATS}，单文件不超过 ${INTERMEDIARY_UPLOAD_MAX_SIZE_MB}MB。提交后任务进入“已处理请等待审核”。`
	                        : `支持 ${INTERMEDIARY_UPLOAD_ACCEPTED_FORMATS}，单文件不超过 ${INTERMEDIARY_UPLOAD_MAX_SIZE_MB}MB。提交后任务进入“已处理请等待审核”。`}
	                    </p>
	                  </div>
                  {isFirstLaunchWalletTask(selectedTask) && (
                    <div className="space-y-3">
                      {FIRST_LAUNCH_WALLET_FIELDS.map((field) => (
                        <div key={field.key} className="rounded-lg border bg-gray-50/60 p-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold text-gray-700">{field.label}</p>
                              <p className="mt-1 text-xs leading-5 text-gray-500">{field.helper}</p>
                            </div>
                            {field.allowMultiple && (
<Button type="button" size="sm" variant="outline" onClick={() => addWalletMaintenanceAddress(field.key)}>
                                新增钱包
                              </Button>
                            )}
                          </div>
                          <div className="mt-3 space-y-2">
                            {walletMaintenanceForm[field.key].map((address, index) => (
                              <div key={`${field.key}-${index}`} className="flex items-center gap-2">
                                <Badge variant="outline" className="shrink-0">
                                  {field.allowMultiple ? (index === 0 ? '主钱包' : `副钱包 ${index}`) : '钱包'}
                                </Badge>
                                <Input
                                  value={address}
                                  onChange={(event) => updateWalletMaintenanceField(field.key, index, event.target.value)}
                                  placeholder="请输入链上钱包地址"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {isSecretaryTask(selectedTask) && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 rounded-lg border border-cyan-200 bg-cyan-50 p-3">
                        <LineChart className="h-5 w-5 text-cyan-600" />
                        <div>
                          <p className="text-sm font-semibold text-cyan-900">基金秘书数据维护</p>
                          <p className="text-xs text-cyan-700">
                            任务类别：{getSecretaryTaskCategory(selectedTask) === 'nav' ? 'NAV净值维护' : getSecretaryTaskCategory(selectedTask) === 'annual-yield' ? '预估年化收益' : getSecretaryTaskCategory(selectedTask) === 'dividend' ? '分红维护' : '综合维护'}
                          </p>
                        </div>
                      </div>
                      {(getSecretaryTaskCategory(selectedTask) === 'nav' || getSecretaryTaskCategory(selectedTask) === 'general') && (
                        <div className="space-y-2">
                          <Label>NAV 净值</Label>
                          <Input
                            value={secretaryForm.nav}
                            onChange={(e) => setSecretaryForm((prev) => ({ ...prev, nav: e.target.value }))}
                            placeholder="请输入 NAV 净值，如 1.0000"
                          />
                        </div>
                      )}
                      {(getSecretaryTaskCategory(selectedTask) === 'annual-yield' || getSecretaryTaskCategory(selectedTask) === 'general') && (
                        <div className="space-y-2">
                          <Label>预估年化收益</Label>
                          <Input
                            value={secretaryForm.annualYield}
                            onChange={(e) => setSecretaryForm((prev) => ({ ...prev, annualYield: e.target.value }))}
                            placeholder="请输入年化收益，如 4.2%"
                          />
                        </div>
                      )}
                      {(getSecretaryTaskCategory(selectedTask) === 'dividend' || getSecretaryTaskCategory(selectedTask) === 'general') && (
                        <div className="space-y-2">
                          <Label>分红安排</Label>
                          <Input
                            value={secretaryForm.dividend}
                            onChange={(e) => setSecretaryForm((prev) => ({ ...prev, dividend: e.target.value }))}
                            placeholder="请输入分红安排，如 季度分红 4.2%"
                          />
                        </div>
                      )}
                      <div className="space-y-2">
                        <Label>相关文件</Label>
                        <Input
                          value={secretaryForm.documents}
                          onChange={(e) => setSecretaryForm((prev) => ({ ...prev, documents: e.target.value }))}
                          placeholder="示例：基金秘书_净值与分红维护说明.pdf；董事会决议.pdf"
                        />
                        <p className="text-xs text-muted-foreground">多个文件可用分号分隔，单文件不超过 {INTERMEDIARY_UPLOAD_MAX_SIZE_MB}MB。</p>
                      </div>
                      <div className="space-y-2">
                        <Label>维护说明</Label>
                        <Textarea
                          value={secretaryForm.note}
                          onChange={(e) => setSecretaryForm((prev) => ({ ...prev, note: e.target.value }))}
                          placeholder="填写维护说明，例如数据来源、审批编号、需审核人关注的事项"
                          className="min-h-20"
                        />
                      </div>
                      <div className="rounded-lg border bg-slate-50 p-3 text-xs text-gray-600">
                        当前维护结果会同步到基金秘书后台摘要、发行方协作状态、管理后台审核详情与投资者披露数据，形成基金秘书在治理协同中的职责闭环。
                      </div>
                    </div>
                  )}
                  {isWarehouseMintTask(selectedTask) && (
                    <div className="space-y-4 rounded-lg border border-emerald-200 bg-emerald-50/40 p-4">
                      <div className="flex items-center gap-2">
                        <Package className="h-4 w-4 text-emerald-700" />
                        <p className="text-sm font-semibold text-emerald-900">仓单凭证数字化数字凭证创建</p>
                        <p className="text-xs text-gray-500">合约自动化部署 → 自动填写交付材料 → 提交完成任务（免审核）</p>
                      </div>

                      {/* 合约自动化部署（V7.8）：一键启动后 10 环节逐步点亮 */}
                      <div className="rounded-lg border border-emerald-300 bg-white p-3 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                            <Bot className="h-3.5 w-3.5" /> 合约自动化部署
                            {autoDeployRunning || autoDeployDone ? <Loader2 className="h-3 w-3 animate-spin text-emerald-600" /> : null}
                          </div>
                          {!autoDeployDone ? (
                            <Button size="sm" className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700" onClick={startAutoDeploy} disabled={autoDeployRunning}>
                              {autoDeployRunning ? <><Loader2 className="h-3 w-3 animate-spin mr-1" /> 自动部署中…</> : <><Bot className="h-3 w-3 mr-1" /> 启动自动化部署</>}
                            </Button>
                          ) : (
                            <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px]"><CheckCircle2 className="h-3 w-3 mr-0.5" /> 部署完成 · 材料已自动填写</Badge>
                          )}
                        </div>
                        {/* 部署流程逐步点亮清单（运行中/完成后展示） */}
                        {(autoDeployRunning || autoDeployDone) && (
                          <ol className="space-y-1 border-t border-emerald-100 pt-2.5">
                            {AUTO_DEPLOY_STEPS.map((label, i) => {
                              const done = autoDeployStep > i;
                              const active = autoDeployStep === i;
                              const last = i === AUTO_DEPLOY_STEPS.length - 1;
                              return (
                                <li key={label} className={`flex items-center gap-2 text-xs ${done ? 'text-emerald-700' : active ? 'text-emerald-900 font-medium' : 'text-gray-300'}`}>
                                  {done ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                  ) : active ? (
                                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-emerald-600" />
                                  ) : (
                                    <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-gray-200" />
                                  )}
                                  <span>{last ? label : `${i + 1}. ${label}`}</span>
                                  {active && <span className="text-[10px] text-emerald-600/80">执行中…</span>}
                                </li>
                              );
                            })}
                          </ol>
                        )}
                      </div>

                      {/* V9.28 合规：创建前核验商家随附五类单据（采购合同/发货单/物流单据/报关单/入库单） */}
                      {(() => {
                        const assignment = getAssignmentByTaskId(selectedTask.id);
                        const receiptId = assignment?.assetId || '';
                        const view = receiptId ? getReceiptWithState(receiptId) : null;
                        if (!view) return null;
                        return (
                          <div className="rounded-lg border border-emerald-200 bg-white p-3">
                            <MintMaterialsInlineList materials={view.state.mintMaterials} receiptNo={view.receipt.receiptNo} />
                          </div>
                        );
                      })()}

                      <div className="grid gap-2">
                        <Label className="text-xs text-gray-600">合约地址 * {autoDeployDone && <span className="text-[10px] text-emerald-600 border border-emerald-200 bg-emerald-50 rounded px-1 py-0.5 ml-1">系统自动生成</span>}</Label>
                        <Input
                          value={warehouseMintForm.contractAddress}
                          onChange={(e) => setWarehouseMintForm({ ...warehouseMintForm, contractAddress: e.target.value })}
                          placeholder="0x…（整仓数字化合约部署地址）"
                          className="font-mono"
                          disabled={autoDeployRunning || autoDeployDone}
                        />
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="grid gap-2">
                          <Label className="text-xs text-gray-600">所在链</Label>
                          <Select
                            value={warehouseMintForm.chain}
                            onValueChange={(v) => setWarehouseMintForm({ ...warehouseMintForm, chain: v as typeof warehouseMintForm.chain })}
                            disabled={autoDeployRunning || autoDeployDone}
                          >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="starrysea">Starrysea</SelectItem>
                              <SelectItem value="ethereum">Ethereum</SelectItem>
                              <SelectItem value="polygon">Polygon</SelectItem>
                              <SelectItem value="arbitrum">Arbitrum</SelectItem>
                              <SelectItem value="optimism">Optimism</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid gap-2">
                          <Label className="text-xs text-gray-600">创建数量（1 仓单 = 1 数字凭证 · 固定）</Label>
                          <div className="rounded-md border border-gray-200 bg-gray-50 px-3 py-2 h-10 flex items-center text-sm text-gray-700">1</div>
                        </div>
                      </div>
                      <div className="grid gap-2">
                        <Label className="text-xs text-gray-600">数字凭证符号 * {autoDeployDone && <span className="text-[10px] text-emerald-600 border border-emerald-200 bg-emerald-50 rounded px-1 py-0.5 ml-1">系统自动生成</span>}</Label>
                        <Input
                          value={warehouseMintForm.tokenSymbol}
                          onChange={(e) => setWarehouseMintForm({ ...warehouseMintForm, tokenSymbol: e.target.value })}
                          placeholder="如 WHR001"
                          className="font-mono"
                          disabled={autoDeployRunning || autoDeployDone}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label className="text-xs text-gray-600">创建交易哈希 * {autoDeployDone && <span className="text-[10px] text-emerald-600 border border-emerald-200 bg-emerald-50 rounded px-1 py-0.5 ml-1">系统自动生成</span>}</Label>
                        <Input
                          value={warehouseMintForm.mintTxHash}
                          onChange={(e) => setWarehouseMintForm({ ...warehouseMintForm, mintTxHash: e.target.value })}
                          placeholder="0x…"
                          className="font-mono"
                          disabled={autoDeployRunning || autoDeployDone}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label className="text-xs text-gray-600">交付说明 {autoDeployDone && <span className="text-[10px] text-emerald-600 border border-emerald-200 bg-emerald-50 rounded px-1 py-0.5 ml-1">系统自动生成</span>}</Label>
                        <Textarea
                          value={warehouseMintForm.note}
                          onChange={(e) => setWarehouseMintForm({ ...warehouseMintForm, note: e.target.value })}
                          placeholder="填写交付说明，例如部署环境、数字凭证交付钱包、需发行方关注的事项"
                          className="min-h-16"
                          disabled={autoDeployRunning || autoDeployDone}
                        />
                      </div>
                    </div>
                  )}
                  {/* 债权收益权数字凭证铸造交付表单（金融机构财务主管派发任务 → 填交付信息完成铸造） */}
                  {isDebtCertMintTask(selectedTask) && (
                    <div className="space-y-4 rounded-lg border border-violet-200 bg-violet-50/40 p-4">
                      <div className="flex items-center gap-2">
                        <ReceiptText className="h-4 w-4 text-violet-700" />
                        <p className="text-sm font-semibold text-violet-900">债权收益权数字凭证铸造交付</p>
                      </div>
                      {(() => {
                        const debtAssignment = getAssignmentByTaskId(selectedTask.id);
                        const debtReceiptId = debtAssignment?.assetId || '';
                        const view = debtReceiptId ? getReceiptWithState(debtReceiptId) : null;
                        const pledge = view?.state.pledge;
                        if (!pledge) return null;
                        return (
                          <div className="rounded-lg border border-violet-200 bg-white p-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2 text-xs">
                            <div className="flex justify-between"><span className="text-gray-500">底层仓单</span><span className="font-medium font-mono">{pledge.receiptNo}</span></div>
                            <div className="flex justify-between"><span className="text-gray-500">借款单</span><span className="font-medium font-mono">{pledge.id.slice(0, 18)}</span></div>
                            <div className="flex justify-between"><span className="text-gray-500">放款本金（面额）</span><span className="font-bold text-violet-700">{formatReceiptValue(pledge.approvedAmount)}</span></div>
                            <div className="flex justify-between"><span className="text-gray-500">年化利率 / 借款周期</span><span className="font-medium">{getPledgeAnnualRate(pledge)}% / {getPledgeLoanTermDays(pledge)} 天</span></div>
                          </div>
                        );
                      })()}
                      {/* 债权凭证任务同款合约自动化部署（与仓单铸币任务同一 10 环节流程） */}
                      <div className="rounded-lg border border-violet-300 bg-white p-3 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-xs font-medium text-violet-800">
                            <Bot className="h-3.5 w-3.5" /> 合约自动化部署
                            {autoDeployRunning || autoDeployDone ? <Loader2 className="h-3 w-3 animate-spin text-violet-600" /> : null}
                          </div>
                          {!autoDeployDone ? (
                            <Button size="sm" className="h-7 text-xs bg-violet-600 hover:bg-violet-700" onClick={startAutoDeploy} disabled={autoDeployRunning}>
                              {autoDeployRunning ? <><Loader2 className="h-3 w-3 animate-spin mr-1" /> 自动部署中…</> : <><Bot className="h-3 w-3 mr-1" /> 启动自动化部署</>}
                            </Button>
                          ) : (
                            <Badge className="bg-violet-100 text-violet-700 hover:bg-violet-100 text-[10px]"><CheckCircle2 className="h-3 w-3 mr-0.5" /> 部署完成 · 材料已自动填写</Badge>
                          )}
                        </div>
                        {(autoDeployRunning || autoDeployDone) && (
                          <ol className="space-y-1 border-t border-violet-100 pt-2.5">
                            {AUTO_DEPLOY_STEPS.map((label, i) => {
                              const done = autoDeployStep > i;
                              const active = autoDeployStep === i;
                              const last = i === AUTO_DEPLOY_STEPS.length - 1;
                              return (
                                <li key={label} className={`flex items-center gap-2 text-xs ${done ? 'text-violet-700' : active ? 'text-violet-900 font-medium' : 'text-gray-300'}`}>
                                  {done ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                  ) : active ? (
                                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-violet-600" />
                                  ) : (
                                    <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-gray-200" />
                                  )}
                                  <span>{last ? label : `${i + 1}. ${label}`}</span>
                                  {active && <span className="text-[10px] text-violet-600/80">执行中…</span>}
                                </li>
                              );
                            })}
                          </ol>
                        )}
                      </div>
                      <div className="grid gap-2">
                        <Label className="text-xs text-gray-600">凭证合约地址 *</Label>
                        <Input
                          value={warehouseMintForm.contractAddress}
                          onChange={(e) => setWarehouseMintForm({ ...warehouseMintForm, contractAddress: e.target.value })}
                          placeholder="0x…（债权收益权凭证合约地址）"
                          className="font-mono"
                          disabled={autoDeployRunning || autoDeployDone}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label className="text-xs text-gray-600">凭证符号 * {autoDeployDone && <span className="text-[10px] text-violet-600 border border-violet-200 bg-violet-50 rounded px-1 py-0.5 ml-1">系统自动生成</span>}</Label>
                        <Input
                          value={warehouseMintForm.tokenSymbol}
                          onChange={(e) => setWarehouseMintForm({ ...warehouseMintForm, tokenSymbol: e.target.value })}
                          placeholder="如 DC-101-0001"
                          className="font-mono"
                          disabled={autoDeployRunning || autoDeployDone}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label className="text-xs text-gray-600">铸造交易哈希 * {autoDeployDone && <span className="text-[10px] text-violet-600 border border-violet-200 bg-violet-50 rounded px-1 py-0.5 ml-1">系统自动生成</span>}</Label>
                        <Input
                          value={warehouseMintForm.mintTxHash}
                          onChange={(e) => setWarehouseMintForm({ ...warehouseMintForm, mintTxHash: e.target.value })}
                          placeholder="0x…"
                          className="font-mono"
                          disabled={autoDeployRunning || autoDeployDone}
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label className="text-xs text-gray-600">交付说明 {autoDeployDone && <span className="text-[10px] text-violet-600 border border-violet-200 bg-violet-50 rounded px-1 py-0.5 ml-1">系统自动生成</span>}</Label>
                        <Textarea
                          value={warehouseMintForm.note}
                          onChange={(e) => setWarehouseMintForm({ ...warehouseMintForm, note: e.target.value })}
                          placeholder="填写交付说明，例如部署环境、凭证发行参数、需金融机构关注的事项"
                          className="min-h-16"
                          disabled={autoDeployRunning || autoDeployDone}
                        />
                      </div>
                    </div>
                  )}
                  {isContractInfoEntryTask(selectedTask) && (
                    <div className="space-y-4 rounded-lg border border-blue-200 bg-blue-50/40 p-4">
                      <div className="flex items-center gap-2">
                        <FileCode className="h-4 w-4 text-blue-700" />
                        <p className="text-sm font-semibold text-blue-900">录入合约信息</p>
                        <p className="text-xs text-gray-500">录入完成后将同步至合约工作台展示</p>
                      </div>
                      <div className="grid gap-2">
                        <Label className="text-xs text-gray-600">合约名称 *</Label>
                        <Input
                          value={contractEntryForm.name}
                          onChange={(e) => setContractEntryForm({ ...contractEntryForm, name: e.target.value })}
                          placeholder="如：亚太投资级债券基金数字凭证合约"
                        />
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="grid gap-2">
                          <Label className="text-xs text-gray-600">关联 数字化凭证项目</Label>
                          <Input
                            value={selectedTask.project}
                            disabled
                            className="bg-slate-50 text-gray-700"
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label className="text-xs text-gray-600">合约类型</Label>
                          <Select
                            value={contractEntryForm.type}
                            onValueChange={(v) => setContractEntryForm({ ...contractEntryForm, type: v as typeof contractEntryForm.type })}
                          >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="erc20_token">ERC-20 数字凭证合约</SelectItem>
                              <SelectItem value="erc3643_token">ERC-3643 合规数字凭证合约</SelectItem>
                              <SelectItem value="dividend">分红合约</SelectItem>
                              <SelectItem value="fund_pool">基金资金池合约</SelectItem>
                              <SelectItem value="whitelist_registry">白名单注册合约</SelectItem>
                              <SelectItem value="nav_oracle">NAV 预言机合约</SelectItem>
                              <SelectItem value="governance">治理合约</SelectItem>
                              <SelectItem value="other">其他合约</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="grid gap-2">
                          <Label className="text-xs text-gray-600">所在链</Label>
                          <Select
                            value={contractEntryForm.chain}
                            onValueChange={(v) => setContractEntryForm({ ...contractEntryForm, chain: v as typeof contractEntryForm.chain })}
                          >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="starrysea">Starrysea</SelectItem>
                              <SelectItem value="ethereum">Ethereum</SelectItem>
                              <SelectItem value="polygon">Polygon</SelectItem>
                              <SelectItem value="arbitrum">Arbitrum</SelectItem>
                              <SelectItem value="optimism">Optimism</SelectItem>
                              <SelectItem value="bitcoin">Bitcoin</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid gap-2">
                          <Label className="text-xs text-gray-600">版本号</Label>
                          <Input
                            value={contractEntryForm.version}
                            onChange={(e) => setContractEntryForm({ ...contractEntryForm, version: e.target.value })}
                            placeholder="如：v1.0.0"
                          />
                        </div>
                      </div>
                      <div className="grid gap-2">
                        <Label className="text-xs text-gray-600">合约地址 *</Label>
                        <Input
                          value={contractEntryForm.address}
                          onChange={(e) => setContractEntryForm({ ...contractEntryForm, address: e.target.value })}
                          placeholder="0x 开头的合约地址"
                          className="font-mono text-sm"
                        />
                      </div>
                      {contractEntryForm.type === 'erc3643_token' && (
                        <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-3">
                          <div className="flex items-center gap-2">
                            <FileCode className="h-4 w-4 text-emerald-700" />
                            <p className="text-sm font-semibold text-emerald-900">数字凭证信息</p>
                          </div>
                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">数字凭证名称 *</Label>
                              <Input
                                value={contractEntryForm.tokenInfo.tokenName}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, tokenInfo: { ...contractEntryForm.tokenInfo, tokenName: e.target.value } })}
                                placeholder="如：亚太债券基金数字凭证"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">数字凭证符号 *</Label>
                              <Input
                                value={contractEntryForm.tokenInfo.tokenSymbol}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, tokenInfo: { ...contractEntryForm.tokenInfo, tokenSymbol: e.target.value } })}
                                placeholder="如：APBF"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">精度</Label>
                              <Input
                                value={contractEntryForm.tokenInfo.decimals}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, tokenInfo: { ...contractEntryForm.tokenInfo, decimals: e.target.value } })}
                                placeholder="18"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">数量</Label>
                              <Input
                                value={contractEntryForm.tokenInfo.totalSupply}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, tokenInfo: { ...contractEntryForm.tokenInfo, totalSupply: e.target.value } })}
                                placeholder="如：100000000"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                      {contractEntryForm.type === 'dividend' && (
                        <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/40 p-3">
                          <div className="flex items-center gap-2">
                            <FileCode className="h-4 w-4 text-amber-700" />
                            <p className="text-sm font-semibold text-amber-900">分红信息</p>
                          </div>
                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">分红频率 *</Label>
                              <Select
                                value={contractEntryForm.dividendInfo.dividendFrequency}
                                onValueChange={(v) => setContractEntryForm({ ...contractEntryForm, dividendInfo: { ...contractEntryForm.dividendInfo, dividendFrequency: v } })}
                              >
                                <SelectTrigger><SelectValue placeholder="请选择分红频率" /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="monthly">每月</SelectItem>
                                  <SelectItem value="quarterly">每季度</SelectItem>
                                  <SelectItem value="semi_annual">每半年</SelectItem>
                                  <SelectItem value="annual">每年</SelectItem>
                                  <SelectItem value="irregular">不定期</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">分红比例 *</Label>
                              <Input
                                value={contractEntryForm.dividendInfo.dividendRatio}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, dividendInfo: { ...contractEntryForm.dividendInfo, dividendRatio: e.target.value } })}
                                placeholder="如：4.2% 或 0.042"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">除息日</Label>
                              <Input
                                type="date"
                                value={contractEntryForm.dividendInfo.exDividendDate}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, dividendInfo: { ...contractEntryForm.dividendInfo, exDividendDate: e.target.value } })}
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">派息日</Label>
                              <Input
                                type="date"
                                value={contractEntryForm.dividendInfo.paymentDate}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, dividendInfo: { ...contractEntryForm.dividendInfo, paymentDate: e.target.value } })}
                              />
                            </div>
                            <div className="grid gap-2 md:col-span-2">
                              <Label className="text-xs text-gray-600">分红数字凭证</Label>
                              <Input
                                value={contractEntryForm.dividendInfo.dividendToken}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, dividendInfo: { ...contractEntryForm.dividendInfo, dividendToken: e.target.value } })}
                                placeholder="如：USDC 或 赎回凭证数量对应的数字凭证符号"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                      {contractEntryForm.type === 'governance' && (
                        <div className="space-y-3 rounded-lg border border-violet-200 bg-violet-50/40 p-3">
                          <div className="flex items-center gap-2">
                            <FileCode className="h-4 w-4 text-violet-700" />
                            <p className="text-sm font-semibold text-violet-900">治理信息</p>
                          </div>
                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">投票周期（小时）*</Label>
                              <Input
                                value={contractEntryForm.governanceInfo.votingPeriod}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, governanceInfo: { ...contractEntryForm.governanceInfo, votingPeriod: e.target.value } })}
                                placeholder="如：72"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">投票通过阈值（%）*</Label>
                              <Input
                                value={contractEntryForm.governanceInfo.votingThreshold}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, governanceInfo: { ...contractEntryForm.governanceInfo, votingThreshold: e.target.value } })}
                                placeholder="如：51"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">提案数字凭证持有量阈值</Label>
                              <Input
                                value={contractEntryForm.governanceInfo.proposalThreshold}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, governanceInfo: { ...contractEntryForm.governanceInfo, proposalThreshold: e.target.value } })}
                                placeholder="如：100000"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">执行延迟（小时）</Label>
                              <Input
                                value={contractEntryForm.governanceInfo.executionDelay}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, governanceInfo: { ...contractEntryForm.governanceInfo, executionDelay: e.target.value } })}
                                placeholder="如：48"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">法定人数（%）</Label>
                              <Input
                                value={contractEntryForm.governanceInfo.quorum}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, governanceInfo: { ...contractEntryForm.governanceInfo, quorum: e.target.value } })}
                                placeholder="如：30"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">时间锁合约地址</Label>
                              <Input
                                value={contractEntryForm.governanceInfo.timelockAddress}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, governanceInfo: { ...contractEntryForm.governanceInfo, timelockAddress: e.target.value } })}
                                placeholder="0x 开头的时间锁合约地址"
                                className="font-mono text-sm"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                      {contractEntryForm.type === 'nav_oracle' && (
                        <div className="space-y-3 rounded-lg border border-sky-200 bg-sky-50/40 p-3">
                          <div className="flex items-center gap-2">
                            <FileCode className="h-4 w-4 text-sky-700" />
                            <p className="text-sm font-semibold text-sky-900">NAV 预言机信息</p>
                          </div>
                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">NAV 更新频率 *</Label>
                              <Select
                                value={contractEntryForm.navOracleInfo.navUpdateFrequency}
                                onValueChange={(v) => setContractEntryForm({ ...contractEntryForm, navOracleInfo: { ...contractEntryForm.navOracleInfo, navUpdateFrequency: v } })}
                              >
                                <SelectTrigger><SelectValue placeholder="请选择更新频率" /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="realtime">实时</SelectItem>
                                  <SelectItem value="hourly">每小时</SelectItem>
                                  <SelectItem value="daily">每日</SelectItem>
                                  <SelectItem value="weekly">每周</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">数据来源 *</Label>
                              <Input
                                value={contractEntryForm.navOracleInfo.dataSource}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, navOracleInfo: { ...contractEntryForm.navOracleInfo, dataSource: e.target.value } })}
                                placeholder="如：基金秘书 T-1 净值"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">数据写入者地址 *</Label>
                              <Input
                                value={contractEntryForm.navOracleInfo.dataFeeder}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, navOracleInfo: { ...contractEntryForm.navOracleInfo, dataFeeder: e.target.value } })}
                                placeholder="0x 开头的写入者地址"
                                className="font-mono text-sm"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">偏差阈值（%）</Label>
                              <Input
                                value={contractEntryForm.navOracleInfo.deviationThreshold}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, navOracleInfo: { ...contractEntryForm.navOracleInfo, deviationThreshold: e.target.value } })}
                                placeholder="如：2"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">心跳间隔（秒）</Label>
                              <Input
                                value={contractEntryForm.navOracleInfo.heartbeatInterval}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, navOracleInfo: { ...contractEntryForm.navOracleInfo, heartbeatInterval: e.target.value } })}
                                placeholder="如：86400"
                              />
                            </div>
                            <div className="grid gap-2">
                              <Label className="text-xs text-gray-600">备用写入者地址</Label>
                              <Input
                                value={contractEntryForm.navOracleInfo.backupFeeder}
                                onChange={(e) => setContractEntryForm({ ...contractEntryForm, navOracleInfo: { ...contractEntryForm.navOracleInfo, backupFeeder: e.target.value } })}
                                placeholder="0x 开头的备用写入者地址"
                                className="font-mono text-sm"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="grid gap-2">
                          <Label className="text-xs text-gray-600">技术负责人</Label>
                          <Input
                            value={contractEntryForm.techLead}
                            onChange={(e) => setContractEntryForm({ ...contractEntryForm, techLead: e.target.value })}
                            placeholder="如：孙工"
                          />
                        </div>
                        <div className="grid gap-2">
                          <Label className="text-xs text-gray-600">部署日期</Label>
                          <Input
                            type="date"
                            value={contractEntryForm.deployDate}
                            onChange={(e) => setContractEntryForm({ ...contractEntryForm, deployDate: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="grid gap-2">
                        <Label className="text-xs text-gray-600">合约说明</Label>
                        <Textarea
                          value={contractEntryForm.description}
                          onChange={(e) => setContractEntryForm({ ...contractEntryForm, description: e.target.value })}
                          placeholder="简要描述合约的核心逻辑、集成模块与合规约束"
                          className="min-h-24"
                        />
                      </div>
                    </div>
                  )}
	                  <Textarea
	                    value={uploadNote}
	                    onChange={(event) => setUploadNote(event.target.value)}
	                    placeholder={isFirstLaunchWalletTask(selectedTask) ? '填写钱包维护说明，例如地址来源、审批编号、链网络和需审核人关注的事项' : isSecretaryTask(selectedTask) ? '填写补充说明，例如数据来源、审批编号、需审核人关注的事项' : isContractInfoEntryTask(selectedTask) ? '填写合约录入说明，例如部署环境、审核编号、需审核人关注的事项' : '填写交付说明，例如报告覆盖范围、版本说明、需审核人关注的事项'}
	                    className="min-h-24"
	                  />
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed p-4 text-center hover:bg-gray-50">
                    <Input
                      type="file"
                      accept={INTERMEDIARY_UPLOAD_ACCEPTED_FORMATS}
                      className="hidden"
                      onChange={(event) => {
                        setUploadFile(event.target.files?.[0] || null);
                        event.target.value = '';
                      }}
                    />
                    <Upload className="h-6 w-6 text-gray-500" />
                    <span className="mt-2 text-sm font-medium text-gray-800">
                      {uploadFile ? uploadFile.name : '选择任务文件'}
                    </span>
                    <span className="mt-1 text-xs text-gray-500">
	                      {uploadFile ? `${(uploadFile.size / 1024 / 1024).toFixed(1)} MB` : isFirstLaunchWalletTask(selectedTask) ? '点击选择钱包地址确认表、审批文件或链上截图' : isSecretaryTask(selectedTask) ? '点击选择维护说明文件、董事会决议或审批材料' : isWarehouseMintTask(selectedTask) ? '点击选择部署记录、链上截图（可选）' : isContractInfoEntryTask(selectedTask) ? '点击选择合约部署记录、审批文件或链上截图' : '点击选择本次任务对应的交付文件'}
                    </span>
                  </label>
                  <div className="flex justify-end">
	                    <Button
	                      disabled={isWarehouseMintTask(selectedTask) && !autoDeployDone}
	                      title={isWarehouseMintTask(selectedTask) && !autoDeployDone ? '请先完成合约自动化部署' : undefined}
	                      onClick={() => {
	                        if (isFirstLaunchWalletTask(selectedTask)) {
	                          handleWalletMaintenanceSubmit(selectedTask, uploadFile, uploadNote);
	                          return;
	                        }
	                        if (isSecretaryTask(selectedTask)) {
	                          handleSecretaryMaintenanceSubmit(selectedTask, uploadFile, uploadNote);
	                          return;
	                        }
	                        if (isWarehouseMintTask(selectedTask)) {
	                          if (!autoDeployDone) {
	                            toast.error('请先启动并完成合约自动化部署（全部环节完成后交付材料将自动填写）');
	                            return;
	                          }
	                          handleWarehouseMintSubmit(selectedTask, uploadFile, uploadNote);
	                          return;
	                        }
	                        if (isContractInfoEntryTask(selectedTask)) {
	                          handleContractEntrySubmit(selectedTask, uploadFile, uploadNote);
	                          return;
	                        }
	                        handleTaskSubmit(selectedTask, uploadFile as File, uploadNote);
	                      }}
	                    >
	                      <Upload className="mr-1 h-4 w-4" />
	                      {isFirstLaunchWalletTask(selectedTask) ? '完成钱包维护并提交审核' : isSecretaryTask(selectedTask) ? '完成维护并提交审核' : isWarehouseMintTask(selectedTask) ? '执行自动化部署并提交' : isContractInfoEntryTask(selectedTask) ? '录入合约并提交审核' : '上传并提交审核'}
	                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
