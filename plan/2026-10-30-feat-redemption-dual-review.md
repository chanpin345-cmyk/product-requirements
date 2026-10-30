# V9.74 · 解押核算审核改双人复核

## 变更概要

解押核算审核由单人环节（运营专员）升级为**双人复核**——业务专员初审核定本息 → `pending_second_review` 中间态 → 业务主管复核确认（强制换人）→ 生效，与质押审批 / USDC 放款 / 确认回款三个双审环节同口径。

## 双审流程

1. **初审（运营专员）**：SCF 解质押信息页「核算审核」弹窗，标题「解押申请核算审核 · 业务专员初审核定」——核定本息合计 / 最晚还款日期（或驳回，驳回不受双审影响直接 rejected）
2. **中间态**：初审通过落 `approvalStatus: 'pending_second_review'`，徽章「核算初审通过 · 待业务主管复核」（琥珀），**不再直接生效**
3. **复核（业务主管，强制换人）**：初审提交后原地切复核阶段（标题「解押申请核算复核 · 业务主管确认生效」）——初审结果只读卡（核定本息 / 最晚还款 / 初审时间 / 初审备注留痕）+ 复核备注输入 → 「复核通过 · 按核定金额通知还款」
4. **生效**：复核通过落 `approved`，toast「核算复核通过 · 已通知用户确认还款」；发行方横幅由琥珀只读恢复「审核通过 · 待用户还款」（带确认还款入口）

## 实现

### 数据层 `src/lib/warehouse-tokenization.ts`
- `RedemptionRecord.approvalStatus` 加 `'pending_second_review'`
- 新增字段：`reviewedPosition`（初审岗位）+ `secondReviewedAt / secondReviewedBy / secondReviewedPosition / secondReviewNote`（复核四字段）
- `reviewRedemption` 初审分支：approved → 落 `pending_second_review` + `reviewedPosition`
- 新函数 `secondReviewRedemption`（门控 pending_second_review + `canSecondApprove` 同岗 return null，演示直进代岗豁免）、`isRedemptionAwaitingSecondReview`
- `getRedemptionStatusLabel` 加 pending_second_review 标签

### SCF 解质押信息页 `src/app/scf/redemptions/page.tsx`
- `reviewStage: 'first' | 'second'` 两阶段弹窗；初审提交后不关弹窗直接切复核阶段
- 初审结果只读卡 + 复核备注输入 + 双段标题/按钮文案
- statusBadge 加 pending_second_review 琥珀分支

### 发行方质押池页 `src/app/issuer/warehouse/pledge-pool/page.tsx`
- `secondReviewPendings` 琥珀只读横幅：「核算初审通过：核定本息 X · 最晚还款 Y · 待业务主管复核」（无还款入口）

## 浏览器验证（已验证）

- ✅ SCF 解质押页「待核算审核」卡 → 核算审核弹窗（first 阶段标题/按钮文案正确）
- ✅ 填核定金额提交 → toast「核算初审通过 · 待业务主管复核」→ 原地切 second 阶段弹窗（复核标题 + 初审结果只读卡 + 复核备注）
- ✅ 复核通过 → toast「核算复核通过 · 已通知用户确认还款」→ Badge「审核通过 · 待用户还款」
- ✅ 发行方琥珀横幅「核算初审通过 · 待业务主管复核」
- ✅ ts-check 92 = 基线零新增

## PRD 同步

`public/prd/warehouse-tokenization-prd.md`：7.5 双人复核矩阵加「解押核算审核（V9.74）」第四行 + 新增「解押核算双人复核」bullet、单人环节归属移除解押核算（余四项）、留痕可审计三环节→四环节；11.1 旅程 A 步骤 11 改两阶段描述；版本历史新增 V9.74 行
