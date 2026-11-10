# V9.109 · WMS/汇银后台侧栏语言下拉切换器（仅样式）

## 变更概要

用户需求（2026-11-10 中途明确简化）：「不需要翻译成3种语言，只在这几个门户增加语言下拉切换功能样式即可」——WMS（汇银无锡仓·仓库管理系统）与汇银 SCF 后台两个门户侧栏底部新增语言下拉切换器，与官网 V9.108 下拉样式一致；不做页面文案翻译。

## 实现

### `src/app/wms/layout.tsx`
- 侧栏底部（操作员信息卡上方）新增 DropdownMenu 语言切换器：Globe 图标 + 当前语言名
- 三个 DropdownMenuItem：🇨🇳 简体中文 / 🇹🇼 繁體中文 / 🇺🇸 English，当前项 bg-accent 高亮
- 本地 useState 仅控制触发器显示文案与选中态；侧栏折叠时只显示 Globe 图标
- 页面其余文案不动（未接 i18n 词典）

### `src/app/scf/layout.tsx`
- 同款切换器加在 SCF 侧栏底部（登录态操作上方），emerald 主题 hover 配色，折叠态同样只显示图标

## 不改动

- 两个门户的业务页面文案（VoucherWorkspace / SCF 七页）保持简体中文原样
- 全局 i18n provider（官网/四门户用的 rwa-platform-language 存储）不介入——本切换器为门户独立 UI 展示

## 验证

- tsc --noEmit 基线 92 个既有错误，零新增
- 浏览器实测：/wms/lock-vouchers 与 /scf/dashboard 侧栏下拉打开三项齐全；选中「繁體中文」后触发器文案切换、菜单关闭，回选「简体中文」正常
