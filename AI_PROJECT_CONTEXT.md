# Starrysea RWA 项目 AI 上下文

更新时间：2026-11-25

这是给后续 AI/Agent 快速接手项目用的精简上下文。完整背景以 `README.md` 和 `public/prd/warehouse-tokenization-prd.md` 为准。

## 一句话定位

Starrysea 仓单数字化质押借款系统：基于 Next.js 16 + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui 的**纯仓单需求**高保真业务原型（分支 warehouse-1.1.0）。六端协同：发行方仓单门户、金融机构供应链金融后台（SCF）、RWA 代币托管系统、金融机构南通仓（WMS）、Starrysea 钱包后台、平台管理后台（admin），外加合约技术服务机构中介任务中心。

> 注意：本分支已剥离投资者门户、管理后台、基金/债券发行线等非仓单内容（可在 main / dev / warehouse-2.1 回溯）。不要从路由结构重新推断项目定位。

## 五端门户

- **发行方（商户）** `/issuer/warehouse`：仓单资产、质押借款发起、确认质押（入池）、解押还款、授信申请、数字凭证销毁、用户钱包。演示商户 wuxi-merchant@huiyin-warehouse.com（联合登录 `/auth/huiyin/authorize`）。
- **金融机构供应链金融后台（SCF）** `/scf`：四岗位（运营专员/业务主管/财务专员/财务管理岗）双人复核——质押初审（定价+审批合同+编码）、放款初审/确认（费用明目：gas + 平台服务费千三）、解押核算审核（本金只读）、债权凭证页、授信管理、逾期处置三规则、销毁信息。
- **RWA 代币托管系统** `/custody`：三类托管地址（商家 A / 质押池 B / 逾期 C）+ 债权凭证托管钱包（D）总览与持仓。
- **金融机构南通仓（WMS）** `/wms`：锁仓凭证 + 电子仓单凭证上传（含非必填编码）、解锁仓凭证。
- **Starrysea 钱包后台** `/wallet`：MPC 钱包激活/恢复、资产（USDC/HKDAP/USDT）、转账（双因素凭据）、记录。
- **合约技术服务机构** `/intermediary/workbench`：接收仓单铸币任务与债权凭证铸造任务，启动自动化部署（10 环节）交付；`/intermediary/contract-projects` 合约工作台。

## 质押链状态机

`available → pledged（待锁仓/审批中）→ approved（复核通过=材料锁定+派铸币任务+凭证已铸·待确认质押）→ transferred（商户确认质押·数字化凭证已入池·待放款）→ accruing（已放款·计息）→ redeemed/partially_redeemed → burned/re_pledged`

核心数据层：`src/lib/warehouse-tokenization.ts`（状态机+种子，DEMO_DATA_VERSION 当前 36）。跨门户联动 = localStorage + CustomEvent `starrysea-warehouse-tokenization-changed`。

## 一期主流程（V9.110~V9.114 收口）

1. 商户联合登录 → 授信申请（客户信息清单随申请归档）→ 发起质押（4 步：选仓单/品类/材料/借款信息）。
2. WMS 上传锁仓凭证 + 电子仓单凭证 → SCF 运营专员初审（核定金额/利率/合同+编码）→ 业务主管复核。
3. 复核通过自动派发「仓单代币化铸币」中介任务 → 合约技术服务方「启动自动化部署」交付凭证。
4. 商户「确认质押」（CustodyConfirmDialog，托管系统执行入池）→ transferred。
5. SCF 财务专员放款初审 → 财务管理岗凭据验证放款（USDC + 服务费千三 + gas，费用明目双端可见）→ accruing。
6. 财务主管发起债权收益权凭证铸造任务 → 中介同款自动化部署交付 → 债权凭证进金融机构托管钱包（D）。
7. 商户确认还款（服务费千二）→ 核算审核（核定本金只读）→ 回款确认 → 解锁凭证 → 释放货权。

## 工作约定

- 项目根目录：`/Users/意智海/claude code项目/RWA资产发行系统projects_codex`；包管理器 `pnpm`；开发预览 `DEV_HOST=127.0.0.1 PORT=5001 pnpm run dev`。
- 需求改动必须同步交互原型与 `public/prd/warehouse-tokenization-prd.md`；每需求 commit+push；收尾跑 codegraph sync。
- 修改跨门户状态前优先检查 `src/lib/warehouse-tokenization.ts`、`src/lib/pledge-pool-config.ts`、`src/lib/scf-roles.ts`、`src/contexts/*`。
- 文案原则：交互原型不放说明性文案，解释由 PRD 承载；合规词表口径「金融机构 / 数字化凭证 / 保税仓」；两笔名目铁律（gas 费与平台服务费严禁混同）。
- SCF 角色会话：sessionStorage `scfHuiyinRole`；四岗位双人复核强制换人（`canSecondApprove`）。
