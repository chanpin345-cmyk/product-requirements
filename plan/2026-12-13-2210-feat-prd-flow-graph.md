# 需求文档业务流程图改为 SVG 连线图渲染

## 一、变更概要

RWA 资产发行平台需求文档中的业务流程图原先被渲染为「卡片网格 + 下一步提示 + 流转关系列表」，看不到真实的流程走向。本次新增 SVG 连线流程图渲染器，把 `mermaid` 代码块统一改为带箭头连接线的图形化流程图。

覆盖 `platform-summary-prd.md`、`investor-prd.md`、`intermediary-prd.md` 三个文档共 42 个 mermaid 块（40 个 `flowchart`、2 个 `stateDiagram-v2`）。

## 二、需求详情

### 1. 新增 SVG 流程图渲染器

`src/components/common/prd-flow-graph.tsx`，能力如下：

- **语法解析**：识别 `flowchart LR/TD/RL/BT`、`graph TD`、`stateDiagram-v2`
- **节点形状**：矩形 `A[文本]`、圆角 `A(文本)`、菱形 `A{判断}`、胶囊 `A(["文本"])`
- **多行标签**：支持 `\n` 与 `<br>` 换行，节点按行自适应高度
- **连线**：`A --> B`、`A -->|条件| B`、`A -- 条件 --> B`，带箭头 marker
- **条件标签**：连线中点绘制白底圆角标签，避免与线重叠
- **状态图**：`[*] --> 状态` 映射为「开始」胶囊，`状态 --> [*]` 映射为「结束」胶囊，`A --> B: 标签` 解析为边标签
- **自动布局**：按入度做拓扑分层，同层节点垂直/水平居中排列；反向边（驳回、回退）自动绕行，不与主链路重叠
- **主题适配**：沿用 `PrdDocMeta['accent']` 的 slate/blue/indigo/amber/emerald 五套配色
- **降级**：解析失败返回 `null`，不破坏页面

### 2. 渲染入口切换

`prd-document-renderer.tsx` 中，`mermaid` 代码块先调用 `canRenderFlowGraph(source)` 判断：

- 可解析：渲染 `PrdFlowGraph`（SVG 连线图）
- 不可解析：回退原 `PrdMermaidDiagram`（卡片形式），保证任何语法都能展示

### 3. 视觉与交互

- 图顶部显示「逻辑流程图 · N 节点 / M 条连线」，右侧提示「箭头方向即业务流转方向」
- 画布按需自适应宽度，超出容器时横向滚动，不压缩节点文字
- SVG 带 `role="img"` 与 `aria-label`，描述节点数与连线数

## 三、文件清单

| 文件 | 变更类型 | 说明 |
| --- | --- | --- |
| `src/components/common/prd-flow-graph.tsx` | 新增 | SVG 连线流程图渲染器，含 flowchart 与 stateDiagram-v2 解析 |
| `src/components/common/prd-document-renderer.tsx` | 修改 | mermaid 块优先走 SVG 渲染器，失败回退卡片组件 |

## 四、测试要点

1. 打开 `/prd/platform-summary-prd`，确认流程图以 SVG 节点框 + 箭头连线呈现，顶部显示节点与连线数量
2. 逐个检查第 3、4、11、12 章的 `flowchart` 块，确认条件标签（是/否、通过/驳回）显示在连线中点
3. 检查 12.2 与另一处 `stateDiagram-v2`，确认起止节点显示为「开始」「结束」胶囊，驳回回退线不与主链重叠
4. 切换「发行方 / 中介机构 / 投资者」不同 PRD，确认蓝、靛、琥珀等主题色随之变化
5. 窄屏下流程图区域可横向滚动，节点文字不换行错位
6. 浏览器控制台无 React 报错与 hydration 警告

## 五、PRD 同步说明

本次仅调整 PRD 的**渲染方式**，不修改任何 PRD 正文内容、流程节点或状态定义：

- 三份 PRD 的 mermaid 源码保持不变，仅呈现形式由卡片改为连线图
- 后续新增流程图时，直接写 `flowchart` 或 `stateDiagram-v2` 代码块即可自动获得连线图样式
- 如需自定义节点颜色，当前版本会忽略 `classDef/style` 指令，统一使用主题配色
