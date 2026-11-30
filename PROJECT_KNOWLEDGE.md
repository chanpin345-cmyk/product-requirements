# Starrysea 仓单数字化 · 质押借款系统知识库

更新时间：2026-11-25

> Agent 接手提示：高频任务先读 `AI_PROJECT_CONTEXT.md` 和 `README.md`；业务细节、状态机与跨门户联动的完整口径以 `public/prd/warehouse-tokenization-prd.md` 为准。

## 1. 项目定位

基于 Next.js 16 App Router、React 19、TypeScript、Tailwind CSS v4、shadcn/ui 的**纯仓单需求**高保真业务原型（分支 warehouse-1.1.0）。主题：仓单代币化 + 质押借款。六端协同：发行方仓单门户、金融机构供应链金融后台（SCF）、RWA 代币托管系统、金融机构南通仓（WMS）、Starrysea 钱包后台、平台管理后台（admin），外加合约技术服务机构中介任务中心。

本分支已剥离投资者门户、管理后台、基金/债券发行线（可回溯 main / dev / warehouse-2.1）。核心业务状态由 mock 数据、context 与 localStorage 驱动，页面间通过共享 lib、context 和 CustomEvent 联动。

## 2. 启动与运行

- 项目根目录：`/Users/意智海/claude code项目/RWA资产发行系统projects_codex`
- 包管理器：pnpm 9+
- 开发命令：`DEV_HOST=127.0.0.1 PORT=5001 pnpm run dev`
- 构建脚本：`scripts/build.sh`
- 类型检查：`pnpm run ts-check`

## 3. 全局架构

根布局 `src/app/layout.tsx` 挂 DemoModeProvider → AuthProvider → I18nProvider。

- **核心状态机**：`src/lib/warehouse-tokenization.ts`（质押链 available→pledged→approved→transferred→accruing→redeemed/...；发行链 alternativeListingStatus；债权凭证 debtCertificates）。演示种子 DEMO_DATA_VERSION=36。
- **配套数据层**：`warehouse-receipts.ts`（仓单/品类/占比）、`warehouse-credit-application.ts`（授信）、`warehouse-issuer-profile.ts`（KYB 存档）、`intermediary-task-assignments.ts`（中介任务派发）、`mpc-wallet.ts`（五钱包 + 转账/服务费/2FA）、`wallet-transfer-progress.ts`（链上进度单）、`custody-ledger.ts`（托管事件流水）、`pledge-statement.ts`（财务对账单）、`platform-fees.ts`（收费体系）、`scf-roles.ts`（四岗位权限）。
- **跨门户联动**：写操作 upsert 后广播 `starrysea-warehouse-tokenization-changed`；各页 `useWarehouseTokenizationSignal()` 订阅刷新。

## 4. 五端门户与关键页面

| 门户 | 路由 | 关键页面 |
| --- | --- | --- |
| 发行方（商户） | `/issuer/warehouse` | 仓单资产、`pledge-pool`（质押借款/还款/确认质押）、`credit-application`（授信）、`burn`（销毁）、`wallet`（用户钱包） |
| 金融机构 SCF | `/scf` | `pledges`（质押审核：初审/复核/放款双审/债权凭证任务）、`redemptions`（解押核算/回款）、`credits`、`debt-certificates`、`receipts`（逾期处置）、`burns`、`pool-wallets`、`wallet` |
| 托管系统 | `/custody` | 总览 + `holdings`（A/B/C/D 四地址持仓） |
| 南通仓 WMS | `/wms` | `lock-vouchers`（锁仓+电子仓单凭证）、`unlock-vouchers` |
| 钱包后台 | `/wallet` | WalletDashboard（激活/资产/转账/记录/2FA） |
| 合约技术服务机构 | `/intermediary/workbench` | 任务中心（自动化部署 10 环节）、`contract-projects` |
| 营销官网 | `/warehouse` | 仓单业务介绍 + 联合授权 CTA |

登录入口聚合页 `/auth`；各后台登录 `/auth/{scf,wms,custody,wallet,issuer}/login`；白名单注册 `/auth/scf/register`、`/auth/wms/register`；联合授权 `/auth/huiyin/authorize`。

## 5. 业务规则速查（详见 PRD）

- **四岗位双人复核**：运营专员初审 → 业务主管复核；财务专员放款初审 → 财务管理岗确认；强制换人（`canSecondApprove`）。
- **四级驳回链**：财务管理岗→业务主管→运营专员→商户终驳（驳回即解锁 V2.1）；不释放已入池凭证。
- **收费体系**：商户转账服务费千二（融资款优先、封顶=融资总额×0.2%）、放款服务费千三（额外支付不动本金）、账户管理费 100 USDC/年（有融资免收）；gas 费与平台服务费两笔名目严禁混同。
- **债权凭证**：放款后财务主管发起铸造任务 → 中介自动化部署交付 → 汇银托管钱包（D）；生命周期与质押单一致（结清锁定/到期强锁/逾期处置失效）。
- **逾期三规则**（V9.123）：还款日 vs 质押单有效日期——宽限归还 / 按协议处置 / 相等处置，全自动执行。
- **解押核算**：核定本金只读（业务员不可改），利息可核定。

## 6. 高频踩坑

- 不要把白屏归因于「页面没内容」：先查 dev server 编译状态、浏览器 console、HTTP 响应。
- 演示数据版本低于 `DEMO_DATA_VERSION` 时 localStorage 自动重置种子；改种子必须 bump 版本号。
- 深链/横幅按钮跳转依赖 `transferDetailHref`（`/transfer/[id]` 链上进度页）。
- 演示直进（scf both 角色）可代岗双人复核，留痕「演示直进（代岗）」。
