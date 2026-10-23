# 2026-10-23 feat 钱包恢复沿用原地址（V9.42）

## 一、变更概要

钱包恢复不再「创建 / 分配新地址」——恢复成功后**沿用原 MPC 地址**（收款地址与验证器 App 恢复前后完全一致）。恢复流程与邮箱验证邮件的表述统一收敛为「恢复钱包」，删除所有「重新分配 MPC 地址 / 原地址不可恢复」口径。

## 二、需求详情

> 钱包恢复不是创建/分配新地址，就只说明是恢复钱包即可（恢复流程、邮件内容）。

- **数据层** `src/lib/mpc-wallet.ts`：
  - 新增「**钱包地址保管库**」`starrysea_mpc_wallet_address_vault`（模拟服务端留存，与口令保管库 / 2FA 保管库对称）——`readAddressVault` / `saveAddressToVault`。
  - `activateWallet` 新增可选入参 `mpcAddress`：传入则沿用（恢复场景），缺省才 `generateMpcAddress()`；激活成功后 `saveAddressToVault` 登记地址。
  - `recoverWallet` 三因子通过后传 `mpcAddress: readAddressVault()[kind]` 给 `activateWallet`——**沿用原地址**；保管库无登记时兜底生成新地址（旧存档兼容）。
  - `resetMpcWallets` 补 `removeItem(ADDRESS_VAULT_KEY)`；`src/lib/warehouse-demo-reset.ts` 的 `WAREHOUSE_DEMO_KEYS` 补 `'starrysea_mpc_wallet_address_vault'`。
  - `WALLET_VERSION` 维持 5（新增保管库向后兼容，不重置既有钱包）。
- **UI** `src/components/wallet/wallet-activation-panel.tsx`：恢复加载态四段文案「重建钱包密钥分片 → 重新分配 MPC 地址」→「恢复钱包密钥分片 → 恢复原 MPC 地址」；恢复成功卡副文案 →「钱包已恢复，原地址与初始资产已恢复入账」。
- **PRD**：5.8 恢复三因子引注 / V9.23 加载态段 / 邮件规范场景一正文（「恢复成功后钱包沿用原地址，收款地址无需变更」）/ 图 0 脑图恢复节点 / 图 2 恢复流程图与标题全部改口径；版本历史新增 V9.42。历史版本行（V9.12 / V9.14 / V9.41）保留当时描述不追溯修改。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/lib/mpc-wallet.ts` | 修改 | 地址保管库 + activateWallet 可选地址 + recoverWallet 沿用原地址 + 重置补清 |
| `src/lib/warehouse-demo-reset.ts` | 修改 | 重置 key 补地址保管库 |
| `src/components/wallet/wallet-activation-panel.tsx` | 修改 | 恢复加载态文案 + 成功卡文案 |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | 5.8 恢复流程 / 邮件场景一 / 图 0 / 图 2 改口径；版本历史 V9.42 |

## 四、测试要点

1. **创建**：激活后 `starrysea_mpc_wallet_address_vault` 写入 merchant 地址，与账户 `mpcAddress` 一致。
2. **恢复沿用原地址**：清 `starrysea_mpc_wallets`（保留三保管库）→ 恢复入口 → 邮箱码 + 2FA 码(123456) + 口令 → 恢复成功后账户 `mpcAddress` **与创建时完全相同**（实测 `0xfb89…aEb4` 不变）。
3. **文案**：恢复加载态显示「恢复原 MPC 地址」；成功卡「钱包已恢复，原地址与初始资产已恢复入账」；全域 UI 无「重新分配地址」字样。
4. **兜底**：地址保管库无登记（旧存档）时恢复仍能生成地址、不报错。
5. **重置**：演示重置清空地址保管库；回归——转账 / 放款 / 还款凭据与转账详情页不受影响。

## 五、PRD 同步说明

PRD 5.8：恢复三因子引注改「沿用原 MPC 地址与原 2FA 密钥重建（V9.42 起不再重新分配地址）」；V9.23 加载态段恢复四段文案同步；「钱包邮箱验证码邮件规范」场景一正文操作提示改「恢复成功后钱包沿用原地址（收款地址无需变更）」；图 0 脑图恢复节点、图 2 恢复流程图与标题（加 V9.42 沿用原地址标注）同步；版本历史新增 V9.42。
