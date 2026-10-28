# V9.67 仓单商品全站展示剩余效期

## 变更概要

仓单系统所有含商品明细的位置统一增加「剩余效期」字段（列或 chip 尾段），按到期日与今日的自然日差以**天数**展示。

## 口径（含用户两轮修订）

- 计算：到期日当天仍有效（expiryMs + 1 天边界），自然日差向下取整；已过期 → 0 显示「已过期」；无到期日 → —
- 展示格式：**`n 天`**（修订一：去掉 ≥90 天折算月；修订二：去掉「剩余」前缀——列头「剩余效期」已表达语义）
- 颜色：已过期红 / <90 天琥珀 / 其余灰
- 时间锚点：各页面 `useState(() => Date.now())` 挂载快照防 hydration 不一致

## 数据层

`src/lib/warehouse-tokenization.ts` 新增：
- `getItemRemainingShelfDays(expiryDate?, nowMs?)`：天数计算（null 安全）
- `formatRemainingShelfDays(expiryDate?, nowMs?)`：统一标签（`n 天`/已过期/—）

## 接入展示点（12 处）

| 页面/组件 | 位置 |
|---|---|
| 发行方工作台 warehouse/page | 仓单明细表 |
| 质押池 pledge-pool | 质押弹窗品类表（ItemSelectionTable，组件级 shelfNowTs）+ 解押申请明细表 |
| SCF 质押信息 pledges | 卡片展开锁仓明细表 + 审批弹窗锁仓小表 |
| SCF 仓单资产 receipts | 在押商品明细表 + 仓单明细表 |
| SCF 解质押信息 redemptions | 三张解锁明细表 |
| WMS voucher-workspace | 锁仓/解锁凭证商品 chips（尾段追加） |
| 钱包 transfer-detail-sections | 转账详情关联仓单商品明细表 |
| 历史 pledge-history-entries | 质押/解押商品 chips（尾段追加） |

## 验证（已浏览器验证）

- ✅ 质押弹窗品类表：剩余效期 1341 天（新格式 `n 天`）
- ✅ SCF 质押信息锁仓明细表：1676 天，表头「剩余效期」列渲染
- ✅ ts-check 92 = 合规分支基线零新增
- PRD 5.3.1 新增 bullet + V9.67 版本行
