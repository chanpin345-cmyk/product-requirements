# V9.106 · 仓单官网三语切换（简/繁/英）

## 变更概要

用户需求：仓单系统交互原型支持中文简体、中文繁体、英文切换。

## 实现

### `src/i18n/`
- Language 类型扩 `'zh-Hant'`；index.tsx 三语 translations（zhHant 由 opencc-js twp 转换生成 zh-Hant.ts，残留简体字校验 NONE）
- LanguageSwitcher 三项：中文简体 / 中文繁體 / English
- 新增 warehouse-zh/-zhHant/-en.ts 词典（预留扩展）

### `src/app/warehouse/`
- 新增 l10n.ts：官网整页三语文案表（WAREHOUSE_L10N，zh/zh-Hant/en 三键 + steps 数组）
- page.tsx 全部文案接 L10N[language]——nav/brand/hero/入口/指标卡/流程七步/优势卡/FAQ/联系/底部 CTA 全量词典化，页面零硬编码中文
- 语言偏好持久化 localStorage（rwa-platform-language），切换即时生效

## 浏览器验证（已验证）

- ✅ 简体默认渲染正常
- ✅ 切 zh-Hant：Starrysea 倉單代幣化 / 去質押借款 / 從授信到放款 全页繁体
- ✅ 切 en：Pledge for Loan / From Credit to Disbursement / Receipt Tokenization 全页英文
- ✅ ts-check 92 = 基线零新增
