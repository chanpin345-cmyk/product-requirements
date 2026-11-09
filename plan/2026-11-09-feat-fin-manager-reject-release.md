# V9.89 · 财务主管驳回直接释放代币

## 变更概要

用户需求②：只要财务主管驳回/允许驳回的商户质押流程，都直接释放 RWA 代币给客户，同时驳回给业务主管重新审核。（需求①已在 V9.88 完成）

## 实现

### `src/lib/warehouse-tokenization.ts`
- escalateRejectPledge 财务主管分支（isPledgeAwaitingReleaseConfirm）：驳回时 walletDeposit 释放代币 + approved/入池记录清空 + rejectedToRole='biz_supervisor'

### `src/app/scf/pledges/page.tsx`
- rejectToHint：「驳回将释放 RWA 代币给商户，并退回业务主管（质押复核）重审」
- toast 补「质押池 RWA 代币已释放给商户」

## 浏览器验证（已验证 · 106 实测）

- ✅ 106 全链到待放款确认 → 财务主管驳回弹窗 hint=HINT-OK
- ✅ 驳回后 toast 含「质押池 RWA 代币已释放给商户」+ 退业务主管重审
- ✅ 数据核对 rtr=biz_supervisor、approved 撤回、transferTxHash 清空；商户钱包转账记录「驳回释放返还 · WHX-WHR-2026-106」
- ✅ ts-check 92 = 基线零新增

## PRD 同步

版本表 V9.89 行 + 7.5 驳回链升级
