# V9.79 · 四级逐级驳回（质押链 + 解押链）

## 变更概要

汇银端驳回改**四级逐级退回**：驳回不给商户，而是退职责链上一环重审；重审通过回到驳回你的那一级；只有最末环（运营专员/核算初审岗）驳回才终驳打回商户修改重提。**驳回理由必填**。

## 链路

```
质押链：财务管理岗（放款确认）→ 财务专员（放款初审）→ 业务主管（质押复核）→ 运营专员（质押初审）→ 商户
解押链：财务管理岗（回款确认）→ 财务专员（回款初审）→ 业务主管（核算复核）→ 运营专员（核算初审）→ 商户
```

- 财务管理岗驳 → 财务专员重审（approved 保留，放款初审/回款初审留痕清空）
- 财务专员驳 → 业务主管重审（approved 撤回→回复核态 / 回款初审清空→回 pending_second_review）
- 业务主管驳 → 运营专员重审（回初审态，初审留痕保留）
- 运营专员驳 → 商户终驳回（rejected；质押 V2.1 驳回即解锁）

## 实现

### 数据层 `src/lib/warehouse-tokenization.ts`
- `PledgeRecord`/`RedemptionRecord` 加 `rejectedToRole: 'fin_specialist' | 'ops_specialist' | 'biz_supervisor' | 'merchant'`（RedemptionRecord 补 `rejectedBy`）
- 新函数 `escalateRejectPledge` / `escalateRejectRedemption`：按当前待办阶段判定驳回对象，写驳回字段；空理由 return null
- 重审通过清驳回残留：`firstApprovePledge`/`secondApprovePledge`/`firstReviewRelease`/`firstReviewSettlement` 通过时 rejected* 字段清 undefined

### SCF 页面
- `pledges/page.tsx`：`handleReject` 改走 `escalateRejectPledge`；放款初审/确认弹窗加「驳回退回重审」按钮；驳回弹窗标题「驳回并退回重审」+ 对象提示（按阶段判定）+ 确认按钮空理由置灰；toast 显示退回对象
- `redemptions/page.tsx`：`handleReject` 改走 `escalateRejectRedemption`；回款初审/确认弹窗与核算复核弹窗加「驳回退回重审」按钮；同款对象提示

## 浏览器验证（已验证）

- ✅ 财务管理岗「确认放款」弹窗出现驳回按钮 → 弹窗提示「驳回后退回财务专员（放款初审）重审」→ 填理由驳回 → toast「退回 财务专员（放款初审）重审」
- ✅ 数据：approved 保留、releaseReviewedBy 清空、rejectedToRole=fin_specialist、rejectedBy=财务管理岗、理由落库
- ✅ 财务专员驳回 → toast「退回 业务主管（质押复核）重审」；数据 approvedAt 清除、rejectedToRole=biz_supervisor
- ✅ 业务主管「复核生效」按钮重现（复核待办）→ 复核通过 → 财务专员重新可见「放款初审」
- ✅ 驳回理由空时确认按钮置灰
- ✅ ts-check 92 = 基线零新增

## PRD 同步

版本历史补 V9.79 四级逐级驳回段
