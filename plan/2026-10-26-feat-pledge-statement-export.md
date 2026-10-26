# V9.53 商户「我的质押」对账单 Excel 导出

## 变更概要

商户后台「我的质押」新增「下载对账单」功能：单 xlsx 三张工作表（仓单汇总/质押明细/解押明细），含仓单、质押单、解押单、本金利息、利率、用款计划、对应商品、状态等全量对账信息，供客户下载对账（客户常态需求）。不含代币销毁记录。

## 需求详情（产品决策）

- **三表全量**：① 仓单汇总（11 列，每仓单一行含本金利息合计）② 质押明细（19 列，每笔质押单一行 · 全部历史含驳回/锁仓失败）③ 解押明细（14 列，每笔解押单一行）
- **入口**：「我的质押」标题栏右侧「下载对账单」按钮（FileSpreadsheet 图标 · outline 小按钮 · exporting 加载态）
- **导出范围跟随当前搜索与筛选**（明细表含范围内仓单全部历史——对账语义；切「全部」chip 即导全量；空范围置灰）

## 技术实现

- **新增 `src/lib/pledge-statement.ts`**：`exportPledgeStatement(entries, operator?, now?)` 主函数——动态 `import('exceljs')`（不进首屏 chunk、避 SSR 构建图）→ Workbook 三 Sheet → `writeBuffer()` → Blob 下载（复用 fundraising-wallets 先例）
- **依赖**：`exceljs@^4.4.0`（弃 xlsx：SheetJS CE npm 停更 0.18.5 有 CVE）
- **格式化**：金额/代币/占比/天数/利率列数值 + numFmt（`#,##0.00`/`0.####`/`0.0000`/`0`/`0.00`）可逐列求和勾稽；日期 `YYYY-MM-DD HH:mm`、无值 `—`；状态中文标签（审批/锁仓状态为模块局部映射，解押状态复用 `getRedemptionStatusLabel`）
- **Sheet 骨架**：A1 合并标题 + A2 信息行（导出时间/导出人/行数）+ 表头加粗灰底 + 冻结前三行 + autoFilter；文件名 `质押对账单_YYYYMMDD_HHmmss.xlsx`
- **数据源**：`filteredTokenized` → `getReceiptLoanTotals`/`getPledgeAnnualRate`/`getPledgeLoanTermDays`/`getPledgeAccruedLoanDays(p, now)`/`getPledgeFullTermInterest`/`getRedemptionDueAmounts`；商品列 `items.map(li => 名称×数量单位).join('、')`
- **纯只读**：不过发行方双前置守卫；DEMO_DATA_VERSION 不变

## 文件清单

| 文件 | 改动 |
|---|---|
| `package.json` | +exceljs ^4.4.0 |
| `src/lib/pledge-statement.ts` | 新建导出模块（三 Sheet 列定义/格式化/下载） |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 标题栏按钮 + `exporting` state + `handleExportStatement` + FileSpreadsheet 导入 |
| `public/prd/warehouse-tokenization-prd.md` | 5.3.1 新增「质押对账单导出」bullet + 版本历史 V9.53 |

## 测试要点（已验证）

- ✅ 按钮 title 提示「按当前搜索与筛选范围导出 33 张仓单的对账单」
- ✅ 点击导出：xlsx 合法 zip（18KB）、三 Sheet 名称顺序正确（仓单汇总/质押明细/解押明细）
- ✅ 内容抽查：450 个共享字符串含 WHX-WHR-2026-001、「待审批」标签、V9.52 用款计划日期 2026-11-02
- ✅ ts-check / lint 触达文件零错误
- 浏览器拦截 createObjectURL 捕获 blob 解析验证（DecompressionStream 解压 workbook.xml/sharedStrings.xml）

## PRD 同步说明

原型与 PRD 已同步，版本历史推进至 V9.53。
