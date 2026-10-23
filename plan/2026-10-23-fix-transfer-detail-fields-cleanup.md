# 2026-10-23 fix 转账详情链上信息精简 + 哈希完整展示（V9.40）

## 一、变更概要

转账详情页 `/transfer/[id]` 与钱包「记录详情」弹窗的「链上信息」区精简：**删除「区块确认数」与「Nonce」两行**；**交易哈希 TxHash 与代币合约地址完整展示、不再截断**（原为 8+4 省略式如 `0x929d20…bde1`）。两处视图共用同一区块组件，单点修改同步生效。

## 二、需求详情

> 交易详情页和历史记录详情弹窗中的这两个字段（区块确认数、Nonce）去掉；交易哈希 TxHash、代币合约的信息完全展示出来，不用隐藏部分字段。

- `src/components/wallet/transfer-detail-sections.tsx` `TransferOnChainSection`：删除「区块确认数 x/6」与「Nonce」两个 DetailRow；TxHash 与代币合约的 `ExplorerLink` 传 `full`。确认进度信息不丢失——上方「广播上链状态」六段时间轴仍完整承载（出块 / 确认中 x/6 / 链上成功）。
- `src/components/warehouse/explorer-link.tsx`：新增 `full?: boolean` 模式——完整值 + `break-all` 自动换行 + 顶部对齐；默认（不传）维持原截断口径，**其他消费点（托管台账、记录列表等）不受影响**。
- 数据层 `wallet-transfer-progress.ts` 的 `confirmations / requiredConfirmations / nonce` 派生字段保留（时间轴仍用确认数；Nonce 仅 UI 不展示）。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/components/wallet/transfer-detail-sections.tsx` | 修改 | 链上信息区删两行；TxHash / 代币合约 `full` 展示；注释同步 |
| `src/components/warehouse/explorer-link.tsx` | 修改 | 新增 `full` 模式（完整展示 + 换行），默认口径不变 |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | 新增 V9.40 版本历史；5.8 链上信息段 / 「记录」行 / 5.3.2 / 5.3.3 字段列举同步 |

## 四、测试要点

1. `/transfer/[id]`：链上信息区仅 TxHash / 状态 / 目标链 / 付款地址 / 收款地址 / 代币合约（如有）——无「区块确认数」「Nonce」行；TxHash 42+ 位完整显示（可换行）；代币合约地址完整显示。
2. 钱包「记录」Tab 行点击详情弹窗：同上（共用组件）。
3. 回归：六段时间轴仍显示确认进度（x/6 确认）；出块前 TxHash 灰显「（出块后可查）」仍为完整值；区块浏览器跳转按钮可用；记录列表等其他 `ExplorerLink` 消费点仍为截断样式。

## 五、PRD 同步说明

PRD 5.8「转账详情页」链上信息段改为「TxHash（V9.40 起完整展示不截断）/ 状态 / 目标链 / 付款地址 / 收款地址 / 代币合约（V9.40 起完整展示）——V9.40 起本区不再展示区块确认数与 Nonce（确认进度仍见六段时间轴）」；「记录」行同步标注；5.3.2 放款步骤与 5.3.3 还款字段表中链上信息列举去掉 Nonce；版本历史新增 V9.40。
