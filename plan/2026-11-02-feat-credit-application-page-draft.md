# V9.76 · 企业预授信申请页面化 + 草稿保存

## 变更概要

授信申请从弹窗改为**独立页面** `/issuer/warehouse/credit-application`，并新增**保存草稿**——提交前点「保存」落 localStorage，重开页面自动回填已填写内容（含已上传材料），无需重新填写上传；提交成功后草稿清除。

## 实现

### 新页面 `src/app/issuer/warehouse/credit-application/page.tsx`
- 页面头：返回工作台 Link + 状态徽章（轮次 + 四态色）
- 全生命周期四态完整迁移：审批中进度卡 / 已授信额度卡+重申 / 过期红卡 / 驳回理由卡+表单预填
- 表单 = 客户信息及资料清单（双公司 + 管理层可加行）+ 负责人三字段 + 香港/内地两套材料并列上传 + 期望额度
- 底部「保存」（outline + Save 图标）与「提交授信申请」（blue）并排；保存后标题旁绿徽「草稿已保存 时间」

### 草稿数据层 `warehouse-credit-application.ts`
- `CreditApplicationDraft`（双公司/管理层行/负责人/regionFiles 快照/期望额度/savedAt）+ `getCreditApplicationDraft` / `saveCreditApplicationDraft` / `clearCreditApplicationDraft`
- key `starrysea_warehouse_credit_application_draft`；`resetCreditApplications` 同步清草稿
- 回填优先级：草稿 > 上一轮申请记录 > KYB 存档 > 空态

### 入口改造（弹窗下线）
- 工作台/质押池/销毁页：横幅按钮与门控拦截全部改 `router.push` / Link 导航到授信页面；`CreditApplicationDialog` 引用与 state 全部移除（组件文件保留）
- 设置页授信卡原有入口后续沿用（本版弹窗组件保留兼容）

## 浏览器验证（已验证）

- ✅ 新用户工作台横幅「去申请授信」→ 导航到 `/issuer/warehouse/credit-application` 页面（非弹窗）
- ✅ 部分填写（香港公司名/管理层一行/负责人/1 份文件）→ 保存 → toast「草稿已保存」+ 绿徽 + draft 落库
- ✅ 离开页面重进：双公司名/管理层/负责人/**已传文件**全部回填，绿徽仍在
- ✅ 补全提交 → toast「授信申请已提交」→ 草稿自动清除 + `pending_first` + `both` + KYB 存档 `_v:2` 落库 → 页面转「审批中」进度卡
- ✅ ts-check 92 = 基线零新增（stash 对比基线 97，改动净减 5）

## PRD 同步

版本历史 V9.76 行；5.3.1 授信段改「独立页面（页面化+草稿保存，弹窗下线）」
