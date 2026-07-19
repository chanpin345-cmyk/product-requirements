'use client';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Lightbulb } from 'lucide-react';

interface PhaseGoalCalloutProps {
  title?: string;
  description?: string;
  items?: string[];
  className?: string;
}

export function PhaseGoalCallout({
  title = '一期开发目标',
  description,
  items = [],
  className,
}: PhaseGoalCalloutProps) {
  return (
    <div
      className={cn(
        'rounded-lg border border-slate-200 bg-slate-50/80 p-4',
        'shadow-sm ring-1 ring-slate-100/50',
        className,
      )}
    >
      <div className="mb-2 flex items-center gap-2">
        <Lightbulb className="h-4 w-4 text-slate-700" />
        <span className="text-sm font-semibold text-slate-900">{title}</span>
      </div>
      {description && (
        <p className="mb-2 text-xs leading-5 text-slate-700">{description}</p>
      )}
      {items.length > 0 && (
        <ul className="ml-1 space-y-1.5">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-1.5 text-xs text-slate-700">
              <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-slate-500" />
              <span className="leading-5">{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PhaseGoalBadge({
  children = '二期',
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'border-slate-300 bg-slate-100/80 text-[10px] font-medium text-slate-700',
        'shadow-sm',
        className,
      )}
    >
      {children}
    </Badge>
  );
}
