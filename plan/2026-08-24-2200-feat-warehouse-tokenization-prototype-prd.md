# 仓单代币化 · 产品原型 + PRD 输出计划

## 一、背景与目标

基于《异类资产发行（仓单代币化）实施方案》（public/warehouse-receipt-tokenization.html，分支 warehouse-receipt-tokenization），落地三大方向的可交互高保真原型 + PRD 需求文档：

1. **发行方门户**：登录页新增「汇银无锡仓」第三方联合登录；登录后门户内完成申请铸币 / 质押 / 解质押（赎回）/ 代币销毁
2. **铸币任务流**：发行方提交铸币申请 → 合约技术服务机构（Starry）中介后台收到「汇银仓单代币化铸币任务」→ 后台填写部署/铸币信息完成任务
3. **汇银供应链金融后台（全新门户）**：查看/配置/调整质押池数据；查看归属汇银的质押 / 解质押 / 持有的未锁定仓单 / 销毁信息（均含仓单锁仓明细：项目目录/效期/数量）

## 二、原型设计

### 方向 1：发行方门户

**联合登录流（模拟外部授权）：**
- `/auth/issuer/login` 登录表单下方新增分隔线 + 「汇银无锡仓 联合登录」按钮（仓库图标 + 品牌色）
- 点击 → 跳转 `/auth/huiyin/authorize` —— **模拟汇银无锡仓仓库系统授权页**（独立视觉风格：不同于平台蓝，仓库主题；展示授权范围：企业身份、仓单数据读取；输入演示账号密码或一键授权）
- 授权成功 → 回跳并自动完成发行方门户登录（auth-context 新增 `huiyinJointLogin()`，使用专用 mock 发行方账户「无锡仓商户」，`loginMethod: 'huiyin_joint'`）→ 进入 `/issuer/warehouse`

**发行方门户新页面（3 个）：**
| 路由 | 页面 | 核心功能 |
|---|---|---|
| `/issuer/warehouse` | 仓单代币化工作台 | 仓单列表（含项目目录/效期/数量/状态）；发起铸币申请（选仓单+钱包地址，提交后状态=待部署）；铸币进度跟踪（四状态机） |
| `/issuer/warehouse/pledge-pool` | 汇银质押池 | 已交付代币列表；质押（选份额→审批中→签名→锁定→HKDAP）；解质押（还款确认→双指令→释放货权）；利息明细 |
| `/issuer/warehouse/burn` | 代币销毁 | 独立页面；未质押代币销毁（选份额→计算→签名→链上销毁）；销毁记录 |

侧边栏 `getIssuerNavSections()` 新增「仓单代币化」分组（3 个菜单项）。

### 方向 2：铸币任务流

- 发行方提交铸币申请时：`createIssuerTaskAssignment()` 派发任务给 `contract_tech_firm`（复用现有机制），`taskType: '仓单代币化铸币'`
- 中介 workbench（`?role=contract-tech`）出现新任务，任务详情 Dialog 内嵌**仓单铸币交付表单**：合约地址、链、铸币交易哈希、铸币数量、交付钱包地址、备注
- 提交后：任务状态→completed；仓单发行状态机推进（deploying→minted→delivered_to_issuer）；发行方门户实时刷新（自定义事件）；合约工作台同步写入一条记录（复用 `starrysea_contract_records`，顺带修复已知的读取端断点）

### 方向 3：汇银供应链金融后台（新门户 `/scf/`）

独立布局（参考 admin 侧边栏样式，汇银品牌色区分），演示直进（无登录门槛，顶栏标注演示身份「汇银供应链金融部」）：

| 路由 | 页面 | 核心功能 |
|---|---|---|
| `/scf/dashboard` | 总览 | 质押池核心指标卡（总质押额/HKDAP 放款/在押代币/质押率）、各信息块入口、最新动态 |
| `/scf/pledge-pool` | 质押池配置 | 查看/编辑质押池参数：质押率、年化利率、质押期限（180天）、审批时限、HKDAP 放款上限；调整记录留痕 |
| `/scf/pledges` | 质押信息 | 质押记录列表（含质押审批状态、核定金额、HKDAP）；每条可展开**仓单锁仓明细**（项目目录/效期/数量） |
| `/scf/redemptions` | 解质押信息 | 解质押（赎回）记录；对应仓单解锁明细（项目目录/效期/数量）、双指令执行状态 |
| `/scf/receipts` | 持有的未锁定仓单 | 归属汇银的可随时处置仓单；明细（项目目录/效期/数量）；到期未赎回处置的仓单也在此 |
| `/scf/burns` | 销毁信息 | 销毁记录（销毁份额、交易哈希、时间）；含汇银到期处置解押后的自行销毁 |

## 三、数据层设计（新 lib，遵循现有双轨制）

| 文件 | 职责 |
|---|---|
| `src/lib/warehouse-receipts.ts` | `WarehouseReceipt` 接口 + 3~5 张 mock 仓单（items[]：项目名称/效期/数量/单价/报关价；totalValue；status）|
| `src/lib/warehouse-tokenization.ts` | **双状态机**：`alternativeListingStatus`（pending_deployment→deploying→minted→delivered_to_issuer）+ `pledgeStatus`（available→pledged→accruing→redeemed/partially_redeemed→burned/re_pledged）；质押/解质押/销毁操作记录；localStorage key `starrysea_warehouse_tokenization` + 自定义事件 `starrysea-warehouse-tokenization-changed`（仿 rwa-workflow-state 模式，四门户联动）|
| `src/lib/pledge-pool-config.ts` | 质押池配置（质押率/利率/期限/审批时限），SCF 后台可调，发行方质押页实时读取 |

## 四、PRD 文档

新增 `public/prd/warehouse-tokenization-prd.md`（独立 PRD，覆盖三大方向），章节严格遵循 issuer-prd.md 模板：文档信息（含版本历史+原型入口链接）→ 名词解释 → 背景与目标 → 角色与场景（发行方/汇银质押池/合约技术机构/仓库系统）→ 产品架构 → 功能需求明细（按方向分模块，含字段校验表、场景表、状态流转规则、原型入口路由）→ 非功能需求 → 业务规则（锁仓规则/销毁规则/到期处置）→ 附录（演示闭环路由）。

注册到 `src/lib/prd-docs.ts`（slug: warehouse-tokenization-prd，带原型跳转链接）。

## 五、文件清单

**新增（约 15 个）：** 上述 3 个 lib + 3 个 issuer 页面 + 1 个授权页 + 6 个 SCF 页面 + 1 个 layout + PRD 文档

**修改（约 6 个）：**
- `src/components/auth/issuer-login-form.tsx`（联合登录入口）
- `src/contexts/auth-context.tsx`（huiyinJointLogin）
- `src/components/layout/app-shell.tsx`（发行方侧边栏新分组）
- `src/app/intermediary/workbench/page.tsx`（仓单铸币任务表单 + 状态机联动）
- `src/app/intermediary/contract-projects/page.tsx`（读取 starrysea_contract_records 修复断点）
- `src/lib/prd-docs.ts`（注册 PRD）

**不做：** i18n 双语（新深层业务页面与 admin/intermediary 现状一致，硬编码中文）；管理后台只读审计页（后续迭代）；真实链上交互。

## 六、实施顺序

1. 数据层（3 个 lib 文件）→ 2. 发行方登录+授权页 → 3. 发行方 3 个业务页 → 4. 中介铸币任务流 → 5. SCF 后台 6 页 → 6. PRD 文档 → 7. 浏览器全流程验证（联合登录→铸币→质押→赎回→销毁 跨门户联动走查）

## 七、验证

- dev server + 预览浏览器逐页走查三大方向闭环
- localStorage 跨门户联动：发行方提交 → 中介收到任务 → 完成填写 → 发行方状态刷新 → SCF 后台数据可见
- ts-check 通过、console 无报错

## 八、待确认的设计选择（已按推荐方案写入，可调整）

1. SCF 后台采用**演示直进**（无独立登录页）——聚焦演示效率；如需登录页可后加
2. PRD 交付**一份新的独立 PRD**，不改动现有 5 份 PRD
3. 汇银无锡仓授权页采用**独立视觉风格**（模拟外部系统，非平台内弹窗）
