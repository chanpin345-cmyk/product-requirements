---
name: open-design
description: 接入 Open Design 开源设计引擎 — 包含 259+ 设计技能、142+ 设计系统，可生成 Web/桌面/移动端原型、幻灯片、图片、视频、HyperFrames 动效。当用户需要高质量 UI 设计、设计系统搭建、原型生成时自动激活。
---

# Open Design 技能

## 什么是 Open Design

[Open Design](https://github.com/nexu-io/open-design) 是一个**本地优先的开源设计工具**，核心能力：

- **259+ 设计技能** — 从品牌设计到原型生成全覆盖
- **142+ 设计系统** (DESIGN.md) — 品牌级设计规范
- **多格式输出** — HTML 原型 / PDF / PPTX / MP4 视频 / 图片
- **HyperFrames** — 程序化动效动画
- **MCP 服务集成** — 可直接接入 Claude Code
- **65K+ GitHub Stars** — 社区活跃，Apache-2.0 开源

## 安装方式

### 方式一：下载桌面应用（推荐）

1. 前往 [Releases 页面](https://github.com/nexu-io/open-design/releases) 下载 macOS ARM64 DMG
2. 安装后打开应用，自动加载 259+ 技能和 142+ 设计系统
3. 在应用的 Settings → Execution mode 中启用 MCP 集成

### 方式二：Docker 运行

```bash
git clone https://github.com/nexu-io/open-design.git
cd open-design/deploy
cp .env.example .env
# 编辑 .env，填入 OD_API_TOKEN
docker compose up -d
# 访问 http://localhost:7456
```

### 方式三：本地开发运行

```bash
git clone https://github.com/nexu-io/open-design.git
cd open-design
corepack enable
pnpm install
pnpm dev
```

### 接入 Claude Code

安装后运行：
```bash
od mcp install claude
```

这会将 Open Design 的 MCP 服务注册到 Claude Code 配置中。之后 Claude 可以直接调用 Open Design 的能力：
- 根据需求生成设计原型
- 应用设计系统规范
- 导出 HTML/PPTX/PDF 格式

## 适用场景

当以下需求出现时自动激活本技能：
- 需要高质量 UI 设计稿、原型图
- 需要搭建或应用设计系统规范
- 需要生成品牌级落地页、PPT、展示材料
- 需要快速迭代设计概念并输出可交付格式
- 需要将设计规范与前端代码对齐

## 与项目现有技能的配合

- **frontend-design** — 负责四端页面的 UI/UX 设计和实现
- **open-design** — 负责设计系统定义、品牌风格、原型导出
- **ui-design-system** — 负责 shadcn/Radix 组件规范
- **creative-aesthetics** — 负责独特审美定调

建议配合流程：`open-design`（定设计规范）→ `ui-design-system`（组件落地）→ `frontend-design`（页面实现）