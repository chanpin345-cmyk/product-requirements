# 手动转账自动关联解押还款（V9.10）

- **日期**：2026-10-16
- **类型**：feat（业务自动关联）
- **范围**：`wallet-transfer-panel.tsx` + 详情弹窗匹配逻辑放宽（dashboard/records-panel）
- **PRD**：V9.10 修订行 + 5.8 同步

## 一、变更概要

用户指出：从商户钱包向汇银收款地址的转账，业务上就是解押还款，详情应关联仓单等信息。实现两层：

1. **转账时自动关联**：收款地址 = 汇银 HKDAP 收款地址（getHkdapReceiveAddress 动态解析）且该商户存在「待还款」解押申请（approved）时——表单显示绿色提示条（仓单号/核定本息）；确认转账后 note 自动写入「解押还款 · 仓单号」，详情弹窗即展示完整业务关联
2. **详情匹配逻辑放宽**：原按「金额一致 + 代币一致」精确匹配 redemptionHit/pledgeHit 在手动转账（金额与核定不同）下失效——改为按该仓单**最近的对应记录**匹配（pledge 按 startedAt / redemption 按 redeemedAt 降序取第一笔）

## 二、改动明细

### 2.1 `wallet-transfer-panel.tsx`
- 新增 `pendingRedemption` state + useEffect 检测（地址变化时触发；merchant + transfer mode 限定）
- 提示条：检测命中时显示「检测到待还款解押申请——本笔转账将自动关联该笔解押」+ 仓单号 + 核定应还本息
- `handleTransfer`：pendingRedemption 存在时 note 自动写「解押还款 · {仓单号}」（用户已填 note 时追加括注）

### 2.2 详情匹配放宽（dashboard + records-panel 两处 WalletTransferDetailBody）
- pledgeHit/redemptionHit/returnHit：`find(金额+代币精确匹配)` → `filter(仓单号).sort(时间降序)[0]`
- USDC/其他代币转账同样能关联到解押申请

## 三、测试要点

- [x] 收款地址填汇银收款地址 → 提示条显示（仓单 WHX-WHR-2026-109 + 核定 186,460.68）——已验证
- [x] 转账后 note 自动写入「解押还款 · WHX-WHR-2026-109」——已验证
- [x] 详情弹窗业务关联完整（解押申请 ID/解押数量/核定本息/最晚还款日期 + 解押商品 chips MCU 主控芯片×8000颗/功率模块×1200颗 + 仓单号）——已验证
- [x] 余额不足拦截正常（金额+gas 校验在手动还款路径同样生效）——已验证
- [x] TypeScript / ESLint 零报错——已验证

## 四、PRD 同步说明

V9.10 修订行；5.8 转账行补「向汇银收款地址转账自动关联待还款解押申请（note 自动写入业务备注）」。
