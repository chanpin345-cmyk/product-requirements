# 2026-10-21 fix 交易详情 Gas 信息收敛为一行（V9.27）

## 一、变更概要

转账详情页与钱包记录详情弹窗中 Gas 相关信息过多（链上信息区 3 行 + 转账信息区 1 行），按产品经理要求收敛为**仅一行「Gas 费」**——删除链上信息区的「Gas 限额 / 已用」「有效 Gas 价格」「累计 Gas 费用」三行，保留转账信息区原有「Gas 费」行。

## 二、需求详情

> 交易详情中的 gas 相关信息有点多，只展示一个 gas 费即可。

- 修改点为共享组件 `src/components/wallet/transfer-detail-sections.tsx` 的 `TransferOnChainSection`（Nonce 之后的三行 Gas 删除），转账详情页 `/transfer/[id]` 与记录详情弹窗两处同源生效。
- 「转账信息」区的「Gas 费」（`{gasFee} {symbol}`）为全详情唯一 Gas 展示；「合计扣减」（金额 + Gas）保留——它是资金口径而非 Gas 明细。
- 数据层 `computeTransferProgress` 的 `gasLimit/gasUsed/effectiveGasPrice/cumulativeGasCost` 派生字段保留（区块浏览器语义完整，未来可复用），仅 UI 不再展示。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/components/wallet/transfer-detail-sections.tsx` | 修改 | `TransferOnChainSection` 删除三行 Gas 字段；注释同步 |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | 新增 V9.27 版本历史；5.8 转账详情页「链上信息」段与「记录」行同步口径 |

## 四、测试要点

1. `/transfer/[id]`：链上信息区最后一条为 Nonce，无 Gas 限额/价格/累计行；转账信息区仅「Gas 费」一行。
2. 钱包记录详情弹窗：同上；全弹窗「Gas」字样仅出现 1 次。
3. 回归：时间轴、节点回执、仓单信息区不受影响。

## 五、PRD 同步说明

PRD 5.8「转账详情页」链上信息段改为「…/ Nonce——V9.27 起本区不再展示 Gas 明细，Gas 成本统一只在转账信息区以一行 Gas 费呈现」；「记录」行同步标注；版本历史新增 V9.27。
