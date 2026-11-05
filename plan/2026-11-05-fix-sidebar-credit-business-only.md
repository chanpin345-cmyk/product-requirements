# V9.83 修订 · SCF 侧边栏「授信管理」入口按线收口

## 变更概要

用户需求：财务部不负责授信审批（授信审批归业务线）——财务管理岗（及财务专员）登录后左侧不显示「授信管理」入口。

## 实现

### `src/app/scf/layout.tsx`
- NAV_SECTIONS「授信管理」条目加 `businessOnly: true`
- 菜单过滤追加 `businessOnly` 判定：业务线两岗与演示直进（both）可见，财务线两岗隐藏
- 与既有 `financeOnly`（质押池钱包地址仅财务线可见）形成对称双向过滤

## 浏览器验证（已验证）

- ✅ ops_specialist / biz_supervisor / both：有「授信管理」
- ✅ fin_specialist / fin_manager：无「授信管理」

## PRD 同步

版本表 V9.83 修订行
