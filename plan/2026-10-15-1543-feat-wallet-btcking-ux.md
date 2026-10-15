# 用户钱包交互重构：借鉴 BTCking 钱包设计（V9.3）

- **日期**：2026-10-15
- **类型**：feat（交互重构 · 组件层）
- **范围**：`src/components/wallet/`（数据层零改动，双门户自动生效）
- **PRD**：V9.3 修订行 + 5.8 章功能表同步

## 一、变更概要

用户提供 6 张 BTCking（BTC 移动钱包）截图，要求钱包页面借鉴其交互设计理念。核心借鉴点：**资产为导航单元（点行进详情）、大字余额视觉锚点、收款/转账双大按钮、收款二维码、转账双入口 + 全部转账/粘贴效率细节**。桌面 Web 语境适配（不照搬移动端深色 hero）。

## 二、需求详情（参考图 → 落地映射）

| 参考图理念 | 落地实现 |
|---|---|
| 点资产行 → 独立详情视图（大余额 + 双大按钮 + 流水） | `wallet-dashboard.tsx` 新增 `WalletAssetDetail` 内嵌视图（state 控制非路由）：返回按钮 + 大字余额（text-3xl）+ 合约地址 + 绿「收款」/蓝「转账」双大按钮（收款切收款 Tab、转账切转账 Tab 并预选该资产）+ 该资产最近交易（方向圆图标着色/对方地址/金额 ±号着色/「交易成功」状态） |
| 收款弹层（地址全文 + 复制大按钮 + 二维码） | `wallet-transfer-panel.tsx` mode=receive 重构：钱包地址全文 + 大号「复制地址」按钮 + 种子伪 QR SVG（复用 two-factor-auth-settings 模式，seed=mpcAddress） |
| 转账入口弹层（转到联系人/转到钱包地址） | mode=transfer 顶部双入口卡（琥珀「转到联系人」= 滚动高亮联系人快选区；天蓝「转到钱包地址」= 聚焦地址输入）；**扫码功能按用户确认不做** |
| 转账表单（全部转账/粘贴） | 金额 label 右侧「全部转账」链接（一键填选中资产余额）；收款地址行尾「粘贴」按钮（clipboard API + 降级 toast） |
| 资产列表行化 | `wallet-assets-panel.tsx` 资产行 div → button 可点击（hover 效果 + onAssetClick 回调） |

**Dashboard Tab 联动机制**：`activeTab` 受控 Tabs + `transferPreselect` state——资产详情「转账」按钮 → 关闭详情视图 + 切转账 Tab + 预选资产。

## 三、文件清单

| 文件 | 变更 |
|---|---|
| `src/components/wallet/wallet-dashboard.tsx` | 重写：资产详情内嵌视图（WalletAssetDetail + AssetDetailRecordRow）；Tab 受控联动 |
| `src/components/wallet/wallet-assets-panel.tsx` | 资产行可点击（onAssetClick prop） |
| `src/components/wallet/wallet-transfer-panel.tsx` | 重写：双入口卡 + 全部转账 + 粘贴 + 收款二维码（WalletQrCode） |

## 四、测试要点

- [x] 资产 Tab 点 HKDAP/USDC 行 → 详情视图（大余额/双按钮/该资产流水含 ±记录）——已验证（USDC 详情含 -500 转账与 +10,000 入金）
- [x] 详情「转账」按钮 → 切转账 Tab + USDC 预选——已验证
- [x] 「全部转账」一键填余额（实测填入 100000）——已验证
- [x] 转账双入口卡（转到联系人/转到钱包地址）——已验证
- [x] 收款 Tab：地址全文 + 复制大按钮 + 二维码——已验证
- [x] TypeScript / ESLint 零报错——已验证

## 五、PRD 同步说明

V9.3 修订行；5.8 章功能表「资产/转账/收款」三行更新（资产行可点击进详情、双入口卡 + 全部转账 + 粘贴、收款二维码）。
