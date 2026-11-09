# V9.93 · 仓单官网 CTA 直跳三方联合授权

## 变更概要

用户需求：官网「去质押借款」按钮不跳登录页，直接跳三方联合授权页登录。

## 实现

### `src/app/warehouse/page.tsx`
- 四处「去质押借款」CTA href：/auth/issuer/login → /auth/huiyin/authorize（汇银无锡仓联合登录授权页）
- 页脚「商户登录」保留 /auth/issuer/login

## 浏览器验证（已验证）

- ✅ 干净 profile：官网点导航 CTA → /auth/huiyin/authorize 渲染「第三方联合登录授权」页（授权权限清单）
- ✅ ts-check 92 = 基线零新增
