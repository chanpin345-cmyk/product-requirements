# SCF「质押池钱包地址」HKDAP 接收地址自动联动汇银 MPC 钱包（V9.1）

- **日期**：2026-10-15
- **类型**：feat（联动自动化）
- **范围**：SCF 质押池钱包地址页 + 还款/回款链路全部消费点
- **PRD**：V9.1 修订行 + 5.6 三处 + 5.8 两处 + prd-docs 泳道图同步

## 一、变更概要

用户需求：SCF「质押池钱包地址」页配置 HKDAP 接收地址功能修改为自动联动汇银的 MPC 钱包。V9.0 上线后该地址仍需财务管理员手输，形成演示断点（未配置 → 商户默认联系人不生成、还款转账被拦）。V9.1 改为读取时动态解析汇银管理员钱包 MPC 地址，手输 UI 整体下线。

## 二、口径（用户确认修订）

- 汇银钱包**已激活** → HKDAP 接收地址 = 汇银管理员钱包 MPC 地址
- 汇银钱包**未激活** → 返回 null，**提示引导用户激活钱包**（不回退池配置手输值）

## 三、技术改动

1. **`src/lib/mpc-wallet.ts`**：新增 `getHkdapReceiveAddress(): string | null` resolver（huiyin MPC 地址 / null）；商户默认联系人地址改 resolver；新增 `ensureHuiyinDefaultContact()` 补齐机制（汇银激活晚于商户时自动补写商户缺省联系人）
2. **`src/lib/warehouse-tokenization.ts`**：confirmRedemptionRepayment 的 walletTransfer 目标地址改 resolver（null → 整体失败，页面 toast）
3. **`src/app/scf/pool-wallets/page.tsx`**：HKDAP 卡改只读联动展示（「联动汇银钱包 · 自动」徽标）；未激活显示琥珀引导 +「去激活」跳转；删除手输编辑弹窗与全部编辑 state；加 useMpcWalletSignal
4. **展示位**：pledge-pool 还款弹窗、scf/redemptions 确认回款弹窗、pledge-history-entries 还款凭证三处改 resolver；两页删废弃 poolConfig state；RedemptionHistoryEntry 去 poolConfig prop；pledge-history 页调用点同步
5. **保留**：pledge-pool-config 的 hkdapReceiveAddress 字段（历史存档兼容，UI 与业务读取均下线）

## 四、测试要点

- [x] 未激活：pool-wallets 页 HKDAP 卡琥珀引导「汇银钱包未激活」+「去激活」，无手输入口——已验证
- [x] 激活汇银钱包 → 地址卡自动显示 MPC 地址（0xE659…dfE0）——已验证
- [x] 商户激活后默认联系人「汇银质押池（HKDAP 收款）」= 汇银 MPC 地址——已验证
- [x] 解押还款转账对方地址 = 汇银 MPC 地址（实测 whr_021 还款 matchesHuiyin: true）——已验证
- [x] TypeScript / ESLint 零报错——已验证

## 五、PRD 同步说明

- V9.1 修订行（resolver 口径 + 补齐机制 + 字段保留说明）
- 5.6：HKDAP 地址定义、地址卡描述、配置卡收敛、确认回款地址、三地址口径尾句、旅程 C 还款回金——六处
- 5.8：默认联系人联动描述、还款转账目标地址
- src/lib/prd-docs.ts：泳道图「执行还款转账」节点改 MPC 钱包口径
