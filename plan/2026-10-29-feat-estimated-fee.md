# V9.68 修订三 · Gas 费改「预估手续费」+ 档位选择下线

## 变更概要

平台所有 Gas 费相关文案改为「预估手续费」；转账时直接展示手续费数额，用户不再选择手续费档位。

## 实现

### ① 钱包转账面板（三门户共用 wallet-transfer-panel.tsx）
- 原三档速度选择卡（慢 0.5x / 推荐 1x / 快 2x）+「矿工费」可编辑输入整体移除
- 改为单行固定展示：「预估手续费 0.0001 USDC」（系统按推荐档估算）
- `gasTier` state / `GAS_TIERS` 常量删除；`gasFee` 固定 `GAS_BASE_FEE`（数据层 walletTransfer 的 gasFee 参数与余额校验口径不变）

### ② 文案统一（4 处）
- 转账凭据确认弹窗（wallet-transfer-panel 内）
- SCF 放款弹窗转账信息行（scf/pledges）
- 商户还款弹窗转账信息行（pledge-pool）
- 转账详情页/记录详情转账信息区（transfer-detail-sections DetailRow）

## 浏览器验证（已验证）

- ✅ 转账 Tab：「预估手续费 0.0001 USDC」单行展示；无「慢/推荐/快」档位卡、无「矿工费」输入、无「Gas 费」残留
- ✅ ts-check 92 = 基线零新增
