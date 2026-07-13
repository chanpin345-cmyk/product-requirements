# Starrysea RWA 资产发行系统

这是一个基于 Next.js 16 App Router、React 19、TypeScript、Tailwind CSS v4 和 shadcn/ui 的 RWA 资产发行与投资平台高保真业务原型。

当前一期目标是打通“四门户协同闭环”：发行方发起资产发行，中介机构协作交付，持牌券商复核并推动 RWA 代币化，管理后台完成审核，投资者门户上线并支持浏览、认证与申购。

## 快速开始

项目必须使用 `pnpm`。

```bash
pnpm install
DEV_HOST=127.0.0.1 PORT=5001 pnpm run dev
```

打开：

```text
http://127.0.0.1:5001
```

常用命令：

```bash
pnpm run dev
pnpm run build
pnpm run start
pnpm run ts-check
pnpm run lint
pnpm run e2e:workflow-guard
```

说明：

- `scripts/dev.sh` 默认端口是 `5001`，默认 hostname 是 `0.0.0.0`。
- 在受限环境里建议显式使用 `DEV_HOST=127.0.0.1 PORT=5001 pnpm run dev`。
- `scripts/dev.sh` 会清理目标端口上的监听进程后再启动 Next dev server。
- `pnpm run lint` 当前可能暴露大量既有 lint 问题；窄范围需求优先以 `pnpm run ts-check` 和实际页面验证作为基础校验。

## 项目定位

当前系统更接近“可演示的业务原型”，不是完整生产后端系统。依赖中已包含 Supabase、Drizzle、pg、S3 SDK 等能力，但核心业务状态主要由 mock 数据、React context、localStorage 和 storage event 联动。

后续需求处理时，优先读取：

- `AI_PROJECT_CONTEXT.md`：AI/Agent 快速接手入口。
- `PROJECT_KNOWLEDGE.md`：详细项目知识库。
- `RWA_PLATFORM_SPEC.md`：产品总纲。
- `public/prd/*.md`：当前最新分门户 PRD，若与总纲冲突，以这里为准。

## 四端门户

| 门户 | 主要路由 | 核心职责 |
| --- | --- | --- |
| 投资者门户 | `/investor`, `/investor/assets`, `/investor/subscribe/[id]` | 游客浏览、注册登录、合格投资者认证、产品详情披露、申购、持仓、分红、协议归档 |
| 发行方门户 | `/issuer`, `/issuer/assets` | 企业准入、资产发行申请、服务机构清单提交、资料复核、提交持牌券商审核 |
| 中介机构门户 | `/intermediary`, `/intermediary/workbench`, `/intermediary/files`, `/intermediary/operations/*` | 律所、会计审计、技术审计、基金秘书、评级、评估、持牌券商任务处理、资料中心、任务指派与代币化推进 |
| 管理后台 | `/admin`, `/admin/reviews`, `/admin/assets`, `/admin/intermediaries` | 发行方/中介/投资者准入审核、资产首发审核、代币化审核、上线审核、属性配置、审计日志与统计 |

## 一期主流程

1. 发行方注册并补齐 KYB / 企业材料。
2. 中介机构注册并补齐企业材料。
3. 发行方在 `/issuer/assets/new` 创建 RWA 资产。
4. 发行方选择可参与的中介机构类型和具体服务机构。
5. 持牌券商在 `/intermediary/workbench?role=licensed-broker` 任务中心给其他中介机构指派运营任务。
6. 中介机构在 `/intermediary/workbench` 和 `/intermediary/files` 完成任务处理与资料中心归档。
7. 资料齐备后进入持牌券商复核。
8. 持牌券商维护募资钱包、备用金钱包、铸币接收钱包、运营钱包等信息。
9. 持牌券商发起 RWA 代币化申请。
10. 管理后台完成首发审核、代币化审核和上线审核。
11. 投资者门户展示已上线产品，投资者完成认证和申购。

## 核心目录

```text
src/
  app/                     Next.js App Router 页面
    page.tsx               首页和四端入口
    investor/              投资者门户
    issuer/                发行方门户
    intermediary/          中介机构门户
    admin/                 管理后台
    auth/                  登录、注册、认证与企业材料补齐入口
  components/              业务组件与 shadcn/ui 基础组件
  contexts/                Auth、Demo Mode、Investor Data、NAV Data 等前端状态
  lib/                     跨门户业务 helper、mock 数据、状态机、PRD 渲染
public/prd/                当前最新 PRD 文档
scripts/                   dev/build/start/e2e 脚本
```

## 核心文件

- `src/app/page.tsx`：首页、四端入口、平台概览、精选产品、中介生态。
- `src/app/layout.tsx`：全局 provider 装配。
- `src/contexts/auth-context.tsx`：演示登录、角色、用户状态、KYC/KYB 相关状态。
- `src/contexts/demo-mode-context.tsx`：演示角色切换。
- `src/contexts/investor-data-context.tsx`：投资者侧持仓、申购、赎回、分红数据。
- `src/contexts/nav-data-context.tsx`：NAV、收益、审计报告等基金秘书维护数据。
- `src/lib/rwa-workflow-state.ts`：四端协作闭环状态机。
- `src/lib/rwa-demo-shared.ts`：跨门户共享资产与白名单基础数据。
- `src/lib/intermediary-utils.ts`：中介类型、机构资料、资质材料和本地存储。
- `src/lib/intermediary-task-assignments.ts`：中介任务分配。
- `src/lib/licensed-broker-wallets.ts`：持牌券商钱包包维护。
- `src/lib/prd-docs.ts`：PRD 页面元数据、原型入口和流程图定义。

## 状态与存储

核心状态主要保存在浏览器 localStorage：

- `rwa_platform_auth`：登录态。
- `rwa_platform_investors`：投资者账号。
- `rwa_platform_issuers`：发行方账号。
- `rwa_platform_admin_users`：管理员账号。
- `rwa_platform_intermediary_auth`：中介登录凭据。
- `rwa_platform_intermediaries`：中介机构资料。
- `starrysea_rwa_workflow_states`：跨门户工作流状态。
- `rwa_intermediary_task_assignments`：中介任务分配。
- `starrysea_licensed_broker_wallet_packages`：持牌券商钱包包。
- `rwa_platform_enterprise_onboarding_records`：企业材料补齐记录。

涉及资产状态、审核状态、投资者可见性或跨门户同步时，先看 `src/lib/rwa-workflow-state.ts`。

## 技术栈

- Next.js 16.1.1 App Router
- React 19
- TypeScript 5
- Tailwind CSS v4
- shadcn/ui + Radix UI
- Lucide React
- React Hook Form + Zod
- pnpm 9+

## 开发原则

- 需求实现不能只改单页 UI；涉及业务流转时必须检查共享状态、PRD、首页入口和其他门户是否需要同步。
- 优先沿用现有 localStorage + lib helper + context 的原型模式，除非明确要求接入真实后端。
- 涉及 PRD 口径时，以 `public/prd/platform-summary-prd.md`、`investor-prd.md`、`issuer-prd.md`、`intermediary-prd.md`、`admin-prd.md` 为准。
- 页面白屏时先检查 dev server 是否卡住、HTTP 响应、浏览器 console 和 Next 编译状态。
