# V9.94 · 官网 CTA 进入授权页不再一闪而过

## 变更概要

用户反馈：官网点「去质押借款」跳三方联合授权页时一闪就没。

## 根因

授权页有「已登录商户 → 自动进工作台」短路 effect：本地已有商户登录态（此前授权/登录过）时，进入授权页瞬间被 router.replace('/issuer/warehouse') 弹走。

## 实现

### `src/app/auth/huiyin/authorize/page.tsx`
- 短路灯加来源开关：`?from=warehouse`（官网 CTA 进入）时跳过短路，停留展示授权页重新走授权流程；其它入口（登录页联合登录、PRD 跳转）行为不变

### `src/app/warehouse/page.tsx`
- 四处 CTA href 加 `?from=warehouse`

## 浏览器验证（已验证）

- ✅ 已登录商户 + 官网 CTA → 停留授权页（5s 不跳），「联合登录授权」内容正常
- ✅ 点「确认授权并登录发行方门户」→ /issuer/warehouse 工作台
- ✅ ts-check 92 = 基线零新增
