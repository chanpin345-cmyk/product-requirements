# V9.66 财务对账单六项增强（对账优化建议 1-6）

## 变更概要

对账单优化建议 1-6 全量落地：解押关联质押单、导出期间、SCF 侧同口径对账、敞口维度+利息口径、逾期处置入账、还款凭证留痕。

## 六项实现

1. **解押关联质押单**：`RedemptionRecord.pledgeId` 新字段（解押第 2 步所选质押单）；`redeemPledge`/`resubmitRedemption` opts 加 `pledgeId`；解押明细表新增「关联质押单」列；解押历史记录头部仓单号旁显示「关联质押单 plg_…」；历史种子无关联显示 —/不显示
2. **导出期间**：`buildPledgeStatementTables(entries, now, dateRange?)` / `exportPledgeStatement` 第 4 参 `dateRange`；完结时间锚定（质押=放款时间、解押=settledAt）；弹窗顶部预设「全部历史/本月/上月」+ 自定义起止 + 期间徽章；Excel 信息行「导出期间」标注
3. **SCF 侧同口径**：`scf/pledges` 标题栏「财务对账单」按钮（FileText）+ `PledgeStatementPreviewDialog` 复用（同数据构建层）；`statementEntries` 跟随 SCF 搜索（仓单号/质押单号/商家名称）；导出人 = `getScfOperator().label`
4. **敞口+利息口径**：汇总 +借款状态（计息中/已结清/无借款）+在途借款余额+在途应计利息（`outstandingLoanOf`：活跃链最新已放款本金 − 部分解押已结清折算）；质押明细 +借款状态 +应计利息（`getPledgeAccruedInterest` 首次接入）、「全周期利息」更名「合同周期利息」
5. **逾期处置**：Sheet④「逾期处置明细」（`ownership === 'held_by_huiyin'`：处置时间/说明/已放款本金/货权归属 + 合计行）；`PledgeStatementResult.overdueCount`
6. **凭证留痕**：`RedemptionRecord.repayTxHash`（确认还款时自 `transferResult.account.transfers` 落库，取数移至 record 创建前）；解押明细 +还款 TxHash 列、质押明细 +放款 TxHash 列（`transferTxHash`）

## 文件清单

- `src/lib/pledge-statement.ts`（四表 + dateRange + 敞口函数 + 新列）
- `src/lib/warehouse-tokenization.ts`（pledgeId/repayTxHash 字段 + 落库）
- `src/components/warehouse/pledge-statement-preview.tsx`（期间控件 + dateRange 透传 + Toast）
- `src/app/issuer/warehouse/pledge-pool/page.tsx`（redeemPledge/resubmit 传 pledgeId）
- `src/app/scf/pledges/page.tsx`（SCF 侧按钮 + 弹窗 + statementEntries）
- `src/components/issuer/pledge-history-entries.tsx`（解押记录头关联质押单号）
- `public/prd/warehouse-tokenization-prd.md`（5.3.1 两 bullet + V9.66 行）

## 浏览器验证（已验证）

- ✅ 商户侧弹窗四表 Tab（仓单汇总 33 / 质押明细 21 / 解押明细 4 / 逾期处置明细 3）+ 期间控件
- ✅ 逾期处置表 3 笔（WHR-004/018/019，本金合计 52,640.00）
- ✅ 质押明细借款状态两种（计息中/已结清）、应计利息（在途借款如 80.16 < 合同周期 111.85）、放款 TxHash 列
- ✅ 汇总敞口：在途借款余额合计 1,687,929.00 / 在途应计利息 3,889.71；借款状态三种齐全
- ✅ 期间筛选「上月」：质押明细 33→3、解押明细 4→0，日期框 2026-09-01~09-30，期间徽章显示
- ✅ SCF 侧弹窗同口径（29 张仓单——SCF 不含待锁仓记录，与商户侧 33 差异为数据口径预期）、导出人 = 汇银操作岗
- ✅ 解押明细关联质押单/还款 TxHash 列渲染（历史种子为 —）
- ✅ ts-check 92 = 合规分支基线零新增
