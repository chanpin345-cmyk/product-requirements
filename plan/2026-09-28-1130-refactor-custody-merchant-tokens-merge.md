# Plan 更新内容描述 — 托管门户菜单收敛 3→2（V8.7）

## 一、变更概要

- **变更类型**：refactor（页面合并下线 + 导出能力迁移）
- **影响范围**：托管门户 /custody（总览加 CSV 导出 + 台账页下线 + 菜单收敛）
- **需求来源**：用户口头需求（2026-09-28）——评估商家代币台账页留存意义；确认下线
- **概述**：实测演示数据归属商家单一（仅「无锡仓商户（无锡德汇贸易有限公司）」），台账页「商家→仓单」两级分组退化、生命周期事件与总览事件流水同源重叠——独立页下线；独有「导出对账单（CSV）」能力迁入总览事件流水 Tab（按当前筛选结果导出，比固定按商家导出更灵活）。菜单 3→2。

## 二、需求详情

### 评估结论

| 维度 | 实测结果 |
|---|---|
| 分组价值 | 归属商家仅 1 个，「商家→仓单」两级手风琴退化为单层仓单列表（32 行平铺） |
| 数据重叠 | 展开内容 = 总览事件流水同数据同字段（6 类事件徽章/时间/数量/地址/TxHash） |
| 独有价值 | 仅「按商家导出 CSV 对账单」——迁入总览后按任意筛选组合导出，覆盖面更广 |

### 具体改动

1. **总览事件流水 Tab** 右上角新增「导出当前结果（CSV）」按钮（filtered.length>0 显示）：BOM 头兼容 Excel，列含 时间/事件/仓单/代币/归属商家/数量/转出与转入地址（附 A/B/C 角色翻译）/TxHash/执行方；按当前搜索+类型筛选结果导出
2. **下线** src/app/custody/merchant-tokens/（目录删除）
3. **菜单**（custody/layout.tsx + app-shell.tsx）收敛为「代币总览 / 地址持仓」两项

## 三、文件清单

| 文件 | 修改要点 |
|---|---|
| [src/app/custody/page.tsx](../../src/app/custody/page.tsx) | 新增 exportEventsCsv（角色翻译 + BOM CSV）与导出按钮（迁移自台账页 exportCompanyStatement） |
| [src/app/custody/layout.tsx](../../src/app/custody/layout.tsx) | NAV_SECTIONS 3→2 |
| [src/components/layout/app-shell.tsx](../../src/components/layout/app-shell.tsx) | 托管导航同步 2 项 |
| src/app/custody/merchant-tokens/ | 删除 |
| [public/prd/warehouse-tokenization-prd.md](../../public/prd/warehouse-tokenization-prd.md) | 5.7 台账 bullet 改并入口径；原型入口；V8.7 版本行 |

## 四、测试要点

1. 总览事件流水 Tab 右上角「导出当前结果（CSV）」：全部 64 条导出、搜索 WHR013 后仅导出筛选结果
2. 指令审计 Tab 不显示导出按钮
3. 侧边栏 2 项；/custody/merchant-tokens 404
4. 地址持仓页不受影响

## 五、PRD 同步说明

- PRD：`public/prd/warehouse-tokenization-prd.md`
- 版本号变化：追加 **V8.7**（2026-09-28）
- 口径变更点：5.7 章商家代币台账改并入口径；总览承担全部流水查看 + 导出职责；生命周期分组如有后续需求以地址持仓页行内展开实现
