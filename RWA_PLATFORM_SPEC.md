# RWA 资产发行平台产品总纲

更新时间：2026-06-25

本文是 Starrysea RWA 资产发行系统的产品总纲。详细功能口径以 `public/prd` 下五份分门户 PRD 为准：

- `platform-summary-prd.md`
- `investor-prd.md`
- `issuer-prd.md`
- `intermediary-prd.md`
- `admin-prd.md`

若本文与上述 PRD 存在冲突，以 `public/prd/*.md` 为准。

## 1. 系统定位

Starrysea RWA 是一个面向真实世界资产代币化发行、审核、上线和申购的四端协同平台。当前代码形态是高保真业务原型，重点支持一期演示闭环，而不是完整生产后端。

一期目标：

- 投资者门户可浏览、认证、查看披露并完成申购。
- 发行方可完成企业准入、资产发行申请、服务机构清单提交和审核提交。
- 中介机构可接收任务、交付资料、维护关键运营数据并推动代币化。
- 管理后台可完成准入、首发、代币化和上线审核，并保留审计轨迹。

## 2. 门户与角色

### 2.1 投资者门户

主要角色：

- 游客
- 普通投资者
- 合格个人投资者
- 机构投资者

主要能力：

- 游客浏览投资广场和产品详情。
- 投资者注册登录。
- 普通 KYC、合格投资者认证、机构 KYB。
- 产品披露、协议签署、申购、持仓、分红和历史记录。

### 2.2 发行方门户

主要角色：

- 发行方企业用户
- 发行方操作员

主要能力：

- 企业材料补齐和 KYB。
- RWA 资产创建、编辑、资料上传。
- 中介机构选择和服务机构清单提交。
- 协作进度查看、资料复核、提交持牌券商审核。

### 2.3 中介机构门户

当前支持七类中介机构：

- 持牌券商 / 虚拟资产服务商
- 律师事务所
- 会计审计机构
- 技术审计机构
- 基金秘书
- 评级机构
- 评估机构

主要能力：

- 中介注册、登录、企业材料补齐。
- 任务中心、资料中心、任务状态维护。
- 持牌券商运营数据仪表。
- 募资钱包、备用金钱包、铸币接收钱包、运营钱包维护。
- RWA 代币化申请和投资者门户上线申请。
- 基金秘书 NAV、年化收益、分红、申报和会议档案维护。

### 2.4 管理后台

主要角色：

- 平台管理员
- 审核人员
- 风控 / 合规人员

主要能力：

- 用户管理。
- 投资者 KYC / KYB 审核。
- 发行方 KYB 审核。
- 中介机构准入审核。
- 资产中心与首发审核。
- RWA 代币化审核。
- 投资者门户上线审核。
- 资产属性配置、操作审计、风险提醒、监管报表和统计看板。

## 3. 一期主流程

1. 发行方和中介机构分别完成注册、登录与企业材料补齐。
2. 发行方创建 RWA 资产，上传资产资料并选择服务机构。
3. 持牌券商在中介机构任务中心给律师、会计审计、技术审计、基金秘书等其他中介机构指派运营任务。
4. 律所、会计审计、技术审计、基金秘书、评级、评估等中介完成对应资料交付。
5. 持牌券商进行项目复核，维护钱包包和代币化所需资料。
6. 管理后台完成首发审核。
7. 持牌券商推动 RWA 代币化申请。
8. 管理后台完成代币化审核与上线审核。
9. 投资者门户展示已上线产品。
10. 投资者完成登录、认证、协议签署和申购。

## 4. 当前技术架构

### 4.1 前端与原型层

- Next.js 16 App Router
- React 19
- TypeScript 5
- Tailwind CSS v4
- shadcn/ui + Radix UI
- Lucide React
- React Hook Form + Zod

### 4.2 状态与数据层

当前主业务运行在前端原型层：

- mock 数据提供基础资产、产品、任务和用户。
- React context 管理登录态、演示身份、投资者数据和 NAV 数据。
- localStorage 保存跨页面、跨门户状态。
- storage event / 自定义事件用于页面间同步。

依赖中已包含 PostgreSQL、Supabase、Drizzle、S3 SDK 等能力，但当前并非主业务执行路径。

### 4.3 核心状态机

`src/lib/rwa-workflow-state.ts` 是四端协作闭环核心。关键状态包括：

- `collaborationStatus`
- `issuerSubmissionStage`
- `adminInitialReviewStatus`
- `tokenizationStatus`
- `investorListingStatus`
- `secretaryMaintenance`

关键函数包括：

- `deriveDefaultWorkflowState`
- `getRwaWorkflowState`
- `upsertRwaWorkflowState`
- `isWorkflowInvestorVisible`
- `getWorkflowBadgeLabel`
- `getWorkflowStepSummary`
- `useRwaWorkflowStateSignal`

## 5. 页面清单

### 5.1 投资者端

- `/investor`
- `/investor/assets`
- `/investor/assets/[id]`
- `/investor/subscribe/[id]`
- `/investor/holdings`
- `/investor/dividends`
- `/investor/history`
- `/investor/kyc`

### 5.2 发行方门户

- `/issuer`
- `/issuer/dashboard`
- `/issuer/assets`
- `/issuer/assets/new`
- `/issuer/assets/[id]`
- `/issuer/intermediaries`
- `/issuer/whitelist`

### 5.3 中介机构门户

- `/intermediary`
- `/intermediary/workbench`
- `/intermediary/workbench`
- `/intermediary/files`
- `/intermediary/profile`
- `/intermediary/e-signature`
- `/intermediary/revenue`
- `/intermediary/secretary-ops`
- `/intermediary/operations/*`

### 5.4 管理后台

- `/admin`
- `/admin/dashboard`
- `/admin/reviews`
- `/admin/assets`
- `/admin/intermediaries`
- `/admin/issuers`
- `/admin/kyc`
- `/admin/kyb`
- `/admin/users`
- `/admin/admin-accounts`
- `/admin/asset-attributes`
- `/admin/audit-log`
- `/admin/risk-alerts`
- `/admin/regulatory-reports`

## 6. 当前验收重点

- 四门户主流程能够从发行申请流转到投资者门户上线。
- 同一资产在发行方、中介、管理后台、投资者端状态一致。
- 中介资料交付、持牌券商复核、钱包维护、代币化申请和上线申请能够被演示。
- 投资者产品可见性由工作流状态控制。
- 关键审核动作、资料交付和状态变化有可追踪记录或演示日志。

## 7. 后续演进方向

- 将 localStorage 状态机迁移到真实后端。
- 引入真实数据库、对象存储、权限模型和审计日志。
- 衔接 ERC-3643 合约、白名单、代币发行和链上事件同步。
- 补齐端到端测试和跨门户回归测试。
