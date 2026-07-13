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
  DialogFooter,
} from '@/components/ui/dialog';
import { DocumentPreviewDialog } from '@/components/common/document-preview-dialog';
import {
  Upload,
  FileText,
  Edit3,
  Download,
  Trash2,
  CheckCircle2,
  Clock,
  Eye,
  AlertCircle,
  FolderSync,
  Search,
} from 'lucide-react';
import { getIntermediaryType, useDemoMode, type IntermediaryType } from '@/contexts/demo-mode-context';
import { useIntermediaryProjectContext } from '@/hooks/use-intermediary-project-context';
import {
  getReviewFeedbacksForAudience,
  markReviewFeedbackResubmitted,
  type ReviewFeedback,
} from '@/lib/review-feedback';
import {
  getStoredIssuerTaskAssignments,
  updateIssuerTaskAssignmentsForAssetAndType,
} from '@/lib/intermediary-task-assignments';
import { SHARED_RWA_ASSETS } from '@/lib/rwa-demo-shared';
import {
  INTERMEDIARY_UPLOAD_ACCEPTED_FORMATS,
  INTERMEDIARY_UPLOAD_MAX_SIZE_MB,
} from '@/lib/intermediary-upload-rules';
import { DemoUploadCard, type DemoUploadPayload } from '@/components/common/demo-upload-card';
import { getStatusClassName, getStatusLabel } from '@/lib/status-dictionary';
import { toast } from 'sonner';
import Link from 'next/link';

interface Document {
  id: string;
  name: string;
  intermediaryType: IntermediaryType;
  type:
    | 'legal_opinion'
    | 'audit_report'
    | 'valuation_report'
    | 'compliance_cert'
    | 'security_audit_report'
    | 'operation_report'
    | 'wallet_filing'
    | 'agreement'
    | 'other';
  project: string;
  client: string;
  status: 'draft' | 'under_review' | 'final' | 'submitted';
  version: string;
  updatedAt: string;
  size: string;
  rejectReason?: string;
  sourceTask?: string;
  sourceAssetId?: string;
}

interface UploadDraft {
  project: string;
  taskName: string;
}

const mockDocuments: Document[] = [
  { id: '1', intermediaryType: 'accounting_firm', name: '亚太投资级债券基金2026年Q2审计报告', type: 'audit_report', project: '亚太投资级债券基金', client: '环球资本', status: 'under_review', version: 'v2.1', updatedAt: '2026-05-28', size: '3.2 MB' },
  { id: '2', intermediaryType: 'law_firm', name: '全球美元货币市场基金合规法律意见书', type: 'legal_opinion', project: '全球美元货币市场基金', client: 'Global Asset Management', status: 'draft', version: 'v1.0', updatedAt: '2026-05-25', size: '1.8 MB' },
  { id: '3', intermediaryType: 'accounting_firm', name: '科技创新股权基金独立估值报告', type: 'valuation_report', project: '科技创新股权基金', client: '科创投资管理有限公司', status: 'final', version: 'v3.0', updatedAt: '2026-05-20', size: '4.5 MB' },
  { id: '4', intermediaryType: 'security_audit_firm', name: '绿色能源基础设施基金合约安全审计', type: 'security_audit_report', project: '绿色能源基础设施基金', client: '绿源资本', status: 'submitted', version: 'v1.0', updatedAt: '2026-05-15', size: '2.1 MB' },
  { id: '5', intermediaryType: 'law_firm', name: '标普500指数ETF合规审查报告', type: 'legal_opinion', project: '标普500指数ETF', client: '富通资管', status: 'draft', version: 'v0.5', updatedAt: '2026-05-28', size: '1.2 MB' },
  { id: '6', intermediaryType: 'licensed_entity', name: '全球美元货币市场基金运营月报', type: 'operation_report', project: '全球美元货币市场基金', client: '持牌券商', status: 'under_review', version: 'v1.0', updatedAt: '2026-05-26', size: '2.6 MB' },
  { id: '7', intermediaryType: 'fund_secretary', name: '全球不动产收益基金董事会纪要', type: 'agreement', project: '全球不动产收益基金', client: '基金秘书', status: 'submitted', version: 'v1.1', updatedAt: '2026-05-29', size: '1.4 MB' },
  { id: '8', intermediaryType: 'fund_secretary', name: '全球不动产收益基金NAV维护记录', type: 'operation_report', project: '全球不动产收益基金', client: '基金秘书', status: 'under_review', version: 'v2.0', updatedAt: '2026-06-01', size: '1.1 MB' },
  { id: '9', intermediaryType: 'law_firm', name: '亚太投资级债券基金发行法律意见书', type: 'legal_opinion', project: '亚太投资级债券基金', client: '环球资本', status: 'final', version: 'v2.0', updatedAt: '2026-05-10', size: '5.1 MB' },
  { id: '10', intermediaryType: 'law_firm', name: '绿色能源基础设施基金反洗钱法律意见', type: 'legal_opinion', project: '绿色能源基础设施基金', client: '绿源资本', status: 'submitted', version: 'v1.0', updatedAt: '2026-05-22', size: '2.3 MB' },
  { id: '11', intermediaryType: 'law_firm', name: '科技创新股权基金上市合规意见书', type: 'legal_opinion', project: '科技创新股权基金', client: '科创投资管理有限公司', status: 'under_review', version: 'v1.2', updatedAt: '2026-05-27', size: '4.8 MB' },
  { id: '12', intermediaryType: 'accounting_firm', name: '全球美元货币市场基金季度审计报告', type: 'audit_report', project: '全球美元货币市场基金', client: 'Global Asset Management', status: 'submitted', version: 'v1.0', updatedAt: '2026-05-24', size: '3.8 MB' },
  { id: '13', intermediaryType: 'accounting_firm', name: '全球不动产收益基金财务鉴证报告', type: 'audit_report', project: '全球不动产收益基金', client: '基金秘书', status: 'final', version: 'v2.0', updatedAt: '2026-05-18', size: '2.9 MB' },
  { id: '14', intermediaryType: 'accounting_firm', name: '绿色能源基础设施基金半年报审计', type: 'audit_report', project: '绿色能源基础设施基金', client: '绿源资本', status: 'draft', version: 'v0.8', updatedAt: '2026-05-29', size: '6.2 MB' },
  { id: '15', intermediaryType: 'accounting_firm', name: '标普500指数ETF净资产估值报告', type: 'valuation_report', project: '标普500指数ETF', client: '富通资管', status: 'under_review', version: 'v1.1', updatedAt: '2026-05-25', size: '3.5 MB' },
  { id: '16', intermediaryType: 'security_audit_firm', name: '亚太投资级债券基金智能合约安全审计', type: 'security_audit_report', project: '亚太投资级债券基金', client: '环球资本', status: 'final', version: 'v1.0', updatedAt: '2026-05-08', size: '4.2 MB' },
  { id: '17', intermediaryType: 'security_audit_firm', name: '全球美元货币市场基金权限审计报告', type: 'security_audit_report', project: '全球美元货币市场基金', client: 'Global Asset Management', status: 'under_review', version: 'v1.0', updatedAt: '2026-05-26', size: '2.8 MB' },
  { id: '18', intermediaryType: 'security_audit_firm', name: '标普500指数ETF漏洞复测说明', type: 'security_audit_report', project: '标普500指数ETF', client: '富通资管', status: 'draft', version: 'v0.9', updatedAt: '2026-05-28', size: '1.5 MB' },
  { id: '19', intermediaryType: 'security_audit_firm', name: '科技创新股权基金安全合规评估', type: 'security_audit_report', project: '科技创新股权基金', client: '科创投资管理有限公司', status: 'submitted', version: 'v1.0', updatedAt: '2026-05-23', size: '3.1 MB' },
  { id: '20', intermediaryType: 'fund_secretary', name: '亚太投资级债券基金分红方案说明', type: 'operation_report', project: '亚太投资级债券基金', client: '环球资本', status: 'final', version: 'v1.0', updatedAt: '2026-05-15', size: '1.8 MB' },
  { id: '21', intermediaryType: 'fund_secretary', name: '全球美元货币市场基金治理文件归档', type: 'agreement', project: '全球美元货币市场基金', client: 'Global Asset Management', status: 'submitted', version: 'v1.0', updatedAt: '2026-05-22', size: '2.2 MB' },
  { id: '22', intermediaryType: 'fund_secretary', name: '标普500指数ETF投资者名册更新', type: 'operation_report', project: '标普500指数ETF', client: '富通资管', status: 'draft', version: 'v1.0', updatedAt: '2026-05-30', size: '1.3 MB' },
  { id: '23', intermediaryType: 'fund_secretary', name: '绿色能源基础设施基金NAV披露报告', type: 'operation_report', project: '绿色能源基础设施基金', client: '绿源资本', status: 'under_review', version: 'v1.1', updatedAt: '2026-05-27', size: '2.0 MB' },
  { id: '24', intermediaryType: 'licensed_entity', name: '亚太投资级债券基金募资钱包报备', type: 'wallet_filing', project: '亚太投资级债券基金', client: '环球资本', status: 'final', version: 'v1.0', updatedAt: '2026-05-12', size: '1.6 MB' },
  { id: '25', intermediaryType: 'licensed_entity', name: '科技创新股权基金白名单执行记录', type: 'operation_report', project: '科技创新股权基金', client: '科创投资管理有限公司', status: 'submitted', version: 'v1.0', updatedAt: '2026-05-24', size: '2.4 MB' },
  { id: '26', intermediaryType: 'licensed_entity', name: '绿色能源基础设施基金运营季报', type: 'operation_report', project: '绿色能源基础设施基金', client: '绿源资本', status: 'draft', version: 'v0.7', updatedAt: '2026-05-29', size: '3.9 MB' },
  { id: '27', intermediaryType: 'licensed_entity', name: '全球不动产收益基金合规认证报告', type: 'compliance_cert', project: '全球不动产收益基金', client: '基金秘书', status: 'under_review', version: 'v1.0', updatedAt: '2026-05-25', size: '2.1 MB' },
  { id: '28', intermediaryType: 'licensed_entity', name: '标普500指数ETF发行合作协议', type: 'agreement', project: '标普500指数ETF', client: '富通资管', status: 'final', version: 'v1.0', updatedAt: '2026-05-16', size: '1.9 MB' },
  { id: '29', intermediaryType: 'law_firm', name: '全球不动产收益基金关联方交易法律意见', type: 'legal_opinion', project: '全球不动产收益基金', client: '基金秘书', status: 'draft', version: 'v0.6', updatedAt: '2026-05-27', size: '3.0 MB' },
  { id: '30', intermediaryType: 'accounting_firm', name: '全球不动产收益基金公允价值评估报告', type: 'valuation_report', project: '全球不动产收益基金', client: '基金秘书', status: 'submitted', version: 'v1.0', updatedAt: '2026-05-21', size: '4.0 MB' },
];

const taskTypeToDocumentType: Record<string, Document['type']> = {
  law_firm: 'legal_opinion',
  accounting_firm: 'audit_report',
  security_audit_firm: 'security_audit_report',
  fund_secretary: 'operation_report',
  licensed_entity: 'operation_report',
};

function inferTypeFromFileName(fileName: string, intermediaryType: IntermediaryType): Document['type'] {
  if (fileName.includes('钱包')) return 'wallet_filing';
  if (fileName.includes('协议')) return 'agreement';
  if (fileName.includes('估值')) return 'valuation_report';
  if (fileName.includes('审计')) return intermediaryType === 'security_audit_firm' ? 'security_audit_report' : 'audit_report';
  if (fileName.includes('法律')) return 'legal_opinion';
  if (fileName.includes('运营')) return 'operation_report';
  return taskTypeToDocumentType[intermediaryType] || 'other';
}

function buildFallbackDocumentsByRole(myType: IntermediaryType, projectHint: string | null = null): Document[] {
  const now = new Date().toLocaleDateString('zh-CN');
  const projectNames = projectHint && projectHint !== 'all'
    ? [projectHint, ...SHARED_RWA_ASSETS.map((asset) => asset.name).filter((name) => name !== projectHint)]
    : SHARED_RWA_ASSETS.map((asset) => asset.name);

  const takeProjects = projectNames.slice(0, 3);
  const fallbackType = taskTypeToDocumentType[myType] || 'other';
  return takeProjects.map((projectName, index) => {
    const sharedAsset = SHARED_RWA_ASSETS.find((asset) => asset.name === projectName) || SHARED_RWA_ASSETS[index] || SHARED_RWA_ASSETS[0];
    const statuses: Document['status'][] = ['submitted', 'under_review', 'draft'];
    return {
      id: `fallback_file_${myType}_${index + 1}`,
      intermediaryType: myType,
      name: `${projectName}_${index === 0 ? '交付资料' : index === 1 ? '补充说明' : '待提交草稿'}.pdf`,
      type: fallbackType,
      project: projectName,
      client: sharedAsset?.issuer || '发行方',
      status: statuses[index] || 'submitted',
      version: `v${index + 1}.0`,
      updatedAt: now,
      size: `${(1.4 + index * 0.6).toFixed(1)} MB`,
    };
  });
}

function ensureRoleDocuments(
  documents: Document[],
  myType: IntermediaryType,
  projectHint: string | null = null,
) {
  const roleDocuments = documents.filter((item) => item.intermediaryType === myType);
  if (roleDocuments.length > 0) return documents;
  return [...buildFallbackDocumentsByRole(myType, projectHint), ...documents];
}

function normalizeProjectKeyword(value: string) {
  return value.replace(/[\s·•_\-/()（）]/g, '').toLowerCase();
}

function isProjectContextMatch(projectName: string, projectContext: string) {
  if (projectContext === 'all') return true;
  const contextKey = normalizeProjectKeyword(projectContext);
  const projectKey = normalizeProjectKeyword(projectName);
  return (
    projectKey === contextKey ||
    projectKey.includes(contextKey) ||
    contextKey.includes(projectKey)
  );
}

export default function IntermediaryFilesPage() {
  const { currentRole } = useDemoMode();
  const myType = getIntermediaryType(currentRole) || 'accounting_firm';
  const { project: projectContext, setProject: setProjectContext, buildHref } = useIntermediaryProjectContext();
  const [documents, setDocuments] = useState<Document[]>(ensureRoleDocuments(mockDocuments, myType, projectContext));
  const [reviewFeedbacks, setReviewFeedbacks] = useState<ReviewFeedback[]>([]);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [showPreviewDialog, setShowPreviewDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [uploadDraft, setUploadDraft] = useState<UploadDraft>({
    project: '',
    taskName: '',
  });

  useEffect(() => {
    setReviewFeedbacks(getReviewFeedbacksForAudience(myType));
  }, [myType]);

  useEffect(() => {
    setDocuments((prev) => ensureRoleDocuments(prev, myType, projectContext));
  }, [myType, projectContext]);

  const roleDocuments = useMemo(() => {
    const base = documents.filter(d => d.intermediaryType === myType);
    const assignments = getStoredIssuerTaskAssignments().filter(assignment => assignment.intermediaryType === myType);
    const syntheticDocuments: Document[] = assignments.flatMap((assignment) => {
      const relatedFeedbacks = reviewFeedbacks.filter(
        feedback => feedback.assetId === assignment.assetId && (feedback.fileName || assignment.rejectReason),
      );

      return relatedFeedbacks.map((feedback, index) => ({
        id: `feedback_${feedback.id}_${index}`,
        intermediaryType: myType,
        name: feedback.fileName || `${assignment.assetCode}_${assignment.taskType}`,
        type: inferTypeFromFileName(feedback.fileName || assignment.taskType, myType),
        project: assignment.assetName,
        client: assignment.assignedBy,
        status: assignment.status === 'blocked' ? 'under_review' : 'submitted',
        version: assignment.resubmittedAt ? 'v2.0' : 'v1.0',
        updatedAt: feedback.createdAt.split('T')[0],
        size: '待补充',
        rejectReason: feedback.reason,
        sourceTask: assignment.taskType,
        sourceAssetId: assignment.assetId,
      }));
    });

    const merged = [...syntheticDocuments, ...base];
    return merged.filter((doc, index, self) => self.findIndex(item => item.id === doc.id || item.name === doc.name) === index);
  }, [documents, myType, reviewFeedbacks, projectContext]);

  const projectOptions = useMemo(() => {
    const map = new Map<string, { project: string; client: string }>();
    roleDocuments.forEach((doc) => {
      if (!map.has(doc.project)) {
        map.set(doc.project, { project: doc.project, client: doc.client });
      }
    });
    const options = [...map.values()];
    if (projectContext !== 'all' && !options.some((item) => item.project === projectContext)) {
      const shared = SHARED_RWA_ASSETS.find((asset) => asset.name === projectContext);
      options.unshift({
        project: projectContext,
        client: shared?.issuer || '发行方',
      });
    }
    return options;
  }, [roleDocuments]);

  const taskOptionsByProject = useMemo(() => {
    const map = new Map<string, string[]>();
    const appendTask = (project: string, taskName: string) => {
      const normalizedProject = project.trim();
      const normalizedTask = taskName.trim();
      if (!normalizedProject || !normalizedTask) return;
      const current = map.get(normalizedProject) || [];
      if (!current.includes(normalizedTask)) {
        map.set(normalizedProject, [...current, normalizedTask]);
      }
    };

    const roleAssignments = getStoredIssuerTaskAssignments().filter((assignment) => assignment.intermediaryType === myType);
    roleAssignments.forEach((assignment) => appendTask(assignment.assetName, assignment.taskType));
    roleDocuments.forEach((doc) => {
      if (doc.sourceTask) appendTask(doc.project, doc.sourceTask);
    });

    const defaultTasksByType: Record<IntermediaryType, string[]> = {
      law_firm: ['补充法律意见书', '合规咨询备忘录', '反洗钱法律意见'],
      accounting_firm: ['出具审计报告', '出具估值报告', '补充财务鉴证材料'],
      security_audit_firm: ['提交安全审计报告', '上传漏洞复测说明', '补充权限审计记录'],
      fund_secretary: ['维护 NAV 披露', '上传分红方案说明', '归档治理文件'],
      licensed_entity: ['维护募资钱包报备', '提交运营报告', '更新白名单执行记录'],
    };

    projectOptions.forEach((option) => {
      const existing = map.get(option.project) || [];
      const merged = [...existing];
      defaultTasksByType[myType].forEach((task) => {
        if (!merged.includes(task)) merged.push(task);
      });
      map.set(option.project, merged);
    });

    return map;
  }, [myType, projectOptions, roleDocuments]);

  const uploadTaskOptions = useMemo(() => {
    if (!uploadDraft.project) return [];
    return taskOptionsByProject.get(uploadDraft.project) || [];
  }, [taskOptionsByProject, uploadDraft.project]);

  useEffect(() => {
    if (!showUploadDialog) return;
    setUploadDraft((prev) => {
      const project = prev.project
        || (projectContext !== 'all' ? projectContext : projectOptions[0]?.project || '');
      const tasks = taskOptionsByProject.get(project) || [];
      const taskName = tasks.includes(prev.taskName) ? prev.taskName : (tasks[0] || '');
      return { ...prev, project, taskName };
    });
  }, [projectContext, projectOptions, showUploadDialog, taskOptionsByProject]);

  const visibleDocuments = useMemo(() => {
    return roleDocuments
      .filter((doc) => isProjectContextMatch(doc.project, projectContext))
      .filter((doc) => statusFilter === 'all' || doc.status === statusFilter)
      .filter((doc) => !search || doc.name.includes(search) || doc.project.includes(search) || doc.client.includes(search));
  }, [projectContext, roleDocuments, search, statusFilter]);

  const handleDelete = (id: string) => {
    setDocuments(prev => prev.filter(d => d.id !== id));
    toast.success('草稿文件已删除');
  };

  const handleResubmit = (feedback: ReviewFeedback) => {
    const nextDoc: Document = {
      id: `resubmitted_${feedback.id}`,
      intermediaryType: myType,
      name: feedback.fileName?.replace(/(\.[^.]+)?$/, '_补正版$1') || `${feedback.assetCode}_补正文件.pdf`,
      type: inferTypeFromFileName(feedback.fileName || feedback.title, myType),
      project: feedback.assetName,
      client: '发行方协作任务',
      status: 'submitted',
      version: 'v2.0',
      updatedAt: new Date().toLocaleDateString('zh-CN'),
      size: '2.4 MB',
      sourceAssetId: feedback.assetId,
      sourceTask: feedback.title,
    };

    setDocuments(prev => [nextDoc, ...prev.filter(item => item.id !== `feedback_${feedback.id}_0`)]);
    markReviewFeedbackResubmitted(feedback.id);
    updateIssuerTaskAssignmentsForAssetAndType(feedback.assetId, myType, { status: 'in_progress' });
    setReviewFeedbacks(getReviewFeedbacksForAudience(myType));
    toast.success('补正文件已重新提交', {
      description: `${feedback.assetName} 的补正资料已回到审核流转中。`,
    });
  };

  const handleUploadSubmit = (payload: DemoUploadPayload) => {
    if (!uploadDraft.project || !uploadDraft.taskName) {
      toast.error('请先选择关联项目和任务名称');
      return;
    }
    const selectedProject = projectOptions.find((item) => item.project === uploadDraft.project);
    const newDoc: Document = {
      id: String(Date.now()),
      intermediaryType: myType,
      name: payload.fileName,
      type: inferTypeFromFileName(uploadDraft.taskName, myType),
      project: uploadDraft.project,
      client: selectedProject?.client || '发行方',
      status: 'submitted',
      version: payload.versionNote ? 'v1.1' : 'v1.0',
      updatedAt: new Date().toLocaleDateString('zh-CN'),
      size: `${payload.sizeMb.toFixed(1)} MB`,
      sourceTask: uploadDraft.taskName,
    };
    setDocuments(prev => [newDoc, ...prev]);
    setShowUploadDialog(false);
    setUploadDraft({ project: '', taskName: '' });
    toast.success('文件已上传并提交', {
      description: `${newDoc.project} / ${newDoc.sourceTask} 已新增一份待审核资料，单文件大小 ${payload.sizeMb.toFixed(1)} MB。`,
    });
  };

  const typeLabel = (t: string) => {
    switch (t) {
      case 'legal_opinion': return '法律意见书';
      case 'audit_report': return '审计报告';
      case 'valuation_report': return '估值报告';
      case 'compliance_cert': return '合规认证';
      case 'security_audit_report': return '安全审计报告';
      case 'operation_report': return '运营报告';
      case 'wallet_filing': return '钱包报备文件';
      case 'agreement': return '合作协议';
      default: return '其他资料';
    }
  };

  const statusLabel = (s: string) => {
    return getStatusLabel('file', s);
  };

  const statusColor = (s: string) => {
    return getStatusClassName('file', s);
  };

  const fileWorkflowPrimaryAction = reviewFeedbacks.length > 0
    ? {
        label: '当前主动作：补正被驳回文件并重新提交',
        hint: '存在被驳回资料时，优先处理补正说明并重新提交，文件会重新回到发行方确认或平台审核流程。',
      }
    : roleDocuments.some((doc) => doc.status === 'draft')
      ? {
          label: '当前主动作：完善草稿并提交资料',
          hint: '当前仍有草稿文件未提交，请优先补齐项目、任务归属与文件内容后提交审核。',
        }
      : roleDocuments.some((doc) => doc.status === 'under_review')
        ? {
            label: '当前主动作：跟进审核中的资料反馈',
            hint: '已有资料进入审核阶段，请重点关注发行方或管理后台的审核反馈与后续补件动作。',
          }
        : roleDocuments.some((doc) => doc.status === 'submitted')
          ? {
              label: '当前主动作：查看已提交资料的流转状态',
              hint: '当前提交资料已进入流转阶段，可结合项目上下文继续补充关联任务资料或等待审核结论。',
            }
          : {
              label: '当前主动作：维护可复用的归档资料',
              hint: '当前没有待补正或待提交资料，可优先整理已归档文件，为后续任务处理复用做准备。',
            };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">资料中心</h1>
          <p className="mt-1 text-gray-500">围绕同一条 RWA 发行协作主线统一查看草稿、已提交资料、审核反馈与归档文件，聚焦“资料提交 - 审核 - 归档复用”。</p>
        </div>
 </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-gray-900">当前项目上下文</p>
 <p className="text-xs text-gray-500">切换项目后，“报告交付 / 资料中心”会保持一致，便于连续提交与复用资料。</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={projectContext} onValueChange={(v) => setProjectContext(v)}>
                <SelectTrigger className="w-[280px]"><SelectValue placeholder="选择项目" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部项目</SelectItem>
                  {projectOptions.map((option) => (
                    <SelectItem key={option.project} value={option.project}>
                      {option.project}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
 <Button asChild variant="outline" size="sm" className="gap-1">
                <Link href={buildHref('/intermediary/reports')}>
                  <FolderSync className="h-3.5 w-3.5" />
                  报告交付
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

      {reviewFeedbacks.length > 0 && (
        <Card className="border-rose-200 bg-rose-50">
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-rose-600" />
                <div>
                  <p className="font-semibold text-rose-900">待补正文件提醒</p>
                  <p className="text-xs text-rose-700">以下文件已被管理后台驳回，补正后会重新回到发行方确认/平台审核流程。</p>
                </div>
              </div>
              <Badge className="bg-rose-100 text-rose-700">{reviewFeedbacks.length} 份文件待补</Badge>
            </div>
            <div className="space-y-2">
              {reviewFeedbacks.map(feedback => (
                <div key={feedback.id} className="rounded-lg border border-rose-100 bg-white p-3">
                  <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{feedback.assetCode} · {feedback.assetName}</p>
                      {feedback.fileName && (
                        <p className="mt-1 text-xs text-gray-700"><span className="font-semibold">被驳回文件：</span>{feedback.fileName}</p>
                      )}
                      <p className="mt-1 text-xs text-rose-700"><span className="font-semibold">驳回原因：</span>{feedback.reason}</p>
                    </div>
                    <Button size="sm" className="gap-1" onClick={() => handleResubmit(feedback)}>
                      <FolderSync className="h-3.5 w-3.5" />
                      补正并重新提交
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="rounded-lg bg-gray-100 p-2"><FileText className="h-5 w-5 text-gray-600" /></div>
            <div><p className="text-sm text-gray-500">草稿待提交</p><p className="text-xl font-bold">{roleDocuments.filter(d => d.status === 'draft').length}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="rounded-lg bg-blue-100 p-2"><Upload className="h-5 w-5 text-blue-600" /></div>
            <div><p className="text-sm text-gray-500">已提交</p><p className="text-xl font-bold">{roleDocuments.filter(d => d.status === 'submitted').length}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="rounded-lg bg-amber-100 p-2"><Clock className="h-5 w-5 text-amber-600" /></div>
            <div><p className="text-sm text-gray-500">审核中</p><p className="text-xl font-bold">{roleDocuments.filter(d => d.status === 'under_review').length}</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="rounded-lg bg-emerald-100 p-2"><CheckCircle2 className="h-5 w-5 text-emerald-600" /></div>
            <div><p className="text-sm text-gray-500">已归档</p><p className="text-xl font-bold">{roleDocuments.filter(d => d.status === 'final').length}</p></div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">关联项目筛选</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_180px_180px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="搜索资料名称 / 项目 / 发行方"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={projectContext} onValueChange={(v) => setProjectContext(v)}>
              <SelectTrigger><SelectValue placeholder="按项目筛选" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部项目</SelectItem>
                {projectOptions.map((option) => (
                  <SelectItem key={option.project} value={option.project}>
                    {option.project}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger><SelectValue placeholder="按状态筛选" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                <SelectItem value="draft">草稿待提交</SelectItem>
                <SelectItem value="submitted">已提交</SelectItem>
                <SelectItem value="under_review">审核中</SelectItem>
                <SelectItem value="final">已归档</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {projectContext !== 'all' && (
            <div className="flex items-center justify-between rounded-lg border bg-slate-50 px-3 py-2 text-xs text-gray-600">
              <span>当前仅查看项目：{projectContext}</span>
              <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setProjectContext('all')}>
                清除项目筛选
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">文件列表</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {visibleDocuments.map(doc => (
              <div key={doc.id} className="rounded-lg border p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <FileText className="mt-0.5 h-5 w-5 text-gray-400" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium">{doc.name}</p>
                        <Badge variant="outline" className="text-xs">{typeLabel(doc.type)}</Badge>
                        <Badge className={statusColor(doc.status)}>{statusLabel(doc.status)}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-gray-500">{doc.project} | {doc.client} | {doc.version} | {doc.size} | 更新: {doc.updatedAt}</p>
                      {doc.sourceTask && <p className="mt-1 text-xs text-gray-500">关联任务：{doc.sourceTask}</p>}
                      {doc.rejectReason && (
                        <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                          <span className="font-medium">补正说明：</span>{doc.rejectReason}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => { setSelectedDoc(doc); setShowPreviewDialog(true); }} className="gap-1">
                      <Eye className="h-3 w-3" />预览
                    </Button>
                    {doc.status === 'draft' && (
                      <Button size="sm" variant="outline" onClick={() => { setSelectedDoc(doc); setShowEditDialog(true); }} className="gap-1">
                        <Edit3 className="h-3 w-3" />编辑
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => {
                      const blob = new Blob([`Document: ${doc.name}\nType: ${typeLabel(doc.type)}\nVersion: ${doc.version}`], { type: 'text/plain' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${doc.name}.txt`;
                      a.click();
                      URL.revokeObjectURL(url);
                      toast.success('文件下载已开始', {
                        description: doc.name,
                      });
                    }} className="gap-1">
                      <Download className="h-3 w-3" />下载
                    </Button>
                    {doc.status === 'draft' && (
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(doc.id)} className="text-red-500">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {visibleDocuments.length === 0 && (
              <div className="space-y-3 rounded-lg border border-dashed py-6 text-center text-sm text-gray-500">
                <p>当前筛选条件下暂无资料。</p>
                <div className="mx-auto grid max-w-3xl gap-2 px-4 text-left md:grid-cols-3">
                  {buildFallbackDocumentsByRole(myType, projectContext).map((doc) => (
                    <div key={`fallback_preview_${doc.id}`} className="rounded-lg border bg-slate-50 p-3">
                      <p className="text-sm font-medium text-gray-900">{doc.project}</p>
                      <p className="mt-1 text-xs text-gray-500">{doc.name}</p>
                      <p className="mt-1 text-xs text-gray-500">{doc.version} · {doc.updatedAt}</p>
                    </div>
                  ))}
                </div>
                <Button variant="outline" size="sm" onClick={() => { setSearch(''); setStatusFilter('all'); setProjectContext('all'); }}>
                  重置筛选并查看全部
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>上传文件</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3">
              <div>
                <p className="mb-2 text-xs font-medium text-gray-700">关联 RWA 项目</p>
                <Select
                  value={uploadDraft.project}
                  onValueChange={(value) => {
                    const nextTasks = taskOptionsByProject.get(value) || [];
                    setUploadDraft((prev) => ({
                      ...prev,
                      project: value,
                      taskName: nextTasks[0] || '',
                    }));
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="请选择关联项目" />
                  </SelectTrigger>
                  <SelectContent>
                    {projectOptions.map((option) => (
                      <SelectItem key={option.project} value={option.project}>
                        {option.project}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p className="mb-2 text-xs font-medium text-gray-700">关联任务名称</p>
                <Select
                  value={uploadDraft.taskName}
                  onValueChange={(value) => setUploadDraft((prev) => ({ ...prev, taskName: value }))}
                  disabled={!uploadDraft.project}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={uploadDraft.project ? '请选择关联任务' : '请先选择项目'} />
                  </SelectTrigger>
                  <SelectContent>
                    {uploadTaskOptions.map((taskName) => (
                      <SelectItem key={taskName} value={taskName}>
                        {taskName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DemoUploadCard
              title="上传交付文件"
              description="资料中心、任务详情、钱包报备和基金秘书披露文件共用中介后台上传规则。"
              acceptLabel={INTERMEDIARY_UPLOAD_ACCEPTED_FORMATS}
              maxSizeMb={INTERMEDIARY_UPLOAD_MAX_SIZE_MB}
              defaultFileName={
                uploadDraft.project && uploadDraft.taskName
                  ? `${uploadDraft.project}_${uploadDraft.taskName}_资料.pdf`
                  : '项目交付资料.pdf'
              }
              versionNote="本次提交将进入持牌券商审核与管理后台审核流。"
              buttonLabel="上传并提交"
              onSubmit={handleUploadSubmit}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUploadDialog(false)}>取消</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DocumentPreviewDialog
        open={showPreviewDialog}
        onOpenChange={setShowPreviewDialog}
        document={selectedDoc ? {
          id: selectedDoc.id,
          name: selectedDoc.name,
          typeLabel: typeLabel(selectedDoc.type),
          source: selectedDoc.project,
          updatedAt: selectedDoc.updatedAt,
          statusLabel: statusLabel(selectedDoc.status),
          description: selectedDoc.rejectReason ? `补正说明: ${selectedDoc.rejectReason}` : undefined,
          summary: '这里展示该文件的正文内容、批注与平台审核上下文，方便中介机构与发行方对照补正。',
          previewUrl: '/documents/sample-asset-document.pdf',
        } : null}
        description="中介机构可在此查看文件详情与审核状态。"
        showDownload={true}
        onDownload={() => {
          if (!selectedDoc) return;
          const blob = new Blob([`Document: ${selectedDoc.name}\nType: ${typeLabel(selectedDoc.type)}\nVersion: ${selectedDoc.version}`], { type: 'text/plain' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${selectedDoc.name}.txt`;
          a.click();
          URL.revokeObjectURL(url);
          toast.success('文件下载已开始', {
            description: selectedDoc.name,
          });
        }}
      />

      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>编辑文件 - {selectedDoc?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <textarea className="h-40 w-full rounded-lg border p-3 text-sm" placeholder="在此编辑文件内容..." defaultValue={`文件: ${selectedDoc?.name}\n类型: ${typeLabel(selectedDoc?.type || '')}\n版本: ${selectedDoc?.version}\n\n[文件正文内容区域]`} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>取消</Button>
            <Button onClick={() => {
              setShowEditDialog(false);
              toast.success('文件草稿已保存', {
                description: selectedDoc?.name || '当前文件',
              });
            }}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
