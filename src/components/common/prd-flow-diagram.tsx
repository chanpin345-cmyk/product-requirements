import { Fragment } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowRight, ExternalLink, GitBranch, Repeat } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { PrdDocMeta, PrdFlowDiagram } from '@/lib/prd-docs';

const toneStyles: Record<PrdDocMeta['accent'], {
  card: string;
  badge: string;
  step: string;
  arrow: string;
  chip: string;
}> = {
  slate: {
    card: 'border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_100%)]',
    badge: 'border-slate-200 bg-slate-100 text-slate-700',
    step: 'bg-slate-900 text-white',
    arrow: 'text-slate-400',
    chip: 'border-slate-200 bg-white text-slate-600',
  },
  blue: {
    card: 'border-blue-200 bg-[linear-gradient(180deg,#ffffff_0%,#eff6ff_100%)]',
    badge: 'border-blue-200 bg-blue-100 text-blue-700',
    step: 'bg-blue-600 text-white',
    arrow: 'text-blue-400',
    chip: 'border-blue-200 bg-white text-blue-700',
  },
  indigo: {
    card: 'border-indigo-200 bg-[linear-gradient(180deg,#ffffff_0%,#eef2ff_100%)]',
    badge: 'border-indigo-200 bg-indigo-100 text-indigo-700',
    step: 'bg-indigo-600 text-white',
    arrow: 'text-indigo-400',
    chip: 'border-indigo-200 bg-white text-indigo-700',
  },
  amber: {
    card: 'border-amber-200 bg-[linear-gradient(180deg,#ffffff_0%,#fffbeb_100%)]',
    badge: 'border-amber-200 bg-amber-100 text-amber-700',
    step: 'bg-amber-500 text-white',
    arrow: 'text-amber-400',
    chip: 'border-amber-200 bg-white text-amber-700',
  },
  emerald: {
    card: 'border-emerald-200 bg-[linear-gradient(180deg,#ffffff_0%,#ecfdf5_100%)]',
    badge: 'border-emerald-200 bg-emerald-100 text-emerald-700',
    step: 'bg-emerald-600 text-white',
    arrow: 'text-emerald-400',
    chip: 'border-emerald-200 bg-white text-emerald-700',
  },
};

function chunkNodes<T>(items: T[], size: number) {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

function FlowNodeCard({
  index,
  title,
  owner,
  detail,
  prototypeHref,
  accent,
}: {
  index: number;
  title: string;
  owner?: string;
  detail?: string;
  prototypeHref?: string;
  accent: PrdDocMeta['accent'];
}) {
  const tone = toneStyles[accent];

  return (
    <div className={cn('min-w-0 flex-1 rounded-2xl border p-4 shadow-sm', tone.card)}>
      <div className="flex items-start justify-between gap-3">
        <span className={cn('inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold', tone.step)}>
          {String(index).padStart(2, '0')}
        </span>
        {owner ? (
          <Badge variant="outline" className={tone.chip}>
            {owner}
          </Badge>
        ) : null}
      </div>
      <h4 className="mt-4 text-sm font-semibold text-slate-900">{title}</h4>
      {detail ? <p className="mt-2 text-sm leading-6 text-slate-600">{detail}</p> : null}
      {prototypeHref ? (
        <div className="mt-4">
          <Link href={prototypeHref}>
            <Button variant="outline" size="sm" className="h-8 gap-1 rounded-full bg-white text-xs">
              查看原型
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function DesktopDiagram({
  diagram,
  accent,
}: {
  diagram: PrdFlowDiagram;
  accent: PrdDocMeta['accent'];
}) {
  const rows = chunkNodes(diagram.nodes, 4);
  const tone = toneStyles[accent];

  return (
    <div className="hidden md:block">
      {rows.map((row, rowIndex) => (
        <Fragment key={`${diagram.title}-row-${rowIndex}`}>
          <div className="flex items-stretch gap-3">
            {row.map((node, nodeIndex) => {
              const globalIndex = rowIndex * 4 + nodeIndex + 1;
              const isLastNodeInRow = nodeIndex === row.length - 1;

              return (
                <Fragment key={`${diagram.title}-${node.title}-${globalIndex}`}>
                  <FlowNodeCard
                    index={globalIndex}
                    title={node.title}
                    owner={node.owner}
                    detail={node.detail}
                    prototypeHref={node.prototypeHref}
                    accent={accent}
                  />
                  {!isLastNodeInRow ? (
                    <div className="flex items-center justify-center px-1">
                      <ArrowRight className={cn('h-5 w-5', tone.arrow)} />
                    </div>
                  ) : null}
                </Fragment>
              );
            })}
          </div>
          {rowIndex < rows.length - 1 ? (
            <div className="flex justify-center py-3">
              <ArrowDown className={cn('h-5 w-5', tone.arrow)} />
            </div>
          ) : null}
        </Fragment>
      ))}
    </div>
  );
}

function MobileDiagram({
  diagram,
  accent,
}: {
  diagram: PrdFlowDiagram;
  accent: PrdDocMeta['accent'];
}) {
  const tone = toneStyles[accent];

  return (
    <div className="space-y-3 md:hidden">
      {diagram.nodes.map((node, index) => (
        <Fragment key={`${diagram.title}-mobile-${node.title}-${index + 1}`}>
          <FlowNodeCard
            index={index + 1}
            title={node.title}
            owner={node.owner}
            detail={node.detail}
            prototypeHref={node.prototypeHref}
            accent={accent}
          />
          {index < diagram.nodes.length - 1 ? (
            <div className="flex justify-center">
              <ArrowDown className={cn('h-5 w-5', tone.arrow)} />
            </div>
          ) : null}
        </Fragment>
      ))}
    </div>
  );
}

export function PrdFlowDiagrams({
  diagrams,
  accent,
}: {
  diagrams: PrdFlowDiagram[];
  accent: PrdDocMeta['accent'];
}) {
  const tone = toneStyles[accent];

  return (
    <div className="space-y-5">
      {diagrams.map((diagram) => (
        <Card key={diagram.title} className={cn('overflow-hidden rounded-3xl border shadow-sm', tone.card)}>
          <CardHeader className="gap-3 border-b border-slate-200/70 pb-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={tone.badge}>
                {diagram.variant === 'swimlane' ? '泳道图' : diagram.variant === 'state-machine' ? '状态机图' : diagram.variant === 'entity-flow' ? '角色框图' : '流程图'}
              </Badge>
              <CardTitle className="text-xl text-slate-900">{diagram.title}</CardTitle>
            </div>
            {diagram.description ? (
              <CardDescription className="text-sm leading-6 text-slate-600">
                {diagram.description}
              </CardDescription>
            ) : null}
          </CardHeader>
          <CardContent className="pt-6">
            {diagram.variant === 'swimlane' ? (
              <SwimlaneDiagram diagram={diagram} accent={accent} />
            ) : diagram.variant === 'state-machine' ? (
              <StateMachineDiagram diagram={diagram} accent={accent} />
            ) : diagram.variant === 'entity-flow' ? (
              <EntityFlowDiagram diagram={diagram} accent={accent} />
            ) : (
              <>
                <MobileDiagram diagram={diagram} accent={accent} />
                <DesktopDiagram diagram={diagram} accent={accent} />
              </>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

/* ============ 实体框图（国内/海外分区 + 五步编号曲线箭头） ============ */

function EntityFlowDiagram({ diagram, accent }: { diagram: PrdFlowDiagram; accent: PrdDocMeta['accent'] }) {
  // 预设五步路径（SVG 坐标系 800×720，preserveAspectRatio=none 拉伸对齐容器）。
  // 框位（SVG 坐标）：商家 x[60,240] y[300,440]；保税仓 x[510,730] y[70,190]；
  // 金融机构 x[510,730] y[300,420]；供货商 x[510,730] y[530,650]——间距充裕，起终点贴框边
  const PATHS = [
    { d: 'M 238 296 C 350 252, 400 214, 470 214', stroke: '#6366f1', width: 3, dash: false, marker: 'ef-arr-indigo' },
    { d: 'M 600 263 L 600 307', stroke: '#475569', width: 2.5, dash: false, marker: 'ef-arr-dark' },
    { d: 'M 470 352 C 380 356, 320 358, 250 352', stroke: '#475569', width: 2.5, dash: true, marker: 'ef-arr-dark' },
    { d: 'M 214 426 C 300 502, 400 506, 470 502', stroke: '#475569', width: 2.5, dash: false, marker: 'ef-arr-dark' },
    { d: 'M 726 498 C 776 462, 776 220, 726 206', stroke: '#475569', width: 2.5, dash: false, marker: 'ef-arr-dark' },
  ];
  const LABELS = [
    { text: '① 质押仓单货物', left: '39%', top: '25.5%', dark: false },
    { text: '② 确认质押', left: '75.5%', top: '40.5%', dark: true },
    { text: '③ 放款', left: '45%', top: '47.5%', dark: true },
    { text: '④ 打款拿货', left: '40%', top: '65%', dark: true },
    { text: '⑤ 发货入仓', left: '96.5%', top: '49%', dark: true },
  ];

  return (
    <div>
      {/* 桌面端 */}
      <div className="hidden md:block max-w-4xl mx-auto">
        <div className="relative min-h-[720px]">
          {/* 布局：左侧商家列 + 右侧海外虚线大区（保税仓/金融机构/供货商竖排，间距充裕） */}
          <div className="grid grid-cols-[1fr_1.2fr] gap-16 items-center min-h-[720px]">
            <div className="flex justify-center">
              <div className="relative">
                <div className="absolute -top-9 left-1/2 -translate-x-1/2">
                  <span className="inline-flex rounded-full border-2 border-slate-300 bg-white px-5 py-1.5 text-sm font-semibold text-slate-600">国内</span>
                </div>
                <div className="rounded-2xl border-2 border-indigo-400 bg-white px-14 py-8 text-center shadow-md">
                  <div className="text-lg font-bold text-slate-900">商家</div>
                  <div className="mt-1 text-xs text-indigo-500">国内</div>
                </div>
              </div>
            </div>
            <div className="relative rounded-2xl border-2 border-dashed border-slate-300 px-10 py-10">
              <div className="absolute -top-5 left-1/2 -translate-x-1/2 bg-white px-4">
                <span className="inline-flex rounded-full border-2 border-slate-300 bg-white px-5 py-1.5 text-sm font-semibold text-slate-600">海外</span>
              </div>
              <div className="flex flex-col items-center gap-14">
                <div className="w-56 rounded-xl border-2 border-slate-700 bg-slate-900 px-8 py-5 text-center shadow-md">
                  <div className="text-lg font-bold text-white">保税仓</div>
                  <div className="mt-0.5 text-xs text-slate-400">海外 · 仓储</div>
                </div>
                <div className="w-56 rounded-xl border-2 border-slate-700 bg-slate-900 px-8 py-5 text-center shadow-md">
                  <div className="text-lg font-bold text-white">金融机构</div>
                  <div className="mt-0.5 text-xs text-slate-400">海外 · 金融</div>
                </div>
                <div className="w-56 rounded-xl border-2 border-slate-700 bg-slate-900 px-8 py-5 text-center shadow-md">
                  <div className="text-lg font-bold text-white">供货商</div>
                  <div className="mt-0.5 text-xs text-slate-400">海外</div>
                </div>
              </div>
            </div>
          </div>

          {/* SVG 覆盖层：五步箭头（800×720 坐标系拉伸对齐容器） */}
          <svg viewBox="0 0 800 720" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" fill="none">
            <defs>
              <marker id="ef-arr-indigo" markerWidth="12" markerHeight="10" refX="10" refY="5" orient="auto">
                <path d="M0,0 L11,5 L0,10 z" fill="#6366f1" />
              </marker>
              <marker id="ef-arr-dark" markerWidth="12" markerHeight="10" refX="10" refY="5" orient="auto">
                <path d="M0,0 L11,5 L0,10 z" fill="#475569" />
              </marker>
            </defs>
            {PATHS.map((p, i) => (
              <path key={i} d={p.d} stroke={p.stroke} strokeWidth={p.width} strokeDasharray={p.dash ? '8 6' : undefined} markerEnd={`url(#${p.marker})`} strokeLinecap="round" />
            ))}
          </svg>

          {/* 步骤标签（胶囊，错位悬浮于连线旁） */}
          <div className="absolute inset-0">
            {LABELS.map((l) => (
              <span
                key={l.text}
                className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium shadow-md ${l.dark ? 'bg-slate-900 text-white' : 'bg-indigo-600 text-white'}`}
                style={{ left: l.left, top: l.top }}
              >
                {l.text}
              </span>
            ))}
          </div>
        </div>

        {/* 图例 */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5"><span className="inline-block h-0.5 w-8 bg-indigo-500" />商家发起</span>
          <span className="inline-flex items-center gap-1.5"><span className="inline-block h-0.5 w-8 bg-slate-500" />资金流转</span>
          <span className="text-slate-400">闭环：① 质押 → ② 确认 → ③ 放款 → ④ 采购订货 → ⑤ 发货入仓 → 新仓单回流再质押</span>
        </div>
      </div>

      {/* 移动端：五步列表 + 角色卡 */}
      <div className="md:hidden space-y-2">
        {(diagram.flows || []).map((f) => (
          <div key={f.label} className="rounded-xl border bg-white p-3 text-sm text-slate-700">
            <b>{f.label}</b>
            <span className="text-slate-400">：{f.from} → {f.to}</span>
          </div>
        ))}
        <div className="grid grid-cols-2 gap-2">
          {diagram.nodes.map((n) => (
            <div key={n.title} className="rounded-xl border bg-slate-50 p-3 text-center">
              <div className="font-bold text-slate-900">{n.title}</div>
              <div className="text-[11px] text-slate-400">{n.detail}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
/* ============ 泳道图（按角色分列，节点竖向流转） ============ */

function SwimlaneDiagram({ diagram, accent }: { diagram: PrdFlowDiagram; accent: PrdDocMeta['accent'] }) {
  const tone = toneStyles[accent];
  const lanes = Array.from(new Set(diagram.nodes.map((n) => n.lane).filter(Boolean))) as string[];

  return (
    <div>
      {/* 桌面端：横向泳道（每角色一列，节点按时间顺序自上而下） */}
      <div className="hidden md:block overflow-x-auto">
        <div className="flex gap-3 min-w-max">
          {lanes.map((lane) => {
            const laneNodes = diagram.nodes.filter((n) => n.lane === lane);
            return (
              <div key={lane} className="flex-1 min-w-56">
                <div className={cn('rounded-t-xl border border-b-0 px-3 py-2 text-xs font-semibold text-center', tone.badge)}>
                  {lane}
                </div>
                <div className={cn('rounded-b-xl border border-dashed p-2.5 space-y-2.5', tone.chip)}>
                  {laneNodes.map((node, i) => (
                    <div key={node.title}>
                      <SwimlaneNodeCard node={node} accent={accent} />
                      {i < laneNodes.length - 1 && (
                        <div className="flex justify-center py-1">
                          <ArrowDown className={cn('h-4 w-4', tone.arrow)} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {/* 移动端：单列顺序（节点带角色标签） */}
      <div className="md:hidden space-y-3">
        {diagram.nodes.map((node, i) => (
          <Fragment key={`${diagram.title}-m-${node.title}-${i}`}>
            <SwimlaneNodeCard node={node} accent={accent} showLane />
            {i < diagram.nodes.length - 1 && (
              <div className="flex justify-center">
                <ArrowDown className={cn('h-5 w-5', tone.arrow)} />
              </div>
            )}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

function SwimlaneNodeCard({
  node,
  accent,
  showLane,
}: {
  node: PrdFlowDiagram['nodes'][number];
  accent: PrdDocMeta['accent'];
  showLane?: boolean;
}) {
  const tone = toneStyles[accent];
  return (
    <div className={cn('rounded-xl border bg-white p-3 shadow-sm', tone.chip)}>
      <div className="flex items-start justify-between gap-2">
        <h4 className="text-sm font-semibold text-slate-900 leading-snug">{node.title}</h4>
        {showLane && node.lane ? (
          <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] text-slate-500">{node.lane}</span>
        ) : null}
      </div>
      {node.detail ? <p className="mt-1.5 text-xs leading-5 text-slate-600">{node.detail}</p> : null}
      {node.prototypeHref ? (
        <Link href={node.prototypeHref} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline">
          查看原型 <ExternalLink className="h-3 w-3" />
        </Link>
      ) : null}
    </div>
  );
}

/* ============ 状态机图（主链横向 + 分支标签） ============ */

function StateMachineDiagram({ diagram, accent }: { diagram: PrdFlowDiagram; accent: PrdDocMeta['accent'] }) {
  const tone = toneStyles[accent];
  const branchToneBorder: Record<string, string> = {
    emerald: 'border-emerald-300 bg-emerald-50 text-emerald-700',
    red: 'border-red-300 bg-red-50 text-red-600',
    amber: 'border-amber-300 bg-amber-50 text-amber-700',
    slate: 'border-slate-300 bg-slate-100 text-slate-600',
  };

  return (
    <div>
      {/* 主链节点横排（每行 4 个自动换行），节点下方挂分支 */}
      <div className="space-y-3">
        {chunkNodes(diagram.nodes, 4).map((row, rowIndex) => (
          <Fragment key={`${diagram.title}-sm-row-${rowIndex}`}>
            <div className="flex items-stretch gap-3">
              {row.map((node, nodeIndex) => {
                const globalIndex = rowIndex * 4 + nodeIndex;
                const isTerminal = node.kind === 'terminal';
                const isFailed = node.kind === 'failed';
                const branches = diagram.branches?.[node.title] || [];
                return (
                  <Fragment key={`${diagram.title}-sm-${node.title}`}>
                    <div className="min-w-0 flex-1">
                      <div className={cn(
                        'rounded-xl border p-3.5 shadow-sm h-full',
                        isTerminal ? 'border-emerald-300 bg-emerald-50' : isFailed ? 'border-red-300 bg-red-50' : tone.card,
                      )}>
                        <div className="flex items-center justify-between gap-2">
                          <span className={cn('inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold', isFailed ? 'bg-red-600 text-white' : isTerminal ? 'bg-emerald-600 text-white' : tone.step)}>
                            {String(globalIndex + 1).padStart(2, '0')}
                          </span>
                          {isTerminal && <span className="text-[10px] font-medium text-emerald-700 border border-emerald-300 rounded-full px-1.5 py-0.5">终态</span>}
                          {isFailed && <span className="text-[10px] font-medium text-red-600 border border-red-300 rounded-full px-1.5 py-0.5">失败态</span>}
                        </div>
                        <h4 className="mt-2.5 text-sm font-semibold text-slate-900 leading-snug">{node.title}</h4>
                        {node.detail ? <p className="mt-1.5 text-xs leading-5 text-slate-600">{node.detail}</p> : null}
                        {node.prototypeHref ? (
                          <Link href={node.prototypeHref} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline">
                            查看原型 <ExternalLink className="h-3 w-3" />
                          </Link>
                        ) : null}
                        {/* 该状态的出分支 */}
                        {branches.length > 0 && (
                          <div className="mt-3 space-y-1.5 border-t border-dashed border-slate-200 pt-2.5">
                            {branches.map((b) => (
                              <div key={b.label} className={cn('rounded-lg border px-2 py-1.5 text-[11px] leading-4', branchToneBorder[b.tone || 'slate'])}>
                                <div className="flex items-center gap-1 font-medium">
                                  <GitBranch className="h-3 w-3 shrink-0" />
                                  {b.label}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1 text-[11px] opacity-90">
                                  <ArrowRight className="h-3 w-3 shrink-0" />
                                  {b.target}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    {nodeIndex < row.length - 1 ? (
                      <div className="flex items-center justify-center px-1">
                        <ArrowRight className={cn('h-5 w-5', tone.arrow)} />
                      </div>
                    ) : null}
                  </Fragment>
                );
              })}
            </div>
            {rowIndex < chunkNodes(diagram.nodes, 4).length - 1 ? (
              <div className="flex justify-center py-1">
                <ArrowDown className={cn('h-5 w-5', tone.arrow)} />
              </div>
            ) : null}
          </Fragment>
        ))}
      </div>
      {/* 图例 */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-500 border-t border-slate-200/70 pt-3">
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> 终态</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-red-500" /> 失败态</span>
        <span className="inline-flex items-center gap-1"><GitBranch className="h-3 w-3" /> 节点下方为该状态的分支流转</span>
        <span className="inline-flex items-center gap-1"><Repeat className="h-3 w-3" /> emerald=回流 / red=失败 / amber=处置</span>
      </div>
    </div>
  );
}
