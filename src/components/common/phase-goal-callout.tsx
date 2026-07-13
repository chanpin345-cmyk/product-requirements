'use client';

import { Flag, Target } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface PhaseGoalCalloutProps {
  title?: string;
  description?: string;
  items?: string[];
  className?: string;
}

export function PhaseGoalCallout({
  title = '一期开发目标',
  description = '本阶段聚焦打通 RWA 资产发行、协作审核、RWA 代币化、投资者门户上线与申购闭环。',
  items = [
    '发行方提交 RWA 资产发行申请',
    '中介机构完成协作任务并归档至资料中心',
    '管理后台完成首发审核与上线审核',
    '投资者查看产品并完成申购闭环',
  ],
  className,
}: PhaseGoalCalloutProps) {
  return (
    <div className={cn('rounded-xl border border-sky-200 bg-sky-50/80 px-5 py-4 text-slate-900', className)}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
          <Target className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold">{title}</h3>
            <Badge variant="secondary" className="bg-sky-100 text-sky-700 hover:bg-sky-100">
              <Flag className="mr-1 h-3 w-3" />
              一期闭环
            </Badge>
          </div>
          <p className="text-sm leading-6 text-slate-600">{description}</p>
          <div className="flex flex-wrap gap-2">
            {items.map((item) => (
              <Badge key={item} variant="outline" className="border-sky-200 bg-white/70 text-slate-700">
                {item}
              </Badge>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PhaseGoalBadge({
  children = '一期',
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <Badge variant="secondary" className={cn('shrink-0 bg-sky-100 px-1.5 py-0 text-[10px] text-sky-700 hover:bg-sky-100', className)}>
      {children}
    </Badge>
  );
}
