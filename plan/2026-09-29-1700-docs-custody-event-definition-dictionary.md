# PRD 5.7 章新增事件定义字典（V8.7 修订十四）

## 1. 变更概要

PRD 5.7 章新增「事件定义字典」条目,把托管事件的数据口径(类型枚举/字段字典/执行状态三态/展示落库分层)从代码成文到需求文档,补齐定义层。纯文档改动,无原型变更。

- 变更类型:docs
- 影响范围:PRD 文档(warehouse-tokenization-prd.md 5.7 章)
- 需求来源:用户提问「PRD 是否细化到定义层」核查后的补齐指令

## 2. 需求详情

- **事件类型枚举**:6 类(mint/pledge_in/redeem_release/overdue_transfer/burn_issuer/burn_huiyin)含中文标签与徽章配色;筛选 chips 7 个(6 类+全部),两个销毁独立 chip
- **事件字段字典**:CustodyEvent 18 字段逐项标注名称、取值来源(仓单登记/铸造交付/指令执行)、可选性
- **链上执行状态三态**:done/executing/failed 徽章样式、失败原因展示、重试演示流程、演示种子口径
- **展示/落库分层**:refId/sourcePortal/confirmedBy/operator 落库不外显;方向 from/to 文字格式与 A/B/C/外部地址角色翻译
- 校验规则变化:无
- 角色职责变化:无

## 3. 文件清单

| 文件 | 变更 |
| --- | --- |
| public/prd/warehouse-tokenization-prd.md | 5.7 章「事件推导口径」后新增「事件定义字典」条目;V8.7 行追加同批修订(十四) |
| plan/2026-09-29-1700-docs-custody-event-definition-dictionary.md | 本文件 |

## 4. 测试要点

- PRD 5.7 章事件定义字典与 custody-ledger.ts 代码口径一致(6 类枚举、18 字段、三态)
- 无原型页面改动,无需回归

## 5. PRD 同步说明

- 本轮即 PRD 自身补齐:5.7 章事件定义字典 + V8.7 行修订(十四)
- 原型无改动(定义与代码一致,仅文档成文)
