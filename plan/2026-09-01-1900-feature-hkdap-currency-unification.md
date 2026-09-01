# 2026-09-01 仓单代币化系统货币单位统一为港元稳定币 HKDAP（V4.1）

## 一、变更概要

仓单代币化系统全线（发行方工作台/质押池/代币销毁 + SCF 五页）去除所有人民币 ¥ 单位，全部金额统一以港元稳定币 HKDAP 计价展示。

## 二、需求详情

- `formatReceiptValue`（全站金额格式化唯一源头）：`¥{value}` → `HKDAP {value}`，一次改动覆盖八个页面的所有金额展示（报关单价、报关价总估值、仓单价值、质押核定金额、已释放 HKDAP、解押预估/核定本息、还款/回款金额、放款上限等）。
- 清理 `formatReceiptValue(...) }  HKDAP` 形式的单位重复（15 处）：金额已自带 HKDAP 前缀，去掉正文追写的 HKDAP 后缀。
- 硬编码 ¥ 清除：① 发行方工作台品类明细表「报关单价/报关价总估值」两列改用统一格式化函数；② 质押池页「HKDAP 放款上限」参数卡；③ SCF 质押池配置页 hkdapCap 展示。
- 文案与注释：「人工核定金额（元）」→「（HKDAP）」（SCF 质押审批 toast + Label）；数据层注释「报关单价（元）」「放款上限（元）」→「HKDAP 计价」。
- 消息中心（弹窗版 + 全页版）：5 条样例消息 `¥121,380 HKDAP` 等混用改为 `HKDAP 121,380`。
- PRD：V4.1 版本记录 + 名词解释 HKDAP 定义升级为「系统统一计价单位（界面不出现人民币 ¥ 单位）」+ 5.6.4 节「¥0」改「HKDAP 0」。

## 三、文件清单

| 文件 | 变更 |
|---|---|
| `src/lib/warehouse-receipts.ts` | formatReceiptValue 改 HKDAP 前缀 + 单位注释 |
| `src/lib/warehouse-tokenization.ts` | 报关单价注释改 HKDAP 计价 |
| `src/lib/pledge-pool-config.ts` | 放款上限注释改 HKDAP 计价 |
| `src/app/issuer/warehouse/page.tsx` | 品类明细表两列 ¥ → formatReceiptValue |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 放款上限卡 ¥ → formatReceiptValue；9 处 HKDAP 后缀去重 |
| `src/app/scf/pledges/page.tsx` | 核定金额（元）→（HKDAP）；放款按钮 HKDAP 去重 |
| `src/app/scf/pledge-pool/page.tsx` | hkdapCap 展示 ¥ → formatReceiptValue + 补导入 |
| `src/app/scf/redemptions/page.tsx` | 5 处 HKDAP 后缀去重 |
| `src/components/common/notification-center.tsx` | 5 条消息 ¥/HKDAP 混用统一 |
| `src/components/common/notification-center-page.tsx` | 同上 |
| `public/prd/warehouse-tokenization-prd.md` | V4.1 版本记录 + HKDAP 术语定义升级 |

## 四、测试要点

1. 八个页面（工作台/质押池/销毁/SCF 总览/质押/解质押/逾期/销毁/配置）均无 ¥ 字符，金额显示「HKDAP xxx,xxx」格式。✅ 已在预览环境逐页验证。
2. 无「HKDAP xxx HKDAP」重复（按文本节点检测）。✅ 已验证。
3. SCF 核算审核弹窗输入金额、审批 Label/toast 提示为（HKDAP）。
4. 消息中心金额样例显示 HKDAP 121,380 等格式。

## 五、PRD 同步说明

- `public/prd/warehouse-tokenization-prd.md`：V4.1 版本记录；名词解释表 HKDAP 定义升级（统一计价单位口径）；5.6.4 质押信息节 ¥0 → HKDAP 0。
- 嵌入式 PRD（prd-docs.ts）无金额单位表述，无需改动。
