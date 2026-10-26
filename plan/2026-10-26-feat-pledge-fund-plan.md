# V9.52 质押申请新增「用款计划」（期望用款日期 + 金额需求）

## 变更概要

商户申请质押时需填写该仓单的**用款计划**（单笔：期望用款日期 + 金额需求），随申请提交供汇银业务管理员人工核定金额与借款周期参考。产品决策（已确认）：单笔计划、期望用款日形态。

## 需求详情

- **发行方**：质押弹窗第 2 步「品类 → 材料 → **用款计划** → 钱包」动线新增必填区——期望用款日期（date 选择器，默认 +7 天）+ 金额需求（USDC，预填系统核定参考金额 = 仓单价值 × 占比 × 质押率，与 submitPledge 内 referenceAmount 同公式，可修改）；两项必填（金额 > 0），页面校验 + 数据层兜底
- **数据层**：`PledgeRecord` 新增 `requestedFundDate`/`requestedFundAmount` 可选字段；`submitPledge` opts 新增 `fundPlan` 入参，缺省沿用上一轮（驳回重提页面预填 `rec.requestedFundDate/Amount` 可修改）；非法/缺失返回 null
- **SCF**：审批弹窗「用户申请时提交的信息」琥珀块新增「用款计划（期望用款日期 / 金额需求）」行，与稳定币收款地址并列；老记录显示「—」
- **兼容**：纯可选字段，演示种子不补、不 bump DEMO_DATA_VERSION（老记录审批弹窗显示「—」，无迁移风险）

## 文件清单

- `src/lib/warehouse-tokenization.ts`：PledgeRecord 2 字段 + submitPledge fundPlan 入参与兜底校验
- `src/app/issuer/warehouse/pledge-pool/page.tsx`：fundDate/fundAmount state + 必填校验 + 提交入参 + step2 表单 JSX + openPledgeDialog/goPledgeStep2/reopenRejectedPledge 预填 + `referenceAmountOf` 辅助
- `src/app/scf/pledges/page.tsx`：审批弹窗琥珀块用款计划行
- `public/prd/warehouse-tokenization-prd.md`：5.3.2 字段表/提交后说明、5.6.5 审批操作段、7.3 审批规则、11.1 旅程 A 第 6 步 + 版本历史 V9.52

## 测试要点（已浏览器验证）

- ✅ step2 表单：默认日期 +7 天（2026-11-02）、金额预填 252000（whr_104 核定参考）
- ✅ 修改金额 200000 提交 → 数据层 `requestedFundDate=2026-11-02`、`requestedFundAmount=200000` 落库
- ✅ WMS 锁仓 → SCF 审批弹窗琥珀块显示「用款计划（期望用款日期 / 金额需求）2026-11-02 / USDC 200,000」
- ✅ ts-check / lint 触达文件零错误

## PRD 同步说明

原型与 PRD 已同步，版本历史推进至 V9.52。

---

## 追加调整（V9.52 补充）：SCF 三弹窗加宽

用户验证时反馈质押审批 / 解押核算审核弹窗内容偏挤（材料文件名被截断）：

- `scf/pledges/page.tsx` 审批弹窗：`sm:max-w-2xl` → `sm:max-w-4xl`
- `scf/redemptions/page.tsx` 核算审核 + 确认回款两弹窗：`sm:max-w-3xl max-w-2xl` → `sm:max-w-4xl`（对齐 V5.0 全线弹窗加宽口径）

已验证：审批弹窗 896px、核算审核弹窗 896px，材料文件名完整显示。
