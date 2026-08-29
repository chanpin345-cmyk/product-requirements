'use client';

import { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DocumentPreviewDialog } from '@/components/common/document-preview-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { assignTaskAndNotify } from '@/lib/issuer-service-provider-ops';
import { getTaskTemplates, type TaskTemplate } from '@/lib/task-templates';
import {
  getStoredIssuerTaskAssignments,
  type IssuerTaskAssignment,
} from '@/lib/intermediary-task-assignments';
import { getAllApprovedIntermediaries, INTERMEDIARY_TYPE_CONFIG } from '@/lib/intermediary-utils';
import { getStoredProducts } from '@/lib/product-utils';
import { getStatusClassName, getStatusLabel } from '@/lib/status-dictionary';
import { ClipboardList, Download, Eye, Send, Search, LayoutTemplate, PencilLine, ChevronDown, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';

type CollaborationProviderType = Exclude<IssuerTaskAssignment['intermediaryType'], 'licensed_entity'>;
type CollaborationTask = IssuerTaskAssignment & {
  completedAt?: string;
  reviewStatus?: 'pending_review' | 'approved';
  submittedFiles?: Array<{ name: string; size: string; uploadedAt: string }>;
  submissionNote?: string;
};
type SubmittedTaskFile = NonNullable<CollaborationTask['submittedFiles']>[number];
type ProjectSummaryDraft = {
  assetId: string;
  assetName: string;
  total: number;
 approved: CollaborationTask[];
 unfinished: CollaborationTask[];
 pendingReview: CollaborationTask[];
  tasks: CollaborationTask[];
  intermediaries: Map<string, {
    id: string;
    name: string;
    type: CollaborationProviderType;
    approved: CollaborationTask[];
    unfinished: CollaborationTask[];
    pendingReview: CollaborationTask[];
  }>;
};

function buildDemoCollaborationTasks(assignments: IssuerTaskAssignment[]): CollaborationTask[] {
  const demoTasks: CollaborationTask[] = [
    {
      id: 'demo_collab_completed_1',
      assetId: 'demo_project_1',
      assetName: '香港核心商业物业收益权',
      assetCode: 'HK-CRE-001',
      assetLifecycleStatus: '待上线',
      intermediaryId: 'intermediary_6',
      intermediaryName: '维港基金秘书服务有限公司',
      intermediaryType: 'fund_secretary',
      taskType: '提交基金治理与披露材料',
      sourceNode: '机构协作',
      assignmentMode: 'broker_operation',
      description: '提交基金秘书治理文件、董事会纪要与收益披露确认表。',
      dueDate: '2026-06-20',
      assignedBy: '持牌券商运营经理',
      sourceRecord: 'DEMO-COLLAB-001',
status: 'completed',
deliverables: ['治理文件', '董事会纪要', '披露确认表'],
completedAt: '2026-06-18',
reviewStatus: 'approved',
submissionNote: '已完成基金治理文件、董事会纪要和收益披露确认表上传。',
submittedFiles: [
  { name: '基金治理文件_签章版.pdf', size: '2.4 MB', uploadedAt: '2026-06-18' },
  { name: '董事会纪要_202606.pdf', size: '1.1 MB', uploadedAt: '2026-06-18' },
],
    },
    {
      id: 'demo_collab_review_1',
      assetId: 'demo_project_1',
      assetName: '香港核心商业物业收益权',
      assetCode: 'HK-CRE-001',
      assetLifecycleStatus: '待上线',
      intermediaryId: 'intermediary_4',
      intermediaryName: '毕马威会计事务所',
      intermediaryType: 'accounting_firm',
      taskType: '提交审计与估值复核材料',
      sourceNode: '机构协作',
      assignmentMode: 'broker_operation',
      description: '补充底层物业现金流、估值模型和审计复核底稿。',
      dueDate: '2026-06-22',
      assignedBy: '持牌券商运营经理',
      sourceRecord: 'DEMO-COLLAB-002',
status: 'completed',
deliverables: ['估值模型', '审计复核底稿'],
completedAt: '2026-06-21',
reviewStatus: 'pending_review',
submissionNote: '已提交审计底稿和估值模型，等待持牌券商审核。',
submittedFiles: [
  { name: '估值模型复核表.xlsx', size: '860 KB', uploadedAt: '2026-06-21' },
  { name: '审计复核底稿.pdf', size: '3.2 MB', uploadedAt: '2026-06-21' },
],
    },
    {
      id: 'demo_collab_pending_1',
      assetId: 'demo_project_1',
      assetName: '香港核心商业物业收益权',
      assetCode: 'HK-CRE-001',
      assetLifecycleStatus: '待上线',
      intermediaryId: 'intermediary_3',
      intermediaryName: '环球律师事务所',
      intermediaryType: 'law_firm',
      taskType: '提交法律合规意见书',
      sourceNode: '机构协作',
      assignmentMode: 'broker_operation',
      description: '确认收益权转让结构、投资者适当性条款和风险揭示文本。',
      dueDate: '2026-06-25',
      assignedBy: '持牌券商运营经理',
      sourceRecord: 'DEMO-COLLAB-003',
      status: 'assigned',
      deliverables: ['法律意见书', '风险揭示条款'],
    },
    {
      id: 'demo_collab_rejected_1',
      assetId: 'demo_project_2',
      assetName: '亚太新能源优选基金',
      assetCode: 'APAC-NEF-002',
      assetLifecycleStatus: '整改中',
      intermediaryId: 'intermediary_5',
      intermediaryName: '安全链审计公司',
      intermediaryType: 'security_audit_firm',
      taskType: '补充智能合约复测结果',
      sourceNode: '机构协作',
      assignmentMode: 'broker_operation',
      description: '补充合约权限、暂停赎回逻辑和白名单同步脚本复测结果。',
      dueDate: '2026-06-24',
      assignedBy: '持牌券商运营经理',
      sourceRecord: 'DEMO-COLLAB-004',
      status: 'blocked',
      rejectReason: '复测报告缺少管理员权限变更记录，请补充后重新提交。',
      deliverables: ['复测报告', '权限变更记录'],
    },
    {
      id: 'demo_collab_in_progress_1',
      assetId: 'demo_project_2',
      assetName: '亚太新能源优选基金',
      assetCode: 'APAC-NEF-002',
      assetLifecycleStatus: '整改中',
      intermediaryId: 'intermediary_6',
      intermediaryName: '维港基金秘书服务有限公司',
      intermediaryType: 'fund_secretary',
      taskType: '维护 NAV 与分红披露',
      sourceNode: '机构协作',
      assignmentMode: 'broker_operation',
      description: '维护最近一期 NAV、预估年化收益和分红说明。',
      dueDate: '2026-06-28',
      assignedBy: '持牌券商运营经理',
      sourceRecord: 'DEMO-COLLAB-005',
      status: 'in_progress',
      deliverables: ['NAV 维护记录', '分红说明'],
    },
  ];

  const existingIds = new Set(assignments.map((assignment) => assignment.id));
  return [...assignments, ...demoTasks.filter((task) => !existingIds.has(task.id))];
}

function getTaskCompletedAt(task: CollaborationTask) {
  if (task.completedAt) return task.completedAt;
  if (task.status !== 'completed') return '未完成';
  return task.resubmittedAt?.slice(0, 10) || '已完成，时间待同步';
}

function getTaskBucket(task: CollaborationTask): 'unfinished' | 'pendingReview' | 'approved' {
  if (task.status !== 'completed') return 'unfinished';
  return task.reviewStatus === 'approved' ? 'approved' : 'pendingReview';
}

function getTaskDisplayStatus(task: CollaborationTask) {
  const bucket = getTaskBucket(task);
  if (bucket === 'approved') return { label: '已完成', className: 'bg-emerald-100 text-emerald-700' };
  if (bucket === 'pendingReview') return { label: '待审核', className: 'bg-blue-100 text-blue-700' };
  return { label: getStatusLabel('task', task.status), className: getStatusClassName('task', task.status) };
}

function sortCollaborationTasks(tasks: CollaborationTask[]) {
  const order = { unfinished: 0, pendingReview: 1, approved: 2 };
  return [...tasks].sort((a, b) => order[getTaskBucket(a)] - order[getTaskBucket(b)] || a.dueDate.localeCompare(b.dueDate));
}

type ProjectIntermediaryEntry = {
  id: string;
  name: string;
  type: CollaborationProviderType;
  approved: CollaborationTask[];
  unfinished: CollaborationTask[];
  pendingReview: CollaborationTask[];
};

function getProjectAllIntermediaries(
  assetId: string,
  assignmentIntermediaries: ProjectIntermediaryEntry[],
  products: ReturnType<typeof getStoredProducts>,
  providerDirectory: ReturnType<typeof getAllApprovedIntermediaries>,
): ProjectIntermediaryEntry[] {
  const product = products.find((p) => p.id === assetId);
  const serviceProviderIds = (product?.serviceProviders || [])
    .filter((p) => p.type !== 'licensed_entity' && !p.isRemoved)
    .map((p) => p.id);

  const merged = new Map<string, ProjectIntermediaryEntry>();

  for (const id of serviceProviderIds) {
    const provider = providerDirectory.find((p) => p.id === id);
    if (provider && provider.type !== 'licensed_entity') {
      merged.set(id, {
        id,
        name: provider.name,
        type: provider.type as CollaborationProviderType,
        approved: [],
        unfinished: [],
        pendingReview: [],
      });
    }
  }

  for (const intermediary of assignmentIntermediaries) {
    const existing = merged.get(intermediary.id);
    if (existing) {
      existing.approved = intermediary.approved;
      existing.unfinished = intermediary.unfinished;
      existing.pendingReview = intermediary.pendingReview;
    } else {
      merged.set(intermediary.id, { ...intermediary });
    }
  }

  const typeOrder: CollaborationProviderType[] = [
    'law_firm',
    'accounting_firm',
    'security_audit_firm',
    'fund_secretary',
    'contract_tech_firm',
  ];

  return Array.from(merged.values()).sort((a, b) => {
    const aTypeIndex = typeOrder.indexOf(a.type);
    const bTypeIndex = typeOrder.indexOf(b.type);
    return aTypeIndex - bTypeIndex || a.name.localeCompare(b.name);
  });
}

export default function IntermediaryCollaborationPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [productId, setProductId] = useState('');
  const [intermediaryId, setIntermediaryId] = useState('');
  const [assignIntermediaryType, setAssignIntermediaryType] = useState<CollaborationProviderType | ''>('');
  const [assignMode, setAssignMode] = useState<'template' | 'manual'>('template');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [taskType, setTaskType] = useState('补充运营交付材料');
  const [taskDescription, setTaskDescription] = useState('请根据持牌券商运营复核要求补充当前 RWA 项目的专业交付材料。');
  const [dueDate, setDueDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    return date.toISOString().slice(0, 10);
  });
const [selectedTask, setSelectedTask] = useState<CollaborationTask | null>(null);
const [previewFile, setPreviewFile] = useState<SubmittedTaskFile | null>(null);
const [searchKeyword, setSearchKeyword] = useState('');
const [statusFilter, setStatusFilter] = useState<'all' | 'unfinished' | 'in_progress' | 'approved' | 'pending_review'>('all');
const [expandedIntermediaries, setExpandedIntermediaries] = useState<Set<string>>(new Set());

const toggleIntermediaryExpanded = (key: string) => {
  setExpandedIntermediaries((prev) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });
};

  const products = useMemo(
    () => getStoredProducts().filter((product) => (product.serviceProviders || []).some((provider) => provider.type !== 'licensed_entity' && !provider.isRemoved)),
    // refreshKey 有意保留：手动刷新时强制从 storage 重读
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refreshKey],
  );
 const storedAssignments = useMemo(() => {
 void refreshKey;
 return getStoredIssuerTaskAssignments().filter((assignment) => assignment.intermediaryType !== 'licensed_entity');
 }, [refreshKey]);
 const assignments = useMemo(() => buildDemoCollaborationTasks(storedAssignments), [storedAssignments]);
   // refreshKey 有意保留：手动刷新时强制从 storage 重读
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const providerDirectory = useMemo(() => getAllApprovedIntermediaries(), [refreshKey]);

  // refreshKey 有意保留：手动刷新时强制从 storage 重读
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const taskTemplates = useMemo(() => getTaskTemplates().filter((t) => t.isEnabled), [refreshKey]);
  const selectedTemplate = useMemo(
    () => taskTemplates.find((t) => t.id === selectedTemplateId) || null,
    [taskTemplates, selectedTemplateId],
  );
  const effectiveProductId = productId || products[0]?.id || '';
  const selectedProduct = products.find((product) => product.id === effectiveProductId);
  const projectProviders = useMemo(() => {
    const providerIds = new Set((selectedProduct?.serviceProviders || [])
      .filter((provider) => provider.type !== 'licensed_entity' && !provider.isRemoved)
      .map((provider) => provider.id));
    return providerDirectory.filter((provider) => providerIds.has(provider.id) && provider.type !== 'licensed_entity');
  }, [providerDirectory, selectedProduct]);

  const availableProviders = useMemo(() => {
    const projectIds = new Set(projectProviders.map((p) => p.id));
    const extras = providerDirectory.filter((provider) =>
      !projectIds.has(provider.id) && provider.type !== 'licensed_entity',
    );
    return [...projectProviders, ...extras];
  }, [projectProviders, providerDirectory]);

  const assignableProviderTypes = useMemo(() => {
    const order: CollaborationProviderType[] = [
      'law_firm',
      'accounting_firm',
      'security_audit_firm',
      'fund_secretary',
      'contract_tech_firm',
    ];
    const present = new Set(availableProviders.map((p) => p.type));
    return order.filter((type) => present.has(type));
  }, [availableProviders]);

  const assignableProviders = useMemo(() => {
    if (!assignIntermediaryType) return availableProviders;
    return availableProviders.filter((p) => p.type === assignIntermediaryType);
  }, [availableProviders, assignIntermediaryType]);
  const effectiveIntermediaryId = intermediaryId || assignableProviders[0]?.id || '';

  const filteredTaskTemplates = useMemo(() => {
    if (!assignIntermediaryType) return taskTemplates;
    return taskTemplates.filter((tpl) => tpl.applicableIntermediaryTypes.includes(assignIntermediaryType));
  }, [taskTemplates, assignIntermediaryType]);

  const projectSummaries = useMemo(() => {
 const grouped = new Map<string, ProjectSummaryDraft>();

    assignments.forEach((assignment) => {
 const project: ProjectSummaryDraft = grouped.get(assignment.assetId) || {
        assetId: assignment.assetId,
        assetName: assignment.assetName,
 total: 0,
 approved: [],
 unfinished: [],
 pendingReview: [],
 tasks: [],
 intermediaries: new Map(),
 };
 project.total += 1;
 project.tasks.push(assignment);
 const bucket = getTaskBucket(assignment);
 project[bucket].push(assignment);

      const provider = project.intermediaries.get(assignment.intermediaryId) || {
        id: assignment.intermediaryId,
        name: assignment.intermediaryName,
        type: assignment.intermediaryType as CollaborationProviderType,
        approved: [],
        unfinished: [],
        pendingReview: [],
      };
 const providerBucket = getTaskBucket(assignment);
 if (providerBucket === 'approved') provider.approved.push(assignment);
 else if (providerBucket === 'pendingReview') provider.pendingReview.push(assignment);
 else provider.unfinished.push(assignment);
      project.intermediaries.set(assignment.intermediaryId, provider);
      grouped.set(assignment.assetId, project);
    });

    return Array.from(grouped.values()).map((project) => ({
      ...project,
 completionRate: project.total ? Math.round((project.approved.length / project.total) * 100) : 0,
      intermediaries: Array.from(project.intermediaries.values()),
    }));
  }, [assignments]);

  const filteredProjectSummaries = useMemo(() => {
    const keyword = searchKeyword.trim().toLowerCase();
    return projectSummaries
      .map((project) => {
        const projectMatched = !keyword || project.assetName.toLowerCase().includes(keyword);
        const filteredTasks = project.tasks.filter((task) => {
          const taskMatched = !keyword || projectMatched
            || task.taskType.toLowerCase().includes(keyword)
            || task.intermediaryName.toLowerCase().includes(keyword);
          const bucket = getTaskBucket(task);
          const statusMatched = statusFilter === 'all'
            || (statusFilter === 'unfinished' && bucket === 'unfinished')
            || (statusFilter === 'in_progress' && task.status === 'in_progress')
            || (statusFilter === 'pending_review' && bucket === 'pendingReview')
            || (statusFilter === 'approved' && bucket === 'approved');
          return taskMatched && statusMatched;
        });
        const approved = filteredTasks.filter((t) => getTaskBucket(t) === 'approved');
        const unfinished = filteredTasks.filter((t) => getTaskBucket(t) === 'unfinished');
        const pendingReview = filteredTasks.filter((t) => getTaskBucket(t) === 'pendingReview');
        return {
          ...project,
          tasks: filteredTasks,
          total: filteredTasks.length,
          approved,
          unfinished,
          pendingReview,
          completionRate: filteredTasks.length ? Math.round((approved.length / filteredTasks.length) * 100) : 0,
        };
      })
      .filter((project) => project.tasks.length > 0);
  }, [projectSummaries, searchKeyword, statusFilter]);

 const publishTask = () => {
    const target = providerDirectory.find((provider) => provider.id === effectiveIntermediaryId);
    if (!selectedProduct || !target) {
      toast.error('请先选择 RWA 项目和目标中介机构');
      return;
    }
    if (!taskType.trim() || !taskDescription.trim()) {
      toast.error('请填写完整任务信息');
      return;
    }
    const deliverables = assignMode === 'template' && selectedTemplate
      ? (selectedTemplate.deliverables.length > 0 ? selectedTemplate.deliverables : ['任务交付材料'])
      : ['任务交付材料', '专业机构确认说明'];
    const created = assignTaskAndNotify({
      productId: selectedProduct.id,
      intermediary: target,
      taskType: taskType.trim(),
      description: taskDescription.trim(),
      dueDate,
      assignedBy: '持牌券商运营经理',
      deliverables,
    });
    if (!created) {
      toast.error('该机构类型暂不支持任务指派');
      return;
    }
    setIntermediaryId('');
    setSelectedTemplateId('');
    setRefreshKey((prev) => prev + 1);
    toast.success('协作任务已发布', {
      description: `${target.name} 将在中介机构任务中心收到「${taskType.trim()}」。`,
    });
  };

  const handleSelectTemplate = (template: TaskTemplate | null) => {
    if (!template) {
      setSelectedTemplateId('');
      return;
    }
    setSelectedTemplateId(template.id);
    setTaskType(template.taskType || template.name);
    setTaskDescription(template.taskDescriptionTemplate || template.description || '');
    const offsetDays = template.dueDateOffsetDays > 0 ? template.dueDateOffsetDays : 7;
    const date = new Date();
    date.setDate(date.getDate() + offsetDays);
    setDueDate(date.toISOString().slice(0, 10));
  };

const downloadSubmittedFile = (file: SubmittedTaskFile) => {
const blob = new Blob([
`文件名称：${file.name}\n文件大小：${file.size}\n上传时间：${file.uploadedAt}\n\n当前下载内容为任务文件摘要。`,
], { type: 'application/pdf' });
const url = URL.createObjectURL(blob);
const anchor = document.createElement('a');
anchor.href = url;
anchor.download = file.name;
anchor.click();
URL.revokeObjectURL(url);
toast.success('文件下载已开始', { description: file.name });
};

return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900">机构协作</h1>
        </div>
        <p className="mt-1 text-gray-500">持牌券商在这里给指定 RWA 项目的指定中介机构分配任务，并查看各项目中介任务完成情况。</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Send className="h-5 w-5 text-emerald-600" />
            分配中介机构任务
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1">
            <button
              type="button"
              onClick={() => setAssignMode('template')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                assignMode === 'template' ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <LayoutTemplate className="h-4 w-4" />
              选择模板指派
            </button>
            <button
              type="button"
              onClick={() => setAssignMode('manual')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                assignMode === 'manual' ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <PencilLine className="h-4 w-4" />
              直接输入任务
            </button>
          </div>

          <div className="grid gap-3 lg:grid-cols-3">
            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-500">RWA 项目</p>
              <Select value={effectiveProductId} onValueChange={(value) => { setProductId(value); setIntermediaryId(''); setAssignIntermediaryType(''); }}>
                <SelectTrigger><SelectValue placeholder="选择 RWA 项目" /></SelectTrigger>
                <SelectContent>
                  {products.map((product) => <SelectItem key={product.id} value={product.id}>{product.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-500">中介类型</p>
              <Select value={assignIntermediaryType} onValueChange={(value) => { setAssignIntermediaryType(value as CollaborationProviderType); setIntermediaryId(''); }}>
                <SelectTrigger><SelectValue placeholder="选择中介类型" /></SelectTrigger>
                <SelectContent>
                  {assignableProviderTypes.map((type) => (
                    <SelectItem key={type} value={type}>{INTERMEDIARY_TYPE_CONFIG[type].label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-500">中介机构</p>
              <Select value={effectiveIntermediaryId} onValueChange={setIntermediaryId}>
                <SelectTrigger><SelectValue placeholder={assignIntermediaryType ? '请选择中介机构' : '请先选择中介类型'} /></SelectTrigger>
                <SelectContent>
                  {assignableProviders.map((provider) => (
                    <SelectItem key={provider.id} value={provider.id}>
                      {provider.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {assignMode === 'template' ? (
            <div className="space-y-3">
              <div className="space-y-2">
                <p className="text-xs font-medium text-gray-500">选择任务模板</p>
                <Select value={selectedTemplateId} onValueChange={(value) => {
                  const tpl = taskTemplates.find((t) => t.id === value) || null;
                  handleSelectTemplate(tpl);
                }}>
                  <SelectTrigger><SelectValue placeholder={assignIntermediaryType ? `已按「${INTERMEDIARY_TYPE_CONFIG[assignIntermediaryType].label}」筛选模板` : '选择已启用的任务模板'} /></SelectTrigger>
                  <SelectContent>
                    {filteredTaskTemplates.length === 0 ? (
                      <SelectItem value="_empty" disabled>
                        {assignIntermediaryType
                          ? `暂无适用「${INTERMEDIARY_TYPE_CONFIG[assignIntermediaryType].label}」的模板，可切换「直接输入任务」`
                          : '暂无可用模板，请先在「任务模板管理」中创建'}
                      </SelectItem>
                    ) : (
                      filteredTaskTemplates.map((tpl) => (
                        <SelectItem key={tpl.id} value={tpl.id}>
                          {tpl.name} · {tpl.taskType}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              {selectedTemplate && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs text-emerald-900">
                  <p className="font-medium">{selectedTemplate.name}</p>
                  {selectedTemplate.description && <p className="mt-1 text-emerald-700">{selectedTemplate.description}</p>}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Badge variant="outline" className="border-emerald-200 bg-white text-emerald-700">
                      截止偏移 {selectedTemplate.dueDateOffsetDays} 天
                    </Badge>
                    {selectedTemplate.deliverables.slice(0, 3).map((d) => (
                      <Badge key={d} variant="outline" className="border-emerald-200 bg-white text-emerald-700">
                        交付：{d}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}

          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-500">任务名称</p>
            <Input
              value={taskType}
              onChange={(event) => setTaskType(event.target.value)}
              placeholder={assignMode === 'template' ? '选择模板后自动填充，可修改' : '请输入任务名称'}
            />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-500">任务说明</p>
            <Textarea
              value={taskDescription}
              onChange={(event) => setTaskDescription(event.target.value)}
              className="min-h-20"
              placeholder={assignMode === 'template' ? '选择模板后自动填充，可修改' : '请输入任务说明'}
            />
          </div>
          <div className="flex justify-end">
            <Button onClick={publishTask} className="gap-2">
              <ClipboardList className="h-4 w-4" />
              发布任务
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">项目中介任务完成情况</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder="搜索项目名称 / 任务名称 / 负责机构"
                value={searchKeyword}
                onChange={(event) => setSearchKeyword(event.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
              <SelectTrigger><SelectValue placeholder="按状态筛选" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部状态</SelectItem>
                <SelectItem value="unfinished">未完成</SelectItem>
                <SelectItem value="in_progress">进行中</SelectItem>
                <SelectItem value="pending_review">待审核</SelectItem>
                <SelectItem value="approved">已完成</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {filteredProjectSummaries.map((project) => {
            const allIntermediaries = getProjectAllIntermediaries(
              project.assetId,
              project.intermediaries,
              products,
              providerDirectory,
            );
            return (
            <div key={project.assetId} className="rounded-lg border">
              <div className="flex flex-col gap-3 border-b bg-gray-50 px-4 py-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="font-semibold text-gray-900">{project.assetName}</p>
                  <p className="text-xs text-gray-500">
                    当前筛选下：总任务 {project.total} · 已完成 {project.approved.length} · 未完成 {project.unfinished.length} · 待审核 {project.pendingReview.length} · 中介机构 {allIntermediaries.length}
                  </p>
                </div>
                <Badge className={project.completionRate >= 80 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}>{project.completionRate}% 完成</Badge>
              </div>
              <div className="divide-y">
                {allIntermediaries.map((intermediary) => {
                  const intermediaryTasks = project.tasks.filter((t) => t.intermediaryId === intermediary.id);
                  const totalTasks = intermediaryTasks.length;
                  const completedCount = intermediaryTasks.filter((t) => getTaskBucket(t) === 'approved').length;
                  const pendingCount = intermediaryTasks.filter((t) => getTaskBucket(t) === 'pendingReview').length;
                  const unfinishedCount = totalTasks - completedCount - pendingCount;
                  const expandKey = `${project.assetId}_${intermediary.id}`;
                  const isExpanded = expandedIntermediaries.has(expandKey);
                  return (
                    <div key={intermediary.id}>
                      <button
                        type="button"
                        onClick={() => toggleIntermediaryExpanded(expandKey)}
                        className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-gray-50"
                      >
                        <div className="flex items-center gap-2">
                          {isExpanded
                            ? <ChevronDown className="h-4 w-4 text-gray-400" />
                            : <ChevronRight className="h-4 w-4 text-gray-400" />}
                          <div>
                            <p className="font-medium text-gray-900">{intermediary.name}</p>
                            <p className="text-xs text-gray-500">{INTERMEDIARY_TYPE_CONFIG[intermediary.type].label}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          {totalTasks > 0 ? (
                            <span>{totalTasks} 个任务 · 已完成 {completedCount} · 未完成 {unfinishedCount} · 待审核 {pendingCount}</span>
                          ) : (
                            <span className="text-gray-400">暂无任务</span>
                          )}
                          {totalTasks > 0 && (
                            <Badge className={completedCount === totalTasks
                              ? 'bg-emerald-100 text-emerald-700'
                              : completedCount > 0
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-slate-100 text-slate-700'}>
                              {Math.round((completedCount / totalTasks) * 100)}%
                            </Badge>
                          )}
                        </div>
                      </button>
                      {isExpanded && totalTasks > 0 && (
                        <div className="space-y-2 bg-gray-50/50 px-4 pb-3 pt-1">
                          {sortCollaborationTasks(intermediaryTasks).map((task) => {
                            const displayStatus = getTaskDisplayStatus(task);
                            return (
                              <div key={task.id} className="rounded-lg border bg-white p-3">
                                <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                                  <div className="flex-1 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="font-medium text-gray-900">{task.taskType}</p>
                                      <Badge className={`w-fit ${displayStatus.className}`}>{displayStatus.label}</Badge>
                                    </div>
                                    <p className="text-sm text-gray-600">{task.description}</p>
                                    {task.rejectReason && <p className="text-xs text-red-700">驳回原因：{task.rejectReason}</p>}
                                  </div>
                                  <div className="flex flex-row flex-wrap items-center gap-3 text-xs text-gray-500 md:flex-col md:items-end md:gap-1">
                                    <span>截止：{task.dueDate}</span>
                                    <span>完成：{getTaskCompletedAt(task)}</span>
                                    {getTaskBucket(task) === 'approved' && (
                                      <Button size="sm" variant="ghost" className="h-7" onClick={() => setSelectedTask(task)}>查看</Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {isExpanded && totalTasks === 0 && (
                        <div className="bg-gray-50/50 px-4 pb-3 text-center text-xs text-gray-400">该机构当前筛选下暂无任务</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            );
          })}
          {filteredProjectSummaries.length === 0 && (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-gray-500">当前检索条件下暂无匹配的项目中介任务记录。</div>
          )}
        </CardContent>
 </Card>

 <Dialog open={!!selectedTask} onOpenChange={(open) => !open && setSelectedTask(null)}>
 <DialogContent className="max-w-3xl">
 <DialogHeader>
 <DialogTitle>任务资料详情</DialogTitle>
 </DialogHeader>
 {selectedTask && (
 <div className="space-y-4">
 <div className="rounded-lg border bg-gray-50 p-4">
 <div className="flex flex-wrap items-start justify-between gap-3">
 <div>
 <p className="text-xs text-gray-500">RWA 项目</p>
 <p className="mt-1 font-semibold text-gray-900">{selectedTask.assetName}</p>
 </div>
 <Badge className={getTaskDisplayStatus(selectedTask).className}>{getTaskDisplayStatus(selectedTask).label}</Badge>
 </div>
 <div className="mt-4 grid gap-4 md:grid-cols-2">
 <div><p className="text-xs text-gray-500">任务名称</p><p className="font-medium">{selectedTask.taskType}</p></div>
 <div><p className="text-xs text-gray-500">负责机构</p><p className="font-medium">{selectedTask.intermediaryName}</p></div>
 <div><p className="text-xs text-gray-500">机构类型</p><p className="font-medium">{INTERMEDIARY_TYPE_CONFIG[selectedTask.intermediaryType].label}</p></div>
 <div><p className="text-xs text-gray-500">截止时间</p><p className="font-medium">{selectedTask.dueDate}</p></div>
 <div><p className="text-xs text-gray-500">完成时间</p><p className="font-medium">{getTaskCompletedAt(selectedTask)}</p></div>
 <div><p className="text-xs text-gray-500">指派人</p><p className="font-medium">{selectedTask.assignedBy}</p></div>
 </div>
 <div className="mt-4">
 <p className="text-xs text-gray-500">任务描述</p>
 <p className="mt-1 text-sm leading-6 text-gray-700">{selectedTask.description}</p>
 </div>
 {selectedTask.submissionNote && (
 <div className="mt-4">
 <p className="text-xs text-gray-500">提交说明</p>
 <p className="mt-1 text-sm leading-6 text-gray-700">{selectedTask.submissionNote}</p>
 </div>
 )}
 </div>
 <div className="rounded-lg border p-4">
 <p className="text-sm font-semibold text-gray-900">中介机构上传的任务资料 / 文件</p>
 <div className="mt-3 space-y-2">
 {(selectedTask.submittedFiles || []).map((file) => (
 <div key={file.name} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2 text-sm">
<span className="font-medium text-gray-900">{file.name}</span>
<div className="flex flex-wrap items-center gap-2">
<span className="text-gray-500">{file.size} · 上传时间 {file.uploadedAt}</span>
<Button size="sm" variant="outline" className="gap-1" onClick={() => setPreviewFile(file)}>
<Eye className="h-3.5 w-3.5" />
在线查看
</Button>
<Button size="sm" variant="outline" className="gap-1" onClick={() => downloadSubmittedFile(file)}>
<Download className="h-3.5 w-3.5" />
下载
</Button>
</div>
 </div>
 ))}
 {(!selectedTask.submittedFiles || selectedTask.submittedFiles.length === 0) && (
 <p className="text-sm text-gray-500">暂无上传文件记录。</p>
 )}
 </div>
 </div>
 </div>
 )}
</DialogContent>
</Dialog>

      <DocumentPreviewDialog
        open={!!previewFile}
        onOpenChange={(open) => !open && setPreviewFile(null)}
        document={previewFile ? {
          name: previewFile.name,
          typeLabel: '任务资料',
          updatedAt: previewFile.uploadedAt,
          status: 'approved' as const,
          summary: '这里展示 PDF 在线预览内容。接入文件服务后，此区域可替换为 PDF iframe、对象存储预签名 URL 或文档预览服务。',
          description: `文件大小: ${previewFile.size}`,
          previewUrl: '/documents/sample-asset-document.pdf',
        } : null}
        description="在线查看任务资料"
        showDownload={true}
        onDownload={() => previewFile && downloadSubmittedFile(previewFile)}
      />
</div>
  );
}
