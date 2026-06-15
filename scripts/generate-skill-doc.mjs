import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  HeadingLevel, AlignmentType, WidthType, BorderStyle, ShadingType
} from 'docx';
import * as fs from 'fs';

const skills = [
  { trigger: '自动路由（rwa-platform-iteration 触发）', name: 'rwa-platform-iteration', scene: '所有与新需求/迭代相关的投喂', note: '主技能，自动路由到子技能' },
  { trigger: '自动路由', name: 'codegraph', scene: '需要理解代码结构、追踪调用链', note: '先查后改' },
  { trigger: '自动路由', name: 'explore', scene: '需要摸清代码架构、找功能在哪', note: '先查后改' },
  { trigger: '自动路由', name: 'frontend-design', scene: '涉及新 UI、页面布局、视觉定调', note: '设计先行' },
  { trigger: '自动路由', name: 'ui-design-system', scene: '涉及组件复用、shadcn/Radix 规范', note: '设计先行' },
  { trigger: '自动路由', name: 'creative-aesthetics', scene: '布局模板化、需要打破 AI 感', note: '设计先行' },
  { trigger: '自动路由', name: 'awwwards-landing', scene: '涉及落地页、品牌展示页', note: '设计先行' },
  { trigger: '自动路由', name: 'css-animation-creator', scene: '涉及动效、过渡、滚动交互', note: '设计先行' },
  { trigger: '自动路由', name: 'brand-guidelines', scene: '涉及品牌色彩、排版规范', note: '设计先行' },
  { trigger: '自动路由', name: 'canvas-design', scene: '需要海报/封面/示意图', note: '按需触发' },
  { trigger: '自动路由', name: 'theme-factory', scene: '需要主题切换、暗色/浅色模式', note: '按需触发' },
  { trigger: '自动路由', name: 'web-artifacts-builder', scene: '构建复杂前端原型', note: '按需触发' },
  { trigger: '自动路由', name: 'debugger', scene: '遇到报错、白屏、逻辑异常', note: '先修后审' },
  { trigger: '自动路由', name: 'dependency-expert', scene: '依赖冲突、版本升级', note: '按需触发' },
  { trigger: '自动路由', name: 'test-engineer', scene: '需要测试、验收质量', note: '实现后触发' },
  { trigger: '自动路由', name: 'code-review', scene: '改完代码后审查质量', note: '改完后触发' },
  { trigger: '自动路由', name: 'simplify', scene: '代码需要简化、抽公共逻辑', note: '审查后触发' },
  { trigger: '自动执行', name: 'codegraph-sync-after-requirement', scene: 'git commit 后自动同步索引', note: 'post-commit hook' },
];

const doc = new Document({
  title: 'RWA 平台 Skill 自动调用指令清单',
  description: 'Claude Code 技能自动触发规则总表',
  styles: {
    default: {
      document: { run: { font: 'Microsoft YaHei', size: 22 } },
    },
  },
  sections: [{
    properties: {},
    children: [
      new Paragraph({
        text: 'RWA 资产发行平台 — Skill 自动调用指令清单',
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER,
        spacing: { after: 200 },
      }),
      new Paragraph({
        text: '生成日期：2026/06/15',
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 },
      }),
      new Paragraph({
        text: '一、触发机制说明',
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 400, after: 200 },
      }),
      new Paragraph({
        spacing: { after: 200 },
        children: [
          new TextRun({
            text: '当用户投喂新需求时，rwa-platform-iteration 作为主技能自动激活，根据需求场景自动路由到对应子技能。新加入 .claude/skills/ 目录的技能根据 description 自动匹配场景，无需手动注册。',
          }),
        ],
      }),
      new Paragraph({
        spacing: { after: 200 },
        children: [
          new TextRun({ text: '触发顺序：', bold: true }),
          new TextRun({ text: '先理解（codegraph/explore）→ 再设计（frontend-design/ui-design-system/creative-aesthetics 等）→ 后实现 → 再审查（code-review/simplify）→ 最后同步（codegraph sync）' }),
        ],
      }),
      new Paragraph({
        text: '二、技能清单',
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 400, after: 200 },
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: ['触发方式', '技能名称', '触发场景', '执行顺序'].map(h =>
              new TableCell({
                shading: { type: ShadingType.SOLID, color: '1F2937' },
                children: [new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: h, bold: true, color: 'FFFFFF', font: 'Microsoft YaHei', size: 20 })],
                })],
              })
            ),
          }),
          ...skills.map(s =>
            new TableRow({
              children: [s.trigger, s.name, s.scene, s.note].map(cellText =>
                new TableCell({
                  children: [new Paragraph({
                    children: [new TextRun({ text: cellText, font: 'Microsoft YaHei', size: 18 })],
                  })],
                })
              ),
            })
          ),
        ],
      }),
      new Paragraph({
        text: '三、新技能自动集成规则',
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 400, after: 200 },
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '1. ', bold: true }),
          new TextRun({ text: '新技能放入 .claude/skills/ 目录后，系统自动扫描 name 和 description 字段。' }),
        ],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '2. ', bold: true }),
          new TextRun({ text: '根据 description 自动判断适用场景，无需手动更新路由表。' }),
        ],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '3. ', bold: true }),
          new TextRun({ text: '用户投递需求时自动匹配并激活，多个技能按先理解→再设计→后实现→再审查的顺序执行。' }),
        ],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '4. ', bold: true }),
          new TextRun({ text: '代码修改完成后，git post-commit hook 自动执行 codegraph sync，保持索引最新。' }),
        ],
      }),
      new Paragraph({
        text: '四、自动化保障',
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 400, after: 200 },
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '• Git Hook：', bold: true }),
          new TextRun({ text: 'post-commit 自动跑 codegraph sync（后台异步，不阻塞提交）' }),
        ],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '• Skill 规则兜底：', bold: true }),
          new TextRun({ text: 'codegraph-sync-after-requirement 在每次交付前检查同步' }),
        ],
      }),
      new Paragraph({
        spacing: { after: 100 },
        children: [
          new TextRun({ text: '• 技能自动路由：', bold: true }),
          new TextRun({ text: 'rwa-platform-iteration 根据需求场景自动调度所有子技能' }),
        ],
      }),
    ],
  }],
});

const outPath = '/Users/意智海/claude code项目/RWA资产发行系统projects_claude code/public/RWA_Skill自动调用指令清单.docx';
const buffer = await Packer.toBuffer(doc);
fs.writeFileSync(outPath, buffer);
console.log('文档生成成功:', outPath);