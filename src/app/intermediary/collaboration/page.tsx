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
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';
import { assignTaskAndNotify } from '@/lib/issuer-service-provider-ops';
import {
  getStoredIssuerTaskAssignments,
  updateIssuerTaskAssignmentById,
  type IssuerTaskAssignment,
} from '@/lib/intermediary-task-assignments';
import { getAllApprovedIntermediaries, INTERMEDIARY_TYPE_CONFIG } from '@/lib/intermediary-utils';
import { getStoredProducts } from '@/lib/product-utils';
import { getStatusClassName, getStatusLabel } from '@/lib/status-dictionary';
import { Calendar, CheckCircle2, ClipboardList, Download, Eye, FileCheck2, Send, XCircle } from 'lucide-react';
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

export default function IntermediaryCollaborationPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [productId, setProductId] = useState('');
  const [intermediaryId, setIntermediaryId] = useState('');
  const [taskType, setTaskType] = useState('补充运营交付材料');
  const [taskDescription, setTaskDescription] = useState('请根据持牌券商运营复核要求补充当前 RWA 项目的专业交付材料。');
  const [dueDate, setDueDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    return date.toISOString().slice(0, 10);
  });
const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
const [selectedTask, setSelectedTask] = useState<CollaborationTask | null>(null);
const [previewFile, setPreviewFile] = useState<SubmittedTaskFile | null>(null);

  const products = useMemo(
    () => getStoredProducts().filter((product) => (product.serviceProviders || []).some((provider) => provider.type !== 'licensed_entity' && !provider.isRemoved)),
    [refreshKey],
  );
 const storedAssignments = useMemo(() => {
 void refreshKey;
 return getStoredIssuerTaskAssignments().filter((assignment) => assignment.intermediaryType !== 'licensed_entity');
 }, [refreshKey]);
 const assignments = useMemo(() => buildDemoCollaborationTasks(storedAssignments), [storedAssignments]);
  const providerDirectory = useMemo(() => getAllApprovedIntermediaries(), [refreshKey]);

  const effectiveProductId = productId || products[0]?.id || '';
  const selectedProduct = products.find((product) => product.id === effectiveProductId);
  const assignableProviders = useMemo(() => {
    const providerIds = new Set((selectedProduct?.serviceProviders || [])
      .filter((provider) => provider.type !== 'licensed_entity' && !provider.isRemoved)
      .map((provider) => provider.id));
    return providerDirectory.filter((provider) => providerIds.has(provider.id) && provider.type !== 'licensed_entity');
  }, [providerDirectory, selectedProduct]);
  const effectiveIntermediaryId = intermediaryId || assignableProviders[0]?.id || '';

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

 const submittedAssignments = assignments.filter((assignment) => getTaskBucket(assignment) === 'pendingReview');

  const publishTask = () => {
    const target = providerDirectory.find((provider) => provider.id === effectiveIntermediaryId);
    if (!selectedProduct || !target) {
      toast.error('请先选择 RWA 项目和目标中介机构');
      return;
    }
    if (!taskType.trim() || !taskDescription.trim() || !dueDate.trim()) {
      toast.error('请填写完整任务信息');
      return;
    }
    const created = assignTaskAndNotify({
      productId: selectedProduct.id,
      intermediary: target,
      taskType: taskType.trim(),
      description: taskDescription.trim(),
      dueDate,
      assignedBy: '持牌券商运营经理',
      deliverables: ['任务交付材料', '专业机构确认说明'],
    });
    if (!created) {
      toast.error('该机构类型暂不支持任务指派');
      return;
    }
    setIntermediaryId('');
    setRefreshKey((prev) => prev + 1);
    toast.success('协作任务已发布', {
      description: `${target.name} 将在中介机构任务中心收到「${taskType.trim()}」。`,
    });
  };

  const approveSubmittedTask = (assignment: IssuerTaskAssignment) => {
    toast.success('任务资料已确认', {
      description: `${assignment.intermediaryName} 提交的「${assignment.taskType}」已确认通过。`,
    });
  };

  const rejectSubmittedTask = (assignment: IssuerTaskAssignment) => {
    const reason = rejectReasons[assignment.id]?.trim();
    if (!reason) {
      toast.error('请填写驳回原因');
      return;
    }
    updateIssuerTaskAssignmentById(assignment.id, {
      status: 'blocked',
      rejectReason: reason,
      rejectedAt: new Date().toISOString(),
    });
    setRefreshKey((prev) => prev + 1);
 toast.success('已驳回任务资料', {
 description: `${assignment.intermediaryName} 将在任务中心看到驳回原因并重新提交。`,
 });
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
          <PhaseGoalBadge>一期</PhaseGoalBadge>
        </div>
        <p className="mt-1 text-gray-500">持牌券商在这里给指定 RWA 项目的指定中介机构分配任务、审核提交资料，并查看各项目中介任务完成情况。</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Send className="h-5 w-5 text-emerald-600" />
            分配中介机构任务
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 lg:grid-cols-4">
          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-500">RWA 项目</p>
            <Select value={effectiveProductId} onValueChange={(value) => { setProductId(value); setIntermediaryId(''); }}>
              <SelectTrigger><SelectValue placeholder="选择 RWA 项目" /></SelectTrigger>
              <SelectContent>
                {products.map((product) => <SelectItem key={product.id} value={product.id}>{product.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-500">中介机构</p>
            <Select value={effectiveIntermediaryId} onValueChange={setIntermediaryId}>
              <SelectTrigger><SelectValue placeholder="选择中介机构" /></SelectTrigger>
              <SelectContent>
                {assignableProviders.map((provider) => (
                  <SelectItem key={provider.id} value={provider.id}>
                    {provider.name} · {INTERMEDIARY_TYPE_CONFIG[provider.type].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-500">任务名称</p>
            <Input value={taskType} onChange={(event) => setTaskType(event.target.value)} />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-gray-500">截止日期</p>
            <Input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
          </div>
          <div className="space-y-2 lg:col-span-4">
            <p className="text-xs font-medium text-gray-500">任务说明</p>
            <Textarea value={taskDescription} onChange={(event) => setTaskDescription(event.target.value)} className="min-h-20" />
          </div>
          <div className="flex justify-end lg:col-span-4">
            <Button onClick={publishTask} className="gap-2">
              <ClipboardList className="h-4 w-4" />
              发布任务
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileCheck2 className="h-5 w-5 text-blue-600" />
            任务资料审核
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {submittedAssignments.map((assignment) => (
            <div key={assignment.id} className="rounded-lg border p-3">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-gray-900">{assignment.assetName} · {assignment.taskType}</p>
                    <Badge variant="outline">{assignment.intermediaryName}</Badge>
                    <Badge className={getStatusClassName('task', assignment.status)}>{getStatusLabel('task', assignment.status)}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{assignment.description}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-gray-400"><Calendar className="h-3 w-3" /> 截止日期 {assignment.dueDate}</p>
                </div>
                <div className="flex flex-col gap-2 lg:w-[360px]">
                  <Input
                    placeholder="驳回时填写原因，例如资料缺少签章或版本不一致"
                    value={rejectReasons[assignment.id] || ''}
                    onChange={(event) => setRejectReasons((prev) => ({ ...prev, [assignment.id]: event.target.value }))}
                  />
	                  <div className="flex justify-end gap-2">
	                    <Button size="sm" variant="outline" className="gap-1" onClick={() => setSelectedTask(assignment)}>
	                      <Eye className="h-4 w-4" />
	                      查看
	                    </Button>
	                    <Button size="sm" variant="outline" className="gap-1" onClick={() => rejectSubmittedTask(assignment)}>
	                      <XCircle className="h-4 w-4" />
                      驳回
                    </Button>
                    <Button size="sm" className="gap-1" onClick={() => approveSubmittedTask(assignment)}>
                      <CheckCircle2 className="h-4 w-4" />
                      确认通过
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {submittedAssignments.length === 0 && (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-gray-500">暂无待审核的中介机构提交资料。</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">项目中介任务完成情况</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {projectSummaries.map((project) => (
            <div key={project.assetId} className="rounded-lg border">
              <div className="flex flex-col gap-3 border-b bg-gray-50 px-4 py-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="font-semibold text-gray-900">{project.assetName}</p>
                  <p className="text-xs text-gray-500">
                    总任务 {project.total} · 已完成 {project.approved.length} · 未完成 {project.unfinished.length} · 待审核 {project.pendingReview.length}
                  </p>
                </div>
                <Badge className={project.completionRate >= 80 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}>{project.completionRate}% 完成</Badge>
              </div>
              <div className="overflow-x-auto">
                <div className="min-w-[980px] divide-y">
                  <div className="grid grid-cols-[180px_240px_1fr_110px_120px_160px] gap-3 px-4 py-2 text-xs font-medium text-gray-500">
                    <span>负责机构</span>
                    <span>任务名称</span>
                    <span>任务描述</span>
                    <span>截止时间</span>
                    <span>完成时间</span>
                    <span>完成状态</span>
                  </div>
                  {sortCollaborationTasks(project.tasks).map((task) => {
                    const displayStatus = getTaskDisplayStatus(task);
                    return (
                    <div key={task.id} className="grid grid-cols-[180px_240px_1fr_110px_120px_160px] gap-3 px-4 py-3 text-sm">
                      <div>
                        <p className="font-medium text-gray-900">{task.intermediaryName}</p>
                        <p className="text-xs text-gray-500">{INTERMEDIARY_TYPE_CONFIG[task.intermediaryType].label}</p>
                      </div>
                      <p className="font-medium text-gray-900">{task.taskType}</p>
                      <div>
                        <p className="text-gray-600">{task.description}</p>
                        {task.rejectReason && <p className="mt-1 text-xs text-red-700">驳回原因：{task.rejectReason}</p>}
                      </div>
                      <span className="text-gray-600">{task.dueDate}</span>
                      <span className="text-gray-600">{getTaskCompletedAt(task)}</span>
                      <div className="flex items-center gap-2">
                        <Badge className={`w-fit ${displayStatus.className}`}>{displayStatus.label}</Badge>
                        {getTaskBucket(task) === 'approved' && (
                          <Button size="sm" variant="ghost" onClick={() => setSelectedTask(task)}>查看</Button>
                        )}
                      </div>
                    </div>
                  );})}
                </div>
              </div>
            </div>
          ))}
          {projectSummaries.length === 0 && (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-gray-500">暂无项目中介任务记录。</div>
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
