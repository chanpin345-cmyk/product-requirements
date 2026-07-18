'use client';

import { useEffect, useState } from 'react';
import type { IntermediaryType } from '@/lib/intermediary-utils';

// 首发任务模板：发行方提交新资产后，系统按"资产类型 + 中介角色类型"匹配，
// 自动向各参与中介角色派发一次性首发任务（区别于持牌券商的周期性运营任务模板）。

export type IssuanceTaskPriority = 'high' | 'medium' | 'low';

export interface IssuanceTaskTemplate {
  id: string;
  name: string;                          // 模板名，如"发行方首发-法律意见书"
  applicableAssetTypes: string[];        // ['全部'] 或具体资产类型，匹配 product.type
  intermediaryType: IntermediaryType;    // 单一中介角色
  taskType: string;                      // 任务类型，如"法律意见书出具"
  descriptionTemplate: string;           // 含 {项目名称}/{发行方}/{截止日期}/{当前日期} 变量
  deliverables: string[];                // 交付物清单
  dueDateOffsetDays: number;             // 截止日期偏移（发行方提交后 N 天）
  priority: IssuanceTaskPriority;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = 'starrysea_issuance_task_templates';
const UPDATE_EVENT = 'issuance-task-templates-updated';

export const ISSUANCE_TASK_PRIORITY_LABELS: Record<IssuanceTaskPriority, string> = {
  high: '高',
  medium: '中',
  low: '低',
};

export const ISSUANCE_INTERMEDIARY_TYPE_LABELS: Record<string, string> = {
  licensed_entity: '持牌券商',
  law_firm: '律师事务所',
  accounting_firm: '会计师事务所',
  security_audit_firm: '技术审计机构',
  fund_secretary: '基金秘书',
  rating_agency: '评级机构',
  valuation_agency: '评估机构',
  contract_tech_firm: '合约技术服务机构',
};

export const ISSUANCE_INTERMEDIARY_TYPES: IntermediaryType[] = [
  'licensed_entity',
  'law_firm',
  'accounting_firm',
  'security_audit_firm',
  'fund_secretary',
  'contract_tech_firm',
];

const DEFAULT_TEMPLATES: IssuanceTaskTemplate[] = [
  {
    id: 'itpl_001',
    name: '发行方首发-法律意见书',
    applicableAssetTypes: ['全部'],
    intermediaryType: 'law_firm',
    taskType: '法律意见书出具',
    descriptionTemplate: '为 {项目名称}（发行方：{发行方}）出具首发法律意见书，覆盖销售辖区、合格投资者限制与合规架构。截止日期 {截止日期}。',
    deliverables: ['首发法律意见书_签章版.pdf'],
    dueDateOffsetDays: 30,
    priority: 'high',
    isEnabled: true,
    createdAt: '2026-06-01',
    updatedAt: '2026-06-01',
  },
  {
    id: 'itpl_002',
    name: '发行方首发-估值复核报告',
    applicableAssetTypes: ['全部'],
    intermediaryType: 'accounting_firm',
    taskType: '估值复核报告',
    descriptionTemplate: '为 {项目名称}（发行方：{发行方}）出具首发估值复核报告，确认估值口径、底层资产估值假设与审计签章。截止日期 {截止日期}。',
    deliverables: ['首发估值复核报告.pdf'],
    dueDateOffsetDays: 25,
    priority: 'high',
    isEnabled: true,
    createdAt: '2026-06-01',
    updatedAt: '2026-06-01',
  },
  {
    id: 'itpl_003',
    name: '发行方首发-智能合约安全审计',
    applicableAssetTypes: ['全部'],
    intermediaryType: 'security_audit_firm',
    taskType: '智能合约安全审计',
    descriptionTemplate: '为 {项目名称}（发行方：{发行方}）执行首发智能合约安全审计，覆盖 ERC-3643 合规代币合约与权限模块。截止日期 {截止日期}。',
    deliverables: ['首发智能合约安全审计报告.pdf'],
    dueDateOffsetDays: 21,
    priority: 'high',
    isEnabled: true,
    createdAt: '2026-06-01',
    updatedAt: '2026-06-01',
  },
  {
    id: 'itpl_004',
    name: '发行方首发-NAV 初始化与披露',
    applicableAssetTypes: ['全部'],
    intermediaryType: 'fund_secretary',
    taskType: 'NAV 初始化与披露',
    descriptionTemplate: '为 {项目名称}（发行方：{发行方}）完成首发 NAV 初始化与披露口径确认，维护基金治理文件与董事会纪要。截止日期 {截止日期}。',
    deliverables: ['首发NAV初始化报告.pdf', '基金治理文件_董事会纪要.pdf'],
    dueDateOffsetDays: 14,
    priority: 'medium',
    isEnabled: true,
    createdAt: '2026-06-01',
    updatedAt: '2026-06-01',
  },
  {
    id: 'itpl_005',
    name: '发行方首发-钱包报备与代币化方案',
    applicableAssetTypes: ['全部'],
    intermediaryType: 'licensed_entity',
    taskType: '钱包报备与代币化方案',
    descriptionTemplate: '为 {项目名称}（发行方：{发行方}）维护首发代币化钱包任务包（主/副募资钱包、备用金钱包、铸币接收钱包、运营钱包、Owner/Agent 权限钱包），并提交代币化方案。截止日期 {截止日期}。',
    deliverables: ['首发代币化钱包任务包.pdf', '代币化运营方案.pdf'],
    dueDateOffsetDays: 18,
    priority: 'high',
    isEnabled: true,
    createdAt: '2026-06-01',
    updatedAt: '2026-06-01',
  },
  {
    id: 'tpl_contract_tech',
    name: '合约技术服务任务模板',
    applicableAssetTypes: ['全部'],
    intermediaryType: 'contract_tech_firm',
    taskType: '合约技术服务',
    descriptionTemplate: '为 {项目名称}（发行方：{发行方}）提供合约技术服务，包含智能合约开发方案、合约部署与初始化、合约升级与维护说明。截止日期 {截止日期}。',
    deliverables: ['智能合约开发方案', '合约部署与初始化记录', '合约升级与维护说明'],
    dueDateOffsetDays: 21,
    priority: 'high',
    isEnabled: true,
    createdAt: '2026-06-01',
    updatedAt: '2026-06-01',
  },
];

function getStoredTemplates(): IssuanceTaskTemplate[] {
  if (typeof window === 'undefined') return DEFAULT_TEMPLATES;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as IssuanceTaskTemplate[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Failed to parse issuance task templates from storage', e);
  }
  return DEFAULT_TEMPLATES;
}

function saveTemplates(templates: IssuanceTaskTemplate[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
    window.dispatchEvent(new Event(UPDATE_EVENT));
  } catch (e) {
    console.error('Failed to save issuance task templates', e);
  }
}

export function getStoredIssuanceTaskTemplates(): IssuanceTaskTemplate[] {
  return getStoredTemplates();
}

export function saveIssuanceTaskTemplates(templates: IssuanceTaskTemplate[]) {
  saveTemplates(templates);
}

export function getIssuanceTaskTemplates(): IssuanceTaskTemplate[] {
  return getStoredTemplates();
}

export function getEnabledIssuanceTaskTemplates(): IssuanceTaskTemplate[] {
  return getStoredTemplates().filter((t) => t.isEnabled);
}

export function getEnabledIssuanceTaskTemplatesForAssetType(assetType: string): IssuanceTaskTemplate[] {
  return getEnabledIssuanceTaskTemplates().filter(
    (t) => t.applicableAssetTypes.includes('全部') || t.applicableAssetTypes.includes(assetType),
  );
}

export function getIssuanceTaskTemplatesByIntermediaryType(type: IntermediaryType): IssuanceTaskTemplate[] {
  return getEnabledIssuanceTaskTemplates().filter((t) => t.intermediaryType === type);
}

export function getIssuanceTaskTemplateById(id: string): IssuanceTaskTemplate | undefined {
  return getStoredTemplates().find((t) => t.id === id);
}

export function createIssuanceTaskTemplate(
  template: Omit<IssuanceTaskTemplate, 'id' | 'createdAt' | 'updatedAt'>,
): IssuanceTaskTemplate {
  const templates = getStoredTemplates();
  const today = new Date().toISOString().split('T')[0];
  const newTemplate: IssuanceTaskTemplate = {
    ...template,
    id: `itpl_${Date.now()}`,
    createdAt: today,
    updatedAt: today,
  };
  templates.unshift(newTemplate);
  saveTemplates(templates);
  return newTemplate;
}

export function updateIssuanceTaskTemplate(
  id: string,
  updates: Partial<Omit<IssuanceTaskTemplate, 'id' | 'createdAt'>>,
): IssuanceTaskTemplate | undefined {
  const templates = getStoredTemplates();
  const idx = templates.findIndex((t) => t.id === id);
  if (idx < 0) return undefined;
  const next: IssuanceTaskTemplate = {
    ...templates[idx],
    ...updates,
    id,
    updatedAt: new Date().toISOString().split('T')[0],
  };
  templates[idx] = next;
  saveTemplates(templates);
  return next;
}

export function deleteIssuanceTaskTemplate(id: string): boolean {
  const templates = getStoredTemplates();
  const next = templates.filter((t) => t.id !== id);
  if (next.length === templates.length) return false;
  saveTemplates(next);
  return true;
}

export function toggleIssuanceTaskTemplate(id: string): IssuanceTaskTemplate | undefined {
  const templates = getStoredTemplates();
  const idx = templates.findIndex((t) => t.id === id);
  if (idx < 0) return undefined;
  templates[idx] = { ...templates[idx], isEnabled: !templates[idx].isEnabled, updatedAt: new Date().toISOString().split('T')[0] };
  saveTemplates(templates);
  return templates[idx];
}

export function applyIssuanceTemplateVariables(
  template: IssuanceTaskTemplate,
  vars: { projectName: string; issuerName: string; dueDate: string; currentDate?: string },
): { taskType: string; description: string; deliverables: string[] } {
  const currentDate = vars.currentDate || new Date().toISOString().split('T')[0];
  const replace = (s: string) =>
    s
      .replaceAll('{项目名称}', vars.projectName)
      .replaceAll('{发行方}', vars.issuerName)
      .replaceAll('{截止日期}', vars.dueDate)
      .replaceAll('{当前日期}', currentDate);
  return {
    taskType: replace(template.taskType),
    description: replace(template.descriptionTemplate),
    deliverables: template.deliverables.map(replace),
  };
}

export function useIssuanceTaskTemplates() {
  const [templates, setTemplates] = useState<IssuanceTaskTemplate[]>([]);

  useEffect(() => {
    setTemplates(getStoredTemplates());
    const onChange = () => setTemplates(getStoredTemplates());
    window.addEventListener(UPDATE_EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
      window.removeEventListener(UPDATE_EVENT, onChange);
      window.removeEventListener('storage', onChange);
    };
  }, []);

  return templates;
}
