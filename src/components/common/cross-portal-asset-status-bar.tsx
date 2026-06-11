'use client';

import Link from 'next/link';
import { ArrowRight, ExternalLink, GitBranch, TimerReset } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface CrossPortalLink {
  label: string;
  href: string;
}

export function CrossPortalAssetStatusBar({
  assetName,
  assetCode,
  statusLabel,
  currentOwner,
  sourcePortal,
  nextAction,
  updatedAt,
  links = [],
  className,
}: {
  assetName: string;
  assetCode?: string;
  statusLabel: string;
  currentOwner: string;
  sourcePortal: string;
  nextAction: string;
  updatedAt?: string;
  links?: CrossPortalLink[];
  className?: string;
}) {
  return (
    <section className={cn('rounded-2xl border border-slate-200 bg-white p-4 shadow-sm', className)}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">
              <GitBranch className="mr-1 h-3.5 w-3.5" />
              跨门户同一资产
            </Badge>
            <Badge className="bg-slate-900 text-white">{statusLabel}</Badge>
            <Badge variant="outline" className="bg-slate-50 text-slate-600">
              {sourcePortal}
            </Badge>
          </div>
          <h3 className="mt-2 truncate text-base font-semibold text-slate-900">
            {assetName}
            {assetCode ? <span className="ml-2 text-sm font-normal text-slate-500">{assetCode}</span> : null}
          </h3>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            <span>当前责任方：<strong className="font-medium text-slate-700">{currentOwner}</strong></span>
            <span>下一步：<strong className="font-medium text-slate-700">{nextAction}</strong></span>
            {updatedAt ? (
              <span className="inline-flex items-center gap-1">
                <TimerReset className="h-3.5 w-3.5" />
                {updatedAt}
              </span>
            ) : null}
          </div>
        </div>
        {links.length > 0 ? (
          <div className="flex flex-wrap gap-2 lg:justify-end">
            {links.map((link) => (
              <Link key={link.href} href={link.href}>
                <Button variant="outline" size="sm" className="gap-1 bg-white">
                  {link.label}
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ))}
          </div>
        ) : (
          <div className="hidden items-center text-slate-300 lg:flex">
            <ArrowRight className="h-5 w-5" />
          </div>
        )}
      </div>
    </section>
  );
}
