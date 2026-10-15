# 汇总卡去掉「HKDAP 余额」副行（V9.7 补）

- **日期**：2026-10-15
- **类型**：chore（文案微调 · V9.7 补）
- **范围**：`wallet-dashboard.tsx`
- **PRD**：V9.7 行补记

## 一、变更概要

用户需求：汇总卡右侧去掉「HKDAP 余额 99,900」副行——只保留资产总额「≈ N HKDAP」主数字（各资产余额已由下方 chips 承载，副行信息重复）。

## 二、改动明细

- 删除副行 `<div>HKDAP 余额 {hkdapBalance.toLocaleString()}</div>`
- 删除随之未使用的 `hkdapBalance` 变量

## 三、测试要点

- [x] 汇总卡右侧仅「资产总额（约等于）≈ 119,400 HKDAP」——已验证
- [x] TypeScript / ESLint 零报错——已验证

## 四、PRD 同步说明

V9.7 修订行补记：副行删除（各资产余额由汇总卡 chips 承载）。
