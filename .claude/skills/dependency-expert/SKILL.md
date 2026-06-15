---
name: dependency-expert
description: 依赖管理专家 — 分析、优化和管理项目依赖。处理 package.json 配置、依赖版本冲突、包大小优化、升级策略、安全审计和锁文件问题。
---

# Dependency Expert 技能 — 依赖管理

## 目标

科学管理项目依赖，避免"依赖地狱"。从安装、升级、清理到安全审计，保持依赖的健康和轻量。

## 适用范围

- ✅ 新项目搭建时选择依赖
- ✅ 定期依赖审查和升级
- ✅ 依赖冲突/版本不兼容排查
- ✅ 构建体积优化（减少未使用的包）
- ✅ 安全漏洞扫描和修复
- ✅ 理解依赖关系（为什么装了某个包）
- ❌ 不是替换 `pnpm` 等包管理器，而是辅助决策

## 核心原则

### 1. 少即是多

每个依赖都有成本：
- **安装时间** — `pnpm install` 变慢
- **构建体积** — 增加 bundle size
- **安全风险** — 更多的攻击面
- **维护负担** — 需要跟进版本更新
- **锁定版本** — 锁定精确版本号，避免自动 minor/patch 升级引入兼容问题

**规则**：
- 能用原生 API 解决的，不装包
- 能用单一工具的，不装全家桶
- 只在用到的文件中 import，不在入口处全量导入
- 定期审查 unused dependencies

### 2. 版本管理规范

```jsonc
// 项目依赖 — 运行时必须的包，锁定主要版本
"dependencies": {
  "next": "^14.2.0",        // caret: 允许 minor/patch 升级，不升 major
  "react": "^18.3.0",
  "lucide-react": "^0.400.0"
}

// 开发依赖 — 仅构建/测试/开发时使用
"devDependencies": {
  "typescript": "^5.4.0",
  "vitest": "^1.6.0",
  "@types/react": "^18.3.0"
}
```

### 3. 本项目已使用的核心依赖

| 类别 | 包名 | 用途 |
|------|------|------|
| 框架 | next, react, react-dom | 前端框架 |
| UI | tailwindcss, @radix-ui/*, lucide-react | 样式和图标 |
| 组件库 | shadcn/ui 组件 | 已安装的 shadcn 组件 |
| 表单 | react-hook-form, zod | 表单和校验 |
| 表格 | @tanstack/react-table | 数据表格 |
| 日期 | date-fns | 日期格式化 |
| 开发 | typescript, vitest, @testing-library/*, eslint, prettier | 类型/测试/lint |

## 常用操作

### 添加依赖

```bash
pnpm add <package>             # 运行时依赖
pnpm add -D <package>           # 开发依赖
pnpm add <package>@latest       # 最新版本
pnpm add <package>@1.2.3        # 精确版本
```

### 升级依赖

```bash
# 交互式升级选择
pnpm up --latest --interactive

# 升级特定包
pnpm up <package>

# 全局升级
pnpm up --latest
```

### 清理

```bash
# 找出未使用的依赖
pnpm exec depcheck

# 清理 node_modules 重新安装
rm -rf node_modules && pnpm install

# 孤儿包检查
pnpm ls --depth=0
```

### 安全审计

```bash
pnpm audit                    # 安全审计
pnpm audit --fix              # 自动修复（如果可用）
pnpm audit --json             # JSON 格式输出
```

## 常见问题排查

### 版本冲突

```
现象: 安装时出现 ERR_PNPM_PEER_DEP_ISSUES
原因: 两个包依赖了同一包的不同版本
解决: 
1. 查看冲突报告
2. 升级相关包到兼容版本
3. 或用 pnpm.overrides 强制指定版本:

"pnpm": {
  "overrides": {
    "react": "^18.3.0"
  }
}
```

### 类型找不到

```
现象: Cannot find module '@radix-ui/react-dialog' or its type declarations
原因: 
1. 包未安装 → pnpm add
2. 类型包缺失 → pnpm add -D @types/xxx
3. tsconfig 未包含路径 → 检查 paths/compilerOptions
```

### 构建后样式丢失

```
现象: Tailwind 类名生效但构建后丢失
原因: tailwind.config 的 content 配置未包含文件路径
解决: 确保 content 包含所有使用 Tailwind 类名的文件路径
```

### Bundle 体积过大

```bash
# 分析 bundle 体积
pnpm add -D @next/bundle-analyzer

# 找出大包
pnpm why <package>
```

## 依赖决策树

**要不要装这个包？**

```
这个功能核心业务需要吗？
├─ 是 → 有更轻量的替代品吗？
│      ├─ 是 → 用轻量的
│      └─ 否 → 装，锁定版本
└─ 否 → 可以用原生 API 实现吗？
       ├─ 是 → 手写
       └─ 否 → 考虑是否真需要这个功能
```

**要不要升级？**

```
升级有 breaking change 吗？
├─ 有 → 读 changelog，评估迁移成本
│      ├─ 成本低 → 升
│      └─ 成本高 → 延后或找替代
└─ 无 → 安全升级
```

## 包版本号含义

```
^1.2.3   → 兼容 1.x.x（不升 major）
~1.2.3   → 兼容 1.2.x（只升 patch）
1.2.3    → 锁定精确版本
latest   → 最新发布版
workspace:* → workspace 内包引用
```

## RWA 项目依赖检查清单

- [ ] 是否有未使用的依赖（`depcheck`）
- [ ] shadcn/ui 组件是否通过官方 CLI 添加（`npx shadcn@latest add`）
- [ ] 是否有已知安全漏洞（`pnpm audit`）
- [ ] lockfile 是否与 package.json 一致（`pnpm install --frozen-lockfile` 能通过）
- [ ] 版本是否有不必要的锁定（用 `^` 替代固定版本号，除非有特殊原因）
- [ ] 升级 Next.js 时是否检查了迁移指南