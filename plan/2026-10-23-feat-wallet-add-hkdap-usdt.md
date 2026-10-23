# 2026-10-23 feat 钱包新增币种 HKDAP / USDT（V9.43）

## 一、变更概要

钱包「代币资产」在 USDC 之外新增两个稳定币币种 **HKDAP、USDT**——激活即入账三币种（USDC 100,000 / HKDAP 10,000 / USDT 10,000，链统一 eth），资产总额按三稳定币 1:1 折算（新钱包初始 ≈ 120,000 USDC），转账面板资产选择 chips、余额/Gas 报价、扣款、记录、转账详情页全部自动覆盖新币种（任选币种以该币种符号计价）。

## 二、需求详情

> 增加币种：HKDAP、USDT（钱包「代币资产」模块）。

- **数据层** `src/lib/mpc-wallet.ts`：
  - 新增演示合约常量 `HKDAP_DEMO_CONTRACT` / `USDT_DEMO_CONTRACT`；复用既有 `DEMO_STABLECOIN_BALANCE = 10_000`（此前未被引用）。
  - `DEMO_USDC_RATES` 补 `HKDAP: 1, USDT: 1`——`getWalletTotalInHkdap` 折算三稳定币 1:1 计入 USDC 总额。
  - `activateWallet` 初始 `assets` 由单 USDC 扩为 USDC + HKDAP + USDT 三条；初始入金 `transfers` 同步三条（各带独立 TxHash）。
  - `WALLET_VERSION` 5 → 6：旧单币种存档自动重置回未激活态，激活流程重新演示三币种（沿用 V9.16 资产集变更模式）。
- **UI** `src/components/wallet/wallet-activation-panel.tsx`：激活成功文案改「初始资产 USDC 100,000 · HKDAP 10,000 · USDT 10,000 已入账」。转账面板 / 资产面板 / 汇总卡 / 详情页均由 `acct.assets` 驱动，无需改动即覆盖三币种。
- **恢复流程**：`recoverWallet` 经 `activateWallet` 重建，同样入账三币种。
- **口径修正**：废止 V9.16「外币代币暂仅支持 USDC」表述；V9.17 的 HKDAP→USDC 更名针对的是「计价单位字样」，本次是新增独立币种，二者不冲突。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/lib/mpc-wallet.ts` | 修改 | HKDAP/USDT 合约常量 + 汇率 + 激活三资产三入金 + WALLET_VERSION 6 |
| `src/components/wallet/wallet-activation-panel.tsx` | 修改 | 激活成功文案三币种 |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | 5.8 激活流程 / 功能表资产行 / 图1 / 业务联动 + 版本历史 V9.43 |

## 四、测试要点

1. **创建**：清档激活后「资产」Tab 三行 USDC 100,000 / HKDAP 10,000 / USDT 10,000；汇总卡「≈ 120,000 USDC」；记录 Tab 三条激活入金流水。
2. **转账**：转出资产 chips 三币种；选 HKDAP 转 500 → 凭据（邮箱码+2FA）通过 → 跳转账详情页 → HKDAP 余额 10,000 → 9,499.9999（扣本金 + 0.0001 Gas），总额相应下降。
3. **详情/记录**：HKDAP / USDT 转账详情与记录弹窗金额、Gas 均以对应币种符号计价。
4. **恢复**：清本地存档走三因子恢复，重建后仍为三币种入账。
5. **版本迁移**：旧单币种存档（version<6）访问钱包自动回未激活态，重新激活得三币种。
6. 回归：USDC 转账 / 放款 / 还款 / RWA 代币入账不受影响；tsc 相关文件零错误。

## 五、PRD 同步说明

PRD 5.8：激活流程「初始资产入金」改三币种并标注 V9.43 恢复多币种；功能表「资产」行补三币种与折算说明；图 1 创建流程「初始资产入账」节点改三币种；业务联动「钱包激活」行改三币种；版本历史新增 V9.43。历史版本行 V9.2 / V9.7 / V9.16 保留当时描述不追溯修改。
