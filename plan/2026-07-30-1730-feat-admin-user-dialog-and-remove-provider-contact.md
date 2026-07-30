# 2026-07-30 1730 管理后台用户详情弹框优化 + 投资者产品详情移除服务机构联系人

## 1. 变更概要

本轮聚焦管理后台用户管理详情弹框的内容与交互优化，以及投资者门户产品详情页"参与服务机构"区块按用户要求移除联系人信息。同时沉淀技能规则维护与 codegraph 同步路径修正。

- **变更类型**：feat（管理后台弹框）/ fix（技能文档）
- **影响范围**：管理后台用户管理、投资者门户资产详情、共享材料数据源、发行方/中介机构设置页、技能文档、plan 目录

## 2. 需求详情

### 2.1 管理后台-用户管理-查看按钮弹框

用户多次反馈并迭代优化：

1. **弹框加宽**：`DialogContent` 从 `max-w-5xl` 调至 `sm:max-w-6xl`。根因：shadcn DialogContent 默认带 `sm:max-w-lg`，需同前缀类才能被 tailwind-merge 覆盖，否则被限制在 512px 看不出加宽效果。
2. **联系方式独立成块**：将联系邮箱、电话、国家/地区、钱包地址从"基本信息"网格抽出，新增独立"联系方式"卡片（靛蓝背景），每项配图标、`break-all` 防溢出，电话缺失时显示"未提供"占位。
3. **补全缺失电话数据**：为 4 位发行方、4 位中介机构补充 `phone` 字段（管理员本就无电话）。
4. **清理 lint 预存问题**：移除未使用导入（TabsContent/Phone/Globe/CardTitle）、未使用变量（totalPages/isInvestor）；将 `Date.now()` 从 render 期调用改为 `[now] = useState(() => Date.now())` 惰性初始化，解决 `react-hooks/purity` 规则报错。

### 2.2 投资者门户-产品详情页-参与服务机构

用户选中 DOM 后明确要求"去掉联系人信息""去掉联系邮箱信息"：
- 移除机构卡片右侧联系人区块（`provider.contactPerson` 姓名 + `provider.contactEmail` 邮箱）。
- 因删除后 flex 容器只剩单子项，移除无意义的 `justify-between` 类，简化布局。
- 保留：机构名称、类型标签、主机构 Badge、平台机构码、职责标签。

### 2.3 技能规则与同步路径

- **github-commit-plan-sync 技能**：plan 文件保留份数由 10 调整为 80（`.claude` 与 `.agents` 两份 SKILL.md 同步，`plan/README.md` 同步）。
- **codegraph-sync-after-requirement 技能**：`codegraph sync` 报"unable to open database file"，根因为 TRAE 工作区与实际项目目录路径不一致，修正为显式指定项目绝对路径。

## 3. 文件变更清单

### 3.1 源码

| 文件 | 变更 |
|------|------|
| `src/app/admin/users/page.tsx` | 弹框加宽至 `sm:max-w-6xl`；新增独立联系方式卡片；补全 8 位用户的 phone 字段；移除未使用导入/变量；`Date.now()` 改惰性初始化；基本信息网格移除已迁出的邮箱/电话/国家/钱包地址 |
| `src/app/investor/assets/[id]/page.tsx` | "参与服务机构"机构卡片移除右侧联系人区块（姓名+邮箱）；flex 容器去 `justify-between` |
| `src/lib/user-submitted-materials.ts` | 新增共享材料数据源（投资者分档/发行方/中介机构），供各端与 admin 弹框统一引用 |
| `src/app/issuer/settings/page.tsx` | 引用 `ISSUER_DEMO_MATERIALS` 替代内联材料定义 |
| `src/app/intermediary/profile/page.tsx` | 引用 `INTERMEDIARY_DEMO_MATERIALS` 替代内联材料定义 |

### 3.2 技能与文档

| 文件 | 变更 |
|------|------|
| `.claude/skills/github-commit-plan-sync/SKILL.md` | plan 保留份数 10 → 80 |
| `.agents/skills/github-commit-plan-sync/SKILL.md` | 同上 |
| `.claude/skills/codegraph-sync-after-requirement/SKILL.md` | 同步命令显式指定项目绝对路径 |
| `.agents/skills/codegraph-sync-after-requirement/SKILL.md` | 同上 |
| `plan/README.md` | 保留份数说明 10 → 80 |

## 4. 验证

- `npx eslint src/app/admin/users/page.tsx` → 0 errors（修复 11 个预存报错）
- `npx eslint src/lib/user-submitted-materials.ts src/app/issuer/settings/page.tsx src/app/intermediary/profile/page.tsx` → 0 errors
- `pnpm ts-check` → 修改文件无新增类型报错（既有跨文件历史报错不计）
- 投资者产品详情页参与服务机构区块刷新后不再显示联系人/联系邮箱
- 管理后台用户详情弹框加宽生效、联系方式卡片可见、各角色电话字段完整

## 5. 后续范围（不在本次）

- 弹框 sticky 区块标签栏导航、复制按钮、KYC 内联审核、操作审计日志（详见 `.trae/documents/optimize-admin-user-detail-dialog.md`，需引入新数据结构，留待后续）
