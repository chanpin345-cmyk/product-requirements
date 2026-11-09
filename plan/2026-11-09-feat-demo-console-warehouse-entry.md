# V9.92 · 演示控制台仓单官网快捷入口

## 变更概要

用户需求：在演示控制台增加仓单官网的快捷入口。

## 实现

### `src/components/common/demo-mode-switcher.tsx`
- 展开面板底部操作区（重置按钮上方）新增「仓单官网」快捷入口按钮（emerald 描边 + Warehouse 图标），点击跳 /warehouse 并收起面板

## 浏览器验证（已验证）

- ✅ 演示控制台展开面板出现「仓单官网」按钮
- ✅ 点击跳转 /warehouse（snapshot 确认官网页渲染）
- ✅ ts-check 92 = 基线零新增
