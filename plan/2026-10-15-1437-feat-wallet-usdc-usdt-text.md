# 钱包资产扩充 + MPC 文案收敛（V9.2）

- **日期**：2026-10-15
- **类型**：feat + chore（资产扩充 + 文案收敛）
- **范围**：MPC 钱包模块（数据层 + 组件层）+ PRD
- **PRD**：V9.2 修订行 + 5.8 章同步

## 一、变更概要

用户三项需求：① 钱包资产增加稳定币 USDC/USDT；② 转账支持选择转出代币资产；③ 全线「MPC 托管」文案去掉「托管」字段。

## 二、改动明细

### 2.1 资产增加 USDC/USDT（`src/lib/mpc-wallet.ts`）
- 新增常量：`USDC_DEMO_CONTRACT` / `USDT_DEMO_CONTRACT` / `DEMO_STABLECOIN_BALANCE = 10_000`
- `activateWallet` 初始资产：HKDAP 100,000 + USDC 10,000 + USDT 10,000；入金记录同步三条

### 2.2 转账资产选择（已具备，验证覆盖）
- 转账面板资产 chips（`assetSymbol` → `walletTransfer symbol`）在 V9.0 已实现，USDC/USDT 加入后自动出现在选择中；实测 USDC 转账 500 → 余额 9,500、记录正确

### 2.3 「MPC 托管」→「MPC」文案收敛
- `wallet-dashboard.tsx`：「MPC 托管 · 已激活」→「MPC · 已激活」；「MPC 托管地址：」→「MPC 地址：」
- `wallet-activation-panel.tsx`：「MPC 托管地址已生成」→「钱包地址已生成」
- `wallet-transfer-panel.tsx`：收款地址卡标题「（MPC 托管）」删除
- `mpc-wallet.ts`：字段注释、`generateMpcAddress` JSDoc、`walletDeposit` 默认 counterpartyAddress「MPC 托管系统」→「MPC 系统」
- PRD 全部 6 处（5.8 章 + V9.0 修订行）同步；全仓「MPC 托管」清零

## 三、测试要点

- [x] 激活后资产 chips 三资产齐全（HKDAP 100,000 / USDC 10,000 / USDT 10,000）——已验证
- [x] USDC 转账 500 → 余额 9,500 + 记录「USDC 500 → 0xAaaa…」——已验证
- [x] 「MPC 托管」全仓清零（src + PRD）——已验证
- [x] TypeScript / ESLint 零报错——已验证

## 四、PRD 同步说明

V9.2 修订行；5.8 章激活流程描述改「初始资产入金（HKDAP 100,000 / USDC 10,000 / USDT 10,000）」；V9.0 行「MPC 托管地址」→「MPC 地址」。
