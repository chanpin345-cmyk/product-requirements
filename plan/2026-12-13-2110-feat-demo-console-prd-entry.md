# 演示控制台新增 RWA 资产发行平台需求文档入口

## 一、变更概要

在 RWA 资产发行平台（dev-2.0-product）全局演示控制台面板中新增「RWA 资产发行平台需求文档」入口，供演示时无需切换角色即可直达平台汇总 PRD。同时清理该组件两个未使用的导入。

## 二、需求详情

### 1. 入口位置与行为

演示控制台（右下角齿轮按钮）展开后，在角色列表下方、底部操作按钮上方新增一条入口：

- 文案：「RWA 资产发行平台需求文档」
- 跳转目标：`/prd/platform-summary-prd`
- 在「开启演示模式」与「未开启演示模式」两种状态下均可点击
- 点击后离开当前角色上下文，直接进入 PRD 文档中心

### 2. 关联文档配置

`prd-docs.ts` 中平台汇总 PRD 的「相关原型入口」补充该控制台入口说明，保证文档侧与原型的入口描述一致。

### 3. 平台汇总 PRD 更新

`platform-summary-prd.md` 追加 V1.6 版本记录，并在原型入口章节注明该入口无需切换角色即可访问。

### 4. 代码清理

移除 `demo-mode-switcher.tsx` 中未使用的 `useEffect` 与 `Circle` 导入，消除 lint 警告。

## 三、文件清单

| 文件 | 变更类型 | 说明 |
| --- | --- | --- |
| `src/components/common/demo-mode-switcher.tsx` | 修改 | 新增 PRD 入口，清理未使用导入 |
| `src/lib/prd-docs.ts` | 修改 | 平台汇总 PRD 补充原型入口 |
| `public/prd/platform-summary-prd.md` | 修改 | V1.6 版本记录与入口说明 |
| `.gitignore` | 修改 | 排除演示构建产物目录 `.next-demo2/` |

## 四、测试要点

1. 打开任意页面，点击右下角演示控制台，确认面板中出现「RWA 资产发行平台需求文档」
2. 未开启演示模式时点击该入口，应正常跳转 `/prd/platform-summary-prd`
3. 开启演示模式后再点击，跳转行为保持一致
4. 跳转后页面标题为「平台汇总 PRD | Starrysea 星海资产」，正文显示「PRD 文档中心」
5. 控制台无 error 或 warning
6. 注意：若浏览器缓存了旧脚本，需强制刷新（Ctrl + Shift + R）才能看到新增入口

## 五、PRD 同步说明

- `public/prd/platform-summary-prd.md` 已同步新增入口描述与 V1.6 版本记录
- `src/lib/prd-docs.ts` 的原型入口映射已同步，PRD 文档中心页面上的相关入口说明会自动反映
- 本入口仅做导航，不涉及任何业务流程或状态变更，无需更新状态机相关章节
