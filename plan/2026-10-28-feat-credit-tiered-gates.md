# V9.68 授信分层门控 + 销毁邮箱验证码

## 变更概要

① 新用户（无授信申请 / 审批中）必须完成 KYB + 授信审批生效后才能铸币 / 质押 / 解质押；② 失效商户（过期 / 额度耗尽）在获得有效授信前不能发起新的质押，但可申请铸币、解质押、使用钱包、销毁代币；③ 销毁代币需校验邮箱验证码。

## 实现

### 门控核心 `checkCreditGate(action)`（issuer-action-guard.ts）
- `getCreditValidity().hasCredit && withinTerm` → 放行
- **新用户**（无申请 / isCreditInReview）→ mint/pledge/redeem 全拦：「请先完成授信申请 · 新用户需先完善企业信息（KYB）并提交授信申请，待汇银审批生效后…」
- **失效商户** → 仅 pledge 拦：「授信已过期 / 授信额度已用尽 · 在获得有效授信审批之前不能发起新的质押借款（可申请铸币 / 解质押 / 使用钱包 / 销毁代币）…」
- 额度耗尽判定：在途占用经 `globalThis.__creditOccupiedResolver`（tokenization 模块加载时注册，避免模块环）

### 入口接线
- 铸币：工作台 handleOpenDialog（V9.12 守卫后）
- 质押：pledge-pool openPledgeDialog（替换 V9.67 修订四的简单有效期判断）
- 解押：pledge-pool openRedeemDialog（新用户拦、失效放行）
- submitPledge 数据层兜底不变

### 销毁邮箱验证码（burn/page.tsx）
- 弹窗新增邮箱验证码行（钱包绑定邮箱 · requestWalletVerificationCode · 演示回显 · 60s 冷却）
- handleBurn 提交前 validateWalletVerificationCode 校验；销毁不校验授信

## 浏览器验证（已验证）

- ✅ 新用户（清空授信）：质押被拦 → KYB 弹窗；铸币被拦 →「请先完成授信申请…」+ KYB 弹窗
- ✅ 失效商户（过期授信）：质押被拦 →「授信已过期 · …不能发起新的质押借款（可申请铸币 / 解质押 / 使用钱包 / 销毁代币）」；解押放行（第 1 步正常打开）
- ✅ 销毁：空验证码提交拦「请输入正确的邮箱验证码」；正确验证码 →「代币销毁完成」；60s 冷却正常
- ✅ ts-check 92 = 基线零新增
