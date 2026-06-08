'use client';

import type { ReactNode } from 'react';
import { CheckCircle2, Circle, Clock, LucideIcon, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface LifecycleStep {
  title: string;
  description: string;
  status: 'done' | 'current' | 'pending' | 'blocked';
  meta?: string;
  icon?: LucideIcon;
}

const stepStyle = {
  done: {
    label: '已完成',
    line: 'bg-emerald-200',
    chip: 'bg-emerald-100 text-emerald-700',
    marker: 'bg-emerald-600 text-white',
    icon: CheckCircle2,
  },
  current: {
    label: '当前',
    line: 'bg-blue-200',
    chip: 'bg-blue-100 text-blue-700',
    marker: 'bg-blue-600 text-white',
    icon: Clock,
  },
  pending: {
    label: '待处理',
    line: 'bg-border',
    chip: 'bg-muted text-muted-foreground',
    marker: 'bg-muted text-muted-foreground',
    icon: Circle,
  },
  blocked: {
    label: '阻塞',
    line: 'bg-rose-200',
    chip: 'bg-rose-100 text-rose-700',
    marker: 'bg-rose-600 text-white',
    icon: XCircle,
  },
};

interface LifecycleTimelineProps {
  title?: string;
  description?: string;
  steps: LifecycleStep[];
  className?: string;
  titleBadge?: ReactNode;
}

export function LifecycleTimeline({
  title = '业务生命周期',
  description = '把跨门户流程压缩为可追踪的状态链路',
  steps,
  className,
  titleBadge,
}: LifecycleTimelineProps) {
  return (
    <Card className={cn('border shadow-sm', className)}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              <span>{title}</span>
              {titleBadge}
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">{description}</p>
          </div>
          <Badge variant="outline" className="shrink-0">可追踪</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {steps.map((step, index) => {
            const config = stepStyle[step.status];
            const Icon = step.icon ?? config.icon;

            return (
              <div key={`${step.title}-${index}`} className="relative rounded-lg border bg-background p-3">
                {index < steps.length - 1 && (
                  <div className={cn('absolute left-7 top-10 hidden h-px w-[calc(100%-1rem)] xl:block', config.line)} />
                )}
                <div className="relative flex items-start gap-3">
                  <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full', config.marker)}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">{step.title}</p>
                      <Badge className={cn('h-5 px-1.5 text-[10px]', config.chip)}>{config.label}</Badge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{step.description}</p>
                    {step.meta && <p className="mt-2 text-[11px] text-muted-foreground/80">{step.meta}</p>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
