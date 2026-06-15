---
name: codegraph
description: CodeGraph 代码知识图谱 — 快速理解代码结构、追踪调用链、分析影响范围。使用 codegraph_explore/search/callers/callees/impact 等工具，替代手动 grep+read 的探索方式。
---

# CodeGraph 技能

## 核心用法

先想清楚要查什么，再选对应工具。Codegraph 是索引好的，不用 grep+read 来回跳。

| 场景 | 工具 | 一句话说明 |
|------|------|-----------|
| 某个功能怎么工作的 | `codegraph_explore` | 一次调用返回相关符号+源码 |
| 搜索符号在哪定义 | `codegraph_search` | 按名字快速定位 |
| 谁调了这个函数 | `codegraph_callers` | 找出所有调用方 |
| 这个函数调了谁 | `codegraph_callees` | 展开调用链 |
| 改这个会影响什么 | `codegraph_impact` | 影响范围分析 |
| 查看单个符号详情 | `codegraph_node` | 签名+位置+body |
| 项目文件分布 | `codegraph_files` | 按语言/目录查看 |

## 常用快捷指令

```bash
codegraph status              # 查看索引状态
codegraph sync                # 手动同步索引（改完代码后执行）
```

## 配合已有 skill

每次完成修改后，`codegraph-sync-after-requirement` 技能会自动要求执行 `codegraph sync`，保持索引最新。

## 当前项目索引（已就绪）

```
文件: 652  |  节点: 3,788  |  边: 10,253
```