# V9.78 · 质押驳回重提锁仓 + 材料只读收口——品类数量只读，仅补充材料/用款计划可改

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

## 修订二（材料只读收口）

用户新口径：质押（**新发起与驳回重提一律**）不允许修改铸币五类材料——仅预览，仅可修改/添加补充材料与用款计划。

- `MintMaterialsUploadList` 恒 `readOnly`（去「重新上传」按钮），标题「质押申请材料（铸币材料快照 · 五类 · 仅预览）」
- 提示按是否已固化分句（V9.70 判据保留：已固化提示固化口径，未固化提示快照仅预览口径）
- 补充材料 `PledgeExtraMaterialsUploadList` 可改不变；用款计划可改不变
- 数据层 `submitPledge` 不动（快照仍随申请落库；页面 readOnly 后 materials 恒等于存档快照）

### 浏览器验证（已验证）

- ✅ 新发起质押弹窗第 2 步：五类材料仅预览（0 个「重新上传」），仅预览链接可点；补充材料「+ 添加」可用（1 个文件入口）；用款计划可改
- ✅ ts-check 92 = 基线零新增

### PRD 同步

版本历史 V9.77 行补修订二描述
