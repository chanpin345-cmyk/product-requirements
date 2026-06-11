'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Briefcase, FileText, Clock, CheckCircle2, AlertCircle,
  ArrowRight, Eye, Calendar, DollarSign, Building,
  Upload, Plus, Trash2, Download, GitBranch, ClipboardList,
  UserCheck, ShieldCheck, FolderSync
} from 'lucide-react';
import { toast } from 'sonner';
import { getIntermediaryType, useDemoMode, type IntermediaryType } from '@/contexts/demo-mode-context';
import {
  getStoredIssuerTaskAssignments,
  updateIssuerTaskAssignmentById,
  updateIssuerTaskAssignmentsForAssetAndType,
} from '@/lib/intermediary-task-assignments';
import { getStoredProducts, type Product } from '@/lib/product-utils';
import { getRwaWorkflowState, getWorkflowBadgeLabel, getWorkflowStepSummary, useRwaWorkflowStateSignal } from '@/lib/rwa-workflow-state';
import { buildRwaAssetView, getRwaDocumentGroup, getRwaDocumentPreviewSummary, RWA_DOCUMENT_GROUP_META, type RwaDocumentView } from '@/lib/rwa-asset-view';
import { INTERMEDIARY_UPLOAD_HELPER_TEXT } from '@/lib/intermediary-upload-rules';
import { cn } from '@/lib/utils';
import { useIntermediaryProjectContext } from '@/hooks/use-intermediary-project-context';
import Link from 'next/link';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';

type TaskStatus = 'done' | 'in_progress' | 'pending' | 'blocked';
type AssignmentMode = 'issuer_commission' | 'admin_review' | 'system_rule' | 'system_schedule';

interface ProjectTask {
  name: string;
  status: TaskStatus;
  assignedBy?: string;
  assignmentMode?: AssignmentMode;
  sourceNode?: string;
  sourceRecord?: string;
  trigger?: string;
  dueDate?: string;
  actionLabel?: string;
}

interface ProjectTimelineStep {
  id: string;
  title: string;
  description: string;
  date: string;
  status: 'completed' | 'current' | 'upcoming';
  assignee?: string;
  comment?: string;
}

interface Project {
  id: string;
  name: string;
  intermediaryType: IntermediaryType;
  issuerName: string;
  rwaAsset: string;
  status: 'in_progress' | 'completed' | 'under_review' | 'on_hold';
  startDate: string;
  deadline: string;
  progress: number;
  tasks: ProjectTask[];
  fee: number;
  feeStatus: 'paid' | 'pending' | 'partial';
  description: string;
  deliverables: string[];
  timeline: ProjectTimelineStep[];
}

type ProjectDocumentGroupKey = 'issuer' | 'law_firm' | 'accounting_firm' | 'licensed_entity' | 'security_audit_firm' | 'fund_secretary' | 'other';

interface ProjectDocumentRecord {
  id: string;
  name: string;
  type: RwaDocumentView['type'];
  typeLabel: string;
  source: string;
  status: RwaDocumentView['status'];
  updatedAt: string;
  description: string;
  downloadUrl: string;
  isLatest: boolean;
  history: RwaDocumentView['history'];
}

const ROLE_ASSIGNMENT_RULES: Record<IntermediaryType, {
  roleLabel: string;
  primaryAssigner: string;
  assignmentMethod: string;
  sourceFlow: string;
  acceptance: string;
  reviewBy: string;
}> = {
  law_firm: {
    roleLabel: '律师事务所',
    primaryAssigner: '发行方发起委托，平台管理员确认服务范围',
    assignmentMethod: '发行申请中选择律师事务所，签署服务委托后生成法律任务',
    sourceFlow: '资产发行申请 / 法律合规审查节点',
    acceptance: '律师事务所确认接单并上传法律意见书',
    reviewBy: '发行方确认后进入管理后台资产审核',
  },
  accounting_firm: {
    roleLabel: '会计师事务所',
    primaryAssigner: '发行方发起委托，平台管理员按资产审核要求补充分配',
    assignmentMethod: '发行申请中配置审计服务，系统按审计清单拆分任务',
    sourceFlow: '资产发行申请 / 审计与估值复核节点',
    acceptance: '会计师事务所确认底稿、审计报告和管理建议书',
    reviewBy: '发行方确认后进入管理后台资料逐项审核',
  },
  security_audit_firm: {
    roleLabel: '技术审计机构',
    primaryAssigner: '发行方发起合约审计委托，平台上线前强制校验',
    assignmentMethod: '合约部署前由系统生成安全审计与复测任务',
    sourceFlow: '代币化配置 / 智能合约上线前审计节点',
    acceptance: '技术审计机构提交审计报告和漏洞复测确认书',
    reviewBy: '平台管理员审核后资产才可进入上线流程',
  },
  licensed_entity: {
    roleLabel: '持牌券商',
    primaryAssigner: '平台指定持牌券商，发行方确认运营授权',
    assignmentMethod: '资产上线后由系统按投资者行为、风控规则和运营日历自动生成任务',
    sourceFlow: '资产运营 / 白名单 / AML / 投资者沟通节点',
    acceptance: '持牌券商处理白名单、额度复核、公告和运营报告',
    reviewBy: '关键动作同步管理后台审计日志，必要时由管理员复核',
  },
  fund_secretary: {
    roleLabel: '基金秘书',
    primaryAssigner: '发行方指定基金秘书，平台按治理与披露节点同步任务',
    assignmentMethod: '资产发行或持续运营阶段指定基金秘书后，系统按法定申报、会议归档、NAV维护拆分任务',
    sourceFlow: '基金治理 / 法定申报 / NAV披露节点',
    acceptance: '基金秘书归档会议文件、维护 NAV / 年化收益并跟进合规申报',
    reviewBy: '发行方与管理后台共同查看维护结果，投资者侧仅读取披露内容',
  },
};

const ASSIGNMENT_MODE_META: Record<AssignmentMode, { label: string; className: string }> = {
  issuer_commission: { label: '发行方委托', className: 'bg-blue-100 text-blue-700' },
  admin_review: { label: '平台审核分配', className: 'bg-indigo-100 text-indigo-700' },
  system_rule: { label: '系统规则触发', className: 'bg-emerald-100 text-emerald-700' },
  system_schedule: { label: '系统周期生成', className: 'bg-amber-100 text-amber-700' },
};

const MOCK_PROJECTS: Project[] = [
  {
    id: 'p1',
    name: '全球美元货币市场基金法律意见书',
    intermediaryType: 'law_firm',
    issuerName: '环球资产管理有限公司',
    rwaAsset: '全球美元货币市场基金',
    status: 'in_progress',
    startDate: '2025-10-15',
    deadline: '2026-02-28',
    progress: 65,
    tasks: [
      { name: '收集发行方资料', status: 'done', assignedBy: '环球资产管理有限公司', assignmentMode: 'issuer_commission', sourceNode: '发行方提交资产发行申请', sourceRecord: 'APP-MMF-20251015', trigger: '发行方选择律师事务所并确认服务范围', dueDate: '2025-10-25', actionLabel: '查看发行方资料' },
      { name: '审阅招股说明书', status: 'done', assignedBy: '环球资产管理有限公司', assignmentMode: 'issuer_commission', sourceNode: '产品文件上传', sourceRecord: 'DOC-MMF-PROSPECTUS-V1', trigger: '发行方上传产品说明书后自动进入法律审阅', dueDate: '2025-11-05', actionLabel: '查看产品文件' },
      { name: '合规性审查', status: 'in_progress', assignedBy: '平台管理后台', assignmentMode: 'admin_review', sourceNode: '管理后台资产审核', sourceRecord: 'REV-MMF-LEGAL-002', trigger: '管理员要求补充 SFC 许可与投资者保护条款核查', dueDate: '2026-01-18', actionLabel: '继续审查' },
      { name: '起草法律意见书', status: 'pending', assignedBy: '系统流程引擎', assignmentMode: 'system_rule', sourceNode: '法律审查通过后置任务', sourceRecord: 'WF-LEGAL-OPINION', trigger: '合规性审查完成后自动生成', dueDate: '2026-01-28', actionLabel: '开始起草' },
      { name: '内部审核', status: 'pending', assignedBy: '金杜律师事务所', assignmentMode: 'issuer_commission', sourceNode: '律所内部质控流程', sourceRecord: 'QC-LEGAL-001', trigger: '法律意见书初稿生成后进入内部复核', dueDate: '2026-02-10', actionLabel: '发起内部审核' },
      { name: '提交终稿', status: 'pending', assignedBy: '平台管理后台', assignmentMode: 'admin_review', sourceNode: '资产上线前资料完整性检查', sourceRecord: 'REV-MMF-LAUNCH-001', trigger: '管理员要求上线前提交最终法律意见书', dueDate: '2026-02-25', actionLabel: '提交终稿' },
    ],
    fee: 150000,
    feeStatus: 'partial',
    description: '为全球美元货币市场基金的RWA代币化发行提供法律合规意见书，涵盖SFC许可、代币架构合规、投资者保护条款等。',
    deliverables: ['法律意见书初稿', '合规审查报告', '最终法律意见书'],
    timeline: [
      { id: 'p1_t1', title: '接受委托', description: '发行方确认律师事务所并签署服务委托。', date: '2025-10-15', status: 'completed', assignee: '陈律师' },
      { id: 'p1_t2', title: '审阅发行资料', description: '审阅产品说明书、销售限制与投资者保护条款。', date: '2025-11-05', status: 'completed', assignee: '刘律师' },
      { id: 'p1_t3', title: '补充合规核查', description: '根据管理后台意见补充 SFC 许可与适当性条款。', date: '2026-01-18', status: 'current', assignee: '陈律师', comment: '当前等待发行方补充部分附件。' },
      { id: 'p1_t4', title: '出具终稿', description: '完成内部复核并提交最终法律意见书。', date: '2026-02-25', status: 'upcoming' },
    ],
  },
  {
    id: 'p2',
    name: '亚太投资级债券基金审计',
    intermediaryType: 'accounting_firm',
    issuerName: '亚太资本控股有限公司',
    rwaAsset: '亚太投资级债券基金',
    status: 'under_review',
    startDate: '2025-11-01',
    deadline: '2026-03-15',
    progress: 85,
    tasks: [
      { name: '获取财务数据', status: 'done', assignedBy: '亚太资本控股有限公司', assignmentMode: 'issuer_commission', sourceNode: '发行方提交审计委托', sourceRecord: 'AUD-AP-20251101', trigger: '发行方授权会计事务所读取底层资产财务包', dueDate: '2025-11-10', actionLabel: '查看财务数据' },
      { name: '执行审计程序', status: 'done', assignedBy: '系统审计清单', assignmentMode: 'system_rule', sourceNode: '审计工作底稿模板', sourceRecord: 'TPL-AUDIT-BOND-001', trigger: '系统按债券基金审计模板拆分审计程序', dueDate: '2025-12-15', actionLabel: '查看审计程序' },
      { name: '编制审计工作底稿', status: 'done', assignedBy: '德勤会计师事务所', assignmentMode: 'issuer_commission', sourceNode: '审计执行流程', sourceRecord: 'WP-AP-20251220', trigger: '审计程序完成后进入底稿编制', dueDate: '2026-01-10', actionLabel: '查看底稿' },
      { name: '复核审计发现', status: 'done', assignedBy: '平台管理后台', assignmentMode: 'admin_review', sourceNode: '管理后台资料审核', sourceRecord: 'REV-AP-AUDIT-004', trigger: '管理员要求标注估值差异说明', dueDate: '2026-01-25', actionLabel: '查看审核意见' },
      { name: '等待客户确认', status: 'in_progress', assignedBy: '亚太资本控股有限公司', assignmentMode: 'issuer_commission', sourceNode: '发行方确认审计发现', sourceRecord: 'CONF-AP-ISSUER-001', trigger: '会计师提交审计发现后等待发行方确认', dueDate: '2026-02-15', actionLabel: '查看确认状态' },
      { name: '出具审计报告', status: 'pending', assignedBy: '系统流程引擎', assignmentMode: 'system_rule', sourceNode: '审计报告交付节点', sourceRecord: 'WF-AUDIT-FINAL', trigger: '客户确认审计发现后自动开放报告终稿提交', dueDate: '2026-03-10', actionLabel: '出具报告' },
    ],
    fee: 280000,
    feeStatus: 'pending',
    description: '对亚太投资级债券基金的底层资产组合进行独立审计，确认资产真实性、估值合理性及信息披露完整性。',
    deliverables: ['审计工作底稿', '管理建议书', '审计报告'],
    timeline: [
      { id: 'p2_t1', title: '获取财务数据', description: '读取底层资产财务包并完成字段校验。', date: '2025-11-10', status: 'completed', assignee: '陈总监' },
      { id: 'p2_t2', title: '执行审计程序', description: '按债券基金审计模板执行取样与核对。', date: '2025-12-15', status: 'completed', assignee: '王审计师' },
      { id: 'p2_t3', title: '发行方确认差异', description: '等待发行方确认审计发现与估值差异说明。', date: '2026-02-15', status: 'current', assignee: '李审计师', comment: '差异说明已提交，待发行方确认。' },
      { id: 'p2_t4', title: '出具审计报告', description: '完成确认后生成终稿并提交平台审核。', date: '2026-03-10', status: 'upcoming' },
    ],
  },
  {
    id: 'p3',
    name: '绿色能源基础设施基金合约安全审计',
    intermediaryType: 'security_audit_firm',
    issuerName: '绿能资本集团',
    rwaAsset: '绿色能源基础设施基金',
    status: 'completed',
    startDate: '2025-06-01',
    deadline: '2025-12-31',
    progress: 100,
    tasks: [
      { name: '现场尽职调查', status: 'done', assignedBy: '绿能资本集团', assignmentMode: 'issuer_commission', sourceNode: '发行方合约审计委托', sourceRecord: 'SEC-GEIF-20250601', trigger: '发行方提交合约与业务流程说明', dueDate: '2025-07-01', actionLabel: '查看审计资料' },
      { name: '资产估值模型构建', status: 'done', assignedBy: '系统审计模板', assignmentMode: 'system_rule', sourceNode: '合约审计检查清单', sourceRecord: 'TPL-SEC-RWA-001', trigger: '系统按 RWA 合约类型生成检查点', dueDate: '2025-08-15', actionLabel: '查看检查点' },
      { name: '现金流预测分析', status: 'done', assignedBy: '平台管理后台', assignmentMode: 'admin_review', sourceNode: '上线前风险复核', sourceRecord: 'REV-GEIF-SEC-002', trigger: '管理员要求复核分红合约现金流参数', dueDate: '2025-10-05', actionLabel: '查看复核要求' },
      { name: '风险评估报告', status: 'done', assignedBy: '技术审计机构', assignmentMode: 'issuer_commission', sourceNode: '审计报告内部生成', sourceRecord: 'SEC-RISK-GEIF-001', trigger: '漏洞检查完成后生成风险评估报告', dueDate: '2025-11-20', actionLabel: '查看报告' },
      { name: '出具评估报告', status: 'done', assignedBy: '平台管理后台', assignmentMode: 'admin_review', sourceNode: '投资者门户上线审核', sourceRecord: 'REV-GEIF-LAUNCH-003', trigger: '平台上线审核要求提交最终审计报告', dueDate: '2025-12-20', actionLabel: '查看终稿' },
    ],
    fee: 350000,
    feeStatus: 'paid',
    description: '对绿色能源基础设施基金的申购、白名单和分红合约进行安全审计，覆盖权限、重入、升级与密钥管理。',
    deliverables: ['智能合约审计报告', '漏洞复测确认书', '权限审计清单'],
    timeline: [
      { id: 'p3_t1', title: '现场尽调', description: '完成合约与业务流程梳理。', date: '2025-07-01', status: 'completed', assignee: '刘工程师' },
      { id: 'p3_t2', title: '漏洞复测', description: '对修复项进行回归复测。', date: '2025-10-05', status: 'completed', assignee: '周工程师' },
      { id: 'p3_t3', title: '提交终稿', description: '向管理后台提交最终审计报告。', date: '2025-12-20', status: 'completed', assignee: '刘工程师', comment: '已通过平台上线前检查。' },
    ],
  },
  {
    id: 'p4',
    name: '科技创新股权基金合规审查',
    intermediaryType: 'law_firm',
    issuerName: '科创投资管理有限公司',
    rwaAsset: '科技创新股权基金',
    status: 'on_hold',
    startDate: '2025-12-01',
    deadline: '2026-04-30',
    progress: 30,
    tasks: [
      { name: '收集公司注册文件', status: 'done', assignedBy: '科创投资管理有限公司', assignmentMode: 'issuer_commission', sourceNode: '发行方补充主体资料', sourceRecord: 'APP-TECH-20251201', trigger: '发行方发起股权类资产合规审查委托', dueDate: '2025-12-12', actionLabel: '查看注册文件' },
      { name: '审阅股权结构', status: 'in_progress', assignedBy: '平台管理后台', assignmentMode: 'admin_review', sourceNode: '股权穿透审核', sourceRecord: 'REV-TECH-EQUITY-002', trigger: '管理员要求核验持股结构与UBO穿透', dueDate: '2026-01-20', actionLabel: '继续审阅' },
      { name: '知识产权尽调', status: 'blocked', assignedBy: '系统流程引擎', assignmentMode: 'system_rule', sourceNode: '股权资产尽调清单', sourceRecord: 'DD-IP-TECH-001', trigger: '系统识别股权类资产需补充知识产权尽调', dueDate: '2026-02-05', actionLabel: '查看阻塞原因' },
      { name: '合规性审查', status: 'pending', assignedBy: '平台管理后台', assignmentMode: 'admin_review', sourceNode: '资产审核补正项', sourceRecord: 'REV-TECH-COMPLIANCE-003', trigger: '知识产权尽调完成后继续合规审查', dueDate: '2026-03-01', actionLabel: '开始审查' },
      { name: '出具审查报告', status: 'pending', assignedBy: '科创投资管理有限公司', assignmentMode: 'issuer_commission', sourceNode: '发行方交付物确认', sourceRecord: 'DEL-TECH-LEGAL-001', trigger: '合规审查完成后提交审查报告', dueDate: '2026-04-20', actionLabel: '出具报告' },
    ],
    fee: 200000,
    feeStatus: 'pending',
    description: '对科技创新股权基金进行合规审查，重点关注股权投资标的的知识产权合规性和数据安全合规性。项目因客户补充资料暂缓。',
    deliverables: ['合规审查报告', '知识产权尽调报告'],
    timeline: [
      { id: 'p4_t1', title: '收集注册文件', description: '收集并校验发行方主体注册信息。', date: '2025-12-12', status: 'completed', assignee: '陈律师' },
      { id: 'p4_t2', title: '知识产权尽调', description: '待发行方补充知识产权尽调资料。', date: '2026-02-05', status: 'current', assignee: '刘律师', comment: '当前因客户补件暂停。' },
      { id: 'p4_t3', title: '继续合规审查', description: '补件齐备后恢复合规审查并形成报告。', date: '2026-03-01', status: 'upcoming' },
    ],
  },
  {
    id: 'p5',
    name: '标普500指数ETF年度审计',
    intermediaryType: 'accounting_firm',
    issuerName: '环球资产管理有限公司',
    rwaAsset: '标普500指数ETF',
    status: 'in_progress',
    startDate: '2026-01-10',
    deadline: '2026-05-15',
    progress: 40,
    tasks: [
      { name: '获取ETF持仓数据', status: 'done', assignedBy: '环球资产管理有限公司', assignmentMode: 'issuer_commission', sourceNode: '年度审计委托', sourceRecord: 'AUD-SP500-20260110', trigger: '发行方上传ETF持仓与净值数据包', dueDate: '2026-01-18', actionLabel: '查看持仓数据' },
      { name: 'NAV计算验证', status: 'in_progress', assignedBy: '系统审计模板', assignmentMode: 'system_rule', sourceNode: 'NAV复核检查清单', sourceRecord: 'TPL-NAV-ETF-001', trigger: '系统按ETF类型生成NAV复核任务', dueDate: '2026-02-12', actionLabel: '继续验证' },
      { name: '跟踪误差分析', status: 'pending', assignedBy: '平台管理后台', assignmentMode: 'admin_review', sourceNode: '监管披露检查', sourceRecord: 'REV-SP500-DISC-002', trigger: '管理员要求补充指数跟踪误差分析', dueDate: '2026-03-10', actionLabel: '开始分析' },
      { name: '费用合理性审查', status: 'pending', assignedBy: '环球资产管理有限公司', assignmentMode: 'issuer_commission', sourceNode: '发行方费用结构复核', sourceRecord: 'FEE-SP500-001', trigger: '发行方提交管理费与托管费结构', dueDate: '2026-04-01', actionLabel: '开始审查' },
      { name: '出具审计报告', status: 'pending', assignedBy: '系统流程引擎', assignmentMode: 'system_rule', sourceNode: '年度审计终稿节点', sourceRecord: 'WF-ETF-AUDIT-FINAL', trigger: '全部审计子任务完成后开放终稿提交', dueDate: '2026-05-10', actionLabel: '出具报告' },
    ],
    fee: 220000,
    feeStatus: 'partial',
    description: '对标普500指数ETF的年度财务报表进行审计，验证NAV计算准确性、跟踪误差和费用结构。',
    deliverables: ['ETF审计报告', 'NAV验证报告', '跟踪误差分析报告'],
    timeline: [
      { id: 'p5_t1', title: '获取持仓数据', description: '获取 ETF 持仓与估值数据包。', date: '2026-01-18', status: 'completed', assignee: '陈总监' },
      { id: 'p5_t2', title: 'NAV 复核', description: '核验 NAV 计算与跟踪误差分析。', date: '2026-02-12', status: 'current', assignee: '孙审计师' },
      { id: 'p5_t3', title: '出具审计报告', description: '完成复核后提交年度终稿。', date: '2026-05-10', status: 'upcoming' },
    ],
  },
  {
    id: 'p6',
    name: '全球美元货币市场基金运营接管',
    intermediaryType: 'licensed_entity',
    issuerName: '环球资产管理有限公司',
    rwaAsset: '全球美元货币市场基金',
    status: 'in_progress',
    startDate: '2026-02-01',
    deadline: '2026-07-31',
    progress: 58,
    tasks: [
      { name: '同步投资者白名单', status: 'done', assignedBy: '系统白名单服务', assignmentMode: 'system_rule', sourceNode: '投资者认购审核通过', sourceRecord: 'WL-MMF-20260218-001', trigger: '投资者完成KYC/认购签署后自动加入待同步队列', dueDate: '2026-02-18', actionLabel: '查看白名单批次' },
      { name: '复核大额交易额度', status: 'in_progress', assignedBy: '系统风控引擎', assignmentMode: 'system_rule', sourceNode: '大额认购风控规则', sourceRecord: 'RISK-MMF-LARGE-003', trigger: '单笔认购超过发行方配置阈值，要求持牌券商复核', dueDate: '2026-05-31', actionLabel: '进入额度复核' },
      { name: '发布月度运营公告', status: 'pending', assignedBy: '运营日历', assignmentMode: 'system_schedule', sourceNode: '月度投资者沟通计划', sourceRecord: 'OPS-MMF-202606', trigger: '每月运营披露日自动生成公告任务', dueDate: '2026-06-05', actionLabel: '发布公告' },
      { name: '生成 AML 运营报告', status: 'pending', assignedBy: 'AML监控引擎', assignmentMode: 'system_schedule', sourceNode: '月度AML/交易监控归档', sourceRecord: 'AML-MMF-202606', trigger: '系统汇总当月交易监控与异常筛查结果', dueDate: '2026-06-07', actionLabel: '生成报告' },
    ],
    fee: 420000,
    feeStatus: 'partial',
    description: '持牌券商接管基金运营事项，包括投资者白名单、额度复核、公告沟通和运营报告。',
    deliverables: ['运营月报', '投资者结构报告', 'AML合规报告'],
    timeline: [
      { id: 'p6_t1', title: '同步白名单', description: '认购审核通过后同步投资者白名单。', date: '2026-02-18', status: 'completed', assignee: '张明' },
      { id: 'p6_t2', title: '复核大额交易', description: '对超阈值认购进行持牌券商人工复核。', date: '2026-05-31', status: 'current', assignee: '李运营' },
      { id: 'p6_t3', title: '生成运营报告', description: '生成 AML 运营月报并同步管理后台。', date: '2026-06-07', status: 'upcoming' },
    ],
  },
];

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  in_progress: { label: '进行中', color: 'bg-blue-100 text-blue-700' },
  completed: { label: '已完成', color: 'bg-emerald-100 text-emerald-700' },
  under_review: { label: '审核中', color: 'bg-amber-100 text-amber-700' },
  on_hold: { label: '暂缓', color: 'bg-gray-100 text-gray-700' },
};

const TASK_STATUS_MAP: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  done: { label: '已完成', color: 'text-emerald-600', icon: <CheckCircle2 className="h-4 w-4" /> },
  in_progress: { label: '进行中', color: 'text-blue-600', icon: <Clock className="h-4 w-4" /> },
  pending: { label: '待处理', color: 'text-gray-400', icon: <div className="h-4 w-4 rounded-full border-2 border-gray-300" /> },
  blocked: { label: '阻塞', color: 'text-red-500', icon: <AlertCircle className="h-4 w-4" /> },
};

const INTERMEDIARY_GROUP_BY_ROLE: Record<IntermediaryType, ProjectDocumentGroupKey> = {
  law_firm: 'law_firm',
  accounting_firm: 'accounting_firm',
  security_audit_firm: 'security_audit_firm',
  licensed_entity: 'licensed_entity',
  fund_secretary: 'fund_secretary',
};

function createFallbackProjectDocument(
  id: string,
  name: string,
  source: string,
  type: ProjectDocumentRecord['type'],
  typeLabel: string,
  updatedAt: string,
  status: ProjectDocumentRecord['status'],
  description: string,
): ProjectDocumentRecord {
  const previousStatus: ProjectDocumentRecord['status'] = status === 'approved' ? 'pending' : status;
  return {
    id,
    name,
    type,
    typeLabel,
    source,
    status,
    updatedAt,
    description,
    downloadUrl: '#',
    isLatest: true,
    history: [
      {
        version: 'v1.0',
        updatedAt: '2026-02-08',
        status: previousStatus,
        summary: `初版${typeLabel}提交。`,
        isLatest: false,
      },
      {
        version: 'v2.0',
        updatedAt,
        status,
        summary: `当前${typeLabel}版本。`,
        isLatest: true,
      },
    ],
  };
}

function buildProjectDocuments(project: Project, product: Product | undefined): ProjectDocumentRecord[] {
  if (product) {
    const assetView = buildRwaAssetView(product);
    return assetView.documents.map((document) => ({
      id: document.id,
      name: document.name,
      type: document.type,
      typeLabel: document.typeLabel,
      source: document.source,
      status: document.status,
      updatedAt: document.updatedAt,
      description: document.description,
      downloadUrl: document.downloadUrl,
      isLatest: document.isLatest,
      history: document.history,
    }));
  }

  const fallbackStatus: ProjectDocumentRecord['status'] =
    project.status === 'completed' ? 'approved' : project.status === 'on_hold' ? 'rejected' : 'pending';

  return [
    createFallbackProjectDocument(`${project.id}_issuer_application`, `${project.rwaAsset}_发行申请.pdf`, project.issuerName, 'application', '发行申请', project.startDate, fallbackStatus, '发行方提交的资产申请与基础发行条款。'),
    createFallbackProjectDocument(`${project.id}_issuer_product`, `${project.rwaAsset}_产品说明书.pdf`, project.issuerName, 'product', '产品披露', project.deadline, fallbackStatus, '底层资产范围、收益分配与风险揭示。'),
    createFallbackProjectDocument(`${project.id}_intermediary_delivery`, `${project.rwaAsset}_${project.deliverables[0] || '交付资料'}.pdf`, ROLE_ASSIGNMENT_RULES[project.intermediaryType].roleLabel, project.intermediaryType === 'law_firm' ? 'legal' : project.intermediaryType === 'accounting_firm' ? 'audit' : project.intermediaryType === 'security_audit_firm' ? 'security' : 'operations', project.deliverables[0] || '交付资料', project.deadline, fallbackStatus, '当前中介机构交付的最新资料版本。'),
    ...(project.intermediaryType === 'fund_secretary'
      ? [
          createFallbackProjectDocument(`${project.id}_secretary_minutes`, `${project.rwaAsset}_董事会纪要.pdf`, '基金秘书', 'operations', '会议纪要', project.deadline, fallbackStatus, '基金秘书归档的董事会/投决会纪要。'),
          createFallbackProjectDocument(`${project.id}_secretary_nav`, `${project.rwaAsset}_NAV维护记录.pdf`, '基金秘书', 'nav_report', 'NAV维护记录', project.deadline, fallbackStatus, '基金秘书维护的 NAV 与年化收益披露记录。'),
          createFallbackProjectDocument(`${project.id}_secretary_filing`, `${project.rwaAsset}_法定申报计划.pdf`, '基金秘书', 'operations', '法定申报', project.deadline, fallbackStatus, '基金秘书维护的 NAR1 / BR / SCR 等法定申报计划。'),
        ]
      : []),
  ];
}

function deriveSecretaryProjectStatus(status: Product['status']): Project['status'] {
  if (status === 'approved') return 'completed';
  if (status === 'rejected' || status === 'suspended') return 'on_hold';
  return 'in_progress';
}

function buildFundSecretaryProjects(products: Product[], assignments: ReturnType<typeof getStoredIssuerTaskAssignments>): Project[] {
  const secretaryAssignments = assignments.filter((item) => item.intermediaryType === 'fund_secretary');
  const groupedByAsset = new Map<string, typeof secretaryAssignments>();
  secretaryAssignments.forEach((assignment) => {
    const current = groupedByAsset.get(assignment.assetId) || [];
    current.push(assignment);
    groupedByAsset.set(assignment.assetId, current);
  });

  return Array.from(groupedByAsset.entries()).map(([assetId, assetAssignments]) => {
    const product = products.find((item) => item.id === assetId);
    const primary = assetAssignments[0];
    const completedCount = assetAssignments.filter((item) => item.status === 'completed').length;
    const inProgressCount = assetAssignments.filter((item) => item.status === 'in_progress').length;
    const blockedCount = assetAssignments.filter((item) => item.status === 'blocked').length;
    const progress = assetAssignments.length > 0
      ? Math.round(((completedCount * 100) + (inProgressCount * 55) + (blockedCount * 30)) / assetAssignments.length)
      : 0;

    const timeline: ProjectTimelineStep[] = [
      {
        id: `${assetId}_secretary_timeline_1`,
        title: '发行方指定基金秘书',
        description: `发行方已将基金秘书纳入 ${primary.assetName} 的发行与持续运营协作链路。`,
        date: '2026-05-30',
        status: 'completed',
        assignee: primary.intermediaryName,
      },
      {
        id: `${assetId}_secretary_timeline_2`,
        title: '治理 / 申报 / NAV 任务执行',
        description: '围绕法定申报、会议归档、NAV/年化收益披露等节点持续处理。 ',
        date: primary.dueDate,
        status: completedCount === assetAssignments.length ? 'completed' : inProgressCount > 0 || blockedCount > 0 ? 'current' : 'upcoming',
        assignee: primary.intermediaryName,
        comment: blockedCount > 0 ? '存在待补正资料，请优先处理被驳回节点。' : undefined,
      },
      {
        id: `${assetId}_secretary_timeline_3`,
        title: '维护结果同步发行方 / 管理后台',
        description: '基金秘书维护结果回写到发行方后台与管理后台，投资者侧仅读取披露结果。', 
        date: primary.dueDate,
        status: completedCount === assetAssignments.length ? 'completed' : 'upcoming',
      },
    ];

    return {
      id: `secretary_asset_${assetId}`,
      name: `${primary.assetName} 基金秘书项目全景`,
      intermediaryType: 'fund_secretary',
      issuerName: product?.issuerName || primary.assignedBy,
      rwaAsset: primary.assetName,
      status: product ? deriveSecretaryProjectStatus(product.status) : 'in_progress',
      startDate: product?.createdAt?.slice(0, 10) || '2026-05-30',
      deadline: assetAssignments.map((item) => item.dueDate).sort().slice(-1)[0] || '2026-06-30',
      progress: Math.max(progress, 20),
      tasks: assetAssignments.map((assignment) => ({
        name: assignment.taskType,
        status:
          assignment.status === 'completed'
            ? 'done'
            : assignment.status === 'blocked'
              ? 'blocked'
              : assignment.status === 'in_progress'
                ? 'in_progress'
                : 'pending',
        assignedBy: assignment.assignedBy,
        assignmentMode: 'issuer_commission',
        sourceNode: assignment.sourceNode,
        sourceRecord: assignment.sourceRecord,
        trigger: `${assignment.assetLifecycleStatus}阶段由发行方发起的基金治理协作任务`,
        dueDate: assignment.dueDate,
        actionLabel: '查看项目全景',
      })),
      fee: 180000,
      feeStatus: 'pending',
      description: product
        ? `${product.name} 的基金秘书项目总览。基金秘书可查看发行方与各参与方资料、投资者摘要、法定申报事项，并维护 NAV / 年化收益披露。`
        : `${primary.assetName} 的基金秘书项目总览。`,
      deliverables: Array.from(new Set(assetAssignments.flatMap((assignment) => assignment.deliverables))),
      timeline,
    };
  });
}

const DEMO_PROJECT_FILES: Record<string, Array<{id: string; name: string; type: string; size: string; uploadedAt: string; category: string}>> = {
  p1: [
    { id: 'f1', name: '法律意见书_v2.1.pdf', type: 'PDF', size: '2.3 MB', uploadedAt: '2025-12-15', category: '法律意见书' },
    { id: 'f2', name: '合规审查报告_初稿.pdf', type: 'PDF', size: '1.8 MB', uploadedAt: '2025-12-20', category: '合规审查' },
  ],
  p2: [
    { id: 'f3', name: '审计报告_Q3_2025.pdf', type: 'PDF', size: '3.1 MB', uploadedAt: '2025-11-28', category: '审计报告' },
  ],
  p3: [
    { id: 'f4', name: '智能合约审计报告.pdf', type: 'PDF', size: '4.5 MB', uploadedAt: '2025-12-10', category: '技术审计' },
    { id: 'f5', name: '安全漏洞修复确认书.pdf', type: 'PDF', size: '0.8 MB', uploadedAt: '2025-12-18', category: '安全审计' },
  ],
};

function withDemoFallbackProjects(
  roleProjects: Project[],
  myType: IntermediaryType,
  assignmentRule: { roleLabel: string; sourceFlow: string; primaryAssigner: string; acceptance: string; reviewBy: string; assignmentMethod: string },
): Project[] {
  if (roleProjects.length > 0) return roleProjects;
  const today = new Date().toISOString().slice(0, 10);
  const demoBase = MOCK_PROJECTS.find((project) => project.intermediaryType === myType);
  if (demoBase) return [demoBase];
  const typeLabel = assignmentRule.roleLabel;
  return [
    {
      id: `demo_${myType}_001`,
      name: `${typeLabel}示例项目`,
      intermediaryType: myType,
      issuerName: '星海资本管理有限公司',
      rwaAsset: '全球美元货币市场基金',
      status: 'in_progress',
      startDate: today,
      deadline: today,
      progress: 35,
      tasks: [
        {
          name: '资料接收与任务确认',
          status: 'in_progress',
          assignedBy: '发行方项目经理',
          assignmentMode: 'issuer_commission',
          sourceNode: assignmentRule.sourceFlow,
          sourceRecord: `DEMO-${myType}-001`,
          trigger: assignmentRule.assignmentMethod,
          dueDate: today,
          actionLabel: '处理任务',
        },
        {
          name: '交付物准备',
          status: 'pending',
          assignedBy: '系统流程引擎',
          assignmentMode: 'system_rule',
          sourceNode: '交付节点',
          sourceRecord: `DEMO-${myType}-002`,
          trigger: assignmentRule.acceptance,
          dueDate: today,
          actionLabel: '继续处理',
        },
      ],
      fee: 120000,
      feeStatus: 'pending',
      description: `演示用 ${typeLabel}项目，确保工作台和详情页始终有可展示的数据。`,
      deliverables: ['交付资料包', '审核说明'],
      timeline: [
        { id: `demo_${myType}_t1`, title: '任务下发', description: assignmentRule.primaryAssigner, date: today, status: 'completed' },
        { id: `demo_${myType}_t2`, title: '处理中', description: assignmentRule.acceptance, date: today, status: 'current' },
        { id: `demo_${myType}_t3`, title: '审核流转', description: assignmentRule.reviewBy, date: today, status: 'upcoming' },
      ],
    },
  ];
}

function normalizeProjectKeyword(value: string) {
  return value.replace(/[\s·•_\-/()（）]/g, '').toLowerCase();
}

function isProjectContextMatch(project: Project, context: string) {
  if (context === 'all') return true;
  const contextKey = normalizeProjectKeyword(context);
  const assetKey = normalizeProjectKeyword(project.rwaAsset);
  const nameKey = normalizeProjectKeyword(project.name);
  return (
    assetKey === contextKey ||
    nameKey === contextKey ||
    assetKey.includes(contextKey) ||
    contextKey.includes(assetKey) ||
    nameKey.includes(contextKey) ||
    contextKey.includes(nameKey)
  );
}

export default function IntermediaryProjectsPage() {
  const workflowSignal = useRwaWorkflowStateSignal();
  const router = useRouter();
  void workflowSignal;
  const { currentRole } = useDemoMode();
  const myType = getIntermediaryType(currentRole) || 'accounting_firm';
  const { project: projectContext, setProject: setProjectContext, buildHref } = useIntermediaryProjectContext();
  const [assignmentRefreshKey, setAssignmentRefreshKey] = useState(0);
  const assignmentRule = ROLE_ASSIGNMENT_RULES[myType];
  const products = getStoredProducts();
  const allAssignments = useMemo(() => getStoredIssuerTaskAssignments(), [assignmentRefreshKey]);
  const storedAssignments = allAssignments.filter((item) => item.intermediaryType === myType);
  const taskProjects: Project[] = storedAssignments.map((assignment) => ({
    id: assignment.id,
    name: `${assignment.assetName}${assignment.taskType}`,
    intermediaryType: assignment.intermediaryType,
    issuerName: assignment.assignedBy,
    rwaAsset: assignment.assetName,
    status:
      assignment.status === 'completed'
        ? 'completed'
        : assignment.status === 'blocked'
          ? 'on_hold'
          : assignment.status === 'in_progress'
            ? 'in_progress'
            : 'under_review',
    startDate: '2026-05-30',
    deadline: assignment.dueDate,
    progress: assignment.status === 'completed' ? 100 : assignment.status === 'in_progress' ? 55 : assignment.status === 'blocked' ? 35 : 20,
    tasks: [
      {
        name: assignment.taskType,
        status:
          assignment.status === 'completed'
            ? 'done'
            : assignment.status === 'blocked'
              ? 'blocked'
              : assignment.status === 'in_progress'
                ? 'in_progress'
                : 'pending',
        assignedBy: assignment.assignedBy,
        assignmentMode: 'issuer_commission',
        sourceNode: assignment.sourceNode,
        sourceRecord: assignment.sourceRecord,
        trigger: `${assignment.assetLifecycleStatus}资产触发的发行方协作任务`,
        dueDate: assignment.dueDate,
        actionLabel: '处理任务',
      },
    ],
    fee: 120000,
    feeStatus: 'pending',
    description: assignment.description,
    deliverables: assignment.deliverables,
    timeline: [
      {
        id: `${assignment.id}_timeline_1`,
        title: '任务已下发',
        description: `${assignment.assignedBy} 已向本机构分配该协作任务。`,
        date: '2026-05-30',
        status: 'completed',
      },
      {
        id: `${assignment.id}_timeline_2`,
        title: '处理中',
        description: assignment.description,
        date: assignment.dueDate,
        status: assignment.status === 'completed' ? 'completed' : assignment.status === 'in_progress' ? 'current' : 'upcoming',
      },
      {
        id: `${assignment.id}_timeline_3`,
        title: '提交审核',
        description: '完成处理后提交发行方确认 / 管理后台审核。',
        date: assignment.dueDate,
        status: assignment.status === 'completed' ? 'completed' : 'upcoming',
      },
    ],
  }));
  const secretaryProjects = myType === 'fund_secretary' ? buildFundSecretaryProjects(products, allAssignments) : [];
  const roleProjects = withDemoFallbackProjects(
    [...secretaryProjects, ...taskProjects, ...MOCK_PROJECTS.filter(p => p.intermediaryType === myType)],
    myType,
    assignmentRule,
  );
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<ProjectDocumentRecord | null>(null);
  const [projectFiles, setProjectFiles] = useState<Record<string, Array<{id: string; name: string; type: string; size: string; uploadedAt: string; category: string}>>>(DEMO_PROJECT_FILES);
  const [filter, setFilter] = useState('all');

  const projectOptions = useMemo(() => {
    const options = Array.from(new Set(roleProjects.map((project) => project.rwaAsset)));
    if (projectContext !== 'all' && !options.includes(projectContext)) {
      options.unshift(projectContext);
    }
    return options;
  }, [roleProjects, projectContext]);

  const filtered = (filter === 'all' ? roleProjects : roleProjects.filter(p => p.status === filter))
    .filter((project) => isProjectContextMatch(project, projectContext));

  const displayProjects = useMemo(() => {
    if (filtered.length > 0 || projectContext === 'all') return filtered;
    const demo = withDemoFallbackProjects([], myType, assignmentRule)[0];
    return [
      {
        ...demo,
        id: `context_${myType}_${normalizeProjectKeyword(projectContext)}`,
        name: `${projectContext} · ${assignmentRule.roleLabel}协作任务`,
        rwaAsset: projectContext,
        description: `当前项目上下文为「${projectContext}」，系统已切换为上下文演示视图。你可以在本页直接处理发行方下发任务，并跳转到资料中心/报告交付完成闭环。`,
      },
    ];
  }, [assignmentRule, filtered, myType, projectContext]);
  const selectedProduct = selectedProject
    ? products.find((product) => product.name === selectedProject.rwaAsset || product.code === selectedProject.rwaAsset || selectedProject.name.includes(product.name))
    : undefined;
  const selectedProjectDocuments = selectedProject ? buildProjectDocuments(selectedProject, selectedProduct) : [];
  const groupedProjectDocuments = selectedProjectDocuments.reduce<Record<ProjectDocumentGroupKey, ProjectDocumentRecord[]>>((groups, document) => {
    const key = getRwaDocumentGroup(document, selectedProduct ? buildRwaAssetView(selectedProduct).serviceProviders : []);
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
  const visibleDocumentGroups = (Object.keys(groupedProjectDocuments) as ProjectDocumentGroupKey[]).filter((key) => groupedProjectDocuments[key].length > 0);
  const currentRoleGroup = INTERMEDIARY_GROUP_BY_ROLE[myType];

  const stats = {
    total: roleProjects.length,
    inProgress: roleProjects.filter(p => p.status === 'in_progress').length,
    pending: roleProjects.filter(p => p.status === 'under_review').length,
    completed: roleProjects.filter(p => p.status === 'completed').length,
    onHold: roleProjects.filter(p => p.status === 'on_hold').length,
  };

  const issuerAssignedTasks = useMemo(
    () => storedAssignments.filter((assignment) => assignment.status !== 'completed'),
    [storedAssignments],
  );

  const getProjectWorkflowMeta = (project: Project) => {
    const matchedProduct = products.find((product) => (
      product.id === project.id ||
      product.name === project.rwaAsset ||
      product.code === project.rwaAsset ||
      project.name.includes(product.name)
    ));
    if (!matchedProduct) {
      return {
        workflowLabel: '待发起协作',
        workflowNote: '当前为演示项目数据，可按任务状态推进资料处理。',
        nextGate: '完成当前任务后回流发行方复核。',
        workflowSteps: [],
      };
    }
    const workflowState = getRwaWorkflowState(matchedProduct.id, matchedProduct);
    const workflowSteps = getWorkflowStepSummary(workflowState);
    const nextGate =
      workflowState.issuerSubmissionStage === 'submitted_to_broker'
        ? '发行方已完成内部复核，当前由持牌券商逐项审核项目资料、合作关系与参与方交付物。'
        : workflowState.issuerSubmissionStage === 'submitted_to_admin'
          ? '持牌券商已完成项目复核并提交管理后台，当前由管理后台执行首发审核。'
          : workflowState.adminInitialReviewStatus === 'approved' && workflowState.tokenizationStatus === 'pending_tokenization'
            ? '管理后台首发审核已通过，当前等待持牌券商提交RWA代币化申请。'
            : workflowState.tokenizationStatus === 'tokenizing'
              ? '持牌券商已提交RWA代币化申请，当前由管理后台执行合约部署。'
              : workflowState.investorListingStatus === 'ready_to_apply'
                ? '项目已完成RWA代币化，当前由持牌券商申请上线投资者门户。'
                : workflowState.investorListingStatus === 'pending_admin_review'
                  ? '持牌券商已提交上线申请，当前等待管理后台审核结论。'
                  : workflowState.investorListingStatus === 'approved'
                    ? '项目已完成上架，进入持续运营阶段。'
                    : '完成当前任务后将回流发行方复核。';

    return {
      workflowLabel: getWorkflowBadgeLabel(workflowState),
      workflowNote: workflowState.latestStatusNote || '当前项目正在协作处理中。',
      nextGate,
      workflowSteps,
    };
  };

  const assignmentStats = {
    issuer: roleProjects.flatMap(project => project.tasks).filter(task => task.assignmentMode === 'issuer_commission').length,
    admin: roleProjects.flatMap(project => project.tasks).filter(task => task.assignmentMode === 'admin_review').length,
    system: roleProjects.flatMap(project => project.tasks).filter(task => task.assignmentMode === 'system_rule' || task.assignmentMode === 'system_schedule').length,
  };

  const handleTaskAction = (task: ProjectTask, index: number) => {
    if (!selectedProject) return;

    setProjectContext(selectedProject.rwaAsset);

    if (task.status === 'blocked') {
      toast.error('该任务当前处于阻塞状态，请先查看阻塞原因并补齐资料。');
      router.push(buildHref('/intermediary/files', { project: selectedProject.rwaAsset }));
      return;
    }

    if (task.status === 'pending') {
      setSelectedProject((prev) => {
        if (!prev) return prev;
        const nextTasks = prev.tasks.map((item, taskIdx) => (
          taskIdx === index ? { ...item, status: 'in_progress' as const } : item
        ));
        return { ...prev, tasks: nextTasks };
      });
      if (selectedProject?.id) {
        if (selectedProject.id.startsWith('assign_')) {
          updateIssuerTaskAssignmentById(selectedProject.id, { status: 'in_progress' });
        } else if (selectedProject.id.startsWith('secretary_asset_')) {
          const assetId = selectedProject.id.replace('secretary_asset_', '');
          updateIssuerTaskAssignmentsForAssetAndType(assetId, myType, { status: 'in_progress' });
        }
      }
      toast.success('已开始处理任务，已同步更新为进行中。');
    }

    if (task.status === 'done') {
      toast.success('该任务已完成，已为你定位到资料中心。');
      router.push(buildHref('/intermediary/files', { project: selectedProject.rwaAsset }));
      return;
    }

    const shouldGoReports =
      task.assignmentMode === 'admin_review' ||
      /审计|审查|复核|评估|报告/.test(task.name);

    if (shouldGoReports) {
      router.push(buildHref('/intermediary/reports', { project: selectedProject.rwaAsset }));
      return;
    }

    router.push(buildHref('/intermediary/files', { project: selectedProject.rwaAsset }));
  };

  const handleCompleteTask = (task: ProjectTask, index: number) => {
    if (!selectedProject) return;
    setSelectedProject((prev) => {
      if (!prev) return prev;
      const nextTasks = prev.tasks.map((item, taskIdx) => (
        taskIdx === index ? { ...item, status: 'done' as const } : item
      ));
      const doneCount = nextTasks.filter((item) => item.status === 'done').length;
      const inProgressCount = nextTasks.filter((item) => item.status === 'in_progress').length;
      const blockedCount = nextTasks.filter((item) => item.status === 'blocked').length;
      const progress = nextTasks.length > 0
        ? Math.round(((doneCount * 100) + (inProgressCount * 55) + (blockedCount * 25)) / nextTasks.length)
        : prev.progress;
      return {
        ...prev,
        tasks: nextTasks,
        progress,
        status: doneCount === nextTasks.length ? 'completed' : blockedCount > 0 ? 'on_hold' : 'in_progress',
      };
    });

    if (selectedProject.id.startsWith('assign_')) {
      updateIssuerTaskAssignmentById(selectedProject.id, { status: 'completed' });
    } else if (selectedProject.id.startsWith('secretary_asset_')) {
      const assetId = selectedProject.id.replace('secretary_asset_', '');
      updateIssuerTaskAssignmentsForAssetAndType(assetId, myType, { status: 'completed' });
    }

    toast.success('任务已标记完成并提交', {
      description: '发行方侧与管理后台会同步看到该任务已完成状态。',
    });
  };

  const handleQuickAssignmentStatus = (assignmentId: string, nextStatus: 'in_progress' | 'completed') => {
    updateIssuerTaskAssignmentById(assignmentId, { status: nextStatus });
    setAssignmentRefreshKey((prev) => prev + 1);
    toast.success(nextStatus === 'completed' ? '任务已完成' : '已开始处理任务', {
      description: nextStatus === 'completed' ? '状态已同步给发行方与管理后台。' : '状态已更新为进行中。',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">项目协作</h1>
          <PhaseGoalBadge>一期</PhaseGoalBadge>
        </div>
        <p className="text-muted-foreground mt-1">围绕当前中介身份参与的 RWA 项目统一查看任务、交付物、资料中心与协作进度</p>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-gray-900">当前项目上下文</p>
                <PhaseGoalBadge>一期</PhaseGoalBadge>
              </div>
              <p className="text-xs text-gray-500">在“项目协作 / 报告交付 / 资料中心”之间切换时，将保持同一个项目。</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-[280px]">
                <select
                  className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={projectContext}
                  onChange={(e) => setProjectContext(e.target.value)}
                >
                  <option value="all">全部项目</option>
                  {projectOptions.map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </div>
              <Button asChild variant="outline" size="sm" className="gap-1">
                <Link href={buildHref('/intermediary/reports')}>
                  <FileText className="h-3.5 w-3.5" />
                  报告交付
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="gap-1">
                <Link href={buildHref('/intermediary/files')}>
                  <FolderSync className="h-3.5 w-3.5" />
                  资料中心
                </Link>
              </Button>
              {projectContext !== 'all' && (
                <Button variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={() => setProjectContext('all')}>
                  清除项目上下文
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-blue-100 bg-blue-50/50">
        <CardContent className="pt-6">
          <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <div className="flex items-center gap-2">
                <GitBranch className="h-5 w-5 text-blue-600" />
                <h2 className="font-semibold text-gray-900">{assignmentRule.roleLabel}任务分配机制</h2>
                <PhaseGoalBadge>一期</PhaseGoalBadge>
              </div>
              <p className="mt-2 text-sm leading-6 text-gray-600">{assignmentRule.primaryAssigner}</p>
              <p className="mt-1 text-sm leading-6 text-gray-600">{assignmentRule.assignmentMethod}</p>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg border bg-white p-3">
                <p className="text-xs text-gray-500">发行方委托</p>
                <p className="mt-1 text-xl font-bold text-blue-700">{assignmentStats.issuer}</p>
              </div>
              <div className="rounded-lg border bg-white p-3">
                <p className="text-xs text-gray-500">平台审核分配</p>
                <p className="mt-1 text-xl font-bold text-indigo-700">{assignmentStats.admin}</p>
              </div>
              <div className="rounded-lg border bg-white p-3">
                <p className="text-xs text-gray-500">系统规则/周期</p>
                <p className="mt-1 text-xl font-bold text-emerald-700">{assignmentStats.system}</p>
              </div>
            </div>
          </div>
          <div className="mt-4 grid gap-3 text-sm md:grid-cols-3">
            <div className="rounded-lg bg-white p-3">
              <p className="font-medium text-gray-900">来源流程</p>
              <p className="mt-1 text-gray-500">{assignmentRule.sourceFlow}</p>
            </div>
            <div className="rounded-lg bg-white p-3">
              <p className="font-medium text-gray-900">接收方式</p>
              <p className="mt-1 text-gray-500">{assignmentRule.acceptance}</p>
            </div>
            <div className="rounded-lg bg-white p-3">
              <p className="font-medium text-gray-900">审核闭环</p>
              <p className="mt-1 text-gray-500">{assignmentRule.reviewBy}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-emerald-100 bg-emerald-50/40">
        <CardContent className="pt-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-gray-900">发行方指派任务</h3>
                <PhaseGoalBadge>一期</PhaseGoalBadge>
              </div>
              <p className="mt-1 text-xs text-gray-600">当前中介身份收到的发行方任务，可直接开始处理并跳转资料中心/报告交付。</p>
            </div>
            <Badge className="bg-emerald-100 text-emerald-700">{issuerAssignedTasks.length} 项待处理</Badge>
          </div>
          {issuerAssignedTasks.length > 0 ? (
            <div className="space-y-2">
              {issuerAssignedTasks.slice(0, 6).map((assignment) => (
                <div key={assignment.id} className="flex flex-col gap-3 rounded-lg border bg-white p-3 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900">{assignment.assetName} · {assignment.taskType}</p>
                    <p className="mt-1 text-xs text-gray-500">来源：{assignment.assignedBy} · 截止：{assignment.dueDate}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge className="bg-slate-100 text-slate-700">
                        {getProjectWorkflowMeta({
                          id: assignment.id,
                          name: `${assignment.assetName}${assignment.taskType}`,
                          intermediaryType: assignment.intermediaryType,
                          issuerName: assignment.assignedBy,
                          rwaAsset: assignment.assetName,
                          status: 'in_progress',
                          startDate: '2026-05-30',
                          deadline: assignment.dueDate,
                          progress: 55,
                          tasks: [],
                          fee: 0,
                          feeStatus: 'pending',
                          description: assignment.description,
                          deliverables: assignment.deliverables,
                          timeline: [],
                        }).workflowLabel}
                      </Badge>
                      <span className="text-xs text-gray-500">完成后流向：发行方复核 / 持牌券商复核 / 管理后台首发审核链路</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {assignment.status === 'assigned' && (
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleQuickAssignmentStatus(assignment.id, 'in_progress')}>
                        开始处理
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => {
                        setProjectContext(assignment.assetName);
                        router.push(buildHref('/intermediary/files', { project: assignment.assetName }));
                      }}
                    >
                      去处理资料
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed bg-white p-4 text-sm text-gray-500">
              当前暂无发行方指派任务，系统任务可在下方项目协作列表查看。
            </div>
          )}
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-5 gap-4">
        <Card><CardContent className="pt-6"><div className="text-2xl font-bold">{stats.total}</div><div className="flex flex-wrap items-center gap-2"><div className="text-xs text-muted-foreground">总项目数</div><PhaseGoalBadge>一期</PhaseGoalBadge></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="text-2xl font-bold text-blue-600">{stats.inProgress}</div><div className="flex flex-wrap items-center gap-2"><div className="text-xs text-muted-foreground">进行中</div><PhaseGoalBadge>一期</PhaseGoalBadge></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="text-2xl font-bold text-amber-600">{stats.pending}</div><div className="flex flex-wrap items-center gap-2"><div className="text-xs text-muted-foreground">审核中</div><PhaseGoalBadge>一期</PhaseGoalBadge></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="text-2xl font-bold text-emerald-600">{stats.completed}</div><div className="flex flex-wrap items-center gap-2"><div className="text-xs text-muted-foreground">已完成</div><PhaseGoalBadge>一期</PhaseGoalBadge></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="text-2xl font-bold text-gray-600">{stats.onHold}</div><div className="text-xs text-muted-foreground">暂缓</div></CardContent></Card>
      </div>

      {/* Filter */}
      <Tabs value={filter} onValueChange={setFilter}>
        <TabsList>
          <TabsTrigger value="all">全部 ({stats.total})</TabsTrigger>
          <TabsTrigger value="in_progress">进行中 ({stats.inProgress})</TabsTrigger>
          <TabsTrigger value="under_review">审核中 ({stats.pending})</TabsTrigger>
          <TabsTrigger value="completed">已完成 ({stats.completed})</TabsTrigger>
          <TabsTrigger value="on_hold">暂缓 ({stats.onHold})</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Project List */}
      <div className="space-y-4">
        {displayProjects.map(project => (
          <Card
            key={project.id}
              className={cn(
              'hover:shadow-md transition-shadow cursor-pointer',
              projectContext !== 'all' && isProjectContextMatch(project, projectContext) ? 'border-blue-200 bg-blue-50/30' : undefined,
            )}
            onClick={() => {
              setSelectedProject(project);
              setProjectContext(project.rwaAsset);
            }}
          >
            <CardContent className="pt-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <Briefcase className="h-5 w-5 text-primary" />
                    <h3 className="font-semibold text-lg">{project.name}</h3>
                    <Badge className={STATUS_MAP[project.status].color}>{STATUS_MAP[project.status].label}</Badge>
                    <Badge variant="outline">{getProjectWorkflowMeta(project).workflowLabel}</Badge>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
                    <span className="flex items-center gap-1"><Building className="h-3 w-3" />{project.issuerName}</span>
                    <span className="flex items-center gap-1"><FileText className="h-3 w-3" />{project.rwaAsset}</span>
                    <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />截止: {project.deadline}</span>
                    <span className="flex items-center gap-1"><DollarSign className="h-3 w-3" />费用: ¥{project.fee.toLocaleString()}</span>
                  </div>
                  <p className="mb-3 text-xs text-gray-500">{getProjectWorkflowMeta(project).nextGate}</p>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    {Array.from(new Set(project.tasks.map(task => task.assignmentMode).filter(Boolean))).map(mode => (
                      <Badge key={mode} className={ASSIGNMENT_MODE_META[mode as AssignmentMode].className}>
                        {ASSIGNMENT_MODE_META[mode as AssignmentMode].label}
                      </Badge>
                    ))}
                    <span className="text-xs text-gray-500">来源：{project.tasks[0]?.sourceNode || assignmentRule.sourceFlow}</span>
                  </div>
                  {/* Progress bar */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full transition-all ${project.progress === 100 ? 'bg-green-500' : 'bg-blue-500'}`} style={{ width: `${project.progress}%` }} />
                    </div>
                    <span className="text-sm font-medium text-muted-foreground">{project.progress}%</span>
                  </div>
                  {/* Tasks preview */}
                  <div className="flex items-center gap-2 mt-3">
                    {project.tasks.slice(0, 4).map((task, i) => (
                      <div key={i} className={`flex items-center gap-1 text-xs ${TASK_STATUS_MAP[task.status].color}`}>
                        {TASK_STATUS_MAP[task.status].icon}
                        <span>{task.name}</span>
                        {i < Math.min(project.tasks.length, 4) - 1 && <ArrowRight className="h-3 w-3 text-gray-300" />}
                      </div>
                    ))}
                    {project.tasks.length > 4 && <span className="text-xs text-gray-400">+{project.tasks.length - 4} 更多</span>}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedProject(project);
                    setProjectContext(project.rwaAsset);
                  }}
                >
                  <Eye className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {displayProjects.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">暂无匹配的项目</div>
        )}
      </div>

      {/* Project Detail Dialog */}
      <Dialog open={!!selectedProject} onOpenChange={(open) => { if (!open) setSelectedProject(null); }}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          {selectedProject && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Briefcase className="h-5 w-5" />
                  {selectedProject.name}
                </DialogTitle>
                <DialogDescription>{selectedProject.description}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="rounded-lg border bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-gray-900">当前项目发行流程状态</p>
                      <p className="mt-1 text-xs text-gray-500">{getProjectWorkflowMeta(selectedProject).workflowNote}</p>
                    </div>
                    <Badge className="bg-white text-slate-700 border border-slate-200">{getProjectWorkflowMeta(selectedProject).workflowLabel}</Badge>
                  </div>
                  {getProjectWorkflowMeta(selectedProject).workflowSteps.length > 0 && (
                    <div className="mt-3 grid gap-3 md:grid-cols-5">
                      {getProjectWorkflowMeta(selectedProject).workflowSteps.map((step) => (
                        <div key={step.key} className="rounded-lg border bg-white p-3">
                          <p className="text-[11px] text-gray-500">{step.label}</p>
                          <p className="mt-2 text-sm font-medium text-gray-900">{step.value}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="mt-3 text-xs text-blue-700">下一流转节点：{getProjectWorkflowMeta(selectedProject).nextGate}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-slate-50 p-3">
                  <span className="text-xs text-gray-600">快捷跳转：</span>
                  <Button asChild variant="outline" size="sm" className="gap-1">
                    <Link href={buildHref('/intermediary/reports', { project: selectedProject.rwaAsset })}>
                      <FileText className="h-3.5 w-3.5" />
                      报告交付
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="gap-1">
                    <Link href={buildHref('/intermediary/files', { project: selectedProject.rwaAsset })}>
                      <FolderSync className="h-3.5 w-3.5" />
                      资料中心
                    </Link>
                  </Button>
                  <Badge variant="outline" className="text-[10px]">上下文：{selectedProject.rwaAsset}</Badge>
                </div>
                {/* Info Grid */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">发行方</p>
                    <p className="font-medium">{selectedProject.issuerName}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">RWA 资产</p>
                    <p className="font-medium">{selectedProject.rwaAsset}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">起止日期</p>
                    <p className="font-medium">{selectedProject.startDate} ~ {selectedProject.deadline}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">服务费用</p>
                    <p className="font-medium">¥{selectedProject.fee.toLocaleString()} <Badge variant="outline" className="ml-1 text-xs">{selectedProject.feeStatus === 'paid' ? '已付' : selectedProject.feeStatus === 'partial' ? '部分支付' : '待支付'}</Badge></p>
                  </div>
                </div>

                {/* Progress */}
                <div>
                  <p className="text-sm font-medium mb-2">项目进度 ({selectedProject.progress}%)</p>
                  <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${selectedProject.progress === 100 ? 'bg-green-500' : 'bg-blue-500'}`} style={{ width: `${selectedProject.progress}%` }} />
                  </div>
                </div>

                <div className="rounded-lg border bg-slate-50 p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-blue-600" />
                    <p className="text-sm font-medium">本项目任务如何分配</p>
                  </div>
                  <div className="grid gap-3 text-sm md:grid-cols-2">
                    <div>
                      <p className="text-xs text-muted-foreground">分配主线</p>
                      <p className="mt-1 font-medium">{assignmentRule.primaryAssigner}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">来源流程</p>
                      <p className="mt-1 font-medium">{assignmentRule.sourceFlow}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">中介接收</p>
                      <p className="mt-1 font-medium">{assignmentRule.acceptance}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">完成后流向</p>
                      <p className="mt-1 font-medium">{assignmentRule.reviewBy}</p>
                    </div>
                  </div>
                </div>

                {/* Task List */}
                <div>
                  <p className="text-sm font-medium mb-2">任务列表与分配追溯</p>
                  <div className="space-y-2">
                    {selectedProject.tasks.map((task, i) => (
                      <div key={i} className="rounded-lg bg-gray-50 p-3">
                        <div className="flex items-start gap-3">
                          <div className={TASK_STATUS_MAP[task.status].color}>{TASK_STATUS_MAP[task.status].icon}</div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-gray-900">{task.name}</span>
                              <Badge variant="outline" className="text-xs">{TASK_STATUS_MAP[task.status].label}</Badge>
                              {task.assignmentMode && (
                                <Badge className={ASSIGNMENT_MODE_META[task.assignmentMode].className}>
                                  {ASSIGNMENT_MODE_META[task.assignmentMode].label}
                                </Badge>
                              )}
                            </div>
                            <div className="mt-3 grid gap-2 text-xs text-gray-600 md:grid-cols-2">
                              <div className="flex items-start gap-2">
                                <UserCheck className="mt-0.5 h-3.5 w-3.5 text-blue-500" />
                                <span>分配方：{task.assignedBy || '系统流程引擎'}</span>
                              </div>
                              <div className="flex items-start gap-2">
                                <GitBranch className="mt-0.5 h-3.5 w-3.5 text-indigo-500" />
                                <span>来源节点：{task.sourceNode || '-'}</span>
                              </div>
                              <div className="flex items-start gap-2">
                                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 text-emerald-500" />
                                <span>触发方式：{task.trigger || '-'}</span>
                              </div>
                              <div className="flex items-start gap-2">
                                <Calendar className="mt-0.5 h-3.5 w-3.5 text-amber-500" />
                                <span>截止：{task.dueDate || selectedProject.deadline}</span>
                              </div>
                            </div>
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs text-gray-500">来源单据：{task.sourceRecord || selectedProject.id}</p>
                              <div className="flex flex-wrap items-center gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 text-xs"
                                  onClick={() => handleTaskAction(task, i)}
                                >
                                  {task.actionLabel || '处理任务'}
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">协作时间线</p>
                      <p className="mt-1 text-xs text-muted-foreground">将原独立页面中的时间进度并回项目协作详情，便于围绕单个项目连续处理。</p>
                    </div>
                    <Badge variant="outline">{selectedProject.timeline.length} 个节点</Badge>
                  </div>
                  <div className="relative pl-8">
                    <div className="absolute left-3 top-0 bottom-0 w-0.5 bg-gray-200" />
                    <div className="space-y-4">
                      {selectedProject.timeline.map((step) => (
                        <div key={step.id} className="relative rounded-lg border bg-white p-4">
                          <div className={cn(
                            'absolute -left-[1.45rem] top-5 flex h-4 w-4 items-center justify-center rounded-full border-2',
                            step.status === 'completed'
                              ? 'border-emerald-500 bg-emerald-500'
                              : step.status === 'current'
                                ? 'border-blue-500 bg-blue-500 ring-4 ring-blue-100'
                                : 'border-gray-300 bg-white'
                          )}>
                            {step.status === 'completed' && <CheckCircle2 className="h-3.5 w-3.5 text-white" />}
                            {step.status === 'current' && <Clock className="h-3 w-3 text-white" />}
                          </div>
                          <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-medium text-gray-900">{step.title}</p>
                                <Badge className={step.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : step.status === 'current' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-700'}>
                                  {step.status === 'completed' ? '已完成' : step.status === 'current' ? '进行中' : '待开始'}
                                </Badge>
                              </div>
                              <p className="mt-1 text-sm text-gray-600">{step.description}</p>
                              {step.comment && (
                                <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-gray-600">
                                  <span className="font-medium text-gray-900">备注：</span>{step.comment}
                                </div>
                              )}
                            </div>
                            <div className="text-xs text-gray-500 md:text-right">
                              <p>{step.date}</p>
                              <p className="mt-1">{step.assignee ? `责任人：${step.assignee}` : '责任人待定'}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* File Management - Upload & Maintain Documents */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <p className="text-sm font-medium">项目文件管理</p>
                      <p className="mt-1 text-xs text-muted-foreground">{INTERMEDIARY_UPLOAD_HELPER_TEXT}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => {
                      const newFile = {
                        id: `f_${Date.now()}`,
                        name: '新文件_' + new Date().toISOString().slice(0, 10) + '.pdf',
                        type: 'PDF',
                        size: '1.0 MB',
                        uploadedAt: new Date().toISOString().slice(0, 10),
                        category: '其他',
                      };
                      setProjectFiles(prev => ({...prev, [selectedProject.id]: [...(prev[selectedProject.id] || []), newFile]}));
                      toast.success('项目文件已新增', {
                        description: `${selectedProject.rwaAsset} 已新增一份演示资料。`,
                      });
                    }}>
                      <Plus className="h-3 w-3 mr-1" />上传文件
                    </Button>
                  </div>
                  {(() => {
                    const currentFiles = (projectFiles[selectedProject.id] || []).length > 0
                      ? (projectFiles[selectedProject.id] || [])
                      : [
                          {
                            id: `${selectedProject.id}_demo_file_1`,
                            name: `${selectedProject.rwaAsset}_交付材料.pdf`,
                            type: 'PDF',
                            size: '1.6 MB',
                            uploadedAt: selectedProject.startDate,
                            category: '交付材料',
                          },
                          {
                            id: `${selectedProject.id}_demo_file_2`,
                            name: `${selectedProject.rwaAsset}_补充说明.docx`,
                            type: 'DOCX',
                            size: '0.7 MB',
                            uploadedAt: selectedProject.deadline,
                            category: '补充说明',
                          },
                        ];
                    return (
                    <div className="space-y-2">
                      {currentFiles.map((file) => (
                        <div key={file.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                          <FileText className="h-4 w-4 text-red-500 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{file.name}</p>
                            <p className="text-xs text-muted-foreground">{file.category} · {file.size} · {file.uploadedAt}</p>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="shrink-0"
                            onClick={() => {
                              toast.success('文件下载已开始', {
                                description: `${file.name} 的演示下载已触发。`,
                              });
                            }}
                          >
                            <Download className="h-3 w-3" />
                          </Button>
                          <Button variant="ghost" size="sm" className="shrink-0 text-red-500 hover:text-red-700" onClick={() => {
                            setProjectFiles(prev => ({
                              ...prev,
                              [selectedProject.id]: (prev[selectedProject.id] || currentFiles).filter(f => f.id !== file.id)
                            }));
                            toast.success('项目文件已删除', {
                              description: file.name,
                            });
                          }}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                    );
                  })()}
                  {false && (
                    <div className="text-center py-6 text-muted-foreground text-sm border-2 border-dashed rounded-lg">
                      <Upload className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p>暂无文件，点击上方按钮上传</p>
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">项目资料中心</p>
                      <p className="mt-1 text-xs text-muted-foreground">查看该 RWA 项目的各参与方最新资料、历史版本、更新时间，并支持查看与下载。</p>
                    </div>
                    <Badge className="bg-slate-100 text-slate-700">{selectedProjectDocuments.length} 份</Badge>
                  </div>
                  <div className="space-y-3">
                    {visibleDocumentGroups.map((groupKey) => {
                      const meta = RWA_DOCUMENT_GROUP_META[groupKey];
                      const documents = groupedProjectDocuments[groupKey];
                      const isCurrentRoleGroup = groupKey === currentRoleGroup || (myType === 'fund_secretary' && groupKey !== 'other');
                      return (
                        <div
                          key={groupKey}
                          className={cn(
                            'rounded-xl border border-gray-200 bg-white',
                            isCurrentRoleGroup && 'border-blue-200 bg-blue-50/40'
                          )}
                        >
                          <div className="flex flex-col gap-2 border-b border-gray-100 px-4 py-4 md:flex-row md:items-center md:justify-between">
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-gray-900">{meta.title}</p>
                                <Badge className={meta.badgeClassName}>{documents.length} 份</Badge>
                                {isCurrentRoleGroup && <Badge className="bg-blue-100 text-blue-700">当前机构视角</Badge>}
                              </div>
                              <p className="mt-1 text-sm text-gray-500">{meta.description}</p>
                            </div>
                            <p className="text-xs text-gray-500">
                              最近更新：{documents.reduce((latest, item) => item.updatedAt > latest ? item.updatedAt : latest, documents[0]?.updatedAt || '-')}
                            </p>
                          </div>
                          <div className="divide-y divide-gray-100">
                            {documents.map((document) => (
                              <div key={document.id} className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="font-medium text-gray-900">{document.name}</p>
                                    <Badge variant="outline">{document.typeLabel}</Badge>
                                    <Badge
                                      className={cn(
                                        document.status === 'approved'
                                          ? 'bg-emerald-100 text-emerald-700'
                                          : document.status === 'rejected'
                                            ? 'bg-red-100 text-red-700'
                                            : 'bg-amber-100 text-amber-700'
                                      )}
                                    >
                                      {document.status === 'approved' ? '已通过' : document.status === 'rejected' ? '已驳回' : '审核中'}
                                    </Badge>
                                  </div>
                                  <p className="mt-1 text-sm text-gray-500">
                                    提交方：{document.source} · 更新时间：{document.updatedAt} · {document.isLatest ? '当前最新版本' : '历史版本'}
                                  </p>
                                  <p className="mt-1 text-sm text-gray-600">{document.description}</p>
                                  {document.history.length > 1 && (
                                    <div className="mt-2 flex flex-wrap gap-2">
                                      {document.history.map((historyItem) => (
                                        <Badge key={`${document.id}-${historyItem.version}`} variant="outline" className={historyItem.isLatest ? 'border-blue-200 text-blue-700' : 'text-gray-500'}>
                                          {historyItem.version} · {historyItem.updatedAt}
                                        </Badge>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  <Button variant="outline" size="sm" onClick={() => setSelectedDocument(document)}>
                                    <Eye className="mr-1 h-3.5 w-3.5" />查看
                                  </Button>
                                  <Button variant="outline" size="sm" onClick={() => {
                                    const content = [
                                      'RWA 资产发行系统 - 中介机构项目资料下载',
                                      `项目名称：${selectedProject.name}`,
                                      `RWA 资产：${selectedProject.rwaAsset}`,
                                      `资料名称：${document.name}`,
                                      `提交方：${document.source}`,
                                      `更新时间：${document.updatedAt}`,
                                      '',
                                      getRwaDocumentPreviewSummary(document),
                                      '',
                                      '当前为演示环境下载内容。接入真实文件服务后，此处将下载归档原件。',
                                    ].join('\n');
                                    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
                                    const url = URL.createObjectURL(blob);
                                    const link = window.document.createElement('a');
                                    link.href = url;
                                    link.download = `${document.name}.txt`;
                                    window.document.body.appendChild(link);
                                    link.click();
                                    link.remove();
                                    URL.revokeObjectURL(url);
                                    toast.success('归档文件下载已开始', {
                                      description: document.name,
                                    });
                                  }}>
                                    <Download className="mr-1 h-3.5 w-3.5" />下载
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                {/* Deliverables */}
                <div>
                  <p className="text-sm font-medium mb-2">交付物清单</p>
                  <div className="flex flex-wrap gap-2">
                    {selectedProject.deliverables.map((d, i) => (
                      <Badge key={i} variant="outline" className="gap-1">
                        <FileText className="h-3 w-3" />{d}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedDocument} onOpenChange={(open) => { if (!open) setSelectedDocument(null); }}>
        <DialogContent className="max-w-3xl">
          {selectedDocument && selectedProject && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedDocument.name}</DialogTitle>
                <DialogDescription>中介机构可查看该资料的版本历史、提交方和当前归档说明。</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid gap-3 rounded-lg bg-slate-50 p-4 text-sm md:grid-cols-2">
                  <div>
                    <p className="text-xs text-gray-500">所属分组</p>
                    <p className="mt-1 font-medium text-gray-900">{RWA_DOCUMENT_GROUP_META[getRwaDocumentGroup(selectedDocument, selectedProduct ? buildRwaAssetView(selectedProduct).serviceProviders : [])].title}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">RWA 资产</p>
                    <p className="mt-1 font-medium text-gray-900">{selectedProject.rwaAsset}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">提交方</p>
                    <p className="mt-1 font-medium text-gray-900">{selectedDocument.source}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">最新更新时间</p>
                    <p className="mt-1 font-medium text-gray-900">{selectedDocument.updatedAt}</p>
                  </div>
                </div>
                <div className="rounded-lg border bg-white p-5">
                  <p className="text-base font-semibold text-gray-900">{selectedDocument.name}</p>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">{getRwaDocumentPreviewSummary(selectedDocument)}</p>
                  <div className="mt-4 rounded-lg border border-dashed bg-slate-50 px-4 py-4 text-sm text-gray-600">
                    <p className="font-medium text-gray-900">资料摘要</p>
                    <p className="mt-2">{selectedDocument.description}</p>
                  </div>
                  <div className="mt-4 space-y-2">
                    <p className="text-xs font-semibold text-gray-500">历史版本</p>
                    {selectedDocument.history.map((historyItem) => (
                      <div key={`${selectedDocument.id}-${historyItem.version}`} className="rounded-md border bg-white px-3 py-2 text-left text-xs text-gray-600">
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-medium text-gray-900">{historyItem.version}</span>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className={historyItem.isLatest ? 'border-blue-200 text-blue-700' : 'text-gray-500'}>
                              {historyItem.isLatest ? '当前版本' : '历史版本'}
                            </Badge>
                            <span>{historyItem.updatedAt}</span>
                          </div>
                        </div>
                        <p className="mt-1">{historyItem.summary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
