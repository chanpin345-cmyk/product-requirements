import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { PrdDocMeta, PrdFlowDiagram } from '@/lib/prd-docs';
import { PrdFlowDiagrams } from '@/components/common/prd-flow-diagram';
import { PrdFlowGraph } from '@/components/common/prd-flow-graph';
import { PrdMermaidDiagram } from '@/components/common/prd-mermaid-diagram';
import { buildHeadingTree, slugifyHeading, type HeadingNode } from '@/lib/prd-rendering';

interface PrdDocumentRendererProps {
  markdown: string;
  diagrams: PrdFlowDiagram[];
  accent: PrdDocMeta['accent'];
}

const toneStyles: Record<PrdDocMeta['accent'], {
  section: string;
  sectionBadge: string;
  subsection: string;
}> = {
  slate: {
    section: 'border-slate-200 bg-white',
    sectionBadge: 'border-slate-200 bg-slate-100 text-slate-700',
    subsection: 'border-slate-200 bg-slate-50/60',
  },
  blue: {
    section: 'border-blue-200 bg-white',
    sectionBadge: 'border-blue-200 bg-blue-100 text-blue-700',
    subsection: 'border-blue-200 bg-blue-50/60',
  },
  indigo: {
    section: 'border-indigo-200 bg-white',
    sectionBadge: 'border-indigo-200 bg-indigo-100 text-indigo-700',
    subsection: 'border-indigo-200 bg-indigo-50/60',
  },
  amber: {
    section: 'border-amber-200 bg-white',
    sectionBadge: 'border-amber-200 bg-amber-100 text-amber-700',
    subsection: 'border-amber-200 bg-amber-50/60',
  },
  emerald: {
    section: 'border-emerald-200 bg-white',
    sectionBadge: 'border-emerald-200 bg-emerald-100 text-emerald-700',
    subsection: 'border-emerald-200 bg-emerald-50/60',
  },
};

function renderInline(text: string): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter(Boolean).map((part, index) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={`${part}-${index}`}
          className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[0.92em] text-slate-700"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={`${part}-${index}`} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }

    return <span key={`${part}-${index}`}>{part}</span>;
  });
}

function isTableLine(line: string) {
  const trimmed = line.trim();
  return trimmed.startsWith('|') && trimmed.endsWith('|');
}

function parseTable(lines: string[]) {
  const rows = lines
    .map((line) =>
      line
        .trim()
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim()),
    )
    .filter((cells) => cells.length > 0);

  const [header, ...restRows] = rows;
  const body = restRows.filter(
    (cells) => !cells.every((cell) => /^:?-{3,}:?$/.test(cell)),
  );

  return { header, body };
}

type MarkdownBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'ordered-list'; items: string[] }
  | { type: 'unordered-list'; items: string[] }
  | { type: 'table'; header: string[]; body: string[][] }
  | { type: 'code'; language: string; content: string };

function parseBlocks(lines: string[]): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const current = lines[index].trim();

    if (!current) {
      index += 1;
      continue;
    }

    if (current.startsWith('```')) {
      const language = current.replace(/^```/, '').trim();
      index += 1;
      const codeLines: string[] = [];
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) {
        index += 1;
      }
      blocks.push({ type: 'code', language, content: codeLines.join('\n') });
      continue;
    }

    if (isTableLine(current)) {
      const tableLines: string[] = [];
      while (index < lines.length && isTableLine(lines[index].trim())) {
        tableLines.push(lines[index]);
        index += 1;
      }
      const { header, body } = parseTable(tableLines);
      blocks.push({ type: 'table', header, body });
      continue;
    }

    if (/^\d+\.\s+/.test(current)) {
      const items: string[] = [];
      while (index < lines.length && /^\d+\.\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^\d+\.\s+/, ''));
        index += 1;
      }
      blocks.push({ type: 'ordered-list', items });
      continue;
    }

    if (/^-\s+/.test(current)) {
      const items: string[] = [];
      while (index < lines.length && /^-\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^-\s+/, ''));
        index += 1;
      }
      blocks.push({ type: 'unordered-list', items });
      continue;
    }

    const paragraphLines: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() &&
      !isTableLine(lines[index].trim()) &&
      !/^\d+\.\s+/.test(lines[index].trim()) &&
      !/^-\s+/.test(lines[index].trim())
    ) {
      paragraphLines.push(lines[index].trim());
      index += 1;
    }

    blocks.push({ type: 'paragraph', text: paragraphLines.join(' ') });
  }

  return blocks;
}

function renderBlocks(lines: string[], accent: PrdDocMeta['accent']) {
  const blocks = parseBlocks(lines);

  return blocks.map((block, blockIndex) => {
    if (block.type === 'paragraph') {
      return (
        <p key={`paragraph-${blockIndex}`} className="text-sm leading-7 text-slate-700">
          {renderInline(block.text)}
        </p>
      );
    }

    if (block.type === 'ordered-list') {
      return (
        <ol key={`ordered-${blockIndex}`} className="space-y-2 pl-5 text-sm leading-7 text-slate-700">
          {block.items.map((item, itemIndex) => (
            <li key={`ordered-item-${blockIndex}-${itemIndex}`} className="list-decimal">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
    }

    if (block.type === 'unordered-list') {
      return (
        <ul key={`unordered-${blockIndex}`} className="space-y-2 pl-5 text-sm leading-7 text-slate-700">
          {block.items.map((item, itemIndex) => (
            <li key={`unordered-item-${blockIndex}-${itemIndex}`} className="list-disc">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
    }

    if (block.type === 'code') {
      if (block.language === 'mermaid') {
        const firstLine = block.content
          .split(/\r?\n/)
          .map((line) => line.trim())
          .find(Boolean) ?? '';
        const useConnectionGraph = /^(flowchart|graph)\s+(LR|TD|RL|BT)\b/i.test(firstLine);

        if (useConnectionGraph) {
          return (
            <PrdFlowGraph
              key={`code-${blockIndex}`}
              source={block.content}
              accent={accent}
            />
          );
        }

        return (
          <PrdMermaidDiagram
            key={`code-${blockIndex}`}
            source={block.content}
            accent={accent}
          />
        );
      }

      return (
        <pre
          key={`code-${blockIndex}`}
          className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-950 p-4 text-xs leading-6 text-slate-100"
        >
          <code>{block.content}</code>
        </pre>
      );
    }

    return (
      <div key={`table-${blockIndex}`} className="overflow-hidden rounded-2xl border border-slate-200">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                {block.header.map((cell, cellIndex) => (
                  <th
                    key={`table-header-${blockIndex}-${cellIndex}`}
                    className="px-4 py-3 text-left font-semibold text-slate-900"
                  >
                    {renderInline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {block.body.map((row, rowIndex) => (
                <tr key={`table-row-${blockIndex}-${rowIndex}`}>
                  {row.map((cell, cellIndex) => (
                    <td
                      key={`table-cell-${blockIndex}-${rowIndex}-${cellIndex}`}
                      className="px-4 py-3 align-top text-slate-700"
                    >
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  });
}

function renderNodeWithDiagrams(
  node: HeadingNode,
  accent: PrdDocMeta['accent'],
  diagrams: PrdFlowDiagram[],
): ReactNode {
  const tone = toneStyles[accent];
  const isJourneySection = node.title.includes('3.2 核心用户旅程');
  const anchorId = slugifyHeading(node.title);
  const isDetailedFlowSection = node.title.includes('十二、功能详细说明与流程图');

  if (node.level === 2) {
    return (
      <Card key={node.title} id={anchorId} className={cn('scroll-mt-28 rounded-3xl border shadow-sm', tone.section)}>
        <CardHeader className="gap-3 border-b border-slate-200/70 pb-5">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="outline" className={tone.sectionBadge}>
              章节
            </Badge>
            <CardTitle className="text-2xl text-slate-900">{node.title}</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
          {isDetailedFlowSection && node.children.length > 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="mb-3 flex items-center gap-2">
                <Badge variant="outline" className={tone.sectionBadge}>
                  流程索引
                </Badge>
                <p className="text-sm font-medium text-slate-800">第十二章快速跳转</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {node.children.map((child) => (
                  <a
                    key={child.title}
                    href={`#${slugifyHeading(child.title)}`}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900"
                  >
                    {child.title}
                  </a>
                ))}
              </div>
            </div>
          ) : null}
          {node.content.some((line) => line.trim()) ? renderBlocks(node.content, accent) : null}
          {node.children.map((child) => renderNodeWithDiagrams(child, accent, diagrams))}
        </CardContent>
      </Card>
    );
  }

  return (
    <div
      key={node.title}
      id={anchorId}
      className={cn(
        'scroll-mt-28 rounded-2xl border p-5 shadow-sm',
        isJourneySection ? 'border-transparent bg-transparent p-0 shadow-none' : tone.subsection,
      )}
    >
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-slate-900">{node.title}</h3>
      </div>
      {isJourneySection ? (
        <div className="space-y-4">
          {node.content.some((line) => line.trim()) ? renderBlocks(node.content, accent) : null}
          <PrdFlowDiagrams diagrams={diagrams} accent={accent} />
        </div>
      ) : (
        <div className="space-y-4">
          {node.content.some((line) => line.trim()) ? renderBlocks(node.content, accent) : null}
          {node.children.map((child) => renderNodeWithDiagrams(child, accent, diagrams))}
        </div>
      )}
    </div>
  );
}

export function PrdDocumentRenderer({
  markdown,
  diagrams,
  accent,
}: PrdDocumentRendererProps) {
  const root = buildHeadingTree(markdown);
  const leadLines = root.content.filter((line) => line.trim());

  return (
    <div className="space-y-6">
      {leadLines.length > 0 ? (
        <Card className="rounded-3xl border border-slate-200 bg-white shadow-sm">
          <CardContent className="space-y-3 pt-6">
            {renderBlocks(leadLines, accent)}
          </CardContent>
        </Card>
      ) : null}
      {root.children.map((node) => renderNodeWithDiagrams(node, accent, diagrams))}
    </div>
  );
}
