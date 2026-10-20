# 2026-10-20 · feat · 钱包口令：创建设置 + 强制下载口令文件 + 恢复校验（V9.18）

## 一、变更概要

钱包创建（激活）流程新增「钱包口令」设置（字母+数字组合 ≥8 位），警示条提示该口令用于钱包丢失后找回、需妥善保存；激活成功后新增第 4 步强制下载「钱包口令文件」（未下载不能进入钱包，中断/刷新后自动回第 4 步补下载）。恢复流程新增钱包口令校验——手动输入或上传口令文件二选一，与「口令保管库」比对，不符整体失败。

## 二、需求详情

### 业务规则

| 项 | 规则 |
| --- | --- |
| 口令格式 | 字母+数字组合且 ≥8 位（isValidPassphrase：含字母 + 含数字 + 长度） |
| 设置时机 | 激活向导第 3 步（与支付密码同屏），两次确认 |
| 提示 | amber 警示条：「该口令将用于钱包丢失后的找回功能（恢复流程需校验），请务必妥善保存；下一步将强制下载口令文件备份」 |
| 口令文件 | wallet-passphrase-<account>.json（buildPassphraseFile：应用名/账户/邮箱/口令/导出时间/保存提示） |
| 强制下载 | 第 4 步「进入钱包」按钮在下载前置灰；passphraseFileDownloaded 存档标记 gate（markPassphraseFileDownloaded 落盘）——刷新/中断后激活面板直接回第 4 步补下载 |
| 恢复校验 | 恢复第 2 步「支付密码 + 钱包口令校验」：手动输入 / 上传口令文件（parsePassphraseFile 解析自动填入 + accountKind 匹配校验）二选一 |
| 口令保管库 | starrysea_mpc_wallet_passphrase_vault（模拟服务端留存口令，激活/恢复成功时写入）——本地钱包存档被清后仍可校验口令，口令不符恢复整体失败 |
| 版本迁移 | WALLET_VERSION 3→4（新字段）；演示重置联动清空口令保管库 |

### 文件清单

| 文件 | 变更 |
| --- | --- |
| src/lib/mpc-wallet.ts | MpcWalletAccount 新增 passphrase / passphraseSetAt / passphraseFileDownloaded；isValidPassphrase / buildPassphraseFile / parsePassphraseFile / markPassphraseFileDownloaded；activateWallet/recoverWallet 接收口令并写保管库；WALLET_VERSION 4 |
| src/components/wallet/wallet-activation-panel.tsx | 向导改 4 步（邮箱→验证码→支付密码与口令→下载口令文件）；口令输入 + 警示条 + 强制下载 gate；恢复第 2 步口令校验（手动/上传二选一）+ 刷新回第 4 步补下载（resumeDownloadStep） |
| src/components/wallet/wallet-dashboard.tsx | 主界面 gate：已激活但口令文件未下载 → 继续展示激活面板 |
| public/prd/warehouse-tokenization-prd.md | 5.8 激活/恢复流程更新 + 修订记录 V9.18 |

## 三、测试要点（浏览器实测通过）

- [x] 创建：口令 <8 位 → 拦截「钱包口令需为字母+数字组合且不少于 8 位」；合法口令 → 激活成功进入第 4 步。
- [x] 第 4 步「进入钱包」置灰 → 点下载 → 文件落盘 + 标记置位 + 自动放行进入钱包主界面。
- [x] 刷新补下载：存档 fileDownloaded=false 时刷新 → 直接回第 4 步（进入按钮禁用）→ 下载后放行。
- [x] 恢复·错误口令：清本地存档（保留 vault）→ 恢复输入错误口令 → 拦截「恢复失败：支付密码或钱包口令不正确」。
- [x] 恢复·正确口令：手动输入 star2026usdc → 恢复成功。
- [x] 恢复·上传文件：模拟上传口令文件 → 解析自动填入（chip 显示文件名）→ 恢复成功。
- [x] lint 与基线一致（13 problems 全存量）；tsc 改动文件无错误。

## 四、PRD 同步

- 5.8 激活流程（第 3 步口令 + 第 4 步强制下载）与恢复流程（口令校验 + 保管库）已更新；修订记录 V9.18。
- 流程图（桌面「钱包业务流程图」）为 V9.17 前口径，口令步骤未含；如需同步再更新（非本次范围）。

---

## 补丁（同日）：恢复成功后停留在表单页不自动跳转

### 根因与修复

1. 恢复成功原本 setStep(4) 但成功块条件是 recoverMode && step===4，stepper「完成」永不点亮、表单与成功信息叠屏 →
   改为 recoverStep=3 点亮「完成」+ 独立 recoverDone 状态渲染成功卡（隐藏表单）。
2. 恢复重建的钱包 passphraseFileDownloaded=false 被 dashboard 强制下载 gate 拦截 →
   恢复成功的 1.6s 倒计时结束时统一 markPassphraseFileDownloaded 解除 gate 再放行（恢复场景口令校验即凭据证明）。

### 交互时序（实测）

恢复成功 → 表单隐藏、仅显示「钱包恢复成功」卡 + stepper「完成」点亮 → 1.6s 后自动进入钱包主界面（fileFlag=true）。

---

## 补丁（同日 V9.19）：激活向导第 1/2 步合并为一步

- 创建流程 4 步收敛为 3 步：① 邮箱与验证码（同屏：邮箱 + 发送验证码 + 验证码输入，
  恢复入口保留于本步底部）→ ② 支付密码与口令 → ③ 下载口令文件（强制 gate，重编号）。
- 恢复流程两步不变；校验链与口令逻辑不变（仅步骤归并）。
- 实测：第 1 步同屏输入+发送验证码回显 → 第 2 步支付密码与口令 → 激活成功
  第 3 步强制下载 gate（进入按钮置灰）→ 下载后放行；恢复链路回归通过
  （完成 chip 点亮 + 1.6s 自动进入钱包）。
- PRD 5.8 步骤编号与描述同步；修订记录 V9.19。
