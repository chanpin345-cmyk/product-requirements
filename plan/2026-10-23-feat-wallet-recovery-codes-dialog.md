# 2026-10-23 feat 创建钱包新增恢复码弹窗（V9.46）

## 一、变更概要

创建钱包第 2 步点「确认激活钱包」、全部校验通过后弹出「保存你的钱包恢复码」弹窗——恢复码是 **MFA 设备丢失时的唯一兜底凭据**。用户复制或下载恢复码后点「我已保存恢复码」，才正式开始创建钱包（进入约 15 秒加载态并落库）。弹窗不可关闭、不可跳过。

## 二、需求详情

> 点击确认后弹框出恢复码弹窗（恢复码：MFA 设备丢失时的唯一兜底——保存后点确认才能正式开始创建钱包），恢复码格式 `8E67B82D36 . D4EB5B995C . FC19AAD5B1 . 0D1EB4573E . 76675BAF71 . F07CA1 . 0193DA4856 . 2A28A93022 . AD4A08CB19 . 55628CA57C 7EB5`（支持复制、下载），最下面的按钮为「我已保存恢复码」，用户点击后才能进入下一步。

- **数据层** `src/lib/mpc-wallet.ts`：
  - `generateRecoveryCodes()`——100 位大写十六进制按 **10/10/10/10/10/6/10/10/10/14** 分组、「 . 」连接（末组 10 位后接一空格），共 10 组，与需求样例格式逐位对齐（实测 128 字符、正则校验通过）。
  - `buildRecoveryCodesFile()`——TXT 下载文件（钱包标识/账户类型/绑定邮箱/钱包恢复码/生成时间/版本 + 保管提示），文件名 `wallet-recovery-codes-<account>.txt`。
  - `MpcWalletAccount` 新增可选字段 `recoveryCodes`；`activateWallet` 新增可选入参 `recoveryCodes`。
  - 新增「**恢复码保管库**」`starrysea_mpc_wallet_recovery_codes_vault`（与口令/身份验证器/地址保管库对称）——`readRecoveryCodesVault` / `saveRecoveryCodesToVault` / `getWalletRecoveryCodes`；创建时登记，**恢复钱包沿用同一组恢复码**（不二次弹窗；保管库无登记时不生成，兼容历史存档）。
  - `resetMpcWallets` 补 `removeItem(RECOVERY_CODES_VAULT_KEY)`；`warehouse-demo-reset.ts` 的 `WAREHOUSE_DEMO_KEYS` 补清；`WALLET_VERSION` 维持 6（新增可选字段向后兼容，不重置既有钱包）。
- **UI** `src/components/wallet/wallet-activation-panel.tsx`：
  - `handleActivate` 校验全部通过后 → 生成恢复码 + 打开弹窗（不再直接创建）；新增 `confirmRecoveryAndActivate`——点「我已保存恢复码」才 `runProvisioning('create')` + `activateWallet(带 recoveryCodes)`。
  - 恢复码弹窗（`Dialog`，`showCloseButton={false}` + `onOpenChange` 空实现）：标题「保存你的钱包恢复码」+ 用途说明（MFA 设备丢失唯一兜底 / Starrysea 不留副本无法重发）+ 恢复码展示区（等宽字体、可全选）+ **复制按钮**（clipboard）+ **下载按钮**（.txt）+ 红色警示条（仅展示一次、勿分享）+ 底部主按钮「**我已保存恢复码**」。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/lib/mpc-wallet.ts` | 修改 | generateRecoveryCodes / buildRecoveryCodesFile / recoveryCodes 字段 / 恢复码保管库 / 重置补清 |
| `src/lib/warehouse-demo-reset.ts` | 修改 | 重置 key 补恢复码保管库 |
| `src/components/wallet/wallet-activation-panel.tsx` | 修改 | 恢复码弹窗 + 创建流程 gate |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | 5.8 新增「钱包恢复码（V9.46）」规范段 + 激活流程 / 图0 / 图1 / 11.1 同步 + 版本历史 V9.46 |

## 四、测试要点

1. **弹窗时机**：step2 校验通过后弹恢复码窗，钱包此时**未创建**（localStorage accounts.merchant 为空、无加载态）。
2. **不可跳过**：ESC / 点遮罩均不关闭弹窗；仅「我已保存恢复码」可继续。
3. **格式**：恢复码 128 字符，正则 `^[0-9A-F]{10}( \. [0-9A-F]{10}){4} \. [0-9A-F]{6}( \. [0-9A-F]{10}){3} \. [0-9A-F]{10} [0-9A-F]{4}$` 匹配。
4. **复制/下载**：复制 toast「恢复码已复制」；下载 `wallet-recovery-codes-merchant.txt`。
5. **确认后**：进入「钱包创建中」约 15s → 激活成功 → 账户 `recoveryCodes` 落库 + 保管库同步一致 → step3 强制下载口令文件。
6. **恢复沿用**：清本地存档（保留保管库）走三因子恢复 → 恢复码与地址均沿用、恢复流程不二次弹恢复码窗。
7. 回归：口令文件强制下载 gate、转账/放款/还款凭据不受影响；tsc 相关文件零错误。

## 五、PRD 同步说明

PRD 5.8：激活流程第 2 步后插入「V9.46 恢复码弹窗」环节；新增「钱包恢复码（V9.46）」规范段（触发时机/格式/弹窗内容/下载文件/存储与恢复/后续演进——正式环境恢复流程应支持恢复码替代动态码，本期仍以身份验证器动态码为准）；图 0 脑图创建分支补「恢复码弹窗」节点、图 1 创建流程加 RC 节点与保管库登记、11.1 演示路径补恢复码弹窗步骤；版本历史新增 V9.46。
