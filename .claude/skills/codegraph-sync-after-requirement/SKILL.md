---
name: codegraph-sync-after-requirement
description: 用于本 RWA 项目每次完成一个新需求、功能修改、页面调整、文档同步或修复任务后的收尾动作。只要本轮对项目文件做了变更并准备交付结果，就必须在终端执行 codegraph sync，让代码图索引保持最新。
---

# CodeGraph 同步收尾技能

## 触发时机

每次完成一个新需求或修复任务后，在最终回复用户前执行：

```bash
codegraph sync "/Users/意智海/claude code项目/RWA资产发行系统projects_codex"
```

## 执行规则

- 只在本轮已经完成项目变更、准备交付结果时执行。
- 在测试或类型检查之后执行，作为最后的索引同步动作。
- **必须显式传入项目真实磁盘路径** `/Users/意智海/claude code项目/RWA资产发行系统projects_codex` 作为参数。原因：TRAE 工作区路径（`~/Library/Application Support/...`）与项目真实磁盘路径不同，不传路径参数时 codegraph 无法解析到数据库文件，会报 `unable to open database file` 错误。
- 如果命令失败，在最终回复中说明失败原因和输出摘要。
- 不要用其他命令替代 `codegraph sync`。
- 如果本轮只是纯讨论、计划、查询或没有改项目文件，可以不执行。

## 排错参考

- 如果 `codegraph sync` 不带路径参数报 `unable to open database file`，改为带真实磁盘路径参数执行即可解决。
- 可用 `codegraph status "<真实路径>"` 验证索引状态（Files/Nodes/Edges/DB Size）。
- 可用 `codegraph index "<真实路径>"` 重建完整索引（耗时较长，仅在数据库损坏或首次初始化时使用）。
- `.codegraph/` 目录下的 `codegraph.db` 是数据库文件，被 `.gitignore` 忽略，不会提交到 Git。
