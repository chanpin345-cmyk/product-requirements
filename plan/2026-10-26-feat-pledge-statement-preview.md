# V9.54 对账单在线查看（V9.53 补充）

## 变更概要

用户反馈「下载对账单」应支持在线查看并下载。新增「查看对账单」按钮打开预览弹窗：三张对账表 Tab 切换在线预览（横向滚动/表头 sticky/斑马纹/空表占位），弹窗底部可直接「下载 Excel」；数据与导出**同源**——预览即所得。

## 需求详情

- **数据同源重构**：`pledge-statement.ts` 抽出 `buildPledgeStatementTables(entries, now)` 数据构建层，统一产出三表（headers + rows，`StatementCell = string | { value, numFmt }`）；`exportPledgeStatement` 消费同一份行数据——预览与 Excel 逐格一致
- **预览弹窗** `src/components/warehouse/pledge-statement-preview.tsx`：`sm:max-w-6xl`、三表 Tab（计数徽标）、表头 sticky + 横向滚动 + 斑马纹、数值列右对齐（与 Excel numFmt 显示口径一致）、弹窗底部「下载 Excel」按钮（exporting 态）
- **页面接入**：标题栏双按钮「查看对账单」（TableProperties）+「下载对账单」（FileSpreadsheet），同一筛选范围

## 文件清单

- `src/lib/pledge-statement.ts`：重构抽出 buildPledgeStatementTables / StatementCell / StatementTable 导出类型
- `src/components/warehouse/pledge-statement-preview.tsx`：新建预览弹窗组件
- `src/app/issuer/warehouse/pledge-pool/page.tsx`：双按钮 + statementDialogOpen state + 弹窗挂载
- `public/prd/warehouse-tokenization-prd.md`：5.3.1 对账单 bullet 更新（在线查看 + 同源说明）+ 版本历史 V9.54

## 测试要点（已验证）

- ✅ 「查看对账单」打开弹窗：标题/范围（33 张仓单）/三 Tab/表格渲染/下载按钮齐备
- ✅ Tab 切换：质押明细首行数据正确（rdm_seed_001c · 异常冻结状态 · 汇银核定口径）
- ✅ 弹窗内「下载 Excel」：blob 捕获 18KB xlsx 生成
- ✅ ts-check / lint 零新增错误

## PRD 同步说明

版本历史推进至 V9.54。
