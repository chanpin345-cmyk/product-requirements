# V9.65 财务对账单（已完结口径 + 按钮改名）

## 变更概要

对账单定位为**财务对账用途——仅展示已完结款项**：待审批、审批中、已驳回、锁仓失败、解押在途（待核算/待还款/待确认回款）等状态数据一律不展示。同时按钮由「质押对账单」改名「**财务对账单**」。

## 实现要点

- **质押明细**（`buildPledgeStatementTables` Sheet②）：由「全部历史」收敛为仅**已放款记录**（`releasedHkdap > 0`——借款已成立）
- **解押明细**（Sheet③）：由「全部记录」收敛为仅**已解质押终态**（`approvalStatus === 'settled'`——本息结清·货权释放）
- **仓单汇总**（Sheet①）「质押单数」列由 `state.pledgeHistory.length`（含驳回/在途）改为 `totals.loanCount`（`getReceiptLoanTotals` 已放款口径）——验证时发现与明细表不勾稽（33 vs 21），一并修正；借款本金/利息合计本就基于 getReceiptLoanTotals，天然一致
- **改名同步**：页面按钮 / 按钮 title / 弹窗标题 / Toast「财务对账单已下载」/ Excel 文件名 `财务对账单_YYYYMMDD_HHmmss.xlsx` / Sheet 标题行「财务对账单 — ×××」
- 合计行随明细行数自动收敛，无需单独改动

## 文件清单

- `src/lib/pledge-statement.ts`（两明细过滤 + 汇总质押单数口径 + 注释/文件名/标题）
- `src/components/warehouse/pledge-statement-preview.tsx`（注释 + 标题 + Toast 文案）
- `src/app/issuer/warehouse/pledge-pool/page.tsx`（按钮文案 + title + 注释）
- `public/prd/warehouse-tokenization-prd.md`（5.3.1 bullet 重写 + V9.65 版本行）

## 浏览器验证（已验证）

- ✅ 按钮显示「财务对账单」，弹窗标题同 + 范围徽章「全部 · 33 张仓单」
- ✅ 质押明细 21 行全部「已审批通过 · 已锁仓」（已放款记录）；待审批/已驳回/锁仓失败不出现在表中
- ✅ 解押明细 4 行全部「已解质押 · 货权已释放」终态
- ✅ 勾稽：仓单汇总质押单数合计 21 = 质押明细行数 21；借款本金合计 1,931,557.00 = 质押明细已放款本金合计；借款利息合计 40,324.87 = 全周期利息合计
- ✅ 修复后「本金=0 但质押单数>0」的行归零（原 11 行含在途/驳回记录的仓单计数混入）
- ✅ 解押明细合计（本金 138,600.00 / 利息 185.16 / 本息 138,785.16）正常渲染
- ✅ ts-check 92 = 合规分支基线零新增
