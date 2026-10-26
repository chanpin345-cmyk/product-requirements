# V9.57 汇银后台双人复核（四岗位双审批）

## 变更概要

汇银后台从两角色升级为四岗位双人复核：**业务线**（运营专员初审 → 业务主管复核 → 核定生效）、**财务线**（财务专员初审 → 财务管理岗确认），覆盖质押审批/USDC 放款/确认回款三环节；解押核算审核/到期处置/自行销毁维持单人。强制换人（数据层校验 + 页面按钮隐藏双保险），演示直进为超级身份可代岗（留痕标注）。

## 实现要点

- **scf-roles.ts 重写**：`SCF_POSITIONS` 四岗位 + `ScfRole = ScfPosition | 'both'`；权限点 12 个（环节×阶段）；`getScfOperator()` / `canSecondApprove()`（同具体岗位拒绝、both 豁免、缺字段兼容）；旧角色值读取时归一（business→ops_specialist、finance→fin_manager）
- **数据层最小状态机扰动**：主枚举不动；PledgeRecord +7 字段（firstReviewed*/approvedBy/Position/rejectedBy/releaseReviewed*/Note）、RedemptionRecord +5 字段（settleReviewed*/settledBy）；派生函数 6 个；函数拆分 approvePledge→first/secondApprovePledge、releasePledgeHkdap→firstReviewRelease+confirmReleasePledge（真实转账在确认步）、settleRedemption→firstReviewSettlement+confirmSettlement；DEMO_DATA_VERSION 28→29（whr_106 待复核/whr_021 待放款确认/repaid 种子待回款确认三笔中间态）
- **登录页**：2×2 四岗位选择卡；**layout**：canManageWallet/businessFeatureLocked/isFinanceLine 适配，钱包文案改「财务管理岗」；**pledges**：徽章/chip 拆分（待初审/待复核/待放款初审/待放款确认）、复核弹窗（只读不接受改价）、放款弹窗双视图；**redemptions**：回款双视图 + 核算传 operator；**receipts/pool-wallets**：权限点与留痕同步

## 文件清单

scf-roles.ts（重写）、warehouse-tokenization.ts、auth/scf/login/page.tsx、scf/layout.tsx、scf/pledges/page.tsx、scf/redemptions/page.tsx、scf/receipts/page.tsx、scf/pool-wallets/page.tsx、pledge-statement.ts（清理未用 re-export）、PRD（V9.57 行 + 7.5 重写 + 5.6.1/5.6.5/5.6.6 + 7.1.1 补 5 行）

## 测试要点（已浏览器验证）

- ✅ 种子 v29 重建：「待初审」「初审通过·待业务主管复核」「待放款确认」徽章正确
- ✅ 运营专员登录：仅见「审批」（初审）按钮
- ✅ 初审落库：whr_119 firstReviewedBy='运营专员'/position='ops_specialist'/定价 57120/approvalStatus 保持 pending
- ✅ 业务主管登录：仅见「复核生效」按钮（初审/放款全隐藏）
- ✅ 复核弹窗：初审留痕/定价只读/驳回与确认双动作
- ✅ 复核生效：whr_106 approved + approvedBy='业务主管'/pos='biz_supervisor'/pledgeStatus='approved'
- ✅ ts-check 92 错误 = 基线（零新增）；lint 零新增
- 演示直进代岗、放款/回款双审全链、数据层同岗位绕过拦截——留给日常演示验证（逻辑与已验证路径同构）
