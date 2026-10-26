# V9.51 质押/解押全流程提示文案口径对齐（文案勘误）

## 变更概要

用户在发行方提交质押后截图指出 toast 文案过时。核查确认：提交质押 toast 的主标题仍是 V9.29 锁仓前置改造前的旧文案（「等待汇银质押池后台审核」——实际提交后先「待仓库锁仓」，SCF 在仓库上传锁仓凭证前不可见不可审批），描述末句放款口径仍是 V9.0 凭据化改造前的旧文案（「经第三方托管钱包系统放款」——实际由汇银管理员钱包执行）。同族残留共 19 处（用户可见 + 注释级），一次勘误对齐。

## 需求详情（修正点清单）

| # | 位置 | 修正 |
|---|---|---|
| 1 | `pledge-pool/page.tsx` 提交质押 toast | 主标题「等待汇银无锡仓锁仓（仓库上传锁仓凭证后进入汇银审批）」；末句「放款将经汇银管理员钱包转至登记的接收钱包」 |
| 2 | 同页「代币已入池 · 待放款」横幅（L1249） | 「经汇银管理员钱包放款 USDC」 |
| 3 | 同页 2 处注释（L1245/L1432） | 同口径 |
| 4 | `scf/pledges/page.tsx` 放款标记 2 处注释 | 同口径（历史种子 custodyReleaseRefNo 保留兼容标注） |
| 5 | `notification-center.tsx` / `notification-center-page.tsx` 样例各 3 处 | 「汇银管理员钱包放款」口径 |
| 6 | `prd-docs.ts` 交互 PRD 文档节点 8 处 | 旅程 A/资金泳道/状态机节点同步 V9.0 凭据化口径（泳道「第三方托管钱包系统」→「汇银管理员钱包」） |
| 7 | `warehouse-tokenization.ts` 数据层注释 9 处 | 历史字段注释标注「V9.0 起不再录入，历史种子保留展示」 |

**刻意保留**：历史种子三元判断分支（`custodyReleaseRefNo ? '第三方托管钱包系统（汇银线下操作）' : '汇银钱包转账'`，pledge-history-entries.tsx L95/L181）语义正确——历史记录按有无流水号区分展示方式；PRD 历史版本行（V4.2~V4.7/V8.4/V8.8/V9.0）不追溯。

## 文件清单

- `src/app/issuer/warehouse/pledge-pool/page.tsx`（1 toast + 1 横幅 + 2 注释）
- `src/app/scf/pledges/page.tsx`（2 注释）
- `src/components/common/notification-center.tsx` / `notification-center-page.tsx`（各 3 样例）
- `src/lib/prd-docs.ts`（8 文档节点）
- `src/lib/warehouse-tokenization.ts`（9 注释）
- `public/prd/warehouse-tokenization-prd.md`（3.2 旅程 C 摘要 / 7.3 审批规则放款段 / 11.1 旅程 A 第 9 步 + 版本历史 V9.51）

## 测试要点（已浏览器验证）

- ✅ 提交质押（whr_007 全量品类）：新 toast「质押申请已提交，等待汇银无锡仓锁仓（仓库上传锁仓凭证后进入汇银审批）· …放款将经汇银管理员钱包转至登记的接收钱包」
- ✅ ts-check / lint 触达文件零错误
- ⚠️ 过程修复：插入 V9.51 版本行时误覆盖 V9.50 行首，已恢复并按时间序排列（V9.49→V9.50→V9.51）

## PRD 同步说明

PRD 正文 3 处过时口径（旅程 C 放款出金 / 7.3 放款段 / 11.1 旅程 A 第 9 步）同步 V9.0 凭据化口径；版本历史新增 V9.51。
