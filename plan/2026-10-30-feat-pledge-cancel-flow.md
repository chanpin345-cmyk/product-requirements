# V9.71 · 撤销被驳回的质押申请 + 仓库解锁完成撤销

## 变更概要

质押申请被驳回后，用户可修改重新提交（现状保留），**也可撤销该笔申请**：撤销后提示「仓库正在解除货品锁仓中，请耐心等待」；仓库（WMS）收到解锁申请后上传解锁仓凭证，完成撤销——货权释放，可重新发起新质押。

## 实现

### ① 数据层（warehouse-tokenization.ts）
- `PledgeRecord.approvalStatus` 加 `'cancelled'`；新增字段 `cancelUnlockPending?/cancelUnlockVoucher?/cancelUnlockedAt?/cancelledAt?/cancelledBy?`
- **`cancelPledge(receiptId, pledgeId)`**：门控 rejected → cancelled + cancelUnlockPending: true；pledgeStatus 保持 'pledged'（货品仍锁仓）
- **`submitPledgeCancelUnlockVoucher(receiptId, pledgeId, voucher)`**：门控 cancelled && cancelUnlockPending → 落凭证/时间、pending: false、pledgeStatus: 'available'、state.pledge 清 undefined

### ② 发行方质押池
- 驳回横幅并列「撤销申请」按钮 → 确认弹窗（终止不可恢复 + 仓库解锁中提示 + 可先修改重提引导）→ cancelPledge
- 撤销中横幅（蓝 + Loader2）：「质押申请已撤销：仓库正在解除货品锁仓中，请耐心等待」
- 已撤销横幅（灰）：「仓库已解除货品锁仓（解锁凭证：xxx），可重新发起新质押」
- 筛选：撤销中归「质押进行中」、完成归「已完结」

### ③ WMS 解锁仓凭证页
- useWmsVoucherData 新增 pledgeCancelRows（cancelled && cancelUnlockPending）
- 「质押撤销解锁」红边区块：质押单/仓单号/商家/撤销时间/锁定商品 chips + 上传按钮
- handlePledgeCancelUnlockConfirm → submitPledgeCancelUnlockVoucher → toast

### ④ 标签与历史
- 历史卡片 Badge cancelled 分支（琥珀「仓库解锁中」/灰「货权已释放」）+ 撤销时间/驳回理由/解锁凭证展示
- 历史页筛选 cancelled 计入质押终态；SCF 徽章灰「已撤销」+ 展开行信息；对账单「已撤销」

## 浏览器验证（全流程已验证）

- ✅ SCF 驳回一笔 pending 质押 → 发行方驳回横幅出现「撤销申请」
- ✅ 撤销确认弹窗 → toast「质押申请已撤销 · 仓库正在解除货品锁仓中」→ 蓝横幅
- ✅ WMS 解锁页「质押撤销解锁」区块 → 上传凭证 → toast「质押撤销完成，货物回可质押」
- ✅ 发行方 whr_016 回「可质押 1 个」；历史页「已撤销 · 货权已释放」徽章 + 解锁凭证 WMS-UNLOCK-2026-0002
- ✅ whr_002 的 rejected 为历史记录（活跃 pledge 已是另一笔 approved）——横幅不显示，符合业务
- ✅ ts-check 92 = 基线零新增
