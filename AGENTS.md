# 项目上下文

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4

## 目录结构

```
├── public/                 # 静态资源
├── scripts/                # 构建与启动脚本
│   ├── build.sh            # 构建脚本
│   ├── dev.sh              # 开发环境启动脚本
│   ├── prepare.sh          # 预处理脚本
│   └── start.sh            # 生产环境启动脚本
├── src/
│   ├── app/                # 页面路由与布局
│   ├── components/
│   │   ├── ui/             # Shadcn UI 组件库
│   │   └── common/         # 通用组件
│   │       └── LanguageSwitcher.tsx  # 语言切换组件
│   ├── hooks/              # 自定义 Hooks
│   ├── i18n/               # 国际化文件
│   │   ├── index.tsx       # i18n Provider 和 useI18n hook
│   │   ├── en.ts           # 英文翻译
│   │   └── zh.ts           # 中文翻译
│   ├── lib/                # 工具库
│   │   └── utils.ts        # 通用工具函数 (cn)
│   └── server.ts           # 自定义服务端入口
├── next.config.ts          # Next.js 配置
├── package.json            # 项目依赖管理
└── tsconfig.json           # TypeScript 配置
```

- 项目文件（如 app 目录、pages 目录、components 等）默认初始化到 `src/` 目录下。

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。
**常用命令**：
- 安装依赖：`pnpm add <package>`
- 安装开发依赖：`pnpm add -D <package>`
- 安装所有依赖：`pnpm install`
- 移除依赖：`pnpm remove <package>`

## 开发规范

### Hydration 问题防范

1. 严禁在 JSX 渲染逻辑中直接使用 typeof window、Date.now()、Math.random() 等动态数据。**必须使用 'use client' 并配合 useEffect + useState 确保动态内容仅在客户端挂载后渲染**；同时严禁非法 HTML 嵌套（如 <p> 嵌套 <div>）。
2. **禁止使用 head 标签**，优先使用 metadata，详见文档：https://nextjs.org/docs/app/api-reference/functions/generate-metadata
   1. 三方 CSS、字体等资源可在 `globals.css` 中顶部通过 `@import` 引入或使用 next/font
   2. preload, preconnect, dns-prefetch 通过 ReactDOM 的 preload、preconnect、dns-prefetch 方法引入
   3. json-ld 可阅读 https://nextjs.org/docs/app/guides/json-ld

## UI 设计与组件规范 (UI & Styling Standards)

- 模板默认预装核心组件库 `shadcn/ui`，位于`src/components/ui/`目录下
- Next.js 项目**必须默认**采用 shadcn/ui 组件、风格和规范，**除非用户指定用其他的组件和规范。**

## 国际化 (i18n)

项目已内置中英文切换能力：

### 使用方式

```tsx
import { useI18n } from '@/i18n';

function MyComponent() {
  const { t, language, setLanguage } = useI18n();
  
  return (
    <div>
      <h1>{t.common.dashboard}</h1>
      <p>{t.landing.title}</p>
    </div>
  );
}
```

### 添加新翻译

1. 在 `src/i18n/en.ts` 添加英文翻译
2. 在 `src/i18n/zh.ts` 添加中文翻译
3. 确保两个文件的键名一致

### 语言切换

- 语言选择器位于页面顶部导航栏
- 语言偏好保存在 `localStorage` 中的 `rwa-platform-language` 键
- **默认语言为中文**（新用户首次访问时）
- 切换语言后会立即生效，无需刷新页面

## 认证系统 (Authentication)

项目已实现基于 Context 的认证状态管理：

### AuthContext

- 位置：`src/contexts/auth-context.tsx`
- 提供全局认证状态，支持登录、注册、登出
- 登录状态保存在 `localStorage` 中的 `rwa_platform_auth` 键
- **SSR 兼容**：在服务端渲染期间返回默认未认证状态

### 使用方式

```tsx
import { useAuth } from '@/contexts/auth-context';

function MyComponent() {
  const { isAuthenticated, user, login, logout } = useAuth();
  
  if (!isAuthenticated) {
    return <Link href="/auth/investor/login">Login</Link>;
  }
  
  return (
    <div>
      <p>Welcome, {user?.name}!</p>
      <Button onClick={logout}>Logout</Button>
    </div>
  );
}
```

### 登录保护

- 使用 `ProtectedRoute` 组件保护需要登录的页面
- 未登录用户访问受保护页面时会自动跳转到登录页
- 位置：`src/components/auth/protected-route.tsx`

### 登录页面

- 投资者登录：`/auth/investor/login`
- 发行方登录：`/auth/issuer/login`
- 注册页面：`/auth/investor/register` 和 `/auth/issuer/register`

## 投资者类型系统 (Investor Types)

项目支持 3 种投资者类型：

### 投资者类型定义

| 类型 | 标识 | 说明 | 最低投资 | 单笔限额 |
|------|------|------|---------|----------|
| 普通投资者 (Retail) | 👤 | 个人身份，完成基础KYC | $100 | $10,000 |
| 合格投资者 (Accredited) | 🏆 | 需财务资质认证 | $10,000 | $100,000 |
| 机构投资者 (Institutional) | 🏢 | 公司/基金，需KYB认证 | $100,000 | $10,000,000 |

### KYC 状态

| 状态 | 说明 |
|------|------|
| none | 未认证 |
| basic_pending | 基础认证中 |
| basic_verified | 基础已认证 |
| accredited_pending | 合格认证中 |
| accredited_verified | 合格已认证 |
| kyb_pending | 企业认证中 |
| kyb_verified | 企业已认证 |
| rejected | 认证被拒 |

### 使用方式

```tsx
import { useAuth, INVESTOR_TYPE_CONFIG, getInvestorTypeInfo } from '@/contexts/auth-context';

function MyComponent() {
  const { user } = useAuth();
  
  // 获取用户类型配置
  const typeInfo = user ? getInvestorTypeInfo(user.investorType) : null;
  
  return (
    <div>
      <p>类型: {typeInfo?.label}</p>
      <p>最低投资: ${typeInfo?.minInvestment}</p>
    </div>
  );
}
```

## 发行方后台功能 (Issuer Portal)

### 投资者管理 (`/issuer/investors`)

- 查看所有投资者列表（按类型筛选）
- 审核投资者认证申请
- 查看投资者投资统计

### 交易限额配置 (`/issuer/limits`)

- 按投资者类型配置交易限额
- 设置审核阈值
- 管理待审核交易队列

## 核心文件修改

### 最近修改

14. **项目内技能沉淀**
   - 新增：`.claude/skills/rwa-platform-iteration/SKILL.md`
   - 新增：`.claude/skills/README.md`
   - 用于沉淀四个平台联动、共享数据、一致性校验、演示规范、预览排障和高频产品规则
   - 后续新增需求时，优先补充该技能，再继续实现页面与流程

1. **浏览无需登录，KYC/KYB购买时强制**
   - 首页/导航栏 Logo 链接：未登录用户指向 `/investor/assets`，已登录指向 `/investor`
   - 文件：`src/components/layout/app-shell.tsx`
   - 文件：`src/app/page.tsx`（首页门户卡片链接）
   - `/investor`（仪表盘）：需要登录，显示用户持仓
   - `/investor/assets`（产品列表）：无需登录，可自由浏览
   - `/investor/assets/[id]`（产品详情）：无需登录，可自由浏览
   - `/investor/subscribe/[id]`（投资订阅）：需要登录
   - `/auth/investor/kyc`（KYC认证）：需要登录
   
2. **KYC/KYB认证流程页面（已按需求文档修正）**
   - 文件：`src/app/auth/investor/kyc/page.tsx`
   - **Retail（普通投资者）认证流程**：
     - 身份证件（护照优先）
     - 人脸识别（自拍/视频验证）
     - 地址证明（账单/银行对账单）
   - **Accredited（合格投资者）认证流程**：
     - Retail 基础KYC + 财务资质认证
     - 资产证明（银行资产、投资账户余额）
     - 收入证明（工资单、税单、会计师证明）
   - **Institutional（机构投资者）KYB认证流程**：
     - 公司层面：公司注册证书、公司章程、公司地址证明
     - 持股结构：持股结构图（标注≥25%股东/UBO）
     - 董事KYC：董事身份证件 + 人脸验证
     - UBO实控人KYC：持股≥25%实控人的身份证件 + 人脸验证

3. **产品列表与详情页重构**
   - 文件：`src/app/investor/assets/page.tsx`
   - 文件：`src/app/investor/assets/[id]/page.tsx`
   - 产品类型覆盖：
     - 货币市场基金 (Money Market Fund)
     - 固定收益/债券基金 (Fixed Income/Bond Fund)
     - 股票基金及ETF (Equity Fund & ETF)
     - 公司股权 (Corporate Equity)
     - 融资租赁资产 (Finance Lease)
     - 其他非标准化资产 (Private/Alternative Assets)
   - 发行方KYB信息展示（公司注册信息、授权签字人）
   - 审计报告列表（支持下载）

4. **投资者类型系统扩展**
   - 文件：`src/contexts/auth-context.tsx`
   - 新增 InvestorType 类型：retail, accredited, institutional
   - 新增 KYCStatus 状态管理
   - 新增 INVESTOR_TYPE_CONFIG 配置（含限额）
   - 新增 getInvestorTypeInfo 函数

5. **投资者注册表单升级**
   - 文件：`src/components/auth/investor-register-form.tsx`
   - 新增步骤1：选择投资者类型
   - 步骤2：基础信息 + 类型特定信息
   - 步骤3：KYC 认证

6. **发行方后台投资者管理**
   - 新建：`src/app/issuer/investors/page.tsx`
   - 投资者列表、筛选、审核功能
   - 投资统计面板

7. **发行方后台交易限额配置**
   - 新建：`src/app/issuer/limits/page.tsx`
   - 按投资者类型配置限额
   - 审核阈值设置
   - 待审核交易队列

8. **国际化翻译更新**
   - 文件：`src/i18n/zh.ts`, `src/i18n/en.ts`
   - 新增 investorType 翻译分组
   - 新增 auth 投资者类型相关翻译

9. **投资者门户架构重构**
   - 导航精简：首页 + 投资广场 + 我的仪表盘
   - `/investor` 统一汇总页：总资产、累计投入、累计收益、收益率 + 模块入口卡片
   - 申购流程简化：连接钱包即自动加入白名单，无需单独申请
   - 持仓展开面板：多链多钱包视图、锁仓释放时间表、链上合约地址
   - 分红领取交互：待领取分红可点击"领取"模拟转入钱包
   - DID 主身份：个人资料以 DID 为主标识
   - 钱包管理：展示每个钱包关联的 RFA 白名单项目，已验证不可删除
   - 流程闭环：认购/赎回提交后增加"查看记录"按钮

10. **全局状态管理**
    - 新建：`src/contexts/investor-data-context.tsx`
    - 统一管理持仓/认购/赎回/分红数据，避免重复请求
    - 使用方式：`const { positions, subscriptions, redemptions, dividendClaims, refresh } = useInvestorData();`

11. **发行方门户增强**
    - 白名单钱包管理：`/issuer/whitelist` - 按 RWA 资产分类管理白名单，支持冻结/解冻
    - 投资者管理增强：冻结投资者自动冻结其所有白名单钱包
    - 中介机构我的业务：`/issuer/intermediaries/business` - 展示服务过的 RWA 项目和法律意见书/审计报告
    - 合约地址验证：0x 格式校验 + 模拟有效性检测按钮

12. **管理后台增强**
    - 审核工作台：`/admin/reviews` - 统一汇总 KYC/KYB/中介机构/产品/发行方待审核项，支持批量审批
    - 数据统计仪表盘：`/admin/dashboard` - AUM 增长趋势图、链上分布饼图、投资者结构分析
    - 操作审计日志：`/admin/audit-log` - 所有审核操作完整记录，支持搜索/筛选/导出
    - KYC审核增强：`/admin/kyc` - 增加通过/拒绝操作按钮

13. **全局优化**
    - 页面加载过渡：investor/issuer/admin 三个布局增加 `loading.tsx` Skeleton
    - 演示流程指引更新：新增白名单、业务、审核工作台、数据统计等流程入口
    - 导航更新：发行方增加白名单管理和投资者管理，管理后台增加数据统计和审核工作台
