# 2026-09-02 仓单系统钱包地址完整展示（去演示截断形态）（V4.5）

## 一、变更概要

仓单代币化相关交互原型页面中的钱包地址信息由截断缩略形态（如 `0x9Wx4...F3b2`）统一替换为完整 42 位地址展示；链上记录中 TxHash 的 `slice(0,18)…` 截断展示同步改为完整展示。

## 二、需求详情

- **演示地址全量替换**（5 个地址，保持彼此可区分）：
  - 用户钱包 `0x9Wx4...F3b2` → `0x9Wx4A7c2E8bD51F3a6C09e42B7d85A1c6F3b2E9d4`
  - 第二用户钱包 `0x7Kq3...N8w6` → `0x7Kq3C9f1B4aD82E6d05A37b8N8w6C2e91F4a7D0b8`
  - 到期处置钱包 `0x5tR2...K9m4` → `0x5tR28e4B1aC73F9d26E80b5K9m4A3c7D1f6E2b9a`
  - WalletConnect 演示 `0x6F2e...a8D1` → `0x6F2eB3a9C41dE87f50A28c6a8D1D4b9E7f3C5a2d`
  - OKX Wallet 演示 `0x8A4c...B3e7` → `0x8A4cD7e2F59bA03c61B94d8B3e7E6a2C8f1D7e5b`
  - 汇银质押池托管地址 `0xHuiyin-PledgePool-0x7b6A…5fE2` → `0x7b6A5fE2C8d93A1b40E6f2D7a95c1B83e0F4a6D9`
- **覆盖范围**：数据层种子 49 处（issuerWalletAddress / deliveredWallet / stablecoinWalletAddress / repayWalletAddress / transferSignerWallet 等）、发行方工作台模拟连接地址、质押池转币模拟地址、消息中心样例、中介铸币任务描述、正文中的质押池托管地址。
- **TxHash 展示**：CopyableValue 的 `display` 截断参数移除，入池/代币返还 TxHash 完整展示（复制值本就是完整值，行为不变）。
- **保留缩略**：表单 placeholder（「如 0x9Wx4...」输入提示）与 toast 临时提示中的缩略形态保留——不属于「信息展示」。

## 三、文件清单

| 文件 | 变更 |
|---|---|
| `src/lib/warehouse-tokenization.ts` | 种子 49 处地址替换 |
| `src/app/issuer/warehouse/page.tsx` | 模拟连接地址 3 处 |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 转币模拟地址 + 托管地址完整化（4 处） |
| `src/components/common/notification-center.tsx` | 消息样例地址 |
| `src/components/common/notification-center-page.tsx` | 消息样例地址 |
| `src/lib/intermediary-task-assignments.ts` | 铸币任务描述地址 |
| `public/prd/warehouse-tokenization-prd.md` | V4.5 版本记录 + 5.3.1 完整展示口径强化 |

## 四、测试要点

1. 发行方质押池展开历史：地址为完整 42 位（`0x9Wx4A7c2E8bD51F3a6C09e42B7d85A1c6F3b2E9d4`）、质押池托管地址完整。✅ 已验证。
2. 发行方工作台铸币钱包行完整展示、无 `0x9Wx4...` 缩略残留。✅ 已验证。
3. SCF 审批弹窗稳定币收款地址完整展示（两行完整显示 + 复制按钮）。✅ 已验证（截图）。
4. 全局 grep 无截断地址残留（placeholder 除外）。✅
5. TS/ESLint 通过、控制台无报错。✅

## 五、PRD 同步说明

- `public/prd/warehouse-tokenization-prd.md`：V4.5 版本记录；5.3.1「地址/凭证一键复制」条目升级为「完整 42 位地址与完整 TxHash 不缩略截断，演示数据与展示层全量对齐」。
- 嵌入式 PRD（prd-docs.ts）无地址字面量，无需改动。
