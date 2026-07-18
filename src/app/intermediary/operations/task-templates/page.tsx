'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  ToggleLeft,
  ToggleRight,
  FileText,
  Clock,
  BarChart3,
  Calendar,
  ChevronRight,
  X,
  Check,
  Zap,
  RotateCcw,
  Send,
} from 'lucide-react';
import {
  getTaskTemplates,
  createTaskTemplate,
  updateTaskTemplate,
  deleteTaskTemplate,
  toggleTaskTemplate,
  getTaskTemplatesByIntermediaryType,
  applyTemplateVariables,
  incrementTemplateUsage,
  TASK_TEMPLATE_PRIORITY_LABELS,
  TASK_TEMPLATE_PERIODICITY_LABELS,
  INTERMEDIARY_TYPE_LABELS,
  type TaskTemplate,
  type TaskTemplatePriority,
  type TaskTemplatePeriodicity,
} from '@/lib/task-templates';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { getStoredProducts, type Product } from '@/lib/product-utils';
import { getAllApprovedIntermediaries, type Intermediary } from '@/lib/intermediary-utils';
import { assignTaskAndNotify } from '@/lib/issuer-service-provider-ops';
import { toast } from 'sonner';

type IntermediaryType = 'law_firm' | 'accounting_firm' | 'security_audit_firm' | 'fund_secretary' | 'contract_tech_firm';

const ALL_INTERMEDIARY_TYPES: IntermediaryType[] = ['law_firm', 'accounting_firm', 'security_audit_firm', 'fund_secretary', 'contract_tech_firm'];

export default function TaskTemplatesPage() {
  const router = useRouter();
  const { currentRole } = useDemoMode();
  const [templates, setTemplates] = useState<TaskTemplate[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterIntermediaryType, setFilterIntermediaryType] = useState<string>('all');
  const [filterPeriodicity, setFilterPeriodicity] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<TaskTemplate | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [assigningTemplate, setAssigningTemplate] = useState<TaskTemplate | null>(null);
  const [assignProductId, setAssignProductId] = useState('');
  const [assignIntermediaryId, setAssignIntermediaryId] = useState('');

  const loadTemplates = () => {
    setTemplates(getTaskTemplates());
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const filteredTemplates = useMemo(() => {
    return templates.filter(t => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        if (!t.name.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q) && !t.taskType.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (filterIntermediaryType !== 'all') {
        if (!t.applicableIntermediaryTypes.includes(filterIntermediaryType as IntermediaryType)) {
          return false;
        }
      }
      if (filterPeriodicity !== 'all') {
        if (t.periodicity !== filterPeriodicity) return false;
      }
      if (filterStatus !== 'all') {
        if (filterStatus === 'enabled' && !t.isEnabled) return false;
        if (filterStatus === 'disabled' && t.isEnabled) return false;
      }
      return true;
    });
  }, [templates, searchQuery, filterIntermediaryType, filterPeriodicity, filterStatus]);

  const stats = useMemo(() => {
    return {
      total: templates.length,
      enabled: templates.filter(t => t.isEnabled).length,
      periodic: templates.filter(t => t.periodicity !== 'none').length,
      totalUsage: templates.reduce((sum, t) => sum + t.usageCount, 0),
    };
  }, [templates]);

  const products = useMemo(() => getStoredProducts(), []);
  const allIntermediaries = useMemo(() => getAllApprovedIntermediaries(), []);

  const assignableProducts = useMemo(() => {
    if (!assigningTemplate) return [];
    // 优先返回已配置匹配中介的项目；若不足 3 个，兜底补足其他项目作为演示选项，
    // 让"选择项目"下拉始终有足够多的示例可指派项目。
    const matched = products.filter(product =>
      (product.serviceProviders || []).some(
        sp => assigningTemplate.applicableIntermediaryTypes.includes(sp.type as IntermediaryType) && !sp.isRemoved
      )
    );
    if (matched.length >= 3) return matched;
    const matchedIds = new Set(matched.map(p => p.id));
    const fallback = products
      .filter(p => !matchedIds.has(p.id))
      .slice(0, 6 - matched.length);
    return [...matched, ...fallback];
  }, [products, assigningTemplate]);

  const assignableIntermediaries = useMemo(() => {
    if (!assigningTemplate || !assignProductId) return [];
    const product = products.find(p => p.id === assignProductId);
    const providerIds = new Set(
      (product?.serviceProviders || [])
        .filter(sp => assigningTemplate.applicableIntermediaryTypes.includes(sp.type as IntermediaryType) && !sp.isRemoved)
        .map(sp => sp.id)
    );
    // 项目已配置的匹配中介
    const configured = allIntermediaries.filter(
      i => providerIds.has(i.id) && assigningTemplate.applicableIntermediaryTypes.includes(i.type as IntermediaryType)
    );
    if (configured.length >= 3) return configured;
    // 兜底：补充同类型的已审批中介机构作为演示选项，保证下拉有足够示例
    const configuredIds = new Set(configured.map(i => i.id));
    const fallback = allIntermediaries
      .filter(i => !configuredIds.has(i.id) && assigningTemplate.applicableIntermediaryTypes.includes(i.type as IntermediaryType))
      .slice(0, 6 - configured.length);
    return [...configured, ...fallback];
  }, [products, allIntermediaries, assigningTemplate, assignProductId]);

  const handleToggle = (id: string) => {
    toggleTaskTemplate(id);
    loadTemplates();
  };

  const handleDelete = (id: string) => {
    deleteTaskTemplate(id);
    setShowDeleteConfirm(null);
    loadTemplates();
  };

  const openCreate = () => {
    setEditingTemplate(null);
    setShowCreateDialog(true);
  };

  const openEdit = (template: TaskTemplate) => {
    setEditingTemplate(template);
    setShowCreateDialog(true);
  };

  const openAssign = (template: TaskTemplate) => {
    setAssigningTemplate(template);
    setAssignProductId('');
    setAssignIntermediaryId('');
    setShowAssignDialog(true);
  };

  const handleQuickAssign = () => {
    if (!assigningTemplate || !assignProductId || !assignIntermediaryId) {
      toast.error('请选择项目和目标中介机构');
      return;
    }
    const product = products.find(p => p.id === assignProductId);
    const intermediary = allIntermediaries.find(i => i.id === assignIntermediaryId);
    if (!product || !intermediary) return;

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + assigningTemplate.dueDateOffsetDays);
    const dueDateStr = dueDate.toISOString().slice(0, 10);

    const applied = applyTemplateVariables(assigningTemplate, {
      projectName: product.name,
      issuerName: product.issuerName || '发行方',
      dueDate: dueDateStr,
    });

    const created = assignTaskAndNotify({
      productId: product.id,
      intermediary,
      taskType: applied.taskType,
      description: applied.description,
      dueDate: dueDateStr,
      assignedBy: '持牌券商运营团队',
      deliverables: applied.deliverables,
    });

    if (created) {
      incrementTemplateUsage(assigningTemplate.id);
      loadTemplates();
      setShowAssignDialog(false);
      toast.success('任务已发布', {
        description: `${intermediary.name} 将在任务中心收到「${applied.taskType}」任务。`,
      });
    } else {
      toast.error('任务发布失败，请重试');
    }
  };

  const getPriorityColor = (priority: TaskTemplatePriority) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-700 border-red-200';
      case 'medium': return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'low': return 'bg-green-100 text-green-700 border-green-200';
    }
  };

  return (
    <div className="flex flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">任务模板管理</h1>
          <p className="text-sm text-gray-500 mt-1">管理常用任务模板，一键下发，减少重复配置</p>
        </div>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" /> 新建模板
        </Button>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <FileText className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
                <p className="text-xs text-gray-500">模板总数</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-100 rounded-lg">
                <Check className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.enabled}</p>
                <p className="text-xs text-gray-500">已启用</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <RotateCcw className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.periodic}</p>
                <p className="text-xs text-gray-500">周期性任务</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <BarChart3 className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-900">{stats.totalUsage}</p>
                <p className="text-xs text-gray-500">累计使用次数</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="搜索模板名称、描述..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 w-64"
                />
              </div>
              <Select value={filterIntermediaryType} onValueChange={setFilterIntermediaryType}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="中介类型" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部类型</SelectItem>
                  {ALL_INTERMEDIARY_TYPES.map(t => (
                    <SelectItem key={t} value={t}>{INTERMEDIARY_TYPE_LABELS[t]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterPeriodicity} onValueChange={setFilterPeriodicity}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="周期" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部周期</SelectItem>
                  <SelectItem value="none">一次性</SelectItem>
                  <SelectItem value="daily">每日</SelectItem>
                  <SelectItem value="weekly">每周</SelectItem>
                  <SelectItem value="monthly">每月</SelectItem>
                  <SelectItem value="quarterly">每季度</SelectItem>
                  <SelectItem value="yearly">每年</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-28">
                  <SelectValue placeholder="状态" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部状态</SelectItem>
                  <SelectItem value="enabled">已启用</SelectItem>
                  <SelectItem value="disabled">已停用</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {filteredTemplates.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <FileText className="h-10 w-10 mx-auto mb-3 opacity-50" />
              <p className="text-sm">暂无匹配的任务模板</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTemplates.map(template => (
                <div
                  key={template.id}
                  className={`p-4 border rounded-lg hover:shadow-sm transition-all ${!template.isEnabled ? 'opacity-60 bg-gray-50' : ''}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-gray-900">{template.name}</h3>
                        <Badge variant="outline" className={getPriorityColor(template.priority)}>
                          {TASK_TEMPLATE_PRIORITY_LABELS[template.priority]}优先级
                        </Badge>
                        <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
                          {TASK_TEMPLATE_PERIODICITY_LABELS[template.periodicity]}
                        </Badge>
                        {!template.isEnabled && (
                          <Badge variant="outline" className="bg-gray-100 text-gray-500 border-gray-200">
                            已停用
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-gray-500 mb-3">{template.description}</p>
                      <div className="flex items-center gap-4 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <FileText className="h-3.5 w-3.5" />
                          任务类型：{template.taskType}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          截止偏移：{template.dueDateOffsetDays} 天
                        </span>
                        <span className="flex items-center gap-1">
                          <BarChart3 className="h-3.5 w-3.5" />
                          使用次数：{template.usageCount}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          更新于 {template.updatedAt}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-3">
                        <span className="text-xs text-gray-500">适用中介：</span>
                        {template.applicableIntermediaryTypes.map(type => (
                          <Badge key={type} variant="secondary" className="text-xs">
                            {INTERMEDIARY_TYPE_LABELS[type]}
                          </Badge>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-xs text-gray-500">交付物：</span>
                        {template.deliverables.slice(0, 3).map((d, i) => (
                          <Badge key={i} variant="outline" className="text-xs font-normal">
                            {d}
                          </Badge>
                        ))}
                        {template.deliverables.length > 3 && (
                          <Badge variant="outline" className="text-xs font-normal">
                            +{template.deliverables.length - 3}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openAssign(template)}
                        disabled={!template.isEnabled}
                        className="h-8 gap-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        快速指派
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleToggle(template.id)}
                        title={template.isEnabled ? '停用' : '启用'}
                      >
                        {template.isEnabled ? (
                          <ToggleRight className="h-5 w-5 text-emerald-500" />
                        ) : (
                          <ToggleLeft className="h-5 w-5 text-gray-400" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEdit(template)}
                        title="编辑"
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setShowDeleteConfirm(template.id)}
                        title="删除"
                        className="text-red-500 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <TemplateEditorDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        editingTemplate={editingTemplate}
        onSaved={() => {
          loadTemplates();
          setShowCreateDialog(false);
        }}
      />

      <Dialog open={!!showDeleteConfirm} onOpenChange={(open) => !open && setShowDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除模板</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">删除后将无法恢复，确定要删除该任务模板吗？</p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowDeleteConfirm(null)}>取消</Button>
            <Button variant="destructive" onClick={() => showDeleteConfirm && handleDelete(showDeleteConfirm)}>
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>快速指派任务</DialogTitle>
          </DialogHeader>
          {assigningTemplate && (
            <div className="space-y-4 py-2">
              <div className="p-3 bg-blue-50 rounded-lg border border-blue-100">
                <p className="text-sm font-medium text-blue-900">{assigningTemplate.name}</p>
                <p className="text-xs text-blue-700 mt-1">{assigningTemplate.taskType} · {TASK_TEMPLATE_PRIORITY_LABELS[assigningTemplate.priority]}优先级</p>
              </div>
              <div className="space-y-2">
                <Label>选择项目 *</Label>
                <Select value={assignProductId} onValueChange={(val) => { setAssignProductId(val); setAssignIntermediaryId(''); }}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择要指派任务的项目" />
                  </SelectTrigger>
                  <SelectContent>
                    {assignableProducts.length === 0 ? (
                      <SelectItem value="none" disabled>暂无匹配项目</SelectItem>
                    ) : (
                      assignableProducts.map(product => (
                        <SelectItem key={product.id} value={product.id}>{product.name}</SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>选择中介机构 *</Label>
                <Select value={assignIntermediaryId} onValueChange={setAssignIntermediaryId} disabled={!assignProductId}>
                  <SelectTrigger>
                    <SelectValue placeholder={assignProductId ? '选择目标中介机构' : '请先选择项目'} />
                  </SelectTrigger>
                  <SelectContent>
                    {assignableIntermediaries.length === 0 ? (
                      <SelectItem value="none" disabled>该项目暂无匹配中介机构</SelectItem>
                    ) : (
                      assignableIntermediaries.map(intermediary => (
                        <SelectItem key={intermediary.id} value={intermediary.id}>
                          {intermediary.name}（{INTERMEDIARY_TYPE_LABELS[intermediary.type] || intermediary.type}）
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="p-3 bg-gray-50 rounded-lg space-y-2">
                <p className="text-xs font-medium text-gray-700">模板预览</p>
                <div className="text-xs text-gray-600 space-y-1">
                  <p><span className="text-gray-400">任务类型：</span>{assigningTemplate.taskType}</p>
                  <p><span className="text-gray-400">截止日期：</span>指派后 {assigningTemplate.dueDateOffsetDays} 天</p>
                  <p><span className="text-gray-400">交付物：</span>{assigningTemplate.deliverables.join('、')}</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowAssignDialog(false)}>取消</Button>
            <Button onClick={handleQuickAssign} disabled={!assignProductId || !assignIntermediaryId}>
              <Send className="h-4 w-4 mr-2" />
              确认指派
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TemplateEditorDialog({
  open,
  onOpenChange,
  editingTemplate,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingTemplate: TaskTemplate | null;
  onSaved: () => void;
}) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    taskType: '',
    taskDescriptionTemplate: '',
    dueDateOffsetDays: 14,
    priority: 'medium' as TaskTemplatePriority,
    periodicity: 'none' as TaskTemplatePeriodicity,
    periodicStartDate: '',
    periodicEndDate: '',
    deliverables: [''] as string[],
    applicableIntermediaryTypes: ['law_firm'] as IntermediaryType[],
    applicableAssetTypes: ['全部'],
    isEnabled: true,
  });

  const [deliverableInput, setDeliverableInput] = useState('');

  useEffect(() => {
    if (editingTemplate) {
      setFormData({
        name: editingTemplate.name,
        description: editingTemplate.description,
        taskType: editingTemplate.taskType,
        taskDescriptionTemplate: editingTemplate.taskDescriptionTemplate,
        dueDateOffsetDays: editingTemplate.dueDateOffsetDays,
        priority: editingTemplate.priority,
        periodicity: editingTemplate.periodicity,
        periodicStartDate: editingTemplate.periodicStartDate || '',
        periodicEndDate: editingTemplate.periodicEndDate || '',
        deliverables: editingTemplate.deliverables.length > 0 ? editingTemplate.deliverables : [''],
        applicableIntermediaryTypes: editingTemplate.applicableIntermediaryTypes,
        applicableAssetTypes: editingTemplate.applicableAssetTypes,
        isEnabled: editingTemplate.isEnabled,
      });
    } else {
      setFormData({
        name: '',
        description: '',
        taskType: '',
        taskDescriptionTemplate: '请为{项目名称}提供{任务类型}，发行方为{发行方}，截止日期为{截止日期}。',
        dueDateOffsetDays: 14,
        priority: 'medium',
        periodicity: 'none',
        periodicStartDate: '',
        periodicEndDate: '',
        deliverables: [''],
        applicableIntermediaryTypes: ['law_firm'],
        applicableAssetTypes: ['全部'],
        isEnabled: true,
      });
    }
  }, [editingTemplate, open]);

  const handleSubmit = () => {
    const validDeliverables = formData.deliverables.filter(d => d.trim() !== '');
    const templateData = {
      name: formData.name,
      description: formData.description,
      taskType: formData.taskType,
      taskDescriptionTemplate: formData.taskDescriptionTemplate,
      dueDateOffsetDays: formData.dueDateOffsetDays,
      priority: formData.priority,
      periodicity: formData.periodicity,
      periodicStartDate: formData.periodicStartDate || undefined,
      periodicEndDate: formData.periodicEndDate || undefined,
      deliverables: validDeliverables,
      applicableIntermediaryTypes: formData.applicableIntermediaryTypes,
      applicableAssetTypes: formData.applicableAssetTypes,
      isEnabled: formData.isEnabled,
    };

    if (editingTemplate) {
      updateTaskTemplate(editingTemplate.id, templateData);
    } else {
      createTaskTemplate(templateData as any);
    }
    onSaved();
  };

  const addDeliverable = () => {
    if (deliverableInput.trim()) {
      setFormData(prev => ({
        ...prev,
        deliverables: [...prev.deliverables.filter(d => d.trim()), deliverableInput.trim(), ''],
      }));
      setDeliverableInput('');
    }
  };

  const removeDeliverable = (index: number) => {
    setFormData(prev => ({
      ...prev,
      deliverables: prev.deliverables.filter((_, i) => i !== index),
    }));
  };

  const toggleIntermediaryType = (type: IntermediaryType) => {
    setFormData(prev => {
      const types = prev.applicableIntermediaryTypes.includes(type)
        ? prev.applicableIntermediaryTypes.filter(t => t !== type)
        : [...prev.applicableIntermediaryTypes, type];
      return { ...prev, applicableIntermediaryTypes: types.length > 0 ? types : [type] };
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editingTemplate ? '编辑任务模板' : '新建任务模板'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>模板名称 *</Label>
              <Input
                placeholder="如：季度财务审计"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>任务类型 *</Label>
              <Input
                placeholder="如：审计报告"
                value={formData.taskType}
                onChange={(e) => setFormData(prev => ({ ...prev, taskType: e.target.value }))}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>模板描述</Label>
            <Textarea
              placeholder="简要描述该模板的用途和适用场景"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label>任务描述模板</Label>
            <Textarea
              placeholder="支持变量：{项目名称}、{发行方}、{截止日期}、{当前日期}"
              value={formData.taskDescriptionTemplate}
              onChange={(e) => setFormData(prev => ({ ...prev, taskDescriptionTemplate: e.target.value }))}
              rows={3}
            />
            <p className="text-xs text-gray-500">
              可用变量：&#123;项目名称&#125;、&#123;发行方&#125;、&#123;截止日期&#125;、&#123;当前日期&#125;
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>截止日期偏移（天）</Label>
              <Input
                type="number"
                min={1}
                value={formData.dueDateOffsetDays}
                onChange={(e) => setFormData(prev => ({ ...prev, dueDateOffsetDays: parseInt(e.target.value) || 1 }))}
              />
            </div>
            <div className="space-y-2">
              <Label>优先级</Label>
              <Select
                value={formData.priority}
                onValueChange={(v) => setFormData(prev => ({ ...prev, priority: v as TaskTemplatePriority }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">高</SelectItem>
                  <SelectItem value="medium">中</SelectItem>
                  <SelectItem value="low">低</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>周期</Label>
              <Select
                value={formData.periodicity}
                onValueChange={(v) => setFormData(prev => ({ ...prev, periodicity: v as TaskTemplatePeriodicity }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">一次性</SelectItem>
                  <SelectItem value="daily">每日</SelectItem>
                  <SelectItem value="weekly">每周</SelectItem>
                  <SelectItem value="monthly">每月</SelectItem>
                  <SelectItem value="quarterly">每季度</SelectItem>
                  <SelectItem value="yearly">每年</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {formData.periodicity !== 'none' && (
            <div className="grid grid-cols-2 gap-4 p-3 bg-purple-50 rounded-lg border border-purple-100">
              <div className="space-y-2">
                <Label>周期开始日期</Label>
                <Input
                  type="date"
                  value={formData.periodicStartDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, periodicStartDate: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>周期结束日期（可选）</Label>
                <Input
                  type="date"
                  value={formData.periodicEndDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, periodicEndDate: e.target.value }))}
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label>适用中介机构类型</Label>
            <div className="flex flex-wrap gap-2">
              {ALL_INTERMEDIARY_TYPES.map(type => (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleIntermediaryType(type)}
                  className={`px-3 py-1.5 rounded-md text-sm border transition-colors ${
                    formData.applicableIntermediaryTypes.includes(type)
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                  }`}
                >
                  {INTERMEDIARY_TYPE_LABELS[type]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>交付物清单</Label>
            <div className="space-y-2">
              {formData.deliverables.map((d, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    placeholder={`交付物 ${i + 1}`}
                    value={d}
                    onChange={(e) => {
                      const newDeliverables = [...formData.deliverables];
                      newDeliverables[i] = e.target.value;
                      setFormData(prev => ({ ...prev, deliverables: newDeliverables }));
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addDeliverable();
                      }
                    }}
                  />
                  {formData.deliverables.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeDeliverable(i)}
                      className="text-red-500 hover:text-red-600 hover:bg-red-50 shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFormData(prev => ({ ...prev, deliverables: [...prev.deliverables, ''] }))}
              className="text-blue-600 gap-1"
            >
              <Plus className="h-3.5 w-3.5" /> 添加交付物
            </Button>
          </div>

          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <div>
              <p className="text-sm font-medium text-gray-900">启用模板</p>
              <p className="text-xs text-gray-500">启用后可在任务发布时选择使用</p>
            </div>
            <Switch
              checked={formData.isEnabled}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, isEnabled: checked }))}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>取消</Button>
          <Button onClick={handleSubmit} disabled={!formData.name || !formData.taskType}>
            {editingTemplate ? '保存修改' : '创建模板'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
