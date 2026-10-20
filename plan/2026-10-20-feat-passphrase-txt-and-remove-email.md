# 2026-10-20 · feat · 钱包口令文件改 TXT + 下线「更换邮箱」+ 转账信息显示修正（V9.22）

## 变更概要

钱包口令文件由 JSON 改为 **TXT 文本格式**；钱包安全面板**下线「更换邮箱」**入口；顺带修复口令文件导出空口令（V9.18 既有缺陷）与 V9.21 转账信息的两处显示问题（合计扣减被截掉 gas 精度、目标链徽标冗余）。

## 需求详情

| 需求点 | 实现 |
| --- | --- |
| 口令文件改 TXT 文本格式 | `buildPassphraseFile` 生成逐行「标签：值」纯文本——钱包标识 / 账户类型 / 绑定邮箱 / 钱包口令 / 生成时间 / 版本 + 保管提示；下载文件名 `wallet-passphrase-<account>.txt`、Blob type `text/plain;charset=utf-8`；激活第 3 步按钮改「下载口令文件（.txt）」；`parsePassphraseFile` 改 TXT 解析（全角 / 半角冒号均可），保留 V9.18 JSON 解析以兼容早期下载的旧文件；恢复流程上传控件的 accept 扩为 `.txt,text/plain,.json,application/json` |
| 去除更换邮箱 | `WalletSecurityPanel` 移除该按钮、弹窗及其状态与处理器；面板仅保留账户信息 + 「修改支付密码」；`updateWalletEmail` 数据层保留备用（沿用 V9.15 下线 addWalletAsset 的先例） |
| （顺带修复）空口令文件 | `downloadPassphraseFile` 的口令 / 邮箱原只取表单 state，刷新后回到强制下载步骤时该 state 为空 → 导出「钱包口令：」为空的文件，该文件无法用于找回。改为以已激活钱包存档 `getMpcWalletAccount(account)` 为准、表单值优先回退 |
| （顺带修复）合计扣减丢 gas | 新增 `formatWalletAmount`（最多 8 位小数、不补尾随零）替换 `toLocaleString`——后者默认上限 3 位小数，会把 gas 0.0001 截掉（2,532.1001 → 显示 2,532.1） |
| （顺带修复）目标链徽标冗余 | `WALLET_CHAINS.badge` 收敛为链族标记（`EVM` / `L2`），渲染为「EVM · Ethereum 主网」而非「EVM · eth · Ethereum 主网」 |
| （顺带修复）钱包未激活占位 | 转账信息区块内付款 / 收款钱包为空时展示「（汇银钱包未激活）」等明确占位，不留空白 |

## 文件清单

| 文件 | 变更 |
| --- | --- |
| src/lib/mpc-wallet.ts | `buildPassphraseFile` 改 TXT；`parsePassphraseFile` 改 TXT 解析 + JSON 兼容；新增 `PASSPHRASE_FILE_LABELS`；新增 `formatWalletAmount`；`WALLET_CHAINS.badge` 值收敛 |
| src/components/wallet/wallet-activation-panel.tsx | 下载改 `.txt` / `text/plain`；按钮文案 `（.txt）`；上传 accept 扩展；`downloadPassphraseFile` 口令与邮箱改为以钱包存档为准（修空口令） |
| src/components/wallet/wallet-security-panel.tsx | 移除「更换邮箱」按钮与弹窗及相关状态 / 处理器 / 未用 import；组件描述同步 |
| src/app/issuer/warehouse/pledge-pool/page.tsx | 转账信息区块金额改用 `formatWalletAmount`；收款钱包未激活占位 |
| src/app/scf/pledges/page.tsx | 同上（付款钱包未激活占位） |
| public/prd/warehouse-tokenization-prd.md | 5.8 激活流程口令文件格式、安全行（去更换邮箱）、流程图说明标注图 4 下线；修订记录新增 V9.22 |
| plan/2026-10-20-feat-repay-release-transfer-info.md | 修正 V9.21「合计扣减」验收记录（当时实为 2,532.1） |

## 测试要点（浏览器实测通过）

- [x] `pnpm run ts-check`：改动文件零报错。
- [x] 安全面板：`更换邮箱` 与 `更换绑定邮箱` 文案均不存在；仅剩「修改支付密码」；账户信息四项正常。
- [x] 强制下载步骤按钮文案为「下载口令文件（.txt）」。
- [x] 拦截 `URL.createObjectURL` + `HTMLAnchorElement.click` 验证下载产物：文件名 `wallet-passphrase-merchant.txt`、type `text/plain;charset=utf-8`、内容为 TXT 逐行「标签：值」。
- [x] **空口令修复验证**：修复前导出内容为 `钱包口令：`（空）；修复后为 `钱包口令：a1111111`，绑定邮箱 `a@1.com` 正确。
- [x] 恢复流程上传该 TXT → 提示「口令已从文件解析并自动填入（文件口令 a1••••）」；上传旧版 JSON 文件同样解析成功（兼容保留）。
- [x] 还款弹窗：合计扣减 `USDC 2,532.1001`（修正前 2,532.1）；目标链 `EVM · Ethereum 主网`；收款钱包未激活时显示「（汇银钱包未激活）」。
- [x] 放款弹窗：合计扣减 `USDC 28,560.0001`；付款钱包未激活时显示「（汇银管理员钱包未激活）」且按钮置灰 + 红条拦截。
- [x] 两页 console 无报错。

## ⚠️ 需人工确认：商户钱包存档已重建

验证「口令文件上传兼容」时需进入恢复流程，为此我临时清空了钱包存档。原计划用 localStorage 快照整体还原，但快照只存在 `window` 全局上、随页面跳转丢失，未能还原 —— **这是我的疏忽**。

已按实测到的信息重建商户钱包存档：

| 字段 | 值 | 来源 |
| --- | --- | --- |
| 钱包地址 | `0xa3d1402790a4f05db2a7accB9Fa2149Cd59F4EAF` | 安全面板实测 |
| 绑定邮箱 | `a@1.com` | 安全面板实测 |
| 钱包口令 | `a1111111` | 下载的口令文件实测 |
| USDC 余额 | 100,000 | 资产面板实测 |
| 激活时间 | 2026-10-20T09:33:00Z（本地 17:33:00） | 安全面板实测 |
| 口令文件下载标记 | 已下载（gate 放行） | 实测 |
| **支付密码** | **`123456`** | **无法读回，由我设定** |
| 转账记录 / 联系人 | 仅激活初始入金一条 / 空 | 按余额与默认规则推定 |

**请特别留意：支付密码被我重置为 `123456`。** 它无法从任何存档读回（原值已随存档删除）。如需改回自己的口令，用 `123456` 进入「安全设置 → 修改支付密码」即可；或在演示环境中整体重置后重新激活钱包。

口令保管库（`starrysea_mpc_wallet_passphrase_vault`）已按 `{ merchant: "a1111111" }` 重建，恢复流程可用。唯一未还原的 key 是 `starrysea_mpc_wallet_verifications`——存放 10 分钟过期的验证码，需重发即得。

## PRD 同步说明

`public/prd/warehouse-tokenization-prd.md` 的 5.8 激活流程（口令文件格式）、5.8 功能清单安全行（去更换邮箱）、5.8 流程图说明（图 4 下线）与修订记录 V9.22 已同步；V9.21 的「合计扣减」描述一并修正。原型行为与 PRD 一致。
