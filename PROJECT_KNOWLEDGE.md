# Starrysea RWA 项目知识库

更新时间：2026-07-03

> Agent 接手提示：高频任务先读 `AI_PROJECT_CONTEXT.md` 和 `README.md`，它们是本知识库的精简入口；涉及业务细节、状态机或跨门户联动时，再回到本文和 `public/prd/*.md` 查完整口径。

## 1. 项目定位

这是一个基于 Next.js 16 App Router、React 19、TypeScript、Tailwind CSS v4、shadcn/ui 的 RWA 资产发行平台原型/演示系统。项目目标是一期“四门户协同闭环”：投资者门户、发行方门户、中介机构门户、管理后台围绕同一 RWA 资产完成发行申请、中介协作、持牌券商复核、管理后台审核、RWA 代币化、投资者门户上线与申购。

当前中介机构门户已覆盖七类机构：持牌券商 / 虚拟资产服务商、律师事务所、会计审计机构、技术审计机构、基金秘书、评级机构、评估机构。

当前代码更接近“高保真业务原型”而不是完整后端系统。依赖中包含 Supabase、Drizzle、pg、S3 SDK 等，但核心业务状态主要由 mock 数据和浏览器 localStorage 驱动，页面之间通过共享 lib、context 和 storage event 联动。

## 2. 启动与运行

- 项目根目录：`/Users/意智海/claude code项目/RWA资产发行系统projects_codex`
- 包管理器：pnpm 9+
- 开发命令：`pnpm run dev`
- 默认端口：`5001`
- 开发脚本：`scripts/dev.sh`
- 构建脚本：`scripts/build.sh`

`scripts/dev.sh` 会先清理端口 5001，然后执行 `pnpm exec next dev --webpack --port 5001 --hostname 0.0.0.0`。`scripts/build.sh` 会安装依赖、执行 Next build，并用 tsup 打包 `src/server.ts` 到 `dist`。

## 3. 全局架构

根布局在 `src/app/layout.tsx`，全局 Provider 顺序为：

1. `DemoModeProvider`
2. `AuthProvider`
3. `I18nProvider`
4. `InvestorDataProvider`
5. `NAVDataProvider`

全局还挂载了 `Toaster` 和 `DemoModeSwitcher`。这意味着页面状态很大程度由演示角色、登录态、投资者 mock 数据和 NAV 数据上下文共同决定。

主要目录：

- `src/app`：Next App Router 页面、动态路由和少量 route handler。
- `src/components/layout/app-shell.tsx`：后台/门户统一壳层与导航配置。
- `src/components/common`：跨门户复用的状态条、文件中心、时间线、任务中心、PRD 渲染等组件。
- `src/components/auth`：投资者、发行方、中介认证与保护路由相关表单/组件。
- `src/contexts`：认证、演示角色、投资者数据、NAV 数据。
- `src/lib`：业务 mock 数据、状态机、产品工具、中介机构、平台认证、申购协议、审核反馈等核心逻辑。
- `src/types`：偏正式的产品、投资者、申购、赎回、分红等类型定义。
- `public/prd`：分门户 PRD 文档，是当前产品口径的重要来源。

## 4. 门户与路由

### 首页与 PRD

- `/`：营销与门户入口主页，文件 `src/app/page.tsx`。
- `/prd/*`：PRD 浏览区，数据来自 `src/lib/prd-docs.ts` 和 `public/prd/*.md`。
- `/prd-files/[fileName]`：PRD 文件读取 route handler。

### 投资者门户

主要路由：

- `/investor`、`/investor/dashboard`
- `/investor/assets`、`/investor/assets/[id]`
- `/investor/subscribe/[id]`
- `/investor/portfolio`
- `/investor/subscriptions`、`/investor/subscriptions/[id]`
- `/investor/redemptions`、`/investor/redeem/[id]`
- `/investor/dividends`
- `/investor/settings`

核心能力：产品浏览、产品详情披露、合格投资者升级、申购协议签署、钱包/支付模拟、持仓、分红、赎回、历史记录。

### 发行方门户

主要路由：

- `/issuer`
- `/issuer/assets`、`/issuer/assets/new`、`/issuer/assets/[id]`
- `/issuer/assets/[id]/edit`
- `/issuer/assets/[id]/audit-progress`
- `/issuer/assets/[id]/mint`
- `/issuer/assets/[id]/reports`
- `/issuer/assets/[id]/liquidation`
- `/issuer/intermediaries`：旧中介协作入口，当前仅保留职责迁移说明；发行方不再在此指派任务。
- `/issuer/intermediaries/register`
- `/issuer/intermediaries/profile`
- `/issuer/intermediaries/business`

核心能力：企业准入、资产创建、服务机构配置、资产状态追踪、资料复核、提交持牌券商复核；中介任务指派由持牌券商任务中心负责。

### 中介机构门户

主要路由：

- `/intermediary/workbench`
- `/intermediary/workbench`
- `/intermediary/files`
- `/intermediary/e-signature`
- `/intermediary/due-diligence`
- `/intermediary/knowledge-base`
- `/intermediary/secretary-ops`
- `/intermediary/operations/*`

中介角色包括律师事务所、会计事务所、技术审计机构、基金秘书、持牌券商。`AppShell` 会根据 URL query `role`、演示角色和当前中介会话动态切换导航。持牌券商拥有额外运营导航，包括项目管理、募资钱包、白名单、投资者沟通、代币经济学、DAO 治理、跨链部署等。

`/intermediary/workbench` 已定位为中介机构任务中心，不再只是泛化工作台。任务中心页主体只保留任务相关内容；资料查看和归档统一进入左侧“资料中心”，中介机构门户不再保留“项目协作”导航菜单。各角色应在自己的任务中心查看待处理/已处理任务；任务中心不再保留“开始处理/处理中”中间态，用户点击“上传并提交审核”后先进入任务详情，查看任务所属项目、任务名称、任务描述、截止时间和交付上传区，再上传对应任务文件；上传后任务状态显示为“已处理请等待审核”，不应强制跳转到项目协作、资料中心或报告页。

### 管理后台

主要路由：

- `/admin`
- `/admin/assets`
- `/admin/reviews`
- `/admin/kyc`
- `/admin/issuers`
- `/admin/intermediaries`
- `/admin/users`
- `/admin/admin-accounts`
- `/admin/compliance`
- `/admin/asset-attributes`
- `/admin/audit-log`
- `/admin/risk-alerts`
- `/admin/regulatory-reports`

核心能力：投资者 KYC 审核、发行方 KYB 审核、中介机构审核、资产首发审核、代币化审核、上线审核、合规数据中心、属性配置、审计与风控展示。

## 5. 认证与演示身份

认证主要在 `src/contexts/auth-context.tsx` 和相关 auth lib 中实现。核心特点：

- 登录态保存在 `rwa_platform_auth`。
- 投资者账号保存在 `rwa_platform_investors`。
- 发行方账号保存在 `rwa_platform_issuers`。
- 管理员账号保存在 `rwa_platform_admin_users`。
- 中介登录凭据保存在 `rwa_platform_intermediary_auth`。
- 中介机构资料保存在 `rwa_platform_intermediaries`。

`src/contexts/demo-mode-context.tsx` 提供演示角色切换：

- `investor_retail`
- `investor_accredited`
- `investor_institutional`
- `issuer_project`
- `intermediary_law`
- `intermediary_accounting`
- `intermediary_security`
- `intermediary_secretary`
- `intermediary_licensed`
- `admin`

演示角色保存在 `rwa_demo_role`，演示钱包状态保存在 `rwa_demo_wallet_connected`，演示模式开关保存在 `rwa_demo_mode_enabled`。

## 6. 核心状态与数据来源

### 产品数据

文件：`src/lib/product-utils.ts`

核心类型：`Product`

存储 key：`rwa_platform_products`

重要函数：

- `getStoredProducts`
- `saveStoredProducts`
- `createProduct`
- `updateProductStatus`
- `getApprovedProducts`
- `getPendingProducts`
- `getProductsForInvestor`

如果 localStorage 没有产品数据，则回退到 `getMockProducts()`。投资者可见产品由 `getApprovedProducts()` 过滤，除了产品 `status === 'approved'`，还要满足 `isWorkflowInvestorVisible()`。

### 跨门户工作流状态

文件：`src/lib/rwa-workflow-state.ts`

存储 key：`starrysea_rwa_workflow_states`

核心状态：

- `collaborationStatus`：中介协作状态。
- `issuerSubmissionStage`：发行方提交/券商复核/后台审核阶段。
- `adminInitialReviewStatus`：管理后台首发审核结果。
- `tokenizationStatus`：RWA 代币化状态。
- `investorListingStatus`：投资者门户上线状态。
- `secretaryMaintenance`：基金秘书维护 NAV、年化收益、分红和披露文档。

重要函数：

- `deriveDefaultWorkflowState`
- `getRwaWorkflowState`
- `upsertRwaWorkflowState`
- `isWorkflowInvestorVisible`
- `getWorkflowBadgeLabel`
- `getWorkflowStepSummary`
- `useRwaWorkflowStateSignal`

这是当前四端联动的核心状态机，但仍是 localStorage 层面的前端状态机。

### 共享资产视图

文件：`src/lib/rwa-demo-shared.ts`

核心数据：`SHARED_RWA_ASSETS`

它提供一组跨门户共享资产，如“全球美元货币市场基金”“亚洲美元债券优选基金”“亚太科技股权基金”“全球不动产收益基金”等，并为白名单、任务、生命周期展示提供统一基础。

### 中介任务分配

文件：`src/lib/intermediary-task-assignments.ts`

存储 key：`rwa_platform_intermediary_assignments`

核心类型：`IssuerTaskAssignment`

重要函数：

- `getStoredIssuerTaskAssignments`
- `saveIssuerTaskAssignments`
- `createIssuerTaskAssignment`
- `upsertIssuerTaskAssignmentByAssetAndIntermediary`
- `updateIssuerTaskAssignmentById`
- `updateIssuerTaskAssignmentsForAssetAndType`

持牌券商在任务中心操作时，会生成/更新中介任务。中介门户、AppShell 待办红点和资料中心页都会读取这些任务。中介任务中心会读取同一批任务，并通过 `updateIssuerTaskAssignmentById` 写回上传提交后的状态，通过 `task-operation-log.ts` 记录提交操作动态；任务中心不再写入“开始处理/处理中”状态。

### 申购协议

文件：`src/lib/subscription-agreements.ts`

存储 key：`rwa_subscription_agreement_records`

投资者申购页 `/investor/subscribe/[id]` 成功后会调用 `saveSubscriptionAgreementRecord()`，生成认购协议、份额协议、签名、链上交易哈希等归档数据。管理后台和投资者订阅记录可读取这些记录。

### 审核反馈与补正

文件：`src/lib/review-feedback.ts`

存储 key：`rwa_platform_review_feedback`

用于跨端展示审核驳回、补正、重新提交等反馈。`AppShell` 会读取相关 audience 的 feedback 以显示待处理红点。

### 持牌券商钱包包

文件：`src/lib/licensed-broker-wallets.ts`

存储 key：`starrysea_licensed_broker_wallet_packages`

用于持牌券商维护募资钱包、备用金钱包、铸币接收钱包、运营钱包等项目钱包包，配合 `intermediary/operations/fundraising-wallets` 推进代币化与上线。

### 企业材料补齐

文件：`src/lib/enterprise-onboarding.ts`

存储 key：`rwa_platform_enterprise_onboarding_records`

发行方和中介机构注册后，需要补齐企业证照、授权书、被授权人身份证等材料。`AppShell` 会根据发行方或中介状态 gate 掉后台门户动作，并引导完成 onboarding。

## 7. 主流程理解

当前一期主流程可以概括为：

1. 发行方注册并补齐 KYB / 企业材料。
2. 中介机构注册并补齐企业材料。
3. 发行方在 `/issuer/assets/new` 创建 RWA 资产。
4. 发行方选择可参与的中介机构类型和具体服务机构。
5. 持牌券商在 `/intermediary/workbench?role=licensed-broker` 通过 `assignTaskAndNotify` 给其他中介机构指派运营任务。
6. 中介机构在 `/intermediary/workbench`、`/intermediary/projects`、`/intermediary/files` 完成资料交付。
7. 资料齐备后，工作流进入持牌券商复核阶段。
8. 持牌券商在 `/intermediary/operations/fundraising-wallets` 完成项目复核、钱包维护、提交管理后台首发审核。
9. 管理后台在 `/admin/assets` 审核首发申请。
10. 首发审核通过后，持牌券商发起 RWA 代币化申请。
11. 管理后台审核并推进代币化状态。
12. 代币化完成后，持牌券商申请上线投资者门户。
13. 管理后台审核上线申请。
14. 投资者在 `/investor/assets` 可见上线产品，并在 `/investor/subscribe/[id]` 完成认证校验、协议签署和申购。

这条链路在代码里已经分散落到多个页面和 lib 中，但仍有部分节点靠页面按钮与 localStorage patch 连接，未形成后端强一致的事务流程。

## 8. 关键页面与模块关系

- `src/components/layout/app-shell.tsx`：根据当前路径决定导航，处理中介 role query，同步中介会话，计算待办红点，处理发行方/中介待生效状态。
- `src/app/issuer/assets/new/page.tsx`：资产创建主入口，创建产品并生成中介任务。
- `src/app/issuer/assets/[id]/page.tsx`：发行方资产详情，读取产品、工作流、资料、审核状态，并可推进提交。
- `src/app/admin/assets/page.tsx`：管理后台资产中心，是首发审核、代币化审核、上线审核的主要页面，频繁调用 `getRwaWorkflowState` / `upsertRwaWorkflowState`。
- `src/app/intermediary/operations/fundraising-wallets/page.tsx`：持牌券商项目管理与钱包/代币化/上线主页面。
- `src/app/intermediary/secretary-ops/page.tsx`：基金秘书维护 NAV、年化收益、分红披露并同步到 workflow/product。
- `src/app/investor/assets/page.tsx` 与 `[id]`：投资者产品列表与详情，受 `isWorkflowInvestorVisible` 控制。
- `src/app/investor/subscribe/[id]/page.tsx`：投资者申购主流程，写入申购协议记录。
- `src/app/admin/kyc/page.tsx`：投资者 KYC 审核，调用 `reviewInvestorKyc`。
- `src/app/admin/issuers/page.tsx`：发行方审核，调用 `reviewIssuer` / `submitIssuerKYB`。

## 9. 当前实现边界

已经落地较多的部分：

- 四端路由和页面骨架完整。
- 角色导航、演示模式、中介角色切换比较完整。
- 产品、任务、工作流、申购协议、审核反馈等都有本地持久化。
- PRD 文档和原型页面互链较完整。
- 管理后台资产中心和持牌券商项目管理承载了主要状态推进。

需要谨慎看待的部分：

- 没有真实服务端认证、权限校验、RBAC 强制边界。
- 业务写操作主要是 localStorage，不具备并发一致性、审计不可篡改、跨浏览器共享能力。
- Supabase / PostgreSQL / S3 依赖存在，但未成为当前核心业务状态来源。
- 文件上传多为文件名/状态模拟，未看到统一真实文件存储链路。
- 链上交易、钱包签名、ERC-3643、多链部署多为展示/模拟。
- 类型体系存在两套口径：`src/types` 偏正式领域模型，`src/lib/product-utils.ts` / mock 数据是运行中实际模型。

## 10. 后续改动建议

如果要继续增强项目，优先级建议如下：

1. 统一工作流状态机。以 `rwa-workflow-state.ts` 为中心，明确每个状态只能由哪些角色、在哪些页面、通过哪些动作推进。
2. 收敛数据源。把分散的 localStorage key 和 mock 数据收敛到统一 DemoDataProvider 或服务层，便于未来切换后端。
3. 强化跨端资料池。将发行方资料、中介交付、基金秘书披露、审核反馈统一按 assetId / providerType / version 管理。
4. 明确产品模型口径。决定以 `src/types` 的正式模型为准，还是以 `product-utils.ts` 的演示模型为准，并逐步消除类型逃逸。
5. 引入真实后端时，先迁移认证、产品、工作流、任务、协议、文件记录这六类状态。
6. 对关键路径补 E2E：发行方创建资产、中介交付、券商提交、后台审核、投资者申购。

## 11. 重要 localStorage key 索引

- `rwa_platform_auth`：当前登录用户。
- `rwa_platform_investors`：投资者账号。
- `rwa_platform_issuers`：发行方账号。
- `rwa_platform_admin_users`：管理员账号。
- `rwa_platform_intermediaries`：中介机构资料。
- `rwa_platform_intermediary_auth`：中介登录凭据。
- `rwa_platform_current_intermediary_session`：当前中介会话邮箱。
- `rwa_demo_role`：演示角色。
- `rwa_demo_wallet_connected`：演示钱包连接状态。
- `rwa_demo_mode_enabled`：演示模式开关。
- `rwa_platform_products`：产品/资产数据。
- `starrysea_rwa_workflow_states`：跨门户工作流状态。
- `rwa_platform_intermediary_assignments`：中介任务。
- `rwa_subscription_agreement_records`：申购协议归档。
- `rwa_platform_review_feedback`：审核反馈/补正。
- `starrysea_licensed_broker_wallet_packages`：持牌券商钱包包。
- `rwa_platform_enterprise_onboarding_records`：企业材料补齐记录。
- `starrysea_asset_attribute_config`：资产属性配置。
- `rwa_platform_nav_data`：NAV 数据。

## 12. 代码阅读结论

理解本项目时要区分三层：

1. 产品目标层：`RWA_PLATFORM_SPEC.md`、`public/prd/*.md` 定义四门户闭环和长期目标。
2. 演示运行层：`src/app` 页面、`src/lib/*` mock/state 工具、`src/contexts/*` 共同构成当前可运行体验。
3. 未来后端层：依赖和类型已经为 PostgreSQL/Supabase/链上流程预留，但当前尚未成为主业务执行路径。

后续做功能修改时，应优先沿用现有 localStorage + lib helper 的模式，除非任务明确要求接入真实后端。涉及四端联动时，先检查 `rwa-workflow-state.ts`、`product-utils.ts`、`intermediary-task-assignments.ts`、`review-feedback.ts` 和对应页面的状态推进按钮，避免只改单端页面导致状态不一致。

## 13. 需求处理工作原则

每次收到新需求并进入实现时，必须按以下原则执行：

1. 同步修改交互原型与需求文档中所有与该需求相关的位置。不能只改页面，也不能只改 PRD；需要同时检查 `src/app`、`src/components`、`src/lib`、`public/prd`、`src/lib/prd-docs.ts` 和现有项目说明文档中是否存在关联内容。
2. 需求完成后执行 `codegraph sync`，确保 CodeGraph 索引更新。由于当前 MCP 默认目录不在项目内，使用 CodeGraph 工具时必须显式传入 `projectPath: "/Users/意智海/claude code项目/RWA资产发行系统projects_codex"`。
3. 每个需求完成后必须校验项目是否存在报错或异常。优先运行与变更范围匹配的检查，例如 `pnpm run ts-check`、`pnpm run lint`、必要时运行构建或针对性脚本；发现由本次变更引入的问题要自动修复。
4. 处理需求时应主动调用可用能力，包括已有技能、插件、MCP、CodeGraph、Context7、浏览器/Playwright 等。涉及前端体验时，要按项目已有设计体系和前端质量要求验证。
5. 处理需求后如产生新的项目认知、流程规则、状态机约束、数据模型约定或复用模式，需要更新本知识库。若发现可沉淀为通用能力的步骤，再评估是否创建或更新技能，但不能破坏用户已有文件或越权写入。
6. 当前工作区可能有用户未提交改动。任何需求实现都必须保护这些改动，先读后改，不做无关回滚，不使用破坏性 git 命令。

## 14. 已安装产品经理技能体系

以下 12 个产品经理技能已安装到 `/Users/andy/.codex/skills`，后续用户直接提到技能名或提出相应类型任务时应自动触发：

- `prototype-design`：交互原型设计，可生成或更新可点击 HTML/项目内原型。
- `prd-writer`：结构化 PRD 与产品需求文档撰写。
- `mindmap-generator`：Mermaid、Markdown、HTML 思维导图。
- `flowchart-designer`：流程图、泳道图、时序图、状态图。
- `ui-designer`：UI 前端界面、组件、后台布局与页面体验设计。
- `user-story-writer`：用户故事、验收标准、Story Mapping。
- `product-roadmap`：Now-Next-Later、里程碑、OKR 对齐、路线图。
- `competitive-analysis`：竞品分析、功能对比、SWOT、Kano、定位。
- `analytics-dashboard`：AARRR/KPI 指标体系、数据看板、Chart.js/Recharts 看板设计。
- `user-persona`：用户画像、同理心地图、用户旅程。
- `ab-testing`：A/B 测试实验设计、样本量思路、结果分析。
- `requirements-review`：需求评审、RICE/MoSCoW 打分、评审清单与会议纪要。

## 15. 已知排障记录

### 2026-06-24：持牌券商项目协作页反复刷新

现象：访问 `/intermediary/projects?role=licensed-broker&project=...` 时，Next dev 日志持续出现同一路由 GET，页面表现为不停刷新。

处理结论：

- `next.config.ts` 的 `allowedDevOrigins` 需要包含本地开发 hostname。Next 16 的 dev cross-origin 检查比较的是 hostname，不是 `host:port`，因此应配置 `127.0.0.1`、`localhost`、`0.0.0.0`，不要只写 `127.0.0.1:5001`。
- `useIntermediaryProjectContext.buildHref` 必须保留当前 search params，尤其是中介门户的 `role` 参数；否则从资料中心/报告交付跳转时会丢失持牌券商身份，回落成其他中介角色。
- `AppShell` 中介角色规范化 effect 使用了 `currentIntermediaryEmail`，依赖数组也必须包含它，避免角色会话同步时使用陈旧闭包。

### 2026-07-03：TRAE 内置浏览器 `[getThemeColors] TypeError` 报错

现象：在 TRAE IDE 内置浏览器中预览页面时，左下角出现 "1 Issue" 红色徽章，控制台输出：

```
[getThemeColors] TypeError: Cannot destructure property 'exportedColors' of 'undefined' as it is undefined.
```

处理结论：

- 根因已确认：错误来自 TRAE IDE 注入的 `trae-browser-inspect` 脚本。该脚本通过 WebSocket 向 TRAE 主进程发送 `/api/getThemeColors` 消息，主进程返回 `undefined`，导致 `.then()` 回调中解构 `exportedColors` 失败。
- 这不是 Next.js DevTools 错误，也不是项目代码或 Tailwind CSS v4 的问题；页面功能、用户体验和生产构建均不受影响。
- 已尝试但无效的项目层修复：CSS Modules `:export` 导出主题色、新增 `/api/getThemeColors` API 路由、内联脚本拦截 `console.error`、升级 Next.js 到 16.2.10。
- 已清理无效代码：删除 `src/app/theme-colors.module.css`、删除 `src/app/api/getThemeColors/route.ts`、恢复 `src/app/layout.tsx`、恢复 `src/app/globals.css`、简化 `next.config.ts`。
- 该报错需在 TRAE IDE 侧修复，建议保持关注后续 TRAE 版本更新。
