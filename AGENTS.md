# Agent 工作入口

本项目是 Starrysea 仓单数字化 · 质押借款系统（纯仓单需求项目，分支 warehouse-1.1.0）。后续任何 Agent 接手本项目时，必须先读取：

1. `AI_PROJECT_CONTEXT.md`：高频工作所需的精简项目理解。
2. `README.md`：当前启动方式、项目结构和开发原则。
3. `PROJECT_KNOWLEDGE.md`：更完整的业务、技术和状态机说明。
4. `RWA_PLATFORM_SPEC.md`：产品总纲。若与 `public/prd/warehouse-tokenization-prd.md` 冲突，以仓单 PRD 为准。

不要在没有读取上述上下文的情况下重新从页面和目录结构推断项目定位。

## 项目角色分工

| 角色 | 职责 | 触发条件 |
| --- | --- | --- |
| 产品经理（用户） | 需求分析、PRD 编写、架构决策、进度把控 | 所有产品相关任务 |
| 前端 Agent | 页面开发、组件实现、UI 交互 | 前端开发任务 |
| 后端 Agent | API 开发、数据库设计、业务逻辑 | 后端开发任务 |
| 合约 Agent | ERC-3643 合约编写与测试 | 链上相关业务 |
| 测试 Agent | 用例编写、集成测试、回归测试 | 测试相关任务 |
| 文档 Agent | PRD 更新、技术文档、API 文档 | 文档相关任务 |

## 工作约定

- 项目根目录：`/Users/意智海/claude code项目/RWA资产发行系统projects_codex`
- 包管理器：`pnpm`
- 开发预览：`DEV_HOST=127.0.0.1 PORT=5001 pnpm run dev`
- 当前系统是高保真业务原型，核心跨门户状态主要由 mock 数据、context 和 localStorage 驱动。
- 做需求前先判断影响的是发行方（商户）、金融机构 SCF、托管系统、南通仓 WMS、Starrysea 钱包，还是跨门户仓单闭环。
- 修改跨门户状态前，优先检查 `src/lib/warehouse-tokenization.ts`、`src/lib/pledge-pool-config.ts`、`src/lib/scf-roles.ts`、`src/contexts/*`。
- 不要把白屏简单归因于“页面没内容”；先检查 dev server 是否卡住、浏览器 console、HTTP 响应和 Next 编译状态。
