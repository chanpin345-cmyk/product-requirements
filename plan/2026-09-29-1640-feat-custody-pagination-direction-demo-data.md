# 托管门户方向列 from/to + 表格分页 + Token 合约/链演示数据（V8.7 修订十三）

## 1. 变更概要

托管总览方向列改「from X to Y」文字格式；托管门户两个表格接入每页 50 条的分页；Token 合约/链列演示数据补齐（演示数据版本 bump + 托管事件表联动重建）。

- 变更类型：feat
- 影响范围：托管门户（/custody 总览、/custody/holdings）、共享数据层（warehouse-tokenization.ts、custody-ledger.ts）
- 需求来源：用户投喂——① 方向列改 from * to * 不用箭头；② 托管系统表单都加分页（每页 50）；③ Token 合约/链两列数据为空,补演示数据

## 2. 需求详情

- **方向列格式**：总览事件流水「方向」列由「← 角色 / → 角色」两行箭头格式改「from {角色} to {角色}」单行文字格式（仅转出或仅转入的事件显示单侧 from/to）
- **分页**：总览事件流水与持仓明细两表接入共享 DataPagination 组件（每页 50 条）；页码在筛选变化超界时渲染时自动收敛；持仓页切换 A/B/C Tab 时重置回第 1 页
- **Token 合约/链演示数据**：根因是浏览器 localStorage 中的演示数据与 append-only 托管事件表早于 contractAddress/chain 字段加入——演示数据版本 18→19 强制种子重建，托管事件表新增 LEDGER_VERSION_KEY 版本联动守卫（版本不匹配时清空重推导落库）
- 校验规则变化：托管事件表读取时增加版本比对守卫
- 角色职责变化：无

## 3. 文件清单

| 文件 | 变更 |
| --- | --- |
| src/app/custody/page.tsx | 方向列 from/to 格式；分页状态/PAGE_SIZE/页码收敛/DataPagination |
| src/app/custody/holdings/page.tsx | 分页接入（状态/切片/DataPagination/切 Tab 重置页码） |
| src/lib/warehouse-tokenization.ts | DEMO_DATA_VERSION 18→19 并导出 |
| src/lib/custody-ledger.ts | LEDGER_VERSION_KEY 版本联动守卫；导入 DEMO_DATA_VERSION |
| public/prd/warehouse-tokenization-prd.md | 5.7 章代币总览条目与原型入口同步 + V8.7 行追加同批修订（十三） |
| plan/2026-09-29-1640-feat-custody-pagination-direction-demo-data.md | 本文件 |

## 4. 测试要点

- 方向列显示「from 商家共用地址（A） to 质押池接收（B）」格式，无箭头
- 总览分页：「显示 1-50 条，共 64 条」+ 2 个页码；翻到第 2 页显示 51-64 条共 14 行
- 持仓页分页组件接入（各 Tab 当前 ≤50 行自动隐藏，数据增长后出现）
- Token 合约/链列全部有值（0x 地址截断展示 + starrysea）
- `pnpm ts-check` custody 相关无错误

## 5. PRD 同步说明

- 5.7 章代币总览条目、原型入口行已同步
- 版本记录 V8.7 行追加「同批修订（十三）」
