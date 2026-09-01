# 2026-09-01 解质押流程重构：申请 → 汇银核算审核 → 确认还款 → 人工确认回款（V4.0）

## 一、变更概要

解质押（赎回）流程由「链上转账自动核付」（V1.3：用户签名转账 → 合约核对到账自动解押）重构为四步人工审核流：

1. **用户提交解质押申请**：选仓单/品类/数量 + 新增「期望还款日期」字段 → 提交即落申请单，状态「待汇银核算审核」，系统预估本息仅供参考。
2. **汇银管理员核算审核**（SCF「解质押信息」页）：人工核定应还本金/利息/**本息合计金额**与**最晚还款日期**（可调整、不自动采信预估，附审核备注），或填写理由驳回（发行方可修改重新提交重走审核）。
3. **用户确认还款**：发行方在仓单卡片「查看审核结果 · 确认还款」——弹窗展示核定本息/最晚还款日期/审核备注/申请明细，确认后钱包签名按核定金额将本息 HKDAP 转入质押池（TxHash + 来源钱包记录）。
4. **汇银人工确认回款**：核对到账金额、还款 TxHash 与来源钱包地址（与质押登记地址一致性人工核对）无误后确认 → 释放被质押的仓单 RWA 代币转账回用户钱包（TxHash）+ 同步通知仓库系统解锁对应品类（双指令保留失败重试演示）。

## 二、需求详情

- 状态机：`RedemptionRecord.approvalStatus` 扩为六态 `pending_review / approved / rejected / repaid / settled / cancelled`；新增字段 `requestedRepayDate`（期望还款日期）、`reviewedAt / reviewedBy`（审核人/时间）、`approvedPrincipal / approvedInterest / approvedTotalAmount`（核定三项）、`latestRepayDate`（最晚还款日期）、`reviewNote`（审核备注）、`rejectReason / rejectedAt`（驳回）。
- 新增数据层函数：`reviewRedemption`（核算审核通过/驳回）、`confirmRedemptionRepayment`（用户确认还款）、`resubmitRedemption`（驳回后修改重提，复用记录 id 重置审核链）；`redeemPledge` 语义改为「提交申请」；`settleRedemption` 语义改为「汇银人工确认回款后释放代币 + 通知仓库解锁」；新增 `getRedemptionDueAmounts` 口径函数（有核定用核定值，否则用预估）。
- 解押状态链从 4 格扩为 6 格：① 提交解押申请 → ② 汇银核算审核 → ③ 还款本息 → ④ 回款确认 → ⑤ 代币释放 → ⑥ 仓库解锁（⑤⑥ 跟随双指令状态，failed 红色可重试）。
- 发行方在途申请（待审核/待还款/待确认回款）期间仓单不可重复发起解质押；驳回态锁仓保留（质押仍有效），重提重走审核。
- 数据版本迁移：旧版 localStorage 数据（审核后状态缺 `reviewedAt`）自动重置为演示种子；演示种子全部按新流程补齐审核链字段（whr_002 保留「已还款待确认回款」中间态供「确认回款」演示）。

## 三、文件清单

| 文件 | 变更 |
|---|---|
| `src/lib/warehouse-tokenization.ts` | RedemptionRecord 六态与审核字段、redeemPledge/reviewRedemption/confirmRedemptionRepayment/resubmitRedemption/settleRedemption、getRedemptionDueAmounts、isLegacy 迁移判据（审核后状态必有 reviewedAt）、种子数据补审核链 |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 解质押弹窗三步改两步（第 2 步加期望还款日期字段，去钱包签名步）；卡片四类在途横幅（待审核/待还款含「查看审核结果 · 确认还款」按钮/待确认回款/驳回重提）；还款确认弹窗（核定本息 + 最晚日期 + 明细 + 钱包签名）；解押状态链 6 格；入口按钮文案 |
| `src/app/scf/redemptions/page.tsx` | 整页改版为「核算审核 + 确认回款」双操作台：待办提示条、8 组状态筛选、核算审核弹窗（核定三项勾稽校验 + 最晚日期 + 备注 + 驳回理由弹窗）、确认回款弹窗（金额/TxHash/来源地址核对）、展开区三段信息（申请·审核·还款 / 链上回款·代币释放 / 双指令） |
| `src/app/scf/dashboard/page.tsx` | 解质押信息块描述、最新动态文案（申请 + 核定口径） |
| `src/components/common/notification-center.tsx` | 发行方「审核通过请确认还款」、SCF「待核算审核」「回款待人工确认」消息 |
| `src/components/common/notification-center-page.tsx` | 同上（消息中心全页版） |
| `src/lib/prd-docs.ts` | 旅程 A/B 泳道图节点（提交申请/核算审核/确认还款/确认回款）、质押链状态机节点描述 |
| `public/prd/warehouse-tokenization-prd.md` | V4.0 版本记录、5.3.1/5.3.3/5.6.5 章节重写、7.1.1 状态流转表扩 6 行、演示路径 10-14 步、旅程摘要与演示种子表 |

## 四、测试要点

1. **主流程**：发行方发起解质押（选品类 + 期望还款日期）→ SCF 核算审核（调整核定金额 + 最晚日期 + 备注）→ 发行方「查看审核结果 · 确认还款」（钱包签名）→ SCF「确认回款」→ 仓单状态「已解质押/部分解质押」、双指令 done、代币返还 TxHash 生成。✅ 已在预览环境全链路验证通过。
2. **驳回路径**：SCF 驳回（填理由）→ 发行方卡片驳回横幅 →「修改并重新提交」（预填原品类/日期）→ 重走审核。✅ 已验证。
3. **口径**：申请阶段显示「预估本息（待汇银核算）」；审核通过后显示「核定应还本息（汇银核算）」；`getRedemptionDueAmounts` 有核定用核定、无核定用预估。
4. **在途互斥**：待审核/待还款/待确认回款期间该仓单不出现在「发起解质押」可选列表。
5. **数据迁移**：旧版 localStorage（审核后状态缺 reviewedAt）自动重置种子；新流程数据（含 reviewedAt）刷新后不丢。
6. **勾稽校验**：SCF 核算审核弹窗本金+利息 ≠ 合计时阻止提交。
7. 双指令失败重试演示（SCF 展开区「模拟失败」）在 settled 记录上仍可用。

## 五、PRD 同步说明

- `public/prd/warehouse-tokenization-prd.md`：V4.0 版本记录（完整变更说明）、5.3.1 页面结构（两步弹窗 + 四类在途横幅 + 6 格状态链）、5.3.3 解质押章节整体重写为四步人工审核流（含字段表与校验规则）、5.6.5 SCF 解质押信息页（双操作台 + 8 组筛选）、7.1.1 状态流转表新增解押链 6 行、演示路径步骤 10-14、旅程 A/B 摘要、演示种子表口径。
- `src/lib/prd-docs.ts`（嵌入式 PRD 页数据）：旅程 A 泳道图解押三节点改为「提交解押申请 / 汇银核算审核 / 确认还款 / 确认回款」；旅程 B 节点同步；质押链状态机「已解押」节点描述更新。
- 消息中心两处（弹窗版 + 全页版）文案与 PRD 5.3/5.6 消息联动章节一致。
