# 仓单 PRD 流程图体系、核心状态机与页面 hydration 修复

## 一、变更概要

本轮为仓单数字化质押融资 PRD（`public/prd/warehouse-tokenization-prd.md`）补齐可视化流程图与状态机规范，并修复 6 个业务页面在服务端渲染阶段读取浏览器存储导致的 hydration 不一致问题。

- PRD 新增 14 张带箭头连线的关系图（1 张全链路总图 + 12 张业务场景图 + 1 张状态流转总图）
- PRD 新增「六、核心状态机与流转规则」章节，含仓单凭证、质押单、解押单三个状态机与逾期三规则
- PRD 章节结构调整：7.4/7.5 归入独立第七章，5.8-5.12 层级统一，编号空缺补充说明
- 新增可复用 SVG 流程图渲染器，支持 mermaid 的 `flowchart/graph` 语法
- 修复白名单、惠银授权、仓单凭证、质押历史、质押池、通知中心 6 个页面的 hydration 问题

## 二、需求详情

### 1. 流程图渲染器

在 `prd-document-renderer.tsx` 中识别首行为 `flowchart LR/TD/RL/BT` 或 `graph TD` 的代码块，交由新增的 `PrdFlowGraph` 组件渲染，其余代码块仍走原有渲染路径。

组件能力：

- 解析节点定义（`A[文本]`、`B{判断}`、`C(["终端"])`）、带标签连线（`A -->|条件| B`）、纯箭头连线
- 按 LR/TD 方向自动分层布局，贝塞尔曲线连接，带箭头 marker
- 驳回、回流类反向边自动绕行，避免与主链路重叠
- 输出内联 SVG，不依赖外部图表库

### 2. PRD 新增 3.3 业务线逻辑流程图

| 编号 | 流程图 |
| --- | --- |
| 3.3.1 | 总图 · 仓单数字化质押融资全链路 |
| 3.3.2 | 联合登录与授权 |
| 3.3.3 | 企业预授信申请与门控 |
| 3.3.4 | 仓单数字凭证创建 |
| 3.3.5 | 质押申请、锁仓与审批 |
| 3.3.6 | 钱包签名入池与放款 |
| 3.3.7 | 解押申请、核算与回款 |
| 3.3.8 | 到期未赎回处置 |
| 3.3.9 | 解押单逾期处置三规则 |
| 3.3.10 | 债权数字凭证铸造 |
| 3.3.11 | 四岗位双人复核内控 |
| 3.3.12 | 平台收费体系 |
| 3.3.13 | 白名单注册与平台入驻 |

### 3. PRD 新增第六章 核心状态机与流转规则

- 6.1 仓单数字凭证状态机：`alternativeListingStatus` 六态全表（待上链、已上链、锁仓中、已质押、解押中、已销毁等）
- 6.2 质押单状态机：12 个主状态，补充锁仓失败、驳回即解锁、再质押、销毁、到期五个分支口径
- 6.3 解押单状态机：逾期三规则、自动执行函数、三个页面的职责边界
- 6.4 状态流转总图（mermaid 连线图）

### 4. PRD 结构调整

- 原 5.3.1 之后的 7.4/7.5 移至新增第七章「内控与处置规则」
- 5.8/5.9/5.10/5.12 由二级标题统一为三级，子节降为四级
- 合并重复的 5.2.3
- 补充缺失的 5.11 WMS 仓库后台说明（含锁仓/解锁凭证、失败回执、路由）
- 5.2.2 下线内容移入附录 11.3 历史形态存档
- V5.8 起的版本记录整理至附录 11.4，并补表头
- 5.4-5.7、7.1-7.3 编号空缺在章节开头加说明，保持原有引用稳定
- 追加 V9.134 版本记录

### 5. hydration 修复

页面在渲染期直接读取 `localStorage`，服务端与客户端首屏结果不一致，触发 React  hydration 错误。统一处理方式：

- 用 `Suspense` 包裹内容组件，拆出 `*PageInner` 内部组件
- 在读取浏览器存储前增加挂载守卫（`mounted` 状态）
- 授权回调页显式声明 `export const dynamic = 'force-dynamic'`

涉及页面：`admin/whitelist`、`auth/huiyin/authorize`、`issuer/warehouse`、`issuer/warehouse/pledge-history`、`issuer/warehouse/pledge-pool`、`components/common/notification-center`。

## 三、文件清单

| 文件 | 变更类型 | 说明 |
| --- | --- | --- |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | 新增 3.3 与第六章，结构调整，V9.134 版本记录 |
| `src/components/common/prd-flow-graph.tsx` | 新增 | SVG 连线流程图渲染器 |
| `src/components/common/prd-document-renderer.tsx` | 修改 | 接入流程图渲染分支 |
| `src/app/admin/whitelist/page.tsx` | 修改 | Suspense 拆分 |
| `src/app/auth/huiyin/authorize/page.tsx` | 修改 | force-dynamic |
| `src/app/issuer/warehouse/page.tsx` | 修改 | Suspense 拆分 |
| `src/app/issuer/warehouse/pledge-history/page.tsx` | 修改 | Suspense 拆分 |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 修改 | Suspense 拆分 |
| `src/components/common/notification-center.tsx` | 修改 | 挂载守卫 |

## 四、测试要点

1. 打开 `/prd/warehouse-tokenization-prd`，确认 3.3 的 13 张图均渲染为 SVG，含箭头连线与条件标签
2. 确认第六章 6.1-6.3 为表格、6.4 为流程图
3. 校验章节顺序：5.8 → 5.9 → 5.10 → 5.11 → 5.12 → 六 → 七 → 八，无交叉
4. 浏览器控制台无 hydration 报错（React #418/#423）
5. 依次打开 6 个修复页面，首屏正常、无闪烁、控制台无 error
6. 移动端宽度下流程图可横向滚动查看，不溢出容器

## 五、PRD 同步说明

本轮 PRD 与实现同步更新：

- 3.2 提示语已指向 3.3
- 第六章状态机取值与 `src/lib` 中实际字段、状态常量口径一致
- 5.11 为编号占位说明，未新增功能
- 版本记录追加 V9.134

后续若调整状态枚举或流程节点，需同时更新 3.3 对应流程图与第六章状态表。
