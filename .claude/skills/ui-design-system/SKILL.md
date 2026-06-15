---
name: ui-design-system
description: 基于 Tailwind CSS + Radix UI + shadcn/ui 搭建完整组件体系，包含按钮、表单、弹窗、表格、导航等组件，风格统一且自带无障碍功能。用于新项目搭建、组件库设计、UI 标准化和主题定制。
---

# UI Design System 技能

## 目标

基于 Tailwind CSS + Radix UI + shadcn/ui 构建一套生产级、可复用、无障碍友好的组件体系。覆盖从原子组件到业务组件的完整层级，确保风格一致、可维护、可扩展。

## 适用范围

- 从头搭建新项目的 UI 组件体系
- 评估和改进现有组件库
- 设计和实现自定义组件
- 主题定制（浅色/深色/品牌色）
- 无障碍审核与修复
- 与现有 shadcn/ui 生态兼容

## 核心原则

### 1. 层级结构：原子 → 分子 → 组织

```
Atoms (基础)     →  Button, Input, Label, Badge, Icon
Molecules (组合)  →  FormField, Card, Dialog, Select
Organisms (区块)  →  DataTable, NavBar, Sidebar, Stepper
Templates (布局)  →  PageLayout, AuthLayout, DashboardLayout
Pages (页面)      →  业务页面
```

每个层级只依赖下方层级，不越级。

### 2. 以 shadcn/ui 为基准

已经有 shadcn/ui 组件的（Button、Input、Dialog、Select 等），  
**优先复用 shadcn/ui 而非自造轮子**，只在业务定制需要时通过 `cn()` + Tailwind 扩展。

如果要自定义组件，遵循 shadcn/ui 的惯例：
- 用 `@radix-ui/*` 做无头组件底层
- 用 `class-variance-authority` (cva) 做变体管理
- 用 `tailwind-merge` (cn()) 做 className 合并
- 用 `clsx` 做条件类名拼接
- 用 `react-hook-form` + `zod` 做表单校验

### 3. 主题系统：CSS 变量优先

使用 shadcn/ui 的 CSS 变量体系定义主题，而非硬编码颜色值：
- `--primary`, `--secondary`, `--accent`, `--muted`, `--destructive`
- `--background`, `--foreground`, `--card`, `--border`, `--ring`
- `--radius`: 圆角统一变量
- 支持 `@media (prefers-color-scheme: dark)` 或 `.dark` class 切换

### 4. 无障碍 (a11y)

每个组件默认满足：
- 正确的 ARIA 角色和属性（`role`, `aria-label`, `aria-describedby` 等）
- 键盘导航支持（Tab、Enter、Escape、Arrow Keys）
- 焦点管理（`focus-visible`、焦点锁定在弹窗中）
- 颜色对比度 ≥ 4.5:1（AA 标准）
- 屏幕阅读器友好的语义结构和文本
- Radix UI 已内置很多无障碍支持，利用好即可

### 5. 一致性

- 所有组件间距使用 Tailwind 预设间距（`gap-*`, `p-*`, `m-*`, `space-y-*`）
- 所有交互反馈使用统一 transition（`transition-all duration-200`）
- 所有阴影使用统一层级（`shadow-sm`, `shadow-md`, `shadow-lg`, `shadow-xl`）
- 所有圆角使用 `--radius` 变量
- 所有字体大小使用 Tailwind 类型尺度（`text-sm`, `text-base`, `text-lg` 等）

## 常用组件实现规范

### Button (基于 shadcn/ui button)

```tsx
// variants: default, secondary, destructive, outline, ghost, link
// sizes: default, sm, lg, icon
// 支持 loading 状态
// 支持 asChild (Radix Slot) 用于 link、router push
```

### Form

使用 `react-hook-form` + `zod` + `shadcn/ui Form` 组件：
- 定义 zod schema 做类型校验
- 用 `useForm` + `FormField` 驱动
- 错误信息放在 field 下方
- 提交态禁用并显示 loading

### Dialog / Modal

使用 `@radix-ui/react-dialog` + `shadcn/ui Dialog`：
- 支持大小变体（sm/default/max）
- 关闭时自动聚焦回触发元素
- 内容过长时可滚动
- 避免嵌套 Dialog

### Table

使用 `@tanstack/react-table` + 自定义 shadcn Table 组件：
- 支持排序、筛选、分页
- 空态展示
- 行点击和操作列
- 响应式（水平滚动）

### Select / Combobox

使用 `@radix-ui/react-select` 或 `cmdk` + `shadcn/ui`：
- 搜索过滤
- 多选
- 创建新选项

## 最佳实践

1. **不要把 shadcn/ui 组件直接放进源码再改** — 用 `npx shadcn@latest add` 安装官方版，通过 `cn()` 覆盖样式，通过 `cva` 扩展变体
2. **Theme 切换仅需改 CSS 变量** — 不需要切换多套 className
3. **所有自定义组件都要写 TypeScript 类型**，导出声明的 Props 类型
4. **Storybook** — 复杂组件提供 Story 展示不同状态（loading、empty、error、edge cases）
5. **避免过度抽象** — 3 次重复再考虑抽组件
6. **使用 `cn()` 代替 `clsx`** 来合并类名，Tailwind 类名不会冲突

## 检查和修复流程

1. 检查现有组件是否遵循 shadcn/ui 规范
2. 分析组件使用频率和重复模式
3. 提取共享逻辑为自定义 hook
4. 统一 props 命名风格（`onChange`, `onClick`, `disabled` 等）
5. 添加 loading / empty / error 状态
6. 确保键盘导航和屏幕阅读器支持
7. 导出组件和类型