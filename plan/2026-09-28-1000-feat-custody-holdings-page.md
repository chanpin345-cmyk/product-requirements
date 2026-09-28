# Plan 更新内容描述 — 托管门户「地址持仓」页（V8.5）

## 一、变更概要

- **变更类型**：feat（新页面 + 数据层扩展）
- **影响范围**：托管门户 /custody 新增地址持仓页；custody-ledger.ts 数据层扩展（stats 重构为共享推导，行为零变化）
- **需求来源**：用户口头需求（2026-09-28）——RWA 代币托管钱包系统支持查看 3 个钱包中各代币的持仓情况
- **概述**：新增 /custody/holdings 页（三地址 Tab），按仓单维度展示各托管地址的代币持仓明细；持仓口径 = 状态机推导，与总览三地址卡 balance 同源勾稽。

## 二、需求详情

### 业务说明

- **三地址 Tab**：A 商家共用地址 / B 质押池 RWA 接收地址 / C 逾期仓单 RWA 接收地址；Tab 徽标 = 持仓笔数。
- **每 Tab 内容**：托管地址行（CopyableValue 可复制）+ 地址余额（状态机口径）+ 地址用途说明 + 仓单号/代币符号搜索 + 分仓单持仓表（代币符号/仓单号/持仓数量/归属商家）+ 合计行（搜索联动，含全部合计）。
- **持仓口径**（与 getCustodyAddressStats 同公式）：A = minted − inPool − heldByC − 双方销毁 + settledRedeemed；B = 活跃质押 tokenAmount；C = held_by_huiyin 且未销毁的 tokenAmount。
- **双向勾稽**：明细合计 ↔ 地址余额（|sumRaw−balance|<0.01 绿 ✓ / 差异琥珀）；地址余额 ↔ 事件流水净额（inFlight ≈0 一致 / >0 在途指令）。

### 数据层改动（custody-ledger.ts）

- 抽取 `computeReceiptCustodySplit(receipt, state)` 共享推导 helper（含 detail 明细）
- `getCustodyAddressStats()` 重构为调用 helper 累加（行为零变化，总览数字不变）
- 新增 `getCustodyAddressHoldings()`：地址级数字取 stats 单一来源 + 分仓单明细（amount>0 倒序、round2、sumRaw 含负用于勾稽判定）

## 三、文件清单

| 文件 | 修改要点 |
|---|---|
| [src/lib/custody-ledger.ts](../../src/lib/custody-ledger.ts) | 抽取 ReceiptCustodySplit/computeReceiptCustodySplit；stats 重构；新增 CustodyHoldingRow/CustodyAddressHoldings/getCustodyAddressHoldings |
| [src/app/custody/holdings/page.tsx](../../src/app/custody/holdings/page.tsx) | 新建：三 Tab + 地址行 + 勾稽提示 + 搜索 + 持仓表 + 合计 |
| [src/app/custody/layout.tsx](../../src/app/custody/layout.tsx) | 侧边栏菜单加「地址持仓」（Coins 图标） |
| [src/app/custody/page.tsx](../../src/app/custody/page.tsx) | 总览三地址卡加「查看持仓明细」跳转链接 |
| [public/prd/warehouse-tokenization-prd.md](../../public/prd/warehouse-tokenization-prd.md) | 5.7 章地址持仓 bullet + 原型入口 + V8.5 版本行 |

## 四、测试要点

1. 三 Tab 合计 = 总览对应地址余额（A 12.53 / B 17.07 / C 1，逐一核对勾稽一致徽章）
2. 搜索 WHR013 → A Tab 1 笔 2 个，合计联动显示全部合计
3. B Tab 在途指令徽章（1.6 个）与总览口径一致
4. C Tab 1 笔（whr_018），已销毁仓单（whr_004/019）不出现
5. 总览三卡「查看持仓明细」跳转正确；侧边栏菜单/面包屑显示「地址持仓」
6. 回归：总览三地址卡数字与重构前一致（行为零变化）

## 五、PRD 同步说明

- PRD：`public/prd/warehouse-tokenization-prd.md`
- 版本号变化：追加 **V8.5**（2026-09-28）
- 口径变更点：5.7 章新增地址持仓页条目；持仓口径与总览 stats 同公式（共享 computeReceiptCustodySplit 保证勾稽）
