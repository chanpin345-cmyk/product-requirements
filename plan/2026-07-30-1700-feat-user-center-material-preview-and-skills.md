# 2026-07-30 用户中心准入资料补齐与文件在线预览 + 技能规则沉淀

## 1. 变更概要

本轮完成两项主要工作：① 补齐投资者/发行方/中介机构三门户用户中心缺失的准入资料字段（联系邮箱、证照类型、注册管辖区、注册日期、公司官网、企业属地等），并新增统一的已提交材料在线预览组件 `MaterialPreviewDialog`，支持点击查看文件详情（文件名、类型、验证状态、上传时间、大小、预览区与下载入口）；② 沉淀两条新技能规则——"修改交互原型时同步更新交互原型"和"GitHub 提交时同步提交详细更新内容描述文件"，新增 `github-commit-plan-sync` 独立技能。

- **变更类型**：feat
- **影响范围**：投资者门户、发行方门户、中介机构门户、共享数据层（auth-context / enterprise-onboarding / intermediary-utils）、通用组件、技能文档、PRD 文档
- **关联需求来源**：用户要求"用户中心包含完善资料时提交的所有信息（含联系邮箱、上传文件资料在线预览）"，并要求沉淀"修改交互原型同步更新"和"GitHub 提交同步更新描述文件"两条技能规则

## 2. 需求详情

### 2.1 用户中心准入资料补齐

- **投资者门户**（`/investor/settings`）：KYC 认证文件区（身份证件、人脸识别、地址证明）与合格投资者附加文件区（资产证明、收入证明、公司注册证书、公司章程、持股结构图、董事及 UBO 身份认证）的文件项可点击预览
- **发行方门户**（`/issuer/settings`）：企业材料状态区展示已提交证照（企业营业执照、商业登记证、公司章程、董事身份证明、授权委托书），可点击预览；补齐联系邮箱、证照类型、注册管辖区、注册日期、公司官网字段
- **中介机构门户**（`/intermediary/profile`）：企业材料状态区展示已提交证照（机构营业执照、证监会持牌证书、合规手册、负责人身份证明、授权委托书），可点击预览；补齐联系邮箱、证照类型、企业属地字段

### 2.2 字段说明

新增字段：
- `User.companyRegistrationNumber`：企业注册编号
- `User.companyJurisdiction`：企业注册管辖区
- `User.companyAddress`：企业地址
- `User.contactName`：联系人姓名
- `User.contactPhone`：联系电话
- `User.contactEmail`：联系邮箱
- `Intermediary.jurisdiction`：企业属地（国家/地区）
- `EnterpriseProfileInfo.jurisdiction`：企业属地

新增材料类型（`EnterpriseMaterialType`）：
- `vasp_license`：VASP 虚拟资产服务商牌照
- `other_license`：其他牌照
- `lawyer_credential`：经办律师执业证件
- `cpa_credential`：注册会计师执业证书

### 2.3 流程说明

- 用户完善资料提交后，用户中心可查看所有已提交字段与文件
- 文件项点击触发 `MaterialPreviewDialog`，展示文件详情与预览入口
- 未提交材料时展示演示数据列表供效果预览（发行方、中介机构门户）

### 2.4 角色职责变化

无角色职责调整，仅增强用户中心的信息展示完整度

### 2.5 校验规则变化

- 中介机构企业入驻新增 4 类专业资质材料（VASP 牌照、其他牌照、律师执业证件、会计师执业证书）的上传与存储
- 发行方 KYB 提交新增 `contactEmail` 字段持久化

## 3. 文件清单

### 新增文件

| 文件路径 | 修改要点 |
|----------|----------|
| `src/components/common/material-preview-dialog.tsx` | 统一文件预览组件，支持 PDF/Word/图片类型自动识别、验证状态徽章、文件信息展示、预览区与下载入口 |
| `plan/.gitkeep` + `plan/README.md` | 新建 plan 文件夹，存放每次 commit 同步生成的详细更新内容描述文件 |
| `.claude/skills/github-commit-plan-sync/SKILL.md` | 新技能：每次 git commit 前在 plan/ 生成详细更新描述文件，三技能联动 |
| `.agents/skills/github-commit-plan-sync/SKILL.md` | 镜像副本 |
| `.trae/documents/add-github-commit-plan-sync-skill.md` | 本技能实施计划文档 |

### 修改文件

| 文件路径 | 修改要点 |
|----------|----------|
| `src/contexts/auth-context.tsx` | User 接口新增 6 个企业资料字段；submitIssuerKYB 支持 contactEmail 持久化 |
| `src/lib/enterprise-onboarding.ts` | EnterpriseMaterialType 新增 4 类中介材料类型；EnterpriseProfileInfo 新增 jurisdiction 字段 |
| `src/lib/intermediary-utils.ts` | Intermediary 接口新增 jurisdiction；upsertIntermediaryEnterpriseDocument 支持 4 类新材料与 jurisdiction 持久化 |
| `src/app/auth/intermediary/onboarding/page.tsx` | 中介机构入驻表单新增 VASP 牌照、其他牌照、律师证件、会计师证件上传字段与企业属地字段 |
| `src/app/auth/investor/kyc/page.tsx` | 投资者 KYC 流程增强，补齐文件上传与字段 |
| `src/app/auth/issuer/onboarding/page.tsx` | 发行方入驻补齐联系邮箱等字段 |
| `src/app/intermediary/profile/page.tsx` | 中介机构用户中心补齐联系邮箱、证照类型、企业属地；接入 MaterialPreviewDialog，含演示数据 |
| `src/app/investor/settings/page.tsx` | 投资者用户中心 KYC 文件项可点击预览，接入 MaterialPreviewDialog |
| `src/app/issuer/settings/page.tsx` | 发行方用户中心补齐 5 个缺失字段；企业材料可点击预览，含演示数据 |
| `src/components/auth/email-code-register-form.tsx` | 注册表单增强，补齐企业资料相关字段 |
| `public/prd/investor-prd.md` | V1.8 版本：用户中心新增 KYC/KYB 文件在线预览说明 |
| `public/prd/issuer-prd.md` | V1.5 版本：企业资料页新增已提交材料预览与字段补齐说明 |
| `public/prd/intermediary-prd.md` | V2.5 版本：我的资料页新增已提交材料预览与字段补齐说明 |
| `public/prd/platform-summary-prd.md` | V1.5 版本：三门户统一 MaterialPreviewDialog 组件说明，区分 DocumentPreviewDialog 使用场景 |
| `.claude/skills/rwa-platform-iteration/SKILL.md` | 路由表新增 github-commit-plan-sync 行；需求投喂同步规则新增第 6 条；修改后规则新增 plan 生成条；默认偏好新增 plan 生成条 |
| `.agents/skills/rwa-platform-iteration/SKILL.md` | 同步规则第 6 条；修改后规则；默认偏好（无路由表） |
| `.claude/skills/README.md` | 补充 github-commit-plan-sync 技能说明 |

## 4. 测试要点

### 4.1 测试场景

- 投资者门户：完成 KYC 提交后，进入用户中心，点击身份证件/资产证明等文件项，验证 MaterialPreviewDialog 正常弹出并展示文件详情
- 发行方门户：完成企业入驻提交后，进入企业资料页，点击企业营业执照等材料，验证预览弹窗；验证联系邮箱、证照类型、注册管辖区、注册日期、公司官网字段完整展示
- 中介机构门户：完成企业入驻提交后，进入我的资料页，点击机构营业执照等材料，验证预览弹窗；验证联系邮箱、证照类型、企业属地字段完整展示
- 无实际数据时：发行方/中介机构门户应展示演示数据列表，点击可预览
- 中介机构入驻表单：验证 VASP 牌照、其他牌照、律师证件、会计师证件 4 类新材料上传字段正常工作

### 4.2 验收标准

- 三门户用户中心展示的准入资料字段与入驻/完善资料时提交的字段一一对应，无遗漏
- 所有已提交文件项可点击预览，弹窗展示文件名、类型、状态、时间、大小
- MaterialPreviewDialog 正确识别 PDF/Word/图片文件类型并显示对应图标
- 中介机构 4 类新材料可正常上传并持久化
- 演示数据在无实际数据时正常展示

### 4.3 回归测试建议

- 验证既有发行方入驻流程不受 contactEmail 新增字段影响
- 验证既有中介机构入驻流程不受 jurisdiction 与 4 类新材料新增影响
- 验证既有用户中心页面布局不受新字段与预览组件接入影响
- 验证 auth-context 的 User 接口扩展不破坏既有类型引用

### 4.4 演示路径建议

1. 投资者：登录 → 用户中心 → 认证与测评 → 点击 KYC 文件预览
2. 发行方：登录 → 企业资料 → 点击企业材料预览 → 检查 5 个新增字段
3. 中介机构：登录 → 我的资料 → 点击机构材料预览 → 检查新增字段

## 5. PRD 同步说明

### 本轮同步更新的 PRD 文档

- `public/prd/investor-prd.md`：V1.7 → V1.8，新增用户中心 KYC/KYB 文件在线预览说明
- `public/prd/issuer-prd.md`：V1.4 → V1.5，新增企业资料页材料预览与字段补齐说明
- `public/prd/intermediary-prd.md`：V2.4 → V2.5，新增我的资料页材料预览与字段补齐说明
- `public/prd/platform-summary-prd.md`：V1.4 → V1.5，新增三门户统一 MaterialPreviewDialog 组件说明，区分 DocumentPreviewDialog 使用场景

### PRD 口径变更点

- 新增 MaterialPreviewDialog 组件的适用场景与与 DocumentPreviewDialog 的区分说明
- 三门户用户中心字段展示口径与入驻表单字段口径对齐
- 中介机构入驻材料类型从 3 类扩展到 7 类（新增 VASP 牌照、其他牌照、律师证件、会计师证件）
