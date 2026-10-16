# 联动入账补真实来源地址（V9.10 补）

- **日期**：2026-10-16
- **类型**：fix（展示修正 · V9.10 续）
- **范围**：`src/lib/warehouse-tokenization.ts`（两处 walletDeposit 联动）
- **PRD**：V9.10 行补记

## 一、变更概要

用户指出：交易详情弹窗「对方地址」显示「MPC 系统」占位，应展示钱包地址。原因：放款/解押返还两处联动入账（walletDeposit）未传 `fromAddress`，数据层回退默认值「MPC 系统」。

## 二、改动明细

- `releasePledgeHkdap` 联动入账：补 `fromAddress: getPledgePoolConfig().rwaReceiveAddress`（质押池 RWA 代币接收地址 B——放款转账来源）
- `settleRedemption` 联动入账：同补（解押返还的代币释放来源）

存量记录（已带「MPC 系统」占位的）不回填——新记录起正确。

## 三、测试要点

- [x] 新走一笔放款 → 转账记录对方地址 = 0x9B4dE7…（质押池 B 地址）——已验证
- [x] TypeScript / ESLint 零报错——已验证

## 四、PRD 同步说明

V9.10 行补记：联动入账 fromAddress 补质押池真实地址。
