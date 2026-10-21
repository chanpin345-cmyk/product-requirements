# 2026-10-21 feat WMS 仓库后台消息通知入口（V9.33）

## 一、变更概要

WMS 仓库后台顶栏右上角新增消息通知入口（铃铛弹层 + 消息中心全页），与其他后台（发行方/汇银 SCF）同款组件与交互；消息**实时读取仓单状态机待办**——待锁仓质押申请、待解锁解押申请自动生成提醒，红点计数与凭证工作台待办数一致。

## 二、需求详情

> 仓库后台右上角增加消息通知入口（和其他后台一样）。

- **弹层（NotificationCenter portal 识别 `/wms`）**：标题「仓库管理消息」；消息实时派生：
  - 「n 笔质押申请待锁仓」（`lockStatus='pending'`，描述取首笔仓单名+仓单号，操作「去上传锁仓凭证」→ `/wms/lock-vouchers`）
  - 「m 笔解押申请待解锁」（`approvalStatus='awaiting_unlock'`，「去上传解锁凭证」→ `/wms/unlock-vouchers`）
  - 待办清零 → 单条归档态消息「暂无待处理凭证指令」
  - 红点未读计数 = 待办消息数；`useWarehouseTokenizationSignal` 驱动上传凭证后弹层即时更新
- **消息中心全页 `/wms/notifications`**：`NotificationCenterPage portal='wms'`（与弹层同源），标题「汇银无锡仓 · 消息中心」，支持全部/未读/待办/仓单系统/来源筛选与全部已读；WMS 布局面包屑「消息中心」。
- 共享组件扩展：`notification-center.tsx` 新增 `isWmsPortal` 分支；`notification-center-page.tsx` PortalType 扩 `'wms'`；WMS 顶栏接入 `<NotificationCenter />`。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/components/common/notification-center.tsx` | 修改 | 新增 WMS 实时消息分支（待锁仓/待解锁统计）、弹层标题「仓库管理消息」、查看全部 → `/wms/notifications` |
| `src/components/common/notification-center-page.tsx` | 修改 | PortalType 扩 `wms`、全页消息分支与标题、仓单系统来源 chip 纳入 wms |
| `src/app/wms/layout.tsx` | 修改 | 顶栏右侧接入 NotificationCenter（徽标前）；面包屑消息中心 |
| `src/app/wms/notifications/page.tsx` | 新增 | WMS 消息中心全页 |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | V9.33 版本历史 + 5.10 消息通知中心段 |

## 四、测试要点

1. WMS 各页顶栏铃铛 + 红点计数（种子态 = 2：待锁仓 1 + 待解锁 1）；弹层两条消息文案与工作台待办一致，点击跳转对应凭证页。
2. 上传锁仓凭证后：弹层该条消息消失、红点减 1（signal 实时刷新）；两页待办清零后显示「暂无待处理凭证指令」。
3. 「查看全部通知」→ `/wms/notifications` 全页：标题/计数/来源筛选「仓单系统」/全部已读正常。
4. 回归：其他门户消息中心分支不受影响；`npx tsc --noEmit` 相关文件零错误。

## 五、PRD 同步说明

PRD 5.10 门户形态段新增「消息通知中心（V9.33）」条目（弹层实时消息口径 + 全页路由）；版本历史新增 V9.33。
