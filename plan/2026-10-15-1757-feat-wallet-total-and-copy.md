# 汇总卡资产总额 + 钱包地址复制（V9.7）

- **日期**：2026-10-15
- **类型**：feat（汇总卡增强）
- **范围**：`src/lib/mpc-wallet.ts` + `wallet-dashboard.tsx`
- **PRD**：V9.7 修订行 + 5.8 章同步

## 一、变更概要

用户需求（汇总卡）：① 支持钱包地址复制；② 展示钱包内资产总额「约等于 *** HKDAP」。

## 二、改动明细

### 2.1 数据层（`src/lib/mpc-wallet.ts`）
- 新增 `DEMO_HKDAP_RATES`（稳定币 1:1）与 `DEMO_RWA_TOKEN_RATE = 30_000`（RWA 代币按铸造时仓单价值锚定的演示中位口径）
- 新增 `getHkdapRate(symbol)` / `getWalletTotalInHkdap(kind)`（Σ 余额 × 汇率）

### 2.2 汇总卡（`wallet-dashboard.tsx`）
- **地址行加复制按钮**：「复制」小链接（Copy 图标）；复制实现带双降级（clipboard API → execCommand，与项目 CopyableValue 组件一致）；成功/失败 toast
- **右侧余额区改资产总额**：主数字「≈ {总额} HKDAP」（`toLocaleString` 最多 2 位小数）+ 副行「HKDAP 余额 {余额}」保留

## 三、测试要点

- [x] 资产总额换算正确（99,900 + 9,500 + 10,000 = ≈ 119,400 HKDAP）——已验证
- [x] HKDAP 余额副行保留——已验证
- [x] 复制按钮渲染 + 点击有 toast 反馈——已验证
- [x] TypeScript / ESLint 零报错——已验证

## 四、已知环境限制

预览面板（http://localhost:5001）的浏览器剪贴板策略限制 `navigator.clipboard` 与 `execCommand`——点击复制走降级后仍提示「复制失败，请手动选择复制」。已验证项目原有 CopyableValue 组件在同一环境同样失败（非本轮代码问题）；真实浏览器（非嵌入式预览）下正常。

## 五、PRD 同步说明

V9.7 修订行；5.8 章资产行补「汇总卡资产总额（≈ HKDAP 折算）与地址复制」。
