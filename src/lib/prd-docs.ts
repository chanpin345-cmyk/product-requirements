export type PrdDocSlug =
  | 'platform-summary-prd'
  | 'investor-prd'
  | 'issuer-prd'
  | 'intermediary-prd'
  | 'admin-prd';

export interface PrdFlowNode {
  title: string;
  detail?: string;
  owner?: string;
  prototypeHref?: string;
}

export interface PrdFlowDiagram {
  title: string;
  description?: string;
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
      { label: '持牌券商任务中心', href: '/intermediary/workbench?role=licensed-broker', description: '待处理/已处理任务、任务文件上传、项目复核、钱包维护、代币化与上线申请。' },
      { label: '持牌券商项目管理', href: '/intermediary/operations/fundraising-wallets?role=licensed-broker', description: '待提交首次代币化钱包、主副募资/备用金钱包、共用报备文件、RWA 代币化和上线申请。' },
      { label: '管理后台资产中心', href: '/admin/assets?tab=initial-review', description: '首发审核、代币化审核与上线审核。' },
      { label: '管理后台审核工作台', href: '/admin/reviews', description: '跨门户审核队列和待办汇总。' },
      { label: '投资广场', href: '/investor/assets', description: '投资者浏览产品与进入认购路径。' },
      { label: '投资者认购流程', href: '/investor/subscribe/1', description: '认证、协议签署、钱包与申购提交闭环。' },
    ],
    diagrams: [
      {
        title: '一期主流程图',
        description: '从发行方发起资产申请，到投资者完成申购的全平台闭环主线。',
        nodes: [
          { title: '发行方注册并完成准入', owner: '发行方', detail: '注册账号并补齐企业材料，提交后状态为审核中，审核将在 3 个工作日内完成。', prototypeHref: '/auth/issuer/onboarding' },
          { title: '中介机构注册并完成准入', owner: '中介机构', detail: '各角色机构提交企业材料与执业资质。', prototypeHref: '/auth/intermediary/onboarding' },
          { title: '发行方创建 RWA 资产申请', owner: '发行方', detail: '填写底层资产信息、代币参数、部署链及分链发行量，并在角色配置步骤选择可参与的中介机构角色。', prototypeHref: '/issuer/assets/new' },
          { title: '中介机构完成协作交付', owner: '中介机构', detail: '按任务清单上传法律、审计、技术、基金秘书和钱包相关资料，单文件不超过 200MB。', prototypeHref: '/intermediary/files?role=accounting-firm' },
          { title: '系统流转持牌券商复核', owner: '系统', detail: '中介协作资料齐备后自动流转到持牌券商审核。', prototypeHref: '/issuer/assets/1' },
          { title: '持牌券商完成项目审核', owner: '持牌券商', detail: '对发行方与各机构资料做二次项目级审核。', prototypeHref: '/intermediary/operations/fundraising-wallets?role=licensed-broker' },
          { title: '管理后台完成首发审核', owner: '管理后台', detail: '审核项目首次发行资料并推进到可代币化阶段。', prototypeHref: '/admin/assets?tab=initial-review' },
          { title: '持牌券商发起 RWA 代币化申请', owner: '持牌券商', detail: '提交代币化申请并确认项目代币参数。', prototypeHref: '/intermediary/operations/fundraising-wallets?role=licensed-broker' },
          { title: '管理后台审核并完成代币化', owner: '管理后台', detail: '执行或确认代币化完成，项目进入待上线。', prototypeHref: '/admin/assets?tab=initial-review' },
          { title: '持牌券商申请上线投资者门户', owner: '持牌券商', detail: '发起投资者门户上架申请。', prototypeHref: '/intermediary/operations/fundraising-wallets?role=licensed-broker' },
          { title: '管理后台审核上线', owner: '管理后台', detail: '审核通过后同步到投资者门户可见。', prototypeHref: '/admin/assets?tab=initial-review' },
          { title: '投资者认证并完成申购', owner: '投资者', detail: '浏览产品、完成合格认证并提交认购。', prototypeHref: '/investor/subscribe/1?demo=qualified' },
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
      { label: '持牌券商任务中心', href: '/intermediary/workbench?role=licensed-broker', description: '待处理/已处理任务、任务文件上传、代币化、钱包和上线申请主线。' },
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
        description: '持牌券商负责钱包维护、项目审核、代币化申请与上线申请。',
        nodes: [
          { title: '查看被指派项目', owner: '持牌券商' },
          { title: '维护 6 类钱包信息', owner: '持牌券商' },
          { title: '提交审核结果', owner: '持牌券商' },
          { title: '不通过回退到信息提供方补正', owner: '系统' },
          { title: '进入项目审核台', owner: '持牌券商', detail: '按信息提供方维度查看发行方与各机构资料。' },
          { title: '提交管理后台首发审核', owner: '持牌券商', detail: '首发审核边界：资产真实性、资料完整性、参与方文件完整性。' },
          { title: '发起 RWA 代币化申请', owner: '持牌券商', detail: '代币化审核边界：链、代币参数、钱包权限、合约部署准备。' },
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
    summary: '聚焦平台级准入审核、首发审核、代币化审核、上线审核和资产属性配置。',
    accent: 'emerald',
    prototypeLinks: [
      { label: '资产中心', href: '/admin/assets', description: '首发、代币化、上线三段审核。' },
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
        title: '资产首发审核流程图',
        description: '管理后台只负责首发审核，不负责已上线资产的日常更新审核。',
        nodes: [
          { title: '持牌券商提交首发审核', owner: '持牌券商' },
          { title: '管理后台进入资产中心审核', owner: '管理后台' },
          { title: '查看发行方与中介资料', owner: '管理员' },
          { title: '通过或驳回首发申请', owner: '管理员' },
          { title: '通过后进入待代币化申请', owner: '系统' },
        ],
      },
      {
        title: '代币化审核流程图',
        description: '首发审核通过后，管理后台审核链、代币参数、钱包权限与合约部署准备。',
        nodes: [
          { title: '持牌券商提交 RWA 代币化申请', owner: '持牌券商' },
          { title: '管理后台核对链和代币参数', owner: '管理员' },
          { title: '核对钱包权限与合约部署准备', owner: '管理员' },
          { title: '执行或确认合约部署', owner: '管理员' },
          { title: '进入待申请上线状态', owner: '系统' },
        ],
      },
      {
        title: '上线审核流程图',
        description: '项目完成代币化后，由持牌券商发起上线申请，管理后台审核是否进入投资者门户。',
        nodes: [
          { title: '持牌券商提交上线申请', owner: '持牌券商' },
          { title: '查看代币化结果与披露完整性', owner: '管理员' },
          { title: '审核通过', owner: '管理员' },
          { title: '同步上线投资者门户', owner: '系统' },
        ],
      },
    ],
  },
];

export function getPrdDocMeta(slug: string) {
  return PRD_DOCS.find((item) => item.slug === slug);
}
