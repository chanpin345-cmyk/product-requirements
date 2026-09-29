# 托管总览移除 CSV 导出按钮 + 执行方列固定文案（V8.7 修订十）

## 1. 变更概要

托管门户代币总览页（/custody）事件流水区移除「导出当前结果（CSV）」按钮及配套导出函数；「TxHash / 执行方」列的执行方行不再拼接展示 operator 明细/来源门户/发起人，固定展示「RWA 托管系统」。

- 变更类型：refactor
- 影响范围：托管门户（/custody 总览）
- 需求来源：用户投喂——① 去掉导出按钮；② 表单中执行方只保留「RWA 托管系统」文案

## 2. 需求详情

- **导出按钮移除**：事件流水卡片头部「导出当前结果（CSV）」按钮整体删除，连带仅导出使用的 `exportEventsCsv` 函数、`Download` 图标导入、`getMerchantSharedAddress`/`getPledgePoolConfig` 导入（仅导出的地址角色翻译使用）；头部包裹按钮的 flex 容器一并移除
- **执行方固定文案**：流水行执行方行由 `{e.operator || 'RWA 托管系统'}{e.sourcePortal ? ` · ${e.sourcePortal}` : ''}{e.confirmedBy ? ` · 发起人 ${e.confirmedBy}` : ''}` 改为固定文案「RWA 托管系统」
- **数据层不变**：`operator`/`sourcePortal`/`confirmedBy` 字段继续落库（四个门户指令执行点写入链路不受影响），仅托管总览展示口径收敛；管理后台审计日志等其余展示出口不受影响
- 校验规则变化：无
- 角色职责变化：无

## 3. 文件清单

| 文件 | 变更 |
| --- | --- |
| src/app/custody/page.tsx | 删除导出按钮块与 exportEventsCsv 函数；执行方行固定「RWA 托管系统」；清理 Download/地址配置相关导入 |
| public/prd/warehouse-tokenization-prd.md | 5.7 章代币总览/商家代币台账口径同步（导出能力下线、执行方固定文案）+ V8.7 行追加同批修订（十） |
| plan/2026-09-29-1600-refactor-custody-remove-csv-export.md | 本文件 |

## 4. 测试要点

- /custody 总览：事件流水区无「导出当前结果（CSV）」按钮，头部直接为搜索框
- 流水行「TxHash / 执行方」列执行方行仅显示「RWA 托管系统」，无「· 来源门户」「· 发起人」等拼接文字
- 控制台无 Download is not defined 等运行时错误
- `pnpm ts-check` 无 custody 页面相关错误（存量错误 92 个与本轮无关）
- 管理后台审计日志页执行方展示不受影响

## 5. PRD 同步说明

- public/prd/warehouse-tokenization-prd.md 5.7 章「代币总览」「商家代币台账」两条更新导出下线与执行方固定文案口径
- 版本记录 V8.7 行追加「同批修订（十）」
