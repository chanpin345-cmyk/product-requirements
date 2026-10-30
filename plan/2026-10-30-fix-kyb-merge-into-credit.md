# V9.75 修订二 · KYB 弹窗下线——客户信息清单并入授信申请（新用户登录第一件事）

## 变更概要

承接 V9.75（KYB 双主体清单 + 授信双清单并列）用户追改：① KYB 弹窗原四项（企业名称/证照编码/联系邮箱/企业证照）**去掉**；② 客户信息及资料清单**合并进授信申请弹窗**随申请提交归档——新用户登录后第一件事就是申请授信。

## 实现

### 数据层
- `warehouse-issuer-profile.ts`：`hasWarehouseIssuerProfile` 判据简化（`_v=2` + 双公司名齐）；新增 `IssuerCustomerSheet` + `ensureIssuerProfileFromSheet`（授信提交时生成存档：companyName 取内地公司名、旧字段沿用已存值）；`saveWarehouseIssuerProfile` 改签名接受清单
- `warehouse-credit-application.ts`：`submitCreditApplication` 接 `customerSheet` 入参，提交时先归档 KYB 存档（修复新用户首申 profile 为 null 必失败的死锁）

### 授信弹窗（credit-application-dialog.tsx）
- 表单顶部新增「客户信息及资料清单」区块：双公司信息子卡 + 股东管理层明细表（4 组分段、默认 4 行、可加行删行）
- 提交校验前置客户清单（双公司 8 字段 + ≥1 行管理层）→ 负责人 → 双清单 required → 提交（customerSheet 随传）

### 拦截口径改授信导向
- `issuer-action-guard.ts`：blocker=profile 文案改「请先完成授信申请 · 授信申请需同步提交客户信息及资料清单…」
- 工作台/质押池/销毁页：琥珀横幅「请先完成授信申请 · 新用户登录后第一件事」+「去申请授信」按钮（原 KYB 弹窗引用与 profileDialogOpen state 全部下线，拦截改开授信弹窗）
- 设置页：KYB 卡改只读展示（IssuerKybInfoPanel + 摘要 + 「更新（随授信申请重新提交）」）
- warehouse-issuer-profile-dialog.tsx 组件已无引用（文件保留）

## 浏览器验证（已验证）

- ✅ 新用户（清 KYB+授信存档）工作台：琥珀横幅「请先完成授信申请」+「去申请授信」→ 打开授信弹窗（顶部即客户信息清单，无旧四项）
- ✅ 填双公司 + 4 行管理层 + 负责人 + 15 份双清单材料 → 提交成功：`companyRegion:'both'` + 15 files + KYB 存档自动生成（`_v:2`、companyName=内地公司名、4 行管理层）
- ✅ 提交后工作台横幅消失；发起铸币不再拦 KYB，进到下一关「请先激活用户钱包」（守卫链第二环）
- ✅ SCF 授信初审弹窗：KYB 面板（双公司+管理层 4 人表）+「申请资料（香港公司 + 内地公司）」双清单子标题 + 15 份全已传
- ✅ ts-check 92 = 基线零新增

## PRD 同步

5.3.1 企业信息完善前置 bullet 重写（修订二口径）；V9.75 版本行扩修订二描述
