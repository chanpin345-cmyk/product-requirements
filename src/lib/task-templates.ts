'use client';

export type TaskTemplatePriority = 'high' | 'medium' | 'low';

export type TaskTemplatePeriodicity = 'none' | 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface TaskTemplate {
  id: string;
  name: string;
  description: string;
  applicableAssetTypes: string[];
  applicableIntermediaryTypes: ('law_firm' | 'accounting_firm' | 'security_audit_firm' | 'fund_secretary' | 'contract_tech_firm')[];
  taskType: string;
  taskDescriptionTemplate: string;
  dueDateOffsetDays: number;
  deliverables: string[];
  priority: TaskTemplatePriority;
  periodicity: TaskTemplatePeriodicity;
  periodicStartDate?: string;
  periodicEndDate?: string;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  usageCount: number;
}

const STORAGE_KEY = 'rwa_platform_task_templates';

const DEFAULT_TEMPLATES: TaskTemplate[] = [
  {
    id: 'tpl_001',
    name: '季度财务审计',
    description: '季度财务报表审计及复核，适用于所有有收益披露的资产',
    applicableAssetTypes: ['全部'],
    applicableIntermediaryTypes: ['accounting_firm'],
    taskType: '审计报告',
    taskDescriptionTemplate: '请为{项目名称}提供季度财务审计报告，发行方为{发行方}，截止日期为{截止日期}。需包含资产负债表、利润表、现金流量表及附注。',
    dueDateOffsetDays: 30,
    deliverables: ['季度审计报告', '财务报表附注', '管理层沟通函'],
    priority: 'high',
    periodicity: 'quarterly',
    periodicStartDate: '2026-01-01',
    isEnabled: true,
    createdAt: '2026-06-01',
    updatedAt: '2026-07-05',
    usageCount: 12,
  },
  {
    id: 'tpl_002',
    name: '年度法律意见书更新',
    description: '年度合规法律意见书，涵盖股权结构、UBO、监管合规等',
    applicableAssetTypes: ['全部'],
    applicableIntermediaryTypes: ['law_firm'],
    taskType: '法律意见书',
    taskDescriptionTemplate: '请为{项目名称}更新年度法律意见书，发行方为{发行方}，截止日期为{截止日期}。需包含股权穿透核查、UBO声明、合规性评估等内容。',
    dueDateOffsetDays: 45,
    deliverables: ['年度法律意见书', '股权穿透结构图', 'UBO声明书'],
    priority: 'high',
    periodicity: 'yearly',
    periodicStartDate: '2026-01-01',
    isEnabled: true,
    createdAt: '2026-06-01',
    updatedAt: '2026-06-20',
    usageCount: 5,
  },
  {
    id: 'tpl_003',
    name: 'NAV月度更新',
    description: '每月净值更新与披露维护',
    applicableAssetTypes: ['全部'],
    applicableIntermediaryTypes: ['fund_secretary'],
    taskType: '运营维护',
    taskDescriptionTemplate: '请完成{项目名称}本月NAV净值更新，截止日期为{截止日期}。需核对底层资产估值、计算单位净值、更新披露口径。',
    dueDateOffsetDays: 5,
    deliverables: ['月度NAV报告', '估值明细表', '披露口径说明'],
    priority: 'medium',
    periodicity: 'monthly',
    periodicStartDate: '2026-01-01',
    isEnabled: true,
    createdAt: '2026-06-05',
    updatedAt: '2026-07-01',
    usageCount: 24,
  },
  {
    id: 'tpl_004',
    name: '智能合约安全审计',
    description: '智能合约安全审计与漏洞扫描',
    applicableAssetTypes: ['全部'],
    applicableIntermediaryTypes: ['security_audit_firm'],
    taskType: '安全审计',
    taskDescriptionTemplate: '请为{项目名称}提供智能合约安全审计服务，发行方为{发行方}，截止日期为{截止日期}。需包含代码审计、漏洞扫描、渗透测试及修复建议。',
    dueDateOffsetDays: 21,
    deliverables: ['安全审计报告', '漏洞清单及分级', '修复验证报告'],
    priority: 'high',
    periodicity: 'none',
    isEnabled: true,
    createdAt: '2026-06-10',
    updatedAt: '2026-06-15',
    usageCount: 8,
  },
  {
    id: 'tpl_005',
    name: '半年度估值复核',
    description: '半年度估值模型与资产估值复核',
    applicableAssetTypes: ['全部'],
    applicableIntermediaryTypes: ['accounting_firm'],
    taskType: '估值报告',
    taskDescriptionTemplate: '请为{项目名称}出具半年度估值复核报告，发行方为{发行方}，截止日期为{截止日期}。需验证估值模型合理性、抽样复核资产估值、出具复核结论。',
    dueDateOffsetDays: 25,
    deliverables: ['估值复核报告', '估值模型评估', '抽样测试记录'],
    priority: 'medium',
    periodicity: 'quarterly',
    periodicStartDate: '2026-01-01',
    isEnabled: true,
    createdAt: '2026-06-12',
    updatedAt: '2026-06-28',
    usageCount: 6,
  },
  {
    id: 'tpl_006',
    name: '合规检查与补正',
    description: '定期合规性检查与问题补正',
    applicableAssetTypes: ['全部'],
    applicableIntermediaryTypes: ['law_firm'],
    taskType: '合规审查',
    taskDescriptionTemplate: '请为{项目名称}进行合规检查与补正，发行方为{发行方}，截止日期为{截止日期}。需检查信息披露、投资者适当性、反洗钱等合规事项。',
    dueDateOffsetDays: 14,
    deliverables: ['合规检查报告', '问题整改清单', '补正证明文件'],
    priority: 'high',
    periodicity: 'monthly',
    periodicStartDate: '2026-01-01',
    isEnabled: true,
    createdAt: '2026-06-15',
    updatedAt: '2026-07-02',
    usageCount: 10,
  },
  {
    id: 'tpl_007',
    name: '合约技术服务',
    description: '智能合约开发、部署与升级维护服务',
    applicableAssetTypes: ['全部'],
    applicableIntermediaryTypes: ['contract_tech_firm'],
    taskType: '合约技术服务',
    taskDescriptionTemplate: '请为{项目名称}提供合约技术服务，发行方为{发行方}，截止日期为{截止日期}。需包含智能合约开发方案、合约部署与初始化、合约升级与维护说明。',
    dueDateOffsetDays: 21,
    deliverables: ['智能合约开发方案', '合约部署与初始化记录', '合约升级与维护说明'],
    priority: 'high',
    periodicity: 'none',
    isEnabled: true,
    createdAt: '2026-06-15',
    updatedAt: '2026-07-10',
    usageCount: 0,
  },
  {
    id: 'tpl_008',
    name: '信息披露草拟与复核',
    description: '定期披露文件草拟、合规复核与发布前定稿',
    applicableAssetTypes: ['全部'],
    applicableIntermediaryTypes: ['law_firm', 'fund_secretary'],
    taskType: '信息披露',
    taskDescriptionTemplate: '请为{项目名称}草拟并复核本期信息披露文件，发行方为{发行方}，截止日期为{截止日期}。需包含披露口径核对、风险提示语、监管要求符合性说明。',
    dueDateOffsetDays: 10,
    deliverables: ['披露文件定稿', '合规复核备忘录', '发布前清单'],
    priority: 'medium',
    periodicity: 'monthly',
    periodicStartDate: '2026-01-01',
    isEnabled: true,
    createdAt: '2026-06-18',
    updatedAt: '2026-07-08',
    usageCount: 4,
  },
  {
    id: 'tpl_009',
    name: '投资者沟通材料准备',
    description: '投资者会议材料、问询回复口径与披露问答整理',
    applicableAssetTypes: ['全部'],
    applicableIntermediaryTypes: ['law_firm', 'fund_secretary', 'accounting_firm'],
    taskType: '投资者沟通',
    taskDescriptionTemplate: '请为{项目名称}准备投资者沟通材料，发行方为{发行方}，截止日期为{截止日期}。需包含问答口径、财务与运营要点摘要、风险提示说明。',
    dueDateOffsetDays: 7,
    deliverables: ['投资者问答口径', '会议要点摘要', '风险提示说明'],
    priority: 'medium',
    periodicity: 'none',
    isEnabled: true,
    createdAt: '2026-06-22',
    updatedAt: '2026-07-12',
    usageCount: 6,
  },
  {
    id: 'tpl_010',
    name: '年度估值报告',
    description: '年度底层资产估值、估值方法说明与持续估值更新',
    applicableAssetTypes: ['全部'],
    applicableIntermediaryTypes: ['accounting_firm'],
    taskType: '估值报告',
    taskDescriptionTemplate: '请为{项目名称}出具年度估值报告，发行方为{发行方}，截止日期为{截止日期}。需包含估值模型、关键假设、抽样复核记录与估值结论。',
    dueDateOffsetDays: 40,
    deliverables: ['年度估值报告', '估值模型说明', '抽样复核记录'],
    priority: 'high',
    periodicity: 'yearly',
    periodicStartDate: '2026-01-01',
    isEnabled: true,
    createdAt: '2026-06-25',
    updatedAt: '2026-07-15',
    usageCount: 3,
  },
  {
    id: 'tpl_011',
    name: '合约部署前安全核验',
    description: '部署前权限、白名单与预言机接入核验',
    applicableAssetTypes: ['全部'],
    applicableIntermediaryTypes: ['security_audit_firm', 'contract_tech_firm'],
    taskType: '部署核验',
    taskDescriptionTemplate: '请为{项目名称}完成合约部署前安全核验，发行方为{发行方}，截止日期为{截止日期}。需包含权限矩阵核验、白名单配置检查、预言机接入验证。',
    dueDateOffsetDays: 14,
    deliverables: ['部署前核验报告', '权限矩阵核对表', '预言机接入验证记录'],
    priority: 'high',
    periodicity: 'none',
    isEnabled: true,
    createdAt: '2026-06-28',
    updatedAt: '2026-07-18',
    usageCount: 2,
  },
  {
    id: 'tpl_012',
    name: '基金治理与董事会材料',
    description: '基金董事会会议材料、决议归档与治理文件维护',
    applicableAssetTypes: ['全部'],
    applicableIntermediaryTypes: ['fund_secretary', 'law_firm'],
    taskType: '治理维护',
    taskDescriptionTemplate: '请为{项目名称}准备基金治理与董事会材料，发行方为{发行方}，截止日期为{截止日期}。需包含会议议程、决议草案、董事会签到与归档清单。',
    dueDateOffsetDays: 18,
    deliverables: ['董事会会议材料', '决议草案', '归档清单'],
    priority: 'medium',
    periodicity: 'quarterly',
    periodicStartDate: '2026-01-01',
    isEnabled: true,
    createdAt: '2026-07-01',
    updatedAt: '2026-07-20',
    usageCount: 1,
  },
];

function getStoredTemplates(): TaskTemplate[] {
  if (typeof window === 'undefined') return DEFAULT_TEMPLATES;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error('Failed to parse task templates from storage', e);
  }
  return DEFAULT_TEMPLATES;
}

function saveTemplates(templates: TaskTemplate[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
    window.dispatchEvent(new Event('task-templates-updated'));
  } catch (e) {
    console.error('Failed to save task templates', e);
  }
}

export function getTaskTemplates(): TaskTemplate[] {
  return getStoredTemplates();
}

export function getEnabledTaskTemplates(): TaskTemplate[] {
  return getStoredTemplates().filter(t => t.isEnabled);
}

export function getTaskTemplatesByIntermediaryType(
  intermediaryType: 'law_firm' | 'accounting_firm' | 'security_audit_firm' | 'fund_secretary' | 'contract_tech_firm'
): TaskTemplate[] {
  return getEnabledTaskTemplates().filter(
    t => t.applicableIntermediaryTypes.includes(intermediaryType)
  );
}

export function getTaskTemplateById(id: string): TaskTemplate | undefined {
  return getStoredTemplates().find(t => t.id === id);
}

export function createTaskTemplate(
  template: Omit<TaskTemplate, 'id' | 'createdAt' | 'updatedAt' | 'usageCount'>
): TaskTemplate {
  const templates = getStoredTemplates();
  const newTemplate: TaskTemplate = {
    ...template,
    id: `tpl_${Date.now()}`,
    createdAt: new Date().toISOString().split('T')[0],
    updatedAt: new Date().toISOString().split('T')[0],
    usageCount: 0,
  };
  templates.unshift(newTemplate);
  saveTemplates(templates);
  return newTemplate;
}

export function updateTaskTemplate(
  id: string,
  updates: Partial<Omit<TaskTemplate, 'id' | 'createdAt'>>
): TaskTemplate | undefined {
  const templates = getStoredTemplates();
  const index = templates.findIndex(t => t.id === id);
  if (index === -1) return undefined;
  templates[index] = {
    ...templates[index],
    ...updates,
    updatedAt: new Date().toISOString().split('T')[0],
  };
  saveTemplates(templates);
  return templates[index];
}

export function deleteTaskTemplate(id: string): boolean {
  const templates = getStoredTemplates();
  const filtered = templates.filter(t => t.id !== id);
  if (filtered.length === templates.length) return false;
  saveTemplates(filtered);
  return true;
}

export function toggleTaskTemplate(id: string): TaskTemplate | undefined {
  const templates = getStoredTemplates();
  const index = templates.findIndex(t => t.id === id);
  if (index === -1) return undefined;
  templates[index] = {
    ...templates[index],
    isEnabled: !templates[index].isEnabled,
    updatedAt: new Date().toISOString().split('T')[0],
  };
  saveTemplates(templates);
  return templates[index];
}

export function incrementTemplateUsage(id: string): void {
  const templates = getStoredTemplates();
  const index = templates.findIndex(t => t.id === id);
  if (index === -1) return;
  templates[index].usageCount += 1;
  saveTemplates(templates);
}

export function applyTemplateVariables(
  template: TaskTemplate,
  variables: {
    projectName: string;
    issuerName: string;
    dueDate: string;
  }
): {
  taskType: string;
  description: string;
  deliverables: string[];
  priority: TaskTemplatePriority;
} {
  const description = template.taskDescriptionTemplate
    .replace(/\{项目名称\}/g, variables.projectName)
    .replace(/\{发行方\}/g, variables.issuerName)
    .replace(/\{截止日期\}/g, variables.dueDate)
    .replace(/\{当前日期\}/g, new Date().toISOString().split('T')[0]);

  return {
    taskType: template.taskType,
    description,
    deliverables: [...template.deliverables],
    priority: template.priority,
  };
}

export const TASK_TEMPLATE_PRIORITY_LABELS: Record<TaskTemplatePriority, string> = {
  high: '高',
  medium: '中',
  low: '低',
};

export const TASK_TEMPLATE_PERIODICITY_LABELS: Record<TaskTemplatePeriodicity, string> = {
  none: '一次性',
  daily: '每日',
  weekly: '每周',
  monthly: '每月',
  quarterly: '每季度',
  yearly: '每年',
};

export const INTERMEDIARY_TYPE_LABELS: Record<string, string> = {
  law_firm: '律师事务所',
  accounting_firm: '会计师事务所',
  security_audit_firm: '技术审计机构',
  fund_secretary: '基金秘书',
  contract_tech_firm: '合约技术服务机构',
};
