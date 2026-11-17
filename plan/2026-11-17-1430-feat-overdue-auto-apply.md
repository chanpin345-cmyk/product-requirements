# 2026-11-17 14:30 · feat · 解押单逾期处置改全自动执行 + 已逾期 tab（V9.123 修订）

## 变更概要

承接 V9.123 三规则，按用户要求修订：**去掉「逾期宽限归还/逾期处置」手动按钮**——解押单逾期后系统自动执行三规则效果（0.5 个数字凭证自动回补主质押单、借款继续按原期限计息、留痕自动落库），并在 SCF 解质押审核记录列表新增「已逾期」tab 展示逾期留痕数据。

## 需求详情（用户原话）

1. 「不需要点『逾期宽限归还』按钮执行，0.5 个数字凭证会自动回补主质押单（tokenAmount 1→1.5、锁仓数量回补），借款继续按原期限计息，解押单落『货权已回归主质押单』留痕」
2. 「解质押（赎回）记录列表中要能看到这类逾期数据，且上面的 tab 中也增加一个已逾期的 tab」

## 文件清单

| 文件 | 改动 |
|---|---|
| `src/lib/warehouse-tokenization.ts` | ① 新增 `autoApplyOverdueDispositions()`（读取路径自动扫描：approved 态已过最晚还款日期且未处置的解押单自动执行三规则效果，幂等留痕 key `starrysea_warehouse_tokenization_overdue_auto` 防重复，执行后广播 `starrysea-warehouse-tokenization-changed`）；② 挂载到 `getWarehouseTokenizationStates()` 读取路径（执行后重读落盘结果）；③ `executeRedemptionOverdueDisposition` 保留为手动兜底入口（补幂等保护：已处置 return null）；④ whr_113 种子改自动宽限归还完成态（tokenAmount 1.5 已回补、留痕四字段直落）；⑤ DEMO_DATA_VERSION 30→31 |
| `src/app/scf/redemptions/page.tsx` | ① 删除手动按钮/弹窗/handler/Gavel 图标；② 徽章改完成态（天蓝「解押逾期 · 已自动宽限归还主质押单继续计息」/紫「解押逾期 · 已按协议处置 · 货权归金融机构」）；③ 展开区新增「③ 逾期自动处置」说明行（执行口径 + 规则判定 + 时间）；④ 筛选 chip 新增「已逾期」（overdueDisposition 非空）；⑤「待用户还款」chip 排除已逾期单 |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | ① 还款待办仅保留未逾期 approved 单；② 新增逾期留痕横幅（宽限归还=货权回归继续计息无需还款 / 处置=货权归金融机构，系统自动执行·无需操作） |
| `public/prd/warehouse-tokenization-prd.md` | 7.4 三规则段改全自动口径；版本历史补「V9.123 修订」行 |

## 测试要点（浏览器已实测）

1. 清种子重载 → SCF 解质押审核页 whr_113 出现天蓝留痕徽章、无手动按钮
2. 「已逾期」tab 筛出 1 条（113）；「待用户还款」不含 113
3. 展开区「③ 逾期自动处置」说明行完整（口径 + 规则① 判定 + 时间）
4. 商户端 113 卡片：已质押 1.5 个（自动回补）、留痕横幅「系统自动执行 · 无需操作」、无还款入口
5. tsc 基线 92 零新增

## PRD 同步说明

7.4 三规则段改「读取路径自动执行」口径 + 版本历史「V9.123 修订」行。
