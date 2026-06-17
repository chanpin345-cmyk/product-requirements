'use client';

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface PendingActivationEmptyStateProps {
  title: string;
  description: string;
  statusLabel?: string;
  steps: string[];
  actionHref?: string;
  actionLabel?: string;
  rejectionReason?: string;
}

export function PendingActivationEmptyState({
  title,
  description,
  statusLabel = '待生效',
  steps,
  actionHref,
  actionLabel = '去补齐企业材料',
  rejectionReason,
}: PendingActivationEmptyStateProps) {
  const isRejected = Boolean(rejectionReason);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        <p className="mt-1 text-gray-500">{description}</p>
      </div>

      <Card className={isRejected ? 'border-red-200 bg-red-50/70' : 'border-amber-200 bg-amber-50/70'}>
        <CardContent className="p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className={isRejected ? 'text-base font-semibold text-red-900' : 'text-base font-semibold text-amber-900'}>
                {isRejected ? '管理后台审核未通过' : '当前账户尚未生效'}
              </p>
              <p className={isRejected ? 'mt-1 text-sm text-red-800' : 'mt-1 text-sm text-amber-800'}>
                {isRejected
                  ? '请根据驳回原因补正材料并重新提交审核。重新提交前，门户内个人业务数据仍保持为空。'
                  : '请先补齐企业材料并等待管理员审核通过。审核通过后，这里才会展示真实业务数据与操作能力。'}
              </p>
              {rejectionReason && (
                <div className="mt-3 rounded-lg border border-red-200 bg-white p-3 text-sm text-red-700">
                  <span className="font-semibold">驳回原因：</span>{rejectionReason}
                </div>
              )}
            </div>
            <div className="flex flex-col items-start gap-3 lg:items-end">
              <Badge className={isRejected ? 'w-fit bg-white text-red-700' : 'w-fit bg-white text-amber-700'}>{statusLabel}</Badge>
              {actionHref && (
                <Button asChild size="sm" className={isRejected ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-amber-600 text-white hover:bg-amber-700'}>
                  <Link href={actionHref}>{actionLabel}</Link>
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {steps.map((step, index) => (
          <Card key={`${step}-${index}`}>
            <CardHeader>
              <CardTitle className="text-base">步骤 {index + 1}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{step}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
