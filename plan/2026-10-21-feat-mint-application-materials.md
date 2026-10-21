# 2026-10-21 feat 铸币申请五类材料必传 + 仓单材料弹窗（V9.28 · 合规分支首需求）

## 一、变更概要

商家发起铸币申请时新增**五类随附单据必传**（采购合同 / 发货单 / 物流单据 / 报关单 / 入库单）；铸币完成后，商家可在已铸币仓单卡片的「**仓单材料**」弹窗中**预览 / 下载**各文件。中介（合约技术服务机构）铸币任务面板同步新增材料**只读核验**区块。

## 二、需求详情

### 需求原文

> 商家发起铸币申请的时候需要上传：采购合同、发货单、物流单据、报关单、入库单；铸币完成后商家可以在已铸币的仓单的"仓单材料"弹窗中预览/下载查看各文件。

### 设计要点

- **五类必传**：铸币申请弹窗内新增「铸币申请材料」区块（共享组件 `MintMaterialsUploadList`），五类单据逐行上传——每行显示材料名、上传/重传按钮、已上传态（文件名/大小/上传时间/预览）；计数「n / 5 已上传」；未传齐时「提交铸币申请」按钮**置灰**（hover title 提示）+ 数据层 `submitMintApplication` 以 `isMintMaterialsComplete` **兜底拦截**（不齐返回 null，不落状态、不派任务）。
- **文件规格**：PDF / 图片，单文件 ≤200MB（超限 toast 拦截）；≤2MB 读 dataUrl 支持真实内嵌预览与下载，>2MB 仅记元信息（预览走模拟文档）。
- **重提回填**：铸币失败「重新提交铸币申请」时回填此前已传材料，可逐份替换。
- **落库**：材料随申请写入状态机 `WarehouseTokenizationState.mintMaterials`（key：purchase_contract / shipment_order / logistics_doc / customs_declaration / warehouse_receipt；值：name/size/dataUrl/uploadedAt/uploadedBy）。
- **仓单材料弹窗**：工作台「已铸币 / 已交付」状态仓单卡片头部新增「仓单材料」按钮 → `WarehouseMaterialsDialog` 五类单据逐行展示（材料名/文件名/大小/上传时间/上传人），每行「预览」（FilePreviewDialog：真实文件 iframe 内嵌渲染，无 dataUrl 的演示归集材料走模拟文档并展示材料元信息）+「下载」（有 dataUrl 以原始文件名触发浏览器下载；无 dataUrl toast 说明演示材料未附原始文件）。
- **中介联动**：合约技术机构铸币任务面板「合约自动化部署」下方新增 `MintMaterialsInlineList` 只读核验区块（按 assignment.assetId 读状态机材料，5/5 计数 + 逐份预览/下载）；铸币任务描述补「铸币申请材料五类已随单上传」。
- **演示种子**：已发起铸币（待部署/部署中/已铸币/已交付）的种子仓单自动归集五类演示材料（文件名 `{仓单号}_{材料名}.pdf`，无 dataUrl 走模拟文档）；演示数据版本 **21→22** 旧存档自动重建。顺带修复 `warehouse-demo-reset.ts` 硬编码版本号 18 → 引用 `DEMO_DATA_VERSION` 常量。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/lib/warehouse-tokenization.ts` | 修改 | 新增 `MINT_MATERIAL_KEYS` / `MINT_MATERIAL_LABELS` / `MintMaterialFile` / `MintMaterials` / `isMintMaterialsComplete`；`WarehouseTokenizationState.mintMaterials` 字段；`submitMintApplication` 第 3 参收材料 + 不齐拦截；种子后处理归集演示材料；`DEMO_DATA_VERSION` 21→22 |
| `src/components/warehouse/mint-materials.tsx` | 新增 | 共享组件：`MintMaterialsUploadList`（上传列表，函数式 onChange 防并发覆盖）、`WarehouseMaterialsDialog`（材料弹窗预览/下载）、`MintMaterialsInlineList`（中介只读核验）、`downloadMaterialFile` |
| `src/app/issuer/warehouse/page.tsx` | 修改 | 铸币申请弹窗接入上传列表 + 必传置灰拦截 + 重提回填；已铸币/已交付卡片「仓单材料」按钮 + 弹窗；任务描述补材料说明 |
| `src/app/intermediary/workbench/page.tsx` | 修改 | 铸币任务面板新增材料只读核验区块（getReceiptWithState 读状态机） |
| `src/lib/warehouse-demo-reset.ts` | 修改 | 硬编码版本 18 → `DEMO_DATA_VERSION` 常量 |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | V9.28 版本历史；5.2.2 材料字段行；5.2.3 仓单材料段；5.5.2 中介核验段 |

## 四、测试要点

1. **必传拦截**：铸币申请弹窗 0/5 时提交按钮置灰；逐个上传至 5/5 后解禁（并发连续上传不互相覆盖——函数式更新已验证）。
2. **上传规格**：>200MB toast 拦截；小文件上传后行内显示文件名/大小/时间，可预览（iframe 内嵌）与重传。
3. **落库与派单**：提交后状态机 `mintMaterials` 五类齐全（实测 whr_113 五份真实 dataUrl 落库）、中介任务描述含材料说明。
4. **仓单材料弹窗**：已铸币/已交付卡片按钮 → 五类单据逐行展示，种子材料预览走模拟文档（含材料类型/文件名/大小/上传时间/上传人），真实上传文件预览内嵌渲染 + 下载原始文件名。
5. **中介核验**：workbench 铸币任务详情 → 「商家铸币申请材料」区块 5/5 + 逐份预览/下载。
6. **重提回填**：铸币失败仓单重新提交 → 材料回填可替换。
7. **种子迁移**：旧存档（<v22）自动重建为带材料种子；重置演示数据后版本号写 22。
8. **回归**：`npx tsc --noEmit` 本次文件零错误；`/issuer/warehouse`、`/intermediary/workbench` HTTP 200。

## 五、PRD 同步说明

`public/prd/warehouse-tokenization-prd.md`：版本历史新增 **V9.28**；5.2.2 铸币申请字段表新增「铸币申请材料（五类必传）」行；5.2.3 新增「仓单材料」段（按钮位置/弹窗字段/预览下载口径）；5.5.2 新增「商家铸币申请材料核验」段。
