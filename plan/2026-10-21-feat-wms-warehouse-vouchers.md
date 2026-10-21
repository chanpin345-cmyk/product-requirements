# 2026-10-21 feat 仓库方后台 WMS + 质押/解质押插入仓库凭证环节（V9.29）

## 一、变更概要

新增**汇银无锡仓 · 仓库管理系统（WMS）**独立门户（`/wms`），仓库管理员登录后台上传**锁仓凭证 / 解锁仓凭证**。质押、解质押两条流程各插入一个仓库凭证环节：质押提交后须仓库上传锁仓凭证才进入汇银审批；汇银确认回款后须仓库上传解锁仓凭证才完成解锁、释放货权。

## 二、需求详情

### 需求原文

> 增加一个提供凭证的仓库方后台，有登录功能，不需要注册功能，仓库管理员登录这个后台主要是上传锁仓凭证、解锁仓凭证，仓库管理员在这里可以看到有哪些质押申请单、解质押申请单需要他提供相关凭证，然后给对应的申请单上传凭证；当前质押流程修改为用户提交质押申请-仓库后台提交质押凭证后才到汇银后台审核，直到最后走完整个质押流程；解质押流程在最后一步（汇银财务管理员确认回款发起释放货权指令后），由仓库后台提交解锁仓凭证后，完成解锁仓流程。

### 设计要点

- **新门户 `/wms`**：琥珀/橙仓库主题（区别于汇银翡翠绿、托管靛蓝、钱包天蓝）；登录页 `/auth/wms/login` 演示账户 `wms@huiyin-warehouse.com` / `Wms@2026` 预填、**无注册**、演示直进兼容；主页「凭证工作台」三区块（待锁仓 / 待解锁凭证 / 已交凭证记录）。
- **质押流程改造**：`submitPledge` 提交后 `lockStatus='pending'`（待仓库锁仓）——**汇银 SCF 不可见、不计入待审批**；仓库 `submitLockVoucher` 上传锁仓凭证 → `locked` → 才进入汇银审批。仓库可 `reportLockFailure` 回执锁仓失败（沿用 V7.5 回「可质押」语义）。
- **解质押流程改造**：`settleRedemption`（汇银确认回款）不再直接落终态——释放 RWA 代币（指令②done）+ 状态推进 `awaiting_unlock`（待仓库解锁凭证，仓单维持计息/在押，托管池按已返还量扣减）；仓库 `submitUnlockVoucher` 上传解锁仓凭证 → `settled`（指令①done、按累计占比落 redeemed/partially_redeemed 释放货权）。
- **数据模型**：`PledgeRecord.lockStatus` 扩 `'pending'`、新增 `lockVoucher`；`RedemptionRecord.approvalStatus` 扩 `'awaiting_unlock'`、新增 `unlockVoucher`/`unlockedAt`；新增 `WarehouseVoucherFile` 类型 + `isPledgeAwaitingLock`/`getRedemptionStatusLabel` helper。
- **四端联动**：发行方质押池「待仓库锁仓」「待仓库解锁凭证」横幅 + 解押在途过滤纳入新态；质押/解押历史凭证信息行；SCF 质押信息隐藏待锁仓记录、解押信息新增「待仓库解锁凭证」筛选/徽章、确认回款 toast 改口径；SCF 总览待审批数排除待锁仓；`custody-ledger` 托管池在押按在途返还量扣减。
- **入口集成**：`/auth` 第八张琥珀入口卡；演示控制台角色 `wms_warehouse`（demo-mode-context + switcher 落地页/图标）；顺带补全 `INTERMEDIARY_ROLE_LABEL_MAP` 缺失的 `wallet_console`/`wms_warehouse`（修复既有 tsc 错误）。
- **演示种子**：版本 22→23，新增 whr_124 机床配件仓单（待锁仓演示）、whr_125 进口奶酪仓单（待解锁凭证演示）。
- **文件规格**：凭证 PDF/图片 ≤200MB、≤2MB 读 dataUrl 支持真实预览下载，与铸币材料同口径。

## 三、文件清单

### 新增

| 文件 | 说明 |
| --- | --- |
| `src/lib/wms-auth.ts` | WMS 登录会话（sessionStorage `wmsWarehouseSession`）+ 演示账户（localStorage `wmsWarehouseAccount`） |
| `src/app/auth/wms/login/page.tsx` | WMS 登录页（琥珀主题、无注册、演示直进、角色联动） |
| `src/app/wms/layout.tsx` | WMS 门户布局（侧边栏 + 顶栏 + 登录态区） |
| `src/app/wms/page.tsx` | 凭证工作台（待锁仓 / 待解锁凭证 / 已交凭证三区块 + 上传弹窗） |

### 修改

| 文件 | 说明 |
| --- | --- |
| `src/lib/warehouse-tokenization.ts` | lockStatus pending / awaiting_unlock 新态；lockVoucher/unlockVoucher/unlockedAt 字段；submitLockVoucher/reportLockFailure/submitUnlockVoucher/isPledgeAwaitingLock/getRedemptionStatusLabel；submitPledge/settleRedemption 改造；approvePledge 门控；种子 whr_124/125；版本 22→23 |
| `src/lib/warehouse-receipts.ts` | 新增 whr_124 机床配件 / whr_125 进口奶酪两张种子仓单 |
| `src/lib/custody-ledger.ts` | computeReceiptCustodySplit：在押按 awaiting_unlock 在途返还量扣减 |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 待锁仓/待解锁凭证横幅 + 解押在途过滤纳入新态 |
| `src/components/issuer/pledge-history-entries.tsx` | 质押徽章/解押徽章新态 + 锁仓/解锁凭证信息行 |
| `src/app/scf/pledges/page.tsx` | 质押记录过滤隐藏 lockStatus=pending |
| `src/app/scf/redemptions/page.tsx` | awaiting_unlock 筛选/徽章 + 确认回款 toast 改口径 |
| `src/app/scf/dashboard/page.tsx` | 待审批数排除待锁仓 |
| `src/contexts/demo-mode-context.tsx` | 新增 `wms_warehouse` 角色 + DEMO_WALLETS 映射 |
| `src/components/common/demo-mode-switcher.tsx` | wms_warehouse 落地页 `/wms` |
| `src/app/auth/page.tsx` | 第八张 WMS 入口卡（amber accent） |
| `src/app/auth/intermediary/onboarding/page.tsx` | 补全 ROLE_LABEL_MAP 缺失角色（修既有 tsc 错误） |
| `public/prd/warehouse-tokenization-prd.md` | V9.29 版本历史 + 5.3.2/5.3.3/7.1.1/7.2 改造 + 新增 5.10 章 |

## 四、测试要点

1. **WMS 登录**：`/auth` → WMS 入口卡 → 演示账户预填登录 → `/wms`；无注册入口；演示直进可访问。
2. **锁仓凭证链路**：WMS 待锁仓区对 whr_124 上传锁仓凭证 → lockStatus locked、凭证落库 → SCF 质押信息该单出现「审批」按钮、发行方横幅由「待仓库锁仓」推进；回执锁仓失败 → 货物回可质押、SCF 不可见。
3. **解锁凭证链路**：WMS 待解锁区对 whr_125 上传解锁仓凭证 → awaiting_unlock→settled、指令①done、pledgeStatus→redeemed、货权释放。
4. **已交凭证**：上传后进入区块 C，预览（真实文件内嵌 / 无 dataUrl 模拟文档）+ 下载。
5. **门控**：待锁仓记录 SCF 全站不可见、不计入待审批数；awaiting_unlock 期间不可重复发起解押。
6. **回归**：托管台账在押数按在途返还扣减；`npx tsc --noEmit` 本次文件零错误；8 条受影响路由 HTTP 200；发行方质押池两条新横幅渲染正确。

## 五、PRD 同步说明

`public/prd/warehouse-tokenization-prd.md`：版本历史新增 **V9.29**；5.3.2 质押流程新增「第 0 步 仓库锁仓」；5.3.3 解质押第 6 步改造 + 新增第 7 步仓库解锁凭证；5.10 新增 WMS 门户完整章节；7.1.1 状态流转表补待锁仓/待解锁凭证转移行；7.2 锁仓规则新增「锁仓凭证前置」；5.3 质押状态链①格与消息⑥同步新态。
