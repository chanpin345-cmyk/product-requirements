import type { PrdDocMeta } from '@/lib/prd-docs';

type FlowDirection = 'LR' | 'TD' | 'RL' | 'BT';
type FlowShape = 'rect' | 'round' | 'diamond' | 'stadium';

interface FlowNode {
  id: string;
  label: string[];
  shape: FlowShape;
}

interface FlowEdge {
  from: string;
  to: string;
  label?: string;
}

interface FlowGraph {
  direction: FlowDirection;
  nodes: FlowNode[];
  edges: FlowEdge[];
}

interface NodeBox {
  id: string;
  label: string[];
  shape: FlowShape;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Palette {
  node: string;
  nodeMuted: string;
  border: string;
  text: string;
  edge: string;
  labelBg: string;
  labelText: string;
}

const palettes: Record<string, Palette> = {
  slate: {
    node: '#f8fafc',
    nodeMuted: '#eef2f7',
    border: '#cbd5e1',
    text: '#0f172a',
    edge: '#94a3b8',
    labelBg: '#ffffff',
    labelText: '#475569',
  },
  blue: {
    node: '#eff6ff',
    nodeMuted: '#dbeafe',
    border: '#93c5fd',
    text: '#1e3a8a',
    edge: '#60a5fa',
    labelBg: '#ffffff',
    labelText: '#1d4ed8',
  },
  indigo: {
    node: '#eef2ff',
    nodeMuted: '#e0e7ff',
    border: '#a5b4fc',
    text: '#312e81',
    edge: '#6366f1',
    labelBg: '#ffffff',
    labelText: '#4338ca',
  },
  amber: {
    node: '#fffbeb',
    nodeMuted: '#fef3c7',
    border: '#fcd34d',
    text: '#78350f',
    edge: '#f59e0b',
    labelBg: '#ffffff',
    labelText: '#b45309',
  },
  emerald: {
    node: '#ecfdf5',
    nodeMuted: '#d1fae5',
    border: '#6ee7b7',
    text: '#064e3b',
    edge: '#10b981',
    labelBg: '#ffffff',
    labelText: '#047857',
  },
  rose: {
    node: '#fff1f2',
    nodeMuted: '#ffe4e6',
    border: '#fda4af',
    text: '#881337',
    edge: '#f43f5e',
    labelBg: '#ffffff',
    labelText: '#be123c',
  },
};

const DEFAULT_PALETTE = palettes.slate;

function paletteFor(accent: string): Palette {
  return palettes[accent] ?? DEFAULT_PALETTE;
}

const CHAR_WIDTH_NARROW = 7.6;
const CHAR_WIDTH_WIDE = 14;
const NODE_MIN_WIDTH = 112;
const NODE_MAX_WIDTH = 240;
const NODE_LINE_HEIGHT = 20;
const LAYER_GAP = 88;
const SIBLING_GAP = 26;
const PADDING = 28;

function charWidth(char: string) {
  return /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/.test(char) ? CHAR_WIDTH_WIDE : CHAR_WIDTH_NARROW;
}

function measureText(text: string) {
  let width = 0;
  for (const char of text) {
    width += charWidth(char);
  }
  return width;
}

function splitLabel(raw: string) {
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseNodeToken(raw: string): FlowNode {
  const value = raw.trim();

  const stadiumMatch = value.match(/^([A-Za-z0-9_]+)\s*\(\s*\[\s*"?(.*?)"?\s*\]\s*\)$/);
  if (stadiumMatch) {
    return { id: stadiumMatch[1], label: splitLabel(stadiumMatch[2] || stadiumMatch[1]), shape: 'stadium' };
  }

  const diamondMatch = value.match(/^([A-Za-z0-9_]+)\s*\{\s*"?(.*?)"?\s*\}$/);
  if (diamondMatch) {
    return { id: diamondMatch[1], label: splitLabel(diamondMatch[2] || diamondMatch[1]), shape: 'diamond' };
  }

  const rectMatch = value.match(/^([A-Za-z0-9_]+)\s*\[\s*"?(.*?)"?\s*\]$/);
  if (rectMatch) {
    return { id: rectMatch[1], label: splitLabel(rectMatch[2] || rectMatch[1]), shape: 'rect' };
  }

  const roundMatch = value.match(/^([A-Za-z0-9_]+)\s*\(\s*"?(.*?)"?\s*\)$/);
  if (roundMatch) {
    return { id: roundMatch[1], label: splitLabel(roundMatch[2] || roundMatch[1]), shape: 'round' };
  }

  return { id: value, label: splitLabel(value), shape: 'rect' };
}

function parseStateToken(raw: string): FlowNode {
  const value = raw.trim().replace(/^["']|["']$/g, '');
  return { id: value, label: splitLabel(value), shape: 'round' };
}

function parseStateGraph(source: string): FlowGraph | null {
  const lines = source.split(/\r?\n/);
  const nodeMap = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];
  let recognized = false;

  const register = (node: FlowNode) => {
    const existing = nodeMap.get(node.id);
    if (!existing) {
      nodeMap.set(node.id, node);
      return nodeMap.get(node.id) as FlowNode;
    }
    return existing;
  };

  const terminal = (id: string, label: string): FlowNode => ({
    id,
    label: [label],
    shape: 'stadium',
  });

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('%%')) {
      continue;
    }

    if (/^stateDiagram(-v2)?\b/i.test(line)) {
      recognized = true;
      continue;
    }

    if (/^(note|classDef|class|style|direction|state)\b/i.test(line)) {
      continue;
    }

    const match = line.match(/^(.+?)\s*-->\s*(.+)$/);
    if (!match) {
      continue;
    }

    const fromRaw = match[1].trim();
    const [toRaw, ...labelParts] = match[2].split(':');
    const label = labelParts.join(':').trim() || undefined;

    const from =
      fromRaw === '[*]' ? register(terminal('__start__', '开始')) : register(parseStateToken(fromRaw));
    const to =
      toRaw.trim() === '[*]' ? register(terminal('__end__', '结束')) : register(parseStateToken(toRaw));

    edges.push({ from: from.id, to: to.id, label });
  }

  if (!recognized && edges.length === 0) {
    return null;
  }

  if (nodeMap.size === 0) {
    return null;
  }

  return {
    direction: 'TD',
    nodes: Array.from(nodeMap.values()),
    edges,
  };
}

export function canRenderFlowGraph(source: string) {
  return parseFlowGraph(source) !== null || parseStateGraph(source) !== null;
}

function parseFlowGraph(source: string): FlowGraph | null {
  const lines = source.split(/\r?\n/);
  const nodeMap = new Map<string, FlowNode>();
  const edges: FlowEdge[] = [];
  let direction: FlowDirection = 'LR';
  let recognized = false;

  const register = (node: FlowNode) => {
    const existing = nodeMap.get(node.id);
    if (!existing) {
      nodeMap.set(node.id, node);
      return nodeMap.get(node.id) as FlowNode;
    }
    if (existing.label.length <= 1 && existing.label[0] === existing.id && node.label.length > 0) {
      existing.label = node.label;
      existing.shape = node.shape;
    }
    return existing;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('%%')) {
      continue;
    }

    const headerMatch = line.match(/^(flowchart|graph)\s+(LR|TD|RL|BT)\b/i);
    if (headerMatch) {
      recognized = true;
      direction = headerMatch[2].toUpperCase() as FlowDirection;
      continue;
    }

    if (line.startsWith('subgraph') || line === 'end' || /^(classDef|class|style|linkStyle|click)\b/.test(line)) {
      continue;
    }

    const labeledMatch = line.match(/^(.+?)\s*--\s+([^-|>]+?)\s*-->\s*(.+)$/);
    if (labeledMatch) {
      const from = register(parseNodeToken(labeledMatch[1]));
      const to = register(parseNodeToken(labeledMatch[3]));
      edges.push({ from: from.id, to: to.id, label: labeledMatch[2].trim() });
      continue;
    }

    const edgeMatch = line.match(/^(.+?)\s*-->\s*(?:\|\s*([^|]*?)\s*\|\s*)?(.+)$/);
    if (edgeMatch) {
      const from = register(parseNodeToken(edgeMatch[1]));
      const to = register(parseNodeToken(edgeMatch[3]));
      edges.push({ from: from.id, to: to.id, label: edgeMatch[2]?.trim() || undefined });
      continue;
    }

    if (/^[A-Za-z0-9_]+\s*[\[\(\{]/.test(line)) {
      register(parseNodeToken(line));
    }
  }

  if (!recognized && edges.length === 0) {
    return null;
  }

  if (nodeMap.size === 0) {
    return null;
  }

  return {
    direction,
    nodes: Array.from(nodeMap.values()),
    edges,
  };
}

function buildLevels(graph: FlowGraph) {
  const order = graph.nodes.map((node) => node.id);
  const levelMap = new Map<string, number>();
  const indegree = new Map<string, number>();

  order.forEach((id) => indegree.set(id, 0));
  graph.edges.forEach((edge) => {
    if (indegree.has(edge.to)) {
      indegree.set(edge.to, (indegree.get(edge.to) ?? 0) + 1);
    }
  });

  const queue = order.filter((id) => (indegree.get(id) ?? 0) === 0);
  queue.forEach((id) => levelMap.set(id, 0));

  let cursor = 0;
  while (cursor < queue.length) {
    const currentId = queue[cursor];
    cursor += 1;
    const currentLevel = levelMap.get(currentId) ?? 0;

    graph.edges
      .filter((edge) => edge.from === currentId)
      .forEach((edge) => {
        const nextLevel = Math.max(levelMap.get(edge.to) ?? 0, currentLevel + 1);
        levelMap.set(edge.to, nextLevel);
        const remaining = (indegree.get(edge.to) ?? 1) - 1;
        indegree.set(edge.to, remaining);
        if (remaining <= 0) {
          queue.push(edge.to);
        }
      });
  }

  graph.nodes.forEach((node) => {
    if (!levelMap.has(node.id)) {
      levelMap.set(node.id, 0);
    }
  });

  return levelMap;
}

function layoutGraph(graph: FlowGraph) {
  const levelMap = buildLevels(graph);
  const horizontal = graph.direction === 'LR' || graph.direction === 'RL';

  const sized = graph.nodes.map((node) => {
    const widest = Math.max(...node.label.map((line) => measureText(line)), NODE_MIN_WIDTH - 36);
    const width = Math.min(NODE_MAX_WIDTH, Math.max(NODE_MIN_WIDTH, widest + 36));
    const height = node.label.length > 1 ? 18 + node.label.length * NODE_LINE_HEIGHT : 46;
    return {
      ...node,
      width: node.shape === 'diamond' ? width + 20 : width,
      height: node.shape === 'diamond' ? height + 8 : height,
      level: levelMap.get(node.id) ?? 0,
    };
  });

  const levelGroups = new Map<number, typeof sized>();
  sized.forEach((node) => {
    const group = levelGroups.get(node.level) ?? [];
    group.push(node);
    levelGroups.set(node.level, group);
  });

  const levelKeys = Array.from(levelGroups.keys()).sort((a, b) => a - b);
  const boxes = new Map<string, NodeBox>();

  if (horizontal) {
    let offsetX = PADDING;
    const layerHeights = levelKeys.map((key) => {
      const group = levelGroups.get(key) as typeof sized;
      return group.reduce((sum, node) => sum + node.height, 0) + (group.length - 1) * SIBLING_GAP;
    });
    const maxLayerHeight = Math.max(...layerHeights, 0);

    levelKeys.forEach((key) => {
      const group = levelGroups.get(key) as typeof sized;
      const layerWidth = Math.max(...group.map((node) => node.width));
      const totalHeight = group.reduce((sum, node) => sum + node.height, 0) + (group.length - 1) * SIBLING_GAP;
      let offsetY = PADDING + Math.max(0, (maxLayerHeight - totalHeight) / 2);

      group.forEach((node) => {
        boxes.set(node.id, {
          id: node.id,
          label: node.label,
          shape: node.shape,
          x: offsetX + (layerWidth - node.width) / 2,
          y: offsetY,
          width: node.width,
          height: node.height,
        });
        offsetY += node.height + SIBLING_GAP;
      });

      offsetX += layerWidth + LAYER_GAP;
    });

    return {
      horizontal,
      boxes,
      width: offsetX - LAYER_GAP + PADDING,
      height: maxLayerHeight + PADDING * 2,
    };
  }

  let offsetY = PADDING;
  const layerWidths = levelKeys.map((key) => {
    const group = levelGroups.get(key) as typeof sized;
    return group.reduce((sum, node) => sum + node.width, 0) + (group.length - 1) * SIBLING_GAP;
  });
  const maxLayerWidth = Math.max(...layerWidths, 0);

  levelKeys.forEach((key) => {
    const group = levelGroups.get(key) as typeof sized;
    const layerHeight = Math.max(...group.map((node) => node.height));
    const totalWidth = group.reduce((sum, node) => sum + node.width, 0) + (group.length - 1) * SIBLING_GAP;
    let offsetX = PADDING + Math.max(0, (maxLayerWidth - totalWidth) / 2);

    group.forEach((node) => {
      boxes.set(node.id, {
        id: node.id,
        label: node.label,
        shape: node.shape,
        x: offsetX,
        y: offsetY + (layerHeight - node.height) / 2,
        width: node.width,
        height: node.height,
      });
      offsetX += node.width + SIBLING_GAP;
    });

    offsetY += layerHeight + LAYER_GAP;
  });

  return {
    horizontal,
    boxes,
    width: maxLayerWidth + PADDING * 2,
    height: offsetY - LAYER_GAP + PADDING,
  };
}

function buildEdgePath(from: NodeBox, to: NodeBox, horizontal: boolean) {
  if (horizontal) {
    const startX = from.x + from.width;
    const startY = from.y + from.height / 2;
    const endX = to.x;
    const endY = to.y + to.height / 2;

    if (endX > startX + 8) {
      const control = Math.max(36, (endX - startX) / 2);
      return {
        path: `M ${startX} ${startY} C ${startX + control} ${startY}, ${endX - control} ${endY}, ${endX} ${endY}`,
        labelX: (startX + endX) / 2,
        labelY: (startY + endY) / 2 - 10,
      };
    }

    const arc = 64;
    return {
      path: `M ${startX} ${startY} C ${startX + arc} ${startY - arc}, ${endX - arc} ${endY - arc}, ${endX} ${endY}`,
      labelX: (startX + endX) / 2,
      labelY: Math.min(startY, endY) - arc / 2,
    };
  }

  const startX = from.x + from.width / 2;
  const startY = from.y + from.height;
  const endX = to.x + to.width / 2;
  const endY = to.y;

  if (endY > startY + 8) {
    const control = Math.max(32, (endY - startY) / 2);
    return {
      path: `M ${startX} ${startY} C ${startX} ${startY + control}, ${endX} ${endY - control}, ${endX} ${endY}`,
      labelX: (startX + endX) / 2 + 6,
      labelY: (startY + endY) / 2,
    };
  }

  const arc = 56;
  return {
    path: `M ${startX} ${startY} C ${startX + arc} ${startY + arc}, ${endX + arc} ${endY - arc}, ${endX} ${endY}`,
    labelX: (startX + endX) / 2 + arc / 2,
    labelY: (startY + endY) / 2,
  };
}

function nodeShape(box: NodeBox) {
  const centerX = box.x + box.width / 2;
  const centerY = box.y + box.height / 2;

  if (box.shape === 'diamond') {
    return (
      <polygon
        points={`${centerX},${box.y} ${box.x + box.width},${centerY} ${centerX},${box.y + box.height} ${box.x},${centerY}`}
      />
    );
  }

  if (box.shape === 'stadium') {
    return (
      <rect
        x={box.x}
        y={box.y}
        width={box.width}
        height={box.height}
        rx={box.height / 2}
        ry={box.height / 2}
      />
    );
  }

  return <rect x={box.x} y={box.y} width={box.width} height={box.height} rx={12} ry={12} />;
}

export function PrdFlowGraph({
  source,
  accent,
}: {
  source: string;
  accent: PrdDocMeta['accent'];
}) {
  const graph = parseFlowGraph(source) ?? parseStateGraph(source);

  if (!graph) {
    return null;
  }

  const palette = paletteFor(accent);
  const layout = layoutGraph(graph);
  const markerId = `prd-flow-arrow-${accent}`;
  const totalLines = graph.nodes.reduce((sum, node) => sum + node.label.length, 0);

  return (
    <div className="my-2 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5">
        <span className="text-xs font-medium text-slate-600">
          逻辑流程图 · {graph.nodes.length} 节点 / {graph.edges.length} 条连线
        </span>
        <span className="text-[11px] text-slate-400">箭头方向即业务流转方向 · 横向可滚动查看完整链路</span>
      </div>
      <div className="overflow-x-auto p-2">
        <svg
          role="img"
          aria-label={`逻辑流程图，共 ${graph.nodes.length} 个节点、${graph.edges.length} 条连线`}
          width={Math.max(layout.width, 320)}
          height={Math.max(layout.height, 120)}
          viewBox={`0 0 ${Math.max(layout.width, 320)} ${Math.max(layout.height, 120)}`}
          className="block h-auto max-w-none"
        >
          <defs>
            <marker
              id={markerId}
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill={palette.edge} />
            </marker>
          </defs>

          {graph.edges.map((edge, index) => {
            const from = layout.boxes.get(edge.from);
            const to = layout.boxes.get(edge.to);
            if (!from || !to) {
              return null;
            }
            const geometry = buildEdgePath(from, to, layout.horizontal);
            const labelWidth = edge.label ? measureText(edge.label) + 12 : 0;

            return (
              <g key={`edge-${edge.from}-${edge.to}-${index}`}>
                <path
                  d={geometry.path}
                  fill="none"
                  stroke={palette.edge}
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  markerEnd={`url(#${markerId})`}
                />
                {edge.label ? (
                  <>
                    <rect
                      x={geometry.labelX - labelWidth / 2}
                      y={geometry.labelY - 9}
                      width={labelWidth}
                      height={18}
                      rx={6}
                      ry={6}
                      fill={palette.labelBg}
                      stroke={palette.border}
                      strokeWidth={0.8}
                      opacity={0.96}
                    />
                    <text
                      x={geometry.labelX}
                      y={geometry.labelY + 4}
                      textAnchor="middle"
                      fontSize={11}
                      fill={palette.labelText}
                    >
                      {edge.label}
                    </text>
                  </>
                ) : null}
              </g>
            );
          })}

          {Array.from(layout.boxes.values()).map((box) => {
            const centerX = box.x + box.width / 2;
            const centerY = box.y + box.height / 2;
            const startY = centerY - ((box.label.length - 1) * NODE_LINE_HEIGHT) / 2 + 4;

            return (
              <g key={`node-${box.id}`}>
                <g fill={box.shape === 'diamond' ? palette.nodeMuted : palette.node} stroke={palette.border} strokeWidth={1.4}>
                  {nodeShape(box)}
                </g>
                <text textAnchor="middle" fontSize={12.5} fontWeight={500} fill={palette.text}>
                  {box.label.map((line, lineIndex) => (
                    <tspan key={`${box.id}-line-${lineIndex}`} x={centerX} y={startY + lineIndex * NODE_LINE_HEIGHT}>
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-2 text-[11px] text-slate-500">
        共 {totalLines} 行节点文案 · 含分支判断与驳回回流路径
      </div>
    </div>
  );
}
