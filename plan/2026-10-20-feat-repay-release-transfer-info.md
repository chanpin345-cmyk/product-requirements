# 2026-10-20 · feat · 还款 / 放款确认弹窗补转账要素 + Gas 不足前置拦截（V9.21）

## 变更概要

商户还款确认弹窗（发行方质押池）与汇银放款弹窗（SCF 质押信息）新增**转账信息区块**：转账金额（明确展示）、付款钱包、**账户余额**、**Gas 费**、合计扣减、**目标链**、收款钱包。付款钱包余额不足以覆盖「转账金额 + Gas」时，确认按钮**置灰**并提示「**余额不足支付 Gas 费**」。还款与放款共用同一报价口径。

## 需求详情

| 需求点 | 实现 |
| --- | --- |
| 用户账户余额信息 | 转账信息区块展示付款钱包 USDC 可用余额 —— 还款＝商户 MPC 钱包，放款＝汇银管理员 MPC 钱包 |
| Gas 费信息 | 展示 Gas 费数值与币种（0.0001 USDC）及付方「本钱包支付」；与钱包转账面板「推荐」档同源常量 `DEFAULT_WALLET_GAS_FEE` |
| 收款钱包信息 | 还款＝汇银质押池 USDC 收款地址（`getHkdapReceiveAddress()`）；放款＝用户登记的稳定币接收钱包（`stablecoinWalletAddress`，原入池凭证卡内「收款地址」行下移合并） |
| 转账金额明确展示 | 区块首行「转账金额 USDC x」独立成行并加粗，不再只出现在按钮文案里 |
| Gas 不足前置拦截 | 余额 < 金额 + Gas 时按钮 `disabled` + `title`，区块内红条展示具体差额文案；点按处理器再兜底校验防绕过 |
| 目标链展示（本期 EVM，预留多链/L2） | 按资产 `chain` 经 `WALLET_CHAINS` 登记表解析，展示「EVM · Ethereum 主网」；Base / Arbitrum One / Polygon PoS 登记为预留扩展位（`enabled: false`），区块附注「本期仅支持 EVM 主网转账，多链 / L2 扩展已预留」 |
| 汇银放款适用同样逻辑 | 放款弹窗同款区块与拦截；并**补齐出账方**——`releasePledgeHkdap` 原仅给商户钱包入账、汇银侧无出账，改为汇银管理员钱包 `walletTransfer` 转出（本金 + Gas）后商户钱包入账 |

拦截文案分四档（同一 `getWalletTransferQuote` 给出）：`wallet_not_activated`（钱包未激活）、`asset_missing`（钱包内无 USDC 资产）、`insufficient_amount`（余额不足转账金额本身）、`insufficient_gas`（**余额不足支付 Gas 费**）。

## 文件清单

| 文件 | 变更 |
| --- | --- |
| src/lib/mpc-wallet.ts | 新增 `WALLET_CHAINS` 链登记表 / `getWalletChain` / `getReservedWalletChains` / `DEFAULT_WALLET_CHAIN_ID` / `DEFAULT_WALLET_GAS_FEE`；新增 `getWalletTransferQuote`（返回付款钱包、余额、Gas、目标链、合计扣减、是否放行与拦截文案，金额比对按 1e-8 收敛）；`walletTransfer` 默认 Gas 改引 `DEFAULT_WALLET_GAS_FEE`（值不变，单一来源） |
| src/lib/warehouse-tokenization.ts | `releasePledgeHkdap` 放款前补 `walletTransfer('huiyin', …)` 出账；失败即整体返回 null（数据层兜底） |
| src/app/issuer/warehouse/pledge-pool/page.tsx | 还款弹窗：移除原「还款钱包地址」块与事实区「汇银收款地址」行，改置「转账信息」区块；新增 `repayQuote` 计算、按钮置灰与红条提示、`handleRepayTransfer` 前置兜底 |
| src/app/scf/pledges/page.tsx | 放款弹窗：新增「转账信息」区块；新增 `releaseQuote`（依赖 `walletSignal` 实时刷新）、`useMpcWalletSignal()`、按钮置灰与红条提示、`handleRelease` 前置兜底 |
| public/prd/warehouse-tokenization-prd.md | 5.3.3 第 5 步表新增「转账信息」「Gas 不足前置拦截」两行并修订核定行；5.6.5 放款操作补 V9.21 段；5.8 转账行补共用报价口径与链登记表；修订记录新增 V9.21 |
| src/lib/prd-docs.ts | 旅程 C 泳道图「放款出金」「执行还款转账」两节点补 V9.21 说明 |

## 测试要点（浏览器实测通过）

- [x] `pnpm run ts-check`：改动文件零报错（其余为既有基线错误，与本次无关）。
- [x] 还款弹窗渲染「转账信息」区块：转账金额 USDC 2,532.1 / 付款钱包 0x9Wx4A7c… / 账户余额 USDC 100,000 / Gas 0.0001 USDC（本钱包支付）/ 合计扣减（见下方 V9.22 修正）/ 目标链 EVM · Ethereum 主网 / 收款钱包；按钮可点。
  - **修正（V9.22）**：本轮遗漏了 `toLocaleString` 默认只保留 3 位小数——「合计扣减」当时实际渲染为 `USDC 2,532.1`，gas 精度被截掉；已在 V9.22 用 `formatWalletAmount` 修正为 `USDC 2,532.1001`。
- [x] 还款 Gas 不足：临时置商户余额 = 2,532.1（恰好够本金不够 Gas）→ 按钮 `disabled: true`、`title` 与红条均为「余额不足支付 Gas 费：可用 2532.1 USDC，需 2532.1 + Gas 0.0001 = 2532.1001 USDC」。
- [x] 放款弹窗渲染「转账信息」区块：转账金额 USDC 28,560 / 付款钱包 0x7B3f91C4… / 账户余额 USDC 100,000 / 合计扣减 USDC 28,560.0001 / 目标链 EVM · Ethereum 主网 / 收款钱包；按钮可点。
- [x] 放款 Gas 不足：置汇银余额 = 28,560 → 按钮置灰 + 同款 Gas 文案。
- [x] 放款钱包未激活：删除汇银钱包存档 → 按钮置灰 + 「汇银管理员钱包未激活，请先激活钱包后再发起转账」。
- [x] 放款记账链路：汇银 100,000 → 71,439.9999（扣本金 28,560 + Gas 0.0001），商户 100,000 → 128,560（+28,560），汇银流水落「商户钱包（USDC 放款）」转出记录，弹窗关闭且状态推进。
- [x] 测试夹具与演示数据已用 localStorage 快照完整还原（商户余额回 100,000、汇银钱包移除、「待放款」记录与 29 条质押记录复原）。
- [x] 两页 console 无报错。

## PRD 同步说明

`public/prd/warehouse-tokenization-prd.md` 三处口径与修订记录 V9.21 已同步；`src/lib/prd-docs.ts` 内嵌旅程泳道图节点同步。原型行为与 PRD 描述一致，无「只改一端」情况。
