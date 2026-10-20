# 2026-10-20 · feat · 支付密码锁定 + 创建/恢复加载态 + 独立钱包后台（V9.23）

## 变更概要

三个需求一批交付：① 钱包支付密码连续输错 3 次锁定 30 分钟；② 钱包创建/恢复资料提交后先展示约 15 秒「创建中 / 恢复中」加载态，成功才落库；③ 新增独立门户「Starrysea 钱包后台」（纯钱包后台 + 独立登录页 + 演示控制台入口）。

## 需求详情

### ① 支付密码连续错误锁定

`verifyWalletPaymentPassword` 统一记录失败次数（所有消费点共用：还款 / 放款 / 转账 / 改密），**连续 3 次**即锁定 **30 分钟**。

- 锁定期内数据层一律返回失败，且**不消耗次数、不延长锁定**。
- **校验成功清零**失败次数并解除锁定；**锁定到期自动重置次数**（重新给满 3 次）。
- 三处凭据弹窗（还款 / 放款 / 转账）+ 安全面板「修改支付密码」：确认按钮**置灰** + 弹窗内红条「支付密码连续输入错误 3 次，已锁定，请于 HH:MM 后重试（约 N 分钟）」；点按处理器兜底拦截。
- 普通失败提示补「剩余 N 次尝试」，便于判断边界。
- 新增 `getPaymentPasswordLockState` / `getPaymentPasswordLockMessage` + 共享组件 `wallet-payment-password-lock-notice`（`usePaymentPasswordLock` hook + `WalletPaymentPasswordLockNotice` 红条）。
- 存档新增 `paymentPasswordFailedAttempts` / `paymentPasswordLockedUntil` **可选**字段——旧存档缺字段视为 0，**不触发 WALLET_VERSION 变更、不重置既有钱包**（避免像 V9.18 那样因加字段清空存档）。

### ② 创建 / 恢复「进行中」加载态

第 2 步提交后整卡切换为加载态，完成后才调用 `activateWallet` / `recoverWallet` 并进入下一步。

- **「钱包创建中」/「钱包恢复中」** + 环形 spinner + 进度条（0→100%）+ 四段递进文案：
  - 创建：生成 MPC 密钥分片 → 派生钱包地址 → 链上开户并写入初始资产 → 同步凭据与默认联系人
  - 恢复：核验找回凭据 → 重建钱包密钥分片 → 重新分配 MPC 地址 → 同步初始资产与联系人
- 时长常量 `WALLET_PROVISIONING_MS = 15_000`（约 15 秒）。
- 恢复流程在耗时**之前**先 `verifyRecoveryPassphrase` 预校验口令（新导出的辅助函数，`recoverWallet` 复用同一口径），避免用户等满 15 秒才发现口令错误。
- 卸载时清理进度定时器。

### ③ Starrysea 钱包后台（独立门户 /wallet）

- **新账户类型 `starrysea`**（「Starrysea 平台钱包」）——与商户钱包 / 汇银管理员钱包数据独立、同 key 分账户存储；`buildDefaultContacts` 补分支（平台钱包无默认联系人）。
- **门户** `/wallet`：独立布局（天蓝品牌视觉），纯钱包后台——单导航「钱包后台 · 钱包总览」，无其他业务菜单；顶栏面包屑 + 「MPC 钱包 · 演示环境」徽标。
- **独立登录页** `/auth/wallet/login`：天蓝主题、单一角色（钱包后台运营员）、**不开放自助注册**（账号由平台内部开通）；演示账户 `wallet@starrysea.io` / `Wallet@2026` 预填；演示直进兼容。
- **入口**：演示控制台（右下浮窗）新增角色「Starrysea 钱包后台」（👛）→ 切换并跳转 `/wallet`；账户入口页 `/auth` 新增卡片「Starrysea 钱包后台入口」（天蓝强调色）。
- 钱包内容复用 `WalletDashboard` 共享组件，功能与 5.8 完全一致（含上面两项新能力）。

## 文件清单

| 文件 | 变更 |
| --- | --- |
| src/lib/mpc-wallet.ts | 账户类型 +`starrysea`；`WALLET_ACCOUNT_LABELS` +平台钱包；新增 `WALLET_PROVISIONING_MS` / `PAYMENT_PASSWORD_MAX_ATTEMPTS` / `PAYMENT_PASSWORD_LOCK_MS` / `getPaymentPasswordLockState` / `getPaymentPasswordLockMessage` / `verifyRecoveryPassphrase`；`verifyWalletPaymentPassword` 改写为带计数与锁定；`updateWalletPaymentPassword` 锁定期拒绝 + 剩余次数提示；`MpcWalletAccount` +两个可选锁定字段；`buildDefaultContacts` 三分支 |
| src/components/wallet/wallet-payment-password-lock-notice.tsx | 新建：`usePaymentPasswordLock` hook + `WalletPaymentPasswordLockNotice` 红条（四端复用） |
| src/components/wallet/wallet-activation-panel.tsx | 新增创建/恢复加载态（进度条 + 分段文案 + 15s）；`runProvisioning` + 定时器清理；恢复前口令预校验；accountKind 标签改 `WALLET_ACCOUNT_LABELS`（原硬编码两分支） |
| src/components/wallet/wallet-transfer-panel.tsx | 凭据弹窗接锁定态（红条 + 置灰）；失败提示区分锁定 / 剩余次数 |
| src/components/wallet/wallet-security-panel.tsx | 改密弹窗接锁定态（红条 + 置灰） |
| src/app/issuer/warehouse/pledge-pool/page.tsx | 还款弹窗接锁定态（红条 + 置灰 + toast 区分锁定 / 剩余次数） |
| src/app/scf/pledges/page.tsx | 放款弹窗同上 |
| src/lib/wallet-console-auth.ts | 新建：钱包后台登录会话 + 演示账户（localStorage / sessionStorage） |
| src/app/auth/wallet/login/page.tsx | 新建：钱包后台登录页（天蓝主题，无注册入口） |
| src/app/wallet/layout.tsx | 新建：钱包后台门户布局（天蓝侧边栏 + 单导航 + 登录态区） |
| src/app/wallet/page.tsx | 新建：钱包总览（`WalletDashboard account="starrysea"`） |
| src/contexts/demo-mode-context.tsx | `DemoRole` +`wallet_console`；`DEMO_ROLE_CONFIGS` +入口；`DEMO_WALLETS` +条目 |
| src/components/common/demo-mode-switcher.tsx | 角色路由 → `/wallet`；图标映射 → 👛 |
| src/app/auth/page.tsx | 账户入口页新增「Starrysea 钱包后台入口」卡片（+ sky 强调色分支） |
| public/prd/warehouse-tokenization-prd.md | 5.8 标题与双入口补 `/wallet`、激活流程补加载态、支付密码锁定段、安全行；**新增 5.9 独立钱包后台章节**；11.1 新增旅程 C；修订记录 V9.23 |

## 测试要点（浏览器实测通过）

- [x] `pnpm run ts-check`：改动文件零报错。
- [x] **加载态时长**：注入 200ms 记录器测量——加载态于提交后 **368ms** 出现、**15,366ms** 结束，进度采样 0% → 29% → 62% → 96%。
- [x] **加载态 DOM**：`钱包创建中 | 正在为你创建 MPC 钱包，请勿关闭页面 | 正在生成 MPC 密钥分片… | 0% | 预计约 15 秒 · 请保持页面开启，完成后自动进入下一步`，spinner（`animate-spin`）与进度条（inline width）均在。
- [x] **锁定触发**：还款弹窗内连续 3 次错误支付密码 → 存档 `paymentPasswordFailedAttempts: 3`、`paymentPasswordLockedUntil` 落在 30 分钟后（实测剩余 29 分钟）；弹窗红条与按钮 title 均为「支付密码连续输入错误 3 次，已锁定，请于 19:42 后重试（约 30 分钟）」，确认按钮 `disabled: true`。
- [x] **锁定到期重置**：将 `lockedUntil` 改写为已过期 → 凭据弹窗红条消失、按钮恢复可点（次数按 0 重新计）。
- [x] **校验成功清零**：过期解锁后以正确支付密码提交 → 存档 `failedAttempts: 0`、`lockedUntil: null`；该笔转账因余额不足失败，**未产生转账记录、商户余额仍为 100,000**（测试无副作用）。
- [x] **钱包后台门户**：`/auth/wallet/login` 登录 → 跳转 `/wallet`，侧边栏「Starrysea 钱包后台 / Starrysea Wallet Console」、单导航「钱包总览」、底部「Starrysea 平台钱包 · 钱包后台运营员 · 已登录」、顶栏「MPC 钱包 · 演示环境」；主区为「Starrysea 平台钱包 · 激活」向导。
- [x] **演示控制台入口**：浮窗角色列表新增「Starrysea 钱包后台」（位于「RWA 代币托管钱包系统」与「平台管理员」之间）；点击后 `rwa_demo_role = wallet_console`、路由 `/wallet`。
- [x] 相关页面 console 无报错。

## 演示环境复位

- Starrysea 平台钱包已清空回**未激活态**（便于演示创建流程与 15 秒加载态）。
- 商户钱包锁定与失败计数已清零（`failedAttempts: 0`、无锁定），余额 100,000 未被测试改动。

## PRD 同步说明

`public/prd/warehouse-tokenization-prd.md`：5.8 标题/双入口补 `/wallet`、激活流程补 V9.23 加载态、新增「支付密码连续错误锁定（V9.23）」段、安全行补锁定；**新增 5.9「Starrysea 钱包后台（独立门户 /wallet，V9.23）」**章节（门户形态、登录页、入口、钱包内容、原型入口）；11.1 新增「旅程 C · Starrysea 钱包后台」；修订记录 V9.23。原型与 PRD 一致。
