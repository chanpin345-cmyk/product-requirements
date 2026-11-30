# Starrysea 仓单数字化 · 质押借款系统

这是一个基于 Next.js 16 App Router、React 19、TypeScript、Tailwind CSS v4 和 shadcn/ui 的**仓单代币化质押借款**高保真业务原型（纯仓单需求项目）。

当前分支 `warehouse-1.1.0` 已收敛为纯仓单线：**发行方仓单门户 / 金融机构供应链金融后台（SCF）/ RWA 代币托管系统 / 金融机构南通仓（WMS）/ Starrysea 钱包后台** 五端协同，覆盖「联合登录 → 授信 → 质押借款 → 仓库锁仓 → 金融机构双审放款 → 数字化凭证入池 → 解押还款」完整闭环。

> 历史上的投资者门户、管理后台、基金/债券发行线等非仓单内容已从本分支移除（可在 main / dev / warehouse-2.1 等分支回溯）。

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

## 五端门户与入口

| 门户 | 路由 | 登录入口 | 职责 |
| --- | --- | --- | --- |
| 仓单营销官网 | `/warehouse` | — | 仓单数字化与质押借款业务介绍，「去质押借款」CTA 跳联合授权页 |
| 发行方（商户） | `/issuer/warehouse` | `/auth/issuer/login`（演示商户）或 `/auth/huiyin/authorize` 联合授权 | 仓单资产、质押借款/还款、授信、数字凭证销毁、用户钱包 |
| 金融机构供应链金融后台（SCF） | `/scf` | `/auth/scf/login`（白名单注册 `/auth/scf/register`） | 质押审核（初审/复核）、放款（财务双审）、解押核算、债权凭证、授信管理、逾期处置、销毁信息 |
| RWA 代币托管系统 | `/custody` | `/auth/custody/login` | 三类托管地址总览与持仓明细（含债权凭证托管钱包 D） |
| 金融机构南通仓（WMS） | `/wms` | `/auth/wms/login`（白名单注册 `/auth/wms/register`） | 锁仓凭证 / 解锁仓凭证上传 |
| Starrysea 钱包后台 | `/wallet` | `/auth/wallet/login` | MPC 钱包激活/恢复、资产、转账、2FA |
| 合约技术服务机构（中介） | `/intermediary/workbench` | 演示控制台切换角色 | 仓单铸币任务 / 债权凭证铸造任务（启动自动化部署）、合约工作台 |

## 质押借款主流程

1. 商户联合登录 / 授信申请（客户信息及资料清单随申请归档）。
2. 商户发起质押借款：选仓单 → 选品类数量 → 上传五类质押申请材料 → 用款计划。
3. 仓库（WMS）上传锁仓凭证 + 电子仓单凭证。
4. SCF 运营专员初审（人工定价 + 审批合同 + 合同编码）→ 业务主管复核 → 自动派发「仓单代币化铸币」任务给合约技术服务方。
5. 合约技术服务方在任务中心启动自动化部署（10 环节），交付仓单数字化凭证给商户托管钱包。
6. 商户「确认质押」（数字化凭证入池，托管系统执行）。
7. SCF 财务专员放款初审 → 财务管理岗凭据验证放款（USDC，含 gas 费与平台服务费千三明目）。
8. 财务主管发起「铸造债权收益权数字凭证」任务 → 中介自动化部署交付 → 凭证进金融机构托管钱包。
9. 商户解押还款（服务费千二）→ 核算审核 → 回款确认 → 解锁凭证 → 货权释放。

平台收费体系：商户转账服务费千二（融资款优先、封顶=融资总额×0.2%）、金融机构放款服务费千三（额外支付不动本金）、账户管理费 100 USDC/年（有融资免收）。

## 需求文档

仓单需求总纲见 `public/prd/warehouse-tokenization-prd.md`（页面访问 `/prd/warehouse-tokenization-prd`）。产品迭代历史、状态机、四岗位双人复核、驳回链等均以该 PRD 为准。

## 开发原则

- 高保真业务原型：核心跨门户状态由 mock 数据、context 与 localStorage 驱动（`src/lib/warehouse-tokenization.ts` 为仓单核心状态机）。
- 需求改动必须同步交互原型与 PRD；每需求一个 commit。
- 修改跨门户状态前优先检查 `src/lib/warehouse-tokenization.ts`、`src/lib/pledge-pool-config.ts`、`src/contexts/*`。
