# V9.84 · 八审核弹窗审核备注全链留痕

## 变更概要

用户需求：汇银四岗位（业务专员/运营主管/财务专员/财务主管——即运营专员/业务主管/财务专员/财务管理岗）在审核弹窗下方都要有审核备注输入框，通过后意见可被后续流程审核员查看。

## 实现

### 数据层 `src/lib/warehouse-tokenization.ts`
- PledgeRecord 补 `firstReviewNote`/`approvedNote`/`releaseConfirmNote`；RedemptionRecord 补 `settleConfirmNote`（既有 reviewNote/secondReviewNote/releaseReviewNote/settleReviewNote 沿用）
- firstApprovePledge / secondApprovePledge / confirmReleasePledge / confirmSettlement 四函数扩 note 入参并落库

### 质押链 `src/app/scf/pledges/page.tsx`
- 质押初审弹窗：Textarea 备注 → firstApprovePledge note
- 质押复核弹窗：Textarea 备注 → secondApprovePledge note；初审留痕行下展示「初审意见」（firstReviewNote）
- 放款初审：沿用既有「核验备注」Input（releaseReviewNote）
- 放款确认弹窗：Textarea 备注（仅确认视图）→ confirmReleasePledge note；展示「放款初审留痕」+ 新增「质押复核意见（业务主管）」卡（approvedNote）

### 解押链 `src/app/scf/redemptions/page.tsx`
- 核算初审/复核、回款初审沿用既有备注框
- 回款确认弹窗：Textarea 备注（确认视图）→ confirmSettlement note；展示「回款初审留痕」+ 新增「核算复核意见（业务主管）」卡（secondReviewNote）
- 回款初审（first 视图）与确认视图均展示「核算复核意见」卡

## 浏览器验证（已验证 · 102 全流程 + 121 解押链）

- ✅ 102 质押初审填备注 → 提交成功（toast 确认）
- ✅ 业务主管复核弹窗「初审意见」VISIBLE → 填复核备注 → 生效
- ✅ 102 入池 → 财务专员放款初审 → 财务主管放款确认弹窗「复核意见」VISIBLE → 填确认备注 → 放款成功（released: true）
- ✅ 数据落库核对：firstReviewNote/approvedNote/releaseConfirmNote 三条备注均在存档
- ✅ 121 解押链：核算初审填备注 → 复核弹窗「初审意见」VISIBLE → 填复核备注 → 数据落库（reviewNote/secondReviewNote）
- ✅ ts-check 92 = 基线零新增

## PRD 同步

版本表 V9.84 行（八弹窗备注 + 上下游可见性链）
