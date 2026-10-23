# 2026-10-22 feat 钱包支付密码全面替换为 2FA 验证（V9.39）

## 一、变更概要

MPC 钱包三处转账凭据的第二因子由「支付密码（6 位数字）」全面替换为「**2FA 动态验证码（RFC 6238 TOTP）**」：创建钱包不再设置支付密码，改为绑定 2FA 验证器（伪 QR + 手输密钥 + 推荐验证器工具文案）；恢复钱包改为三因子（邮箱验证码 + 2FA 码 + 钱包口令）；钱包内转账 / 汇银放款 / 商户还款凭据弹窗只填 2FA 码即可完成转账；安全面板「修改支付密码」下线，新增「重新绑定 2FA」三步换绑。凭据连续错误锁定机制（3 次锁 30 分钟）原样迁移到 2FA 码。

## 二、需求详情

> 钱包的支付密码修改为 2FA 验证，用户在创建钱包的时候不用设置支付密码了，变更成需要绑定 2FA（提示用户可以下载使用图片中的推荐的工具），钱包其他的创建流程不变。用户在恢复钱包的时候需要填写 2FA 验证码、校验邮箱验证码完成恢复。用户在转账的时候只需要填写 2FA 验证码就可以完成转账（包括汇银放款、商户还款、钱包内转账）。

- 已确认口径：恢复流程**保留钱包口令校验**（三因子）；2FA 错误**沿用 3 次锁 30 分钟机制**。
- **数据层**：新增共享 TOTP 工具 `src/lib/totp.ts`（SHA-1/HMAC 纯 JS，30 秒周期 / 6 位 / ±1 窗口，演示后门码 123456 与登录 2FA 同口径；存量登录两份副本不迁移）。`MpcWalletAccount` 删 `paymentPassword/paymentPasswordFailedAttempts/paymentPasswordLockedUntil`，增 `totpSecret/totpBoundAt/twoFaFailedAttempts/twoFaLockedUntil`；`WALLET_VERSION` 升至 **5**（旧版含支付密码存档重置为未激活）。
- **2FA 密钥保管库**：新增 `starrysea_mpc_wallet_2fa_vault`（模拟服务端留存，与口令保管库对称）——本地钱包存档被清后恢复流程仍可校验动态码，且**沿用保管库原密钥重建**（验证器 App 无需重绑；无登记时生成新密钥兜底）。
- **创建向导**（step2）：支付密码块 → 「绑定 2FA 验证器」块——系统生成 Base32 密钥（32 位），展示伪 QR 点阵（共享组件 `totp-qr-code.tsx`）+ 手输密钥（可复制）+ **推荐验证器工具文案列表**（iOS 首选 iCloud 钥匙串「密码」App、次选 Microsoft Authenticator / 2FAS；国行 Android 首选 Microsoft Authenticator、次选 腾讯身份验证器；鸿蒙 NEXT 首选《OTP Token》/《离线验证器》、次选 腾讯身份验证器微信小程序版 / 华为易出境 APP）+ 动态码输入（`verifyTOTP` 本地即时校验）；口令块保留不变。
- **恢复向导**（step2）：2FA 动态码（耗时前 `verifyRecoveryTwoFaCode` 预校验快速失败）+ 钱包口令（`verifyRecoveryPassphrase`，新增显隐切换）。
- **三处凭据弹窗**：钱包转账面板（`credTwoFaCode`）、商户还款（`repayTwoFaCode` → `confirmRedemptionRepayment({emailCode, twoFaCode})`）、汇银放款（`releaseTwoFaCode` → `releasePledgeHkdap({emailCode, twoFaCode})`）——统一走 `verifyWalletTwoFaCode`（含失败计次锁定）。
- **锁定机制**：`TWOFA_MAX_ATTEMPTS=3` / `TWOFA_LOCK_MS=30min`；`wallet-payment-password-lock-notice.tsx` 删除 → `wallet-twofa-lock-notice.tsx`（`useTwoFaLock` / `WalletTwoFaLockNotice`）；红条文案「2FA 验证码连续输入错误 3 次，已锁定，请于 HH:MM 后重试」。
- **安全面板**：账户卡新增「2FA 验证器 已绑定 · 日期」徽章；「重新绑定 2FA」三步弹窗（① 当前动态码授权走 `verifyWalletTwoFaCode` 统一计次 → ② 新密钥伪 QR + 手输 + 新动态码 → ③ 完成），`rebindWalletTwoFa(kind, {newSecret, newCode})` 换绑同步本地存档 + 保管库；锁定期内置灰。
- **转账详情页**：「安全验证」行文案改「邮箱验证码 + 2FA 验证码 已通过」。
- **演示重置**：`WAREHOUSE_DEMO_KEYS` 补清口令与 2FA 双保管库（修复 V9.18 以来口令保管库未纳入重置的历史遗漏）。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/lib/totp.ts` | 新增 | 共享 RFC 6238 TOTP（generateBase32Secret / generateTOTP / verifyTOTP / generateOtpAuthUrl / DEMO_TOTP_CODE） |
| `src/lib/mpc-wallet.ts` | 修改 | 账户字段 2FA 化、WALLET_VERSION=5、2FA 保管库、verifyWalletTwoFaCode / rebindWalletTwoFa / createWalletTwoFaSecret / verifyRecoveryTwoFaCode 等；删 updateWalletPaymentPassword |
| `src/lib/warehouse-tokenization.ts` | 修改 | releasePledgeHkdap / confirmRedemptionRepayment 凭据参数 paymentPassword → twoFaCode |
| `src/lib/warehouse-demo-reset.ts` | 修改 | 重置 key 补口令保管库 + 2FA 保管库 |
| `src/components/wallet/totp-qr-code.tsx` | 新增 | 共享伪 QR 点阵组件（seed 点阵 + 三定位角） |
| `src/components/wallet/wallet-twofa-lock-notice.tsx` | 新增 | 2FA 锁定 hook + 红条组件 |
| `src/components/wallet/wallet-payment-password-lock-notice.tsx` | 删除 | 被 2FA 版替代 |
| `src/components/wallet/wallet-activation-panel.tsx` | 修改 | 创建 step2 绑定 2FA 块（密钥/伪QR/推荐图/动态码）+ 恢复 step2 三因子 |
| `src/components/wallet/wallet-security-panel.tsx` | 重写 | 2FA 绑定徽章 + 重新绑定 2FA 三步弹窗 |
| `src/components/wallet/wallet-transfer-panel.tsx` | 修改 | 凭据弹窗支付密码 → 2FA 动态码 |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 修改 | 还款弹窗 2FA 凭据 |
| `src/app/scf/pledges/page.tsx` | 修改 | 放款弹窗 2FA 凭据 |
| `src/app/transfer/[id]/page.tsx` | 修改 | 安全验证行文案 |
| `src/app/issuer/warehouse/wallet/page.tsx` / `src/app/scf/wallet/page.tsx` | 修改 | 注释口径 |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | V9.39 版本历史 + 5.8 全节 + 流程图 + 演示路径同步 |

## 四、测试要点

1. **创建**：`/issuer/warehouse/wallet` 清档后走三步——step2 出现「绑定 2FA 验证器」（伪 QR + 密钥 + 推荐工具文案列表）；动态码输错拦截、输 123456 通过；口令保留；强制下载口令文件后进钱包；localStorage `starrysea_mpc_wallets` 含 `totpSecret`、无 `paymentPassword`，2FA 保管库同步。
2. **转账**：钱包内转账凭据弹窗 = 邮箱码 + 2FA 码，通过后跳 `/transfer/[id]` 六段进度；「安全验证」行显示「邮箱验证码 + 2FA 验证码 已通过」。
3. **放款/还款**：`/scf/pledges` 放款、`/issuer/warehouse/pledge-pool` 还款弹窗凭据区同为 2FA 口径，提交后跳转账详情页。
4. **恢复**：清 `starrysea_mpc_wallets`（留保管库）→ 恢复入口 → 邮箱码 → 2FA 码 + 口令三因子 → 15 秒加载 → 恢复成功且 `totpSecret` 沿用原值。
5. **重绑**：安全面板「重新绑定 2FA」——错码提示剩余次数、连错 3 次锁定；正确路径三步完成后存档与保管库同步新密钥、徽章日期更新。
6. **锁定**：锁定期内三处凭据弹窗与安全面板确认按钮置灰 + 红条「2FA 验证码连续输入错误 3 次…」。
7. 全域 grep「支付密码/paymentPassword」：仅剩说明性历史注释，无功能引用；tsc 相关文件零错误。

## 五、PRD 同步说明

`public/prd/warehouse-tokenization-prd.md`：① 版本历史新增 **V9.39** 行（全局水位线递增：V9.38 → V9.39）；② 5.8 激活流程第 2 步改「绑定 2FA 验证器」全描述 + 新增「恢复流程三因子」引注段 + 2FA 密钥保管库说明；③ 功能表「转账」行（凭据弹窗 2FA）、「安全」行（重新绑定 2FA + 徽章）；④ 锁定段改「凭据连续错误锁定（V9.23 引入 · V9.39 起对 2FA 验证码生效）」；⑤ 转账详情页段/文案清理段/5.2.1 演示表/5.3.2 放款步骤/5.3.3 还款字段表/5.6.5 放款操作/业务联动 2-3/状态机表/11.1 旅程 C 全部凭据口径同步；⑥ 流程图说明 + 图 0（脑图）/图 1（创建）/图 2（恢复三因子）/图 3（重新绑定 2FA）Mermaid 源重写（桌面 PNG/SVG 渲染产物待重新导出）。
