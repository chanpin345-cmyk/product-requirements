# 2026-09-02 解质押还款改为第三方托管钱包系统转账 + 还款钱包地址录入（V4.4）

## 一、变更概要

解质押流程三处迭代（与质押流程 V4.2 的托管放款改造对齐，形成「托管钱包系统进出双向线下转账」一致口径）：

1. **发起解质押第 2 步新增「还款钱包地址」必填录入**：默认预填质押申请登记的稳定币接收钱包（可修改），校验非空。
2. **SCF「核算审核」弹窗新增还款钱包地址展示**：完整展示 + 一键复制 + 地址一致性核对提示。
3. **用户还款改为「第三方托管钱包系统线下转账 + 标记已还款」**：移除钱包签名转账，改为回填托管还款流水号。

## 二、需求详情

- **数据层**（warehouse-tokenization.ts）：
  - `RedemptionRecord` 新增 `repayWalletAddress`（申请时登记的还款钱包地址）、`repayCustodyRefNo`（托管还款流水号）；移除 `repayTxHash`；`repayFromWallet` 语义改为「还款钱包地址」。
  - `redeemPledge` / `resubmitRedemption` 的 opts 增加 `repayWalletAddress`（必填）。
  - `confirmRedemptionRepayment` 参数由 `{ signerWallet, walletAddress, txHash }` 改为 `{ custodyRefNo }`——语义改为「标记已还款」；`walletMatched` 改为按 `repayWalletAddress` 与质押登记地址预校验（供汇银确认回款人工核对）。
  - 演示种子：4 条已还款/已解押记录补 `repayWalletAddress`/`repayCustodyRefNo`（CUST-Rxx-HYSC 格式），2 条 cancelled 申请单补 `repayWalletAddress`。
- **发行方质押池页**：
  - 解押弹窗第 2 步在日期/预估行下方新增「还款钱包地址」输入（Label + 预填 + 托管转账说明）；弹窗描述同步；提交校验非空；驳回重提预填原地址。
  - 「查看审核结果 · 确认还款」弹窗重做：移除签名钱包选择与琥珀色地址提醒，改为蓝色「还款钱包地址（申请时登记）」区块（可复制 + 托管转账说明）+「第三方托管钱包系统还款转账流水号」必填输入；确认按钮「核对无误 · 标记已还款 ×××」。
  - 解押链上记录还款行改为「第三方托管钱包系统（线下操作）· 还款钱包（可复制）→ 质押池 · 金额 · 托管流水号（可复制）」。
- **SCF 解质押信息页**：核算审核弹窗申请信息区新增「还款钱包地址（用户申请登记）」行（CopyableValue + 一致性核对提示）；展开区「③ 用户还款」改为托管口径（还款钱包 + 托管流水号）；确认回款弹窗「还款 TxHash」行改「托管还款流水号」，来源钱包回退显示 `repayWalletAddress`。

## 三、文件清单

| 文件 | 变更 |
|---|---|
| `src/lib/warehouse-tokenization.ts` | RedemptionRecord 字段三改、redeemPledge/resubmitRedemption/confirmRedemptionRepayment 签名与语义、种子数据 |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 解押第 2 步地址录入（state/校验/预填/重提回填）、还款弹窗托管重做、链上记录口径 |
| `src/app/scf/redemptions/page.tsx` | 核算审核弹窗还款地址展示、展开区与确认回款弹窗托管口径 |
| `public/prd/warehouse-tokenization-prd.md` | V4.4 版本记录 + 5.3.3 第 2/4 步字段表 + 第 5 步与 5.6.5 核对口径 |

## 四、测试要点

1. **申请**：还款钱包默认预填质押接收钱包；清空提交被拦截（toast「请录入还款钱包地址」）；填写后随申请落库 `repayWalletAddress`。✅ 已验证（0xPayW...allet）。
2. **核算审核**：弹窗展示「还款钱包地址（用户申请登记）」+ 复制按钮 + 一致性提示。✅ 已验证。
3. **还款**：弹窗展示登记地址（只读可复制）+ 托管流水号输入（无签名钱包下拉）；空流水号被拦截；填流水号标记后 `repaid` + `repayCustodyRefNo` + `repayFromWallet` 落库、无 repayTxHash；walletMatched 按地址预校验（测试用不一致地址 → false，SCF 显示「不一致 · 需核实」徽章）。✅ 已验证。
4. **确认回款**：弹窗核对托管流水号 + 来源钱包（不一致徽章正确显示）；确认后 `settled` + 仓单 `redeemed` + 双指令 done。✅ 已全链路验证。
5. 发行方链上记录展示托管流水号与还款钱包。✅ 已验证。
6. TS/ESLint 全部通过；控制台无报错（曾出现 webpack HMR 缓存导致的 CopyableValue 假报错，清缓存重启后消失）。✅

## 五、PRD 同步说明

- `public/prd/warehouse-tokenization-prd.md`：V4.4 版本记录；5.3.3 第 2 步字段表新增「还款钱包地址」行、第 4 步整体重写为托管转账口径（字段表：核定本息/还款钱包只读/托管流水号必填）；第 5 步与 5.6.5 核算审核/确认回款操作核对项更新。
- 嵌入式 PRD（prd-docs.ts）旅程节点为流程级描述，托管口径已在 V4.2 版本对齐，本轮节点文案不涉及（解押节点描述为「确认还款（按核定金额）」，与托管模式不冲突）。
