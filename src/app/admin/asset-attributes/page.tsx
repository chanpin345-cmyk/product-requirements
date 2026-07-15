'use client';

import { useMemo, useState } from 'react';
import {
  Blocks,
  CheckCircle2,
  ClipboardList,
  Layers3,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';
import {
  type AssetAttributeConfigState,
  type AssetTypeConfig,
  type IssuanceStepFieldOption,
  type AssetTypeStepFieldOverride,
  type IssuanceStepFieldDataType,
  type IssuanceStepFieldEnumDisplay,
  type IssuanceStepFieldSelectionMode,
  type IssuanceStepConfig,
  type ComplianceModuleConfig,
  useAssetAttributeConfig,
} from '@/lib/asset-attribute-config';
import { toast } from 'sonner';

function copyConfig(config: AssetAttributeConfigState) {
  return JSON.parse(JSON.stringify(config)) as AssetAttributeConfigState;
}

function slugifyValue(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

function parseFieldOptions(value: string): IssuanceStepFieldOption[] {
  return value
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const parts = item.split('|').map((s) => s.trim());
      return {
        value: parts[0] || item,
        label: parts[1] || parts[0] || item,
        description: parts[2] || undefined,
        enabled: true,
      };
    });
}

function stringifyFieldOptions(options: IssuanceStepFieldOption[] | undefined) {
  if (!options?.length) return '';
  return options.map((item) => {
    const base = `${item.value}|${item.label}`;
    return item.description ? `${base}|${item.description}` : base;
  }).join('\n');
}

function getSelectionModeLabel(mode: IssuanceStepFieldSelectionMode) {
  return mode === 'multiple' ? '多选' : '单选';
}

function normalizeFieldOptions(options: IssuanceStepFieldOption[] | undefined) {
  return (options || []).map((item) => ({
    ...item,
    enabled: item.enabled ?? true,
  }));
}

const STEP_FIELD_DATA_TYPE_OPTIONS: Array<{ value: IssuanceStepFieldDataType; label: string }> = [
  { value: 'text', label: 'text - 单行文本' },
  { value: 'number', label: 'number - 数值' },
  { value: 'currency', label: 'currency - 金额' },
  { value: 'percentage', label: 'percentage - 百分比' },
  { value: 'date', label: 'date - 日期' },
  { value: 'textarea', label: 'textarea - 多行文本' },
  { value: 'file', label: 'file - 文件上传' },
  { value: 'enum', label: 'enum - 枚举选项' },
];

function getStepFieldDataTypeLabel(dataType: IssuanceStepFieldDataType) {
  return STEP_FIELD_DATA_TYPE_OPTIONS.find((item) => item.value === dataType)?.label || dataType;
}

const DEFAULT_CHAIN_OPTION_ITEMS: IssuanceStepFieldOption[] = [
  { label: 'Starrysea', value: 'starrysea', enabled: true },
  { label: 'ETH', value: 'ethereum', enabled: true },
  { label: 'BTC', value: 'bitcoin', enabled: true },
  { label: 'Polygon', value: 'polygon', enabled: true },
  { label: 'Arbitrum', value: 'arbitrum', enabled: true },
  { label: 'Optimism', value: 'optimism', enabled: true },
];

export default function AdminAssetAttributesPage() {
  const { config, setConfig } = useAssetAttributeConfig();
  const [draft, setDraft] = useState<AssetAttributeConfigState | null>(null);
  const [selectedAssetTypeId, setSelectedAssetTypeId] = useState<string | null>(null);
  const [selectedStepId, setSelectedStepId] = useState<number>(1);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [createStepFieldDialogOpen, setCreateStepFieldDialogOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<null | {
    type: 'assetType' | 'stepField';
    assetTypeId?: string;
    stepId?: number;
    fieldId?: string;
    label: string;
    detail: string;
  }>(null);
  const [newAssetTypeForm, setNewAssetTypeForm] = useState({
    label: '',
    labelEn: '',
    id: '',
    desc: '',
  });
  const [newStepFieldForm, setNewStepFieldForm] = useState({
    label: '',
    id: '',
    description: '',
    required: false,
    enabled: true,
    investorVisible: false,
    issuerReadOnly: false,
    dataType: 'text' as IssuanceStepFieldDataType,
    unit: '',
    placeholder: '',
    defaultValue: '',
    optionsText: '',
    enumDisplay: 'select' as IssuanceStepFieldEnumDisplay,
    selectionMode: 'single' as IssuanceStepFieldSelectionMode,
    locked: false,
  });
  const [complianceModuleDialogOpen, setComplianceModuleDialogOpen] = useState(false);
  const [newComplianceModuleForm, setNewComplianceModuleForm] = useState({
    id: '',
    title: '',
    description: '',
    iconKey: 'Shield',
    color: 'bg-blue-500',
    borderColor: 'border-blue-200',
    displayMode: 'editable' as 'readonly' | 'editable',
  });

  const working = draft ?? config;

  const selectedAssetType = useMemo(() => {
    const fallbackId = selectedAssetTypeId ?? working.assetTypes[0]?.id ?? null;
    return working.assetTypes.find((item) => item.id === fallbackId) ?? null;
  }, [selectedAssetTypeId, working.assetTypes]);

  const selectedStep = useMemo(() => {
    return working.steps.find((item) => item.id === selectedStepId) ?? working.steps[0] ?? null;
  }, [selectedStepId, working.steps]);
  const isComplianceStep = selectedStep?.id === 4;
  const enabledTypeCount = working.assetTypes.filter((item) => item.enabled).length;
  const enabledFieldCount = working.steps.reduce(
    (count, step) => count + step.fields.filter((field) => field.enabled).length,
    0,
  );

  const updateDraft = (updater: (prev: AssetAttributeConfigState) => AssetAttributeConfigState) => {
    setDraft((prev) => updater(copyConfig(prev ?? config)));
  };

  const updateAssetType = (typeId: string, updater: (item: AssetTypeConfig) => AssetTypeConfig) => {
    updateDraft((prev) => ({
      ...prev,
      assetTypes: prev.assetTypes.map((item) => (item.id === typeId ? updater(item) : item)),
    }));
  };

  const updateStep = (stepId: number, updater: (step: IssuanceStepConfig) => IssuanceStepConfig) => {
    updateDraft((prev) => ({
      ...prev,
      steps: prev.steps.map((step) => (step.id === stepId ? updater(step) : step)),
    }));
  };

  const getVisibleFieldOptions = (field: IssuanceStepFieldOption[] | undefined, fieldId: string) => {
    const normalized = normalizeFieldOptions(field);
    if (fieldId === 'chains' && normalized.length === 0) {
      return DEFAULT_CHAIN_OPTION_ITEMS;
    }
    return normalized;
  };

  const updateFieldOption = (
    stepId: number,
    fieldId: string,
    optionIndex: number,
    updater: (option: IssuanceStepFieldOption) => IssuanceStepFieldOption,
  ) => {
    updateStep(stepId, (step) => ({
      ...step,
      fields: step.fields.map((field) =>
        field.id === fieldId
          ? {
              ...field,
              options: normalizeFieldOptions(field.options).map((option, index) =>
                index === optionIndex ? updater(option) : option,
              ),
            }
          : field,
      ),
    }));
  };

  const addFieldOption = (stepId: number, fieldId: string) => {
    updateStep(stepId, (step) => ({
      ...step,
      fields: step.fields.map((field) =>
        field.id === fieldId
          ? {
              ...field,
              options: [
                ...normalizeFieldOptions(field.options),
                {
                  label: '新选项',
                  value: `option_${Date.now()}`,
                  enabled: true,
                },
              ],
            }
          : field,
      ),
    }));
  };

  const removeFieldOption = (stepId: number, fieldId: string, optionIndex: number) => {
    updateStep(stepId, (step) => ({
      ...step,
      fields: step.fields.map((field) =>
        field.id === fieldId
          ? {
              ...field,
              options: normalizeFieldOptions(field.options).filter((_, index) => index !== optionIndex),
            }
          : field,
      ),
    }));
  };

  const addAssetType = () => {
    const timestamp = Date.now();
    const nextId = slugifyValue(newAssetTypeForm.id || newAssetTypeForm.label || `custom_asset_${timestamp}`) || `custom_asset_${timestamp}`;
    if (!newAssetTypeForm.label.trim()) {
      toast.error('请先填写资产类型名称');
      return;
    }
    if (working.assetTypes.some((item) => item.id === nextId)) {
      toast.error('资产类型标识已存在，请更换后重试');
      return;
    }
    const newAssetType: AssetTypeConfig = {
      id: nextId,
      label: newAssetTypeForm.label.trim(),
      labelEn: newAssetTypeForm.labelEn.trim() || 'Custom Asset Type',
      desc: newAssetTypeForm.desc.trim() || '请补充该RWA资产类型的说明与发行参数',
      iconKey: 'FileText',
      color: 'bg-slate-100 text-slate-700',
      enabled: true,
      specificFields: [],
      stepFieldOverrides: {},
    };

    updateDraft((prev) => ({
      ...prev,
      assetTypes: [...prev.assetTypes, newAssetType],
    }));
    setSelectedAssetTypeId(newAssetType.id);
    setCreateDialogOpen(false);
    setNewAssetTypeForm({
      label: '',
      labelEn: '',
      id: '',
      desc: '',
    });
    toast.success('已新增资产类型草稿', {
      description: '已自动切换到该资产类型配置页，请继续完善基础信息并保存配置。',
    });
  };

  const deleteAssetType = (typeId: string) => {
    if (working.assetTypes.length <= 1) {
      toast.error('至少保留一个资产类型');
      return;
    }

    const nextTypes = working.assetTypes.filter((item) => item.id !== typeId);
    updateDraft((prev) => ({
      ...prev,
      assetTypes: prev.assetTypes.filter((item) => item.id !== typeId),
    }));
    setSelectedAssetTypeId(nextTypes[0]?.id ?? null);
    toast.success('已删除资产类型草稿');
  };

  const addStepField = (stepId: number) => {
    const timestamp = Date.now();
    const nextId =
      slugifyValue(newStepFieldForm.id || newStepFieldForm.label || `step_field_${timestamp}`) || `step_field_${timestamp}`;

    if (!newStepFieldForm.label.trim()) {
      toast.error('请先填写字段名称');
      return;
    }

    const currentStep = working.steps.find((step) => step.id === stepId);
    if (currentStep?.fields.some((field) => field.id === nextId)) {
      toast.error('字段标识已存在，请更换后重试');
      return;
    }

    updateStep(stepId, (step) => ({
      ...step,
      fields: [
        ...step.fields,
        {
          id: nextId,
          label: newStepFieldForm.label.trim(),
          description: newStepFieldForm.description.trim(),
          required: newStepFieldForm.required,
          enabled: newStepFieldForm.enabled,
          investorVisible: newStepFieldForm.investorVisible,
          issuerReadOnly: newStepFieldForm.issuerReadOnly,
          dataType: newStepFieldForm.dataType,
          unit: newStepFieldForm.unit.trim(),
          placeholder: newStepFieldForm.placeholder.trim(),
          defaultValue: newStepFieldForm.defaultValue.trim(),
          options: parseFieldOptions(newStepFieldForm.optionsText),
          enumDisplay: newStepFieldForm.enumDisplay,
          selectionMode: newStepFieldForm.selectionMode,
          locked: newStepFieldForm.locked,
        },
      ],
    }));

    setCreateStepFieldDialogOpen(false);
    setNewStepFieldForm({
      label: '',
      id: '',
      description: '',
      required: false,
      enabled: true,
      investorVisible: false,
      issuerReadOnly: false,
      dataType: 'text',
      unit: '',
      placeholder: '',
      defaultValue: '',
      optionsText: '',
      enumDisplay: 'select',
      selectionMode: 'single',
      locked: false,
    });
    toast.success('已新增流程字段', {
      description: '该字段已加入当前发行流程字段配置。',
    });
  };

  const renameStepFieldId = (stepId: number, previousFieldId: string, nextFieldIdRaw: string) => {
    const nextFieldId = slugifyValue(nextFieldIdRaw) || previousFieldId;
    const currentStep = working.steps.find((step) => step.id === stepId);
    if (!currentStep) return;
    if (nextFieldId === previousFieldId) return;
    if (currentStep.fields.some((field) => field.id === nextFieldId)) {
      toast.error('字段标识已存在，请更换后重试');
      return;
    }

    updateDraft((prev) => ({
      ...prev,
      steps: prev.steps.map((step) =>
        step.id === stepId
          ? {
              ...step,
              fields: step.fields.map((field) =>
                field.id === previousFieldId ? { ...field, id: nextFieldId } : field,
              ),
            }
          : step,
      ),
      assetTypes: prev.assetTypes.map((assetType) => {
        const stepKey = String(stepId);
        const overrides = assetType.stepFieldOverrides?.[stepKey];
        if (!overrides?.length) return assetType;
        return {
          ...assetType,
          stepFieldOverrides: {
            ...(assetType.stepFieldOverrides ?? {}),
            [stepKey]: overrides.map((override) =>
              override.fieldId === previousFieldId ? { ...override, fieldId: nextFieldId } : override,
            ),
          },
        };
      }),
    }));
  };

  const deleteStepField = (stepId: number, fieldId: string) => {
    updateDraft((prev) => ({
      ...prev,
      steps: prev.steps.map((step) =>
        step.id === stepId
          ? {
              ...step,
              fields: step.fields.filter((field) => field.id !== fieldId),
            }
          : step,
      ),
      assetTypes: prev.assetTypes.map((assetType) => {
        const stepKey = String(stepId);
        const overrides = assetType.stepFieldOverrides?.[stepKey];
        if (!overrides?.length) return assetType;
        return {
          ...assetType,
          stepFieldOverrides: {
            ...(assetType.stepFieldOverrides ?? {}),
            [stepKey]: overrides.filter((override) => override.fieldId !== fieldId),
          },
        };
      }),
    }));
    toast.success('已删除流程字段', {
      description: '对应资产类型的字段覆盖规则也已同步移除。',
    });
  };

  const complianceModules = selectedStep?.meta?.complianceModules ?? [];

  const addComplianceModule = () => {
    const timestamp = Date.now();
    const nextId = slugifyValue(newComplianceModuleForm.id || newComplianceModuleForm.title || `module_${timestamp}`) || `module_${timestamp}`;
    if (!newComplianceModuleForm.title.trim()) {
      toast.error('请先填写模块名称');
      return;
    }
    if (complianceModules.some((m) => m.id === nextId)) {
      toast.error('模块标识已存在，请更换后重试');
      return;
    }
    const newModule: ComplianceModuleConfig = {
      id: nextId,
      title: newComplianceModuleForm.title.trim(),
      description: newComplianceModuleForm.description.trim() || '请补充该模块说明',
      iconKey: newComplianceModuleForm.iconKey,
      color: newComplianceModuleForm.color,
      borderColor: newComplianceModuleForm.borderColor,
      displayMode: newComplianceModuleForm.displayMode,
      fieldIds: [],
    };
    updateStep(4, (step) => ({
      ...step,
      meta: {
        ...(step.meta || {}),
        complianceModules: [...(step.meta?.complianceModules || []), newModule],
      },
    }));
    setComplianceModuleDialogOpen(false);
    setNewComplianceModuleForm({
      id: '', title: '', description: '', iconKey: 'Shield', color: 'bg-blue-500', borderColor: 'border-blue-200', displayMode: 'editable',
    });
    toast.success('已新增合规模块草稿');
  };

  const updateComplianceModule = (moduleId: string, updater: (m: ComplianceModuleConfig) => ComplianceModuleConfig) => {
    updateStep(4, (step) => ({
      ...step,
      meta: {
        ...(step.meta || {}),
        complianceModules: (step.meta?.complianceModules || []).map((m) =>
          m.id === moduleId ? updater(m) : m,
        ),
      },
    }));
  };

  const deleteComplianceModule = (moduleId: string) => {
    updateStep(4, (step) => ({
      ...step,
      meta: {
        ...(step.meta || {}),
        complianceModules: (step.meta?.complianceModules || []).filter((m) => m.id !== moduleId),
      },
    }));
    toast.success('已删除合规模块草稿');
  };

  const addFieldToComplianceModule = (moduleId: string, fieldId: string) => {
    updateComplianceModule(moduleId, (m) => ({
      ...m,
      fieldIds: m.fieldIds.includes(fieldId) ? m.fieldIds : [...m.fieldIds, fieldId],
    }));
  };

  const removeFieldFromComplianceModule = (moduleId: string, fieldId: string) => {
    updateComplianceModule(moduleId, (m) => ({
      ...m,
      fieldIds: m.fieldIds.filter((id) => id !== fieldId),
    }));
  };

  const saveChanges = () => {
    if (!draft) {
      toast.message('当前没有需要保存的修改');
      return;
    }
    setConfig(draft);
    setDraft(null);
    toast.success('资产属性配置已更新', {
      description: '发行方新建资产流程将立即读取这套配置。',
    });
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.type === 'assetType' && pendingDelete.assetTypeId) {
      deleteAssetType(pendingDelete.assetTypeId);
    }
    if (pendingDelete.type === 'stepField' && typeof pendingDelete.stepId === 'number' && pendingDelete.fieldId) {
      deleteStepField(pendingDelete.stepId, pendingDelete.fieldId);
    }
    setPendingDelete(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">资产属性配置</h1>
            <PhaseGoalBadge>一期</PhaseGoalBadge>
          </div>
          <p className="text-gray-500">
            在这里统一维护发行方新资产流程中的资产类型、步骤名称，以及每一步需要填写的字段。
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setCreateDialogOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            新增资产类型
          </Button>
          <Button onClick={saveChanges} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            保存配置
          </Button>
        </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
              <Blocks className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-gray-500">已启用资产类型</p>
              <p className="text-2xl font-bold text-gray-900">{enabledTypeCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-gray-500">流程步骤</p>
              <p className="text-2xl font-bold text-gray-900">{working.steps.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <Layers3 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-gray-500">已启用字段</p>
              <p className="text-2xl font-bold text-gray-900">{enabledFieldCount}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="border-gray-200">
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              <span>资产类型清单</span>
              <PhaseGoalBadge>一期</PhaseGoalBadge>
            </CardTitle>
            <CardDescription>支持新增、删除资产类型，并配置其在发行流程中的基础信息。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {working.assetTypes.map((assetType) => (
              <button
                key={assetType.id}
                type="button"
                onClick={() => setSelectedAssetTypeId(assetType.id)}
                className={cn(
                  'w-full rounded-2xl border p-4 text-left transition-colors',
                  selectedAssetType?.id === assetType.id
                    ? 'border-emerald-300 bg-emerald-50'
                    : 'border-gray-200 bg-white hover:border-gray-300',
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-gray-900">{assetType.label}</p>
                    <p className="mt-1 text-xs text-gray-500">{assetType.desc}</p>
                  </div>
                  <Badge className={assetType.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'}>
                    {assetType.enabled ? '启用中' : '已停用'}
                  </Badge>
                </div>
              </button>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-6">
          {selectedAssetType && (
            <Card className="border-gray-200">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    <Settings2 className="h-5 w-5 text-emerald-600" />
                    <span>{selectedAssetType.label} 配置</span>
                    <PhaseGoalBadge>一期</PhaseGoalBadge>
                  </CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 text-red-600 hover:bg-red-50 hover:text-red-700"
                    onClick={() =>
                      setPendingDelete({
                        type: 'assetType',
                        assetTypeId: selectedAssetType.id,
                        label: '删除该资产类型',
                        detail: `将删除“${selectedAssetType.label}”这项资产类型配置草稿。`,
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                    删除该类型
                  </Button>
                </div>
                <CardDescription>维护这个资产类型在发行方新建流程中的展示名称和说明。</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="assetTypeLabel">资产类型名称</Label>
                    <Input
                      id="assetTypeLabel"
                      value={selectedAssetType.label}
                      onChange={(event) => updateAssetType(selectedAssetType.id, (item) => ({ ...item, label: event.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="assetTypeLabelEn">英文名称</Label>
                    <Input
                      id="assetTypeLabelEn"
                      value={selectedAssetType.labelEn}
                      onChange={(event) => updateAssetType(selectedAssetType.id, (item) => ({ ...item, labelEn: event.target.value }))}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="assetTypeId">类型标识</Label>
                  <Input
                    id="assetTypeId"
                    value={selectedAssetType.id}
                    onChange={(event) => {
                      const nextId = slugifyValue(event.target.value) || selectedAssetType.id;
                      updateDraft((prev) => ({
                        ...prev,
                        assetTypes: prev.assetTypes.map((item) =>
                          item.id === selectedAssetType.id ? { ...item, id: nextId } : item,
                        ),
                      }));
                      setSelectedAssetTypeId(nextId);
                    }}
                  />
                  <p className="text-xs text-gray-500">用于系统识别该资产类型，建议使用稳定、可读的英文或拼音标识。</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="assetTypeDesc">类型说明</Label>
                  <Textarea
                    id="assetTypeDesc"
                    value={selectedAssetType.desc}
                    onChange={(event) => updateAssetType(selectedAssetType.id, (item) => ({ ...item, desc: event.target.value }))}
                    className="min-h-24"
                  />
                </div>
                <div className="flex items-center justify-between rounded-2xl border border-gray-200 bg-slate-50 px-4 py-3">
                  <div>
                    <p className="font-medium text-gray-900">是否在发行方流程中显示</p>
                    <p className="text-xs text-gray-500">关闭后，该资产类型将从发行方“发行新资产”的类型卡片中隐藏。</p>
                  </div>
                  <Switch
                    checked={selectedAssetType.enabled}
                    onCheckedChange={(checked) => updateAssetType(selectedAssetType.id, (item) => ({ ...item, enabled: checked }))}
                  />
                </div>

              </CardContent>
            </Card>
          )}

          {selectedStep && (
              <Card className="border-gray-200">
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    <span>发行流程字段配置</span>
                    <PhaseGoalBadge>一期</PhaseGoalBadge>
                  </CardTitle>
                  <CardDescription>控制发行方新资产流程每一步的标题、说明、字段类型、单位、显隐状态，以及是否在投资者门户披露。</CardDescription>
                </CardHeader>
              <CardContent className="space-y-5">
                <Tabs value={String(selectedStep.id)} onValueChange={(value) => setSelectedStepId(Number(value))}>
                  <TabsList className="grid h-auto w-full grid-cols-3 gap-2 bg-transparent p-0 lg:grid-cols-6">
                    {working.steps.map((step) => (
                      <TabsTrigger
                        key={step.id}
                        value={String(step.id)}
                        className="rounded-xl border border-gray-200 px-3 py-2 data-[state=active]:border-emerald-300 data-[state=active]:bg-emerald-50"
                      >
                        {step.title}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="stepTitle">步骤标题</Label>
                    <Input
                      id="stepTitle"
                      value={selectedStep.title}
                      onChange={(event) => updateStep(selectedStep.id, (step) => ({ ...step, title: event.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="stepDescription">步骤说明</Label>
                    <Input
                      id="stepDescription"
                      value={selectedStep.description}
                      onChange={(event) => updateStep(selectedStep.id, (step) => ({ ...step, description: event.target.value }))}
                    />
                  </div>
                </div>

                {!isComplianceStep && (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      onClick={() => setCreateStepFieldDialogOpen(true)}
                    >
                      <Plus className="h-4 w-4" />
                      新增流程字段
                    </Button>
                  </div>
                )}

                {selectedStep.id === 5 && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-gray-900">中介角色配置</h3>
                        <p className="mt-1 text-xs text-gray-500">在这里配置发行方在“发行新资产”流程中允许出现的中介机构角色。发行方页面会只展示已启用的角色。</p>
                      </div>
                      <Badge className="bg-emerald-100 text-emerald-700">角色维度</Badge>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                      {(selectedStep.meta?.roleSelections || []).map((role) => (
                        <div key={role.role} className={cn(
                          'rounded-xl border p-3',
                          role.enabled ? 'border-emerald-200 bg-white' : 'border-slate-200 bg-slate-50',
                        )}>
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                              <Input
                                value={role.label}
                                onChange={(event) =>
                                  updateStep(selectedStep.id, (step) => ({
                                    ...step,
                                    meta: {
                                      ...(step.meta || {}),
                                      roleSelections: (step.meta?.roleSelections || []).map((item) =>
                                        item.role === role.role ? { ...item, label: event.target.value } : item,
                                      ),
                                    },
                                  }))
                                }
                                className="h-9 border-0 bg-transparent px-0 text-sm font-semibold text-gray-900 shadow-none focus-visible:ring-0"
                              />
                              <p className="text-[11px] text-gray-500">{role.role}</p>
                            </div>
                            <Switch
                              checked={role.enabled}
                              onCheckedChange={(checked) =>
                                updateStep(selectedStep.id, (step) => ({
                                  ...step,
                                  meta: {
                                    ...(step.meta || {}),
                                    roleSelections: (step.meta?.roleSelections || []).map((item) =>
                                      item.role === role.role ? { ...item, enabled: checked } : item,
                                    ),
                                  },
                                }))
                              }
                            />
                          </div>
                          <Textarea
                            value={role.description}
                            onChange={(event) =>
                              updateStep(selectedStep.id, (step) => ({
                                ...step,
                                meta: {
                                  ...(step.meta || {}),
                                  roleSelections: (step.meta?.roleSelections || []).map((item) =>
                                    item.role === role.role ? { ...item, description: event.target.value } : item,
                                  ),
                                },
                              }))
                            }
                            className="mt-2 min-h-20 resize-none border-slate-200 bg-white text-xs"
                          />
                          <div className="mt-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[11px] font-medium text-gray-600">首发协作内容</p>
                              <span className="text-[10px] text-gray-400">每行一项</span>
                            </div>
                            <Textarea
                              value={(role.taskItems || []).join('\n')}
                              onChange={(event) =>
                                updateStep(selectedStep.id, (step) => ({
                                  ...step,
                                  meta: {
                                    ...(step.meta || {}),
                                    roleSelections: (step.meta?.roleSelections || []).map((item) =>
                                      item.role === role.role
                                        ? {
                                            ...item,
                                            taskItems: event.target.value
                                              .split('\n')
                                              .map((line) => line.trim())
                                              .filter(Boolean),
                                          }
                                        : item,
                                    ),
                                  },
                                }))
                              }
                              className="min-h-28 resize-none border-slate-200 bg-white text-xs"
                              placeholder="例如：\n法律意见书\n风险披露条款审阅意见"
                            />
                          </div>
                          <p className="mt-2 text-[11px] text-gray-500">
                            {role.enabled ? '已启用，发行方流程中会展示该角色。' : '已停用，发行方流程中不会展示该角色。'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {isComplianceStep ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-semibold text-gray-900">合规模块管理</h3>
                          <p className="mt-1 text-xs text-gray-500">在此新增、编辑或删除合规模块，每个模块包含一组合规字段。</p>
                        </div>
                        <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => setComplianceModuleDialogOpen(true)}>
                          <Plus className="h-4 w-4" />
                          新增合规模块
                        </Button>
                      </div>

                      {complianceModules.length === 0 && (
                        <div className="rounded-2xl border border-dashed border-gray-300 bg-slate-50 p-8 text-center text-sm text-gray-500">
                          尚未配置任何合规模块。点击"新增合规模块"开始配置。
                        </div>
                      )}

                      {complianceModules.map((module) => {
                        const moduleFields = (selectedStep?.fields ?? []).filter((f) => module.fieldIds.includes(f.id));
                        const unassignedFields = (selectedStep?.fields ?? []).filter((f) => !module.fieldIds.includes(f.id));
                        const isReadonly = module.displayMode === 'readonly';
                        return (
                          <div key={module.id} className={cn('rounded-2xl border-2 p-4', isReadonly ? 'border-gray-200' : 'border-emerald-200 bg-emerald-50/40')}>
                            <div className="mb-4 flex items-center justify-between gap-3">
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <Input
                                    value={module.title}
                                    onChange={(event) => updateComplianceModule(module.id, (m) => ({ ...m, title: event.target.value }))}
                                    className="h-9 border-0 bg-transparent px-0 text-sm font-semibold text-gray-900 shadow-none focus-visible:ring-0"
                                  />
                                  <Badge className={isReadonly ? 'bg-slate-100 text-slate-700' : 'bg-emerald-100 text-emerald-700'}>
                                    {isReadonly ? '只读展示' : '可配置'}
                                  </Badge>
                                </div>
                                <Input
                                  value={module.description}
                                  onChange={(event) => updateComplianceModule(module.id, (m) => ({ ...m, description: event.target.value }))}
                                  className="mt-1 h-8 border-0 bg-transparent px-0 text-xs text-gray-500 shadow-none focus-visible:ring-0"
                                />
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <select
                                  value={module.displayMode}
                                  onChange={(event) => updateComplianceModule(module.id, (m) => ({ ...m, displayMode: event.target.value as 'readonly' | 'editable' }))}
                                  className="h-8 rounded-md border border-gray-200 bg-white px-2 text-xs"
                                >
                                  <option value="editable">可配置</option>
                                  <option value="readonly">只读展示</option>
                                </select>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                                  onClick={() => deleteComplianceModule(module.id)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>

                            {isReadonly ? (
                              <div className="grid gap-3 md:grid-cols-2">
                                {moduleFields.map((field) => (
                                  <div key={field.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-sm font-medium text-slate-900">{field.label}</span>
                                      <Badge className="bg-white text-slate-700">{getStepFieldDataTypeLabel(field.dataType)}</Badge>
                                    </div>
                                    <div className="mt-2 space-y-1 text-xs text-slate-600">
                                      <p>字段标识：{field.id}</p>
                                      <p>字段说明：{field.description || '未配置'}</p>
                                      <p>默认值：{field.defaultValue || '未配置'}</p>
                                      <p>占位提示：{field.placeholder || '未配置'}</p>
                                    </div>
                                    <div className="mt-3 flex flex-wrap gap-2">
                                      <Badge className={field.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}>
                                        {field.enabled ? '发行流程显示' : '发行流程隐藏'}
                                      </Badge>
                                      <Badge className={field.investorVisible ? 'bg-blue-100 text-blue-700' : 'bg-slate-200 text-slate-700'}>
                                        {field.investorVisible ? '投资者门户展示' : '投资者门户隐藏'}
                                      </Badge>
                                      <Badge className={field.required ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-700'}>
                                        {field.required ? '必填字段' : '非必填'}
                                      </Badge>
                                      <Badge className={field.issuerReadOnly ? 'bg-rose-100 text-rose-700' : 'bg-slate-200 text-slate-700'}>
                                        {field.issuerReadOnly ? '发行方不可编辑' : '发行方可编辑'}
                                      </Badge>
                                    </div>
                                  </div>
                                ))}
                                {moduleFields.length === 0 && (
                                  <p className="col-span-full text-xs text-gray-500 italic py-2">该模块尚未分配字段</p>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-3">
                                {moduleFields.length === 0 && (
                                  <p className="text-xs text-gray-500 italic py-2">该模块尚未分配字段</p>
                                )}
                                {moduleFields.map((field) => (
                                  <div key={field.id} className="rounded-2xl border border-emerald-200 bg-white p-4">
                                    <div className="grid gap-4 md:grid-cols-2">
                                      <div className="space-y-2">
                                        <Label>字段名称</Label>
                                        <Input
                                          value={field.label}
                                          onChange={(event) =>
                                            updateStep(selectedStep.id, (step) => ({
                                              ...step,
                                              fields: step.fields.map((current) =>
                                                current.id === field.id ? { ...current, label: event.target.value } : current,
                                              ),
                                            }))
                                          }
                                        />
                                      </div>
                                      <div className="space-y-2">
                                        <Label>字段说明</Label>
                                        <Input
                                          value={field.description || ''}
                                          placeholder="选填，用于后台说明这项字段的用途"
                                          onChange={(event) =>
                                            updateStep(selectedStep.id, (step) => ({
                                              ...step,
                                              fields: step.fields.map((current) =>
                                                current.id === field.id ? { ...current, description: event.target.value } : current,
                                              ),
                                            }))
                                          }
                                        />
                                      </div>
                                      <div className="space-y-2">
                                        <Label>字段标识</Label>
                                        <Input
                                          value={field.id}
                                          onChange={(event) => renameStepFieldId(selectedStep.id, field.id, event.target.value)}
                                        />
                                      </div>
                                      <div className="space-y-2">
                                        <Label>数据类型</Label>
                                        <select
                                          value={field.dataType}
                                          onChange={(event) =>
                                            updateStep(selectedStep.id, (step) => ({
                                              ...step,
                                              fields: step.fields.map((current) =>
                                                current.id === field.id
                                                  ? { ...current, dataType: event.target.value as IssuanceStepFieldDataType }
                                                  : current,
                                              ),
                                            }))
                                          }
                                          className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm"
                                        >
                                          {STEP_FIELD_DATA_TYPE_OPTIONS.map((option) => (
                                            <option key={option.value} value={option.value}>
                                              {option.label}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                      {field.dataType !== 'file' && field.dataType !== 'enum' && (
                                        <>
                                          <div className="space-y-2">
                                            <Label>单位</Label>
                                            <Input
                                              value={field.unit || ''}
                                              placeholder="例如：USD、份、%、天"
                                              onChange={(event) =>
                                                updateStep(selectedStep.id, (step) => ({
                                                  ...step,
                                                  fields: step.fields.map((current) =>
                                                    current.id === field.id ? { ...current, unit: event.target.value } : current,
                                                  ),
                                                }))
                                              }
                                            />
                                          </div>
                                          <div className="space-y-2">
                                            <Label>移除出模块</Label>
                                            <Button
                                              type="button"
                                              variant="outline"
                                              size="sm"
                                              className="w-full text-red-600 hover:bg-red-50 hover:text-red-700"
                                              onClick={() => removeFieldFromComplianceModule(module.id, field.id)}
                                            >
                                              从该模块移除
                                            </Button>
                                          </div>
                                          <div className="space-y-2 md:col-span-2">
                                            <Label>占位提示</Label>
                                            <Input
                                              value={field.placeholder || ''}
                                              placeholder="例如：请输入单个投资者最大持仓上限"
                                              onChange={(event) =>
                                                updateStep(selectedStep.id, (step) => ({
                                                  ...step,
                                                  fields: step.fields.map((current) =>
                                                    current.id === field.id ? { ...current, placeholder: event.target.value } : current,
                                                  ),
                                                }))
                                              }
                                            />
                                          </div>
                                          <div className="space-y-2 md:col-span-2">
                                            <Label>默认值</Label>
                                            <Input
                                              value={field.defaultValue || ''}
                                              placeholder="例如：5000000"
                                              onChange={(event) =>
                                                updateStep(selectedStep.id, (step) => ({
                                                  ...step,
                                                  fields: step.fields.map((current) =>
                                                    current.id === field.id ? { ...current, defaultValue: event.target.value } : current,
                                                  ),
                                                }))
                                              }
                                            />
                                          </div>
                                        </>
                                      )}
                                      {field.dataType === 'enum' && (
                                        <>
                                          <div className="space-y-2">
                                            <Label>移除出模块</Label>
                                            <Button
                                              type="button"
                                              variant="outline"
                                              size="sm"
                                              className="w-full text-red-600 hover:bg-red-50 hover:text-red-700"
                                              onClick={() => removeFieldFromComplianceModule(module.id, field.id)}
                                            >
                                              从该模块移除
                                            </Button>
                                          </div>
                                          <div className="space-y-2 md:col-span-2">
                                            <Label>枚举选项</Label>
                                            <Textarea
                                              value={stringifyFieldOptions(field.options)}
                                              placeholder={'每行一项，支持 value|label|描述 格式，例如：\nperInvestor|单投资者持仓限制|每位投资者最多持有 5,000,000 USD\nperOrder|单笔申购限制|每笔订单最高 1,000,000 USD'}
                                              className="min-h-24"
                                              onChange={(event) =>
                                                updateStep(selectedStep.id, (step) => ({
                                                  ...step,
                                                  fields: step.fields.map((current) =>
                                                    current.id === field.id
                                                      ? { ...current, options: parseFieldOptions(event.target.value) }
                                                      : current,
                                                  ),
                                                }))
                                              }
                                            />
                                          </div>
                                          <div className="space-y-2">
                                            <Label>枚举展示方式</Label>
                                            <select
                                              value={field.enumDisplay || 'select'}
                                              onChange={(event) =>
                                                updateStep(selectedStep.id, (step) => ({
                                                  ...step,
                                                  fields: step.fields.map((current) =>
                                                    current.id === field.id
                                                      ? { ...current, enumDisplay: event.target.value as IssuanceStepFieldEnumDisplay }
                                                      : current,
                                                  ),
                                                }))
                                              }
                                              className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm"
                                            >
                                              <option value="select">下拉选择</option>
                                              <option value="cards">卡片选项</option>
                                            </select>
                                          </div>
                                          <div className="space-y-2">
                                            <Label>选择方式</Label>
                                            <select
                                              value={field.selectionMode || 'single'}
                                              onChange={(event) =>
                                                updateStep(selectedStep.id, (step) => ({
                                                  ...step,
                                                  fields: step.fields.map((current) =>
                                                    current.id === field.id
                                                      ? { ...current, selectionMode: event.target.value as IssuanceStepFieldSelectionMode }
                                                      : current,
                                                  ),
                                                }))
                                              }
                                              className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm"
                                            >
                                              <option value="single">单选</option>
                                              <option value="multiple">多选</option>
                                            </select>
                                          </div>
                                        </>
                                      )}
                                    </div>
                                    <div className="mt-4 flex flex-wrap gap-4">
                                      <div className="flex items-center gap-2">
                                        <Switch
                                          checked={field.enabled}
                                          onCheckedChange={(checked) =>
                                            updateStep(selectedStep.id, (step) => ({
                                              ...step,
                                              fields: step.fields.map((current) =>
                                                current.id === field.id ? { ...current, enabled: checked } : current,
                                              ),
                                            }))
                                          }
                                        />
                                        <span className="text-sm text-gray-700">显示字段</span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Switch
                                          checked={field.investorVisible}
                                          onCheckedChange={(checked) =>
                                            updateStep(selectedStep.id, (step) => ({
                                              ...step,
                                              fields: step.fields.map((current) =>
                                                current.id === field.id ? { ...current, investorVisible: checked } : current,
                                              ),
                                            }))
                                          }
                                        />
                                        <span className="text-sm text-gray-700">在投资者门户展示</span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Switch
                                          checked={field.issuerReadOnly}
                                          onCheckedChange={(checked) =>
                                            updateStep(selectedStep.id, (step) => ({
                                              ...step,
                                              fields: step.fields.map((current) =>
                                                current.id === field.id ? { ...current, issuerReadOnly: checked } : current,
                                              ),
                                            }))
                                          }
                                        />
                                        <span className="text-sm text-gray-700">发行方不可编辑</span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Switch
                                          checked={field.locked || false}
                                          onCheckedChange={(checked) =>
                                            updateStep(selectedStep.id, (step) => ({
                                              ...step,
                                              fields: step.fields.map((current) =>
                                                current.id === field.id ? { ...current, locked: checked } : current,
                                              ),
                                            }))
                                          }
                                        />
                                        <span className="text-sm text-gray-700">锁定（不可取消选中）</span>
                                      </div>
                                      <Badge className={field.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'}>
                                        {field.enabled ? '发行流程显示' : '发行流程隐藏'}
                                      </Badge>
                                      <Badge className="bg-violet-100 text-violet-700">
                                        {getStepFieldDataTypeLabel(field.dataType)}
                                      </Badge>
                                      <Badge className={field.investorVisible ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-700'}>
                                        {field.investorVisible ? '投资者门户展示' : '投资者门户隐藏'}
                                      </Badge>
                                    </div>
                                    <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-3">
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="gap-2 text-red-600 hover:bg-red-50 hover:text-red-700"
                                        onClick={() =>
                                          setPendingDelete({
                                            type: 'stepField',
                                            stepId: selectedStep.id,
                                            fieldId: field.id,
                                            label: '删除流程字段',
                                            detail: `将删除"${field.label}"字段，并同步移除所有资产类型对该字段的覆盖规则。`,
                                          })
                                        }
                                      >
                                        <Trash2 className="h-4 w-4" />
                                        删除字段
                                      </Button>
                                    </div>
                                  </div>
                                ))}
                                {unassignedFields.length > 0 && (
                                  <div className="rounded-xl border border-dashed border-emerald-200 bg-white/60 p-3">
                                    <p className="text-xs font-medium text-gray-600 mb-2">将其他字段添加至此模块：</p>
                                    <div className="flex flex-wrap gap-2">
                                      {unassignedFields.map((f) => (
                                        <Button
                                          key={f.id}
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          className="gap-1 text-xs"
                                          onClick={() => addFieldToComplianceModule(module.id, f.id)}
                                        >
                                          <Plus className="h-3 w-3" />
                                          {f.label}
                                        </Button>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    selectedStep.fields.map((field) => (
                      <div key={field.id} className="rounded-2xl border border-gray-200 p-4">
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="space-y-2">
                            <Label>字段名称</Label>
                            <Input
                              value={field.label}
                              onChange={(event) =>
                                updateStep(selectedStep.id, (step) => ({
                                  ...step,
                                  fields: step.fields.map((current) =>
                                    current.id === field.id ? { ...current, label: event.target.value } : current,
                                  ),
                                }))
                              }
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>字段说明</Label>
                            <Input
                              value={field.description || ''}
                              placeholder="选填，用于后台说明这项字段的用途"
                              onChange={(event) =>
                                updateStep(selectedStep.id, (step) => ({
                                  ...step,
                                  fields: step.fields.map((current) =>
                                    current.id === field.id ? { ...current, description: event.target.value } : current,
                                  ),
                                }))
                              }
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>字段标识</Label>
                            <Input
                              value={field.id}
                              onChange={(event) => renameStepFieldId(selectedStep.id, field.id, event.target.value)}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>数据类型</Label>
                            <select
                              value={field.dataType}
                              onChange={(event) =>
                                updateStep(selectedStep.id, (step) => ({
                                  ...step,
                                  fields: step.fields.map((current) =>
                                    current.id === field.id
                                      ? { ...current, dataType: event.target.value as IssuanceStepFieldDataType }
                                      : current,
                                  ),
                                }))
                              }
                              className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm"
                            >
                              {STEP_FIELD_DATA_TYPE_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          {field.dataType !== 'file' && field.dataType !== 'enum' && (
                            <>
                              <div className="space-y-2">
                                <Label>单位</Label>
                                <Input
                                  value={field.unit || ''}
                                  placeholder="例如：USD、份、%、天"
                                  onChange={(event) =>
                                    updateStep(selectedStep.id, (step) => ({
                                      ...step,
                                      fields: step.fields.map((current) =>
                                        current.id === field.id ? { ...current, unit: event.target.value } : current,
                                      ),
                                    }))
                                  }
                                />
                              </div>
                              <div className="space-y-2 md:col-span-2">
                                <Label>占位提示</Label>
                                <Input
                                  value={field.placeholder || ''}
                                  placeholder="例如：请输入基金管理人名称"
                                  onChange={(event) =>
                                    updateStep(selectedStep.id, (step) => ({
                                      ...step,
                                      fields: step.fields.map((current) =>
                                        current.id === field.id ? { ...current, placeholder: event.target.value } : current,
                                      ),
                                    }))
                                  }
                                />
                              </div>
                              <div className="space-y-2 md:col-span-2">
                                <Label>默认值</Label>
                                <Input
                                  value={field.defaultValue || ''}
                                  placeholder="例如：HKDR、50000000、2027-12-31"
                                  onChange={(event) =>
                                    updateStep(selectedStep.id, (step) => ({
                                      ...step,
                                      fields: step.fields.map((current) =>
                                        current.id === field.id ? { ...current, defaultValue: event.target.value } : current,
                                      ),
                                    }))
                                  }
                                />
                              </div>
                            </>
                          )}
                          {field.dataType === 'enum' && (
                            <>
                              <div className="space-y-3 md:col-span-2">
                                <div className="flex items-center justify-between gap-3">
                                  <div>
                                    <Label>枚举选项</Label>
                                    <p className="mt-1 text-xs text-gray-500">支持勾选启用、编辑名称和值；未启用的选项不会出现在发行方页面。</p>
                                  </div>
                                  <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => addFieldOption(selectedStep.id, field.id)}>
                                    <Plus className="h-4 w-4" />
                                    新增选项
                                  </Button>
                                </div>
                                <div className="space-y-2">
                                  {getVisibleFieldOptions(field.options, field.id).map((option, optionIndex) => (
                                    <div key={`${field.id}-${option.value}-${optionIndex}`} className="grid gap-3 rounded-xl border border-gray-200 bg-white p-3 md:grid-cols-[24px_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center">
                                      <Checkbox
                                        checked={option.enabled !== false}
                                        onCheckedChange={(checked) =>
                                          updateFieldOption(selectedStep.id, field.id, optionIndex, (current) => ({
                                            ...current,
                                            enabled: Boolean(checked),
                                          }))
                                        }
                                      />
                                      <Input
                                        value={option.label}
                                        onChange={(event) =>
                                          updateFieldOption(selectedStep.id, field.id, optionIndex, (current) => ({
                                            ...current,
                                            label: event.target.value,
                                          }))
                                        }
                                        placeholder="选项名称"
                                      />
                                      <Input
                                        value={option.value}
                                        onChange={(event) =>
                                          updateFieldOption(selectedStep.id, field.id, optionIndex, (current) => ({
                                            ...current,
                                            value: slugifyValue(event.target.value) || event.target.value,
                                          }))
                                        }
                                        placeholder="选项值"
                                      />
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                                        onClick={() => removeFieldOption(selectedStep.id, field.id, optionIndex)}
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                              <div className="space-y-2">
                                <Label>枚举展示方式</Label>
                                <select
                                  value={field.enumDisplay || 'select'}
                                  onChange={(event) =>
                                    updateStep(selectedStep.id, (step) => ({
                                      ...step,
                                      fields: step.fields.map((current) =>
                                        current.id === field.id
                                          ? { ...current, enumDisplay: event.target.value as IssuanceStepFieldEnumDisplay }
                                          : current,
                                      ),
                                    }))
                                  }
                                  className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm"
                                >
                                  <option value="select">下拉选择</option>
                                  <option value="cards">卡片选项</option>
                                </select>
                              </div>
                              <div className="space-y-2">
                                <Label>选择方式</Label>
                              <select
                                value={field.selectionMode || 'single'}
                                onChange={(event) =>
                                  updateStep(selectedStep.id, (step) => ({
                                    ...step,
                                    fields: step.fields.map((current) =>
                                      current.id === field.id
                                        ? { ...current, selectionMode: event.target.value as IssuanceStepFieldSelectionMode }
                                        : current,
                                    ),
                                  }))
                                }
                                className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm"
                              >
                                <option value="single">单选</option>
                                <option value="multiple">多选</option>
                              </select>
                            </div>
                            </>
                          )}
                        </div>
                        <div className="mt-4 flex flex-wrap gap-4">
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={field.enabled}
                              onCheckedChange={(checked) =>
                                updateStep(selectedStep.id, (step) => ({
                                  ...step,
                                  fields: step.fields.map((current) =>
                                    current.id === field.id ? { ...current, enabled: checked } : current,
                                  ),
                                }))
                              }
                            />
                            <span className="text-sm text-gray-700">显示字段</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={field.investorVisible}
                              onCheckedChange={(checked) =>
                                updateStep(selectedStep.id, (step) => ({
                                  ...step,
                                  fields: step.fields.map((current) =>
                                    current.id === field.id ? { ...current, investorVisible: checked } : current,
                                  ),
                                }))
                              }
                            />
                            <span className="text-sm text-gray-700">在投资者门户展示</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={field.required}
                              onCheckedChange={(checked) =>
                                updateStep(selectedStep.id, (step) => ({
                                  ...step,
                                  fields: step.fields.map((current) =>
                                    current.id === field.id ? { ...current, required: checked } : current,
                                  ),
                                }))
                              }
                            />
                            <span className="text-sm text-gray-700">必填字段</span>
                          </div>
                          <Badge className={field.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'}>
                            {field.enabled ? '发行流程显示' : '发行流程隐藏'}
                          </Badge>
                          <Badge className="bg-violet-100 text-violet-700">
                            {getStepFieldDataTypeLabel(field.dataType)}
                          </Badge>
                          <Badge className={field.investorVisible ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-700'}>
                            {field.investorVisible ? '投资者门户展示' : '投资者门户隐藏'}
                          </Badge>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="gap-2 text-red-600 hover:bg-red-50 hover:text-red-700"
                            onClick={() =>
                              setPendingDelete({
                                type: 'stepField',
                                stepId: selectedStep.id,
                                fieldId: field.id,
                                label: '删除流程字段',
                                detail: `将删除“${field.label}”字段，并同步移除所有资产类型对该字段的覆盖规则。`,
                              })
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                            删除字段
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>新增资产类型</DialogTitle>
            <DialogDescription>
              请先创建新的资产类型草稿，系统会自动进入该类型配置页，继续完成字段和发行参数配置。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="newAssetLabel">资产类型名称</Label>
                <Input
                  id="newAssetLabel"
                  value={newAssetTypeForm.label}
                  placeholder="例如：收益凭证类"
                  onChange={(event) =>
                    setNewAssetTypeForm((prev) => ({
                      ...prev,
                      label: event.target.value,
                      id: slugifyValue(prev.id || event.target.value),
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="newAssetLabelEn">英文名称</Label>
                <Input
                  id="newAssetLabelEn"
                  value={newAssetTypeForm.labelEn}
                  placeholder="例如：Yield Certificate"
                  onChange={(event) => setNewAssetTypeForm((prev) => ({ ...prev, labelEn: event.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="newAssetId">类型标识</Label>
              <Input
                id="newAssetId"
                value={newAssetTypeForm.id}
                placeholder="例如：yield_certificate"
                onChange={(event) => setNewAssetTypeForm((prev) => ({ ...prev, id: slugifyValue(event.target.value) }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="newAssetDesc">类型说明</Label>
              <Textarea
                id="newAssetDesc"
                value={newAssetTypeForm.desc}
                placeholder="例如：适用于收益凭证、收益权拆分等场景"
                className="min-h-24"
                onChange={(event) => setNewAssetTypeForm((prev) => ({ ...prev, desc: event.target.value }))}
              />
            </div>

          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
              取消
            </Button>
            <Button
              onClick={addAssetType}
              className="bg-emerald-600 hover:bg-emerald-700"
              disabled={!newAssetTypeForm.label.trim() || !newAssetTypeForm.id.trim()}
            >
              创建并继续配置
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createStepFieldDialogOpen} onOpenChange={setCreateStepFieldDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>新增流程字段</DialogTitle>
            <DialogDescription>
              为当前步骤新增一项发行字段，用于配置发行方在该步骤需要填写的参数。
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="newStepFieldLabel">字段名称</Label>
              <Input
                id="newStepFieldLabel"
                value={newStepFieldForm.label}
                onChange={(event) => setNewStepFieldForm((prev) => ({ ...prev, label: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newStepFieldId">字段标识</Label>
              <Input
                id="newStepFieldId"
                value={newStepFieldForm.id}
                placeholder="留空则按字段名称自动生成"
                onChange={(event) => setNewStepFieldForm((prev) => ({ ...prev, id: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newStepFieldDescription">字段说明</Label>
              <Input
                id="newStepFieldDescription"
                value={newStepFieldForm.description}
                placeholder="说明这项字段的用途"
                onChange={(event) => setNewStepFieldForm((prev) => ({ ...prev, description: event.target.value }))}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="newStepFieldType">数据类型</Label>
                <select
                  id="newStepFieldType"
                  value={newStepFieldForm.dataType}
                  onChange={(event) => setNewStepFieldForm((prev) => ({ ...prev, dataType: event.target.value as IssuanceStepFieldDataType }))}
                  className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm"
                >
                  {STEP_FIELD_DATA_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              {newStepFieldForm.dataType !== 'file' && newStepFieldForm.dataType !== 'enum' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="newStepFieldUnit">单位</Label>
                    <Input
                      id="newStepFieldUnit"
                      value={newStepFieldForm.unit}
                      placeholder="例如：USD、份、%、天"
                      onChange={(event) => setNewStepFieldForm((prev) => ({ ...prev, unit: event.target.value }))}
                    />
                  </div>
                </>
              )}
            </div>
            {newStepFieldForm.dataType !== 'file' && newStepFieldForm.dataType !== 'enum' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="newStepFieldPlaceholder">占位提示</Label>
                  <Input
                    id="newStepFieldPlaceholder"
                    value={newStepFieldForm.placeholder}
                    placeholder="例如：请输入基金管理人名称"
                    onChange={(event) => setNewStepFieldForm((prev) => ({ ...prev, placeholder: event.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="newStepFieldDefaultValue">默认值</Label>
                  <Input
                    id="newStepFieldDefaultValue"
                    value={newStepFieldForm.defaultValue}
                    placeholder="例如：HKDR、50000000、2027-12-31"
                    onChange={(event) => setNewStepFieldForm((prev) => ({ ...prev, defaultValue: event.target.value }))}
                  />
                </div>
              </>
            )}
            {newStepFieldForm.dataType === 'enum' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="newStepFieldOptions">枚举选项</Label>
                  <Textarea
                    id="newStepFieldOptions"
                    value={newStepFieldForm.optionsText}
                    placeholder={'每行一项，支持 value|label 格式，例如：\nHKDR|HKDR\nUSDC|USDC'}
                    className="min-h-24"
                    onChange={(event) => setNewStepFieldForm((prev) => ({ ...prev, optionsText: event.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="newStepFieldEnumDisplay">枚举展示方式</Label>
                  <select
                    id="newStepFieldEnumDisplay"
                    value={newStepFieldForm.enumDisplay}
                    onChange={(event) => setNewStepFieldForm((prev) => ({ ...prev, enumDisplay: event.target.value as IssuanceStepFieldEnumDisplay }))}
                    className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm"
                  >
                    <option value="select">下拉选择</option>
                    <option value="cards">卡片选项</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="newStepFieldSelectionMode">选择方式</Label>
                  <select
                    id="newStepFieldSelectionMode"
                    value={newStepFieldForm.selectionMode}
                    onChange={(event) => setNewStepFieldForm((prev) => ({ ...prev, selectionMode: event.target.value as IssuanceStepFieldSelectionMode }))}
                    className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm"
                  >
                    <option value="single">单选</option>
                    <option value="multiple">多选</option>
                  </select>
                </div>
              </>
            )}
            <div className="flex flex-wrap gap-6">
              <div className="flex items-center gap-2">
                <Switch
                  checked={newStepFieldForm.enabled}
                  onCheckedChange={(checked) => setNewStepFieldForm((prev) => ({ ...prev, enabled: checked }))}
                />
                <span className="text-sm text-gray-700">默认在发行流程显示</span>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={newStepFieldForm.investorVisible}
                  onCheckedChange={(checked) => setNewStepFieldForm((prev) => ({ ...prev, investorVisible: checked }))}
                />
                <span className="text-sm text-gray-700">默认在投资者门户展示</span>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={newStepFieldForm.required}
                  onCheckedChange={(checked) => setNewStepFieldForm((prev) => ({ ...prev, required: checked }))}
                />
                <span className="text-sm text-gray-700">默认设为必填</span>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={newStepFieldForm.issuerReadOnly}
                  onCheckedChange={(checked) => setNewStepFieldForm((prev) => ({ ...prev, issuerReadOnly: checked }))}
                />
                <span className="text-sm text-gray-700">默认发行方不可编辑</span>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={newStepFieldForm.locked}
                  onCheckedChange={(checked) => setNewStepFieldForm((prev) => ({ ...prev, locked: checked }))}
                />
                <span className="text-sm text-gray-700">默认锁定（不可取消选中）</span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateStepFieldDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={() => addStepField(selectedStep?.id ?? 1)} className="bg-emerald-600 hover:bg-emerald-700">
              确认新增
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={complianceModuleDialogOpen} onOpenChange={setComplianceModuleDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>新增合规模块</DialogTitle>
            <DialogDescription>
              为合规配置步骤新增一个合规模块，包含模块名称、说明和字段分配。</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="newModuleTitle">模块名称</Label>
              <Input
                id="newModuleTitle"
                value={newComplianceModuleForm.title}
                onChange={(event) => setNewComplianceModuleForm((prev) => ({ ...prev, title: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newModuleId">模块标识</Label>
              <Input
                id="newModuleId"
                value={newComplianceModuleForm.id}
                placeholder="留空则按名称自动生成"
                onChange={(event) => setNewComplianceModuleForm((prev) => ({ ...prev, id: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newModuleDescription">模块说明</Label>
              <Input
                id="newModuleDescription"
                value={newComplianceModuleForm.description}
                placeholder="简要说明该模块的功能"
                onChange={(event) => setNewComplianceModuleForm((prev) => ({ ...prev, description: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>展示模式</Label>
              <select
                value={newComplianceModuleForm.displayMode}
                onChange={(event) => setNewComplianceModuleForm((prev) => ({ ...prev, displayMode: event.target.value as 'readonly' | 'editable' }))}
                className="h-10 w-full rounded-md border border-gray-200 bg-white px-3 text-sm"
              >
                <option value="editable">可配置 - 发行方可编辑模块内的字段</option>
                <option value="readonly">只读 - 仅向发行方展示模块内容</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setComplianceModuleDialogOpen(false)}>
              取消
            </Button>
            <Button
              onClick={addComplianceModule}
              className="bg-emerald-600 hover:bg-emerald-700"
              disabled={!newComplianceModuleForm.title.trim()}
            >
              确认新增
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{pendingDelete?.label || '确认删除'}</DialogTitle>
            <DialogDescription>{pendingDelete?.detail}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              取消
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
