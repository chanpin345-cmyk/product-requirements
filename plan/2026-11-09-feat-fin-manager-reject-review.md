# V9.88 · 放款初审驳回升级财务主管复核

## 变更概要

用户需求：商户 RWA 代币入池后，财务专员驳回 → 财务主管收到驳回意见，查看质押单/RWA 代币/驳回意见——「同意驳回」= 释放代币给客户 + 驳回给业务主管重审；「拒绝驳回」= 填拒绝意见，退财务专员重审。

## 实现

### 数据层 `src/lib/warehouse-tokenization.ts`
- PledgeRecord：rejectedToRole 扩 `fin_manager_review`（待财务主管复核）/ `fin_specialist`（被拒退专员重审）；补 rejectReviewNote/rejectReviewedBy/rejectReviewedAt/rejectReviewApproved
- escalateRejectPledge：财务专员驳回分支改进入 fin_manager_review 态（代币冻结在池）
- 新增 approvePledgeFinSpecialistReject（同意：walletDeposit 释放代币+approved 撤回+入池记录清空+退业务主管）/ rejectPledgeFinSpecialistReject（拒绝：理由必填+退财务专员）
- 新增 isPledgeAwaitingReleaseFirstReviewOrReturned（被拒态计入待放款初审）

### SCF `src/app/scf/pledges/page.tsx`
- 新徽章：「放款初审驳回 · 待财务主管复核」（橙）、「驳回被拒 · 待放款初审重审」（橙）
- 卡片新增「复核驳回申请」按钮（财务管理岗）
- 复核弹窗三卡：质押单信息 / RWA 代币信息（入池代币/时间/TxHash）/ 财务专员驳回意见 + 复核意见输入
- 底部双按钮：同意驳回（意见可选）/ 拒绝驳回（意见必填置灰）
- toLabel 补 fin_manager_review 提示

## 浏览器验证（已验证 · 020/021 双分支实测）

- ✅ 020 全链（初审→复核→入池）→ 财务专员驳回 → toast「退回 财务管理岗（复核驳回申请）」
- ✅ 财务主管看到橙徽章 → 复核弹窗三卡齐全（质押单信息/RWA 代币信息含 TxHash/驳回意见）+ 双按钮
- ✅ 同意驳回：toast「代币已返还商户 · 退回业务主管重审」；数据核对 rtr=biz_supervisor/rva=true/approved 撤回/transferTxHash 清空；商户钱包 WHR020×1 入账 + 转账记录「驳回释放返还」
- ✅ 021 走财务主管驳回→财务专员再驳回→fin_manager_review → 复核弹窗驳回意见可见、未填理由时拒绝按钮置灰 → 填理由拒绝 → toast「代币不入池释放 · 财务专员重新核验」；数据核对 rtr=fin_specialist/rva=false/理由落库/代币保留在池
- ✅ ts-check 92 = 基线零新增

## PRD 同步

版本表 V9.88 行 + 7.5 质押驳回链升级描述
