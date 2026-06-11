import { Fragment } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowRight, ExternalLink } from 'lucide-react';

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
                流程图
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
            <MobileDiagram diagram={diagram} accent={accent} />
            <DesktopDiagram diagram={diagram} accent={accent} />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
