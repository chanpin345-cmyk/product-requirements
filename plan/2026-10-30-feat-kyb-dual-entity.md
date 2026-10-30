# V9.75 · KYB 客户信息及资料清单双主体 + 授信申请双清单并列上传

## 变更概要

合并两问：① KYB 企业信息完善扩展为「客户信息及资料清单」——香港 + 内地双公司基本信息与股东/管理层明细表（可加行）；② 授信申请去掉地区切换，香港/内地两套材料清单并列同时上传。

## 实现

### KYB 双主体（`_v: 2` 存档）
- `src/lib/warehouse-issuer-profile.ts`：`IssuerCompanyEntityInfo` / `IssuerShareholderRow` / `ISSUER_SHAREHOLDER_GROUP_LABELS`；profile 加 `_v/hkCompany/mainlandCompany/managementRows`；`hasWarehouseIssuerProfile` 收紧（四项 + `_v=2` + 双公司齐 + ≥1 行有效管理层——旧存档自动回退未完善态）；保存过滤空行
- `src/components/issuer/warehouse-issuer-profile-dialog.tsx`：加宽 2xl；新增「公司基本信息」双栏子卡（名称/注册资本/注册地址/成立时间必填）与「公司股东和主要管理层」明细表（4 组分段按钮 + 6 字段 + 实控人勾选，默认 4 行可加行删行）；提交校验逐项 toast

### 授信双清单并列
- `src/lib/warehouse-credit-application.ts`：`CreditCompanyRegion` 加 `'both'`；`CREDIT_REGION_LABELS.both`；`creditRegionsOf()` 拆分助手；`CREDIT_REGION_FILE_LISTS` 改 Pick（hk/mainland）
- `src/components/issuer/credit-application-dialog.tsx`：删地区切换按钮；香港（蓝）/内地（绿）两套清单上下并列（各自 n/N 计数）；required 合集校验按区提示；提交落 `companyRegion: 'both'`

### SCF 展示面
- `src/components/warehouse/issuer-kyb-info-panel.tsx`（新建）：「客户信息及资料清单（KYB 存档）」双公司信息 + 管理层 7 列表
- `src/app/scf/credits/page.tsx`：初审/复核弹窗挂 KybInfoPanel；`CreditRegionFilesList` 对 both 按「香港公司材料/内地公司材料」子标题分段渲染（旧记录兼容）
- `src/app/issuer/settings/page.tsx`：KYB 卡清单摘要行 + 旧版存档琥珀提示

## 浏览器验证（已验证）

- ✅ KYB 弹窗：双公司 8 字段 + 管理层 4 默认行（香港董事/香港股东/内地董事/内地股东）填写提交 → `_v:2` + 双公司 + 4 行落库
- ✅ 设置页 KYB 卡摘要「香港公司 DEHUI TRADING (HK) LIMITED · 内地公司 无锡德汇贸易有限公司 · 股东/管理层 4 人」
- ✅ 授信弹窗：无地区切换；两套清单并列（蓝/绿标题条）；漏填负责人→香港必传件提示文案正确
- ✅ 上传 15 份文件 → 提交成功 `companyRegion:'both'` + 15 files 落库
- ✅ SCF 授信初审弹窗：KYB 面板（双公司+管理层 4 人表）+「申请资料（公司所属地区：香港公司 + 内地公司）」双清单子标题渲染、15 份全部已传
- ✅ ts-check 92 = 基线零新增

## PRD 同步

5.3.1 企业信息完善前置 bullet 重写（客户信息及资料清单段 + 授信双清单并列段）；版本历史 V9.75 行
