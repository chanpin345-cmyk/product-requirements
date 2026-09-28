# Plan 更新内容描述 — 托管门户菜单收敛 5→3（V8.6）

## 一、变更概要

- **变更类型**：refactor（页面合并下线 + 菜单收敛）
- **影响范围**：托管门户 /custody（总览页改造 + 两页下线 + 菜单/app-shell 收敛）
- **需求来源**：用户口头需求（2026-09-28）——评估「商家代币台账、地址流水、操作日志」三个菜单是否保留或重新规划；确认三页方案
- **概述**：「地址流水」（与总览事件流水 100% 同源重叠）与「操作日志」（指令表恒 done、核心字段已冗余进事件表）两页下线；独有字段（refId、confirmedBy）补入总览流水行，指令审计改为总览双 Tab 之一。侧边栏 5→3。

## 二、需求详情

### 重叠分析结论

| 页面 | 结论 | 依据 |
|---|---|---|
| 地址流水 | 下线，并入总览 | 数据源同一函数；仅 B/C 两静态 type 过滤；总览 6 chips 全覆盖；独有 refId 补入总览行 |
| 操作日志 | 下线，改造为总览「指令审计」Tab | 指令表恒 status=done、setInstructionStatus 无调用方；动作/门户/发起人已冗余进事件表；独有 detail 全文保留在审计 Tab |
| 商家代币台账 | 保留 | 唯一「商家→仓单两级分组 + 按商家 CSV 对账单导出」 |

### 具体改动

1. **总览页**（custody/page.tsx）：流水区改双 Tab——「事件流水」（默认，行内补 refId 关联单号 + confirmedBy 发起人）与「指令审计」（原 audit-log 卡片列表，全部/执行成功过滤 + failedCount 徽章，共用搜索框）
2. **菜单**（custody/layout.tsx + components/layout/app-shell.tsx）：收敛为 代币总览 / 商家代币台账 / 地址持仓 三项
3. **下线页面**：删除 src/app/custody/address-flows/、src/app/custody/audit-log/
4. **数据层不动**：getCustodyInstructions/recordCustodyInstruction 保留（4 个门户写入点继续落库）

## 三、文件清单

| 文件 | 修改要点 |
|---|---|
| [src/app/custody/page.tsx](../../src/app/custody/page.tsx) | 流水区双 Tab；事件行补 refId/发起人；新增 instructions 读取与过滤 |
| [src/app/custody/layout.tsx](../../src/app/custody/layout.tsx) | NAV_SECTIONS 5→3；清理未用图标 |
| [src/components/layout/app-shell.tsx](../../src/components/layout/app-shell.tsx) | 托管门户导航同步 3 项（补地址持仓） |
| src/app/custody/address-flows/、src/app/custody/audit-log/ | 删除 |
| [public/prd/warehouse-tokenization-prd.md](../../public/prd/warehouse-tokenization-prd.md) | 5.7 两个 bullet 改并入口径；原型入口去两路由；V8.6 版本行 |

## 四、测试要点

1. 总览双 Tab 切换：事件流水 64 条（默认）/ 指令审计；搜索两 Tab 共用
2. 事件行出现「发起人 xxx」与「关联 xxx」；类型 chips 正常
3. 指令审计 Tab：全部/执行成功过滤、failedCount 徽章（当前恒 0，演示重置后有指令落库）
4. 侧边栏 3 项、面包屑正确；/custody/address-flows、/custody/audit-log 404
5. 商家代币台账、地址持仓不受影响

## 五、PRD 同步说明

- PRD：`public/prd/warehouse-tokenization-prd.md`
- 版本号变化：追加 **V8.6**（2026-09-28）
- 口径变更点：5.7 章地址流水/操作日志改为并入口径；总览 = 三地址卡 + 事件流水/指令审计双 Tab
