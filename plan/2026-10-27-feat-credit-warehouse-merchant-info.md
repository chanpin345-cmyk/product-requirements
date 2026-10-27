# V9.62 授信申请增加仓库/商家归属信息

## 变更概要

汇银管理员审核授信时需定位申请归属——授信申请数据模型与 SCF 授信管理三处展示（列表行/初审弹窗/复核弹窗）增加「所属仓库」与「商家（联合登录账号）」信息。

## 实现要点

- **数据层**：`WarehouseCreditApplication` 新增 `warehouse`（所属仓库，当前统一「汇银无锡仓」，多仓扩展预留）+ `merchantId`（商户联合登录账号标识，多商户扩展预留）；KYB 提交时随申请落库；种子记录同步补字段；`getCreditApplications` 读取时对旧记录兼容回填默认值（单仓单商户口径）
- **SCF 授信管理页**：列表行 meta 加「汇银无锡仓 · 商家 wuxi-merchant@…」、初审弹窗信息卡加「所属仓库」「商家（联合登录账号）」两行、复核弹窗初审结果卡加「所属仓库 / 商家」行

## 文件清单

- `src/lib/warehouse-credit-application.ts`（字段+提交落库+种子+兼容回填）
- `src/app/scf/credits/page.tsx`（三处展示）
- `public/prd/warehouse-tokenization-prd.md`（V9.62 行）

## 验证（已浏览器验证）

- ✅ 列表行显示「汇银无锡仓 · 商家 wuxi-merchant@…」
- ✅ 运营专员初审弹窗含「所属仓库」「商家（联合登录账号）」两行
- ✅ 旧记录（用户测试产生的 3 轮申请）兼容回填正常显示
- ✅ ts-check 92 = 合规分支基线；lint 零新增
