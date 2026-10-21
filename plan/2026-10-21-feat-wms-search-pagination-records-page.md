# 2026-10-21 feat WMS 待办搜索分页 + 已交凭证记录子页（V9.32）

## 一、变更概要

WMS 锁仓/解锁两页：① 「待提供凭证」清单加**搜索框 + 分页**；② 页内「已交凭证记录」列表改为**超链接入口卡**，点击进入独立的记录页（搜索 + 分页 + 预览/下载）。两页结构完全对称。

## 二、需求详情

> 已交解锁仓凭证记录做成一个超链接入口，点击进入"已交解锁仓凭证记录"页，该页支持搜索功能、分页功能；"待提供解锁仓凭证"模块增加搜索功能、分页功能；锁仓凭证页也采用类似"解锁仓凭证"页的设计结构。

- **待办清单（搜索 + 分页）**：每页顶部搜索框（仓单号 / 质押单号或解押单号 / 商家名称模糊匹配，标题计数「n / 共 m」），DataPagination 每页 10。
- **已交记录超链接入口**：页底一张可点击卡（FileText 图标 + 标题 + 计数徽标 + 说明 + 右箭头，hover 高亮），进入 `/wms/{lock|unlock}-vouchers/submitted`。
- **已交记录子页**：页头「← 返回{锁仓/解锁仓}凭证」+ 标题 + 凭证列表卡（搜索：仓单号 / 单号 / 文件名；分页：每页 10；每行预览 + 下载）。
- **锁仓页与解锁页共用同一套结构**（`VoucherWorkspace` + `VoucherRecordsPage`，mode 区分）。
- 数据读取抽 `useWmsVoucherData` hook，工作区与记录页共用，signal 实时刷新。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/components/wms/voucher-workspace.tsx` | 重写 | 抽 `useWmsVoucherData`；`VoucherWorkspace` 待办加搜索+分页、已交列表改超链接入口；新增 `VoucherRecordsPage`（记录页：搜索+分页+预览/下载）+ `VoucherPreviewDialog`/`VoucherRecordRow` 共享件 |
| `src/app/wms/lock-vouchers/submitted/page.tsx` | 新增 | 已交锁仓凭证记录页 |
| `src/app/wms/unlock-vouchers/submitted/page.tsx` | 新增 | 已交解锁仓凭证记录页 |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | V9.32 版本历史 + 5.10 双页/记录子页描述 |

## 四、测试要点

1. 锁仓/解锁两页待办清单：搜索框过滤（命中收窄、计数「n / 共 m」）、分页（每页 10）。
2. 已交记录入口卡点击进入子页；子页搜索（仓单号/单号/文件名）、分页（锁仓 30 份→3 页）、预览（模拟文档/内嵌）、下载、返回链接。
3. 上传锁仓/解锁凭证后：待办减少、记录子页计数增加（signal 实时刷新）。
4. 回归：`npx tsc --noEmit` WMS 文件零错误；四条 WMS 路由 200；React Hooks 顺序正常（早返回在所有 hook 之后）。

## 五、PRD 同步说明

PRD 5.10「凭证管理双页」段改写：待办清单标注搜索+分页、已交记录改为超链接入口 + 独立子页（`/wms/{mode}-vouchers/submitted`，搜索+分页）；演示种子段标注锁仓 30 份触发 3 页分页演示；原型入口补两个子路由；版本历史新增 V9.32。
