'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronRight,
  BellRing,
  CalendarDays,
  ClipboardPen,
  RotateCcw,
  Search,
  Shield,
  Scale,
  BarChart3,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  Download,
  PlusCircle,
  ClipboardList,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { useAuth, type IssuerUser } from '@/contexts/auth-context';
import { toast } from 'sonner';
import { PendingActivationEmptyState } from '@/components/common/pending-activation-empty-state';
import {
  ASSIGNABLE_INTERMEDIARY_TYPES,
  Intermediary,
  IntermediaryType,
  IntermediaryStatus,
  INTERMEDIARY_TYPE_CONFIG,
  getStoredIntermediaries,
  isAssignableIntermediaryType,
} from '@/lib/intermediary-utils';
import { SHARED_RWA_ASSETS, SHARED_TASK_STATUS_OPTIONS, getLifecycleStatusLabel } from '@/lib/rwa-demo-shared';
import {
  createIssuerTaskAssignment,
  getAssignmentStatusLabel,
  getStoredIssuerTaskAssignments,
  removeIssuerTaskAssignmentById,
  type IssuerTaskAssignment,
  updateIssuerTaskAssignmentById,
} from '@/lib/intermediary-task-assignments';
import { pushIntermediaryNotification } from '@/lib/issuer-service-provider-ops';
import { appendTaskOperationLog } from '@/lib/task-operation-log';

type TaskTemplate = {
  taskType: string;
  sourceNode: string;
  description: string;
  deliverables: string[];
};

const SECRETARY_TASK_TEMPLATES: TaskTemplate[] = [
  {
    taskType: '更新NAV净值',
    sourceNode: '基金秘书运营维护 · NAV净值',
    description: '请根据最新估值口径更新 NAV 净值，并上传净值维护说明与会议决议。',
    deliverables: ['NAV维护记录', '净值口径说明', '董事会/投决会纪要'],
  },
  {
    taskType: '更新预估年化收益',
    sourceNode: '基金秘书运营维护 · 预估年化收益',
    description: '请更新预估年化收益展示口径，并补充收益测算依据。',
    deliverables: ['预估年化收益说明', '收益测算依据', '披露更新记录'],
  },
  {
    taskType: '更新分红安排',
    sourceNode: '基金秘书运营维护 · 分红维护',
    description: '请维护最新分红安排，补充分红节奏、比例与适用范围说明。',
    deliverables: ['分红方案', '分红节奏说明', '披露更新记录'],
  },
];

export default function IntermediariesPage() {
  const { user, isAuthenticated } = useAuth();
  const issuerUser = user?.role === 'issuer' ? (user as IssuerUser) : null;
  const [intermediaries, setIntermediaries] = useState<Intermediary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<IntermediaryType | 'all'>('all');
  const [selectedIntermediary, setSelectedIntermediary] = useState<Intermediary | null>(null);
  const [assignments, setAssignments] = useState<IssuerTaskAssignment[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState('3');
  const [selectedTaskType, setSelectedTaskType] = useState('补充法律意见书');
  const [taskDescription, setTaskDescription] = useState('请结合当前审核意见补充并更新所需资料。');
  const [dueDate, setDueDate] = useState('2026-06-18');
  const [lastAssignedIntermediaryId, setLastAssignedIntermediaryId] = useState<string | null>(null);
  const [editingAssignment, setEditingAssignment] = useState<IssuerTaskAssignment | null>(null);
  const [editingDueDate, setEditingDueDate] = useState('');
  const [editingDescription, setEditingDescription] = useState('');

  const buildNextDueDate = (baseDate: string, offset: number) => {
    const base = new Date(baseDate);
    if (Number.isNaN(base.getTime())) return baseDate;
    base.setDate(base.getDate() + offset);
    return base.toISOString().slice(0, 10);
  };

  useEffect(() => {
    const data = getStoredIntermediaries();
    setIntermediaries(data);
    setAssignments(getStoredIssuerTaskAssignments());
  }, []);

  const filteredIntermediaries = intermediaries.filter(inter => {
    if (!isAssignableIntermediaryType(inter.type)) return false;
    const matchesSearch = inter.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          inter.contactEmail.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = selectedType === 'all' || inter.type === selectedType;
    return matchesSearch && matchesType;
  });

  const getTypeIcon = (type: IntermediaryType) => {
    const config = INTERMEDIARY_TYPE_CONFIG[type];
    return <span className="text-2xl">{config.icon}</span>;
  };

  const getStatusBadge = (status: IntermediaryStatus) => {
    const config = {
      approved: { label: '已认证', className: 'bg-green-100 text-green-700', icon: CheckCircle2 },
      pending: { label: '审核中', className: 'bg-amber-100 text-amber-700', icon: Clock },
      rejected: { label: '已拒绝', className: 'bg-red-100 text-red-700', icon: XCircle },
      suspended: { label: '已暂停', className: 'bg-gray-100 text-gray-700', icon: XCircle },
    }[status];
    
    return (
      <Badge className={cn("gap-1", config.className)}>
        <config.icon className="h-3 w-3" />
        {config.label}
      </Badge>
    );
  };

  const availableAssets = SHARED_RWA_ASSETS.filter((asset) =>
    SHARED_TASK_STATUS_OPTIONS.some((item) => item.value === asset.lifecycleStatus)
  );

  const selectedAsset = availableAssets.find((asset) => asset.id === selectedAssetId) || availableAssets[0];

  const getAssignmentsForIntermediary = (intermediaryId: string) => (
    assignments.filter((assignment) => assignment.intermediaryId === intermediaryId)
  );

  const getAssignmentsForIntermediaryAndAsset = (intermediaryId: string, assetId: string) => (
    assignments.filter((assignment) => assignment.intermediaryId === intermediaryId && assignment.assetId === assetId)
  );

  const handleCreateAssignment = (
    intermediary: Intermediary,
    template?: TaskTemplate,
    options?: { silent?: boolean; dueDateOverride?: string },
  ) => {
    if (!selectedAsset) return;
    if (!isAssignableIntermediaryType(intermediary.type)) return;

    const effectiveTaskType = template?.taskType || selectedTaskType;
    const effectiveSourceNode = template?.sourceNode || `${getLifecycleStatusLabel(selectedAsset.lifecycleStatus)}资产协作`;
    const effectiveDescription = template?.description || taskDescription;
    const effectiveDeliverables = template?.deliverables || ['任务回执', '补充资料', '处理结果说明'];
    const effectiveDueDate = options?.dueDateOverride || dueDate;

    const created = createIssuerTaskAssignment({
      assetId: selectedAsset.id,
      intermediaryId: intermediary.id,
      intermediaryName: intermediary.name,
      intermediaryType: intermediary.type,
      taskType: effectiveTaskType,
      sourceNode: effectiveSourceNode,
      description: effectiveDescription,
      dueDate: effectiveDueDate,
      assignedBy: user?.name || 'RWA项目方运营经理',
      status: 'assigned',
      deliverables: effectiveDeliverables,
    });
    pushIntermediaryNotification({
      intermediaryId: intermediary.id,
      intermediaryType: intermediary.type,
      assetId: created.assetId,
      assetName: created.assetName,
      title: `新执行任务：${created.taskType}`,
      message: `${user?.name || 'RWA项目方运营经理'} 已向您下发 ${created.assetName} 的执行任务，请前往中介机构工作台处理。`,
      kind: 'task',
    });
    appendTaskOperationLog({
      assignmentId: created.id,
      assetId: created.assetId,
      assetName: created.assetName,
      intermediaryId: created.intermediaryId,
      intermediaryName: created.intermediaryName,
      intermediaryType: created.intermediaryType,
      taskType: created.taskType,
      operation: 'assigned',
      operator: user?.name || 'RWA项目方运营经理',
      detail: `发行方已向 ${created.intermediaryName} 指派「${created.taskType}」任务。`,
      dueDate: effectiveDueDate,
    });
    setAssignments((prev) => [created, ...prev]);
    setLastAssignedIntermediaryId(intermediary.id);
    if (!options?.silent) {
      toast.success('任务已成功指派', {
        description: `${selectedAsset.name} 已向 ${intermediary.name} 下发「${effectiveTaskType}」任务，并同步到对应中介机构门户。`,
      });
    }
  };

  const handleAssignSecretaryTask = (intermediary: Intermediary, template: TaskTemplate) => {
    handleCreateAssignment(intermediary, template);
    setSelectedTaskType(template.taskType);
    setTaskDescription(template.description);
  };

  const handleAssignSecretaryBatchTasks = (intermediary: Intermediary) => {
    SECRETARY_TASK_TEMPLATES.forEach((template, index) => {
      handleCreateAssignment(intermediary, template, {
        silent: true,
        dueDateOverride: buildNextDueDate(dueDate, index),
      });
    });
    setAssignments(getStoredIssuerTaskAssignments());
    setLastAssignedIntermediaryId(intermediary.id);
    toast.success('已下发基金秘书三项维护任务', {
      description: `${intermediary.name} 已收到 NAV净值、预估年化收益、分红维护三项任务。`,
    });
  };

  const handleRemindAssignment = (assignment: IssuerTaskAssignment) => {
    const nextAssignments = updateIssuerTaskAssignmentById(assignment.id, {
      remindedAt: new Date().toISOString(),
      status: assignment.status === 'assigned' ? 'in_progress' : assignment.status,
    });
    pushIntermediaryNotification({
      intermediaryId: assignment.intermediaryId,
      intermediaryType: assignment.intermediaryType,
      assetId: assignment.assetId,
      assetName: assignment.assetName,
      title: `任务催办：${assignment.taskType}`,
      message: `${user?.name || 'RWA项目方运营经理'} 已催办 ${assignment.assetName} 的「${assignment.taskType}」，请按截止时间处理。`,
      kind: 'task',
    });
    appendTaskOperationLog({
      assignmentId: assignment.id,
      assetId: assignment.assetId,
      assetName: assignment.assetName,
      intermediaryId: assignment.intermediaryId,
      intermediaryName: assignment.intermediaryName,
      intermediaryType: assignment.intermediaryType,
      taskType: assignment.taskType,
      operation: 'reminded',
      operator: user?.name || 'RWA项目方运营经理',
      detail: `发行方已催办 ${assignment.intermediaryName} 尽快处理该任务。`,
      dueDate: assignment.dueDate,
    });
    setAssignments(nextAssignments);
    toast.success('已发送催办提醒', {
      description: `${assignment.intermediaryName} 已收到「${assignment.taskType}」的催办通知。`,
    });
  };

  const openEditAssignment = (assignment: IssuerTaskAssignment) => {
    setEditingAssignment(assignment);
    setEditingDueDate(assignment.dueDate);
    setEditingDescription(assignment.description);
  };

  const handleSaveAssignmentEdit = () => {
    if (!editingAssignment) return;
    const previousDueDate = editingAssignment.dueDate;
    const nextAssignments = updateIssuerTaskAssignmentById(editingAssignment.id, {
      dueDate: editingDueDate,
      description: editingDescription,
    });
    pushIntermediaryNotification({
      intermediaryId: editingAssignment.intermediaryId,
      intermediaryType: editingAssignment.intermediaryType,
      assetId: editingAssignment.assetId,
      assetName: editingAssignment.assetName,
      title: `任务改期：${editingAssignment.taskType}`,
      message: `${user?.name || 'RWA项目方运营经理'} 已调整任务截止时间为 ${editingDueDate}，并更新了任务说明。`,
      kind: 'task',
    });
    appendTaskOperationLog({
      assignmentId: editingAssignment.id,
      assetId: editingAssignment.assetId,
      assetName: editingAssignment.assetName,
      intermediaryId: editingAssignment.intermediaryId,
      intermediaryName: editingAssignment.intermediaryName,
      intermediaryType: editingAssignment.intermediaryType,
      taskType: editingAssignment.taskType,
      operation: 'updated_due_date',
      operator: user?.name || 'RWA项目方运营经理',
      detail: `任务截止时间已由 ${previousDueDate} 调整为 ${editingDueDate}。`,
      dueDate: editingDueDate,
      previousDueDate,
    });
    setAssignments(nextAssignments);
    toast.success('任务已更新', {
      description: `已更新 ${editingAssignment.intermediaryName} 的任务截止时间与说明。`,
    });
    setEditingAssignment(null);
  };

  const handleWithdrawAssignment = (assignment: IssuerTaskAssignment) => {
    pushIntermediaryNotification({
      intermediaryId: assignment.intermediaryId,
      intermediaryType: assignment.intermediaryType,
      assetId: assignment.assetId,
      assetName: assignment.assetName,
      title: `任务撤回：${assignment.taskType}`,
      message: `${user?.name || 'RWA项目方运营经理'} 已撤回 ${assignment.assetName} 的「${assignment.taskType}」任务，请以最新协作为准。`,
      kind: 'task',
    });
    appendTaskOperationLog({
      assignmentId: assignment.id,
      assetId: assignment.assetId,
      assetName: assignment.assetName,
      intermediaryId: assignment.intermediaryId,
      intermediaryName: assignment.intermediaryName,
      intermediaryType: assignment.intermediaryType,
      taskType: assignment.taskType,
      operation: 'withdrawn',
      operator: user?.name || 'RWA项目方运营经理',
      detail: `发行方已撤回 ${assignment.intermediaryName} 的该项执行任务。`,
      dueDate: assignment.dueDate,
    });
    const nextAssignments = removeIssuerTaskAssignmentById(assignment.id);
    setAssignments(nextAssignments);
    toast.success('任务已撤回', {
      description: `${assignment.intermediaryName} 的「${assignment.taskType}」任务已从协作列表撤回。`,
    });
  };

  const getRecommendedTaskHint = (type: IntermediaryType) => {
    if (type === 'law_firm') return '适合指派：法律意见书、销售辖区限制、风险披露补正';
    if (type === 'accounting_firm') return '适合指派：审计报告、估值复核、财务核验';
    if (type === 'licensed_entity') return '适合指派：募资钱包、白名单、投资者运营、公告通知';
    if (type === 'fund_secretary') return '适合指派：更新 NAV净值、更新预估年化收益、更新分红安排';
    return '适合指派：智能合约审计、漏洞复测、链上配置检查';
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-slate-50 to-white p-4">
        <Card className="max-w-md w-full border-0 shadow-lg">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Shield className="h-8 w-8 text-blue-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">请先登录</h2>
            <p className="text-gray-500 mb-6">您需要登录后才能访问中介机构管理</p>
            <Button asChild className="w-full bg-blue-600 hover:bg-blue-700">
              <Link href="/auth/issuer/login?redirect=/issuer/intermediaries">前往登录</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (issuerUser && issuerUser.approvalStatus !== 'kyb_approved') {
    return (
      <PendingActivationEmptyState
        title="中介协作"
        description="待生效发行方账号暂不展示演示机构协作数据。审核通过后，你可以在这里选择合作机构、指派任务并查看协作进度。"
        statusLabel={issuerUser.approvalStatus === 'kyb_pending_review' ? '待后台审核' : '待生效'}
        actionHref="/auth/issuer/onboarding?redirect=%2Fissuer%2Fintermediaries"
        steps={[
          '先补齐企业材料并提交给管理后台审核。',
          '审核通过后选择参与项目的持牌券商、基金秘书、律所、审计机构等中介。',
          '再按资产流程向对应机构下发协作任务并跟踪完成情况。',
        ]}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" asChild>
                <Link href="/issuer/dashboard">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  返回控制台
                </Link>
              </Button>
              <div>
                <h1 className="text-xl font-bold text-gray-900">中介机构列表</h1>
                <p className="text-sm text-gray-500">查看持牌券商、基金秘书、律所、会计审计机构、安全审计机构（审核管理由平台后台处理）</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          {([
            { type: 'all' as const, label: '全部机构', icon: Building2 },
            { type: 'licensed_entity' as const, label: '持牌券商', icon: Shield },
            { type: 'law_firm' as const, label: '律所', icon: Scale },
            { type: 'accounting_firm' as const, label: '会计审计', icon: BarChart3 },
          ]).map(({ type, label, icon: Icon }) => {
            const count = type === 'all' 
              ? intermediaries.filter(i => ASSIGNABLE_INTERMEDIARY_TYPES.includes(i.type as never)).length 
              : intermediaries.filter(i => i.type === type).length;
            
            return (
              <Card 
                key={type}
                className={cn(
                  "cursor-pointer transition-all",
                  selectedType === type ? "ring-2 ring-blue-500 border-blue-300" : "hover:shadow-md"
                )}
                onClick={() => setSelectedType(type)}
              >
                <CardContent className="p-4 flex items-center gap-4">
                  <div className={cn(
                    "h-10 w-10 rounded-lg flex items-center justify-center",
                    type === 'all' ? "bg-blue-100" :
                    type === 'licensed_entity' ? "bg-purple-100" :
                    type === 'law_firm' ? "bg-amber-100" :
                    "bg-green-100"
                  )}>
                    <Icon className={cn(
                      "h-5 w-5",
                      type === 'all' ? "text-blue-600" :
                      type === 'licensed_entity' ? "text-purple-600" :
                      type === 'law_firm' ? "text-amber-600" :
                      "text-green-600"
                    )} />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">{label}</p>
                    <p className="text-xl font-bold">{count}</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Search */}
        <Card className="border-0 shadow-lg mb-6">
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="搜索机构名称或邮箱..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-blue-600" />
              发行方任务指派台
            </CardTitle>
            <p className="text-sm text-gray-500">
              发行方可按资产所处状态直接给中介机构分派任务。支持产品状态：已上线、已驳回、审核中、暂停中、清算中。
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-700">选择资产</p>
                <select
                  className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 text-sm"
                  value={selectedAssetId}
                  onChange={(e) => setSelectedAssetId(e.target.value)}
                >
                  {availableAssets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.name} · {getLifecycleStatusLabel(asset.lifecycleStatus)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-700">任务类型</p>
                <Input value={selectedTaskType} onChange={(e) => setSelectedTaskType(e.target.value)} />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-700">截止时间</p>
                <Input value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
            </div>
            <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-blue-900">{selectedAsset?.name}</p>
                  <p className="mt-1 text-xs text-blue-700">
                    当前状态：{selectedAsset ? getLifecycleStatusLabel(selectedAsset.lifecycleStatus) : '-'} · 资产代码：{selectedAsset?.code || '-'}
                  </p>
                </div>
                <Badge className="bg-blue-100 text-blue-700">{selectedAsset?.issuer || '-'}</Badge>
              </div>
              <Textarea className="mt-3 bg-white" value={taskDescription} onChange={(e) => setTaskDescription(e.target.value)} />
            </div>
            <div className="rounded-lg border border-dashed border-blue-200 bg-blue-50/60 p-3">
              <div className="flex items-start gap-2">
                <ChevronRight className="mt-0.5 h-4 w-4 text-blue-600" />
                <div className="text-xs text-blue-800">
                  <p className="font-semibold">如何给指定中介机构指派任务</p>
                  <p className="mt-1">1. 先在上方选择资产、任务类型、截止时间并填写任务说明。</p>
                  <p className="mt-1">2. 再到下方找到目标中介机构卡片，点击该机构自己的“指派任务”按钮。</p>
                  <p className="mt-1">3. 系统会把当前上方填写的任务内容，指派给你点击的这家机构，并同步到其中介机构门户。</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* List */}
        <Card className="border-0 shadow-lg">
          <CardContent className="p-0">
            {filteredIntermediaries.length === 0 ? (
              <div className="p-8 text-center">
                <Building2 className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">暂无中介机构</h3>
                <p className="text-gray-500">当前没有符合条件的中介机构</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
                {filteredIntermediaries.map((inter) => (
                  <Card key={inter.id} className="border shadow-sm hover:shadow-md transition-all cursor-pointer" onClick={() => setSelectedIntermediary(inter)}>
                    <CardContent className="p-5">
                      <div className="flex items-start gap-4">
                        <div className="h-12 w-12 rounded-xl bg-gray-100 flex items-center justify-center">
                          {getTypeIcon(inter.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-gray-900 truncate">{inter.name}</h3>
                          </div>
                          <p className="text-sm text-gray-500 mb-2">
                            {INTERMEDIARY_TYPE_CONFIG[inter.type].label}
                          </p>
                          <p className="mb-2 text-xs text-blue-700">
                            {getRecommendedTaskHint(inter.type)}
                          </p>
                          <div className="flex items-center gap-2">
                            {getStatusBadge(inter.status)}
                            {inter.licenseNumber && (
                              <Badge variant="outline" className="text-xs">
                                牌照: {inter.licenseNumber}
                              </Badge>
                            )}
                            <Badge className="bg-slate-100 text-slate-700 text-xs">
                              当前资产任务 {getAssignmentsForIntermediaryAndAsset(inter.id, selectedAsset?.id || '').length}
                            </Badge>
                            <Badge className="bg-blue-100 text-blue-700 text-xs">
                              累计任务 {getAssignmentsForIntermediary(inter.id).length}
                            </Badge>
                          </div>
                          <div className="mt-3">
                            <Button
                              size="sm"
                              className="gap-2 bg-blue-600 hover:bg-blue-700"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCreateAssignment(inter);
                              }}
                            >
                              <PlusCircle className="h-4 w-4" />
                              给该机构指派任务
                            </Button>
                          </div>
                          {inter.type === 'fund_secretary' && (
                            <div className="mt-2 space-y-2 rounded-lg border border-cyan-200 bg-cyan-50 p-2">
                              <p className="text-[11px] font-medium text-cyan-800">基金秘书快捷指派</p>
                              <div className="flex flex-wrap gap-1.5">
                                {SECRETARY_TASK_TEMPLATES.map((template) => (
                                  <Button
                                    key={`${inter.id}_${template.taskType}`}
                                    size="sm"
                                    variant="outline"
                                    className="h-7 border-cyan-300 bg-white px-2 text-[11px] text-cyan-700 hover:bg-cyan-100"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      handleAssignSecretaryTask(inter, template);
                                    }}
                                  >
                                    {template.taskType}
                                  </Button>
                                ))}
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 border-cyan-300 bg-white px-2 text-[11px] text-cyan-700 hover:bg-cyan-100"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  handleAssignSecretaryBatchTasks(inter);
                                }}
                              >
                                一键下发三项任务
                              </Button>
                            </div>
                          )}
                          {lastAssignedIntermediaryId === inter.id && (
                            <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                              <div className="flex items-center gap-2">
                                <Check className="h-3.5 w-3.5" />
                                <span className="font-medium">刚刚已指派成功</span>
                              </div>
                              <p className="mt-1">
                                当前任务：{selectedTaskType} · 截止 {dueDate}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="mt-4 pt-4 border-t border-gray-100 space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-500">联系人</span>
                          <span className="text-gray-900">{inter.contactPerson}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-500">邮箱</span>
                          <span className="text-gray-900 truncate ml-2">{inter.contactEmail}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg mt-6">
          <CardHeader>
            <CardTitle>已分派任务</CardTitle>
            <p className="text-sm text-gray-500">按资产状态与协作机构展示最近已分派任务，便于确认跨平台同步效果。</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {assignments.slice(0, 8).map((assignment) => (
              <div key={assignment.id} className="rounded-xl border border-gray-200 p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{assignment.assetName} · {assignment.taskType}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      {assignment.intermediaryName} · {assignment.assetLifecycleStatus} · 来源节点 {assignment.sourceNode}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className="bg-blue-100 text-blue-700">发行方委托</Badge>
                    <Badge variant="outline">{getAssignmentStatusLabel(assignment.status)}</Badge>
                    <span className="text-xs text-gray-500">截止 {assignment.dueDate}</span>
                  </div>
                </div>
                <p className="mt-3 text-sm text-gray-600">{assignment.description}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" className="gap-1" onClick={() => handleRemindAssignment(assignment)}>
                    <BellRing className="h-3.5 w-3.5" />
                    催办
                  </Button>
                  <Button size="sm" variant="outline" className="gap-1" onClick={() => openEditAssignment(assignment)}>
                    <ClipboardPen className="h-3.5 w-3.5" />
                    修改截止时间
                  </Button>
                  <Button size="sm" variant="outline" className="gap-1 text-red-600 hover:text-red-700" onClick={() => handleWithdrawAssignment(assignment)}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    撤回任务
                  </Button>
                  {assignment.remindedAt && (
                    <span className="text-xs text-amber-600">最近催办：{new Date(assignment.remindedAt).toLocaleString('zh-CN', { hour12: false })}</span>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Detail Modal */}
      {selectedIntermediary && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setSelectedIntermediary(null)}>
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto border-0 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-xl bg-gray-100 flex items-center justify-center">
                    {getTypeIcon(selectedIntermediary.type)}
                  </div>
                  <div>
                    <CardTitle className="text-xl">{selectedIntermediary.name}</CardTitle>
                    <p className="text-gray-500">{INTERMEDIARY_TYPE_CONFIG[selectedIntermediary.type].label}</p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setSelectedIntermediary(null)}>
                  <XCircle className="h-5 w-5" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Status */}
              <div className="flex items-center gap-4">
                {getStatusBadge(selectedIntermediary.status)}
                {selectedIntermediary.licenseNumber && (
                  <Badge variant="outline">
                    牌照: {selectedIntermediary.licenseNumber}
                  </Badge>
                )}
                {selectedIntermediary.licenseExpiry && (
                  <span className="text-sm text-gray-500">
                    到期: {selectedIntermediary.licenseExpiry}
                  </span>
                )}
              </div>

              {/* Basic Info */}
              <div className="bg-slate-50 rounded-xl p-5 space-y-3">
                <h4 className="font-medium text-gray-900 mb-3">基本信息</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-500">联系人</p>
                    <p className="font-medium">{selectedIntermediary.contactPerson}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">联系电话</p>
                    <p className="font-medium">{selectedIntermediary.contactPhone || '-'}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-gray-500">联系邮箱</p>
                    <p className="font-medium">{selectedIntermediary.contactEmail}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm text-gray-500">注册地址</p>
                    <p className="font-medium">{selectedIntermediary.address}</p>
                  </div>
                  {selectedIntermediary.description && (
                    <div className="col-span-2">
                      <p className="text-sm text-gray-500">机构简介</p>
                      <p className="font-medium">{selectedIntermediary.description}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Documents */}
              <div className="space-y-3">
                <h4 className="font-medium text-gray-900">资质材料</h4>
                <div className="space-y-2">
                  {selectedIntermediary.documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200">
                      <div className="flex items-center gap-3">
                        <FileText className="h-5 w-5 text-gray-400" />
                        <div>
                          <p className="font-medium text-gray-900">{doc.name}</p>
                          {doc.fileName && (
                            <p className="text-sm text-gray-500">{doc.fileName} · {doc.fileSize}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {doc.status === 'approved' && (
                          <Badge className="bg-green-100 text-green-700">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            已认证
                          </Badge>
                        )}
                        {doc.fileName && (
                          <Button variant="ghost" size="icon">
                            <Download className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-gray-900">该机构已接收的任务</h4>
                <div className="rounded-xl border bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="bg-blue-100 text-blue-700">当前资产 {selectedAsset?.name || '-'}</Badge>
                    <Badge variant="outline">当前资产任务 {getAssignmentsForIntermediaryAndAsset(selectedIntermediary.id, selectedAsset?.id || '').length}</Badge>
                    <Badge variant="outline">累计任务 {getAssignmentsForIntermediary(selectedIntermediary.id).length}</Badge>
                  </div>
                  <div className="mt-4 space-y-3">
                    {getAssignmentsForIntermediary(selectedIntermediary.id).length > 0 ? getAssignmentsForIntermediary(selectedIntermediary.id).map((assignment) => (
                      <div key={assignment.id} className="rounded-lg border bg-white p-3">
                        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                          <div>
                            <p className="font-medium text-gray-900">{assignment.assetName} · {assignment.taskType}</p>
                            <p className="mt-1 text-xs text-gray-500">来源节点：{assignment.sourceNode} · 指派人：{assignment.assignedBy}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge className="bg-slate-100 text-slate-700">{getAssignmentStatusLabel(assignment.status)}</Badge>
                            <Badge variant="outline">{assignment.dueDate}</Badge>
                          </div>
                        </div>
                        <p className="mt-2 text-sm text-gray-600">{assignment.description}</p>
                        {assignment.remindedAt && (
                          <p className="mt-2 text-xs text-amber-600">
                            最近催办：{new Date(assignment.remindedAt).toLocaleString('zh-CN', { hour12: false })}
                          </p>
                        )}
                      </div>
                    )) : (
                      <div className="rounded-lg border border-dashed bg-white p-4 text-sm text-gray-500">
                        当前该机构还没有接收到发行方任务。
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Timeline */}
              <div className="space-y-3">
                <h4 className="font-medium text-gray-900">时间记录</h4>
                <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">注册时间</span>
                    <span>{new Date(selectedIntermediary.registeredAt).toLocaleString('zh-CN')}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">更新时间</span>
                    <span>{new Date(selectedIntermediary.updatedAt).toLocaleString('zh-CN')}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Dialog open={!!editingAssignment} onOpenChange={(open) => !open && setEditingAssignment(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>修改任务</DialogTitle>
            <DialogDescription>
              调整该中介机构任务的截止时间和任务说明，并同步到协作链路。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium text-gray-700">任务名称</p>
              <div className="mt-2 rounded-lg border bg-slate-50 px-3 py-2 text-sm text-gray-700">
                {editingAssignment?.taskType}
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-700">截止时间</p>
              <Input className="mt-2" value={editingDueDate} onChange={(e) => setEditingDueDate(e.target.value)} />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-700">任务说明</p>
              <Textarea className="mt-2" value={editingDescription} onChange={(e) => setEditingDescription(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingAssignment(null)}>取消</Button>
            <Button onClick={handleSaveAssignmentEdit}>
              <CalendarDays className="mr-2 h-4 w-4" />
              保存修改
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
