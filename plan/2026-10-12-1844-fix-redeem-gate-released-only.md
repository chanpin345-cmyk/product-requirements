# 解押准入口径收紧为「仅已放款」（V8.13）

- **日期**：2026-10-12
- **类型**：fix（业务口径修正）
- **范围**：发行方门户 · 「仓单解押赎回」弹窗第 1/2 步候选集
- **PRD**：V8.13 修订行 + 5.3.3 第 1 步口径

## 一、变更概要

用户指出：还没有质押成功（商户还没收到放款、还在质押流程中）的数据不应出现在解质押数据中。修正前解押选择器允许「质押中 · 审批中 · 已放款 HKDAP 0」的质押单进入候选（误导性），本轮收紧为准入条件：**仅已放款的质押可解押**。

## 二、口径依据

解质押（赎回）的业务前提是**贷款已成立**——商户已收到 HKDAP 放款、贷款开始计息，才有「还本息 → 释放代币 → 解锁仓库」的赎回链路。质押流程中（审批中 / 待代币入池 / 待放款）的质押单不满足此前提：

| 质押状态 | 修正前 | 修正后 |
|---|---|---|
| 已放款（计息中，releasedHkdap > 0） | 可解押 | 可解押 ✓ |
| 质押审批中（pledged） | 可解押 ✗（误导） | 不可 |
| 已审批待入池（approved） | 可解押 ✗ | 不可 |
| 已入池待放款（transferred） | 可解押 ✗ | 不可 |

## 三、技术改动

1. `redeemable`：`['pledged', 'accruing'].includes(state.pledgeStatus)` → `state.pledgeStatus === 'accruing' && (state.pledge?.releasedHkdap ?? 0) > 0`
2. `redeemablePledges`：`filter(({ state }) => state.pledge)` → `filter(({ state }) => (state.pledge?.releasedHkdap ?? 0) > 0)`（第 2 步防御性复检放款字段）
3. 解押入口计数 chips「可解押 N 张」随筛选同步收紧

## 四、文件清单

| 文件 | 变更 |
|---|---|
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | redeemable / redeemablePledges 双层过滤收紧 |
| `public/prd/warehouse-tokenization-prd.md` | V8.13 修订行；5.3.3 第 1 步口径修订 |

## 五、测试要点

- [x] 解押第 1 步仅显示已放款仓单（whr_118），审批中 whr_020/021 不再出现——已验证
- [x] 第 2 步不再出现「质押中 · 审批中 · 已放款 HKDAP 0」候选——已验证
- [x] TypeScript / ESLint 零报错——已验证

## 六、PRD 同步说明

5.3.3 第 1 步口径由「在押（审批中/计息中）」修订为「已放款（计息中）」，注明 V8.13 收紧依据；V8.13 修订行记录双层过滤改动。
