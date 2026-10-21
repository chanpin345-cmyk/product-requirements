# V9.20+ 小调整：企业信息弹窗联系邮箱占位文案精简

## 变更概要

仓单代币化发行方「企业信息」弹窗中，联系邮箱输入框的原占位文案为
`如 finance@company.com（用于业务通知与找回）`。本次去掉括号补充说明，精简为
`如 finance@company.com`，减少弹窗文案噪音，与邮箱验证码输入框的简洁风格保持一致。

## 需求详情

- 用户在预览中选中了企业信息弹窗（WarehouseIssuerProfileDialog）的联系邮箱 Input 元素，
  要求去掉「（用于业务通知与找回）」这段文案。
- 仅修改 placeholder 文本，不涉及任何校验逻辑、状态或交互变化。

## 文件清单

- `src/components/issuer/warehouse-issuer-profile-dialog.tsx`：第 184 行 placeholder
  由「如 finance@company.com（用于业务通知与找回）」改为「如 finance@company.com」。

## 测试要点

- 打开仓单代币化专项 → 发行方「企业信息」弹窗，确认联系邮箱输入框占位文案为
  「如 finance@company.com」，无括号说明。
- 输入邮箱后正常触发「发送验证码」，原有校验逻辑不受影响。

## PRD 同步说明

纯占位文案精简，不改变任何业务规则或流程节点，PRD（`public/prd/`）无需同步更新。
