import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  Landmark,
  Shield,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';

export type RwaActor = 'investor' | 'issuer' | 'intermediary' | 'admin';
export type RwaStatus = 'done' | 'active' | 'pending' | 'blocked';

export interface LifecycleStep {
  id: string;
  title: string;
  owner: RwaActor;
  status: RwaStatus;
  date: string;
  description: string;
  href: string;
  evidence: string[];
}

export interface RoleTask {
  id: string;
  role: RwaActor;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  status: '待处理' | '处理中' | '已完成';
  count?: number;
  href: string;
  relatedAsset?: string;
}

export interface DocumentCenterItem {
  id: string;
  title: string;
  category: string;
  owner: string;
  ownerId?: string;
  ownerRole?: RwaActor;
  asset: string;
  assetId?: string;
  status: '已通过' | '待审核' | '需补正' | '已归档';
  updatedAt: string;
  href: string;
  description?: string;
  txHash?: string;
  amount?: number;
  shares?: number;
  fileList?: Array<{
    name: string;
    type: string;
    status: '已通过' | '待审核' | '需补正' | '已归档';
    uploadedAt: string;
    note?: string;
  }>;
}

export interface InvestorDocumentViewer {
  id?: string | null;
  name?: string | null;
  email?: string | null;
}

export const ROLE_LABELS: Record<RwaActor, string> = {
  investor: '投资者',
  issuer: '发行方',
  intermediary: '中介机构',
  admin: '管理后台',
};

export const STATUS_LABELS: Record<RwaStatus, string> = {
  done: '已完成',
  active: '进行中',
  pending: '待处理',
  blocked: '需补正',
};

export const STATUS_CLASS: Record<RwaStatus, string> = {
  done: 'bg-emerald-100 text-emerald-700',
  active: 'bg-blue-100 text-blue-700',
  pending: 'bg-amber-100 text-amber-700',
  blocked: 'bg-red-100 text-red-700',
};

export const PRIORITY_CLASS: Record<RoleTask['priority'], string> = {
  high: 'bg-red-100 text-red-700',
  medium: 'bg-amber-100 text-amber-700',
  low: 'bg-slate-100 text-slate-700',
};

export const LIFECYCLE_STEPS: LifecycleStep[] = [
  {
    id: 'issuer-register',
    title: '项目方注册与 KYB',
    owner: 'issuer',
    status: 'done',
    date: '2026-05-20',
    description: '发行方完成企业 KYB、授权签字人和基础账户开通。',
    href: '/admin/issuers',
    evidence: ['商业登记证', '公司章程', '授权签字人决议'],
  },
  {
    id: 'asset-application',
    title: 'RWA 资产发行申请',
    owner: 'issuer',
    status: 'active',
    date: '2026-05-21',
    description: '发行方提交资产信息、产品文件、底层资产证明和估值材料。',
    href: '/admin/assets',
    evidence: ['资产发行申请表', '产品说明书', '资产证明与估值报告'],
  },
  {
    id: 'intermediary-docs',
    title: '参与方资料上传',
    owner: 'intermediary',
    status: 'pending',
    date: '2026-05-24',
    description: '律师、会计、持牌券商按职责上传法律意见、审计报告和募资钱包报备。',
    href: '/intermediary/workbench',
    evidence: ['法律意见书', '审计报告', '主/副募资钱包报备'],
  },
  {
    id: 'admin-review',
    title: '管理后台逐项审核',
    owner: 'admin',
    status: 'active',
    date: '2026-05-25',
    description: '管理员按提交者身份逐项审核资料，并对缺失或驳回项形成补正任务。',
    href: '/admin/assets',
    evidence: ['文件逐项审核记录', '资料完整性检查', '审核审计日志'],
  },
  {
    id: 'launch',
    title: '资产上线与白名单',
    owner: 'admin',
    status: 'pending',
    date: '待定',
    description: '资料齐备并审核通过后，资产进入上线、白名单和合约配置环节。',
    href: '/admin/assets?tab=registry',
    evidence: ['上线审批', '白名单批次', '合约地址验证'],
  },
  {
    id: 'investor-subscription',
    title: '投资者认证与认购',
    owner: 'investor',
    status: 'active',
    date: '2026-05-30',
    description: '普通投资者需升级为合格投资者，完成协议签署、授权、支付和份额确认。',
    href: '/investor/assets',
    evidence: ['KYC/KYB', '风险测评', '认购协议', '份额协议书'],
  },
  {
    id: 'dividend-holding',
    title: '持仓、分红与赎回',
    owner: 'investor',
    status: 'pending',
    date: '上线后',
    description: '投资者查看持仓、领取分红；发行方与持牌券商跟踪资金和份额运营。',
    href: '/investor/portfolio',
    evidence: ['持仓记录', '分红领取签名', '赎回申请'],
  },
];

export const ROLE_TASKS: RoleTask[] = [
  {
    id: 'admin-review-docs',
    role: 'admin',
    title: '审核 ybIGC 项目参与方文件',
    description: '法律意见书、审计报告和副募资钱包报备仍待复核。',
    priority: 'high',
    status: '待处理',
    count: 3,
    href: '/admin/assets',
    relatedAsset: '投资级公司债券基金',
  },
  {
    id: 'admin-compliance',
    role: 'admin',
    title: '核验投资者全量数据',
    description: '检查王强的 KYC、测评、认购协议和链上交易是否完整归档。',
    priority: 'medium',
    status: '处理中',
    href: '/admin/compliance',
    relatedAsset: '投资级公司债券基金',
  },
  {
    id: 'issuer-resubmit',
    role: 'issuer',
    title: '补充资产发行申请资料',
    description: '资产证明与估值报告仍处于待审核状态，请关注管理后台反馈。',
    priority: 'high',
    status: '待处理',
    count: 1,
    href: '/issuer/assets',
    relatedAsset: '投资级公司债券基金',
  },
  {
    id: 'issuer-investor-records',
    role: 'issuer',
    title: '查看项目协作与审核状态',
    description: '跟进中介协作进度、资料审核结论与提交状态。',
    priority: 'medium',
    status: '处理中',
    href: '/issuer/intermediaries',
    relatedAsset: '投资级公司债券基金',
  },
  {
    id: 'intermediary-wallet',
    role: 'intermediary',
    title: '复核副募资钱包报备',
    description: '副钱包报备仍待审核，可在通过后指定为主募资钱包。',
    priority: 'high',
    status: '待处理',
    count: 1,
    href: '/intermediary/operations/fundraising-wallets',
    relatedAsset: '投资级公司债券基金',
  },
  {
    id: 'intermediary-files',
    role: 'intermediary',
    title: '处理资料补正任务',
    description: '如文件被驳回，可查看原因并重新提交。',
    priority: 'medium',
    status: '处理中',
    href: '/intermediary/files',
  },
  {
    id: 'investor-upgrade',
    role: 'investor',
    title: '普通投资者升级认证',
    description: '完成 KYC/KYB、资产认证、风险测评、RWA测评和免责条款签署后可认购。',
    priority: 'high',
    status: '待处理',
    href: '/auth/investor/upgrade',
  },
  {
    id: 'investor-agreements',
    role: 'investor',
    title: '查看我的协议和交易记录',
    description: '认购成功后可追溯认购协议、份额协议书和链上支付记录。',
    priority: 'low',
    status: '已完成',
    href: '/investor/subscriptions',
  },
];

export const DOCUMENT_CENTER_ITEMS: DocumentCenterItem[] = [
  {
    id: 'doc-001',
    title: '王强-认购协议与份额协议书',
    category: '投资者协议',
    owner: '王强',
    ownerRole: 'investor',
    ownerId: 'investor_demo',
    asset: '投资级公司债券基金',
    assetId: '1c',
    status: '已归档',
    updatedAt: '2026-05-30 10:24',
    href: '/admin/compliance',
    description: '认购金额 10,000 USD，对应份额 10,000 ybIGC，含手写签名与链上支付回执。',
    txHash: '0x98cf8036c4e81f2f0e47a6f9c2890d9aef7a63ee20',
    amount: 10000,
    shares: 10000,
  },
  {
    id: 'doc-001-a',
    title: '王强-合格投资者KYC与资产认证档案',
    category: '投资者认证',
    owner: '王强',
    ownerRole: 'investor',
    ownerId: 'investor_demo',
    asset: '投资级公司债券基金',
    assetId: '1c',
    status: '已通过',
    updatedAt: '2026-01-08 09:27',
    href: '/admin/compliance',
    description: '含个人KYC、资产证明、收入证明和合格投资者认证材料。',
    fileList: [
      { name: '护照身份页.pdf', type: 'KYC身份文件', status: '已通过', uploadedAt: '2026-01-08 09:12', note: '用于个人身份核验' },
      { name: '人脸识别视频回执.mp4', type: 'KYC人脸核验', status: '已通过', uploadedAt: '2026-01-08 09:16', note: '证件信息与活体检测匹配通过' },
      { name: '银行资产证明.pdf', type: '合格投资者资产认证', status: '已通过', uploadedAt: '2026-01-08 09:24', note: '满足合格个人投资者资产门槛' },
      { name: '税单与收入证明.pdf', type: '合格投资者收入认证', status: '已通过', uploadedAt: '2026-01-08 09:27', note: '用于收入与资金来源核验' },
    ],
  },
  {
    id: 'doc-001-b',
    title: '王强-风险测评与RWA知识测评回执',
    category: '投资者测评',
    owner: '王强',
    ownerRole: 'investor',
    ownerId: 'investor_demo',
    asset: '投资级公司债券基金',
    assetId: '1c',
    status: '已通过',
    updatedAt: '2026-01-08 09:45',
    href: '/admin/compliance',
    description: '风险承受能力测评与RWA知识测评均已通过。',
    fileList: [
      { name: '风险承受能力测评回执.pdf', type: '风险测评', status: '已通过', uploadedAt: '2026-01-08 09:40', note: '测评等级：积极型，82/100' },
      { name: 'RWA知识测评回执.pdf', type: 'RWA知识测评', status: '已通过', uploadedAt: '2026-01-08 09:45', note: '测评结果：通过，92/100' },
      { name: 'RWA资产投资风险确认书-王强.pdf', type: '风险同意书', status: '已通过', uploadedAt: '2026-01-08 09:50', note: '已完成风险揭示与免责条款确认' },
      { name: '免责条款手写签名回执.png', type: '免责条款', status: '已通过', uploadedAt: '2026-01-08 09:52', note: '已采集投资者手写签名' },
    ],
  },
  {
    id: 'doc-demo-investor-001',
    title: '周悦宁-认购协议与份额协议书',
    category: '投资者协议',
    owner: '周悦宁',
    ownerRole: 'investor',
    ownerId: 'investor_demo_retail',
    asset: '全球美元货币市场基金',
    assetId: 'p1',
    status: '已归档',
    updatedAt: '2026-05-31 11:18',
    href: '/investor/subscriptions',
    description: '演示账号认购金额 50,000 USD，对应份额 48,858 MMF-USD，含电子签署、支付回执与份额确认记录。',
    txHash: '0x71c7656ec7ab88b098defb751b7401b5f6d8976f20260531',
    amount: 50000,
    shares: 48858,
  },
  {
    id: 'doc-demo-investor-002',
    title: '周悦宁-合格投资者KYC与资产认证档案',
    category: '投资者认证',
    owner: '周悦宁',
    ownerRole: 'investor',
    ownerId: 'investor_demo_retail',
    asset: '全球美元货币市场基金',
    assetId: 'p1',
    status: '已通过',
    updatedAt: '2026-01-16 10:32',
    href: '/investor/settings',
    description: '用于技术演示的合格投资者认证样例，包含身份核验、地址证明、资产证明与收入证明。',
    fileList: [
      { name: '周悦宁-护照身份页.pdf', type: 'KYC身份文件', status: '已通过', uploadedAt: '2026-01-16 09:58', note: '证件信息与登录账户匹配' },
      { name: '周悦宁-地址证明.pdf', type: 'KYC地址证明', status: '已通过', uploadedAt: '2026-01-16 10:06', note: '近三个月银行账单地址证明' },
      { name: '周悦宁-银行资产证明.pdf', type: '合格投资者资产认证', status: '已通过', uploadedAt: '2026-01-16 10:20', note: '满足合格个人投资者资产门槛' },
      { name: '周悦宁-收入证明.pdf', type: '合格投资者收入认证', status: '已通过', uploadedAt: '2026-01-16 10:32', note: '资金来源与收入核验通过' },
    ],
  },
  {
    id: 'doc-demo-investor-003',
    title: '周悦宁-风险测评与RWA知识测评回执',
    category: '投资者测评',
    owner: '周悦宁',
    ownerRole: 'investor',
    ownerId: 'investor_demo_retail',
    asset: '全球美元货币市场基金',
    assetId: 'p1',
    status: '已通过',
    updatedAt: '2026-01-16 11:05',
    href: '/investor/settings',
    description: '风险承受能力测评为积极型，RWA知识测评已通过，可用于演示认购前准入链路。',
    fileList: [
      { name: '周悦宁-风险承受能力测评回执.pdf', type: '风险测评', status: '已通过', uploadedAt: '2026-01-16 10:48', note: '测评等级：积极型，86/100' },
      { name: '周悦宁-RWA知识测评回执.pdf', type: 'RWA知识测评', status: '已通过', uploadedAt: '2026-01-16 11:05', note: '测评结果：通过，94/100' },
    ],
  },
  {
    id: 'doc-001-2',
    title: 'zhangwei-第2笔认购协议与份额协议书',
    category: '投资者协议',
    owner: 'zhangwei',
    ownerRole: 'investor',
    ownerId: 'user_accredited_demo',
    asset: '投资级公司债券基金',
    assetId: '1c',
    status: '已归档',
    updatedAt: '2026-05-29 14:12',
    href: '/investor/subscriptions',
    description: '同一RWA项目第2笔认购，认购金额 25,000 USD，自动生成独立份额协议书。',
    txHash: '0x68af9036c4e81f2f0e47a6f9c2890d9aef7a63ee89',
    amount: 25000,
    shares: 25000,
  },
  {
    id: 'doc-001-2a',
    title: 'zhangwei-合格投资者KYC与资产认证档案',
    category: '投资者认证',
    owner: 'zhangwei',
    ownerRole: 'investor',
    ownerId: 'user_accredited_demo',
    asset: '投资级公司债券基金',
    assetId: '1c',
    status: '已通过',
    updatedAt: '2026-05-27 09:16',
    href: '/investor/settings',
    description: '含KYC身份核验、资产证明与收入证明材料。',
    fileList: [
      { name: '护照身份页.pdf', type: 'KYC身份文件', status: '已通过', uploadedAt: '2026-05-27 09:01', note: '用于个人身份核验' },
      { name: '人脸识别回执.mp4', type: 'KYC活体验证', status: '已通过', uploadedAt: '2026-05-27 09:05', note: '与证件信息匹配通过' },
      { name: '银行资产证明.pdf', type: '资产认证', status: '已通过', uploadedAt: '2026-05-27 09:10', note: '最近30日资产证明' },
      { name: '税单与收入证明.pdf', type: '收入认证', status: '已通过', uploadedAt: '2026-05-27 09:16', note: '用于合格投资者认证' },
    ],
  },
  {
    id: 'doc-001-2b',
    title: 'zhangwei-风险测评与RWA知识测评回执',
    category: '投资者测评',
    owner: 'zhangwei',
    ownerRole: 'investor',
    ownerId: 'user_accredited_demo',
    asset: '投资级公司债券基金',
    assetId: '1c',
    status: '已通过',
    updatedAt: '2026-05-27 09:40',
    href: '/investor/settings',
    description: '风险承受能力测评与RWA知识测评均已通过。',
    fileList: [
      { name: '风险承受能力测评回执.pdf', type: '风险测评', status: '已通过', uploadedAt: '2026-05-27 09:32', note: '测评等级：积极型，82/100' },
      { name: 'RWA知识测评回执.pdf', type: 'RWA知识测评', status: '已通过', uploadedAt: '2026-05-27 09:40', note: '测评结果：通过，92/100' },
    ],
  },
  {
    id: 'doc-001-3',
    title: 'zhangwei-第3笔认购协议与份额协议书',
    category: '投资者协议',
    owner: 'zhangwei',
    ownerRole: 'investor',
    ownerId: 'user_accredited_demo',
    asset: '投资级公司债券基金',
    assetId: '1c',
    status: '已归档',
    updatedAt: '2026-05-28 11:26',
    href: '/investor/subscriptions',
    description: '同一RWA项目第3笔追加认购，认购金额 18,000 USD，钱包签名流程完成。',
    txHash: '0x77bf9036c4e81f2f0e47a6f9c2890d9aef7a63aa33',
    amount: 18000,
    shares: 18000,
  },
  {
    id: 'doc-002',
    title: 'ybIGC-法律意见书',
    category: '法律文件',
    owner: '金杜律师事务所',
    ownerRole: 'intermediary',
    asset: '投资级公司债券基金',
    assetId: '1c',
    status: '待审核',
    updatedAt: '2026-05-22 18:00',
    href: '/admin/assets',
  },
  {
    id: 'doc-003',
    title: 'ybIGC-审计报告',
    category: '审计文件',
    owner: '德勤会计师事务所',
    ownerRole: 'intermediary',
    asset: '投资级公司债券基金',
    assetId: '1c',
    status: '待审核',
    updatedAt: '2026-05-24 13:15',
    href: '/admin/assets',
  },
  {
    id: 'doc-004',
    title: '主募资钱包报备审批文件',
    category: '持牌机构资料',
    owner: '香港虚拟资产服务有限公司',
    ownerRole: 'intermediary',
    asset: '投资级公司债券基金',
    assetId: '1c',
    status: '已通过',
    updatedAt: '2026-05-25 16:10',
    href: '/admin/compliance',
  },
  {
    id: 'doc-005',
    title: '机构投资者 KYB 与 UBO 穿透材料',
    category: '投资者认证',
    owner: '北京创新资本',
    ownerRole: 'investor',
    ownerId: 'user_institutional_demo',
    asset: '全球美元货币市场基金',
    assetId: 'p1',
    status: '已通过',
    updatedAt: '2025-12-15 15:22',
    href: '/admin/compliance',
    description: '机构投资者已完成 KYB、UBO 穿透、董事 KYC 与授权签字人认证。',
    fileList: [
      { name: '公司注册证书.pdf', type: '机构KYB', status: '已通过', uploadedAt: '2025-12-15 15:05', note: '企业主体存续状态正常' },
      { name: 'UBO持股结构图.pdf', type: 'UBO穿透', status: '已通过', uploadedAt: '2025-12-15 15:10', note: '披露持股25%以上实际受益人' },
      { name: '董事身份证明与授权签字人文件.pdf', type: '董事KYC', status: '已通过', uploadedAt: '2025-12-15 15:18', note: '签署权限已核验' },
      { name: '机构资产证明.pdf', type: '资产验证', status: '已通过', uploadedAt: '2025-12-15 15:22', note: '满足机构投资者准入门槛' },
    ],
  },
  {
    id: 'doc-006',
    title: '北京创新资本-机构第1笔认购协议与份额协议书',
    category: '投资者协议',
    owner: '北京创新资本',
    ownerRole: 'investor',
    ownerId: 'user_institutional_demo',
    asset: '全球美元货币市场基金',
    assetId: 'p1',
    status: '已归档',
    updatedAt: '2026-05-27 10:18',
    href: '/investor/subscriptions',
    description: '机构投资者首笔认购，含授权签字人签署记录与链上支付回执。',
    txHash: '0x9fbc8036c4e81f2f0e47a6f9c2890d9aef7a63cc55',
    amount: 300000,
    shares: 293140,
  },
  {
    id: 'doc-007',
    title: '北京创新资本-机构第2笔认购协议与份额协议书',
    category: '投资者协议',
    owner: '北京创新资本',
    ownerRole: 'investor',
    ownerId: 'user_institutional_demo',
    asset: '全球美元货币市场基金',
    assetId: 'p1',
    status: '已归档',
    updatedAt: '2026-05-24 16:42',
    href: '/investor/subscriptions',
    description: '机构投资者同一RWA项目追加认购，第2笔独立份额协议书归档。',
    txHash: '0x8abc9036c4e81f2f0e47a6f9c2890d9aef7a639944',
    amount: 220000,
    shares: 214920,
  },
  {
    id: 'doc-008',
    title: '北京创新资本-机构风险测评与RWA知识测评回执',
    category: '投资者测评',
    owner: '北京创新资本',
    ownerRole: 'investor',
    ownerId: 'user_institutional_demo',
    asset: '全球美元货币市场基金',
    assetId: 'p1',
    status: '已通过',
    updatedAt: '2026-05-23 13:28',
    href: '/investor/settings',
    description: '机构投资者风险测评和RWA知识测评通过记录。',
    fileList: [
      { name: '机构风险测评回执.pdf', type: '风险测评', status: '已通过', uploadedAt: '2026-05-23 13:20', note: '测评等级：稳健型，76/100' },
      { name: 'RWA知识测评回执.pdf', type: 'RWA知识测评', status: '已通过', uploadedAt: '2026-05-23 13:28', note: '测评结果：通过，88/100' },
    ],
  },
];

function normalizeText(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim().toLowerCase();
  return trimmed || null;
}

function buildInvestorMatchKeys(user?: InvestorDocumentViewer | null, demoRole?: string | null) {
  const matchIds = new Set<string>();
  const matchNames = new Set<string>();

  const add = (identity?: { id?: string | null; name?: string | null; emailPrefix?: string | null }) => {
    const id = normalizeText(identity?.id);
    const name = normalizeText(identity?.name);
    const emailPrefix = normalizeText(identity?.emailPrefix);
    if (id) matchIds.add(id);
    if (name) matchNames.add(name);
    if (emailPrefix) matchNames.add(emailPrefix);
  };

  add({
    id: user?.id,
    name: user?.name,
    emailPrefix: user?.email?.split('@')[0],
  });

  if (demoRole === 'investor_accredited') {
    add({ id: 'user_accredited_demo', name: 'zhangwei', emailPrefix: 'zhangwei' });
    add({ id: 'inv-001', name: '张伟', emailPrefix: 'zhangwei' });
  }
  if (demoRole === 'investor_institutional') {
    add({ id: 'user_institutional_demo', name: '北京创新资本', emailPrefix: 'wangjianguo' });
    add({ id: 'inv-001', name: '王建国', emailPrefix: 'wangjianguo' });
  }

  return { matchIds, matchNames };
}

export function getInvestorDocumentItems(user?: InvestorDocumentViewer | null, demoRole?: string | null) {
  const { matchIds, matchNames } = buildInvestorMatchKeys(user, demoRole);

  return DOCUMENT_CENTER_ITEMS.filter((item) => {
    if (item.ownerRole !== 'investor') return false;
    const ownerId = normalizeText(item.ownerId);
    const ownerName = normalizeText(item.owner);
    if (ownerId && matchIds.has(ownerId)) return true;
    if (ownerName && matchNames.has(ownerName)) return true;
    return false;
  });
}

export function getInvestorMatchIdentity(user?: InvestorDocumentViewer | null, demoRole?: string | null) {
  return buildInvestorMatchKeys(user, demoRole);
}

export const LIFECYCLE_ICONS = {
  issuer: Building2,
  investor: Users,
  intermediary: FileText,
  admin: Shield,
};

export const TASK_ICONS = {
  admin: FileCheck2,
  issuer: Landmark,
  intermediary: Upload,
  investor: Wallet,
};

export const STATUS_ICONS = {
  done: CheckCircle2,
  active: Clock,
  pending: Clock,
  blocked: AlertTriangle,
};
