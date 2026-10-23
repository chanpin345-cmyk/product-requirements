# V9.50 质押申请携带材料（查看/修改/补充）+ 汇银「更新文件展示模块」

## 变更概要

商户发起仓单质押借款时，可在质押弹窗第 2 步查看自己在铸币时提交的 5 份材料（自动预填快照），可逐份替换（不可移除、五类必传），并可新增上传自由命名的补充材料（选传、可多份、可增删/重传/预览），随质押申请一并提交汇银审核。汇银驳回后，商户按驳回意见在「修改并重新提交」弹窗中重传/补充材料；汇银再次审批时，审批弹窗新增「更新文件展示模块」，以「新上传」徽章直观列示本轮相对上一轮被替换/新增/删除的材料，供复核。

## 需求详情

- **材料快照口径**：质押申请材料 = 铸币材料快照副本，落 `PledgeRecord.pledgeMaterials`（五类）+ `extraMaterials`（补充），不回写铸币存档 `state.mintMaterials`
- **变更标记机制**：驳回重提（复用同 id）时数据层 `diffPledgeMaterials` 与上一轮快照 diff 生成 `materialUpdateLog`（replaced/added/removed）；仅驳回重提轮生成，首轮与锁仓失败重提不生成（后者从未进入汇银审批）
- **编辑窗口**：仅首次质押弹窗与驳回/锁仓失败重提弹窗可编辑材料；待审批（pending·locked）阶段材料只读
- **SCF 侧**：审批弹窗「更新文件展示模块」（`PledgeMaterialUpdatesPanel`，位于审核文件面板之后、人工定价之前，log 为空整块隐藏）；列表行待审批记录含变更标记时显示「材料已更新」徽章（pending-only）；驳回弹窗补材料修改提示
- **审核文件面板数据源**：`ReceiptReviewFilesPanel` 五类行改快照优先（`pledge.pledgeMaterials ?? state.mintMaterials`），四弹窗共用零迁移

## 文件清单

| 文件 | 改动 |
|---|---|
| `src/lib/warehouse-tokenization.ts` | `PledgeRecord` 新增 3 可选字段（pledgeMaterials/extraMaterials/materialUpdateLog）；新增 `PledgeExtraMaterialFile`/`PledgeMaterialChangeEntry` 类型与 `diffPledgeMaterials` 工具、`cloneMintMaterials` 私有辅助；`submitPledge` 增加 materials 入参（缺省回退快照链 + 完整性兜底校验 + 驳回重提 diff 落 log）；种子 map 链追加 V9.50 步骤（已质押记录补快照、whr_016 补 2 份演示补充材料，uploadedAt 锚定 receipt.packagedAt 防 diff 误判）；`DEMO_DATA_VERSION` 27→28 |
| `src/components/warehouse/mint-materials.tsx` | `MintMaterialsUploadList` 加 `title` 可选 prop；新增 `PledgeExtraMaterialsUploadList`（补充材料上传区：添加/重新上传（同 id 覆盖）/移除/预览，复用 MAX_FILE_BYTES 与 readFileAsDataUrl 口径） |
| `src/components/warehouse/receipt-review-files.tsx` | 五类行数据源改快照优先；新增 `PledgeMaterialUpdatesPanel`（更新文件展示模块：「新上传」琥珀徽章 + 副文案替换/新增、removed 灰字「已移除」、预览/下载） |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 质押弹窗 step2 插入「质押申请材料 + 其他补充材料」两区（品类→材料→钱包动线）；`goPledgeStep2` 预填铸币存档快照；`reopenRejectedPledge` 预填上一轮快照与补充材料；`handlePledge` 五类完整性拦截 + materials 入参；驳回横幅文案补「及申请材料」 |
| `src/app/scf/pledges/page.tsx` | 审批弹窗插入 `PledgeMaterialUpdatesPanel`；列表行「材料已更新」徽章（pending + log 非空）；驳回弹窗提示行 |
| `public/prd/warehouse-tokenization-prd.md` | 版本历史 V9.50；5.3.2 字段表加「质押申请材料」行 + 提交后快照落库口径 + 驳回复审材料规则；5.6.5 审批操作链插入更新模块 + 新增「更新文件展示模块」统一说明段 + 审核文件面板快照优先口径；7.3 审批规则补材料段；11.1 新增旅程 A-2 演示路径 |

## 测试要点（已浏览器验证）

1. ✅ 主闭环：whr_016 驳回横幅「修改并重新提交」→ 弹窗预填五类快照 + 2 份种子补充材料 → 新增 1 份补充材料 → 提交 → 数据层 `materialUpdateLog` 仅标 1 项 added（未动文件正确透传）→ WMS 上传锁仓凭证 → SCF 列表「材料已更新」徽章 → 审批弹窗「更新文件展示模块」显示「新上传 · 新增」+ 文件名 + 预览
2. ✅ 首次质押（whr_101）：五类预填铸币存档 5/5、补充材料空态「暂无补充材料」
3. ✅ 版本迁移：localStorage 版本 27→28 自动重建种子
4. ✅ 汇银/商户 MPC 钱包激活全链路（V9.46 恢复码弹窗 → 15 秒创建 → V9.49 SCF 钱包门槛自动放行）
5. ✅ ts-check / lint 触达文件零新增错误（isWalletActivated/readFileAsDataUrl 两个 unused 为基线既有）

## PRD 同步说明

原型与 PRD 已同步（本仓库铁律）：PRD 版本号推进至 V9.50，5.3.2/5.6.5/7.3/11.1（旅程 A-2）四个章节同步，版本历史含完整变更描述。
