# 2026-10-21 feat 转账详情页 + 仓单页面去提示文案（V9.25）

> 说明：本提交同时收编了工作区中尚未提交的 **V9.24（企业编码更名「企业证照编码」+ 去格式校验）** 改动（`warehouse-issuer-profile.ts` / `issuer-action-guard.ts` 等），因与 V9.25 改动在同文件交织无法拆分，一并入库。

## 一、变更概要

1. **转账动作统一进入「转账详情页」看链上进度**：所有需「邮箱验证码 + 支付密码」的转账动作——钱包内主动转账、汇银 USDC 放款、商户解押还款——在凭据校验通过、钱包扣款成功后不再 toast 收尾，而是跳转新页面 `/transfer/[id]`。转账非即时完成，详情页按真实时间轴呈现六段链上状态（已签名 → 已广播 → 进入内存池 → 打包出块 → 确认中 → 链上成功），展示完整链上信息与节点广播回执；与仓单关联的转账额外展示仓单信息与商品明细。
2. **仓单专项页面去提示说明文案**：按产品经理要求，删除仓单相关交互页面中的解释性/引导性辅助小字（公式说明、"演示环境…"、"本期仅支持…"、括号内口径注释、页副标题说明段），共 15 个文件约 97 处；保留按钮/表头/Label/状态徽章/业务数据/toast/错误提示/支付密码锁定提示/验证码演示回显/企业信息未完善拦截横幅/钱包口令安全警示。

## 二、需求详情

### 需求原文

> 去掉仓单需求中所有交互页面中的提示说明文案；所有的转账动作在输入邮箱验证码和密码后要进入转账详情页，因为转账不是立刻完成的，页面内要能看到转账的进度和广播上链状态及所有的链上信息，如果跟仓单关联就增加仓单的信息展示（包括在钱包内转账和商户还款、汇银放款这些转账）。

### 设计要点

- **进度推导模型**：提交时落一条 pending 记录（含提交时刻 + 链下要素 + 仓单快照），详情页按「提交时刻 + 相对时间轴」纯函数推导当前阶段——刷新页面、换门户打开、重开链接进度都继续向前推进而不重置。
- **时间轴（演示口径约 20 秒走完 6 个确认）**：0s 已签名 → 1.2s 已广播 → 2.6s 进入内存池 → 4.2s 打包出块 → 5.6s 首个确认 → 每 2.2s 一个确认 → 16.6s 链上成功（6/6）。未出块前展示「预计 N 秒内出块」；提供「跳过等待」演示快进。
- **链上信息**：TxHash（出块后跳区块浏览器）/ 区块高度 / 确认数 x/6 / 目标链（EVM · Ethereum 主网）/ 付款·收款地址 / 代币合约 / Nonce / Gas 限额·已用 / 有效 Gas 价格 / 累计 Gas 费。派生值由 TxHash 稳定散列推导，同一笔交易多次查看保持一致。
- **仓单信息**（放款 / 还款 / 钱包内自动关联解押还款时展示）：仓单号 / 名称 / 归属商家 / 存放仓库 / 仓单状态 / 涉及代币数量与占比 / 核定金额 / 年化利率 / 借款周期 / 最晚还款日期 / 合同编号 / 业务单号 + 商品明细表（锁仓/解锁品类）。快照在提交时刻从状态机取一次固化写入，详情页不回读，避免业务态推进后信息漂移。
- **三个入口的接线**：
  - 钱包转账面板（三端共用）：`walletTransfer` 成功后 `recordPendingTransfer` + 跳转；返回地址取当前 pathname。
  - 汇银放款 `releasePledgeHkdap`、商户还款 `confirmRedemptionRepayment`：返回值由 `state` 扩展为 `{ state, transferId }`（两个调用点均只做真值判断，兼容），成功后跳转详情页。
- **转币入池不在本次范围**：该动作走托管系统指令确认（无邮箱验证码 + 支付密码凭据），不符合本需求触发条件。

## 三、文件清单

### 新增

| 文件 | 说明 |
| --- | --- |
| `src/lib/wallet-transfer-progress.ts` | 转账链上进度数据层：`PendingTransfer` 记录（localStorage `starrysea_pending_transfers`，上限 30 条）、`recordPendingTransfer` / `getPendingTransfer` / `computeTransferProgress`（六段时间轴纯函数推导）/ `fastForwardTransfer`（演示快进）/ `transferDetailHref`；含仓单快照类型 `TransferWarehouseSnapshot` |
| `src/app/transfer/[id]/page.tsx` | 转账详情页：金额头卡 + 进度条 + 广播上链时间轴 + 节点广播回执 + 链上信息卡 + 转账信息卡 + 关联仓单信息卡（含商品明细表）+ 链上完成后业务后续；每秒刷新进度；记录缺失时展示兜底空态 |

### 修改（V9.25 转账接线）

| 文件 | 说明 |
| --- | --- |
| `src/lib/warehouse-tokenization.ts` | `releasePledgeHkdap` / `confirmRedemptionRepayment` 成功后登记链上进度，返回值扩展为 `{ state, transferId }` |
| `src/components/wallet/wallet-transfer-panel.tsx` | 转账凭据验证通过后 `recordPendingTransfer` + 跳转详情页（替代原 toast 收尾）；自动关联解押还款时快照仓单信息 |
| `src/app/scf/pledges/page.tsx` | 放款成功后跳转 `/transfer/[id]` |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 还款成功后跳转 `/transfer/[id]` |

### 修改（V9.25 文案清理，均为删除/精简提示说明文案）

`src/app/issuer/warehouse/page.tsx`、`burn/page.tsx`、`pledge-history/page.tsx`、`pledge-pool/page.tsx`（28 处，含空 useEffect / 空 select import / 孤儿注释清理）、`src/app/scf/pledges/page.tsx`、`redemptions/page.tsx`、`receipts/page.tsx`、`pool-wallets/page.tsx`、`dashboard/page.tsx`（desc/hint 置空 + 渲染容错）、`burns/page.tsx`、`src/components/wallet/wallet-transfer-panel.tsx`、`wallet-activation-panel.tsx`（含 `text-lg font-lg` 重复 class 修正）、`wallet-dashboard.tsx`、`src/components/warehouse/file-preview.tsx`、`src/components/issuer/warehouse-issuer-profile-dialog.tsx`

### 修改（V9.24 收编，会话前已在工作区）

`src/lib/warehouse-issuer-profile.ts`（删 `isValidCompanyCode` / `USCC_REGEX`，字段更名）、`src/lib/issuer-action-guard.ts`（提示更名）、及上述仓单页面中与「企业证照编码」更名相关的文案

## 四、测试要点

1. **钱包转账**：商户钱包激活 → 转账 Tab 填地址金额 → 确认转账 → 凭据弹窗输入邮箱验证码 + 支付密码 → 应跳转 `/transfer/<id>`，页面从「已签名/已广播」推进到「链上成功」（约 20 秒），TxHash 出块后可跳区块浏览器；刷新页面进度不回退。
2. **自动关联还款**：存在「待还款」解押申请时向汇银收款地址转账 → 详情页应展示关联仓单信息与商品明细。
3. **汇银放款**：SCF 质押信息 → 待放款记录「放款」→ 凭据验证 → 跳转详情页，仓单卡应含核定金额/年化利率/借款周期/锁仓商品明细；完成后钱包「记录」Tab 与质押池状态联动一致。
4. **商户还款**：质押池「查看审核结果 · 确认还款」→ 凭据验证 → 跳转详情页，仓单卡应含解押代币数量/核定本息/最晚还款日期/解锁商品明细。
5. **异常兜底**：直接访问不存在的 `/transfer/xxx` → 展示「未找到该笔转账记录」空态；「跳过等待」快进到链上成功。
6. **文案清理回归**：质押池/SCF 质押/解押/逾期/池钱包/总览、钱包激活向导、转账面板、文件预览、企业信息弹窗——确认解释性小字已去除且无空白错位、无 JSX 渲染异常；验证码回显、锁定提示、拦截横幅、安全警示仍在。
7. **回归**：`npx tsc --noEmit` 本次相关文件零错误；受影响 10+ 路由 HTTP 200。

## 五、PRD 同步说明

`public/prd/warehouse-tokenization-prd.md` 已同步：

- 版本历史新增 **V9.25** 完整条目（转账详情页 + 文案清理；V9.24 条目为工作区收编内容）。
- **5.3.2 质押流程第 3 步（汇银放款）**：补「跳转转账详情页看链上进度」。
- **5.3.3 第 5 步（用户还款）**：凭据行补转账详情页说明；流程行改「先跳转转账详情页」。
- **5.8 钱包模块「转账」行**：改「验证通过后跳转转账详情页」口径。
- **5.8 新增两节**：「转账详情页（V9.25）」完整交互与实现口径；「仓单专项页面提示文案清理（V9.25）」范围与保留项清单。
