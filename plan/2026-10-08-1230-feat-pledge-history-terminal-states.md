# 质押/解押历史记录口径修订：覆盖流程全部已结束状态（V8.9）

- **日期**：2026-10-08
- **类型**：feat（业务口径修订）
- **范围**：发行方门户 · 汇银质押池历史记录页 + 卡片入口计数 + 演示种子
- **PRD 版本**：warehouse-tokenization-prd.md V8.9

## 一、变更概要

用户明确需求：历史记录页需展示质押、解质押流程中**所有已结束状态**的数据——质押申请被驳回、锁仓失败、已放款、解质押申请被驳回、已解押。排查发现原 V8.7 口径缺「解押驳回」一类，且卡片入口计数（全部记录数）与历史页条数（仅终态）不一致。本轮补齐缺口并对齐口径。

## 二、需求详情

**改动前口径缺口：**

| 问题 | 原状态 | 修订后 |
|---|---|---|
| 解押驳回不在历史页 | 筛选仅放行 `settled`，`rejected` 的解押记录被排除 | 补上 `rejected`——解押驳回也是已结束状态 |
| 入口计数与页内条数不符 | 入口数 `pledgeHistory + redemptionHistory` 全量（含进行中），页内仅终态 | 入口改用与历史页相同的终态筛选，两处严格一致 |

**历史页终态口径（修订后，5 类）：**

| 类型 | 终态 | 排除（进行中，由卡片横幅承载） |
|---|---|---|
| 质押 | 已放款（releasedHkdap > 0）、已驳回（rejected）、锁仓失败（lockStatus === 'failed'） | 审批中、待入池、待放款 |
| 解押 | 已解质押（settled）、审核被驳回（rejected） | 待核算审核、待还款、待确认回款 |

**配套修订：**

1. 驳回记录时间列：补「驳回 {rejectedAt}」格式（原显示申请时间）。
2. 驳回记录应还本息列：显示「审核驳回 · 未核定本息」（原误导性「待汇银业务管理员核算审核」——驳回时审核已发生）。
3. 演示种子：新增解押驳回记录 `rdm_seed_001g`（whr_001，驳回理由「解押占比超出当前可解押额度，请降低解押数量后重新提交」），whr_001 解押记录覆盖 cancelled/settled/pending_review/approved/repaid/rejected 全六态；演示数据版本 bump 19→20（旧存档自动重建）。

## 三、文件清单

| 文件 | 变更 |
|---|---|
| `src/app/issuer/warehouse/pledge-history/page.tsx` | 筛选逻辑补解押 `rejected`；副标题更新为 5 类终态口径 |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 历史入口计数改为终态筛选（settledPledges/settledRedemptions） |
| `src/components/issuer/pledge-history-entries.tsx` | 驳回记录时间列「驳回 {rejectedAt}」；应还本息列「审核驳回 · 未核定本息」 |
| `src/lib/warehouse-tokenization.ts` | 新增解押驳回种子 rdm_seed_001g；DEMO_DATA_VERSION 19→20 |
| `public/prd/warehouse-tokenization-prd.md` | V8.9 修订行；5.3.1 历史页口径与入口计数描述同步 |

## 四、测试要点

- [x] 历史页出现「审核被驳回 · 可修改重提」解押记录卡（驳回徽章/驳回时间/驳回理由/「审核驳回 · 未核定本息」）——已验证
- [x] 历史页 chips 计数：全部 28 · 质押 23 · 解押 5（含 1 条驳回）——已验证
- [x] whr_001 卡片入口「质押 / 解押历史（5 条）· 质押 3 · 解押 2」与跳转后「已按仓单筛选 · 5 条」严格一致——已验证
- [x] 进行中记录（pending_review/approved/repaid/cancelled）不出现在历史页——已验证（解押 2 条 = settled 1 + rejected 1）
- [x] TypeScript / ESLint 零报错——已验证

## 五、PRD 同步说明

`public/prd/warehouse-tokenization-prd.md`：

1. **新增 V8.9 修订行**：口径修订全记录。
2. **5.3.1 历史记录页**：筛选口径改为「质押、解质押流程中所有已结束状态（质押=已放款/已驳回/锁仓失败；解押=已解质押/审核被驳回；进行中由卡片横幅承载）」；入口计数标注与历史页同口径。
