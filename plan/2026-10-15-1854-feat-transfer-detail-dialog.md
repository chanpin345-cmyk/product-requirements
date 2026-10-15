# 交易详情弹窗：字段统一 + 业务关联 + TxHash 区块浏览器跳转（V9.8）

- **日期**：2026-10-15
- **类型**：feat（详情弹窗增强）
- **范围**：`wallet-dashboard.tsx`（资产详情流水）+ `wallet-records-panel.tsx`（记录 Tab）
- **PRD**：V9.8 修订行 + 5.8 章同步

## 一、变更概要

用户需求（资产详情「最近交易记录」）：① 流水行支持点击查看交易详情，与「记录」Tab 详情保持一致；② 详情页同步展示该笔交易与质押/解质押仓单的关系信息；③ TxHash 的复制按钮改为跳转区块浏览器按钮。

## 二、改动明细

1. **资产详情流水行可点击**：`AssetDetailRecordRow` 由 div 改 button（hover 效果），点击打开 `WalletTransferDetailDialog` 弹窗（state 控制，hooks 顺序修正在早 return 前）
2. **交易详情弹窗字段统一**（两处共用 `WalletTransferDetailBody` 导出组件）：方向/金额/对方地址（CopyableValue）/对方名称/时间/**Gas 费**（V9.4 新增字段）/备注 + **业务关联区块** + **TxHash（ExplorerLink）**
3. **业务关联解析**：从 note「{业务类型} · {仓单号}」（质押放款/解押还款/解押返还）解析，按 `getAllReceiptsWithState()` 查状态机——
   - 放款 → 对应质押单 ID/核定/年化/借款周期 + 仓单当前状态
   - 还款 → 对应解押申请 ID/解押数量/核定本息/最晚还款日期 + 仓单当前状态
   - 返还 → 对应解押申请 ID/双指令状态（仓库解锁/代币返还 ✓…）+ 仓单当前状态
   - 无匹配 → 回退「关联仓单 {号}（当前状态…）」；无 note（手动转账/激活入金）不显示区块
4. **TxHash 复制 → 区块浏览器跳转**：两处弹窗统一改 `ExplorerLink kind="tx"`（截断展示 + ExternalLink 图标新窗口打开 explorer.starrysea.io/tx/{hash}）
5. `WalletTransferDetailBody` 从 records-panel 导出，dashboard 引用——单一实现两处复用

## 三、测试要点

- [x] 资产详情流水行点击 → 详情弹窗（方向/金额/对方地址/名称/时间/Gas 费/备注）——已验证
- [x] 业务关联区块：放款记录显示「该笔放款对应质押单 plg_seed_008（核定 70,000 HKDAP · 年化 8.5% · 借款周期 90 天）——对应仓单当前状态『已放款（计息中）』」+ 仓单号——已验证（实测放款 WHX-WHR-2026-008）
- [x] TxHash 为区块浏览器跳转链接（a[href*=explorer.starrysea]）——已验证（两处弹窗）
- [x] 记录 Tab 详情弹窗同字段口径——已验证
- [x] 手动转账（无业务 note）不显示业务关联区块——已验证
- [x] TypeScript / ESLint 零报错——已验证

## 四、PRD 同步说明

V9.8 修订行；5.8 章记录行补「详情弹窗含业务关联（质押/解质押仓单关系）与 TxHash 区块浏览器跳转」。
