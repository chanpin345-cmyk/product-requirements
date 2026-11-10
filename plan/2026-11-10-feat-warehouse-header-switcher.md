# V9.107 · 官网 header 内联三语切换器

## 变更概要

用户需求：/warehouse 官网页面也要支持简/繁/英切换。

## 实现

### `src/app/warehouse/page.tsx`
- header 右侧（去质押借款按钮左侧）新增内联三语切换组：简体/繁體/EN 三按钮，当前语言 emerald 高亮
- 点击即切 setLanguage，全页文案经 L10N 即时刷新（含品牌名/按钮/流程）
