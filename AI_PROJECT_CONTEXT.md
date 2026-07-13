# Starrysea RWA 项目 AI 上下文

更新时间：2026-06-25

这是给后续 AI/Agent 快速接手项目用的精简上下文。完整背景仍以 `README.md`、`PROJECT_KNOWLEDGE.md`、`RWA_PLATFORM_SPEC.md` 和 `public/prd/*.md` 为准。

## 一句话定位

Starrysea RWA 是一个基于 Next.js 16 + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui 的 RWA 资产发行与投资平台高保真业务原型。一期目标是打通“四门户协同闭环”：发行方发起资产发行，中介机构协作交付，持牌券商复核并推动 RWA 代币化，管理后台完成审核，投资者门户上线并支持申购。

## 四端门户

- 投资者门户：游客浏览、注册登录、合格投资者认证、产品详情披露、申购、持仓、分红、协议归档。
- 发行方门户：企业准入、资产发行申请、中介机构选择、任务指派、资料复核、提交持牌券商审核。
- 中介机构门户：持牌券商、律师事务所、会计审计机构、技术审计机构、基金秘书、评级机构、评估机构接收任务、上传交付物、维护钱包、维护 NAV/年化收益、发起代币化和上线申请。
- 管理后台：发行方/中介/投资者准入审核、资产首发审核、代币化审核、上线审核、资产属性配置、审计日志和统计。

## 一期主流程

1. 发行方创建/编辑 RWA 资产并提交。
2. 发行方选择并指派中介机构。
3. 中介机构完成法律、会计审计、技术审计、基金秘书、评级、评估等交付。
4. 持牌券商复核资料，维护募资钱包、白名单和代币化信息。
5. 管理后台完成首发审核、代币化审核和上线审核。
6. 投资者门户展示已上线产品，投资者完成认证和申购。

## 技术现实

- 这是原型/演示系统，不是完整后端系统。
- 依赖里有 Supabase、Drizzle、pg、S3 SDK 等，但核心业务状态目前主要由 mock 数据、React context、localStorage 和 storage event 联动。
- 首页是统一入口，路由为 `/`。
- 主要门户路由：`/investor`、`/issuer`、`/intermediary`、`/admin`。
- 开发服务默认端口是 `5001`，脚本在 `scripts/dev.sh`。
- 推荐启动命令：`DEV_HOST=127.0.0.1 PORT=5001 pnpm run dev`。

## 核心文件

- `src/app/page.tsx`：首页和四端入口。
- `src/app/layout.tsx`：全局 provider 装配。
- `src/lib/rwa-workflow-state.ts`：跨门户工作流状态机，判断资产是否对投资者可见的关键逻辑也在这里。
- `src/lib/rwa-demo-shared.ts`：跨门户共享资产数据。
- `src/lib/product-utils.ts`：产品读取、展示字段和投资者可见产品处理。
- `src/contexts/auth-context.tsx`：演示登录、角色、用户状态。
- `src/contexts/demo-mode-context.tsx`：演示模式。
- `src/contexts/investor-data-context.tsx`：投资者侧数据状态。
- `src/contexts/nav-data-context.tsx`：NAV、收益和审计报告数据状态。
- `public/prd/*.md`：当前最新 PRD 口径。

## 状态机重点

`src/lib/rwa-workflow-state.ts` 是四端协作闭环的核心。常见字段包括：

- `collaborationStatus`
- `issuerSubmissionStage`
- `adminInitialReviewStatus`
- `tokenizationStatus`
- `investorListingStatus`
- `secretaryMaintenance`

常见函数包括：

- `deriveDefaultWorkflowState`
- `getRwaWorkflowState`
- `upsertRwaWorkflowState`
- `isWorkflowInvestorVisible`
- `getWorkflowBadgeLabel`
- `getWorkflowStepSummary`
- `useRwaWorkflowStateSignal`

涉及“资产为什么没有出现在投资者门户”“审核后状态没有同步”“中介交付为什么没有推动下一步”时，先看这里。

## 调试经验

- 如果页面空白，先确认 dev server 是否卡住。之前出现过 `127.0.0.1:5001` 有 Node 进程但首页 HTTP 请求长时间无响应的情况，重启 dev server 后恢复。
- `console-errors.log` 曾记录大量 Next HMR WebSocket 握手失败；这不一定是白屏根因。
- 项目里没有可直接使用的 Playwright 命令时，可用 HTTP 响应、Chrome 当前页面状态和截图做基本验证。
- `pnpm run ts-check` 当前可作为 TypeScript 快速检查；`pnpm run lint` 可能有大量既有 lint 问题，不适合作为每次小改的唯一通过标准。

## 需求处理原则

- 先识别需求属于哪一端门户，还是跨门户一期闭环。
- 涉及业务流转时，不要只改单页 UI，要检查共享状态和其他门户是否需要同步。
- 涉及 PRD 口径时，以 `public/prd/platform-summary-prd.md`、`investor-prd.md`、`issuer-prd.md`、`intermediary-prd.md`、`admin-prd.md` 为准。
- 保持演示原型可用性优先：页面能跑通、状态能联动、关键路径能被用户演示。
