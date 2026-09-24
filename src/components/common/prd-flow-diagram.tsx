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

/* ============ 实体框图（2×2 角色框 + 跨角色资金/货流流转） ============ */

function EntityFlowDiagram({ diagram, accent }: { diagram: PrdFlowDiagram; accent: PrdDocMeta['accent'] }) {
  const tone = toneStyles[accent];
  const lanes = Array.from(new Set(diagram.nodes.map((n) => n.lane).filter(Boolean))) as string[];
  const getEntity = (lane: string) => diagram.nodes.find((n) => n.lane === lane);

  // 布局矩阵：商家（左上）↔ 汇银（右上）↔ 供货商（右下）↔ 保税仓（左下）
  const LAYOUT: string[][] = [
    ['国内 · 商家', '海外 · 汇银'],
    ['海外 · 保税仓', '海外 · 供货商'],
  ];

  // 流转边定义（与 2×2 布局对应）：上=商家↔汇银、右=汇银→供货商、下=保税仓↔供货商、左=保税仓→商家
  const EDGES = diagram.flows || [];
  const findFlow = (from: string, to: string) => EDGES.find((f) => f.from === from && f.to === to);

  const FlowLabel = ({ flow, reverse = false, dir }: { flow: { label: string; kind?: 'money' | 'goods' } | undefined; reverse?: boolean; dir: 'row' | 'col' }) => {
    if (!flow) return null;
    const isMoney = flow.kind !== 'goods';
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full border bg-white px-2 py-0.5 text-[10px] font-medium shadow-sm',
          isMoney ? 'border-emerald-300 text-emerald-700' : 'border-amber-300 text-amber-700',
          dir === 'row' ? '' : 'whitespace-nowrap',
        )}
      >
        {reverse && <span aria-hidden>{dir === 'row' ? '←' : '↑'}</span>}
        {flow.label}
        {!reverse && <span aria-hidden>{dir === 'row' ? '→' : '↓'}</span>}
        <span aria-hidden>{isMoney ? '💰' : '📦'}</span>
      </span>
    );
  };

  const ArrowLine = ({ dir, dashed }: { dir: 'right' | 'left' | 'down' | 'up'; dashed?: boolean }) => (
    <span
      aria-hidden
      className={cn(
        'relative flex items-center justify-center',
        dir === 'right' || dir === 'left' ? 'h-px w-full' : 'w-px h-full',
        dashed ? 'bg-amber-300' : 'bg-emerald-300',
      )}
    >
      <span
        className={cn(
          'absolute h-2 w-2',
          dashed ? 'border-amber-500' : 'border-emerald-600',
          dir === 'right' && 'right-0 border-t-2 border-r-2 rotate-45',
          dir === 'left' && 'left-0 border-t-2 border-l-2 -rotate-45',
          dir === 'down' && 'bottom-0 border-r-2 border-b-2 -rotate-45',
          dir === 'up' && 'top-0 border-r-2 border-t-2 rotate-45',
        )}
      />
    </span>
  );

  const renderEntity = (lane: string) => {
    const entity = getEntity(lane);
    if (!entity) return null;
    const actions = diagram.nodes.filter((n) => n.lane === lane && n.title !== entity.title);
    return (
      <div className={cn('rounded-2xl border-2 border-dashed p-4', tone.chip)}>
        <div className={cn('inline-flex rounded-lg px-3 py-1 text-xs font-semibold', tone.badge)}>{lane}</div>
        <h4 className="mt-2 text-sm font-semibold text-slate-900">{entity.title}</h4>
        {entity.detail ? <p className="mt-1.5 text-xs leading-5 text-slate-600">{entity.detail}</p> : null}
        {actions.length > 0 && (
          <div className="mt-3 space-y-1.5">
            {actions.map((n) => (
              <div key={n.title} className="rounded-lg border bg-white px-2.5 py-1.5 text-xs text-slate-700">
                {n.title}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      {/* 桌面端：3×3 网格——四角角色框，中列/中行专放箭头，框与箭头严格对齐 */}
      <div className="hidden md:block max-w-4xl mx-auto">
        <div className="grid grid-cols-[1fr_auto_1fr] gap-x-4 gap-y-4 items-stretch">
          {/* 行 1 */}
          <div>{renderEntity('国内 · 商家')}</div>
          {/* 商家 ⇄ 汇银 水平箭头（居中于两框之间） */}
          <div className="flex flex-col items-center justify-center gap-2 min-w-36">
            <div className="flex flex-col items-center w-full gap-1">
              <FlowLabel flow={findFlow('国内 · 商家', '海外 · 汇银')} dir="row" />
              <div className="w-full"><ArrowLine dir="right" /></div>
            </div>
            <div className="flex flex-col items-center w-full gap-1">
              <div className="w-full"><ArrowLine dir="left" dashed /></div>
              <FlowLabel flow={findFlow('海外 · 汇银', '国内 · 商家')} dir="row" reverse />
            </div>
          </div>
          <div>{renderEntity('海外 · 汇银')}</div>

          {/* 行 2（中行）：左=保税仓→商家 纵向箭头；右=商家→供货商 + 供货商→保税仓 纵向箭头 */}
          <div className="flex flex-col items-center justify-center gap-2 py-2">
            <div className="h-10"><ArrowLine dir="up" dashed /></div>
            <FlowLabel flow={findFlow('海外 · 保税仓', '国内 · 商家')} dir="col" reverse />
          </div>
          <div aria-hidden className="w-px" />
          <div className="flex flex-col items-center justify-center gap-2 py-2">
            <div className="h-10"><ArrowLine dir="down" /></div>
            <FlowLabel flow={findFlow('国内 · 商家', '海外 · 供货商')} dir="col" />
            <div className="h-10"><ArrowLine dir="up" dashed /></div>
            <FlowLabel flow={findFlow('海外 · 供货商', '海外 · 保税仓')} dir="col" />
          </div>

          {/* 行 3 */}
          <div>{renderEntity('海外 · 保税仓')}</div>
          {/* 保税仓 ⇄ 供货商 水平箭头 */}
          <div className="flex flex-col items-center justify-center gap-2 min-w-36">
            <div className="flex flex-col items-center w-full gap-1">
              <FlowLabel flow={findFlow('海外 · 供货商', '海外 · 保税仓')} dir="row" />
              <div className="w-full"><ArrowLine dir="left" dashed /></div>
            </div>
          </div>
          <div>{renderEntity('海外 · 供货商')}</div>
        </div>

        {/* 图例 */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-1.5 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5"><span aria-hidden>💰</span><b className="text-emerald-700 font-medium">资金流</b>（绿色实线）</span>
          <span className="inline-flex items-center gap-1.5"><span aria-hidden>📦</span><b className="text-amber-700 font-medium">货流</b>（琥珀虚线）</span>
          <span className="text-slate-400">闭环：质押融资 → 放款采购 → 发货入仓 → 仓单回流再质押</span>
        </div>
      </div>
      {/* 移动端：顺序角色卡 + 流转列表 */}
      <div className="md:hidden space-y-3">
        {lanes.map((lane) => (
          <Fragment key={`m-${lane}`}>{renderEntity(lane)}</Fragment>
        ))}
        <div className="rounded-xl border bg-white p-4 text-xs text-slate-600 space-y-1.5">
          <div className="flex items-start gap-2"><span aria-hidden>💰</span><span><b className="text-emerald-700">资金流</b>：商家 → 汇银（质押）→ 汇银 → 商家（放款）→ 商家 → 供货商（打款订货）</span></div>
          <div className="flex items-start gap-2"><span aria-hidden>📦</span><span><b className="text-amber-700">货流</b>：供货商 → 保税仓（发货入仓）→ 保税仓 → 商家（仓单/货权凭证）→ 再质押循环</span></div>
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
