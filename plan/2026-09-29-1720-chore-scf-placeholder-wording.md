# SCF 两页搜索框 placeholder 文案收敛（V8.7 修订十五补）

## 1. 变更概要

汇银 SCF 质押信息/解质押信息两页搜索框 placeholder 由「按仓单筛选：仓单号 / 质押单号 / 商家名称」改为「仓单号/质押单号/商家名称」（按用户口径去掉前缀）。纯文案改动,搜索逻辑不变。

- 变更类型:chore
- 影响范围:汇银 SCF 后台(/scf/pledges、/scf/redemptions)
- 需求来源:用户投喂——placeholder 内容改为「仓单号/质押单号/商家名称」

## 2. 需求详情

- placeholder 文案:两页统一为「仓单号/质押单号/商家名称」
- 搜索三字段匹配逻辑不变(修订十五)
- 校验规则变化:无
- 角色职责变化:无

## 3. 文件清单

| 文件 | 变更 |
| --- | --- |
| src/app/scf/pledges/page.tsx | placeholder 文案更新 |
| src/app/scf/redemptions/page.tsx | placeholder 文案更新 |
| public/prd/warehouse-tokenization-prd.md | V8.7 行修订十五追加 placeholder 口径补记 |
| plan/2026-09-29-1720-chore-scf-placeholder-wording.md | 本文件 |

## 4. 测试要点

- 两页搜索框 placeholder 显示「仓单号/质押单号/商家名称」
- 三字段搜索功能不变

## 5. PRD 同步说明

- 版本记录 V8.7 行修订十五追加 placeholder 口径补记
