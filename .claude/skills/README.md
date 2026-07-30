# 项目内技能

- `rwa-platform-iteration`：沉淀本项目在四个平台联动、演示流程、共享数据、审核链路、认购分红、预览排障等方面的长期工作方法。
- 该技能默认要求：任何一次新需求投喂都要同步更新交互原型和相关需求文档；任何一个功能改动都要同步更新所有相关门户、状态口径、PRD 和演示数据，避免局部修改导致流程不一致。
- `codegraph-sync-after-requirement`：每次完成新需求或修复并准备交付前，在终端执行 `codegraph sync`，保持代码图索引最新。
- `github-commit-plan-sync`：每次执行 git commit 前，在工程根目录 `plan/` 文件夹生成详细更新内容描述文件（Markdown 格式），包含变更概要、需求详情、文件清单、测试要点、PRD 同步说明五个章节，供开发与测试人员准确定位最新修改项。与 `git-commit` 技能和 `codegraph-sync-after-requirement` 技能三技能联动。

后续每次新增需求时，优先补充这份技能，再落代码。
