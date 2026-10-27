# V9.58 KYB 集成企业预授信申请 + 汇银双审批 + 授信额度硬约束

## 变更概要

用户 KYB 认证时同步完成企业预授信申请（财务资料必传 + 其他资料选传 + 期望额度选填），汇银后台双审批：运营专员初审核定额度 → 业务主管复核（可调整）→ finalLimit 生效；驳回后企业按意见修改重提（round 递增）。**授信额度硬约束质押审批**：无生效授信或核定超剩余额度拦截。

## 实现要点

- **新数据层 `warehouse-credit-application.ts`**（独立存储键+事件+signal，不运行时依赖 tokenization）：状态机 pending_first→pending_second→approved/rejected；creditLimit（初审建议）/finalLimit（复核生效）；canSecondApprove 强制换人；空库惰性播种已授信 2,000,000 演示种子
- **权限点 +3**：credit.first_approve/second_approve（运营专员/业务主管）/credit.reject（业务线两岗）
- **额度硬约束**：getCreditOccupiedAmount（活跃质押 approvedAmount 合计，partially_redeemed 保守全额）+ getRemainingCredit；firstApprovePledge 无授信/超限 return null + secondApprovePledge 防御校验 + 审批弹窗额度行/预检
- **KYB 弹窗四态**：未申请表单 / 审批中只读 / 已授信额度卡+折叠重申 / 驳回红卡+预填重提；handleSubmit 联动提交（mandatory 语义不动）
- **SCF /scf/credits 页**（新）：列表徽章四态+资料预览+双审留痕；初审弹窗（核定额度）/复核弹窗（可调额度）/驳回弹窗；菜单质押池管理节；dashboard 待办横幅（未做——credits 页内提示条已覆盖）
- **工作台授信状态卡四态** + 驳回深链 ?credit=1；pledges 审批弹窗授信额度行；消息样例 2 条；演示重置清授信键

## 文件清单

新建：`src/lib/warehouse-credit-application.ts`、`src/app/scf/credits/page.tsx`
修改：`scf-roles.ts`（+3 权限）、`warehouse-tokenization.ts`（占用/剩余+双门控）、`warehouse-issuer-profile-dialog.tsx`（授信四态）、`scf/layout.tsx`（菜单）、`issuer/warehouse/page.tsx`（状态卡+深链）、`scf/pledges/page.tsx`（额度行+预检）、`notification-center.tsx`（+2 样例）、`warehouse-demo-reset.ts`（+key）、PRD（V9.58+7.1.1 补 4 行+7.3+7.5+5.6.1）

## 测试要点（已浏览器验证）

- ✅ KYB 保存同步提交授信（round 2、pending_first、财务资料落库、toast「授信申请已提交待业务专员初审」）；证照缺失拦截正常
- ✅ 弹窗四态：种子已授信额度卡（生效/占用/剩余）→ 展开重申表单；mandatory 弹窗内授信区正常
- ✅ SCF 授信管理页：菜单可见、待初审徽章、运营专员见初审按钮/业务主管隐藏（V9.57 权限隔离生效）
- ✅ 初审落库（creditLimit 300000/pending_second）→ 业务主管复核**调整额度 500000** → approved+finalLimit 落库，toast 标注「主管已调整」
- ✅ **硬约束**：质押审批弹窗额度行「500,000/2,189,325/0」、提交拦截 toast「超出剩余授信额度 · 生效授信 USDC 500,000 · 在途占用 USDC 2,189,325」（截图留存）
- ✅ ts-check 92 = 基线零新增；lint 零新增

## PRD 同步说明

版本历史 V9.58；7.1.1 状态流转表补授信链 4 行；7.3 补授信审批段+硬约束口径；7.5 内控矩阵增授信行；5.6.1 菜单。
