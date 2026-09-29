# 托管门户事件流水与地址持仓新增 Token 合约/链列（V8.7 修订九）

## 1. 变更概要

托管门户总览事件流水表与地址持仓明细表新增「Token 合约」「链」两列，TxHash、三地址卡托管地址、持仓页托管地址由「一键复制」升级为「区块浏览器跳转链接」（新窗口打开区块浏览器详情页）。

- 变更类型：feat
- 影响范围：托管门户（/custody 总览、/custody/holdings 地址持仓）、共享数据层（custody-ledger.ts）、新增共享组件（explorer-link.tsx）
- 需求来源：用户投喂——托管门户各表格补 Token 合约与链信息，哈希/地址可跳转区块浏览器查看

## 2. 需求详情

- **数据层**：CustodyEvent 新增 `tokenContract`（Token 合约地址）与 `chain`（所在链，默认 starrysea）可选字段，铸造交付事件自 `mintDelivery.contractAddress/chain` 推导，其余事件类型同步携带；getCustodyAddressHoldings 持仓行同步透传两字段
- **总览页（/custody）**：事件流水表在「仓单/代币」与「数量」列之间新增「Token 合约」「链」两列（Token 合约为区块浏览器链接，无合约时显示「—」）；TxHash 由一键复制改区块浏览器跳转；三地址卡托管地址由一键复制改区块浏览器跳转
- **地址持仓页（/custody/holdings）**：明细表新增「Token 合约」「链」两列；Tab 顶部托管地址由一键复制改区块浏览器跳转；空态 colSpan 与合计行 colSpan 同步调整
- **新增共享组件**：`src/components/warehouse/explorer-link.tsx`（ExplorerLink）——截断展示完整哈希/地址（6+4）+ 外链跳转按钮，kind 支持 tx / token / address 三类
- 校验规则变化：无
- 角色职责变化：无

## 3. 文件清单

| 文件 | 变更 |
| --- | --- |
| src/lib/custody-ledger.ts | CustodyEvent 新增 tokenContract/chain 字段，deriveEvents 各事件类型透传，holdings 行透传 |
| src/components/warehouse/explorer-link.tsx | 新增 ExplorerLink 区块浏览器跳转组件 |
| src/app/custody/page.tsx | 三地址卡地址与流水 TxHash 改 ExplorerLink；流水表新增 Token 合约/链两列 |
| src/app/custody/holdings/page.tsx | 托管地址改 ExplorerLink；明细表新增 Token 合约/链两列 |
| public/prd/warehouse-tokenization-prd.md | 5.7 章代币总览/地址持仓口径同步 + V8.7 行追加同批修订（九） |
| plan/2026-09-29-1555-feat-custody-token-contract-chain-columns.md | 本文件 |

## 4. 测试要点

- /custody 总览：流水表出现 Token 合约/链两列，铸造行 Token 合约可点击跳转区块浏览器，TxHash 可跳转
- 三地址卡托管地址可跳转区块浏览器（原复制按钮位置替换）
- /custody/holdings：三个 Tab 明细表均出现 Token 合约/链列，托管地址可跳转；空地址 Tab 空态文案与合计行对齐正常
- `pnpm ts-check` 通过

## 5. PRD 同步说明

- public/prd/warehouse-tokenization-prd.md 5.7 章「代币总览」「地址持仓」两条更新列结构与跳转口径；「原型入口」行同步
- 版本记录 V8.7 行追加「同批修订（九）」
