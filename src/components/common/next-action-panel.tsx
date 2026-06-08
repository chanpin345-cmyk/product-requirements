'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface NextActionItem {
  title: string;
  description: string;
  href: string;
  label?: string;
  priority?: 'high' | 'medium' | 'low' | 'done';
  meta?: string;
  icon?: LucideIcon;
}

const priorityStyle = {
  high: {
    label: '高优先级',
    chip: 'bg-rose-100 text-rose-700',
    dot: 'bg-rose-500',
    icon: AlertTriangle,
  },
  medium: {
    label: '处理中',
    chip: 'bg-amber-100 text-amber-700',
    dot: 'bg-amber-500',
    icon: Clock,
  },
  low: {
    label: '待处理',
    chip: 'bg-blue-100 text-blue-700',
    dot: 'bg-blue-500',
    icon: Clock,
  },
  done: {
    label: '已就绪',
    chip: 'bg-emerald-100 text-emerald-700',
    dot: 'bg-emerald-500',
    icon: CheckCircle2,
  },
};

interface NextActionPanelProps {
  title?: string;
  description?: string;
  actions: NextActionItem[];
  className?: string;
  titleBadge?: ReactNode;
}

export function NextActionPanel({
  title = '下一步待办',
  description = '按业务优先级聚合当前角色最需要处理的事项',
  actions,
  className,
  titleBadge,
}: NextActionPanelProps) {
  return (
    <Card className={cn('border shadow-sm', className)}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base">{title}</CardTitle>
              {titleBadge}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{description}</p>
          </div>
          <Badge variant="outline" className="shrink-0">{actions.length} 项</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {actions.map((action) => {
          const priority = action.priority ?? 'low';
          const config = priorityStyle[priority];
          const StatusIcon = action.icon ?? config.icon;

          return (
            <Link key={`${action.title}-${action.href}`} href={action.href} className="block">
              <div className="group flex items-center gap-3 rounded-lg border bg-background p-3 transition-colors hover:bg-muted/50">
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <span className={cn('absolute right-1 top-1 h-2 w-2 rounded-full', config.dot)} />
                  <StatusIcon className="h-4 w-4 text-foreground/70" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-foreground">{action.title}</p>
                    <Badge className={cn('h-5 px-1.5 text-[10px]', config.chip)}>
                      {action.label ?? config.label}
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{action.description}</p>
                  {action.meta && <p className="mt-1 text-[11px] text-muted-foreground/80">{action.meta}</p>}
                </div>
                <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0">
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Button>
              </div>
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
