---
name: github-commit-plan-sync
description: 用于本 RWA 项目每次执行 git commit 前的同步动作。只要本轮对项目文件做了变更并准备提交到 GitHub，就必须先在工程根目录 plan/ 文件夹生成一份详细更新内容描述文件（Markdown 格式），包含变更概要、需求详情、文件清单、测试要点、PRD 同步说明五个章节，供开发与测试人员准确定位最新修改项。与 git-commit 技能和 codegraph-sync-after-requirement 技能三技能联动。
---

# GitHub 提交同步更新描述文件技能

## 目标

把每次 git commit 变成一个可追溯、可测试、可定位的交付单元。让开发与测试人员通过 plan 文件快速理解本轮改了什么、为什么改、影响哪些文件、如何验收。

## 触发时机

每次执行 `git add` + `git commit` 之前触发。具体触发场景：

- 用户要求提交代码、commit、push 到 GitHub
- `git-commit` 技能被激活时，先调用本技能生成 plan 文件，再执行 commit
- `rwa-platform-iteration` 技能完成一轮需求迭代后，commit 前自动触发

如果本轮只是纯讨论、计划、查询或没有改项目文件，可以不执行。

## 文件位置与命名规则

### 位置

工程根目录 `plan/` 文件夹。

### 命名格式

`YYYY-MM-DD-HHmm-type-scope.md`

- `YYYY-MM-DD`：提交日期
- `HHmm`：提交时间（24 小时制，如 1545）
- `type`：Conventional Commits 类型（feat / fix / docs / refactor / test / chore / build / ci / perf / style）
- `scope`：简短英文描述（kebab-case，如 investor-preview、intermediary-kyc、material-preview-dialog）

示例：`plan/2026-07-30-1545-feat-investor-material-preview.md`

## 文件内容章节结构

每份 plan 文件**强制包含**以下 5 个章节，缺一不可：

### 1. 变更概要

- 本轮 commit 的简要概述（2-3 句话）
- 变更类型（feat / fix / docs 等，与 commit message type 一致）
- 影响范围（哪些门户 / 模块：投资者、发行方、中介机构、管理后台、共享数据层、通用组件）
- 关联的需求来源（用户投喂的需求描述或 issue 编号）

### 2. 需求详情

- 新增 / 修改需求的详细业务说明
- 字段说明（新增字段、修改字段、废弃字段）
- 流程说明（新增流程、修改流程、状态机变化）
- 角色职责变化（涉及的投资者 / 发行方 / 中介机构 / 管理后台角色职责调整）
- 校验规则变化（新增校验、修改校验、废弃校验）

### 3. 文件清单

- 修改 / 新增的文件路径列表，按门户 / 模块分类
- 每个文件标注修改要点（1-2 句话说明该文件改了什么）
- 区分"新增文件"和"修改文件"
- 标注是否涉及共享数据层、通用组件、状态字典等基础设施

### 4. 测试要点

- 测试需要关注的场景（正常流程、边界条件、异常场景）
- 验收标准（明确的本轮交付物验收条件）
- 回归测试建议（可能受影响的既有功能）
- 演示路径建议（如何向业务方演示本次改动）

### 5. PRD 同步说明

- 本轮同步更新了哪些 PRD 文档（列出 `public/prd/` 下具体文件）
- PRD 版本号变化（如 V1.5 → V1.6）
- PRD 口径变更点（流程图、字段说明、角色职责、校验规则等变化）
- 如果某需求无需 PRD 改动，说明理由

## 历史文件管理

- `plan/` 文件夹只保留最近 80 份 plan 文件
- 超过 80 份时，删除最早的文件（按文件名日期时间排序）
- 在生成新文件前，先扫描 `plan/` 目录：
  - 若文件数 ≥ 80，删除最早的文件（排除 `README.md` 和 `.gitkeep`）
  - 按文件名（即日期时间）排序，删除最旧的

## 三技能联动规则

### 与 git-commit 技能联动

- 当 `git-commit` 技能被触发时，**先执行本技能生成 plan 文件**，再执行 commit
- plan 文件生成后，与本次 commit 的其他文件一起 `git add` 并 commit
- commit message 中可引用 plan 文件路径（如 `plan/2026-07-30-1545-feat-investor-material-preview.md`）
- 执行顺序：`git add` → 生成 plan 文件 → `git add plan/xxx.md` → `git commit`

### 与 codegraph-sync-after-requirement 技能联动

- 执行顺序：需求迭代完成 → 生成 plan 文件 → git commit → codegraph sync
- plan 文件生成是 commit **前置条件**
- codegraph sync 是 commit **后置收尾**
- 不要颠倒顺序，避免 plan 文件未提交就同步代码图

### 与 rwa-platform-iteration 技能联动

- `rwa-platform-iteration` 技能的"需求投喂同步规则"第 6 条要求生成 plan 文件
- 本技能是 `rwa-platform-iteration` 路由表中"需要执行 git commit"场景的自动激活技能

## 文件生成工作流

1. **检查目录**：检查 `plan/` 文件夹是否存在，不存在则创建（含 `.gitkeep`）
2. **清理历史**：扫描 `plan/` 目录现有 `.md` 文件（排除 `README.md`），若 ≥ 80 份，按文件名排序删除最早的
3. **分析改动**：根据 `git diff --cached` 或 `git status` 分析本轮改动文件列表
4. **收集上下文**：结合本轮需求迭代的上下文（来自 `rwa-platform-iteration` 技能的工作记录、PRD 更新记录、用户投喂的需求描述）
5. **生成文件**：按 5 章节结构生成 Markdown 文件，文件名遵循 `YYYY-MM-DD-HHmm-type-scope.md`
6. **加入暂存**：将生成的 plan 文件加入 `git add` 列表
7. **继续 commit**：继续执行 `git-commit` 技能的后续流程

## 规则优先级

- 本技能的 plan 文件生成是 commit 的**前置硬规则**，不可跳过
- 如果生成 plan 文件失败，commit 应暂停并向用户说明失败原因，由用户决定是否继续
- 纯文档修改、配置调整、依赖升级等非需求类 commit，可简化 plan 文件内容（5 章节结构保留，但每章节内容可精简），**但仍需生成**
- 本规则优先于"直接 commit"的惯性，即使用户只说"提交一下"，也要先生成 plan 文件

## 边界情况处理

1. **首次提交**：`plan/` 文件夹不存在时，先创建文件夹、`.gitkeep` 和 `README.md`
2. **纯配置修改**：如 `.gitignore`、`package.json`、`tsconfig.json` 等非需求类修改，plan 文件内容可简化，"需求详情"和"PRD 同步说明"章节可标注"无业务需求变更"，但仍需生成
3. **多文件同日提交**：同一天多次提交时，时间戳（HHmm）确保文件名不冲突
4. **生成失败**：plan 文件生成失败时，暂停 commit 并向用户说明失败原因，由用户决定是否继续
5. **文件数超限**：生成新文件前先扫描，删除最早的文件

## 执行示例

假设本轮完成了"投资者门户用户中心新增 KYC 文件在线预览"需求：

1. 检查 `plan/` 目录存在
2. 扫描现有文件，若 ≥ 10 份删除最早
3. 分析 `git diff --cached`，识别改动的文件
4. 收集本轮需求上下文：用户要求、PRD 更新版本、交互原型改动
5. 生成文件 `plan/2026-07-30-1545-feat-investor-kyc-preview.md`，包含 5 章节
6. `git add plan/2026-07-30-1545-feat-investor-kyc-preview.md`
7. 继续执行 `git commit -m "feat(investor): 用户中心新增 KYC 文件在线预览"`
