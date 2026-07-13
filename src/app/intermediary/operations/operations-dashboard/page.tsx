'use client';

import { useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, Coins, Landmark, ShieldCheck, Users, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  buildLicensedBrokerStats,
  INITIAL_PROJECTS,
  LAUNCH_CONFIG,
  MINT_STATUS_CONFIG,
  ReadOnlyItem,
} from '@/app/intermediary/operations/_licensed-broker-shared';
import { cn } from '@/lib/utils';
import { getRwaWorkflowState } from '@/lib/rwa-workflow-state';
import { getStoredProducts } from '@/lib/product-utils';

function getEffectiveMintStatus(project: typeof INITIAL_PROJECTS[0]) {
  const product = getStoredProducts().find((p) => p.id === project.assetId);
  const workflowState = getRwaWorkflowState(project.assetId, product);
  if (workflowState.tokenizationStatus === 'tokenized') return 'minted';
  if (workflowState.tokenizationStatus === 'tokenizing') return 'minting';
  return project.mintStatus;
}

export default function LicensedBrokerOperationsDashboardPage() {
  const [selectedProjectId, setSelectedProjectId] = useState(INITIAL_PROJECTS[0].id);
  const projects = INITIAL_PROJECTS;
  const selectedProject = projects.find(project => project.id === selectedProjectId) || projects[0];
  const stats = useMemo(() => buildLicensedBrokerStats(projects), [projects]);
  const selectedMintStatus = useMemo(() => getEffectiveMintStatus(selectedProject), [selectedProject]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">运营数据仪表</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            跨项目查看持牌券商负责的市值、投资者、白名单、发行规模与认购进度，再跳转到项目管理页继续执行。
          </p>
        </div>
        <Badge variant="outline" className="w-fit">Portfolio Overview</Badge>
      </div>

      <section className="space-y-4 rounded-xl border bg-white p-4 md:p-5">
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-8">
          <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">负责项目</p><p className="mt-1 text-2xl font-bold">{stats.projects}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">管理市值</p><p className="mt-1 text-2xl font-bold">${(stats.marketCap / 1000000).toFixed(1)}M</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">投资者数量</p><p className="mt-1 text-2xl font-bold text-blue-600">{stats.investors.toLocaleString()}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">白名单数量</p><p className="mt-1 text-2xl font-bold text-emerald-600">{stats.whitelists.toLocaleString()}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">发行总量</p><p className="mt-1 text-2xl font-bold text-amber-600">{stats.tokenSupply.toLocaleString()}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">已认购数量</p><p className="mt-1 text-2xl font-bold text-emerald-600">{stats.subscribedShares.toLocaleString()}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">待认购数</p><p className="mt-1 text-2xl font-bold text-amber-600">{stats.pendingSubscriptionShares.toLocaleString()}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-sm text-muted-foreground">已报备钱包</p><p className="mt-1 text-2xl font-bold text-amber-600">{stats.approved}</p></CardContent></Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">负责项目全局运营数据</CardTitle>
            <CardDescription>点击任一项目，可在下方查看该项目的运营摘要；如需继续处理钱包与代币化，请前往「项目管理」页面。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {projects.map(project => {
              const active = project.id === selectedProject.id;
              return (
                <button
                  key={project.id}
                  onClick={() => setSelectedProjectId(project.id)}
                  className={cn(
                    'w-full rounded-lg border px-4 py-3 text-left transition',
                    active ? 'border-primary bg-primary/5' : 'hover:bg-slate-50',
                  )}
                >
                  <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{project.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{project.assetCode} · {project.issuer}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs text-gray-600 md:grid-cols-3 xl:grid-cols-6">
                      <span>管理市值 <b className="ml-1 text-gray-900">${(project.marketCap / 1000000).toFixed(1)}M</b></span>
                      <span>投资者 <b className="ml-1 text-gray-900">{project.investorCount}</b></span>
                      <span>白名单 <b className="ml-1 text-gray-900">{project.whitelistCount}</b></span>
                      <span>发行总量 <b className="ml-1 text-gray-900">{project.tokenSupply.toLocaleString()}</b></span>
                      <span>已认购 <b className="ml-1 text-gray-900">{project.subscribedShares.toLocaleString()}</b></span>
                      <span>待认购 <b className="ml-1 text-gray-900">{project.pendingSubscriptionShares.toLocaleString()}</b></span>
                    </div>
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>
      </section>

      <section className="space-y-4 rounded-xl border bg-white p-4 md:p-5">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">当前项目摘要</h2>
            <p className="text-sm text-muted-foreground">当前仅展示运营摘要，具体代币化与钱包维护动作已迁移到独立的项目管理页。</p>
          </div>
          <Badge variant="outline" className="w-fit">当前项目：{selectedProject.assetCode}</Badge>
        </div>

        <Card>
          <CardContent className="p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Landmark className="h-5 w-5 text-primary" />
                  <h2 className="text-lg font-semibold text-gray-900">{selectedProject.name}</h2>
                  <Badge className={LAUNCH_CONFIG[selectedProject.launchStatus].className}>{LAUNCH_CONFIG[selectedProject.launchStatus].label}</Badge>
                  <Badge className={MINT_STATUS_CONFIG[selectedMintStatus].className}>{MINT_STATUS_CONFIG[selectedMintStatus].label}</Badge>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {selectedProject.issuer} · {selectedProject.assetCode} · 目标募集 {selectedProject.targetRaise}
                </p>
                <p className="mt-2 text-sm text-gray-700">{selectedProject.mintNote}</p>
              </div>
              <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm">
                <p className="text-muted-foreground">预计上线</p>
                <p className="font-semibold text-gray-900">{selectedProject.expectedLaunch}</p>
                {selectedProject.mintedAt && <p className="mt-1 text-xs text-emerald-600">铸造完成：{selectedProject.mintedAt}</p>}
              </div>
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-3 xl:grid-cols-6">
              <ReadOnlyItem label="管理市值">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-blue-600" />
                  ${selectedProject.marketCap.toLocaleString()}
                </div>
              </ReadOnlyItem>
              <ReadOnlyItem label="投资者数量">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-indigo-600" />
                  {selectedProject.investorCount.toLocaleString()}
                </div>
              </ReadOnlyItem>
              <ReadOnlyItem label="白名单数量">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  {selectedProject.whitelistCount.toLocaleString()}
                </div>
              </ReadOnlyItem>
              <ReadOnlyItem label="发行总量">
                <div className="flex items-center gap-2">
                  <Coins className="h-4 w-4 text-amber-600" />
                  {selectedProject.tokenSupply.toLocaleString()}
                </div>
              </ReadOnlyItem>
              <ReadOnlyItem label="已认购数量">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {selectedProject.subscribedShares.toLocaleString()}
                </div>
              </ReadOnlyItem>
              <ReadOnlyItem label="待认购数">
                <div className="flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-amber-600" />
                  {selectedProject.pendingSubscriptionShares.toLocaleString()}
                </div>
              </ReadOnlyItem>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
