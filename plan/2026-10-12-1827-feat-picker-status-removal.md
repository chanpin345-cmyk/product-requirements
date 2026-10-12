# 质押/解押弹窗第 1 步仓单行去掉状态文案（V8.12）

- **日期**：2026-10-12
- **类型**：feat（UI 收敛 · 延续去说明化原则）
- **范围**：发行方门户 · 汇银质押池「仓单质押借款」与「仓单解押赎回」弹窗第 1 步
- **PRD 版本**：warehouse-tokenization-prd.md V8.12

## 一、变更概要

用户需求：去掉弹窗中仓单行尾的状态文案（可质押 / 部分解质押 / 已解质押（赎回）/ 已再次质押 / 部分解押等）。这些状态语义已由列表筛选 chips 与空态文案承载，弹窗选择器只保留业务事实（仓单号 / 仓单价值 / 品类数），选中后第 2/3 步仍完整展示质押状态链。

## 二、需求详情

**改动前**（ReceiptPicker 行描述）：
`仓单价值 HKDAP 6,000 · 2 个品类（含效期） · 可质押`

**改动后**：
`仓单价值 HKDAP 6,000 · 2 个品类（含效期）`

**技术改动：**

1. `ReceiptPicker` 组件删除 `extraInfo` prop（类型与渲染拼接 `· ${extraInfo(...)}` 一并移除）
2. 质押第 1 步、解押第 1 步两处调用删除 `extraInfo={({ state }) => PLEDGE_STATUS_LABELS[state.pledgeStatus]}`
3. 组件 `entries.map(({ receipt, state }))` 解构去掉未使用的 `state`
4. `PLEDGE_STATUS_LABELS` import 保留——卡片徽章（302 行）仍在使用

## 三、文件清单

| 文件 | 变更 |
|---|---|
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | ReceiptPicker 删 extraInfo prop 与渲染拼接；两处调用删传参；map 解构清理 |
| `public/prd/warehouse-tokenization-prd.md` | V8.12 修订行；5.3.2/5.3.3 第 1 步字段清单同步 |

## 四、测试要点

- [x] 质押弹窗第 1 步：仓单行仅显示仓单价值 + 品类数，无「· 可质押」等状态后缀——已验证
- [x] 解押弹窗第 1 步：同样无状态后缀——已验证
- [x] TypeScript / ESLint 零报错——已验证
- [x] 卡片徽章（我的质押列表）状态展示不受影响——PLEDGE_STATUS_LABELS 仍用于卡片

## 五、PRD 同步说明

`public/prd/warehouse-tokenization-prd.md`：新增 V8.12 修订行；5.3.2 质押第 1 步「含仓单价值、品类数、当前状态」改为「含仓单价值、品类数（V8.12 起不展示仓单状态）」；5.3.3 解押第 1 步「含仓单号 / 仓单价值 / 品类数 / 质押状态徽章」改为「含仓单号 / 仓单价值 / 品类数（V8.12 起不展示质押状态徽章）」。
