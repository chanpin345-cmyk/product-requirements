# 2026-10-23 feat 汇银 SCF 后台钱包创建第一优先门槛（V9.49）

## 一、变更概要

汇银 SCF 后台在**创建汇银管理员钱包前禁止一切业务操作**：点击「用户钱包」以外的任何菜单/按钮均被拦截并提醒「请先完成钱包创建」，引导跳转用户钱包；直达/刷新业务页 URL 同样回弹。钱包创建成功后门槛自动解除、全部菜单即时放行。把「创建钱包」确立为汇银开展业务的第一优先项。

## 二、需求详情

> 汇银在后台没有创建钱包之前不能进行任何操作，点击非「用户钱包」外的其他菜单/按钮则提醒用户需先完成钱包创建才能正式开展业务（钱包创建是第一优先项）。

- **判定**：`isWalletActivated('huiyin')`——汇银管理员钱包未激活即 `walletBlocked`。`mounted` 后生效，避免 SSR/hydration 闪烁。
- **菜单点击拦截**：`src/app/scf/layout.tsx` 侧栏每个 `Link` 的 `onClick` 改为 `handleNavClick(item.href)`——`walletBlocked && href !== '/scf/wallet'` 时 `e.preventDefault()`（不导航，避免目标页闪现）+ `toast.warning('请先完成钱包创建', { description: '汇银管理员钱包是开展审批、放款、处置等业务的前提——正在跳转到「用户钱包」' })` + `router.push('/scf/wallet')`。
- **URL 直达/刷新拦截**：`useEffect([walletBlocked, isWalletPage])`——非钱包页且被拦截时 toast + `router.replace('/scf/wallet')`，覆盖直接输入 `/scf/pledges` 等 URL 的场景。
- **第一优先引导**：`walletBlocked` 时「用户钱包」菜单项右侧显示琥珀色「待创建」徽标；`useMpcWalletSignal()` 订阅钱包变更，创建/恢复成功后 `walletBlocked` 转 false，徽标消失、全部菜单放行（无需刷新）。
- **与登录鉴权解耦**：SCF「演示直进（未登录全权限）」是登录层面，本门槛是钱包层面，二者独立——无论是否登录，钱包未创建即不可开展业务。
- **覆盖范围**：`ScfLayout` 的 `nav` 变量桌面侧栏与移动抽屉复用同一份，`children` 内容区在布局内——一处改动覆盖 SCF 全部页面，各业务页零改动。

## 三、文件清单

| 文件 | 变更 | 说明 |
| --- | --- | --- |
| `src/app/scf/layout.tsx` | 修改 | 引入 `isWalletActivated`/`useMpcWalletSignal`/`toast`/`CircleAlert`；`walletBlocked` + `isWalletPage` 判定；`handleNavClick` 菜单拦截；`useEffect` URL 回弹；「用户钱包」待创建徽标 |
| `public/prd/warehouse-tokenization-prd.md` | 修改 | 5.6.1 新增「钱包创建第一优先（V9.49）」规则并厘清与演示直进关系 + 版本历史 V9.49 |

## 四、测试要点

1. **未创建钱包**（`isWalletActivated('huiyin')` = false）：
   - 进 `/scf/wallet` → 「用户钱包」菜单显示「待创建」徽标。
   - 点「质押信息」等非钱包菜单 → toast「请先完成钱包创建…」、停留在/跳转到 `/scf/wallet`（不进业务页）。
   - 直接访问 `/scf/pledges` → 自动回弹 `/scf/wallet`。
2. **创建汇银钱包后**（走激活向导：邮箱码 + 身份验证器 123456 + 口令 + 恢复码「我已保存」+ 下载口令文件）→ 「待创建」徽标消失、点「质押信息」正常进入（无 toast 拦截）。
3. 回归：登录/退出、修改密码、消息通知铃铛、角色（业务/财务）菜单显隐不受影响；商户钱包（merchant）激活态与本门槛无关。
4. `npx tsc --noEmit` 过滤 `scf/layout` 零错误。

## 五、PRD 同步说明

PRD 5.6.1「门户形态与登录」新增「**钱包创建第一优先（V9.49）**」条目：菜单/URL 双拦截 + toast 文案 + 待创建徽标 + 登录鉴权与钱包门槛独立 + 实现位置（`ScfLayout`）；「演示直进兼容」条目补注「不设强制**登录**路由守卫」以区分登录与钱包两层门槛。版本历史新增 V9.49。
