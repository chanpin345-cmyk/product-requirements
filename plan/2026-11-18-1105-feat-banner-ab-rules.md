# 2026-11-18 10:29 → 11:05 · feat · 卡片横幅 A/B 两类展示规则（V9.125）

## 变更概要

按需求文档 `plan/2026-11-18-req-banner-display-rules.md` 实现：商户端仓单卡片横幅按「流程进行中 / 流程结束」分 A/B 两类——A 类一直展示（现状已满足），B 类完成后展示 24 小时后从卡片消失（数据保留，历史可查）。

## 实现内容

| 项 | 改动 |
|---|---|
| 公共窗口函数 | `isWithinDisplayWindow(anchorIso)`：`当前时间 − 锚点 ≤ 24h` → true；锚点缺省/非法视为超窗隐藏（防御旧数据）；nowTs 取挂载快照防 hydration，无定时器轮询 |
| B1/B2（逾期自动处置留痕两条） | `overdueDispositions` filter 加 `isWithinDisplayWindow(r.overdueDispositionAt)` |
| B3（解押申请已撤销） | filter 加 `isWithinDisplayWindow(r.cancelledAt)` |
| B4（质押申请已撤销·仓库已解锁） | 条件加 `isWithinDisplayWindow(pledge.cancelUnlockedAt ?? pledge.cancelledAt)`（锚点=仓库解锁完成时间，缺省回退撤销时间） |
| B5（新增） | 「解押完成 · 货权已释放」绿色横幅：`settled` 且 `isWithinDisplayWindow(r.unlockedAt)`；空守卫同步计入 `settledRecent` |
| 种子 | whr_113 锚点改 1.2 小时前（24h 窗口内可演示）；DEMO_DATA_VERSION 34→35 |
| PRD | 7.4 新增「商户端卡片横幅 A/B 两类展示规则（V9.125 立）」段 + 版本历史 V9.125 行 |

## 验收对照（需求文档第七章，浏览器已实测）

- ✅ 用例 3 变体：whr_113 种子锚点 2 天前 → 横幅超窗隐藏（正确）；改 1.2h 前 → 横幅显示（正确）
- ✅ B1 横幅文本与留痕说明完整（规则① 口径 + 系统自动执行）
- ✅ tsc 基线 92 零新增

## 未实现说明（按需求文档 4.4 明确不加）

借款整笔还清 / 数字凭证销毁 / 货权归金融机构三个完结态不加横幅（文档已注明原因）。
