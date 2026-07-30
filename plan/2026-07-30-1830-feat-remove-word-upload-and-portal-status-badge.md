# 去除 Word 文档上传说明 & 投资者门户状态标签

- **提交日期**: 2026-07-30
- **类型**: feat / chore
- **范围**: 全门户上传功能、投资者门户产品详情页

## 一、需求背景

1. 四个门户中所有上传文件功能的说明内容需去掉对 Word 文档（.doc/.docx）的支持描述。
2. 投资者门户-产品详情页顶部展示的"已上线投资者门户"状态标签需移除。

## 二、变更清单

### 2.1 去除 Word 文档上传说明（影响所有门户）

| 文件 | 变更内容 |
| --- | --- |
| `src/lib/intermediary-upload-rules.ts` | 中介机构上传格式常量 `PDF、DOC、DOCX、XLSX` → `PDF、XLSX`；签章上传格式 `PDF、DOC、DOCX` → `PDF` |
| `src/components/common/enterprise-material-upload-card.tsx` | 企业资料上传卡片 accept 属性去掉 `.doc,.docx`；说明文字去掉"Word" |
| `src/app/issuer/intermediaries/profile/page.tsx` | 中介机构资质文件上传说明文字和 accept 属性去掉 Word |
| `src/app/issuer/reports/page.tsx` | 发行人报告上传描述和 acceptLabel 去掉 Word/DOCX |
| `src/app/issuer/assets/[id]/reports/page.tsx` | 资产报告上传 accept 属性和说明文字去掉 DOC、DOCX |
| `src/app/issuer/assets/[id]/page.tsx` | 服务机构协议上传 accept 属性去掉 `.doc,.docx` |
| `src/app/issuer/assets/[id]/edit/page.tsx` | 资产编辑页两处文档上传 accept 属性去掉 `.doc,.docx` |

### 2.2 投资者门户状态标签移除

| 文件 | 变更内容 |
| --- | --- |
| `src/app/investor/assets/[id]/page.tsx` | 删除产品详情页顶部"已上线投资者门户"Badge 标签（第 986 行） |

## 三、影响范围

- **投资者门户**: 产品详情页不再显示工作流状态 Badge；该门户无其他 Word 上传说明。
- **发行方门户**: 资产编辑、资产详情、资产报告、发行人报告、中介机构资料页的上传说明均不再包含 Word。
- **中介机构门户**: 通过共享常量 `INTERMEDIARY_UPLOAD_ACCEPTED_FORMATS` / `INTERMEDIARY_SIGNATURE_UPLOAD_ACCEPTED_FORMATS` 自动生效，涉及文件管理、电子签章、工作台等上传场景。
- **管理后台**: 经搜索确认无 Word 上传说明，无需修改。

## 四、验证

- TypeScript 类型检查通过（`npx tsc --noEmit` exit code 0）。
- ESLint 无新增错误（现有错误均为预先存在的未使用变量）。
- 全局搜索确认 `支持.*Word`、`PDF.*Word`、`DOC、DOCX`、`.doc,` 等 Word 上传说明已全部清除。

## 五、备注

- `publicWorkflowLabel` 数据字段保留在类型定义与数据赋值中，仅移除 UI 展示，不影响数据结构完整性。
- `src/components/common/material-preview-dialog.tsx` 中 `if (['doc', 'docx'].includes(ext)) return 'Word 文档';` 为预览组件的文件类型显示标签（非上传说明），予以保留以兼容历史已上传的 Word 文件预览。
