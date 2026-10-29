# V9.70 · 质押材料固化规则（首押前可改一次/首押审批后固化/铸币提示）

## 变更概要

三条规则：① 第一次质押前可重新上传修改铸币时提交的 5 份文件（唯一一次机会）；② 第一笔质押审批通过后彻底固化（业务借贷关系成立），此后该仓单任何新质押都不能改；③ 铸币时提示用户确保材料正确（传错后果自负）。

## 实现

### ① 首押判定（数据层）
`isPledgeMaterialsLocked(state)`：`pledgeHistory` 任一记录 `approvalStatus === 'approved'` 即固化。
- 无 approved 记录（首押/驳回重提）→ 材料可修改（唯一一次）
- 有 approved 记录 → 固化，只读

### ② 质押弹窗材料区（pledge-pool）
- `materialsLocked` state 在两个预填点（goPledgeStep2 首押/goPledgeStep3 驳回重提）按 `isPledgeMaterialsLocked(target.state)` 设置；打开弹窗时重置 false
- `MintMaterialsUploadList` 新增 `readOnly` / `hint` props：
  - readOnly=true：隐藏全部「上传/重新上传」按钮，仅保留预览；标题「质押申请材料（已固化 · 铸币材料快照）」；琥珀固化提示
  - readOnly=false：标题不变；蓝条提示「首笔质押审批通过后材料将固化——此后该仓单的新质押不可再修改（唯一一次修改机会，请确保材料正确）」

### ③ 铸币提交提示（workbench）
- 铸币申请提交 toast 补 description：「请确保五类材料真实准确：材料将随仓单固化，仅首笔质押审批通过前可修改一次，传错后果自负」

## 浏览器验证（已验证）

- ✅ 首押仓单（whr_016 驳回重提路径）：材料可编辑（5 个上传/重传按钮）+ 蓝条唯一一次提示
- ✅ 已固化仓单（whr_001）：材料只读（0 个上传按钮、仅预览）+ 标题「已固化」+ 琥珀固化提示
- ✅ ts-check 92 = 基线零新增
