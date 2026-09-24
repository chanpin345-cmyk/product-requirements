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
  return (
    <div>
      {/* 桌面端 */}
      <div className="hidden md:block max-w-4xl mx-auto">
        <div className="relative min-h-[560px]">
          {/* 布局：左侧商家列 + 右侧海外虚线大区（保税仓/汇银/供货商竖排） */}
          <div className="grid grid-cols-[1fr_1.2fr] gap-16 items-center min-h-[560px]">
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
              <div className="flex flex-col items-center gap-8">
                <div className="w-56 rounded-xl border-2 border-slate-700 bg-slate-900 px-8 py-5 text-center shadow-md">
                  <div className="text-lg font-bold text-white">保税仓</div>
                  <div className="mt-0.5 text-xs text-slate-400">海外 · 仓储</div>
                </div>
                <div className="w-56 rounded-xl border-2 border-slate-700 bg-slate-900 px-8 py-5 text-center shadow-md">
                  <div className="text-lg font-bold text-white">汇银</div>
                  <div className="mt-0.5 text-xs text-slate-400">海外 · 金融</div>
                </div>
                <div className="w-56 rounded-xl border-2 border-slate-700 bg-slate-900 px-8 py-5 text-center shadow-md">
                  <div className="text-lg font-bold text-white">供货商</div>
                  <div className="mt-0.5 text-xs text-slate-400">海外</div>
                </div>
              </div>
            </div>
          </div>

          {/* SVG 覆盖层：五步箭头（曲线沿框边缘走） */}
          <svg viewBox="0 0 800 560" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
            <defs>
              <marker id="ef-arr-indigo" markerWidth="10" markerHeight="8" refX="8" refY="4" orient="auto">
                <path d="M0,0 L9,4 L0,8 z" fill="#6366f1" />
              </marker>
              <marker id="ef-arr-slate" markerWidth="10" markerHeight="8" refX="8" refY="4" orient="auto">
                <path d="M0,0 L9,4 L0,8 z" fill="#94a3b8" />
              </marker>
            </defs>
            {/* ① 商家右上角 → 保税仓左侧（质押） */}
            <path d="M 205 245 C 330 245, 360 105, 505 100" fill="none" stroke="#6366f1" strokeWidth="2.5" markerEnd="url(#ef-arr-indigo)" />
            {/* ② 保税仓底部 → 汇银顶部（确认质押） */}
            <path d="M 645 180 L 645 262" fill="none" stroke="#94a3b8" strokeWidth="2" markerEnd="url(#ef-arr-slate)" />
            {/* ③ 汇银左侧 → 商家右侧（放款，虚线） */}
            <path d="M 505 300 C 420 312, 320 302, 228 290" fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="7 5" markerEnd="url(#ef-arr-slate)" />
            {/* ④ 商家底部 → 供货商左侧（打款拿货） */}
            <path d="M 205 330 C 330 420, 380 488, 505 495" fill="none" stroke="#94a3b8" strokeWidth="2" markerEnd="url(#ef-arr-slate)" />
            {/* ⑤ 供货商右侧 → 保税仓右侧（发货入仓，大弧线绕右侧） */}
            <path d="M 768 480 C 838 420, 838 165, 775 115" fill="none" stroke="#94a3b8" strokeWidth="2" markerEnd="url(#ef-arr-slate)" />
          </svg>

          {/* 步骤标签（胶囊，悬浮于连线上） */}
          <div className="absolute inset-0">
            <span className="absolute left-[27%] top-[24%] rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white shadow-md">① 质押仓单货物</span>
            <span className="absolute left-[50%] top-[28%] rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white shadow-md">② 确认质押</span>
            <span className="absolute left-[30%] top-[50%] -translate-y-1/2 rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white shadow-md">③ 放款</span>
            <span className="absolute left-[36%] top-[74%] rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white shadow-md">④ 打款拿货</span>
            <span className="absolute right-[2%] top-[50%] -translate-y-1/2 rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white shadow-md">⑤ 发货入仓</span>
          </div>
        </div>

        {/* 图例 */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5"><span className="inline-block h-0.5 w-8 bg-indigo-500" />商家发起</span>
          <span className="inline-flex items-center gap-1.5"><span className="inline-block h-0.5 w-8 border-t-2 border-dashed border-slate-400" />资金/货物流转</span>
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
