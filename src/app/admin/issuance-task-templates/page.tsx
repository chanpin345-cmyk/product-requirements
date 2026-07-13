'use client';

import { useMemo, useState } from 'react';
import { LayoutTemplate, Plus, Pencil, Trash2, CheckCircle2, XCircle, ShieldCheck, Users, Layers } from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';

import {
  type IssuanceTaskTemplate,
  type IssuanceTaskPriority,
  ISSUANCE_INTERMEDIARY_TYPES,
  ISSUANCE_INTERMEDIARY_TYPE_LABELS,
  ISSUANCE_TASK_PRIORITY_LABELS,
  getIssuanceTaskTemplates,
  createIssuanceTaskTemplate,
  updateIssuanceTaskTemplate,
  deleteIssuanceTaskTemplate,
  toggleIssuanceTaskTemplate,
  useIssuanceTaskTemplates,
} from '@/lib/issuance-task-template-config';

const ASSET_TYPE_OPTIONS = ['全部', '货币市场基金', '固定收益基金', '公司股权', '不动产基金', '股票基金及ETF', '融资租赁资产', '私募信贷', '私募股权'];

interface DraftForm {
  id?: string;
  name: string;
  applicableAssetTypes: string[];
  intermediaryType: string;
  taskType: string;
  descriptionTemplate: string;
  deliverablesText: string;
  dueDateOffsetDays: number;
  priority: IssuanceTaskPriority;
  isEnabled: boolean;
}

const EMPTY_DRAFT: DraftForm = {
  name: '',
  applicableAssetTypes: ['全部'],
  intermediaryType: 'law_firm',
  taskType: '',
  descriptionTemplate: '',
  deliverablesText: '',
  dueDateOffsetDays: 21,
  priority: 'medium',
  isEnabled: true,
};

export default function AdminIssuanceTaskTemplatesPage() {
  const templates = useIssuanceTaskTemplates();
  const [editingDraft, setEditingDraft] = useState<DraftForm | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<IssuanceTaskTemplate | null>(null);

  const stats = useMemo(() => {
    const enabled = templates.filter((t) => t.isEnabled).length;
    const roleSet = new Set(templates.map((t) => t.intermediaryType));
    return { total: templates.length, enabled, roles: roleSet.size };
  }, [templates]);

  const openCreate = () => {
    setEditingDraft({ ...EMPTY_DRAFT });
    setIsDialogOpen(true);
  };

  const openEdit = (tpl: IssuanceTaskTemplate) => {
    setEditingDraft({
      id: tpl.id,
      name: tpl.name,
      applicableAssetTypes: [...tpl.applicableAssetTypes],
      intermediaryType: tpl.intermediaryType,
      taskType: tpl.taskType,
      descriptionTemplate: tpl.descriptionTemplate,
      deliverablesText: tpl.deliverables.join('、'),
      dueDateOffsetDays: tpl.dueDateOffsetDays,
      priority: tpl.priority,
      isEnabled: tpl.isEnabled,
    });
    setIsDialogOpen(true);
  };

  const handleSaveDraft = () => {
    if (!editingDraft) return;
    if (!editingDraft.name.trim() || !editingDraft.taskType.trim()) {
      toast.error('模板名称和任务类型不能为空');
      return;
    }
    const payload = {
      name: editingDraft.name.trim(),
      applicableAssetTypes: editingDraft.applicableAssetTypes.length ? editingDraft.applicableAssetTypes : ['全部'],
      intermediaryType: editingDraft.intermediaryType as IssuanceTaskTemplate['intermediaryType'],
      taskType: editingDraft.taskType.trim(),
      descriptionTemplate: editingDraft.descriptionTemplate.trim(),
      deliverables: editingDraft.deliverablesText.split(/[、,\n]/).map((s) => s.trim()).filter(Boolean),
      dueDateOffsetDays: Math.max(1, Number(editingDraft.dueDateOffsetDays) || 21),
      priority: editingDraft.priority,
      isEnabled: editingDraft.isEnabled,
    };
    if (editingDraft.id) {
      updateIssuanceTaskTemplate(editingDraft.id, payload);
      toast.success('首发任务模板已更新');
    } else {
      createIssuanceTaskTemplate(payload);
      toast.success('首发任务模板已新增');
    }
    setIsDialogOpen(false);
    setEditingDraft(null);
  };

  const handleToggle = (id: string) => {
    const next = toggleIssuanceTaskTemplate(id);
    if (next) {
      toast.success(next.isEnabled ? '已启用' : '已停用', { description: next.name });
    }
  };

  const handleDelete = () => {
    if (!pendingDelete) return;
    deleteIssuanceTaskTemplate(pendingDelete.id);
    toast.success('模板已删除', { description: pendingDelete.name });
    setPendingDelete(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">首发任务模板配置</h1>
            <PhaseGoalBadge>一期</PhaseGoalBadge>
          </div>
          <p className="text-gray-500 mt-1">
            配置发行方首发新资产时，各参与中介角色（律所/会计/技术审计/基金秘书/持牌券商）应完成的首发任务。发行方提交后，系统按"资产类型 + 中介角色"自动派发到各中介机构任务中心。
          </p>
        </div>
        <Button onClick={openCreate} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
          <Plus className="h-4 w-4" />
          新增模板
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
              <LayoutTemplate className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-gray-500">模板总数</p>
              <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-gray-500">已启用</p>
              <p className="text-2xl font-bold text-gray-900">{stats.enabled}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-gray-500">覆盖中介角色</p>
              <p className="text-2xl font-bold text-gray-900">{stats.roles}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-gray-700" />
            首发任务模板清单
          </CardTitle>
          <CardDescription>支持变量：{'{项目名称}'}、{'{发行方}'}、{'{截止日期}'}、{'{当前日期}'}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {templates.length === 0 ? (
            <div className="rounded-lg border border-dashed bg-slate-50 px-4 py-8 text-center text-sm text-gray-500">
              暂无首发任务模板，点击右上角"新增模板"创建。
            </div>
          ) : (
            templates.map((tpl) => (
              <div key={tpl.id} className="rounded-lg border bg-white p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-gray-900">{tpl.name}</p>
                      <Badge variant="outline">{ISSUANCE_INTERMEDIARY_TYPE_LABELS[tpl.intermediaryType] || tpl.intermediaryType}</Badge>
                      <Badge className={tpl.priority === 'high' ? 'bg-red-100 text-red-700' : tpl.priority === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-700'}>
                        {ISSUANCE_TASK_PRIORITY_LABELS[tpl.priority]}优先级
                      </Badge>
                      {tpl.isEnabled ? (
                        <Badge className="bg-emerald-100 text-emerald-700">已启用</Badge>
                      ) : (
                        <Badge className="bg-slate-100 text-slate-500">已停用</Badge>
                      )}
                    </div>
                    <p className="text-sm text-gray-600">
                      任务类型：{tpl.taskType} · 截止偏移 {tpl.dueDateOffsetDays} 天
                    </p>
                    <p className="text-xs text-gray-500">
                      适用资产：{tpl.applicableAssetTypes.join('、')} · 交付物：{tpl.deliverables.join('、') || '无'}
                    </p>
                    {tpl.descriptionTemplate && (
                      <p className="rounded-md bg-slate-50 px-2 py-1.5 text-xs text-gray-600">{tpl.descriptionTemplate}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="flex items-center gap-2">
                      <Switch checked={tpl.isEnabled} onCheckedChange={() => handleToggle(tpl.id)} />
                      <span className="text-xs text-gray-500">{tpl.isEnabled ? '启用' : '停用'}</span>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => openEdit(tpl)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" className="text-red-600 hover:text-red-700" onClick={() => setPendingDelete(tpl)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) setEditingDraft(null); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingDraft?.id ? '编辑首发任务模板' : '新增首发任务模板'}</DialogTitle>
            <DialogDescription>
              配置发行方首发提交后自动派发给中介角色的任务。描述模板支持变量：{'{项目名称}'}、{'{发行方}'}、{'{截止日期}'}、{'{当前日期}'}。
            </DialogDescription>
          </DialogHeader>
          {editingDraft && (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>模板名称 *</Label>
                  <Input value={editingDraft.name} onChange={(e) => setEditingDraft({ ...editingDraft, name: e.target.value })} placeholder="如：发行方首发-法律意见书" />
                </div>
                <div className="space-y-1.5">
                  <Label>中介角色 *</Label>
                  <Select value={editingDraft.intermediaryType} onValueChange={(v) => setEditingDraft({ ...editingDraft, intermediaryType: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ISSUANCE_INTERMEDIARY_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>{ISSUANCE_INTERMEDIARY_TYPE_LABELS[t] || t}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>任务类型 *</Label>
                <Input value={editingDraft.taskType} onChange={(e) => setEditingDraft({ ...editingDraft, taskType: e.target.value })} placeholder="如：法律意见书出具" />
              </div>
              <div className="space-y-1.5">
                <Label>适用资产类型</Label>
                <div className="flex flex-wrap gap-2">
                  {ASSET_TYPE_OPTIONS.map((t) => {
                    const active = editingDraft.applicableAssetTypes.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setEditingDraft({
                          ...editingDraft,
                          applicableAssetTypes: active
                            ? editingDraft.applicableAssetTypes.filter((x) => x !== t)
                            : [...editingDraft.applicableAssetTypes, t],
                        })}
                        className={`rounded-full border px-3 py-1 text-xs transition ${active ? 'border-emerald-400 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-gray-600 hover:bg-slate-50'}`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-gray-400">选"全部"则对所有资产类型生效；不选则默认按"全部"。</p>
              </div>
              <div className="space-y-1.5">
                <Label>描述模板</Label>
                <Textarea
                  value={editingDraft.descriptionTemplate}
                  onChange={(e) => setEditingDraft({ ...editingDraft, descriptionTemplate: e.target.value })}
                  rows={3}
                  placeholder="为 {项目名称}（发行方：{发行方}）出具首发法律意见书，截止日期 {截止日期}。"
                />
              </div>
              <div className="space-y-1.5">
                <Label>交付物（用、或换行分隔）</Label>
                <Textarea
                  value={editingDraft.deliverablesText}
                  onChange={(e) => setEditingDraft({ ...editingDraft, deliverablesText: e.target.value })}
                  rows={2}
                  placeholder="首发法律意见书_签章版.pdf、合规附件.pdf"
                />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>截止日期偏移（天）</Label>
                  <Input type="number" min={1} value={editingDraft.dueDateOffsetDays} onChange={(e) => setEditingDraft({ ...editingDraft, dueDateOffsetDays: Number(e.target.value) })} />
                </div>
                <div className="space-y-1.5">
                  <Label>优先级</Label>
                  <Select value={editingDraft.priority} onValueChange={(v) => setEditingDraft({ ...editingDraft, priority: v as IssuanceTaskPriority })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="high">高</SelectItem>
                      <SelectItem value="medium">中</SelectItem>
                      <SelectItem value="low">低</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={editingDraft.isEnabled} onCheckedChange={(c) => setEditingDraft({ ...editingDraft, isEnabled: c })} />
                <Label className="cursor-pointer">启用此模板</Label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setIsDialogOpen(false); setEditingDraft(null); }}>取消</Button>
            <Button onClick={handleSaveDraft} className="bg-emerald-600 hover:bg-emerald-700">
              <ShieldCheck className="mr-2 h-4 w-4" />
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>删除首发任务模板</DialogTitle>
            <DialogDescription>确定要删除"{pendingDelete?.name}"吗？此操作不可撤销。</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>取消</Button>
            <Button variant="destructive" onClick={handleDelete}>
              <XCircle className="mr-2 h-4 w-4" />
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
