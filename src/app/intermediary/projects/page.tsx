'use client';

import Link from 'next/link';
import { ClipboardList, FolderOpen } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';

export default function IntermediaryProjectsDeprecatedPage() {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900">项目协作已并入任务中心</h1>
          <PhaseGoalBadge>一期</PhaseGoalBadge>
        </div>
        <p className="mt-1 text-gray-500">
          中介机构门户不再单独保留“项目协作”页面。项目任务处理进入任务中心，项目文件与归档资料进入资料中心。
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">新的工作入口</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <Button asChild className="h-auto justify-start gap-3 p-4">
            <Link href="/intermediary/workbench">
              <ClipboardList className="h-5 w-5" />
              <span className="text-left">
                <span className="block font-semibold">任务中心</span>
                <span className="text-xs opacity-80">查看待处理任务、任务详情和提交状态</span>
              </span>
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-auto justify-start gap-3 p-4">
            <Link href="/intermediary/files">
              <FolderOpen className="h-5 w-5" />
              <span className="text-left">
                <span className="block font-semibold">资料中心</span>
                <span className="text-xs text-muted-foreground">查看草稿、已提交、审核中和已归档资料</span>
              </span>
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
