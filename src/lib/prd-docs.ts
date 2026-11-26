export type PrdDocSlug = 'warehouse-tokenization-prd';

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
  /** 箭头标签（如「USDC 放款」「发货」） */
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
    slug: 'warehouse-tokenization-prd',
    fileName: 'warehouse-tokenization-prd.md',
    title: 'Starrysea 异类资产发行（仓单凭证数字化）产品需求 PRD',
    shortTitle: '仓单凭证数字化 PRD',
    summary: '仓单凭证数字化业务全线：发行方门户金融机构南通仓联合登录、数字凭证创建申请、金融机构质押池质押/解质押、数字凭证销毁、合约技术机构铸币任务流与金融机构供应链金融后台。',
    accent: 'emerald',
    prototypeLinks: [
      { label: '账户入口（五门户）', href: '/auth', description: '投资者 / 发行方 / 中介 / 管理后台 / 金融机构供应链金融后台五门户导航。' },
      { label: '发行方联合登录', href: '/auth/issuer/login', description: '登录页「金融机构南通仓 · 联合登录」入口。' },
      { label: '金融机构南通仓授权页', href: '/auth/huiyin/authorize', description: '模拟仓库系统授权（独立视觉）。' },
      { label: 'SCF 登录页', href: '/auth/scf/login', description: '金融机构供应链金融后台登录（账号密码预填一键登录）。' },
      { label: 'SCF 忘记密码', href: '/auth/scf/forgot-password', description: '内部邮箱重置密码（轻量演示版）。' },
      { label: 'SCF 修改密码', href: '/auth/scf/change-password', description: '账号 + 当前/新密码修改（成功后重新登录）。' },
      { label: '仓单凭证数字化工作台', href: '/issuer/warehouse', description: '仓单列表、发起铸币申请与进度跟踪。' },
      { label: '金融机构质押池', href: '/issuer/warehouse/pledge-pool', description: '质押 / 解质押（赎回）入口。' },
      { label: '代币销毁', href: '/issuer/warehouse/burn', description: '独立销毁页面（所有未质押代币均可销毁）。' },
      { label: '合约技术机构任务中心', href: '/intermediary/workbench?role=contract-tech', description: '仓单凭证数字化数字凭证创建任务与交付表单。' },
      { label: 'SCF 业务总览', href: '/scf/dashboard', description: '金融机构供应链金融后台总览。' },
      { label: 'SCF 质押池配置', href: '/scf/pledge-pool', description: '查看/配置/调整质押池参数（留痕）。' },
      { label: 'SCF 质押信息', href: '/scf/pledges', description: '质押记录、锁仓明细与审批放款。' },
      { label: 'SCF 解质押信息', href: '/scf/redemptions', description: '赎回记录与解锁明细。' },
      { label: 'SCF 逾期待处置', href: '/scf/receipts', description: '归属金融机构仓单与到期处置。' },
      { label: 'SCF 销毁信息', href: '/scf/burns', description: '全部销毁记录（双视角 Tabs）。' },
    ],
    diagrams: [
      {
        title: '旅程 A · 铸币融资全流程（角色泳道图）',
        variant: 'swimlane',
        description: '联合登录 → 铸币申请 → 合约技术机构交付 → 质押审批/入池/放款 → 解押申请 → 金融机构核算审核 → 确认还款 → 金融机构确认回款（释放+解锁）→ 处置；泳道展示发行方 / 金融机构 SCF / 合约技术机构的职责边界（跳过券商复核与证监会审核）。',
        nodes: [
          { title: '金融机构南通仓联合登录', lane: '发行方（南通仓商户）', detail: '发行方登录页跳转仓库系统授权，授权成功后以「南通仓商户」身份登录发行方门户，直达仓单凭证数字化工作台。', prototypeHref: '/auth/huiyin/authorize' },
          { title: '发起铸币申请', lane: '发行方（南通仓商户）', detail: '选仓单 + 钱包地址（整仓数字化 · 1 仓单 = 1 数字凭证 · 创建不锁仓），自动派发铸币任务。', prototypeHref: '/issuer/warehouse' },
          { title: '铸币交付（合约/链/符号/TxHash）', lane: '合约技术服务机构（Starry）', detail: '任务中心收到「仓单凭证数字化数字凭证创建」任务，填写交付信息完成铸币，状态推进至「数字凭证已交付发行方」。', prototypeHref: '/intermediary/workbench?role=contract-tech' },
          { title: '发起质押（申请即锁仓）', lane: '发行方（南通仓商户）', detail: '按品类/数量发起质押并录入稳定币（USDC）接收钱包地址，仓库同步锁仓对应品类，状态「质押中·审批中」。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '质押审批（人工定价）', lane: '金融机构 SCF', detail: '人工核定金额 + 合同编号 + 合同文件上传；驳回则仓库解锁（V2.2 驳回即解锁）。通过后状态「已审批·待数字凭证入池」。', prototypeHref: '/scf/pledges' },
          { title: '钱包签名转币入池', lane: '发行方（南通仓商户）', detail: '插件钱包 / 钱包签名将仓单数字化凭证转入质押池托管地址，状态「数字凭证已入池·待放款」。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '核验入池凭证 · 标记已放款', lane: '金融机构 SCF', detail: '风控岗核验签名钱包/TxHash/入池时间无误后，凭邮箱验证码与身份验证器验证码执行放款——核定金额 USDC 由金融机构管理员钱包转至用户登记的稳定币接收钱包，联动记入商户钱包（V9.0）。', prototypeHref: '/scf/pledges' },
          { title: '提交解押申请（品类+还款日期+还款钱包）', lane: '发行方（南通仓商户）', detail: '选品类/数量、期望还款日期与还款钱包地址提交解押申请，系统预估本息仅供参考，最终以金融机构核算核定为准。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '金融机构核算审核（核定本息）', lane: '金融机构 SCF', detail: '人工核定应还本息合计金额与最晚还款日期（可调整、附审核备注），或驳回（发行方修改后重新提交）。', prototypeHref: '/scf/redemptions' },
          { title: '确认还款（商户钱包转账）', lane: '发行方（南通仓商户）', detail: '查看审核结果，凭邮箱验证码与身份验证器验证码由商户钱包按核定本息 USDC 转账至质押池（V9.0）。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '确认回款（释放+解锁）', lane: '金融机构 SCF', detail: '人工核对到账金额、还款 TxHash 与来源钱包地址（与质押登记地址一致）无误后确认：释放被质押 RWA 代币回用户钱包 + 同步通知仓库解锁（双指令，失败可重试）。', prototypeHref: '/scf/redemptions' },
          { title: '代币处置（再质押 / 销毁）', lane: '发行方（南通仓商户）', detail: '解押后的数字凭证可再次质押或销毁（独立销毁页，无需审批）；90 天到期未赎回则货权归金融机构处置。', prototypeHref: '/issuer/warehouse/burn' },
        ],
      },
      {
        title: '旅程 B · 金融机构运营方（SCF）管理流程（角色泳道图）',
        variant: 'swimlane',
        description: 'SCF 登录 → 总览监控 → 审批放款 → 参数调整 → 到期处置 → 销毁审计；泳道展示金融机构 SCF 各岗位（池管理员/风控岗）与发行方的交互。',
        nodes: [
          { title: 'SCF 登录', lane: '金融机构 SCF（池管理员）', detail: '账户入口第五卡片 → SCF 登录页（内部邮箱 + 密码）→ 总览；支持演示直进兼容。', prototypeHref: '/auth/scf/login' },
          { title: '业务总览监控', lane: '金融机构 SCF（池管理员）', detail: '指标卡（在押仓单/质押核定总额/USDC 已放款/期限）+ 待审批提醒 + 四大信息块入口 + 最新动态。', prototypeHref: '/scf/dashboard' },
          { title: '质押审批', lane: '金融机构 SCF（风控岗）', detail: '质押审核页「审批」：人工核定金额 + 合同编号 + 合同文件（可预览）；驳回附理由即解锁货权。', prototypeHref: '/scf/pledges' },
          { title: '核验入池凭证并标记已放款', lane: '金融机构 SCF（风控岗）', detail: '「放款」弹窗核验签名钱包/TxHash/入池时间 → 金融机构管理员钱包凭据验证（邮箱验证码+身份验证器验证码）放款 USDC 至用户登记的稳定币接收钱包，联动记入商户钱包（V9.0）。', prototypeHref: '/scf/pledges' },
          { title: '解押申请核算审核 + 回款人工确认', lane: '金融机构 SCF（风控岗）', detail: '解质押审核页「核算审核」核定本息合计与最晚还款日期（可驳回）；用户还款后「确认回款」核对到账金额与来源地址，确认后释放数字凭证并通知保税仓解锁（双指令失败可重试）。', prototypeHref: '/scf/redemptions' },
          { title: '质押池参数调整（留痕）', lane: '金融机构 SCF（池管理员）', detail: '质押率/利率/期限/审批时限/放款上限/宽限期调整，填写原因全量留痕，实时广播发行方门户。', prototypeHref: '/scf/pledge-pool' },
          { title: '到期处置（货权归金融机构）', lane: '金融机构 SCF（池管理员）', detail: '期限届满未赎回（宽限期 7 天）→ 货权/数字凭证归金融机构 → 解押释放货权 → 仓库放货；逾期待处置页可自行销毁。', prototypeHref: '/scf/receipts' },
          { title: '销毁信息审计', lane: '金融机构 SCF（池管理员）', detail: '全部销毁记录（发行方主动销毁 / 金融机构到期处置销毁双视角 Tabs），TxHash 全量留痕。', prototypeHref: '/scf/burns' },
        ],
      },
      {
        title: '旅程 C · USDC（港元稳定币）资金流转图（角色泳道图）',
        variant: 'swimlane',
        description: '与旅程 A 业务节点一一对应的资金视角视图：泳道按资金参与方划分（金融机构管理员钱包 / 商户钱包地址），覆盖放款出金、计息、还款回金三条资金主线；与 RWA 代币侧 A/B/C 三托管地址（见 5.7）对照阅读，一张图同时交代「代币流」与「资金流」。',
        nodes: [
          { title: '放款出金（核定本金）', lane: '金融机构 SCF（资金账户）', detail: '风控岗核验入池凭证后发起放款：核定金额 USDC 由金融机构管理员钱包直接转出（本金 + Gas）至用户登记的稳定币接收钱包，联动记入商户钱包（V9.0）；历史种子 custodyReleaseRefNo 保留兼容展示。V9.21：放款弹窗展示完整转账信息（转账金额 / 付款钱包=金融机构管理员 MPC 钱包 / 账户余额 / Gas 费 / 合计扣减 / 目标链 EVM / 收款钱包），余额不足（含 Gas）或钱包未激活时按钮置灰并提示；放款记账补齐出账方——金融机构钱包转出（本金 + Gas）后商户钱包入账。', prototypeHref: '/scf/pledges' },
          { title: '执行放款转账', lane: '金融机构管理员钱包', detail: '从金融机构管理员 MPC 钱包将核定金额 USDC 转账至商户质押时登记的「稳定币接收钱包地址」（stablecoinWalletAddress，V9.0 起自动取商户 MPC 地址）；链上进度见转账详情页（V9.25）。', prototypeHref: '/custody' },
          { title: '本金到账 · 开始计息', lane: '商户钱包地址', detail: 'USDC 到账即放款完成，借款按日计提利息：利息 = 借款本金 × 年化利率 × 用款天数 ÷ 365（放款日起算，封顶借款周期；年化利率为金融机构审批人工录入）。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '提交解押申请（还款预约）', lane: '商户钱包地址', detail: '商户发起解质押：选品类/数量 + 期望还款日期 + 登记「还款钱包地址」（repayWalletAddress，默认预填质押接收钱包）；系统按计息口径展示自动计算参考本息，以金融机构核算核定为准。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '核算审核 · 核定本息', lane: '金融机构 SCF（资金账户）', detail: '业务管理员核算审核：核定应还本金 / 利息 / 本息合计 + 最晚还款日期（可调整，附审核备注；驳回可重提）；核定金额为还款转账的唯一依据。', prototypeHref: '/scf/redemptions' },
          { title: '执行还款转账（本息）', lane: 'MPC 钱包（V9.0）', detail: '商户确认还款后，本息自动自商户 MPC 钱包转出至质押池 USDC 接收地址（V9.1：联动金融机构管理员钱包 MPC 地址，getHkdapReceiveAddress 动态解析）；无需回填托管流水号（凭据验证替代）。V9.21：确认弹窗展示完整转账信息（转账金额 / 付款钱包 / 账户余额 / Gas 费 / 合计扣减 / 目标链 EVM / 收款钱包），付款钱包余额不足以覆盖「转账金额 + Gas」时按钮置灰并提示「余额不足支付 Gas 费」。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '确认回款 · 双指令解锁', lane: '金融机构 SCF（资金账户）', detail: '风控岗人工核对到账本息、托管流水号与还款来源钱包一致性（与质押登记地址比对，一致 ✓ / 不一致需核实）→ 确认回款：释放被质押仓单数字化凭证（质押池 B 地址 → 商户）+ 通知仓库解锁（双指令，失败可重试）。', prototypeHref: '/scf/redemptions' },
          { title: '资金闭环对照', lane: '金融机构管理员钱包', detail: '资金流对照代币流：放款出金与还款回金均由 MPC 钱包凭据化执行（邮箱验证码+身份验证器，链上留痕）；RWA 代币侧同步走 A 商家共用地址 → B 质押池地址（入池/释放）、逾期归 C 地址（见 5.7 托管门户台账）。', prototypeHref: '/custody' },
        ],
      },
      {
        title: '旅程 D · 境内外贸易融资闭环（业务全景角色框图）',
        variant: 'entity-flow',
        description: '商家质押其在保税仓内的仓单货物给金融机构（保税仓确认质押）→ 金融机构放款给商家 → 商家打款给供货商拿货 → 供货商将货品发到保税仓——五步形成「货权 ↔ 资金」闭环。',
        flows: [
          { from: '国内 · 商家', to: '海外 · 保税仓', label: '① 质押仓单货物' },
          { from: '海外 · 保税仓', to: '海外 · 金融机构', label: '② 确认质押' },
          { from: '海外 · 金融机构', to: '国内 · 商家', label: '③ 放款 USDC' },
          { from: '国内 · 商家', to: '海外 · 供货商', label: '④ 打款拿货' },
          { from: '海外 · 供货商', to: '海外 · 保税仓', label: '⑤ 发货入仓' },
        ],
        nodes: [
          { lane: '国内 · 商家', title: '商家', detail: '国内 · 贸易融资主体' },
          { lane: '海外 · 保税仓', title: '保税仓', detail: '海外 · 仓储与货权监管' },
          { lane: '海外 · 金融机构', title: '金融机构', detail: '海外 · 资金方' },
          { lane: '海外 · 供货商', title: '供货商', detail: '海外 · 货源' },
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
          { title: '未申请（not_applied）', detail: '仓单由金融机构线下打包核定后进入工作台，可发起铸币申请（可发起铸币的仓单置顶展示）。', prototypeHref: '/issuer/warehouse' },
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
            { label: '90 天届满未赎回（宽限期 7 天）', target: '货权归金融机构（held_by_huiyin）', tone: 'amber' },
          ],
          '已解押（redeemed / partially_redeemed）': [
            { label: '再次发起质押（re_pledged）', target: '质押中 · 审批中（pledged）', tone: 'emerald' },
          ],
        },
        nodes: [
          { title: '可质押（available）', detail: '已交付且未质押；驳回后也回到此态（V2.2 驳回即解锁货权）。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '质押中 · 审批中（pledged）', detail: '提交申请即保税仓锁仓（品类价值占比映射数字凭证数量）；SCF 人工定价审核。', prototypeHref: '/scf/pledges' },
          { title: '已审批 · 待数字凭证入池（approved）', detail: '核定金额 + 合同归档；等待发行方钱包签名转币入池。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '已入池 · 待放款（transferred）', detail: '数字凭证入池托管；风控核验凭证后由金融机构管理员钱包凭据化放款（V9.0），联动记入商户钱包。', prototypeHref: '/scf/pledges' },
          { title: '已放款 · 计息中（accruing）', detail: 'USDC 到账开始按日计提利息；可随时发起解质押。', prototypeHref: '/issuer/warehouse/pledge-pool' },
          { title: '已解押（redeemed / partially_redeemed）', detail: '金融机构确认回款后解押：释放被质押数字凭证回用户钱包 + 通知保税仓解锁；部分解押按占比推进。', prototypeHref: '/scf/redemptions' },
          { title: '货权归金融机构（held_by_huiyin）', kind: 'terminal', detail: '90 天届满未赎回处置终态：解押释放货权 → 仓库放货；金融机构可自行销毁（burned）。', prototypeHref: '/scf/receipts' },
        ],
      },
    ],
  },
];

export function getPrdDocMeta(slug: string) {
  return PRD_DOCS.find((item) => item.slug === slug);
}
