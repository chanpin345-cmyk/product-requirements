'use client';

import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
import {
  Briefcase,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Calendar,
  Copy,
  ShieldCheck,
  Info,
  Scale,
  Calculator,
  Shield,
  Landmark,
  FileText,
  Wallet,
  Users,
  Snowflake,
  ClipboardList,
  LineChart,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { getIntermediaryType, useDemoMode, type IntermediaryType } from '@/contexts/demo-mode-context';
import { RoleTaskCenter } from '@/components/common/role-task-center';
import { DocumentCenterPanel } from '@/components/common/document-center-panel';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';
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
import { getIntermediaryNotifications, markIntermediaryNotificationsRead } from '@/lib/issuer-service-provider-ops';
import {
  getTaskOperationBadgeClass,
  getTaskOperationLabel,
  appendTaskOperationLog,
  getTaskOperationLogs,
  type TaskOperationLog,
} from '@/lib/task-operation-log';
import { getCurrentIntermediaryRecord, isCustomRegisteredIntermediary } from '@/lib/intermediary-session';
import { getEnterpriseOnboardingCleanupStatus, getEnterpriseOnboardingRecord } from '@/lib/enterprise-onboarding';
import { INTERMEDIARY_TYPE_CONFIG } from '@/lib/intermediary-utils';
import { getStatusClassName, getStatusLabel } from '@/lib/status-dictionary';
import { cn } from '@/lib/utils';

interface Task {
  id: string;
  project: string;
  intermediaryType: IntermediaryType;
  type: 'audit' | 'legal_opinion' | 'valuation' | 'compliance' | 'security_audit' | 'operation' | 'whitelist' | 'investor_management' | 'fundraising_wallet';
  status: 'pending' | 'in_progress' | 'review' | 'completed';
  priority: 'high' | 'medium' | 'low';
  deadline: string;
  client: string;
  description: string;
}

interface Project {
  id: string;
  name: string;
  client: string;
  intermediaryType: IntermediaryType;
  status: 'active' | 'completed' | 'on_hold';
  progress: number;
  startDate: string;
  endDate?: string;
  tasks: number;
  completedTasks: number;
}

const mockTasks: Task[] = [
  { id: '1', intermediaryType: 'accounting_firm', project: '亚太绿色债券基金审计', type: 'audit', status: 'in_progress', priority: 'high', deadline: '2026-06-15', client: 'Green Finance Ltd.', description: '2026年Q2财务审计与底层资产抽样核验' },
  { id: '2', intermediaryType: 'law_firm', project: '全球货币市场基金合规审查', type: 'legal_opinion', status: 'pending', priority: 'medium', deadline: '2026-06-20', client: 'Global Asset Management', description: 'SFC合规法律意见书与销售辖区限制确认' },
  { id: '3', intermediaryType: 'accounting_firm', project: '科技创新股权基金估值', type: 'valuation', status: 'review', priority: 'high', deadline: '2026-06-10', client: 'TechVenture Capital', description: '基金资产独立估值报告复核' },
  { id: '4', intermediaryType: 'law_firm', project: '绿色能源基础设施基金', type: 'compliance', status: 'completed', priority: 'low', deadline: '2026-05-30', client: 'Green Finance Ltd.', description: '发行文件合规条款与风险揭示检查' },
  { id: '5', intermediaryType: 'accounting_firm', project: '亚太投资级债券基金', type: 'audit', status: 'pending', priority: 'medium', deadline: '2026-07-01', client: 'Asia Bond Partners', description: '半年度审计报告' },
  { id: '6', intermediaryType: 'security_audit_firm', project: '全球美元货币市场基金', type: 'security_audit', status: 'in_progress', priority: 'high', deadline: '2026-06-12', client: '富通资管', description: '申购合约与白名单合约安全审计' },
  { id: '7', intermediaryType: 'security_audit_firm', project: '亚太投资级债券基金', type: 'security_audit', status: 'pending', priority: 'medium', deadline: '2026-06-26', client: '环球资本', description: '跨链部署脚本与管理员权限复测' },
  { id: '8', intermediaryType: 'licensed_entity', project: '绿色能源基础设施基金', type: 'fundraising_wallet', status: 'pending', priority: 'high', deadline: '2026-06-05', client: '绿源资本', description: '上线前维护主副募资钱包并上传报备审批文件' },
  { id: '9', intermediaryType: 'licensed_entity', project: '全球美元货币市场基金', type: 'investor_management', status: 'in_progress', priority: 'medium', deadline: '2026-06-18', client: '富通资管', description: '机构投资者额度调整与异常交易复核' },
  { id: '10', intermediaryType: 'licensed_entity', project: '标普500指数ETF', type: 'operation', status: 'pending', priority: 'medium', deadline: '2026-06-22', client: 'Index Fund Partners', description: '月度运营报告和投资者沟通公告' },
  { id: '11', intermediaryType: 'fund_secretary', project: '全球不动产收益基金秘书治理', type: 'operation', status: 'in_progress', priority: 'high', deadline: '2026-06-09', client: '环球资产管理有限公司', description: '更新 NAV 披露、董事会纪要与周年申报日历' },
  { id: '12', intermediaryType: 'fund_secretary', project: '亚太科技股权基金秘书档案', type: 'compliance', status: 'pending', priority: 'medium', deadline: '2026-06-18', client: '科创投资管理有限公司', description: '整理股东决议、SCR 与项目披露档案' },
];

const mockProjects: Project[] = [
  { id: '1', intermediaryType: 'accounting_firm', name: '亚太绿色债券基金审计', client: 'Green Finance Ltd.', status: 'active', progress: 65, startDate: '2026-04-01', tasks: 8, completedTasks: 5 },
  { id: '2', intermediaryType: 'law_firm', name: '全球货币市场基金合规审查', client: 'Global Asset Management', status: 'active', progress: 30, startDate: '2026-05-15', tasks: 6, completedTasks: 2 },
  { id: '3', intermediaryType: 'accounting_firm', name: '科技创新股权基金估值', client: 'TechVenture Capital', status: 'active', progress: 85, startDate: '2026-03-01', tasks: 5, completedTasks: 4 },
  { id: '4', intermediaryType: 'law_firm', name: '绿色能源基础设施基金发行文件审查', client: 'Green Finance Ltd.', status: 'completed', progress: 100, startDate: '2026-02-01', endDate: '2026-05-30', tasks: 4, completedTasks: 4 },
  { id: '5', intermediaryType: 'security_audit_firm', name: '全球美元货币市场基金合约审计', client: '富通资管', status: 'active', progress: 58, startDate: '2026-05-12', tasks: 9, completedTasks: 5 },
  { id: '6', intermediaryType: 'security_audit_firm', name: '亚太投资级债券基金跨链复测', client: '环球资本', status: 'on_hold', progress: 20, startDate: '2026-05-20', tasks: 5, completedTasks: 1 },
  { id: '7', intermediaryType: 'licensed_entity', name: '绿色能源基础设施基金运营托管', client: '绿源资本', status: 'active', progress: 72, startDate: '2026-04-10', tasks: 12, completedTasks: 8 },
  { id: '8', intermediaryType: 'licensed_entity', name: '全球美元货币市场基金投资者运营', client: '富通资管', status: 'active', progress: 46, startDate: '2026-05-01', tasks: 10, completedTasks: 4 },
  { id: '9', intermediaryType: 'fund_secretary', name: '全球不动产收益基金秘书治理', client: '环球资产管理有限公司', status: 'active', progress: 78, startDate: '2026-04-20', tasks: 9, completedTasks: 7 },
  { id: '10', intermediaryType: 'fund_secretary', name: '亚太科技股权基金法定申报', client: '科创投资管理有限公司', status: 'active', progress: 54, startDate: '2026-05-08', tasks: 8, completedTasks: 4 },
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
      { label: '项目协作', href: '/intermediary/projects', icon: Briefcase },
      { label: '合约审计', href: '/intermediary/reports', icon: Shield },
      { label: '资料中心', href: '/intermediary/files', icon: FileText },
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
      { label: '秘书总览', href: '/intermediary/secretary-ops', icon: ClipboardList },
      { label: '项目全景', href: '/intermediary/projects', icon: Briefcase },
      { label: '档案中心', href: '/intermediary/files', icon: FileText },
    ],
  },
  licensed_entity: {
    name: '香港虚拟资产服务有限公司',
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
      { label: '投资者管理', href: '/intermediary/operations/investors', icon: Users },
    ],
  },
};

const INTERMEDIARY_ROLE_LINK_SLUG: Record<IntermediaryType, string> = {
  licensed_entity: 'licensed-broker',
  law_firm: 'law-firm',
  accounting_firm: 'accounting-firm',
  security_audit_firm: 'security-audit',
  fund_secretary: 'fund-secretary',
};

const ROLE_METRIC_LABELS: Record<IntermediaryType, Array<{ label: string; hint: string; icon: typeof FileText; tone: string }>> = {
  licensed_entity: [
    { label: '管理市值', hint: '覆盖当前负责项目的估算管理规模', icon: LineChart, tone: 'bg-emerald-100 text-emerald-700' },
    { label: '白名单钱包', hint: '已纳入产品准入的投资者钱包', icon: Wallet, tone: 'bg-blue-100 text-blue-700' },
    { label: '钱包待维护', hint: '待补齐或待复核的钱包任务', icon: Snowflake, tone: 'bg-amber-100 text-amber-700' },
    { label: '上线/代币化项目', hint: '处于代币化、上线申请或上线后的项目', icon: Landmark, tone: 'bg-purple-100 text-purple-700' },
  ],
  law_firm: [
    { label: '法律意见书待处理', hint: '待起草、补正或终稿提交的法律文件', icon: Scale, tone: 'bg-blue-100 text-blue-700' },
    { label: '合规审查', hint: '发行文件和销售辖区合规任务', icon: ShieldCheck, tone: 'bg-indigo-100 text-indigo-700' },
    { label: '驳回补正', hint: '需按审核意见重新提交的资料', icon: AlertCircle, tone: 'bg-red-100 text-red-700' },
    { label: '即将到期任务', hint: '7 日内需要处理的协作任务', icon: Clock, tone: 'bg-amber-100 text-amber-700' },
  ],
  accounting_firm: [
    { label: '审计报告', hint: '审计报告与底稿交付任务', icon: FileText, tone: 'bg-amber-100 text-amber-700' },
    { label: '估值复核', hint: '资产估值、NAV 与复核说明', icon: Calculator, tone: 'bg-orange-100 text-orange-700' },
    { label: '财务鉴证', hint: '财务证明和专项鉴证材料', icon: ClipboardList, tone: 'bg-blue-100 text-blue-700' },
    { label: '待补正文件', hint: '已被驳回、需重新提交的文件', icon: AlertCircle, tone: 'bg-red-100 text-red-700' },
  ],
  security_audit_firm: [
    { label: '合约审计', hint: '智能合约、白名单合约审计任务', icon: Shield, tone: 'bg-violet-100 text-violet-700' },
    { label: '漏洞复测', hint: '整改后的漏洞复测与验证', icon: ShieldCheck, tone: 'bg-purple-100 text-purple-700' },
    { label: '权限检查', hint: 'Owner/Agent 权限和部署脚本检查', icon: Landmark, tone: 'bg-blue-100 text-blue-700' },
    { label: '待复核任务', hint: '待确认或待平台反馈的技术任务', icon: Clock, tone: 'bg-amber-100 text-amber-700' },
  ],
  fund_secretary: [
    { label: 'NAV 最近更新', hint: '最近完成或待完成的 NAV 维护', icon: LineChart, tone: 'bg-cyan-100 text-cyan-700' },
    { label: '法定申报', hint: 'SCR、周年申报、监管日历事项', icon: ClipboardList, tone: 'bg-blue-100 text-blue-700' },
    { label: '会议纪要', hint: '董事会、治理会议与决议归档', icon: FileText, tone: 'bg-indigo-100 text-indigo-700' },
    { label: '分红维护', hint: '分红方案、披露和投资者同步事项', icon: Wallet, tone: 'bg-emerald-100 text-emerald-700' },
  ],
};

function withRoleParam(href: string, type: IntermediaryType) {
  const [path, query = ''] = href.split('?');
  const params = new URLSearchParams(query);
  params.set('role', INTERMEDIARY_ROLE_LINK_SLUG[type]);
  const nextQuery = params.toString();
  return nextQuery ? `${path}?${nextQuery}` : path;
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
  const ProfileIcon = currentIntermediary.icon;
  const [assignmentRefreshKey, setAssignmentRefreshKey] = useState(0);
  const dynamicAssignments = useMemo(
    () => getStoredIssuerTaskAssignments().filter((assignment) => assignment.intermediaryType === myType),
    [myType, assignmentRefreshKey],
  );
  const dynamicTasks: Task[] = dynamicAssignments.map((assignment) => ({
    id: assignment.id,
    project: `${assignment.assetName} · ${assignment.taskType}`,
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
        ? 'completed'
        : assignment.status === 'blocked'
          ? 'review'
          : assignment.status === 'in_progress'
            ? 'in_progress'
            : 'pending',
    priority: assignment.status === 'blocked' ? 'high' : assignment.status === 'assigned' ? 'medium' : 'high',
    deadline: assignment.dueDate,
    client: assignment.assignedBy,
    description: assignment.rejectReason || assignment.description,
  }));
  const tasks = isCustomIntermediary ? dynamicTasks : [...dynamicTasks, ...mockTasks.filter(task => task.intermediaryType === myType)];
  const projects = isCustomIntermediary ? [] : mockProjects.filter(project => project.intermediaryType === myType);
  const [statusFilter, setStatusFilter] = useState('all');
  const [showTaskDialog, setShowTaskDialog] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [copied, setCopied] = useState(false);
  const [reviewFeedbacks, setReviewFeedbacks] = useState<ReviewFeedback[]>([]);
  const [notifications, setNotifications] = useState(() => getIntermediaryNotifications(myType));
  const [taskOperations, setTaskOperations] = useState<TaskOperationLog[]>([]);

  useEffect(() => {
    setReviewFeedbacks(getReviewFeedbacksForAudience(myType));
    setNotifications(getIntermediaryNotifications(myType));
    setTaskOperations(getTaskOperationLogs({ intermediaryType: myType }));
  }, [myType, assignmentRefreshKey]);

  const goToTaskWorkspace = (assignment: { assetName: string; taskType: string }) => {
    const contextProject = encodeURIComponent(assignment.assetName);
    const toReports = /审计|审查|复核|评估|报告|法律|意见/.test(assignment.taskType);
    router.push(
      toReports
        ? withRoleParam(`/intermediary/reports?project=${contextProject}`, myType)
        : withRoleParam(`/intermediary/files?project=${contextProject}`, myType),
    );
  };

  const handleQuickAssignment = (
    assignment: {
      id: string;
      assetId: string;
      assetName: string;
      taskType: string;
      status: 'assigned' | 'in_progress' | 'completed' | 'blocked';
      intermediaryId: string;
      intermediaryName: string;
    },
    nextStatus: 'in_progress' | 'completed',
  ) => {
    updateIssuerTaskAssignmentById(assignment.id, { status: nextStatus });
    appendTaskOperationLog({
      assignmentId: assignment.id,
      assetId: assignment.assetId,
      assetName: assignment.assetName,
      intermediaryId: assignment.intermediaryId,
      intermediaryName: assignment.intermediaryName,
      intermediaryType: myType,
      taskType: assignment.taskType,
      operation: nextStatus === 'completed' ? 'submitted' : 'started',
      operator: currentIntermediary.contactPerson,
      detail: nextStatus === 'completed' ? '中介机构已完成任务并提交结果。' : '中介机构已开始处理任务。',
    });
    setAssignmentRefreshKey((prev) => prev + 1);
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(currentIntermediary.institutionCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const filtered = statusFilter === 'all' ? tasks : tasks.filter(t => t.status === statusFilter);
  const roleMetrics = ROLE_METRIC_LABELS[myType].map((metric, index) => {
    const baseValue =
      myType === 'licensed_entity'
        ? [projects.length > 0 ? `$${(projects.length * 128).toFixed(0)}M` : '$0M', 86 + dynamicAssignments.length * 4, tasks.filter(t => t.type === 'fundraising_wallet' && t.status !== 'completed').length, projects.filter(project => project.status === 'active').length][index]
        : myType === 'law_firm'
          ? [tasks.filter(t => t.type === 'legal_opinion' && t.status !== 'completed').length, tasks.filter(t => t.type === 'compliance').length, reviewFeedbacks.length, tasks.filter(t => t.status === 'pending' || t.status === 'in_progress').length][index]
          : myType === 'accounting_firm'
            ? [tasks.filter(t => t.type === 'audit').length, tasks.filter(t => t.type === 'valuation').length, tasks.filter(t => t.description.includes('鉴证') || t.description.includes('财务')).length || 2, reviewFeedbacks.length][index]
            : myType === 'security_audit_firm'
              ? [tasks.filter(t => t.type === 'security_audit').length, tasks.filter(t => t.description.includes('复测')).length || 1, tasks.filter(t => t.description.includes('权限')).length || 2, tasks.filter(t => t.status === 'review' || t.status === 'pending').length][index]
              : [`${new Date().toLocaleDateString('zh-CN')}`, tasks.filter(t => t.type === 'compliance').length || 2, tasks.filter(t => t.description.includes('纪要')).length || 1, tasks.filter(t => t.description.includes('分红') || t.type === 'operation').length][index];

    return {
      ...metric,
      value: baseValue,
    };
  });

  const handleResubmitFeedback = (feedback: ReviewFeedback) => {
    markReviewFeedbackResubmitted(feedback.id);
    updateIssuerTaskAssignmentsForAssetAndType(
      feedback.assetId,
      myType,
      { status: 'in_progress' },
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
          <h1 className="text-2xl font-bold text-gray-900">中介机构工作台</h1>
          <p className="mt-1 text-gray-500">新注册机构默认不带演示业务数据，请先补齐企业材料并等待管理员审核。</p>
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

        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader><CardTitle className="text-base">待办任务</CardTitle></CardHeader>
            <CardContent><p className="text-sm text-muted-foreground">当前暂无项目协作任务。发行方指派任务后会在这里展示。</p></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">项目列表</CardTitle></CardHeader>
            <CardContent><p className="text-sm text-muted-foreground">当前暂无参与中的 RWA 项目。审核生效后即可参与协作。</p></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">资料状态</CardTitle></CardHeader>
            <CardContent><p className="text-sm text-muted-foreground">企业材料、授权书、被授权人身份证提交后，会在管理后台进入审核流程。</p></CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900">中介机构工作台</h1>
          <PhaseGoalBadge>一期</PhaseGoalBadge>
        </div>
        <p className="text-gray-500 mt-1">{currentIntermediary.type}后台 · 围绕同一条 RWA 发行协作主线查看任务、交付物、审核反馈与项目进度</p>
      </div>

      {reviewFeedbacks.length > 0 && (
        <Card className="border-red-200 bg-red-50/70">
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-red-600" />
                <div>
                  <p className="font-semibold text-red-900">平台审核驳回待补正</p>
                  <p className="text-xs text-red-700">管理后台驳回的资料会出现在本机构工作台，可重新提交审核。</p>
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

      {dynamicAssignments.length > 0 && (
        <Card className="border-emerald-100 bg-emerald-50/40">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">发行方指派任务</CardTitle>
              <Badge className="bg-emerald-100 text-emerald-700">{dynamicAssignments.filter(item => item.status !== 'completed').length} 项待处理</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {dynamicAssignments.slice(0, 6).map((assignment) => (
                <div key={assignment.id} className="rounded-lg border bg-white p-3">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{assignment.assetName} · {assignment.taskType}</p>
                      <p className="mt-1 text-xs text-gray-500">
                        来源：{assignment.assignedBy} · 截止：{assignment.dueDate}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {assignment.status === 'assigned' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs"
                          onClick={() => handleQuickAssignment(assignment, 'in_progress')}
                        >
                          开始处理
                        </Button>
                      )}
                      {assignment.status !== 'completed' && (
                        <Button
                          size="sm"
                          className="h-7 bg-emerald-600 text-xs hover:bg-emerald-700"
                          onClick={() => handleQuickAssignment(assignment, 'completed')}
                        >
                          完成并提交
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs"
                        onClick={() => goToTaskWorkspace(assignment)}
                      >
                        去处理任务
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 平台机构码 - 顶部置顶展示 */}
      <Card className="relative overflow-hidden border-0 shadow-md">
        <div className={`absolute inset-0 bg-gradient-to-br ${currentIntermediary.accent}`} />
        <div className="absolute inset-0 opacity-20" style={{
          backgroundImage: 'radial-gradient(circle at 20% 30%, white 1px, transparent 1px), radial-gradient(circle at 80% 70%, white 1px, transparent 1px)',
          backgroundSize: '40px 40px'
        }} />
        <CardContent className="relative p-6">
          <div className="flex items-center justify-between gap-6 flex-wrap">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center ring-1 ring-white/30">
                <ProfileIcon className="h-7 w-7 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs uppercase tracking-widest text-emerald-50 font-medium">平台机构码</span>
                  <Badge className="bg-white/20 text-white border-0 backdrop-blur-sm">
                    <ShieldCheck className="h-3 w-3 mr-1" />已认证
                  </Badge>
                </div>
                <div className="font-mono text-3xl font-bold text-white tracking-wider">
                  {currentIntermediary.institutionCode}
                </div>
                <div className="text-xs text-emerald-50/80 mt-1">
                  {currentIntermediary.name} · {currentIntermediary.type} · 审核通过于 {currentIntermediary.approvedAt}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              {currentIntermediary.quickNav.map((item) => {
                const QuickIcon = item.icon;
                return (
                  <Button
                    key={item.label}
                    size="sm"
                    variant="outline"
                    onClick={() => router.push(withRoleParam(item.href, myType))}
                    className="bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white border-white/30"
                  >
                    <QuickIcon className="h-4 w-4 mr-1.5" /> {item.label}
                  </Button>
                );
              })}
              <Button
                size="sm"
                variant="outline"
                onClick={copyCode}
                className="bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white border-white/30"
              >
                {copied ? (
                  <><CheckCircle2 className="h-4 w-4 mr-1.5" /> 已复制</>
                ) : (
                  <><Copy className="h-4 w-4 mr-1.5" /> 复制机构码</>
                )}
              </Button>
            </div>
          </div>
          <div className="mt-4 flex items-start gap-2 text-xs text-white/80 bg-white/10 rounded-lg p-2.5 backdrop-blur-sm">
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>该机构码是您在 RWA 平台的唯一身份标识,用于资产发行项目对接、合同签署、对外协作等场景。请妥善保管并向您的客户提供此机构码以便建立合作关系。</span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <RoleTaskCenter
          role="intermediary"
          titleBadge={<PhaseGoalBadge>一期</PhaseGoalBadge>}
          transformHref={(href) => withRoleParam(href, myType)}
        />
        <DocumentCenterPanel limit={3} viewerRole="intermediary" titleBadge={<PhaseGoalBadge>一期</PhaseGoalBadge>} />
      </div>

      <Card className="border-slate-200 bg-white">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-lg">{currentIntermediary.type}首屏指标</CardTitle>
              <p className="mt-1 text-sm text-gray-500">当前工作台按中介角色展示不同业务指标，便于演示一眼区分角色职责。</p>
            </div>
            <Badge variant="outline">{INTERMEDIARY_TYPE_CONFIG[myType].label}</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {roleMetrics.map((metric) => {
              const MetricIcon = metric.icon;
              return (
                <div key={metric.label} className="rounded-xl border bg-slate-50 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{metric.label}</p>
                      <p className="mt-1 text-xs leading-5 text-gray-500">{metric.hint}</p>
                      <p className="mt-3 text-2xl font-bold text-gray-950">{metric.value}</p>
                    </div>
                    <div className={cn('rounded-lg p-2', metric.tone)}>
                      <MetricIcon className="h-5 w-5" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-amber-100 rounded-lg"><Clock className="h-5 w-5 text-amber-600" /></div>
            <div><div className="flex flex-wrap items-center gap-2"><p className="text-sm text-gray-500">待处理</p><PhaseGoalBadge>一期</PhaseGoalBadge></div><p className="text-xl font-bold">{tasks.filter(t => t.status === 'pending').length}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg"><Briefcase className="h-5 w-5 text-blue-600" /></div>
            <div><div className="flex flex-wrap items-center gap-2"><p className="text-sm text-gray-500">进行中</p><PhaseGoalBadge>一期</PhaseGoalBadge></div><p className="text-xl font-bold">{tasks.filter(t => t.status === 'in_progress').length}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-amber-100 rounded-lg"><AlertCircle className="h-5 w-5 text-amber-600" /></div>
            <div><div className="flex flex-wrap items-center gap-2"><p className="text-sm text-gray-500">审核中</p><PhaseGoalBadge>一期</PhaseGoalBadge></div><p className="text-xl font-bold">{tasks.filter(t => t.status === 'review').length}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 bg-emerald-100 rounded-lg"><CheckCircle2 className="h-5 w-5 text-emerald-600" /></div>
            <div><div className="flex flex-wrap items-center gap-2"><p className="text-sm text-gray-500">已完成</p><PhaseGoalBadge>一期</PhaseGoalBadge></div><p className="text-xl font-bold">{tasks.filter(t => t.status === 'completed').length}</p></div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-blue-100 bg-blue-50/60">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-lg">协作通知</CardTitle>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            {notifications.some((item) => !item.read) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setNotifications(markIntermediaryNotificationsRead(myType).filter((item) => item.intermediaryType === myType))}
              >
                全部标记已读
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {notifications.length > 0 ? notifications.slice(0, 4).map((item) => (
              <div key={item.id} className="rounded-lg border bg-white p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-sm text-gray-900">{item.title}</p>
                      {!item.read && <Badge className="bg-red-100 text-red-700">未读</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-gray-600">{item.message}</p>
                    <p className="mt-2 text-xs text-gray-500">{item.assetName} · {new Date(item.createdAt).toLocaleString('zh-CN', { hour12: false })}</p>
                  </div>
                  <Badge variant="outline">{item.kind === 'task' ? '任务' : '机构变更'}</Badge>
                </div>
              </div>
            )) : (
              <div className="rounded-lg border border-dashed bg-white p-4 text-sm text-gray-500">
                当前没有新的协作通知。
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="border-amber-100 bg-amber-50/50">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-lg">任务动态</CardTitle>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <Badge className="bg-amber-100 text-amber-700">{taskOperations.length} 条</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {taskOperations.length > 0 ? taskOperations.slice(0, 6).map((item) => (
              <div key={item.id} className="rounded-lg border bg-white p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-sm text-gray-900">{item.assetName} · {item.taskType}</p>
                      <Badge className={getTaskOperationBadgeClass(item.operation)}>{getTaskOperationLabel(item.operation)}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-gray-600">{item.detail}</p>
                    <p className="mt-2 text-xs text-gray-500">
                      {new Date(item.createdAt).toLocaleString('zh-CN', { hour12: false })}
                      {item.dueDate ? ` · 截止 ${item.dueDate}` : ''}
                    </p>
                  </div>
                </div>
              </div>
            )) : (
              <div className="rounded-lg border border-dashed bg-white p-4 text-sm text-gray-500">
                当前没有新的任务操作动态。
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Task List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-lg">待处理任务</CardTitle>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                <SelectItem value="pending">待处理</SelectItem>
                <SelectItem value="in_progress">进行中</SelectItem>
                <SelectItem value="review">审核中</SelectItem>
                <SelectItem value="completed">已完成</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {filtered.map(task => (
              <div key={task.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 cursor-pointer" onClick={() => { setSelectedTask(task); setShowTaskDialog(true); }}>
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${task.priority === 'high' ? 'bg-red-500' : task.priority === 'medium' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm">{task.project}</p>
                      <Badge variant="outline" className="text-xs">{typeLabel(task.type)}</Badge>
                    </div>
                    <p className="text-xs text-gray-500">{task.description} | 客户: {task.client}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge className={statusColor(task.status)}>{statusLabel(task.status)}</Badge>
                  <div className="flex items-center gap-1 text-xs text-gray-400">
                    <Calendar className="h-3 w-3" />{task.deadline}
                  </div>
                  <ArrowRight className="h-4 w-4 text-gray-300" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Project Progress */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-lg">项目进度</CardTitle>
            <PhaseGoalBadge>一期</PhaseGoalBadge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {projects.map(project => (
              <div key={project.id} className="p-3 border rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm">{project.name}</p>
                      <Badge variant="outline" className="text-xs">{project.client}</Badge>
                    </div>
                  </div>
                  <Badge className={project.status === 'active' ? 'bg-blue-100 text-blue-700' : project.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-700'}>
                    {project.status === 'active' ? '进行中' : project.status === 'completed' ? '已完成' : '暂停'}
                  </Badge>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div className="h-2 rounded-full bg-blue-500" style={{ width: `${project.progress}%` }} />
                    </div>
                  </div>
                  <span className="text-sm text-gray-600 w-12 text-right">{project.progress}%</span>
                </div>
                <div className="flex items-center gap-4 mt-2 text-xs text-gray-400">
                  <span>开始: {project.startDate}</span>
                  {project.endDate && <span>完成: {project.endDate}</span>}
                  <span>任务: {project.completedTasks}/{project.tasks}</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Task Detail Dialog */}
      <Dialog open={showTaskDialog} onOpenChange={setShowTaskDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>任务详情</DialogTitle>
          </DialogHeader>
          {selectedTask && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-gray-400">项目</p><p className="font-medium">{selectedTask.project}</p></div>
                <div><p className="text-xs text-gray-400">类型</p><p className="font-medium">{typeLabel(selectedTask.type)}</p></div>
                <div><p className="text-xs text-gray-400">客户</p><p className="font-medium">{selectedTask.client}</p></div>
                <div><p className="text-xs text-gray-400">优先级</p><p className="font-medium">{selectedTask.priority === 'high' ? '高' : selectedTask.priority === 'medium' ? '中' : '低'}</p></div>
                <div><p className="text-xs text-gray-400">截止日期</p><p className="font-medium">{selectedTask.deadline}</p></div>
                <div><p className="text-xs text-gray-400">状态</p><Badge className={statusColor(selectedTask.status)}>{statusLabel(selectedTask.status)}</Badge></div>
              </div>
              <div><p className="text-xs text-gray-400">描述</p><p>{selectedTask.description}</p></div>
              {selectedTask.status === 'review' && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                  <p className="text-xs font-semibold text-red-700">文件级驳回提示</p>
                  <p className="mt-1 text-sm text-red-800">{selectedTask.description}</p>
                  {reviewFeedbacks.find((feedback) => feedback.assetName && selectedTask.project.includes(feedback.assetName))?.fileName && (
                    <p className="mt-2 text-xs text-red-700">
                      对应文件：{reviewFeedbacks.find((feedback) => feedback.assetName && selectedTask.project.includes(feedback.assetName))?.fileName}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
