# Plan 更新内容描述 — 仓单卡片「查看质押信息」快捷入口（V8.3）

## 一、变更概要

- **变更类型**：feat（展示形态重构）
- **影响范围**：发行方门户 · 汇银质押池页「我的质押」仓单卡片（单页组件，无数据层变更）
- **需求来源**：用户口头需求（2026-09-24）——在仓单卡片中做一个查看质押信息的快捷入口，点击看到借款本息表内容
- **概述**：「我的质押」每张仓单卡片原内联平铺借款本息表（V7.7 引入、V7.12 多笔折叠），占卡片高度大。V8.3 改为**快捷入口 + 弹窗**：已放款仓单显示一行紧凑入口（图标 + 笔数 + 总本金/总利息摘要），点击打开「质押信息」弹窗查看完整借款本息表（逐笔明细全展开 + 合计行）。

## 二、需求详情

### 业务说明

- **入口**：`getReceiptLoanTotals(state).loanCount > 0`（存在已放款质押）时，质押详情格扩展为六格（追加借款本金（合计）/借款利息（合计），数据同弹窗合计），其下显示入口按钮——TableProperties 图标（翡翠绿底）、文案「查看质押信息 · 借款本息（N 笔）」、右侧摘要「本金 X · 利息 Y」（tabular-nums）；无放款记录不显示。
- **弹窗**：标题「质押信息 · <仓单号>」；描述「该仓单全部借款（质押放款）本息明细——利息 = 借款本金 × 年化利率 × 借款周期 ÷ 365，汇银核定利率 · 全周期口径」；内容为 `LoanInterestTable` 组件（从卡片内联块抽取，弹窗内逐笔明细**默认全展开**，去 V7.12 折叠逻辑）：每笔已放款质押一行（质押单号/借款本金/年化利率/借款周期/放款时间/借款利息全周期，按放款时间倒序），每笔数据行**下附独立跨全列「质押商品」徽章行**（该笔锁仓品类与数量，商品多可自由换行不挤压数据列），底部合计行勾稽（`getReceiptLoanTotals`），脚注「本金、利息以汇银后台人工审核为准」；底部仅「关闭」。
- 卡片其余区块（质押四格、各类横幅、在押商品、历史入口）不变。

### 字段与校验

无新字段、无校验变化；数据全部来自既有 `pledgeHistory` 与汇总 helper（`getReceiptLoanTotals` / `getPledgeFullTermInterest` / `getPledgeAnnualRate` / `getPledgeLoanTermDays`）。

## 三、文件清单

| 文件 | 修改要点 |
|---|---|
| [src/app/issuer/warehouse/pledge-pool/page.tsx](../../src/app/issuer/warehouse/pledge-pool/page.tsx) | 抽取 `LoanInterestTable({ state })` 组件（L341 起，明细全展开）；卡片内联块替换为快捷入口按钮；新增 state `loanInfoReceiptId` 与 `loanInfoTarget` memo；新增质押信息 Dialog（sm:max-w-3xl）；import 补 `TableProperties`；删除不再使用的 `expandedLoanCards` state |
| [public/prd/warehouse-tokenization-prd.md](../../public/prd/warehouse-tokenization-prd.md) | 5.3.1「仓单信息-借款本息块」条目改为快捷入口 + 弹窗口径；版本历史追加 V8.3 行 |

## 四、测试要点

1. WHR-001（3 笔已放款）卡片显示入口「查看质押信息 · 借款本息（3 笔）本金 HKDAP 40,320 · 利息 HKDAP 686.62」→ 点击弹窗展示 3 笔逐笔明细（放款时间倒序）+ 合计行
2. WHR-020（审批中未放款）等无放款仓单不显示入口
3. 弹窗「关闭」/点击遮罩关闭均正常；卡片无借款表后明显更紧凑
4. 回归：解质押第 2 步质押单卡片、确认还款弹窗不受影响

## 五、PRD 同步说明

- PRD：`public/prd/warehouse-tokenization-prd.md`
- 版本号变化：追加 **V8.3**（2026-09-24）
- 口径变更点：5.3.1 借款本息由「卡片内联块（V7.12 多笔折叠）」改为「快捷入口 + 质押信息弹窗（明细全展开）」
