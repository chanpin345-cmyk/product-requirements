# 2026-11-20 修复：全站页面 SSR 渲染空树导致预览 404/白屏

## 变更概要

- 根因修复：`NAVDataProvider`（src/contexts/nav-data-context.tsx）中 `if (!initialized) return null;` 在 SSR 阶段直接返回 null。`initialized` 由 useEffect 置位，而 useEffect 不在服务端执行，导致 root layout 下整棵应用树服务端渲染输出为空（`<div hidden><!--$--><!--/$--></div>`），所有路由表现为 404 页/骨架屏卡死。修复为移除 SSR 拦截：SSR 时 navData 为空 Map，两个消费方（investor/assets/[id]、issuer/assets/[id]）均已做 null 兜底回落到自身数据，客户端挂载后由既有 effect 从 localStorage/mock 填充。
- 环境治理：发现 Syncthing 正以 sendreceive 模式同步整个 `/Users/意智海` 家目录，Next 构建目录（`private/tmp/.next-rwa-admin/`，位于项目内）被远端机器的旧构建产物回写覆盖（app-paths-manifest.json 只剩 3 条路由、残留 11-03 的 lock.sync-conflict 冲突文件）。已将该目录写入 `/Users/意智海/.stignore`（仅本机生效）并清空重建构建目录。
- 顺带补齐 src/app/layout.tsx 文件末尾换行符（HEAD 版本缺失）。

## 需求详情

用户报告「右侧预览怎么又卡死了」「/issuer/settings 页面打不开」。排查链路：
1. 最初怀疑路由清单被污染——确认 `/private/tmp/.next-rwa-admin` 为空目录、next server 实际写入项目内 `private/tmp/.next-rwa-admin/`（next.config.ts 的 distDir 绝对路径被 Next 当相对路径解析）。
2. 发现构建目录内 Syncthing 冲突文件 + manifest 只剩 3 条路由（/page、/auth/page、/warehouse/page），恰好解释 /auth 时好时坏。
3. 加 .stignore 排除 + 清空重建后，SSR 仍输出空树（HTTP 200 但 body 只有 `<title>`，React 树为未完成 Suspense 边界）。
4. 二分法替换 root layout：极简 layout 渲染正常 → 逐层加回 Provider，锁定第 5 层 `NAVDataProvider` 为挂起点 → 定位 `if (!initialized) return null`。

## 文件清单

- src/contexts/nav-data-context.tsx — 移除 `if (!initialized) return null;`，附原因注释
- src/app/layout.tsx — 仅补行尾换行（排查期间曾临时注释 Script/Provider，已全部还原为完整原版）
- /Users/意智海/.stignore — 新增两条排除（构建目录及子树），不进 git
- private/tmp/.next-rwa-admin/ — 清空重建（git 未跟踪）

## 测试要点

- `npx tsc --noEmit`：92 个基线错误，零新增
- SSR 直测 7 条路由可见文本长度：/warehouse 1152、/issuer/settings 166、/issuer/warehouse 189、/scf/pledges 260、/scf/redemments 273、/investor 196；/wms 为 307 登录重定向（正常）
- 浏览器实测 /warehouse：官网新文案（货物变凭证/去质押借款/产品优势在前/右上角双后台入口）完整渲染
- 首次请求 404→二次 200 属 Next dev 按需编译正常现象，非故障

## PRD 同步说明

本修复为纯技术性问题（SSR 渲染 + 本机同步环境），不涉及业务流程、页面交互、字段或文案口径变化，无需更新 public/prd 下需求文档。

## 附注（重要踩坑记录）

1. next.config.ts 的 `distDir: '/private/tmp/.next-rwa-admin'` 实际被解析为项目内相对路径 `private/tmp/.next-rwa-admin/`——排查缓存/进程问题时看 lsof 才能确定真实构建目录。
2. Syncthing 同步含 node_modules/构建产物的开发目录会造成「改了又坏、清了又脏」的诡异现象，已排除构建目录；项目源码仍在家目录同步范围内（用户既有配置，未擅自改动）。
3. Next.js dev 的 flight payload 中每个页面都含全局 not-found 预取节点（「404: This page could not be found」字样），不能作为页面 404 的判定信号；应以 SSR 可见文本长度判断。
