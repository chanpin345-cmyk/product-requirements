# V9.78 · 质押驳回重提锁仓——品类数量只读，仅补充材料/用款计划可改

## 变更概要

质押被驳回后商户「修改并重新提交」时，仓库**已按原品类锁仓**——重提弹窗中商品品类勾选与数量**只读**（保留原勾选与数量值），仅**其他补充材料**与**用款计划**可修改。

## 实现

`src/app/issuer/warehouse/pledge-pool/page.tsx`

- `ItemSelectionTable` 加 `lockedItemsMode` prop：复选框禁用（保留勾选态）、数量输入禁用（保留原值）
- 新增 `isResubmittingPledge` state：`reopenRejectedPledge`（驳回/锁仓失败重提入口）置 true；`openPledgeDialog` 重置 false
- 弹窗第 2 步：`lockedItemsMode={isResubmittingPledge}`；隐藏「← 重新选择质押单」与「模拟仓库锁仓失败」演示开关；提交按钮文案「确认重新提交质押审核」
- 驳回横幅提示改「仓库已锁仓——可补充材料、修改用款计划后重新提交（品类与数量不可改）」

数据层不动：`submitPledge` 驳回重提沿用 `existing.id` 与 `existing.lockedItems`（本次 UI 只读与数据行为天然一致）。

## 边界说明

「仓库锁仓失败」（lockStatus==='failed'）横幅按钮走同一 `reopenRejectedPledge` 入口——该场景货物已回「可质押」（数据层 pledgeStatus='available'），本可自由改品类；因共用入口也被锁定。如需区分，后续可按 `lockStatus==='failed'` 传 lockedItemsMode=false（本版未做，演示种子未受影响）。

## 浏览器验证（已验证）

- ✅ 审批被驳回卡 → 修改并重新提交：弹窗品类复选框禁用（保留勾选态）、数量输入禁用（保留 400/800 原值）、材料区可重传/补充材料可加、用款计划可改
- ✅ 提交按钮「确认重新提交质押审核」；「重新选择质押单」与模拟开关隐藏
- ✅ ts-check 92 = 基线零新增

## PRD 同步

版本历史 V9.77 行补修订五（V9.78 驳回重提锁仓）描述
