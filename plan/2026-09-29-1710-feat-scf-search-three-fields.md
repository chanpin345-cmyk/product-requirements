# SCF 质押信息/解质押信息页搜索扩展为三字段（V8.7 修订十五）

## 1. 变更概要

汇银 SCF 后台质押信息页与解质押信息页的「按仓单筛选」搜索框由两字段(仓单号/仓单名称)扩展为三字段:仓单号/质押单号(或解押单号)/商家名称。

- 变更类型:feat
- 影响范围:汇银 SCF 后台(/scf/pledges、/scf/redemptions)
- 需求来源:用户投喂——两页搜索框支持仓单号/质押单号/商家名称 3 种搜索

## 2. 需求详情

- **质押信息页(/scf/pledges)**:筛选条件由 `pledge.receiptNo/receiptName` 扩展为 `receiptNo/receiptName/pledge.id(质押单号,如 plg_seed_008)/receipt.ownerCompany(商家名称)` 四键模糊匹配
- **解质押信息页(/scf/redemptions)**:同口径扩展 `redemption.id(解押单号,如 rdm_seed_013)`
- placeholder 统一改「按仓单筛选:仓单号 / 质押单号 / 商家名称」
- 与状态胶囊筛选、排序逻辑正交组合,清空恢复全部——原有交互不变
- 校验规则变化:无
- 角色职责变化:无

## 3. 文件清单

| 文件 | 变更 |
| --- | --- |
| src/app/scf/pledges/page.tsx | filteredRecords 匹配键扩展(质押单号/商家名称);placeholder 更新 |
| src/app/scf/redemptions/page.tsx | filteredRecords 匹配键扩展(解押单号/商家名称);placeholder 更新 |
| public/prd/warehouse-tokenization-prd.md | 5.4 章质押/解质押两条目搜索口径同步 + V8.7 行追加同批修订(十五) |
| plan/2026-09-29-1710-feat-scf-search-three-fields.md | 本文件 |

## 4. 测试要点

- 质押信息页:搜「plg_seed_008」命中 1 条;「无锡仓商户」命中全部;「WHX-WHR-2026-119」命中 1 条;无匹配词 0 条;清空恢复
- 解质押信息页:搜「rdm_seed_013」命中 1 条;商家名/无匹配/清空同上
- 两页 placeholder 显示「按仓单筛选:仓单号 / 质押单号 / 商家名称」
- `pnpm ts-check` scf 页面无错误

## 5. PRD 同步说明

- 5.4 章质押记录列表/解质押记录列表两条目「按仓单筛选」口径更新
- 版本记录 V8.7 行追加「同批修订(十五)」
