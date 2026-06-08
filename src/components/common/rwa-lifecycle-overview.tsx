'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  LIFECYCLE_ICONS,
  LIFECYCLE_STEPS,
  ROLE_LABELS,
  STATUS_CLASS,
  STATUS_ICONS,
  STATUS_LABELS,
  type LifecycleStep,
} from '@/lib/rwa-ops-data';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

function StepCard({ step, index }: { step: LifecycleStep; index: number }) {
  const ActorIcon = LIFECYCLE_ICONS[step.owner];
  const StatusIcon = STATUS_ICONS[step.status];

  return (
    <div className="relative">
      <div className="rounded-lg border bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
              step.status === 'done' ? 'bg-emerald-50 text-emerald-700' :
              step.status === 'active' ? 'bg-blue-50 text-blue-700' :
              step.status === 'blocked' ? 'bg-red-50 text-red-700' :
              'bg-amber-50 text-amber-700'
            )}>
              <ActorIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-gray-900">{index + 1}. {step.title}</p>
                <Badge variant="outline">{ROLE_LABELS[step.owner]}</Badge>
              </div>
              <p className="mt-1 text-xs text-gray-500">{step.date}</p>
            </div>
          </div>
          <Badge className={STATUS_CLASS[step.status]}>
            <StatusIcon className="mr-1 h-3 w-3" />
            {STATUS_LABELS[step.status]}
          </Badge>
        </div>
        <p className="mt-3 text-sm leading-6 text-gray-600">{step.description}</p>
        <div className="mt-3 flex flex-wrap gap-1">
          {step.evidence.map((item) => (
            <Badge key={item} className="bg-slate-100 text-slate-700">{item}</Badge>
          ))}
        </div>
        <Button asChild variant="ghost" size="sm" className="mt-3 px-0 text-indigo-700 hover:bg-transparent">
          <Link href={step.href}>
            查看对应页面
            <ArrowRight className="ml-1 h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

export function RwaLifecycleOverview({ compact = false }: { compact?: boolean }) {
  const steps = compact ? LIFECYCLE_STEPS.slice(0, 5) : LIFECYCLE_STEPS;

  return (
    <Card>
      <CardHeader>
        <CardTitle>RWA 项目全流程总览</CardTitle>
        <CardDescription>
          从项目方注册、资产申请、参与方上传、管理审核，到投资者认购、分红与持仓追踪。
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className={cn('grid gap-3', compact ? 'lg:grid-cols-5' : 'lg:grid-cols-7')}>
          {steps.map((step, index) => (
            <StepCard key={step.id} step={step} index={index} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
