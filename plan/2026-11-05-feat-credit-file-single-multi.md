# V9.83 · 授信申请材料单/多文件分型 + 征信报告转必须

## 变更概要

用户需求：① 公司注册证/商业登记证/营业执照/公司章程/办公室租约五个证照类条目**仅上传单个文件**，其余条目支持**单个/多个文件**；② 去掉「公司、个人股东及董事个人征信报告」的「可后补」标签（转必须）。

## 实现

### 数据层 `src/lib/warehouse-credit-application.ts`
- `CREDIT_REGION_FILE_LISTS` 条目加 `single?: boolean`（hk_cert/hk_br/ml_license/ml_charter/ml_lease 五项 true）；`ml_credit` kind: supplement→required
- `CreditRegionFileEntry` 加 `files?: PledgeExtraMaterialFile[]`（file 保留第一份，旧展示路径兼容）
- `submitCreditApplication` 归一化：files 落全部文件；`CreditApplicationDraft.regionFiles` 类型同步

### 授信申请页面 `src/app/issuer/warehouse/credit-application/page.tsx`
- `applyFile` 支持追加/替换（single 替换、多文件追加）；文件行逐份渲染（第 N 份 + 删除）
- 按钮文案：未传「上传」→ 已传 single「重传」/ 多文件「继续添加」；多文件条目显示「N 份」
- 草稿回填/提交组装均带 files

### 设置页旧弹窗 `src/components/issuer/credit-application-dialog.tsx`
- 同步 applyFile/removeFile/逐份渲染/回填/提交

### SCF `src/app/scf/credits/page.tsx`
- `CreditRegionFilesList` 多文件逐份渲染（第 N 份 + 文件名/大小 + 独立预览/下载）
- 「可后补」徽章与文案全部退场（必须/可选二态）

## 浏览器验证（已验证）

- ✅ 公司注册证传 1 份 → 按钮变「重传」（single 不显示份数）
- ✅ 周年申报表连传 2 份 → 「2 份」徽章 + 第 1/2 份文件行 + 删除按钮 + 「继续添加」
- ✅ 征信报告仅「必须」徽章，全页无「可后补」
- ✅ 草稿保存 → 重开回填 files 正常（ar_files=2）
- ✅ SCF 授信初审弹窗：注入 3 份周年申报表 + 3 份征信报告 → 逐份展示「N 份」+ 每份预览/下载
- ✅ ts-check 92 = 基线零新增

## PRD 同步

版本表 V9.83 行 + 正文 5.6.x 材料清单段（单/多文件分型 + 征信报告转必须）
