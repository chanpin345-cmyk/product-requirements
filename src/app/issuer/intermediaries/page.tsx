'use client';

import Link from 'next/link';
import { ArrowLeft, ClipboardList, Landmark } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PhaseGoalBadge } from '@/components/common/phase-goal-callout';

export default function IssuerIntermediariesPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">中介协作职责已迁移</h1>
            <PhaseGoalBadge>一期</PhaseGoalBadge>
          </div>
          <p className="mt-1 text-gray-500">
            发行方门户不再负责给中介机构指派运营任务。发行方只负责资产发行申请、服务机构清单提交和资料补正。
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/issuer/assets">
            <ArrowLeft className="mr-2 h-4 w-4" />
            返回资产管理
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Landmark className="h-5 w-5 text-emerald-600" />
            由持牌券商任务中心负责
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-gray-600">
          <p>
            持牌券商对其负责的 RWA 项目进行运营管理，在中介机构门户的任务中心中向律师事务所、会计审计机构、技术审计机构、基金秘书等服务机构发布任务。
          </p>
          <div className="rounded-lg border bg-gray-50 p-4">
            <p className="font-medium text-gray-900">当前职责划分</p>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div>
                <p className="text-xs font-semibold text-gray-500">发行方门户</p>
                <p className="mt-1">资产发行申请、服务机构选择、项目资料提交、审核补正。</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500">持牌券商任务中心</p>
                <p className="mt-1">中介机构任务指派、项目任务完成率查看、按项目查看各中介机构完成情况。</p>
              </div>
            </div>
          </div>
          <Button asChild className="gap-2">
            <Link href="/intermediary/workbench?role=licensed-broker">
              <ClipboardList className="h-4 w-4" />
              打开持牌券商任务中心
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
