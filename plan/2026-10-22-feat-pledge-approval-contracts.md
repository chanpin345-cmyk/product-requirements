# 2026-10-22 feat 质押审批改多类合同上传、去合同编号（V9.35）

## 一、变更概要

汇银业务管理员「质押审批」弹窗：移除「合同编号」录入与单份「合同文件」上传，改为**审批合同文件四类槽位**——借款合同（必传）/ 质押合同（必传）/ 担保合同（选传）/ 更多合同文件（选传 · 可多份），每份支持选择/重传/移除/预览；合同落库 `PledgeRecord.contracts`，各展示点同步。

## 二、需求详情

> 汇银业务员人工审核的时候需要上传借款合同（必传）、质押合同（必传）、担保合同，及支持上传更多合同文件；其中的合同编号去掉。

- **审批弹窗表单**：核定金额/年化利率/借款周期不变；原「合同编号」输入框与「合同文件」单文件上传整体移除，替换为「审批合同文件」区块（ContractSlot 组件 × 3 + 更多合同文件多份列表）。
- **必传校验**：借款合同、质押合同两类未传齐 → 「审批通过（待代币入池）」toast 拦截；数据层 `approvePledge` 以 `isPledgeContractsComplete` 兜底返回 null。
- **数据层**：`PledgeContractFile = { kind: 'loan'|'pledge'|'guarantee'|'other', name, size?, dataUrl?, uploadedAt, uploadedBy? }`；`PledgeRecord.contracts` 新字段；`contractNo`/`contractFile` 废止保留（历史种子兼容），新审批/重提时清除旧残留；`PLEDGE_CONTRACT_KINDS`/`PLEDGE_CONTRACT_LABELS` 常量。
- **文件规格**：PDF/图片；≤2MB 读 dataUrl（真实内嵌预览），超限仅元信息（预览走模拟文档）。
- **展示同步**：
  - SCF 质押记录展开行：「审批合同 n 份：借款合同、质押合同…」逐份点击预览（历史种子 contractNo/contractFile 兼容分支）。
  - 发行方质押池「已审批」横幅：改显「审批合同 n 份」（历史种子回退合同编号）。
  - 转币入池指令弹窗：改显审批合同类型清单（历史种子回退合同编号行）。
  - 转账详情页仓单区：合同编号行对新记录自动隐藏（字段为空即不渲染）。
- **审批回显**：打开审批弹窗回显该质押单已有 contracts（驳回重提场景可逐份替换/追加）。
- **演示种子**：已审批记录自动归集演示合同（借款+质押必传两类；偶数序号追加担保、序号 0 追加其他附件），无 dataUrl 预览走模拟文档；待审批记录不补，保留上传演示。版本 26→27。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/lib/warehouse-tokenization.ts` | 修改 | PledgeContractFile/PLEDGE_CONTRACT_KINDS/PLEDGE_CONTRACT_LABELS/isPledgeContractsComplete；PledgeRecord.contracts；approvePledge 参数改造 + 必传兜底；submitPledge 重提清 contracts；种子归集演示合同；版本 26→27 |
| `src/app/scf/pledges/page.tsx` | 修改 | 审批弹窗合同编号/单文件 → 四类合同槽位（ContractSlot + 更多合同文件）；必传拦截；回显；展开行合同清单 |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 修改 | 已审批横幅与转币入池弹窗改显审批合同（历史兼容） |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | V9.35 版本历史；5.3.2 流程第 1 步、5.6.5 审批操作与展开行、7.3 审批规则、11.1 旅程 A 第 7 步、5.8 转账详情合同编号行说明 |

## 四、测试要点

1. 审批弹窗：无「合同编号」输入；借款合同/质押合同/担保合同三槽 + 更多合同文件可多份；必传两类未传时提交 toast 拦截。
2. 四类文件注入提交：toast 审批通过、落库 contracts kind 正确（loan/pledge/guarantee/other）、contractNo 清空；列表状态推进「已审批·待代币入池」。
3. 展开行「审批合同 n 份」逐份点击预览；历史种子（contractNo 单合同）兼容展示。
4. 发行方质押池：已审批横幅显「审批合同 n 份」；转币入池弹窗显合同类型清单。
5. 重提回显：再次打开审批弹窗回显已传合同，可替换/移除/追加。
6. 回归：tsc 相关文件零错误；/scf/pledges、/issuer/warehouse/pledge-pool 200；放款/还款/凭证链路不受影响。

## 五、PRD 同步说明

PRD：5.3.2 质押流程第 1 步、5.6.5 审批操作行与展开行说明、7.3 审批规则、11.1 旅程 A 第 7 步均改为 V9.35 合同文件口径；5.8 转账详情页标注合同编号行对新记录自动隐藏；版本历史新增 V9.35。

## 六、待办（用户已提出、尚未开始）

商户发起质押申请时可查看/修改铸币五类材料并新增其他文件、提交审核；汇银驳回后商户按驳回意见重传文件；汇银再次审核时以专属「更新文件」模块直观看到商户新上传文件（V9.36 候选需求，待确认后开工）。
