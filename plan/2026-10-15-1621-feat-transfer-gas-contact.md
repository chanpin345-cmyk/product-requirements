# 转账表单精简 + gas 费功能（V9.4）

- **日期**：2026-10-15
- **类型**：feat（交互精简 + gas 支付）
- **范围**：`src/lib/mpc-wallet.ts`（数据层）+ `wallet-transfer-panel.tsx`
- **PRD**：V9.4 修订行 + 5.8 章转账行同步

## 一、变更概要

用户三项需求：① 「转到钱包地址」入口卡去掉；② 「转到联系人」改为收款地址输入框下方的文字超链接，点击弹框展示联系人列表，选择后自动填入收款地址；③ 转账增加 gas 支付功能——支持自定义 gas 费与选择 gas 费代付方。

## 二、改动明细

### 2.1 数据层（`src/lib/mpc-wallet.ts`）
- `WalletTransferRecord` 新增 `gasFee?: number`（以转出代币计价，默认 0.0001）与 `gasSponsor?: 'self' | 'sponsored'`
- `walletTransfer` 签名扩展两参数；余额校验分档：本钱包支付需覆盖「金额 + gas」，对方代付仅校验金额；失败 message 区分提示

### 2.2 转账面板（`wallet-transfer-panel.tsx`）
- **删双入口卡**（转到联系人/转到钱包地址）与 handleGoContacts/handleGoAddress 函数
- **联系人超链接 + 弹框**：收款地址下方「选择联系人」文字链接（天蓝 hover 下划线）→ Dialog 列出全部联系人（名称 + 默认徽标 + 地址）→ 点选自动填入收款地址 + toast 确认
- **gas 费区块**（备注前）：gas 数值输入（默认 0.0001，以转出代币计价）+ 代付方双切换按钮「本钱包支付」（emerald 激活）/「对方代付」（sky 激活）+ 口径说明（self 需余额覆盖金额+gas / sponsored 仅扣金额）
- 提交传参带 gasFee/gasSponsor，成功后表单重置

## 三、测试要点

- [x] 入口卡消失；「选择联系人」链接出现——已验证
- [x] 弹框列出联系人（含默认徽标），点选自动填入地址 + 弹框关闭——已验证（填入 0x91cA3B…）
- [x] gas 切换按钮激活态；sponsored 转账不扣 gas（HKDAP 100,000→99,900 = 金额 100 仅扣金额）——已验证
- [x] gasFee/gasSponsor 落转账记录（0.0002/sponsored）——已验证
- [x] TypeScript / ESLint 零报错——已验证

## 四、PRD 同步说明

V9.4 修订行；5.8 章转账行补「选择联系人超链接弹框 + gas 费（自定义/代付）」。
