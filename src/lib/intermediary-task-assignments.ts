'use client';

/** 纯仓单项目：原依赖 rwa-demo-shared（基金/债券资产库）——仓单任务 assetId=receiptId 查不到共享资产，
 *  落 fallback（assetId 兜底）。此处内联最小替代，保持函数签名不变。 */
const SHARED_TASK_STATUS_OPTIONS = [
  { value: 'active', label: '已上线' },
  { value: 'rejected', label: '已驳回' },
  { value: 'pending_review', label: '审核中' },
  { value: 'suspended', label: '暂停中' },
  { value: 'liquidating', label: '清算中' },
] as const;

function getSharedAssetById(_id: string): { name: string; code: string; lifecycleStatus: string } | null {
  return null;
}

function getLifecycleStatusLabel(status: string) {
  return SHARED_TASK_STATUS_OPTIONS.find((item) => item.value === status)?.label || status;
}

export type IssuerTaskAssignmentStatus = 'assigned' | 'in_progress' | 'completed' | 'blocked';

export interface IssuerTaskAssignment {
  id: string;
  assetId: string;
  assetName: string;
  assetCode: string;
  assetLifecycleStatus: string;
  intermediaryId: string;
  intermediaryName: string;
  intermediaryType: 'law_firm' | 'accounting_firm' | 'security_audit_firm' | 'fund_secretary' | 'licensed_entity' | 'contract_tech_firm';
  taskType: string;
  sourceNode: string;
  assignmentMode: 'broker_operation';
  description: string;
  dueDate: string;
  assignedBy: string;
  sourceRecord: string;
  status: IssuerTaskAssignmentStatus;
  rejectReason?: string;
  rejectedAt?: string;
  resubmittedAt?: string;
  remindedAt?: string;
  deliverables: string[];
}

const STORAGE_KEY = 'rwa_platform_intermediary_assignments';

const DEFAULT_ASSIGNMENTS: IssuerTaskAssignment[] = [
  {
    id: 'assign_0',
    assetId: '4',
    assetName: '全球不动产收益基金',
    assetCode: 'CE-Global-RE',
    assetLifecycleStatus: '待上线',
    intermediaryId: 'intermediary_6',
    intermediaryName: '维港基金秘书服务有限公司',
    intermediaryType: 'fund_secretary',
    taskType: '维护 NAV 与年化收益披露',
    sourceNode: '上线前基金运营治理',
    assignmentMode: 'broker_operation',
    description: '补充基金董事会纪要、更新 NAV 披露口径，并维护年化收益展示说明。',
    dueDate: '2026-06-09',
    assignedBy: 'RWA项目方产品负责人',
    sourceRecord: 'TASK-RE-SECRETARY-000',
    status: 'assigned',
    deliverables: ['NAV 维护记录', '年化收益说明', '董事会纪要摘要'],
  },
  {
    id: 'assign_1',
    assetId: '3',
    assetName: '亚太科技股权基金',
    assetCode: 'APE-Tech-APAC',
    assetLifecycleStatus: '审核中',
    intermediaryId: 'intermediary_3',
    intermediaryName: '环球律师事务所',
    intermediaryType: 'law_firm',
    taskType: '补充法律意见书',
    sourceNode: '发行申请补正',
    assignmentMode: 'broker_operation',
    description: '根据平台审核意见补充股权穿透、UBO 和知识产权合规法律意见。',
    dueDate: '2026-06-12',
    assignedBy: 'RWA项目方运营经理',
    sourceRecord: 'TASK-APE-LEGAL-001',
    status: 'in_progress',
    deliverables: ['更新版法律意见书', 'UBO穿透说明', '知识产权合规补充函'],
  },
  {
    id: 'assign_2',
    assetId: '4',
    assetName: '全球不动产收益基金',
    assetCode: 'CE-Global-RE',
    assetLifecycleStatus: '待上线',
    intermediaryId: 'intermediary_1',
    intermediaryName: '香港虚拟资产服务有限公司',
    intermediaryType: 'licensed_entity',
    taskType: '维护募资钱包与白名单方案',
    sourceNode: '上线前准备',
    assignmentMode: 'broker_operation',
    description: '完成主副募资钱包报备、白名单同步方案和投资者沟通模板准备。',
    dueDate: '2026-06-08',
    assignedBy: 'RWA项目方运营经理',
    sourceRecord: 'TASK-RE-OPS-002',
    status: 'assigned',
    deliverables: ['主副募资钱包报备文件', '白名单同步清单', '上线公告模板'],
  },
  {
    id: 'assign_3',
    assetId: '5',
    assetName: '全球AI算力ETF',
    assetCode: 'AIE-ETF-Global',
    assetLifecycleStatus: '暂停中',
    intermediaryId: 'intermediary_4',
    intermediaryName: '毕马威会计事务所',
    intermediaryType: 'accounting_firm',
    taskType: '出具暂停期间估值复核',
    sourceNode: '暂停整改',
    assignmentMode: 'broker_operation',
    description: '针对暂停期间 NAV 波动与成分股估值模型出具复核报告。',
    dueDate: '2026-06-18',
    assignedBy: 'RWA项目方风控负责人',
    sourceRecord: 'TASK-AIE-AUDIT-003',
    status: 'assigned',
    deliverables: ['估值复核报告', '暂停期间信息披露建议'],
  },
  {
    id: 'assign_4',
    assetId: '6',
    assetName: '绿色能源基础设施基金',
    assetCode: 'GEIF-Infra-01',
    assetLifecycleStatus: '清算中',
    intermediaryId: 'intermediary_1',
    intermediaryName: '香港虚拟资产服务有限公司',
    intermediaryType: 'licensed_entity',
    taskType: '清算期投资者沟通与分配',
    sourceNode: '清算分配',
    assignmentMode: 'broker_operation',
    description: '准备清算期公告、资产处置说明和分配节奏安排。',
    dueDate: '2026-06-25',
    assignedBy: 'RWA项目方清算专员',
    sourceRecord: 'TASK-GEIF-LIQ-004',
    status: 'in_progress',
    deliverables: ['清算期公告', '资产处置说明', '分配时间表'],
  },
  {
    id: 'assign_5',
    assetId: '2',
    assetName: '亚洲美元债券优选基金',
    assetCode: 'ASF-Asia-USD',
    assetLifecycleStatus: '已驳回',
    intermediaryId: 'intermediary_5',
    intermediaryName: '安全链审计公司',
    intermediaryType: 'security_audit_firm',
    taskType: '补充智能合约复测结果',
    sourceNode: '驳回复审',
    assignmentMode: 'broker_operation',
    description: '针对被驳回资产补传复测报告和关键漏洞修复说明。',
    dueDate: '2026-06-10',
    assignedBy: 'RWA项目方技术负责人',
    sourceRecord: 'TASK-ASF-SEC-005',
    status: 'blocked',
    deliverables: ['漏洞复测报告', '修复说明', '链上配置变更记录'],
  },
  {
    id: 'assign_warehouse_seed',
    assetId: 'whr_005',
    assetName: '纺织面料仓单',
    assetCode: 'WHX-WHR-2026-005',
    assetLifecycleStatus: '待部署',
    intermediaryId: 'intermediary_18',
    intermediaryName: '链合约技术服务有限公司',
    intermediaryType: 'contract_tech_firm',
    taskType: '仓单代币化铸币',
    sourceNode: '仓单凭证数字化 · 铸币申请',
    assignmentMode: 'broker_operation',
    description: '仓单 WHX-WHR-2026-005（纺织面料仓单）整仓数字化数字凭证创建任务：完成合约部署与铸造，并填写交付信息。接收钱包：0x9Wx4A7c2E8bD51F3a6C09e42B7d85A1c6F3b2E9d4（演示种子任务——配套发行方门户「待部署」状态仓单）',
    dueDate: '2026-08-28',
    assignedBy: '无锡仓商户（金融机构联合登录）',
    sourceRecord: 'TASK-WHR-MINT-SEED',
    status: 'assigned',
    deliverables: ['合约地址', '铸币交易哈希', '铸币数量', '交付钱包地址'],
  },
  {
    id: 'assign_debt_seed',
    assetId: 'whr_002',
    assetName: '百货仓单',
    assetCode: 'WHX-WHR-2026-002',
    assetLifecycleStatus: '计息中',
    intermediaryId: 'intermediary_18',
    intermediaryName: '链合约技术服务有限公司',
    intermediaryType: 'contract_tech_firm',
    taskType: '债权收益权数字凭证铸造',
    sourceNode: '金融机构 SCF · 放款后债权凭证铸造',
    description: '债权收益权数字凭证铸造任务：底层资产为仓单 WHX-WHR-2026-002（百货仓单）质押借款，放款本金 42,600 USDC · 年化 8.5% · 借款周期 90 天。完成凭证合约部署与铸造，交付信息（凭证合约地址/铸造 TxHash/凭证符号）回填后凭证进入汇银托管钱包。',
    dueDate: '2026-12-20',
    assignedBy: '金融机构 财务管理岗',
    assignmentMode: 'broker_operation',
    sourceRecord: 'TASK-DC-MINT-SEED',
    status: 'assigned',
    deliverables: ['凭证合约地址', '铸造交易哈希', '凭证符号', '铸造数量'],
  },
];

export function getStoredIssuerTaskAssignments(): IssuerTaskAssignment[] {
  if (typeof window === 'undefined') return DEFAULT_ASSIGNMENTS;
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return DEFAULT_ASSIGNMENTS;
  try {
    return JSON.parse(stored) as IssuerTaskAssignment[];
  } catch {
    return DEFAULT_ASSIGNMENTS;
  }
}

export function saveIssuerTaskAssignments(assignments: IssuerTaskAssignment[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(assignments));
}

export function updateIssuerTaskAssignments(
  matcher: (assignment: IssuerTaskAssignment) => boolean,
  updater: (assignment: IssuerTaskAssignment) => IssuerTaskAssignment,
) {
  const assignments = getStoredIssuerTaskAssignments();
  const next = assignments.map((assignment) => (matcher(assignment) ? updater(assignment) : assignment));
  saveIssuerTaskAssignments(next);
  return next;
}

export function updateIssuerTaskAssignmentById(
  id: string,
  patch: Partial<IssuerTaskAssignment>,
) {
  return updateIssuerTaskAssignments(
    (assignment) => assignment.id === id,
    (assignment) => ({
      ...assignment,
      ...patch,
      id: assignment.id,
    }),
  );
}

export function removeIssuerTaskAssignmentById(id: string) {
  const assignments = getStoredIssuerTaskAssignments();
  const next = assignments.filter((assignment) => assignment.id !== id);
  saveIssuerTaskAssignments(next);
  return next;
}

export function updateIssuerTaskAssignmentsForAssetAndType(
  assetId: string,
  intermediaryType: IssuerTaskAssignment['intermediaryType'],
  patch: Partial<Pick<IssuerTaskAssignment, 'status' | 'description' | 'rejectReason' | 'rejectedAt' | 'resubmittedAt'>>,
  reason?: string,
) {
  return updateIssuerTaskAssignments(
    (assignment) => assignment.assetId === assetId && assignment.intermediaryType === intermediaryType,
    (assignment) => ({
      ...assignment,
      ...patch,
      description: patch.description || assignment.description,
      rejectReason: patch.rejectReason ?? (patch.status === 'blocked' ? reason || assignment.rejectReason : undefined),
      rejectedAt: patch.rejectedAt ?? (patch.status === 'blocked' ? new Date().toISOString() : undefined),
      resubmittedAt: patch.resubmittedAt ?? (patch.status === 'in_progress' ? new Date().toISOString() : assignment.resubmittedAt),
    }),
  );
}

export function createIssuerTaskAssignment(input: Omit<IssuerTaskAssignment, 'id' | 'assetName' | 'assetCode' | 'assetLifecycleStatus' | 'assignmentMode' | 'sourceRecord'>) {
  const asset = getSharedAssetById(input.assetId);
  const assignments = getStoredIssuerTaskAssignments();
  const created: IssuerTaskAssignment = {
    ...input,
    id: `assign_${Date.now()}`,
    assetName: asset?.name || input.assetId,
    assetCode: asset?.code || input.assetId,
    assetLifecycleStatus: asset ? getLifecycleStatusLabel(asset.lifecycleStatus) : input.assetId,
    assignmentMode: 'broker_operation',
    sourceRecord: `TASK-${Date.now()}`,
  };
  const next = [created, ...assignments];
  saveIssuerTaskAssignments(next);
  return created;
}

export function upsertIssuerTaskAssignmentByAssetAndIntermediary(
  input: Omit<IssuerTaskAssignment, 'id' | 'assetName' | 'assetCode' | 'assetLifecycleStatus' | 'assignmentMode' | 'sourceRecord'>,
) {
  const asset = getSharedAssetById(input.assetId);
  const assignments = getStoredIssuerTaskAssignments();
  const matchedIndex = assignments.findIndex(
    (assignment) =>
      assignment.assetId === input.assetId &&
      assignment.intermediaryId === input.intermediaryId &&
      assignment.intermediaryType === input.intermediaryType,
  );

  if (matchedIndex >= 0) {
    const updated: IssuerTaskAssignment = {
      ...assignments[matchedIndex],
      ...input,
      assetName: asset?.name || assignments[matchedIndex].assetName,
      assetCode: asset?.code || assignments[matchedIndex].assetCode,
      assetLifecycleStatus: asset ? getLifecycleStatusLabel(asset.lifecycleStatus) : assignments[matchedIndex].assetLifecycleStatus,
    assignmentMode: 'broker_operation',
      sourceRecord: assignments[matchedIndex].sourceRecord,
      resubmittedAt: new Date().toISOString(),
    };
    const next = [...assignments];
    next[matchedIndex] = updated;
    saveIssuerTaskAssignments(next);
    return updated;
  }

  return createIssuerTaskAssignment(input);
}

export function getAssignmentStatusLabel(status: IssuerTaskAssignmentStatus) {
  return {
    assigned: '已指派',
    in_progress: '进行中',
    completed: '已完成',
    blocked: '阻塞',
  }[status];
}

export const TASK_ASSIGNMENT_ASSET_STATUS_OPTIONS = SHARED_TASK_STATUS_OPTIONS;
