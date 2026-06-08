import { ArrowRight, GitBranch, Route, Workflow } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { PrdDocMeta } from '@/lib/prd-docs';

interface DiagramNode {
  id: string;
  label: string;
  kind: 'default' | 'decision' | 'terminal';
}

interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

type DiagramKind = 'flowchart' | 'state';

interface ParsedDiagram {
  kind: DiagramKind;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

interface BranchEdgeItem {
  edge: DiagramEdge;
  target: DiagramNode | undefined;
  returnsToMainline: boolean;
}

interface BranchGroup {
  source: DiagramNode;
  edges: BranchEdgeItem[];
}

const toneStyles: Record<PrdDocMeta['accent'], {
  card: string;
  badge: string;
  step: string;
  chip: string;
  line: string;
  board: string;
  boardMuted: string;
  branch: string;
}> = {
  slate: {
    card: 'border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)]',
    badge: 'border-slate-200 bg-slate-100 text-slate-700',
    step: 'border-slate-200 bg-white text-slate-900',
    chip: 'border-slate-200 bg-slate-50 text-slate-700',
    line: 'text-slate-400',
    board: 'border-slate-200 bg-white/90',
    boardMuted: 'bg-slate-50 text-slate-600',
    branch: 'border-slate-200 bg-slate-50/80',
  },
  blue: {
    card: 'border-blue-200 bg-[linear-gradient(180deg,#ffffff_0%,#eff6ff_100%)]',
    badge: 'border-blue-200 bg-blue-100 text-blue-700',
    step: 'border-blue-200 bg-white text-blue-900',
    chip: 'border-blue-200 bg-blue-50 text-blue-700',
    line: 'text-blue-400',
    board: 'border-blue-200 bg-white/90',
    boardMuted: 'bg-blue-50 text-blue-700',
    branch: 'border-blue-200 bg-blue-50/80',
  },
  indigo: {
    card: 'border-indigo-200 bg-[linear-gradient(180deg,#ffffff_0%,#eef2ff_100%)]',
    badge: 'border-indigo-200 bg-indigo-100 text-indigo-700',
    step: 'border-indigo-200 bg-white text-indigo-900',
    chip: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    line: 'text-indigo-400',
    board: 'border-indigo-200 bg-white/90',
    boardMuted: 'bg-indigo-50 text-indigo-700',
    branch: 'border-indigo-200 bg-indigo-50/80',
  },
  amber: {
    card: 'border-amber-200 bg-[linear-gradient(180deg,#ffffff_0%,#fffbeb_100%)]',
    badge: 'border-amber-200 bg-amber-100 text-amber-700',
    step: 'border-amber-200 bg-white text-amber-900',
    chip: 'border-amber-200 bg-amber-50 text-amber-700',
    line: 'text-amber-400',
    board: 'border-amber-200 bg-white/90',
    boardMuted: 'bg-amber-50 text-amber-700',
    branch: 'border-amber-200 bg-amber-50/80',
  },
  emerald: {
    card: 'border-emerald-200 bg-[linear-gradient(180deg,#ffffff_0%,#ecfdf5_100%)]',
    badge: 'border-emerald-200 bg-emerald-100 text-emerald-700',
    step: 'border-emerald-200 bg-white text-emerald-900',
    chip: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    line: 'text-emerald-400',
    board: 'border-emerald-200 bg-white/90',
    boardMuted: 'bg-emerald-50 text-emerald-700',
    branch: 'border-emerald-200 bg-emerald-50/80',
  },
};

function normalizeLabel(raw: string) {
  return raw.replace(/^["']|["']$/g, '').trim();
}

function parseNodeExpression(raw: string): DiagramNode {
  const value = raw.trim();
  const compact = value.replace(/\s+/g, '');

  if (compact === '[*]') {
    return {
      id: '[*]',
      label: '开始 / 结束',
      kind: 'terminal',
    };
  }

  const match = value.match(/^([A-Za-z0-9_*.-]+)(?:\["(.+)"\]|\["([^"]+)"\]|\["([^"]*)"\]|\[(.+)\]|\{(.+)\}|\((.+)\))?$/);
  if (match) {
    const label = normalizeLabel(
      match[2] || match[3] || match[4] || match[5] || match[6] || match[7] || match[1],
    );
    return {
      id: match[1],
      label,
      kind: match[6] ? 'decision' : 'default',
    };
  }

  return {
    id: value,
    label: normalizeLabel(value),
    kind: 'default',
  };
}

function pushNode(nodeMap: Map<string, DiagramNode>, raw: string) {
  const node = parseNodeExpression(raw);
  if (!nodeMap.has(node.id)) {
    nodeMap.set(node.id, node);
  }
  return node;
}

function parseFlowchart(lines: string[]): ParsedDiagram {
  const nodeMap = new Map<string, DiagramNode>();
  const edges: DiagramEdge[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('flowchart')) {
      continue;
    }

    const edgeMatch = line.match(/^(.*?)\s*-->(?:\|(.*?)\|)?\s*(.*)$/);
    if (!edgeMatch) {
      continue;
    }

    const fromNode = pushNode(nodeMap, edgeMatch[1]);
    const toNode = pushNode(nodeMap, edgeMatch[3]);

    edges.push({
      from: fromNode.id,
      to: toNode.id,
      label: edgeMatch[2]?.trim(),
    });
  }

  return {
    kind: 'flowchart',
    nodes: Array.from(nodeMap.values()),
    edges,
  };
}

function parseStateDiagram(lines: string[]): ParsedDiagram {
  const nodeMap = new Map<string, DiagramNode>();
  const edges: DiagramEdge[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('stateDiagram-v2')) {
      continue;
    }

    const edgeMatch = line.match(/^(.*?)\s*-->\s*(.*)$/);
    if (!edgeMatch) {
      continue;
    }

    const fromNode = pushNode(nodeMap, edgeMatch[1]);
    const [targetPart, ...labelParts] = edgeMatch[2].split(':');
    const toNode = pushNode(nodeMap, targetPart);

    edges.push({
      from: fromNode.id,
      to: toNode.id,
      label: labelParts.join(':').trim() || undefined,
    });
  }

  return {
    kind: 'state',
    nodes: Array.from(nodeMap.values()),
    edges,
  };
}

function parseDiagram(source: string): ParsedDiagram | null {
  const lines = source.split(/\r?\n/);
  const firstLine = lines.find((line) => line.trim());
  if (!firstLine) {
    return null;
  }

  if (firstLine.trim().startsWith('flowchart')) {
    return parseFlowchart(lines);
  }

  if (firstLine.trim().startsWith('stateDiagram-v2')) {
    return parseStateDiagram(lines);
  }

  return null;
}

function buildPrimaryPath(diagram: ParsedDiagram) {
  const orderedIds: string[] = [];
  for (const edge of diagram.edges) {
    if (!orderedIds.includes(edge.from)) {
      orderedIds.push(edge.from);
    }
    if (!orderedIds.includes(edge.to)) {
      orderedIds.push(edge.to);
    }
  }

  return orderedIds
    .map((id) => diagram.nodes.find((node) => node.id === id))
    .filter((node): node is DiagramNode => Boolean(node));
}

function buildNodeMap(diagram: ParsedDiagram) {
  return new Map(diagram.nodes.map((node) => [node.id, node]));
}

function buildPrimaryEdgeKeys(primaryPath: DiagramNode[]) {
  const keys = new Set<string>();
  for (let index = 0; index < primaryPath.length - 1; index += 1) {
    keys.add(`${primaryPath[index].id}=>${primaryPath[index + 1].id}`);
  }
  return keys;
}

function getEdgeKey(edge: DiagramEdge) {
  return `${edge.from}=>${edge.to}`;
}

function getDecisionTone(label?: string) {
  const value = label?.trim();
  if (!value) {
    return 'border-slate-200 bg-slate-50 text-slate-600';
  }

  if (['是', '通过', '允许', '可进入', '审核通过'].some((keyword) => value.includes(keyword))) {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }

  if (['否', '驳回', '退回', '拒绝', '补正'].some((keyword) => value.includes(keyword))) {
    return 'border-rose-200 bg-rose-50 text-rose-700';
  }

  return 'border-slate-200 bg-slate-50 text-slate-700';
}

function getBranchGroups(diagram: ParsedDiagram, primaryPath: DiagramNode[]) {
  const primaryIds = new Set(primaryPath.map((node) => node.id));
  const primaryEdgeKeys = buildPrimaryEdgeKeys(primaryPath);

  return primaryPath
    .map((node) => {
      const edges = diagram.edges.filter(
        (edge) => edge.from === node.id && !primaryEdgeKeys.has(getEdgeKey(edge)),
      );

      if (edges.length === 0) {
        return null;
      }

      const group: BranchGroup = {
        source: node,
        edges: edges.map((edge) => ({
          edge,
          target: diagram.nodes.find((item) => item.id === edge.to),
          returnsToMainline: primaryIds.has(edge.to),
        })),
      };

      return group;
    })
    .filter(
      (group): group is BranchGroup => Boolean(group),
    );
}

function FlowNodeCard({
  node,
  index,
  accent,
  compact = false,
}: {
  node: DiagramNode;
  index: number;
  accent: PrdDocMeta['accent'];
  compact?: boolean;
}) {
  const tone = toneStyles[accent];
  const isDecision = node.kind === 'decision';
  const isTerminal = node.kind === 'terminal';

  return (
    <div
      className={cn(
        'min-w-0 flex-1 rounded-2xl border shadow-sm',
        compact ? 'p-3' : 'p-4',
        tone.step,
        isDecision && 'ring-1 ring-inset ring-current/10',
        isTerminal && 'bg-slate-900 text-white',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span
          className={cn(
            'inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold',
            isTerminal ? 'bg-white/15 text-white' : 'bg-slate-900 text-white',
          )}
        >
          {String(index).padStart(2, '0')}
        </span>
        {isDecision ? (
          <Badge variant="outline" className={tone.chip}>
            判断节点
          </Badge>
        ) : null}
      </div>
      <p className={cn(compact ? 'mt-2 text-sm font-semibold leading-5' : 'mt-3 text-sm font-semibold leading-6', isTerminal ? 'text-white' : 'text-slate-900')}>
        {node.label}
      </p>
    </div>
  );
}

function BranchGroupCard({
  source,
  edges,
  accent,
}: {
  source: DiagramNode;
  edges: BranchEdgeItem[];
  accent: PrdDocMeta['accent'];
}) {
  const tone = toneStyles[accent];

  return (
    <div className={cn('rounded-2xl border p-4 shadow-sm', tone.branch)}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className={tone.chip}>
          分支来源
        </Badge>
        <p className="text-sm font-semibold text-slate-900">{source.label}</p>
      </div>
      <div className="mt-4 space-y-3">
        {edges.map(({ edge, target, returnsToMainline }, index) => (
          <div
            key={`${edge.from}-${edge.to}-${index}`}
            className="rounded-2xl border border-white/80 bg-white px-4 py-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              {edge.label ? (
                <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-700">
                  {edge.label}
                </Badge>
              ) : (
                <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-500">
                  默认流转
                </Badge>
              )}
              <ArrowRight className={cn('h-4 w-4', tone.line)} />
              <span className="text-sm font-medium text-slate-900">
                {target?.label || edge.to}
              </span>
              <Badge
                variant="outline"
                className={cn(
                  'ml-auto',
                  returnsToMainline
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-slate-50 text-slate-600',
                )}
              >
                {returnsToMainline ? '回到主线' : '分支节点'}
              </Badge>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DiagramBoard({
  diagram,
  primaryPath,
  accent,
}: {
  diagram: ParsedDiagram;
  primaryPath: DiagramNode[];
  accent: PrdDocMeta['accent'];
}) {
  const tone = toneStyles[accent];
  const primaryEdgeKeys = buildPrimaryEdgeKeys(primaryPath);
  const nodeMap = buildNodeMap(diagram);

  return (
    <div className={cn('rounded-[28px] border p-4 md:p-5', tone.board)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <Workflow className="h-4 w-4" />
          流程画布
        </div>
        <div className={cn('rounded-full px-3 py-1 text-xs font-medium', tone.boardMuted)}>
          {diagram.kind === 'state' ? '状态主轴 + 状态跳转' : '主干流程 + 条件分支'}
        </div>
      </div>

      <div className="space-y-4 md:hidden">
        {primaryPath.map((node, index) => {
          const branchEdges = diagram.edges.filter(
            (edge) => edge.from === node.id && !primaryEdgeKeys.has(getEdgeKey(edge)),
          );

          return (
            <div key={`${node.id}-${index}`} className="space-y-3">
              <FlowNodeCard node={node} index={index + 1} accent={accent} />
              {branchEdges.length > 0 ? (
                <div className="ml-4 rounded-2xl border border-dashed border-slate-200 bg-white/80 p-3">
                  <div className="mb-2 text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
                    分支
                  </div>
                  <div className="space-y-2">
                    {branchEdges.map((edge, branchIndex) => (
                      <div key={`${edge.from}-${edge.to}-${branchIndex}`} className="flex items-center gap-2 text-sm text-slate-700">
                        {edge.label ? (
                          <Badge variant="outline" className={getDecisionTone(edge.label)}>
                            {edge.label}
                          </Badge>
                        ) : null}
                        <ArrowRight className={cn('h-4 w-4', tone.line)} />
                        <span>{nodeMap.get(edge.to)?.label || edge.to}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
              {index < primaryPath.length - 1 ? (
                <div className="flex justify-center">
                  <ArrowRight className={cn('h-4 w-4 rotate-90', tone.line)} />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-3">
        {primaryPath.map((node, index) => {
          const branchEdges = diagram.edges.filter(
            (edge) => edge.from === node.id && !primaryEdgeKeys.has(getEdgeKey(edge)),
          );
          const nextNode = primaryPath[index + 1];

          return (
            <div key={`${node.id}-${index}`} className="rounded-3xl border border-slate-200/70 bg-white/70 p-3">
              <FlowNodeCard node={node} index={index + 1} accent={accent} compact />
              {nextNode ? (
                <div className="mt-3 flex items-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-600">
                  <ArrowRight className={cn('h-3.5 w-3.5', tone.line)} />
                  <span>下一步：{nextNode.label}</span>
                </div>
              ) : (
                <div className="mt-3 rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-700">
                  流程完成
                </div>
              )}
              {branchEdges.length > 0 ? (
                <div className="relative ml-8 mt-3 space-y-2 border-l border-dashed border-slate-300 pl-4">
                  {branchEdges.map((edge, branchIndex) => (
                    <div
                      key={`${edge.from}-${edge.to}-${branchIndex}`}
                      className="rounded-2xl border border-white/80 bg-white px-3 py-2 shadow-sm"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        {edge.label ? (
                          <Badge variant="outline" className={getDecisionTone(edge.label)}>
                            {edge.label}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-slate-200 bg-slate-50 text-slate-500">
                            默认
                          </Badge>
                        )}
                        <ArrowRight className={cn('h-3.5 w-3.5', tone.line)} />
                        <span className="font-medium text-slate-900">
                          {nodeMap.get(edge.to)?.label || edge.to}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PrdMermaidDiagram({
  source,
  accent,
}: {
  source: string;
  accent: PrdDocMeta['accent'];
}) {
  const diagram = parseDiagram(source);
  const tone = toneStyles[accent];

  if (!diagram) {
    return (
      <pre className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-950 p-4 text-xs leading-6 text-slate-100">
        <code>{source}</code>
      </pre>
    );
  }

  const primaryPath = buildPrimaryPath(diagram);
  const branchGroups = getBranchGroups(diagram, primaryPath);

  return (
    <Card className={cn('rounded-3xl border shadow-sm', tone.card)}>
      <CardHeader className="gap-3 border-b border-slate-200/70 pb-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className={tone.badge}>
            {diagram.kind === 'state' ? '状态图' : '流程图'}
          </Badge>
          <CardTitle className="text-lg text-slate-900">
            {diagram.kind === 'state' ? '状态流转图' : '流程节点图'}
          </CardTitle>
        </div>
        <CardDescription className="text-sm leading-6 text-slate-600">
          当前章节已按真实流程图样式展示，下面同时保留主干链路、关键分支和完整流转关系。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        <DiagramBoard diagram={diagram} primaryPath={primaryPath} accent={accent} />

        {branchGroups.length > 0 ? (
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-slate-700">
              <GitBranch className="h-4 w-4" />
              关键分支
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              {branchGroups.map((group) => (
                <BranchGroupCard
                  key={group.source.id}
                  source={group.source}
                  edges={group.edges}
                  accent={accent}
                />
              ))}
            </div>
          </div>
        ) : null}

        <div>
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-slate-700">
            {diagram.kind === 'state' ? <Route className="h-4 w-4" /> : <GitBranch className="h-4 w-4" />}
            {diagram.kind === 'state' ? '状态流转关系' : '分支与流转关系'}
          </div>
          <div className="space-y-3">
            {diagram.edges.map((edge, index) => {
              const fromNode = diagram.nodes.find((node) => node.id === edge.from);
              const toNode = diagram.nodes.find((node) => node.id === edge.to);

              return (
                <div
                  key={`${edge.from}-${edge.to}-${index}`}
                  className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3"
                >
                  <Badge variant="outline" className={tone.chip}>
                    {fromNode?.label || edge.from}
                  </Badge>
                  <ArrowRight className={cn('h-4 w-4', tone.line)} />
                  {edge.label ? (
                    <Badge variant="outline" className={getDecisionTone(edge.label)}>
                      {edge.label}
                    </Badge>
                  ) : null}
                  <Badge variant="outline" className={tone.chip}>
                    {toNode?.label || edge.to}
                  </Badge>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
