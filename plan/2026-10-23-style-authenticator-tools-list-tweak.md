# 2026-10-23 style 推荐验证器工具列表微调（V9.45）

## 一、变更概要

钱包创建 step2「推荐验证器工具」三行文案微调：iOS 行去掉「2FAS（开源）」；鸿蒙 NEXT 行「《OTP Token》、《离线验证器》」改为「华为出境易app」。国行 Android 行不变。

## 二、需求详情

> 去掉「2FAS（开源）」字段，「《OTP Token》、《离线验证器》」修改为「华为出境易app」。

- `src/components/wallet/wallet-activation-panel.tsx` 工具列表 `<ul>`：
  - iOS：iCloud 钥匙串「密码」App（系统内置）、Microsoft Authenticator
  - 国行 Android：Microsoft Authenticator、腾讯身份验证器（不变）
  - 鸿蒙 NEXT：**华为出境易app**、腾讯身份验证器（微信小程序版）
- PRD 5.8 激活流程「推荐验证器工具文案」同步（V9.39 历史版本行保留当时描述不追溯）。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/components/wallet/wallet-activation-panel.tsx` | 修改 | 工具列表两行文案 |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | 5.8 工具文案同步 + 版本历史 V9.45 |

## 四、测试要点

1. 清档创建钱包至 step2：推荐验证器工具三行与上述一致；无「2FAS」「OTP Token」「离线验证器」字样。
2. 其余绑定流程（密钥/伪QR/动态码/口令）不受影响。

## 五、PRD 同步说明

PRD 5.8 激活流程第 2 步「推荐验证器工具文案」括注同步为 iOS 两 App / 鸿蒙「华为出境易app」口径；版本历史新增 V9.45。
