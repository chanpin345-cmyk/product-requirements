# V9.56 对账单四项优化（合计行/范围徽章/入口合并/图标去重）

## 变更概要

针对 V9.53/V9.54 对账单功能的四项优化（用户采纳建议 1+2+3+4）：

1. **三表合计行**：`StatementTable` 新增 `totalRow` 字段——预览末尾加粗行、Excel 合计行加粗+顶部细边框；求和列：仓单汇总（仓单价值/质押单数/本金/利息）4 列、质押明细（质押代币/核定金额/已放款本金/用款计划金额/全周期利息）5 列、解押明细（解押代币/本金/利息/本息）4 列；数据构建层 `mkTotal`（首列「合计」、数值列求和保持 numFmt、其余留空），headers 提为模块常量（SUMMARY/PLEDGE/REDEMPTION_HEADERS）供合计行复用
2. **范围徽章**：弹窗标题旁「全部 · n 张仓单 / 筛选结果 · n 张仓单」（`scopeLabel` prop）——导出范围可视化，不再依赖按钮 hover 提示
3. **双按钮合并**：「查看对账单 + 下载对账单」合一为「质押对账单」单按钮（弹窗内已含「下载 Excel」，职责去重）；页面侧 `exporting` state、`handleExportStatement`、`exportPledgeStatement` import 随之移除
4. **图标去重**：合并后统一 FileSpreadsheet（原「查看对账单」TableProperties 与卡片「仓单质押信息」同图标易混淆）

## 文件清单

- `src/lib/pledge-statement.ts`：StatementTable.totalRow + mkTotal/sumBy + headers 常量化 + Excel 合计行写入（加粗+顶部细边框）
- `src/components/warehouse/pledge-statement-preview.tsx`：合计行渲染（加粗+顶边框）+ scopeLabel 徽章
- `src/app/issuer/warehouse/pledge-pool/page.tsx`：单按钮 + scopeLabel 传参 + 清理未用 handler/state/import
- `public/prd/warehouse-tokenization-prd.md`：5.3.1 对账单 bullet V9.56 口径 + 版本历史 V9.56

## 测试要点（已浏览器验证）

- ✅ 单按钮「质押对账单」渲染，旧双按钮消失
- ✅ 弹窗范围徽章「全部 · 33 张仓单」
- ✅ 仓单汇总 34 行（33+合计）：价值 4,699,780.00 / 质押单 35 / 本金 1,931,557.00 / 利息 40,324.87
- ✅ 质押明细 36 行（35+合计）：代币 31.4667 / 本金 1,931,557 / 用款计划金额 200,000 / 利息 40,324.87（与汇总勾稽一致）
- ✅ 合计行加粗渲染
- ✅ ts-check / lint 零新增错误

## PRD 同步说明

版本历史推进至 V9.56。
