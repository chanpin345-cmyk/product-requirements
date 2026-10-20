# 2026-10-20 · feat · 企业信息增加联系邮箱 + 邮箱验证码验证（V9.20）

## 变更概要

商户（发行方）完善企业信息由三项扩为四项：企业名称 / 企业编码 / 企业证照 / **联系邮箱（新增，需邮箱验证码验证后归档）**。验证码错误或过期时提交被拦截。

## 文件清单

| 文件 | 变更 |
| --- | --- |
| src/lib/warehouse-issuer-profile.ts | schema +contactEmail；hasWarehouseIssuerProfile 扩四项；新增 requestIssuerEmailCode / validateIssuerEmailCode（独立 key starrysea_warehouse_issuer_email_verifications，10 分钟有效） |
| src/components/issuer/warehouse-issuer-profile-dialog.tsx | 企业编码下方新增联系邮箱 + 验证码字段（发送/回显/校验）；提交校验链补邮箱与验证码；描述文案「三项→四项」 |
| public/prd/warehouse-tokenization-prd.md | 5.3 前置校验扩四项 + 修订记录 V9.20 |

## 测试要点（浏览器实测通过）

- [x] 清企业信息存档 → 质押池点「仓单质押借款」→ 完善弹窗弹出且含联系邮箱 + 验证码字段（「四项企业信息」文案）。
- [x] 发送验证码 → 演示回显绿框。
- [x] 错误验证码 999999 提交 → toast「邮箱验证码不正确，请重新输入或重新获取」，弹窗不关闭。
- [x] 正确验证码 → 保存成功（contactEmail=finance@dehui-trade.com 落档）→ 守卫放行 → 质押向导正常打开。
- [x] lint 与基线一致；tsc 无新错误。
