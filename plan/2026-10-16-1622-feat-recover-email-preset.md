# 恢复流程邮箱自动展示（V9.12 补）

- **日期**：2026-10-16
- **类型**：feat（恢复体验优化 · V9.12 续）
- **范围**：两门户钱包页 + `wallet-dashboard.tsx` + `wallet-activation-panel.tsx`
- **PRD**：V9.12 行补记

## 一、变更概要

用户需求：钱包恢复流程中不需要用户输入邮箱地址的——邮箱应默认直接展示（MPC 系统按登录账号登记，用户无需知道/输入）。

## 二、改动明细

1. **两门户钱包页取绑定邮箱传入**：发行方页取登录态 `user?.email`（演示直进回退商户演示邮箱 `wuxi-merchant@huiyin-warehouse.com`）；SCF 页固定演示账户 `scf@huiyin-warehouse.com`
2. **Dashboard/激活面板新增 `boundEmail` prop 透传**
3. **恢复模式邮箱改只读展示**：进入恢复模式时自动预填 `boundEmail`；有绑定邮箱时 Input `readOnly` + 灰底 + 副注「恢复流程无需输入邮箱——系统已按登录账号自动关联」；标签改「钱包绑定邮箱（MPC 系统登记 · 自动展示）」

## 三、测试要点

- [x] 恢复模式邮箱自动展示（wuxi-merchant@huiyin-warehouse.com）+ 只读 + 提示文案——已验证
- [x] 恢复流程全程零输入邮箱：验证码（回显）→ 支付密码 → 恢复成功（绑定邮箱=登录邮箱）——已验证
- [x] TypeScript / ESLint 零报错——已验证

## 四、PRD 同步说明

V9.12 行补记：恢复模式邮箱按登录账号自动展示（只读），无需用户输入。
