# 2026-10-23 feat 商户后台新增联系客服入口（V9.47）

## 一、变更概要

发行方门户（商户后台）侧栏底部「当前账户」下拉菜单新增「**联系客服**」入口——点击弹出对话框展示客服邮箱 `support@starrysea.io` 并支持一键复制。本期仅「展示 + 复制」，不做邮件直发、不做站内工单。

## 二、需求详情

> 商户后台增加一个联系客服的入口，内容展示一个邮箱，客户有需求自行发邮件联系。

- **入口位置**：`src/components/layout/app-shell.tsx` 侧栏底部账户下拉（`backendIdentity` 存在时渲染），「用户资料」与「退出登录」之间插入 `<DropdownMenuItem onSelect={() => setContactOpen(true)}>` + `Headphones` 图标 + 「联系客服」文案。**仅 `isIssuerPath`（`/issuer`）出现**，管理后台 / 中介 / 投资者账户菜单不受影响。
- **弹窗**：受控 `Dialog`（`contactOpen` 状态），渲染在 `isBackendLayout` 分支根 div 内（Radix 自动 portal 到 body）。内容 = 标题「联系客服」+ 引导文案 + 灰底卡片 `客服邮箱` + `<CopyableValue value="support@starrysea.io" label="客服邮箱">`（复用 `src/components/warehouse/copyable-value.tsx`，内置 clipboard + execCommand 兜底 + 复制成功 toast + Copy→Check 图标态）。
- **邮箱常量**：模块级 `const SUPPORT_EMAIL = 'support@starrysea.io';`（与官网首页 `src/app/page.tsx:1150` 一致）。
- **登录态**：入口在账户下拉内，随该菜单在登录态出现；未登录时侧栏底部为登录/注册按钮，无该入口（与现有账户菜单同口径）。
- **新增 import**：`Dialog/DialogContent/DialogHeader/DialogTitle`（`@/components/ui/dialog`）、`CopyableValue`（`@/components/warehouse/copyable-value`）；`Headphones` 已在文件内 import。
- **i18n**：AppShell 后端 chrome 全硬编码中文，新标签直接写中文，未动 `zh.ts`/`en.ts`。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/components/layout/app-shell.tsx` | 修改 | 新增 import + SUPPORT_EMAIL 常量 + contactOpen 状态 + 账户下拉「联系客服」项（isIssuerPath 限定）+ 受控联系客服 Dialog |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | 新增 `### 5.10 发行方门户 · 门户全局联系客服入口（V9.47）` + 版本历史 V9.47 |

> PRD 归属说明：发行方门户当前侧栏/钱包 chrome 的实际文档在 `warehouse-tokenization-prd.md`（V9.x 线，5.1–5.9 均为发行方门户/钱包小节）；`issuer-prd.md` 是二期基线窄版（其 57 行仍写「导航仅保留资产管理一项」，未记录仓单侧栏），故本次写入 warehouse PRD 的 5.10。

## 四、测试要点

1. 登录进入商户后台任一页（如 `/issuer/warehouse/wallet`）→ 侧栏底部点账户头像 → 下拉出现「联系客服」（位于用户资料与退出登录之间）。
2. 点「联系客服」→ 弹窗显示「客服邮箱 support@starrysea.io」+ 复制按钮；真实点击复制 → toast「已复制客服邮箱」、图标短暂 ✓（自动化无人值守点击下 clipboard 被拒属预期，组件为全站已验证）。
3. 侧栏收起态：账户下拉仍可用，菜单项图标正常。
4. 回归：管理后台 / 中介 / 投资者账户下拉**无**「联系客服」（`isIssuerPath` 限定）；用户资料 / 退出登录 / 消息通知铃铛不受影响。
5. `npx tsc --noEmit` app-shell 报错数与 HEAD 基线一致（11=11，均为存量 `pathname possibly null`，本次零新增）。

## 五、PRD 同步说明

`public/prd/warehouse-tokenization-prd.md`：新增 `### 5.10 发行方门户 · 门户全局联系客服入口（V9.47）`（入口位置/登录态前提/弹窗内容/实现/原型入口）；版本历史表尾新增 V9.47 行。
