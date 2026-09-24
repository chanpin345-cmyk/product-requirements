export type PrdDocSlug =
  | 'platform-summary-prd'
  | 'investor-prd'
  | 'issuer-prd'
  | 'intermediary-prd'
  | 'admin-prd'
  | 'warehouse-tokenization-prd';

export interface PrdFlowNode {
  title: string;
  detail?: string;
  owner?: string;
  prototypeHref?: string;
  /** 泳道图/实体框图：节点所属角色泳道或角色框 */
  lane?: string;
  /** 状态机图：分支/终态标记 */
  kind?: 'state' | 'terminal' | 'failed';
}

export interface PrdStateBranch {
  /** 分支触发条件（如「审批驳回」「到期未赎回」） */
  label: string;
  /** 分支去向状态 */
  target: string;
  /** 分支视觉色（emerald=正常回流 / red=失败 / amber=处置） */
  tone?: 'emerald' | 'red' | 'amber' | 'slate';
}

/** 实体框图（entity-flow）：跨角色流转箭头（资金流/货流） */
export interface PrdEntityFlow {
  /** 起点角色框（lane 值） */
  from: string;
  /** 终点角色框（lane 值） */
  to: string;
  /** 箭头标签（如「HKDAP 放款」「发货」） */
  label: string;
  /** 箭头类型：money=资金流（默认）/ goods=货流 */
  kind?: 'money' | 'goods';
}

export interface PrdFlowDiagram {
  title: string;
  description?: string;
  /** 图型：linear=线性节点卡（默认）；swimlane=角色泳道图；state-machine=状态机分支图；entity-flow=角色框+流转箭头图 */
  variant?: 'linear' | 'swimlane' | 'state-machine' | 'entity-flow';
  /** 状态机图：从主链节点引出的分支 */
  branches?: Record<string, PrdStateBranch[]>;
  /** 实体框图：跨角色流转箭头 */
  flows?: PrdEntityFlow[];
  nodes: PrdFlowNode[];
}

export interface PrdPrototypeLink {
  label: string;
  href: string;
  description?: string;
}

export interface PrdDocMeta {
  slug: PrdDocSlug;
  fileName: `${PrdDocSlug}.md`;
  title: string;
  shortTitle: string;
  summary: string;
  accent: 'slate' | 'blue' | 'indigo' | 'amber' | 'emerald';
  prototypeLinks?: PrdPrototypeLink[];
  diagrams: PrdFlowDiagram[];
}

export const PRD_DOCS: PrdDocMeta[] = [
  {
    slug: 'platform-summary-prd',
    fileName: 'platform-summary-prd.md',
    title: 'Starrysea RWA 资产代币化平台汇总产品需求 PRD',
    shortTitle: '平台汇总 PRD',
    summary: '覆盖投资者门户、发行方门户、中介机构门户、管理后台的一体化产品需求汇总文档。',
    accent: 'slate',
    prototypeLinks: [
      { label: '发行新资产', href: '/issuer/assets/new', description: '发行方创建资产、配置服务机构与合规参数。' },
      { label: '发行方资产详情', href: '/issuer/assets/1', description: '查看项目状态、协作进度与券商审核流转。' },
      { label: '中介项目协作', href: '/intermediary/projects?role=law-firm', description: '查看同一资产在中介侧的任务、资料和补正状态。' },
      { label: '中介资料交付', href: '/intermediary/files?role=accounting-firm', description: '统一文件上传、版本说明、审核与补正演示。' },
      { label: '持牌券商任务中心', href: '/intermediary/workbench?role=licensed-broker', description: '待处理/已处理任务、任务文件上传、项目复核、钱包维护与上线申请。' },
      { label: '持牌券商项目管理', href: '/intermediary/operations/fundraising-wallets?role=licensed-broker', description: '待提交首发钱包、主副募资/备用金钱包、共用报备文件、RWA 上线申请。' },
      { label: '管理后台资产中心', href: '/admin/assets?tab=initial-review', description: '上线审核与资产属性配置。' },
      { label: '管理后台审核工作台', href: '/admin/reviews', description: '跨门户审核队列和待办汇总。' },
      { label: '投资广场', href: '/investor/assets', description: '投资者浏览产品与进入认购路径。' },
      { label: '投资者认购流程', href: '/investor/subscribe/1', description: '认证、协议签署、钱包与申购提交闭环。' },
    ],
    diagrams: [
      {
        title: '一期主流程图',
        description: '从发行方与中介机构准入，到证监会审批、管理后台上线上架与投资者认购的全平台闭环主线。',
        nodes: [
          { title: '发行方注册准入', owner: '发行方', detail: '注册账号并补齐企业材料，提交后状态为审核中，审核将在 3 个工作日内完成。', prototypeHref: '/auth/issuer/onboarding' },
          { title: '中介机构注册准入', owner: '中介机构', detail: '律所、会所、基金秘书、合约技术、安全审计等角色机构提交企业材料与执业资质。', prototypeHref: '/auth/intermediary/onboarding' },
          { title: '发行方创建资产', owner: '发行方', detail: '填写资产名称、选择持牌券商并补充资产说明，提交后由持牌券商接管。', prototypeHref: '/issuer/assets/new' },
          { title: '持牌券商接管并指派中介', owner: '持牌券商', detail: '确认资产信息后指派律所、会所、基金秘书、合约技术与安全审计等中介机构参与协作。', prototypeHref: '/intermediary/workbench?role=licensed-broker' },
          { title: '中介机构协作交付', owner: '中介机构', detail: '律所、会所、基金秘书、合约技术、安全审计按任务清单上传各自资料，单文件不超过 200MB。', prototypeHref: '/intermediary/files?role=accounting-firm' },
          { title: '持牌券商逐项审核中介资料', owner: '持牌券商', detail: '按信息提供方维度对发行方与各机构资料做项目级复核，不通过则回退补正。', prototypeHref: '/intermediary/workbench?role=licensed-broker' },
          { title: '持牌券商提交证监会审核', owner: '持牌券商', detail: '中介资料审核通过后，由持牌券商汇总提交证监会审核。', prototypeHref: '/intermediary/workbench?role=licensed-broker' },
          { title: '证监会审批', owner: '证监会', detail: '证监会对资产发行进行审批，通过后项目进入上线准备阶段。', prototypeHref: '/issuer/assets/1' },
          { title: '持牌券商发起上线申请并同步提交项目基础信息资料', owner: '持牌券商', detail: '证监会审核通过后，持牌券商发起上线投资者门户申请，同步提交资产概况、底层资产、代币参数与合规配置等项目基础信息资料，由管理后台进行单次上线审核。', prototypeHref: '/intermediary/operations/fundraising-wallets?role=licensed-broker' },
          { title: '管理后台上线审核通过', owner: '管理后台', detail: '管理后台审核资产概况、底层资产、代币参数与合规配置，通过后资产可上线。', prototypeHref: '/admin/assets?tab=initial-review' },
          { title: '投资者认购', owner: '投资者', detail: '浏览产品、完成合格认证并提交认购。', prototypeHref: '/investor/subscribe/1?demo=qualified' },
        ],
      },
    ],
  },
  {
    slug: 'investor-prd',
    fileName: 'investor-prd.md',
    title: 'Starrysea 投资者门户产品需求 PRD',
    shortTitle: '投资者门户 PRD',
    summary: '聚焦产品浏览、普通投资者快速注册、合格认证分流与申购闭环。',
    accent: 'blue',
    prototypeLinks: [
      { label: '投资广场', href: '/investor/assets', description: '游客和投资者浏览产品列表。' },
      { label: '产品详情', href: '/investor/assets/1', description: '披露文件、服务机构与认购限制。' },
      { label: '升级认证', href: '/auth/investor/upgrade', description: '普通投资者升级合格个人或机构投资者。' },
      { label: '认购流程', href: '/investor/subscribe/1', description: '协议签署、钱包白名单与支付确认。' },
    ],
    diagrams: [
      {
        title: '游客旅程流程图',
        description: '游客可直接浏览产品，但在认购前必须先登录。',
        nodes: [
          { title: '进入官网', owner: '游客' },
          { title: '进入投资者门户', owner: '游客', detail: '从首页或门户入口进入投资广场。' },
          { title: '浏览投资广场', owner: '游客', detail: '查看资产列表、筛选与核心指标。' },
          { title: '查看产品详情', owner: '游客', detail: '浏览披露信息、文件资料与关键收益数据。' },
          { title: '点击开始认购', owner: '游客' },
          { title: '跳转登录页', owner: '系统', detail: '要求先登录后继续申购动作。' },
          { title: '登录成功回到原产品', owner: '系统', detail: '保留认购上下文并回跳到原认购页。' },
        ],
      },
      {
        title: '普通投资者升级旅程流程图',
        description: '普通投资者先快速注册，认购时再触发合格认证升级。',
        nodes: [
          { title: '快速注册普通投资者', owner: '普通投资者', detail: '仅创建浏览型账户，不在注册阶段触发 KYC/KYB。' },
          { title: '浏览产品并点击认购', owner: '普通投资者' },
          { title: '选择升级认证类型', owner: '系统', detail: '选择合格个人投资者或合格机构投资者。' },
          { title: '完成 KYC/KYB 与资产认证', owner: '投资者', detail: '包括测评、RWA 知识测评与风险认知书。' },
          { title: '认证通过后回跳认购页', owner: '系统' },
          { title: '填写认购信息并提交', owner: '投资者', detail: '选择金额、链和钱包后提交申购。' },
        ],
      },
      {
        title: '合格投资者申购流程图',
        description: '已完成认证的投资者可直接进入申购校验流程。',
        nodes: [
          { title: '登录投资者门户', owner: '合格投资者' },
          { title: '浏览产品详情', owner: '合格投资者' },
          { title: '点击开始认购', owner: '合格投资者' },
          { title: '系统校验资格与额度', owner: '系统', detail: '校验认证状态、风险等级、钱包与申购限额。' },
          { title: '确认风险并提交申购', owner: '合格投资者' },
          { title: '查看结果与持仓记录', owner: '合格投资者', detail: '可查看申购结果、协议记录与后续持仓。' },
        ],
      },
    ],
  },
  {
    slug: 'issuer-prd',
    fileName: 'issuer-prd.md',
    title: 'Starrysea 发行方门户产品需求 PRD',
    shortTitle: '发行方门户 PRD',
    summary: '聚焦发行方企业准入、新资产申请、中介指派、协作进度与状态追踪。',
    accent: 'indigo',
    prototypeLinks: [
      { label: '发行方仪表盘', href: '/issuer/dashboard', description: '查看资产发行进度与待办。' },
      { label: '发行新资产', href: '/issuer/assets/new', description: '创建资产、合规配置和服务机构选择。' },
      { label: '资产列表', href: '/issuer/assets', description: '查看审核中、已上线和补正资产。' },
      { label: '中介协作', href: '/issuer/intermediaries', description: '跟踪中介任务、审核进度和变更服务机构。' },
    ],
    diagrams: [
      {
        title: '发行方注册生效流程图',
        description: '发行方账号先快速注册，再通过企业材料审核生效。',
        nodes: [
          { title: '进入发行方注册页', owner: '发行方' },
          { title: '填写邮箱、验证码、密码并勾选协议', owner: '发行方', detail: '企业基本信息、证照与授权材料在登录后补齐。' },
          { title: '登录后进入材料补齐引导', owner: '系统' },
          { title: '上传企业证照与授权材料', owner: '发行方', detail: '包含企业证照、公司授权书、被授权人身份证正反面照。' },
          { title: '提交管理后台审核', owner: '发行方' },
          { title: '审核通过后账号生效', owner: '管理后台', detail: '账号生效后才能开始发行新资产。' },
        ],
      },
      {
        title: '资产发行协作流程图',
        description: '发行方负责发起资产并统筹中介协作，不直接维护专业报告与运营数据。',
        nodes: [
          { title: '进入资产管理', owner: '发行方' },
          { title: '点击发行新资产', owner: '发行方' },
          { title: '录入底层资产信息', owner: '发行方' },
          { title: '录入代币参数与部署链', owner: '发行方' },
          { title: '配置分链发行量', owner: '发行方' },
          { title: '选择参与中介机构', owner: '发行方' },
          { title: '提交并通知中介协作', owner: '系统', detail: '系统自动生成各角色协作任务。' },
          { title: '中介机构提交协作资料', owner: '中介机构' },
          { title: '中介资料齐备后自动流转', owner: '系统', detail: '发行方完成资料填写与中介指派后，后续审核由持牌券商执行。' },
          { title: '持牌券商审核', owner: '持牌券商' },
        ],
      },
    ],
  },
  {
    slug: 'intermediary-prd',
    fileName: 'intermediary-prd.md',
    title: 'Starrysea 中介机构门户产品需求 PRD',
    shortTitle: '中介机构 PRD',
    summary: '覆盖中介机构准入、任务接收、资料交付、持牌券商审核与基金秘书运营维护。',
    accent: 'amber',
    prototypeLinks: [
      { label: '持牌券商任务中心', href: '/intermediary/workbench?role=licensed-broker', description: '待处理/已处理任务、任务文件上传、钱包维护和上线申请主线。' },
      { label: '律师任务中心', href: '/intermediary/workbench?role=law-firm', description: '待处理/已处理任务、任务文件上传、法律意见书和合规审查。' },
      { label: '资料中心', href: '/intermediary/files?role=accounting-firm', description: '审计、估值和补正资料上传。' },
      { label: '基金秘书总览', href: '/intermediary/secretary-ops?role=fund-secretary', description: 'NAV、申报、会议纪要和分红维护。' },
    ],
    diagrams: [
      {
        title: '通用中介协作流程图',
        description: '适用于律师事务所、审计机构、技术审计机构等通用协作角色。',
        nodes: [
          { title: '机构注册账号', owner: '中介机构', detail: '邮箱、验证码、密码、确认密码、勾选平台协议即可完成账号注册。' },
          { title: '补齐企业材料', owner: '中介机构' },
          { title: '管理后台审核通过', owner: '管理后台' },
          { title: '收到发行方协作任务', owner: '系统' },
          { title: '查看项目资料与任务要求', owner: '中介机构', detail: '中介后台链接保留 role 参数，地址栏可识别当前机构角色。' },
          { title: '上传交付文件并提交', owner: '中介机构', detail: '必须绑定项目与任务，单文件不超过 200MB。' },
          { title: '持牌券商审核通过或驳回', owner: '持牌券商' },
        ],
      },
      {
        title: '持牌券商流程图',
        description: '持牌券商负责钱包维护、项目审核与上线申请。',
        nodes: [
          { title: '查看被指派项目', owner: '持牌券商' },
          { title: '维护 6 类钱包信息', owner: '持牌券商' },
          { title: '提交审核结果', owner: '持牌券商' },
          { title: '不通过回退到信息提供方补正', owner: '系统' },
          { title: '进入项目审核台', owner: '持牌券商', detail: '按信息提供方维度查看发行方与各机构资料。' },
          { title: '提交管理后台上线审核', owner: '持牌券商', detail: '上线审核边界：资产真实性、资料完整性、参与方文件完整性、代币参数与钱包权限。' },
          { title: '申请上线投资者门户', owner: '持牌券商', detail: '上线审核边界：投资者披露、认购准入、文件可见性、风险提示。' },
        ],
      },
      {
        title: '基金秘书运营维护流程图',
        description: '基金秘书负责后续披露性运营数据的维护与同步。',
        nodes: [
          { title: '查看负责项目', owner: '基金秘书' },
          { title: '进入基金秘书总览', owner: '基金秘书' },
          { title: '维护 NAV 净值', owner: '基金秘书' },
          { title: '维护预估年化收益', owner: '基金秘书' },
          { title: '维护分红信息', owner: '基金秘书' },
          { title: '上传披露文档', owner: '基金秘书', detail: '披露文件单文件不超过 200MB。' },
          { title: '同步到发行方与投资者披露页', owner: '系统' },
        ],
      },
    ],
  },
  {
    slug: 'admin-prd',
    fileName: 'admin-prd.md',
    title: 'Starrysea 管理后台产品需求 PRD',
    shortTitle: '管理后台 PRD',
    summary: '聚焦平台级准入审核、上线审核和资产属性配置。',
    accent: 'emerald',
    prototypeLinks: [
      { label: '资产中心', href: '/admin/assets', description: '上线审核队列与资产属性配置。' },
      { label: '审核工作台', href: '/admin/reviews', description: 'KYC/KYB/中介/发行方统一审核入口。' },
      { label: '发行方准入', href: '/admin/issuers', description: '发行方企业材料审核。' },
      { label: '中介准入', href: '/admin/intermediaries', description: '五类中介机构准入审核。' },
    ],
    diagrams: [
      {
        title: '准入审核流程图',
        description: '发行方与中介机构的账号生效都依赖管理后台准入审核。',
        nodes: [
          { title: '收到企业材料提交', owner: '管理后台' },
          { title: '查看企业证照与授权材料', owner: '管理员' },
          { title: '校验企业基本信息', owner: '管理员' },
          { title: '通过或驳回', owner: '管理员' },
          { title: '结果同步到对应门户', owner: '系统' },
        ],
      },
      {
        title: '资产上线审核流程图',
        description: '持牌券商提交上线审核申请后，管理后台统一审核资产概况、底层资产、代币参数与合规配置，通过后资产上线；或驳回由持牌券商补正后重新提交。',
        nodes: [
          { title: '持牌券商提交上线审核申请', owner: '持牌券商', detail: '证监会审批通过后，发起上线投资者门户申请并同步提交项目基础信息资料，向管理后台提交上线审核申请。', prototypeHref: '/intermediary/operations/fundraising-wallets?role=licensed-broker' },
          { title: '管理后台审核资产概况与底层资产', owner: '管理后台', detail: '审核资产基本信息、底层资产真实性与资料完整性。', prototypeHref: '/admin/assets?tab=initial-review' },
          { title: '管理后台审核代币参数与合规配置', owner: '管理后台', detail: '审核代币参数、部署链、钱包权限与合规配置。', prototypeHref: '/admin/assets?tab=initial-review' },
          { title: '管理后台审核通过，资产上线', owner: '管理后台', detail: '审核通过后同步到投资者门户可见；或驳回，持牌券商补正后重新提交。', prototypeHref: '/admin/assets?tab=initial-review' },
        ],
      },
    ],
  },
  {
    slug: 'warehouse-tokenization-prd',
    fileName: 'warehouse-tokenization-prd.md',
    title: 'Starrysea 异类资产发行（仓单代币化）产品需求 PRD',
    shortTitle: '仓单代币化 PRD',
    summary: '仓单代币化业务全线：发行方门户汇银无锡仓联合登录、铸币申请、汇银质押池质押/解质押、代币销毁、合约技术机构铸币任务流与汇银供应链金融后台。',
    accent: 'emerald',
    prototypeLinks: [
      { label: '账户入口（五门户）', href: '/auth', description: '投资者 / 发行方 / 中介 / 管理后台 / 汇银供应链金融后台五门户导航。' },
      { label: '发行方联合登录', href: '/auth/issuer/login', description: '登录页「汇银无锡仓 · 联合登录」入口。' },
      { label: '汇银无锡仓授权页', href: '/auth/huiyin/authorize', description: '模拟仓库系统授权（独立视觉）。' },
      { label: 'SCF 登录页', href: '/auth/scf/login', description: '汇银供应链金融后台登录（账号密码预填一键登录）。' },
      { label: 'SCF 忘记密码', href: '/auth/scf/forgot-password', description: '内部邮箱重置密码（轻量演示版）。' },
      { label: 'SCF 修改密码', href: '/auth/scf/change-password', description: '账号 + 当前/新密码修改（成功后重新登录）。' },
      { label: '仓单代币化工作台', href: '/issuer/warehouse', description: '仓单列表、发起铸币申请与进度跟踪。' },
      { label: '汇银质押池', href: '/issuer/warehouse/pledge-pool', description: '质押 / 解质押（赎回）入口。' },
      { label: '代币销毁', href: '/issuer/warehouse/burn', description: '独立销毁页面（所有未质押代币均可销毁）。' },
      { label: '合约技术机构任务中心', href: '/intermediary/workbench?role=contract-tech', description: '仓单代币化铸币任务与交付表单。' },
      { label: 'SCF 业务总览', href: '/scf/dashboard', description: '汇银供应链金融后台总览。' },
      { label: 'SCF 质押池配置', href: '/scf/pledge-pool', description: '查看/配置/调整质押池参数（留痕）。' },
      { label: 'SCF 质押信息', href: '/scf/pledges', description: '质押记录、锁仓明细与审批放款。' },
      { label: 'SCF 解质押信息', href: '/scf/redemptions', description: '赎回记录与解锁明细。' },
      { label: 'SCF 逾期待处置', href: '/scf/receipts', description: '归属汇银仓单与到期处置。' },
      { label: 'SCF 销毁信息', href: '/scf/burns', description: '全部销毁记录（双视角 Tabs）。' },
    ],
    diagrams: [
      {
        title: '旅程 A · 铸币融资全流程（角色泳道图）',
        variant: 'swimlane',
        description: '联合登录 → 铸币申请 → 合约技术机构交付 → 质押审批/入池/放款 → 解押申请 → 汇银核算审核 → 确认还款 → 汇银确认回款（释放+解锁）→ 处置；泳道展示发行方 / 汇银 SCF / 合约技术机构的职责边界（跳过券商复核与证监会审核）。',
        nodes: [
          { title: '汇银无锡仓联合登录', lane: '发行方（无锡仓商户）', detail: '发行方登录页跳转仓库系统授权，授权成功后以「无锡仓商户」身份登录发行方门户，直达仓单代币化工作台。', prototypeHref: '/auth/huiyin/authorize' },
          { title: '发起铸币申请', lane: '发行方（无锡仓商户）', detail: '选仓单 + 钱包地址（整仓代币化 · 1 仓单 = 1 代币 · 铸币不锁仓），自动派发铸币任务。', prototypeHref: '/issuer/warehouse' },
          { title: '铸币交付（合约/链/符号/TxHash）', lane: '合约技术服务机构（Starry）', detail: '任务中心收到「仓单代币化铸币」任务，填写交付信息完成铸币，状态推进至「代币已交付发行方」。', prototypeHref: '/intermediary/workbench?role=contract-tech' },
          { title: '发起质押（申请即锁仓）', lane: '发行方（无锡仓商户）', detail: '按品类/数量发起质押并录入稳定币（HKDAP）接收钱包地址，仓库同步锁仓对应品类，状态「质押中·审批中」。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '质押审批（人工定价）', lane: '汇银 SCF', detail: '人工核定金额 + 合同编号 + 合同文件上传；驳回则仓库解锁（V2.2 驳回即解锁）。通过后状态「已审批·待代币入池」。', prototypeHref: '/scf/pledges' },
          { title: '钱包签名转币入池', lane: '发行方（无锡仓商户）', detail: '插件钱包 / WalletConnect 签名将 RWA 代币转入质押池托管地址，状态「代币已入池·待放款」。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '核验入池凭证 · 标记已放款', lane: '汇银 SCF', detail: '风控岗核验签名钱包/TxHash/入池时间无误后，经第三方托管钱包系统线下转账核定金额 HKDAP 至用户登记的稳定币接收钱包，回填托管流水号标记已放款。', prototypeHref: '/scf/pledges' },
          { title: '提交解押申请（品类+还款日期+还款钱包）', lane: '发行方（无锡仓商户）', detail: '选品类/数量、期望还款日期与还款钱包地址提交解押申请，系统预估本息仅供参考，最终以汇银核算核定为准。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '汇银核算审核（核定本息）', lane: '汇银 SCF', detail: '人工核定应还本息合计金额与最晚还款日期（可调整、附审核备注），或驳回（发行方修改后重新提交）。', prototypeHref: '/scf/redemptions' },
          { title: '确认还款（第三方托管转账）', lane: '发行方（无锡仓商户）', detail: '查看审核结果，经第三方托管钱包系统从申请登记的还款钱包地址线下转账核定本息 HKDAP 至质押池，回填托管流水号标记已还款。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '确认回款（释放+解锁）', lane: '汇银 SCF', detail: '人工核对到账金额、还款 TxHash 与来源钱包地址（与质押登记地址一致）无误后确认：释放被质押 RWA 代币回用户钱包 + 同步通知仓库解锁（双指令，失败可重试）。', prototypeHref: '/scf/redemptions' },
          { title: '代币处置（再质押 / 销毁）', lane: '发行方（无锡仓商户）', detail: '解押后的代币可再次质押或销毁（独立销毁页，无需审批）；90 天到期未赎回则货权归汇银处置。', prototypeHref: '/issuer/warehouse/burn' },
        ],
      },
      {
        title: '旅程 B · 汇银运营方（SCF）管理流程（角色泳道图）',
        variant: 'swimlane',
        description: 'SCF 登录 → 总览监控 → 审批放款 → 参数调整 → 到期处置 → 销毁审计；泳道展示汇银 SCF 各岗位（池管理员/风控岗）与发行方的交互。',
        nodes: [
          { title: 'SCF 登录', lane: '汇银 SCF（池管理员）', detail: '账户入口第五卡片 → SCF 登录页（内部邮箱 + 密码）→ 总览；支持演示直进兼容。', prototypeHref: '/auth/scf/login' },
          { title: '业务总览监控', lane: '汇银 SCF（池管理员）', detail: '指标卡（在押仓单/质押核定总额/HKDAP 已放款/期限）+ 待审批提醒 + 四大信息块入口 + 最新动态。', prototypeHref: '/scf/dashboard' },
          { title: '质押审批', lane: '汇银 SCF（风控岗）', detail: '质押信息页「审批」：人工核定金额 + 合同编号 + 合同文件（可预览）；驳回附理由即解锁货权。', prototypeHref: '/scf/pledges' },
          { title: '核验入池凭证并标记已放款', lane: '汇银 SCF（风控岗）', detail: '「放款」弹窗核验签名钱包/TxHash/入池时间 → 放款转账由第三方托管钱包系统线下完成（HKDAP 至用户登记的稳定币接收钱包）→ 回填托管流水号标记已放款。', prototypeHref: '/scf/pledges' },
          { title: '解押申请核算审核 + 回款人工确认', lane: '汇银 SCF（风控岗）', detail: '解质押信息页「核算审核」核定本息合计与最晚还款日期（可驳回）；用户还款后「确认回款」核对到账金额与来源地址，确认后释放代币并通知仓库解锁（双指令失败可重试）。', prototypeHref: '/scf/redemptions' },
          { title: '质押池参数调整（留痕）', lane: '汇银 SCF（池管理员）', detail: '质押率/利率/期限/审批时限/放款上限/宽限期调整，填写原因全量留痕，实时广播发行方门户。', prototypeHref: '/scf/pledge-pool' },
          { title: '到期处置（货权归汇银）', lane: '汇银 SCF（池管理员）', detail: '期限届满未赎回（宽限期 7 天）→ 货权/代币归汇银 → 解押释放货权 → 仓库放货；逾期待处置页可自行销毁。', prototypeHref: '/scf/receipts' },
          { title: '销毁信息审计', lane: '汇银 SCF（池管理员）', detail: '全部销毁记录（发行方主动销毁 / 汇银到期处置销毁双视角 Tabs），TxHash 全量留痕。', prototypeHref: '/scf/burns' },
        ],
      },
      {
        title: '旅程 C · HKDAP（港元稳定币）资金流转图（角色泳道图）',
        variant: 'swimlane',
        description: '与旅程 A 业务节点一一对应的资金视角视图：泳道按资金参与方划分（汇银资金账户 / 第三方托管钱包系统 / 商户钱包地址），覆盖放款出金、计息、还款回金三条资金主线；与 RWA 代币侧 A/B/C 三托管地址（见 5.7）对照阅读，一张图同时交代「代币流」与「资金流」。',
        nodes: [
          { title: '放款出金（核定本金）', lane: '汇银 SCF（资金账户）', detail: '风控岗核验入池凭证后发起放款：核定金额 HKDAP 由汇银资金账户划出，交由第三方托管钱包系统执行线下转账；回填托管放款流水号（custodyReleaseRefNo）标记已放款。', prototypeHref: '/scf/pledges' },
          { title: '执行放款转账', lane: '第三方托管钱包系统', detail: '从汇银资金侧将核定金额 HKDAP 转账至商户质押时登记的「稳定币接收钱包地址」（stablecoinWalletAddress，申请时录入可修改）；转账在系统外线下完成，系统内落托管流水号凭证。', prototypeHref: '/custody' },
          { title: '本金到账 · 开始计息', lane: '商户钱包地址', detail: 'HKDAP 到账即放款完成，借款按日计提利息：利息 = 借款本金 × 年化利率 × 用款天数 ÷ 365（放款日起算，封顶借款周期；年化利率为汇银审批人工录入）。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '提交解押申请（还款预约）', lane: '商户钱包地址', detail: '商户发起解质押：选品类/数量 + 期望还款日期 + 登记「还款钱包地址」（repayWalletAddress，默认预填质押接收钱包）；系统按计息口径展示自动计算参考本息，以汇银核算核定为准。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '核算审核 · 核定本息', lane: '汇银 SCF（资金账户）', detail: '业务管理员核算审核：核定应还本金 / 利息 / 本息合计 + 最晚还款日期（可调整，附审核备注；驳回可重提）；核定金额为还款转账的唯一依据。', prototypeHref: '/scf/redemptions' },
          { title: '执行还款转账（本息）', lane: '第三方托管钱包系统', detail: '商户确认还款后，由第三方托管钱包系统从登记的还款钱包地址将核定本息 HKDAP 线下转账至质押池 HKDAP 接收地址（hkdapReceiveAddress，汇银财务管理员配置）；回填托管还款流水号（repayCustodyRefNo）标记已还款。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '确认回款 · 双指令解锁', lane: '汇银 SCF（资金账户）', detail: '风控岗人工核对到账本息、托管流水号与还款来源钱包一致性（与质押登记地址比对，一致 ✓ / 不一致需核实）→ 确认回款：释放被质押 RWA 代币（质押池 B 地址 → 商户）+ 通知仓库解锁（双指令，失败可重试）。', prototypeHref: '/scf/redemptions' },
          { title: '资金闭环对照', lane: '第三方托管钱包系统', detail: '资金流对照代币流：放款出金与还款回金均经第三方托管钱包系统线下执行（凭证留痕）；RWA 代币侧同步走 A 商家共用地址 → B 质押池地址（入池/释放）、逾期归 C 地址（见 5.7 托管门户台账）。', prototypeHref: '/custody' },
        ],
      },
      {
        title: '旅程 D · 境内外贸易融资闭环（业务全景角色框图）',
        variant: 'entity-flow',
        description: '商家以保税仓仓单货物质押给汇银获得 HKDAP 放款 → 打款供货商订货 → 供货商发货入保税仓形成新仓单 → 再质押滚动融资；资金流与货流双循环。',
        flows: [
          { from: '国内 · 商家', to: '海外 · 汇银', label: '质押仓单货物', kind: 'money' },
          { from: '海外 · 汇银', to: '国内 · 商家', label: 'HKDAP 放款', kind: 'money' },
          { from: '国内 · 商家', to: '海外 · 供货商', label: '打款订货', kind: 'money' },
          { from: '海外 · 供货商', to: '海外 · 保税仓', label: '发货入仓', kind: 'goods' },
          { from: '海外 · 保税仓', to: '国内 · 商家', label: '仓单/货权凭证', kind: 'goods' },
        ],
        nodes: [
          { lane: '国内 · 商家', title: '商家（发行方 · 国内）', detail: '以保税仓仓单融资采购，销售回款后解押还款。' },
          { lane: '国内 · 商家', title: '质押仓单融资' },
          { lane: '国内 · 商家', title: '打款供货商订货' },
          { lane: '国内 · 商家', title: '解押还款 · 再质押' },
          { lane: '海外 · 汇银', title: '汇银（资金方 · 海外）', detail: '人工定价审批，经托管系统放款与确认回款。' },
          { lane: '海外 · 汇银', title: 'HKDAP 放款 · 按日计息' },
          { lane: '海外 · 汇银', title: '到期未赎回处置兜底' },
          { lane: '海外 · 保税仓', title: '保税仓（货权监管 · 海外）', detail: '货物入库监管、开立仓单与锁仓/解锁执行。' },
          { lane: '海外 · 保税仓', title: '开立仓单 · 执行锁仓解锁' },
          { lane: '海外 · 供货商', title: '供货商（海外）', detail: '收款后组织发货至保税仓，形成新仓单回流。' },
          { lane: '海外 · 供货商', title: '收款 · 发货入仓' },
        ],
      },
      {
        title: '发行链状态机（仓单 → 代币）',
        variant: 'state-machine',
        description: 'alternativeListingStatus 主链：未申请 → 已申请（待部署）→ 部署中 → 已铸币 → 代币已交付发行方；铸币失败为分支（可回流重提）。工作台进度条 3 步展示（已申请 → 部署中 → 已交付）。',
        branches: {
          '已申请 · 待部署（pending_deployment）': [{ label: '铸币失败 · 任务关闭', target: '铸币失败（mint_failed）', tone: 'red' }],
          '铸币失败（mint_failed）': [{ label: '重新提交铸币申请（回流）', target: '已申请 · 待部署（pending_deployment）', tone: 'emerald' }],
        },
        nodes: [
          { title: '未申请（not_applied）', detail: '仓单由汇银线下打包核定后进入工作台，可发起铸币申请（可发起铸币的仓单置顶展示）。', prototypeHref: '/issuer/warehouse' },
          { title: '已申请 · 待部署（pending_deployment）', detail: '提交铸币申请后进入；进度条第一步显示「已申请」。', prototypeHref: '/issuer/warehouse' },
          { title: '部署中（deploying）', detail: 'Starry 接单部署合约，锁仓不发生（铸币环节不锁仓）。', prototypeHref: '/intermediary/workbench?role=contract-tech' },
          { title: '已铸币（minted）', detail: '链上铸造完成、待交付；工作台进度条高亮第二步。', prototypeHref: '/issuer/warehouse' },
          { title: '代币已交付发行方（delivered_to_issuer）', kind: 'terminal', detail: '交付表单（合约地址/链/符号/TxHash）落库 → 可质押融资 / 在钱包中查看；进度条三步全亮。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '铸币失败（mint_failed）', kind: 'failed', detail: '任务关闭、仓单随时可用；支持「重新提交铸币申请」回流已申请。', prototypeHref: '/issuer/warehouse' },
        ],
      },
      {
        title: '质押链状态机（融资 → 还清/处置）',
        variant: 'state-machine',
        description: 'pledgeStatus 主链：可质押 → 质押中（审批）→ 已审批·待入池 → 已入池·待放款 → 已放款·计息 → 已解押；驳回/到期处置/再质押为分支。',
        branches: {
          '质押中 · 审批中（pledged）': [
            { label: '审批驳回（V2.2 驳回即解锁）', target: '可质押（available）', tone: 'red' },
          ],
          '已放款 · 计息中（accruing）': [
            { label: '90 天届满未赎回（宽限期 7 天）', target: '货权归汇银（held_by_huiyin）', tone: 'amber' },
          ],
          '已解押（redeemed / partially_redeemed）': [
            { label: '再次发起质押（re_pledged）', target: '质押中 · 审批中（pledged）', tone: 'emerald' },
          ],
        },
        nodes: [
          { title: '可质押（available）', detail: '已交付且未质押；驳回后也回到此态（V2.2 驳回即解锁货权）。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '质押中 · 审批中（pledged）', detail: '提交申请即仓库锁仓（品类价值占比映射代币数量）；SCF 人工定价审核。', prototypeHref: '/scf/pledges' },
          { title: '已审批 · 待代币入池（approved）', detail: '核定金额 + 合同归档；等待发行方钱包签名转币入池。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '已入池 · 待放款（transferred）', detail: '代币入池托管；风控核验凭证后经第三方托管钱包系统线下转账放款，后台标记已放款。', prototypeHref: '/scf/pledges' },
          { title: '已放款 · 计息中（accruing）', detail: 'HKDAP 到账开始按日计提利息；可随时发起解质押。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '已解押（redeemed / partially_redeemed）', detail: '汇银确认回款后解押：释放被质押代币回用户钱包 + 通知仓库解锁；部分解押按占比推进。', prototypeHref: '/scf/redemptions' },
          { title: '货权归汇银（held_by_huiyin）', kind: 'terminal', detail: '90 天届满未赎回处置终态：解押释放货权 → 仓库放货；汇银可自行销毁（burned）。', prototypeHref: '/scf/receipts' },
        ],
      },
    ],
  },
];

export function getPrdDocMeta(slug: string) {
  return PRD_DOCS.find((item) => item.slug === slug);
}
