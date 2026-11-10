# V9.98 · 官网 Hero 加仓库/汇银后台入口

## 变更概要

用户需求：Hero 区增加仓库后台、汇银后台入口；去掉「查看质押流程」按钮。

## 实现

### `src/app/warehouse/page.tsx`
- Hero CTA 行改三入口：去质押借款（主按钮，跳联合授权）+ 仓库后台（跳 /auth/wms/login）+ 汇银后台（跳 /auth/scf/login），两个后台入口描边样式带图标
- 删「查看质押流程」按钮；import 清理（去 ChevronRight，加 Landmark）

## 浏览器验证（已验证）

- ✅ Hero 三按钮排布正确（去质押借款/仓库后台/汇银后台）
- ✅ ts-check 92 = 基线零新增
