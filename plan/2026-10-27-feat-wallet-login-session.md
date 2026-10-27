# V9.60 钱包登录会话（邮箱验证码登录前置）

## 变更概要

汇银放款 / 商户确认还款 / 钱包转账三类敏感操作点击时，若钱包未登录先弹「钱包登录验证」弹窗——向钱包绑定邮箱发送验证码（复用现有机制：10 分钟有效、演示回显、60 秒重发冷却），验证通过写 30 分钟会话。会话期内不再重复要求登录；超时/退出/演示重置后重新验证。

## 核心语义（B 方案）

**登录 = 身份确认；操作凭据 = 交易确认**——两层独立均不豁免：登录后执行放款/还款/转账时仍需按原流程输入完整凭据（邮箱码+身份验证器动态码），数据层校验（releasePledgeHkdap/confirmRedemptionRepayment/walletTransfer）零改动。登录弹窗文案明示两层关系避免误解。

## 实现要点

- **新模块 `wallet-auth-session.ts`**：sessionStorage 按 kind 隔离（`starrysea_mpc_wallet_login_<kind>`，merchant/huiyin/starrysea）；30 分钟有效期；`isWalletLoggedIn`（附加 isWalletActivated 兜底防演示重置后幽灵会话）/`loginWalletWithEmailCode`（复用 validateWalletVerificationCode）/`logoutWallet`/`useWalletLoginSignal`；sessionStorage 天然 tab 级不登记演示重置清单
- **新组件 `wallet-login-dialog.tsx`**：绑定邮箱行 + 验证码输入 + 发送按钮（60s 冷却复刻 two-factor-login-dialog 先例，演示回显绿框）+ 错误红条（邮箱码无锁定计次，无 WalletTwoFaLockNotice）+ 两层语义说明区
- **四处接入**：SCF 放款按钮（huiyin）/ 商户还款按钮 + 深链 `?action=repay` 双入口（merchant，Plan agent 补充防绕过）/ 钱包转账面板（account prop=kind，三门户共用）；检查顺序统一：表单/守卫校验 → 钱包登录 → 凭据弹窗 → 数据层
- **钱包仪表盘**：「已登录 · 剩余 n 分钟」徽标 + 「退出钱包登录」按钮（三门户共用组件一次覆盖；与三个门户登录命名区分）

## 文件清单

新建：`src/lib/wallet-auth-session.ts`、`src/components/wallet/wallet-login-dialog.tsx`
修改：`scf/pledges/page.tsx`（放款门槛+弹窗）、`pledge-pool/page.tsx`（还款双入口+openRepayDialogWith 抽取）、`wallet-transfer-panel.tsx`（转账门槛+openCredDialog 抽取）、`wallet-dashboard.tsx`（徽标+退出）、PRD（V9.60 行 + 5.8 新增「钱包登录会话」段）

## 测试要点（已浏览器验证）

- ✅ 未登录点放款 → 登录弹窗（标题/绑定邮箱/发送按钮/两层语义说明），不放款弹窗
- ✅ 发送验证码演示回显 → 输入 → 「验证并登录」→ 会话落 sessionStorage + toast「钱包登录成功 · 会话 30 分钟」→ 自动接开原放款弹窗
- ✅ 会话有效期内再点放款 → 直接开原弹窗不重复登录
- ✅ 仪表盘「已登录 · 剩余 30 分钟」徽标 → 「退出钱包登录」→ 徽标消失 + toast → 再点放款重新弹登录
- ✅ kind 隔离：huiyin 有会话时 merchant 侧还款仍弹登录
- ✅ ts-check 93 = 本分支基线零新增；lint 零新增
- 转账面板三门户、深链 repay、超时/重置场景——逻辑与已验证路径同构，留给演示验证
