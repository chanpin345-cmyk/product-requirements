# 2026-10-23 feat 钱包 2FA 文案改「身份验证器」+ 下线「安全」模块（V9.44）

## 一、变更概要

钱包模块两处调整：① 全部用户可见「2FA」字样统一改为「**身份验证器**」（组合词按语境收敛：验证码/动态码/密钥/绑定/锁定等）；② 下线钱包页面的「**安全**」模块——`WalletDashboard` 由六 Tab 收敛为五 Tab（资产/转账/收款/记录/联系人），删除安全面板组件。

## 二、需求详情

> 钱包模块中的 2fa 相关字样修改为「身份验证器」；去掉钱包页面中的「安全」模块。

- **文案替换范围（仅钱包模块用户可见字样）**：
  - 激活向导：步骤指示「绑定 2FA 与口令」→「绑定身份验证器与口令」、绑定块标题「绑定 2FA 验证器」→「绑定身份验证器」、动态码 Label/占位、错误提示、恢复步骤「2FA 验证码与口令」→「身份验证器验证码与口令」。
  - 三处凭据弹窗（钱包转账 / 汇银放款 / 商户还款）：Label 与占位「2FA 验证码 / 2FA 动态验证码」→「身份验证器验证码」、锁定 toast「2FA 已锁定」→「身份验证器已锁定」、错误提示。
  - 数据层锁定文案 `getTwoFaLockMessage`「2FA 验证码连续输入错误…」→「身份验证器验证码连续输入错误…」；转账详情页「安全验证」行「邮箱验证码 + 2FA 验证码已通过」→「…身份验证器验证码已通过」。
  - 相关注释（mpc-wallet / warehouse-tokenization 凭据注释 / 页面头注释）同步。
- **保持不变**：代码内部标识符（`totpSecret` / `verifyWalletTwoFaCode` / `TWOFA_MAX_ATTEMPTS` / `starrysea_mpc_wallet_2fa_vault` / 组件文件名 `wallet-twofa-lock-notice.tsx` / `totp-qr-code.tsx`）；推荐验证器工具文案里的 App 名「**2FAS**」；WMS 联合登录「免密免 2FA」（非钱包模块）；**平台登录 2FA 全链路**（`auth-context` / `admin` / `intermediary-auth` / `support-tickets` / `two-factor-*` ——V9.39 已定「存量登录 2FA 不迁移」，独立于 MPC 钱包）。
- **下线「安全」模块**：`wallet-dashboard.tsx` 移除 `security` TabsTrigger 与 TabsContent、删 `WalletSecurityPanel` import 与 `ShieldCheck` 图标；删除文件 `src/components/wallet/wallet-security-panel.tsx`（账户信息卡 + 「重新绑定身份验证器」三步弹窗）。换绑能力数据层 `rebindWalletTwoFa` 保留备用（暂无界面入口）；账户信息（钱包地址 / 绑定邮箱）由汇总卡与「收款」Tab 承载。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/lib/mpc-wallet.ts` | 修改 | 锁定文案 + 注释 2FA→身份验证器 |
| `src/lib/warehouse-tokenization.ts` | 修改 | 放款/还款凭据注释文案 |
| `src/components/wallet/wallet-activation-panel.tsx` | 修改 | 创建/恢复向导全部 2FA 文案（含修复合成词与 2FAS 保护） |
| `src/components/wallet/wallet-transfer-panel.tsx` | 修改 | 转账凭据弹窗文案 |
| `src/components/wallet/wallet-twofa-lock-notice.tsx` | 修改 | 注释文案（文件名保留） |
| `src/components/wallet/totp-qr-code.tsx` | 修改 | 注释文案 |
| `src/components/wallet/wallet-dashboard.tsx` | 修改 | 移除安全 Tab + 面板 import |
| `src/components/wallet/wallet-security-panel.tsx` | **删除** | 安全模块整体下线 |
| `src/app/transfer/[id]/page.tsx` | 修改 | 安全验证行文案 |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` / `src/app/scf/pledges/page.tsx` | 修改 | 还款/放款凭据弹窗文案 |
| `src/app/issuer/warehouse/wallet/page.tsx` / `src/app/scf/wallet/page.tsx` / `src/app/wallet/page.tsx` / `src/contexts/demo-mode-context.tsx` | 修改 | 六 Tab→五 Tab 注释/描述 |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | 5.8/5.9/11.1 文案 + 功能清单五 Tab + 图0/图3 下线标注 + 版本历史 V9.44 |

## 四、测试要点

1. **文案**：钱包创建 step2 标题「绑定身份验证器」、动态码 Label「身份验证器验证码」；转账/放款/还款凭据弹窗 Label 与占位、锁定 toast 均为「身份验证器」；转账详情页「邮箱验证码 + 身份验证器验证码 已通过」；全域钱包 UI 无「2FA」字样（App 名 2FAS 除外）。
2. **安全 Tab 下线**：钱包主界面仅五 Tab（无「安全」）；无控制台报错；`wallet-security-panel.tsx` 已删。
3. **回归**：创建 / 恢复 / 转账 / 放款 / 还款 / 锁定机制功能不变；登录 2FA（admin/intermediary/investor）文案与流程不受影响。
4. tsc：本次改动文件零错误（历史无关报错不属本次）。

## 五、PRD 同步说明

PRD 5.8：功能清单标题「六 Tab」→「五 Tab · V9.44 下线安全模块」，「安全」行改下线标注（rebindWalletTwoFa 保留备用）；锁定段去「安全面板重新绑定」表述；流程图说明与图 0 脑图「重新绑定身份验证器 图3」标注 V9.44 已下线、图 3 标题标注随安全模块下线保留历史参考；三处凭据/邮件/激活/转账详情文案 2FA→身份验证器；5.9 平台钱包与 11.1 演示路径「六 Tab」→「五 Tab」。历史版本行（V9.39/V9.41/V9.42）保留当时「2FA」描述不追溯。版本历史新增 V9.44。
