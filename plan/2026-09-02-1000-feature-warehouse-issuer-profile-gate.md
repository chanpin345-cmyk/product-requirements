# 2026-09-02 联合登录后企业信息完善前置校验（V4.2）

## 一、变更概要

发行方经汇银无锡仓第三方联合登录后，须先完善三项企业信息才能发起铸币申请 / 质押 / 解质押 / 转币入池 / 确认还款 / 代币销毁：
① 企业名称 ② 企业编码（统一社会信用代码） ③ 企业证照上传。未录入以上信息时对应操作入口全部拦截。

## 二、需求详情

- 新增数据层 `src/lib/warehouse-issuer-profile.ts`：
  - `WarehouseIssuerEnterpriseProfile`（企业名称 / 18 位统一社会信用代码 / 证照文件名与大小 / 完善时间）
  - localStorage `starrysea_warehouse_issuer_profile` 持久化 + 自定义事件 `starrysea-warehouse-issuer-profile-changed` 跨页广播
  - `hasWarehouseIssuerProfile()`（三项齐全判定）/ `isValidCompanyCode()`（18 位数字+大写字母，不含 I/O/Z/S/V）/ `useWarehouseIssuerProfileSignal()` 联动信号 hook
- 新增共用弹窗组件 `src/components/issuer/warehouse-issuer-profile-dialog.tsx`（三页复用）：
  - mandatory 拦截态（被操作入口触发时）：提交成功前不可关闭（点遮罩/Esc 均被阻止）
  - 主动查看态：已完善时回填企业信息可查看/更新；证照模拟上传（演示，单文件 ≤ 200MB 文案）
  - 统一社会信用代码实时格式校验（错误红框 + 说明文案）
- 拦截点（点击时判定，未完善 → 打开完善弹窗 + toast 提示原因）：
  - 工作台「发起铸币申请 / 重新提交铸币申请」
  - 质押池「发起质押 / 发起解质押 / 钱包签名·转币入池 / 查看审核结果·确认还款」
  - 销毁页「销毁代币」
- 三页页头状态横幅：未完善=琥珀色「完善企业信息」横幅 + 立即完善按钮；已完善=绿色摘要横幅 + 查看企业信息入口
- 完善一次全站放行（localStorage 跨页共享），操作记录按归档企业信息展示

## 三、文件清单

| 文件 | 变更 |
|---|---|
| `src/lib/warehouse-issuer-profile.ts` | 新建：企业信息数据层（持久化/校验/事件广播） |
| `src/components/issuer/warehouse-issuer-profile-dialog.tsx` | 新建：共用完善弹窗（mandatory/查看双模式） |
| `src/app/issuer/warehouse/page.tsx` | 企业信息横幅 + 弹窗 + 发起/重提铸币拦截 |
| `src/app/issuer/warehouse/pledge-pool/page.tsx` | 横幅 + 弹窗 + 质押/解质押/入池/还款四入口拦截 |
| `src/app/issuer/warehouse/burn/page.tsx` | 横幅 + 弹窗 + 销毁拦截 |
| `public/prd/warehouse-tokenization-prd.md` | V4.2 版本记录 + 5.3.1 页面结构说明 |

## 四、测试要点

1. 清除 localStorage `starrysea_warehouse_issuer_profile` → 工作台显示琥珀色待完善横幅；点「发起铸币申请」→ 铸币弹窗被阻断、完善弹窗打开（toast 提示原因）。✅ 已验证
2. 弹窗必填校验：只填名称提交 → 报错；统一社会信用代码格式错误（<18 位或含非法字符）→ 红框提示。✅ 已验证（18 位合法值通过）
3. 三项齐全提交 → localStorage 写入 + toast 成功（企业名/编码/证照名）→ 横幅变绿（企业信息已完善 + 查看企业信息）。✅ 已验证
4. 已完善后「发起铸币申请」正常打开铸币弹窗；「查看企业信息」打开回填弹窗（可更新）。✅ 已验证
5. 质押池未完善：发起质押被拦截、完善弹窗打开；本页内完善后放行。✅ 已验证
6. 销毁页未完善：销毁代币被拦截；完善后放行。✅ 已验证
7. mandatory 弹窗未提交成功前点遮罩/Esc 不可关闭；提交成功后自动关闭。✅ 已验证

## 五、PRD 同步说明

- `public/prd/warehouse-tokenization-prd.md`：V4.2 版本记录（完整拦截清单与数据层说明）；5.3.1 发行方工作台页面结构新增「企业信息完善前置」条目。
- 嵌入式 PRD（prd-docs.ts）流程图节点不涉及本次拦截（企业信息为前置校验非状态机节点），无需改动。
