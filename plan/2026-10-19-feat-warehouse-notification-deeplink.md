# 2026-10-19 · feat · 仓单消息深链交互闭环（发行方消息中心 → 质押池定位）

## 一、变更概要

发行方门户消息中心的 6 条「仓单系统」消息从"只跳页面"升级为深链交互闭环：点击消息后跳转质押池页，自动应用状态筛选、搜索收窄定位到对应仓单卡片、滚动高亮，需操作的消息自动打开对应弹窗（还款确认 / 转币入池 / 修改重提），操作前统一过发行方双前置守卫。同时修正消息②文案指向真实在途待还款仓单（WHR109），消除"点去还款找不到对应横幅"的演示断链；消息中心全页新增「仓单系统」来源筛选。

## 二、需求详情

### 背景

- 铃铛弹窗与消息中心全页的 6 条「仓单系统」消息，`actionUrl` 均为裸 `/issuer/warehouse/pledge-pool`，用户点击后落在页面顶部，需自行翻找对应仓单与横幅。
- 消息②「解押申请审核通过，请确认还款」文案写的是「文具办公仓单 · HKDAP 28,051.78 · 最晚还款 2026-09-10」——该数据实际来自已完结的解押历史（whr_013 服装辅料仓单的种子复用文案），文具办公仓单并无在途待还款解押单，演示链路断裂。

### 交互口径（深链协议）

URL 格式：`/issuer/warehouse/pledge-pool?receipt=<仓单ID>&filter=<状态筛选>&action=<动作>`

| 消息 | 仓单（种子状态） | filter | action | 落地行为 |
| --- | --- | --- | --- | --- |
| ① HKDAP 放款到账 | whr_107 健身器材（accruing） | pledge_ongoing | — | 筛选+定位高亮 |
| ② 解押审核通过请还款 | whr_109 半导体元器件（approved） | redeem_ongoing | repay | 筛选+定位+还款弹窗 |
| ③ 审批通过待转币入池 | whr_008 家纺床品（approved） | pledge_ongoing | transfer | 筛选+定位+转币弹窗 |
| ④ 质押期限即将届满 | whr_107 健身器材（accruing） | pledge_ongoing | — | 筛选+定位高亮 |
| ⑤ 仓库锁仓失败 | whr_105 进口红酒（lockStatus=failed） | todo | resubmit | 筛选+定位+质押弹窗第2步预填 |
| ⑥ 质押申请审核中 | whr_102 汽车零部件（pledged） | pledge_ongoing | — | 筛选+定位高亮 |

- 深链落地 effect（ref 守卫仅首次执行）：filter 参数合法性防御（仓单不匹配该筛选时保持「全部」）；搜索收窄至目标仓单号；350ms 后 `scrollIntoView` 居中 + 高亮 2.5s；action 前统一过 `checkIssuerActionGuard`（企业信息 → 钱包激活），拦截口径与页面内操作一致。
- 消息②文案修正：「半导体元器件仓单（WHR109）· 核定本息 HKDAP 186,460.68 · 最晚还款日期 2026-10-24」，与解押种子 `rdm_seed_109_approved` 勾稽一致（186,200 本金 + 260.68 利息）。
- 消息中心全页（issuer / scf 两个 portal）筛选新增「仓单系统」chip。

### 产品决策（已确认）

- 交互深度：深交互（筛选+定位高亮+自动开弹窗）。
- 消息②数据对齐：修正为真实待还款仓单 WHR109。

## 三、文件清单

| 文件 | 变更 |
| --- | --- |
| `src/components/common/notification-center.tsx` | 6 条仓单消息 actionUrl 改带参深链；消息②文案修正（WHR109 / 186,460.68 / 2026-10-24） |
| `src/components/common/notification-center-page.tsx` | 同上同步；`filterOptions` 新增「仓单系统」chip（issuer / scf） |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 深链落地：`highlightReceiptId` 状态 + 深链 effect（筛选/搜索/滚动/高亮/弹窗动作 + 守卫）；卡片根 div 加 `pledge-card-<id>` DOM id 与高亮 ring 样式；卸载清理定时器 |
| `public/prd/warehouse-tokenization-prd.md` | §5.3 消息通知联动补深链交互说明 + 消息②样例更新；修订记录追加 V9.13 |

## 四、测试要点

已在浏览器实测通过（dev server 5001）：

- [x] 铃铛弹窗点「去还款」→ 跳转 `?receipt=whr_109&filter=redeem_ongoing&action=repay`，筛选切「解押进行中」、搜索收窄 WHR109、还款弹窗自动打开且显示核定本息 HKDAP 186,460.68、最晚还款 2026-10-24。
- [x] 点「去发起指令」（WHR008）→ 托管指令·转币入池弹窗自动打开，显示核定 HKDAP 70,000。
- [x] 点「去重新提交」（WHR105）→ 质押弹窗第 2 步预填打开，筛选切「⏱ 待我处理」。
- [x] 点「查看质押」（WHR107）→ 仅筛选+定位，无弹窗。
- [x] 消息中心全页「仓单系统」chip 过滤出 6 条消息，消息②文案已更新。
- [x] 未激活钱包时深链 action 被守卫拦截并 toast 提示（正确行为）。
- [x] `pnpm lint`：13 problems（5 errors + 8 warnings）与改动前基线完全一致，零新增。
- [ ] 回归建议：消息中心全页逐条点击 6 条深链；清 localStorage 后先完善企业信息再点操作类消息验证守卫引导。

## 五、PRD 同步说明

- `public/prd/warehouse-tokenization-prd.md` §5.3「消息通知联动」段：补深链交互闭环说明（三参数协议、落地行为、守卫口径）+ 消息②样例更新为 WHR109；修订记录表追加 V9.13（2026-10-19）。
- 消息中心弹层与全页 mock 数据保持一致（两文件同步修改）。

---

## 补丁（同日）：已在质押池页面时点消息无效果，手动刷新才生效

### 根因

深链 effect 原实现为「仅首次挂载执行」（ref 守卫 + `[mounted]` 依赖）。当用户已经在 `/issuer/warehouse/pledge-pool` 页面上点击消息，Next.js 客户端路由只更新 query、组件不重新挂载，effect 不重跑——必须手动刷新才生效。

### 修复

- **质押池页**：effect 改为按 URL 参数签名（`useSearchParams().toString()`）变化重放——签名与上次相同则跳过，变化（含 nonce）即重放；依赖 `[mounted, deepLinkSig]`。
- **消息侧（弹层 + 全页）**：`openNotification` 点击时附加递增 nonce `?n=<k>`，保证重复点击同一条消息也产生新签名触发重放。

### 测试（浏览器实测通过）

- [x] 在 /issuer/assets 点「去还款」→ 跳转 + 还款弹窗打开（无页面重载，navigation entry 仍是初始 URL）。
- [x] 在质押池页面点「去还款」→ 弹窗打开（客户端路由，bug 场景复现验证修复）。
- [x] 关闭后重复点击同一条消息 → nonce 1→2，弹窗重新打开。
- [x] 切换点「去发起指令」（WHR008）→ 转币入池弹窗打开，nonce 3。
- [x] `pnpm lint` 13 problems 与基线一致；tsc 改动文件无错误。

---

## 追加需求（同日）：钱包流程图同步进 PRD

- 桌面「钱包业务流程图」文件夹的 5 张流程图（总览脑图 + 创建/恢复/改密/换邮箱）以 Mermaid 源码嵌入
  `public/prd/warehouse-tokenization-prd.md` §5.8（功能清单与业务联动之间），围栏风格随 admin-prd.md 惯例（单反引号）。
- 修订记录追加 V9.14。

---

## 追加需求（同日）：移除钱包「添加代币资产」入口

- `wallet-assets-panel.tsx` 移除「添加代币资产」按钮 + 添加弹窗 + handleAdd + 相关 state/导入
  （V9.3 引入的手动添加能力下线；资产行点击进详情保留）。
- 数据层 `addWalletAsset` 无其他调用方，函数保留（后续可能有程序化添加场景）。
- 商户钱包与汇银钱包共用该组件，双门户同时生效。

---

## 追加需求（同日）：钱包代币收敛为 USDC + 链统一 eth

- 钱包初始资产去掉 USDT（保留 HKDAP 平台币 + USDC 各 10,000 → HKDAP 100,000 + USDC 10,000）；
  激活入金流水同步去 USDT；USDT_DEMO_CONTRACT 常量与 DEMO_HKDAP_RATES.USDT 删除。
- 链统一 eth：激活资产/联动入账默认链/添加资产默认链由 starrysea 改 eth；
  钱包 TxHash 浏览器跳转 ExplorerLink chain 改 eth（getExplorerUrl 演示链单链，跳转地址不变）。
- WALLET_VERSION 1→2 + readStore 版本守卫：旧存档（含 USDT 资产）自动重置回未激活态。
- 激活成功文案改「HKDAP 100,000 / USDC 10,000」。

---

## 追加需求（同日）：仓单代币化全线计价单位 HKDAP 统一更名为 USDC

- 范围：src 用户可见文案 124 处 + PRD 62 处，全部 HKDAP → USDC
  （formatReceiptValue 前缀、SCF/发行方页面标签、通知文案、SCF 角色权限描述、
  prd-docs 旅程图/泳道图、消息中心、登录页介绍、质押池/收款地址标签等）。
- 代码内部标识符不改（releasedHkdap/hkdapCap/getHkdapRate/getHkdapReceiveAddress
  等 67 处）：localStorage 持久化字段名与内部 API 名，非用户可见字样。
- 钱包模块语义收敛：原「HKDAP 100,000 + USDC 10,000」双资产合并为单一
  USDC 100,000（合约常量去重、汇率表去重、激活入金流水合一、激活成功文案
  改「初始资产 USDC 100,000 已入账」）；WALLET_VERSION 2→3 旧存档重置。
- 演示种子版本 bump DEMO_DATA_VERSION 20→21（种子联动标签含 HKDAP 字样）。
- 教训记录：全局字符串替换先按文件统计影响面，对常量名类（HKDAP_DEMO_
  CONTRACT）与资产符号类（'HKDAP' symbol）需先排除再替换——本次替换后
  tsc 捕获重复声明并即时修复。
