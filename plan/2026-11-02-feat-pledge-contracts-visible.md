# V9.77 · 质押审批合同全员可见——商户与其他汇银管理员可预览/下载

## 变更概要

汇银业务专员初审上传的审批合同（V9.35 四类，`PledgeRecord.contracts`）从「仅汇银部分环节可见」扩展为**全员可见**：商户（发行方）此前只能看「合同 N 份」计数，现可在质押池/历史记录多处预览下载；SCF 解押核算初审/复核两弹窗补齐合同展示。

## 实现

### 新建共享面板 `src/components/warehouse/pledge-contracts-panel.tsx`
- contracts-only：类型徽章（借款/质押/担保/其他，同类多份序号）+ 文件名/大小 + 预览（FilePreviewDialog 内嵌 dataUrl/模拟文档）+ 下载（downloadMaterialFile）
- props `{ receiptId, pledgeId?, title? }`：pledgeId 缺省取 state.pledge，指定时定位 pledgeHistory 历史笔；空态「暂无审批合同」

### 发行方挂载（pledge-pool/page.tsx + pledge-history-entries.tsx）
- 「汇银已审批·待代币入池」横幅：计数行升级为完整面板
- 「仓单质押信息」快捷弹窗：LoanInterestTable 后挂面板
- 解押「确认还款」横幅：底部挂面板（还款前可核对合同）
- 质押历史：PledgeHistoryEntry 加 `receiptId` prop，已审批后的条目挂面板（pledge-history/page.tsx 传参）

### SCF 挂载（redemptions/page.tsx + pledges/page.tsx）
- 解押核算初审弹窗：ReceiptReviewFilesPanel 开 `includeContracts`
- 解押核算复核弹窗：初审核定卡后挂 PledgeContractsPanel
- 质押列表展开区：合同行补「下载」按钮（原仅预览）

## 浏览器验证（已验证）

- ✅ 发行方已审批横幅面板：whr_008 种子 4 份合同（借款/质押/担保/其他）行渲染，预览弹窗（合同预览 · 借款合同 + 元信息行）打开正常
- ✅ 质押信息快捷弹窗：面板同源可见
- ✅ 质押历史页：21 个面板渲染，预览/下载按钮齐全
- ✅ SCF 解押核算初审弹窗：ReceiptReviewFilesPanel 含「借款合同（审批上传）」等合同段
- ✅ SCF 解押核算复核弹窗（现场初审一笔后切业务主管）：面板 4 份合同行 + 5 组预览/下载
- ✅ SCF 质押列表展开卡片：「审批合同 4 份」+ 4 个下载按钮
- ✅ ts-check 92 = 基线零新增

## PRD 同步

版本历史 V9.77 行
