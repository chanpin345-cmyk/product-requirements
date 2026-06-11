'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  PRIORITY_CLASS,
  ROLE_LABELS,
  ROLE_TASKS,
  TASK_ICONS,
  type RwaActor,
} from '@/lib/rwa-ops-data';
import { ArrowRight } from 'lucide-react';

const priorityLabel = {
  high: '高优先级',
  medium: '中优先级',
  low: '低优先级',
};

export function RoleTaskCenter({
  role,
  title,
  titleBadge,
  transformHref,
}: {
  role?: RwaActor;
  title?: string;
  titleBadge?: ReactNode;
  transformHref?: (href: string) => string;
}) {
  const tasks = role ? ROLE_TASKS.filter((task) => task.role === role) : ROLE_TASKS;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>{title || (role ? `${ROLE_LABELS[role]}待办任务中心` : '四端待办任务中心')}</CardTitle>
          {titleBadge}
        </div>
        <CardDescription>把待审核、待补正、待签署、待查看的事项聚合到当前角色首页。</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 lg:grid-cols-2">
          {tasks.map((task) => {
            const Icon = TASK_ICONS[task.role];
            return (
              <div key={task.id} className="rounded-lg border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-gray-900">{task.title}</p>
                        {task.count ? <Badge className="bg-red-100 text-red-700">{task.count}</Badge> : null}
                      </div>
                      <p className="mt-1 text-sm leading-6 text-gray-600">{task.description}</p>
                      {task.relatedAsset && <p className="mt-1 text-xs text-gray-500">关联资产：{task.relatedAsset}</p>}
                    </div>
                  </div>
                  <Badge className={PRIORITY_CLASS[task.priority]}>{priorityLabel[task.priority]}</Badge>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <Badge variant="outline">{ROLE_LABELS[task.role]} · {task.status}</Badge>
                  <Button asChild variant="ghost" size="sm" className="text-indigo-700">
                    <Link href={transformHref ? transformHref(task.href) : task.href}>
                      处理
                      <ArrowRight className="ml-1 h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
