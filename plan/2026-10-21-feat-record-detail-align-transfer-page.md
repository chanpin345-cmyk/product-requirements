# 2026-10-21 feat 钱包记录详情弹窗对齐转账详情页结构（V9.26）

## 一、变更概要

钱包「转账/收款记录」的行点击详情弹窗，按转账详情页 `/transfer/[id]` 的设计与结构重做：头部金额 + 链上状态徽标 + 进度条 → 广播上链状态（六段时间轴 + 节点广播回执）→ 链上信息 → 转账信息 → 关联仓单信息（含商品明细）。区块结构抽为共享组件，详情页与弹窗同源渲染。

## 二、需求详情

### 需求原文

> 交易记录-记录详情页的设计参考转账详情页的设计和结构（127.0.0.1:5001/transfer/pt_...）。

### 设计要点

- **同结构**：弹窗内容组织与 `/transfer/[id]` 完全一致——时间轴、链上信息、转账信息、关联仓单信息四段，弹窗加宽 `sm:max-w-md` → `sm:max-w-2xl`，可滚动。
- **历史记录即已完成态**：`computeTransferProgress` 入参从 `PendingTransfer` 收敛为最小子集 `{ createdAt, txHash, gasFee, gasSponsor }`；钱包记录以自身 `at` 作为提交时刻推导，过去的记录自然落在「链上成功」（6/6 确认），与实时转账共用同一时间轴与字段口径，无需另写一套。
- **区块共享**：新增 `transfer-detail-sections.tsx` 导出 `TransferDetailHeader` / `TransferStageTimeline` / `TransferOnChainSection` / `TransferBizSection` / `TransferWarehouseSection` / `DetailRow`；转账详情页与记录详情弹窗都改为引用这些组件。
- **统一弹窗组件**：新增 `wallet-transfer-detail-dialog.tsx`（`WalletTransferDetailDialog`），props 为 `{ record, account, onClose }`——本方地址取账户 MPC 地址，链/合约由账户内对应资产解析；方向（收款/转账）决定付款方/收款方归属；仓单信息从 `note`「业务 · 仓单号」解析并查状态机组装快照（放款=锁仓明细 / 还款·返还=解锁明细）。
- **去重**：删除 `wallet-records-panel.tsx` 旧版 `WalletTransferDetailBody`（含其内联弹窗）与 `wallet-dashboard.tsx` 内联 `WalletTransferDetailDialog` 两处重复实现；「记录」Tab 与资产详情流水行点击共用新弹窗。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/components/wallet/transfer-detail-sections.tsx` | 新增 | 详情页/弹窗共享区块组件（头部、时间轴、链上信息、转账信息、仓单信息、DetailRow） |
| `src/components/wallet/wallet-transfer-detail-dialog.tsx` | 新增 | 统一记录详情弹窗；由 WalletTransferRecord 推导进度、链上字段、仓单快照 |
| `src/lib/wallet-transfer-progress.ts` | 修改 | 新增 `TransferProgressInput` 最小子集，`computeTransferProgress` 入参放宽 |
| `src/components/wallet/wallet-records-panel.tsx` | 重写 | 改用 `WalletTransferDetailDialog`，删除旧 `WalletTransferDetailBody` 与内联弹窗 |
| `src/components/wallet/wallet-dashboard.tsx` | 修改 | 资产详情流水行点击改用共享弹窗（传 account），删除内联 `WalletTransferDetailDialog` 与随之无用的 import |
| `src/app/transfer/[id]/page.tsx` | 重构 | 区块渲染改为引用共享组件，行为与视觉不变 |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | 新增 V9.26 版本历史；5.8「记录」行改述为对齐详情页结构 |

## 四、测试要点

1. **记录详情**：商户/汇银/Starrysea 三端钱包 → 记录 Tab → 点任意转账或收款行 → 弹窗按新结构展示（头部金额+链上成功徽标+进度条、六段时间轴、链上信息、转账信息）；TxHash 可跳区块浏览器；地址可复制。
2. **关联仓单**：点「质押放款 / 解押还款 / 解押返还」类记录 → 弹窗底部出现「关联仓单信息」（仓单号/名称/归属商家/仓库/状态/涉及代币/核定金额/利率/周期/最晚还款日/合同号 + 商品明细表）；无仓单关联的普通转账/入金记录不显示该段。
3. **资产详情入口**：资产 Tab → 点资产行进详情 → 最近交易记录点击 → 同款弹窗。
4. **方向正确性**：收款记录付款方=对方、收款方=本钱包；转账记录相反。
5. **回归**：`/transfer/[id]` 详情页视觉与行为不变；`npx tsc --noEmit` 本次相关文件零错误；钱包路由 HTTP 200。

## 五、PRD 同步说明

`public/prd/warehouse-tokenization-prd.md`：版本历史新增 **V9.26** 条目；5.8 钱包模块「记录」行改述为「详情弹窗结构参考转账详情页（头部/时间轴/链上信息/转账信息/关联仓单信息），历史记录推导落在链上成功，记录 Tab 与资产详情共用同一组件」。
