export type StatusDictionaryGroup =
  | 'account'
  | 'file'
  | 'review'
  | 'workflow'
  | 'wallet'
  | 'subscription'
  | 'task';

export interface StatusDictionaryItem {
  label: string;
  className: string;
  description: string;
  order: number;
}

const fallbackStatus: StatusDictionaryItem = {
  label: '未知状态',
  className: 'bg-slate-100 text-slate-700',
  description: '当前状态未进入一期统一字典，可继续按原业务字段展示。',
  order: 999,
};

export const STATUS_DICTIONARY: Record<StatusDictionaryGroup, Record<string, StatusDictionaryItem>> = {
  account: {
    pending: { label: '待生效', className: 'bg-amber-100 text-amber-700', description: '账号已创建，需补齐资料或等待审核。', order: 10 },
    approved: { label: '已生效', className: 'bg-emerald-100 text-emerald-700', description: '账号已通过准入审核，可使用对应门户能力。', order: 20 },
    rejected: { label: '已驳回', className: 'bg-red-100 text-red-700', description: '准入材料未通过，需要补正后重新提交。', order: 30 },
    suspended: { label: '已暂停', className: 'bg-slate-100 text-slate-700', description: '账号被暂停，需由管理后台恢复。', order: 40 },
  },
  file: {
    draft: { label: '草稿待提交', className: 'bg-slate-100 text-slate-700', description: '文件仍在编辑中，尚未进入审核流。', order: 10 },
    uploaded: { label: '已上传', className: 'bg-blue-100 text-blue-700', description: '文件已上传，等待提交或审核。', order: 15 },
    submitted: { label: '已提交', className: 'bg-blue-100 text-blue-700', description: '文件已提交到发行方或平台审核。', order: 20 },
    pending: { label: '待审核', className: 'bg-amber-100 text-amber-700', description: '文件等待审核人处理。', order: 30 },
    under_review: { label: '审核中', className: 'bg-amber-100 text-amber-700', description: '文件正在审核流转中。', order: 35 },
    approved: { label: '已通过', className: 'bg-emerald-100 text-emerald-700', description: '文件已通过审核。', order: 40 },
    final: { label: '已归档', className: 'bg-emerald-100 text-emerald-700', description: '文件已成为当前归档版本。', order: 50 },
    signed: { label: '已签署', className: 'bg-emerald-100 text-emerald-700', description: '文件已完成签署。', order: 55 },
    archived: { label: '已归档', className: 'bg-blue-100 text-blue-700', description: '文件已归档，可用于历史追溯。', order: 60 },
    missing: { label: '缺失', className: 'bg-red-100 text-red-700', description: '必备文件尚未上传。', order: 70 },
    rejected: { label: '已驳回', className: 'bg-red-100 text-red-700', description: '文件需按审核意见补正后重新提交。', order: 80 },
    review: { label: '审核中', className: 'bg-amber-100 text-amber-700', description: '电子签章文件正在审核。', order: 35 },
  },
  review: {
    pending: { label: '待审核', className: 'bg-amber-100 text-amber-700', description: '等待审核结论。', order: 10 },
    approved: { label: '已通过', className: 'bg-emerald-100 text-emerald-700', description: '审核已通过，可进入下一阶段。', order: 20 },
    rejected: { label: '已驳回', className: 'bg-red-100 text-red-700', description: '审核未通过，需要补正。', order: 30 },
  },
  workflow: {
    submitted_to_broker: { label: '待券商审核', className: 'bg-indigo-100 text-indigo-700', description: '发行方已提交持牌券商后台审核。', order: 10 },
    submitted_to_admin: { label: '待后台首发审核', className: 'bg-violet-100 text-violet-700', description: '持牌券商已完成复核并提交管理后台首发审核。', order: 20 },
    pending_tokenization_application: { label: '待券商发起代币化', className: 'bg-sky-100 text-sky-700', description: '首发审核已通过，等待持牌券商提交 RWA 代币化申请。', order: 30 },
    tokenization_deploying: { label: '部署合约中', className: 'bg-purple-100 text-purple-700', description: '管理后台正在执行合约部署与代币化确认。', order: 40 },
    tokenized_ready: { label: '待申请上线投资者门户', className: 'bg-blue-100 text-blue-700', description: '代币化完成，等待持牌券商申请上线。', order: 50 },
    pending_listing_review: { label: '待上线申请审核', className: 'bg-emerald-100 text-emerald-700', description: '持牌券商已提交上线申请，等待管理后台审核。', order: 60 },
    active: { label: '已上线', className: 'bg-emerald-100 text-emerald-700', description: '资产已对投资者门户可见。', order: 70 },
  },
  wallet: {
    draft: { label: '草稿', className: 'bg-slate-100 text-slate-700', description: '钱包信息尚未提交。', order: 10 },
    pending: { label: '待审核', className: 'bg-amber-100 text-amber-700', description: '钱包地址或报备文件等待审核。', order: 20 },
    approved: { label: '已通过', className: 'bg-emerald-100 text-emerald-700', description: '钱包已审核通过。', order: 30 },
    rejected: { label: '已驳回', className: 'bg-red-100 text-red-700', description: '钱包信息需补正后重新提交。', order: 40 },
    active: { label: '已启用', className: 'bg-emerald-100 text-emerald-700', description: '钱包已成为当前可用地址。', order: 50 },
  },
  subscription: {
    draft: { label: '草稿', className: 'bg-slate-100 text-slate-700', description: '认购尚未提交。', order: 10 },
    pending: { label: '待确认', className: 'bg-amber-100 text-amber-700', description: '认购申请等待确认。', order: 20 },
    approved: { label: '已确认', className: 'bg-emerald-100 text-emerald-700', description: '认购已确认。', order: 30 },
    rejected: { label: '已拒绝', className: 'bg-red-100 text-red-700', description: '认购未通过。', order: 40 },
    settled: { label: '已结算', className: 'bg-blue-100 text-blue-700', description: '认购已完成链上或份额结算。', order: 50 },
  },
  task: {
    pending: { label: '待处理', className: 'bg-gray-100 text-gray-700', description: '任务尚未开始处理。', order: 10 },
    assigned: { label: '已指派', className: 'bg-slate-100 text-slate-700', description: '任务已指派给当前机构。', order: 12 },
    in_progress: { label: '进行中', className: 'bg-blue-100 text-blue-700', description: '任务正在处理。', order: 20 },
    review: { label: '审核中', className: 'bg-amber-100 text-amber-700', description: '任务结果已进入审核。', order: 30 },
    submitted: { label: '已处理请等待审核', className: 'bg-amber-100 text-amber-700', description: '任务成果已提交，等待审核人处理。', order: 35 },
    rejected: { label: '已驳回', className: 'bg-red-100 text-red-700', description: '任务结果被驳回，需要补正后重新提交。', order: 38 },
    blocked: { label: '需补正', className: 'bg-red-100 text-red-700', description: '任务被驳回或存在阻断项。', order: 40 },
    completed: { label: '已完成', className: 'bg-emerald-100 text-emerald-700', description: '任务已完成。', order: 50 },
  },
};

export function getStatusDictionaryItem(group: StatusDictionaryGroup, status: string): StatusDictionaryItem {
  return STATUS_DICTIONARY[group][status] || {
    ...fallbackStatus,
    label: status || fallbackStatus.label,
  };
}

export function getStatusLabel(group: StatusDictionaryGroup, status: string) {
  return getStatusDictionaryItem(group, status).label;
}

export function getStatusClassName(group: StatusDictionaryGroup, status: string) {
  return getStatusDictionaryItem(group, status).className;
}
