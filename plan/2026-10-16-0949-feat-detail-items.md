# 交易详情业务关联补商品信息（V9.9）

- **日期**：2026-10-16
- **类型**：feat（详情弹窗增强 · V9.8 续）
- **范围**：`wallet-dashboard.tsx` + `wallet-records-panel.tsx`（WalletTransferDetailBody 两处）
- **PRD**：V9.9 修订行

## 一、变更概要

用户需求：交易详情弹窗中应包含该质押单/解质押单的商品信息。业务关联区块扩展——按交易类型展示对应商品明细 chips（放款 → 质押单 lockedItems 锁仓明细；还款/返还 → 解押申请 unlockedItems 解锁明细）。

## 二、改动明细

- 解析命中后提取 `bizItems`（pledgeHit.lockedItems / redemptionHit·returnHit.unlockedItems）
- 业务关联区块新增商品段：标题按业务类型区分（「质押商品（锁仓明细）」/「解押商品（解锁明细）」），chips 格式 `{itemName}（{batchNo}） × {quantity}{unit}`（与历史记录组件品类徽章口径一致）
- 两处详情弹窗（dashboard 资产详情 + records-panel 记录 Tab）同步，共享组件单一实现

## 三、测试要点

- [x] 放款记录详情显示「质押商品（锁仓明细）」+ 商品 chips（实测全棉四件套 ×200套 / 蚕丝被 ×100床）——已验证
- [x] TypeScript / ESLint 零报错——已验证

## 四、PRD 同步说明

V9.9 修订行；5.8 记录行业务关联描述补商品明细。
