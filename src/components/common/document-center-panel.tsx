'use client';

import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DOCUMENT_CENTER_ITEMS, getInvestorDocumentItems, getInvestorMatchIdentity, type DocumentCenterItem } from '@/lib/rwa-ops-data';
import { getSubscriptionAgreementRecords, type SubscriptionAgreementRecord } from '@/lib/subscription-agreements';
import { AgreementDetailDialog, DocumentItemDetailDialog } from '@/components/common/rwa-detail-dialogs';
import { ChevronRight, Download, Eye, FileText, UploadCloud } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { cn } from '@/lib/utils';

const statusClass: Record<string, string> = {
  已通过: 'bg-emerald-100 text-emerald-700',
  待审核: 'bg-amber-100 text-amber-700',
  需补正: 'bg-red-100 text-red-700',
  已归档: 'bg-blue-100 text-blue-700',
};

type PanelRole = 'investor' | 'issuer' | 'intermediary' | 'admin' | 'all';
type PreviewState =
  | { type: 'document'; item: DocumentCenterItem }
  | { type: 'preAgreement'; record: SubscriptionAgreementRecord }
  | { type: 'shareAgreement'; record: SubscriptionAgreementRecord };

export function DocumentCenterPanel({
  limit,
  viewerRole = 'all',
  titleBadge,
  className,
  contentClassName,
}: {
  limit?: number;
  viewerRole?: PanelRole;
  titleBadge?: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  const { user } = useAuth();
  const { currentRole } = useDemoMode();
  const [previewState, setPreviewState] = useState<PreviewState | null>(null);
  const investorDemoRole = user?.role === 'investor' ? null : currentRole;

  const allItems = useMemo(() => {
    if (viewerRole === 'investor') {
      return getInvestorDocumentItems(user, investorDemoRole);
    }
    if (viewerRole === 'issuer') {
      return DOCUMENT_CENTER_ITEMS.filter((item) =>
        item.ownerRole === 'investor' || item.ownerRole === 'intermediary'
      );
    }
    if (viewerRole === 'intermediary') {
      return DOCUMENT_CENTER_ITEMS.filter((item) =>
        item.ownerRole === 'investor' || item.ownerRole === 'intermediary'
      );
    }
    if (viewerRole === 'admin') {
      return DOCUMENT_CENTER_ITEMS;
    }
    return DOCUMENT_CENTER_ITEMS;
  }, [investorDemoRole, user, viewerRole]);

  const items = typeof limit === 'number' ? allItems.slice(0, limit) : allItems;
  const investorAgreementGroups = useMemo(() => {
    if (viewerRole !== 'investor') return [];
    const { matchIds, matchNames } = getInvestorMatchIdentity(user, investorDemoRole);
    const records = getSubscriptionAgreementRecords().filter((record) => {
      const investorId = record.investorId.trim().toLowerCase();
      const investorName = record.investorName.trim().toLowerCase();
      return matchIds.has(investorId) || matchNames.has(investorName);
    });

    return records.reduce<Array<{
      assetId: string;
      assetName: string;
      assetCode: string;
      count: number;
      totalAmount: number;
      records: SubscriptionAgreementRecord[];
    }>>((groups, record) => {
      const existing = groups.find((group) => group.assetId === record.assetId);
      if (existing) {
        existing.records.push(record);
        existing.count += 1;
        existing.totalAmount += record.amount;
      } else {
        groups.push({
          assetId: record.assetId,
          assetName: record.assetName,
          assetCode: record.assetCode,
          count: 1,
          totalAmount: record.amount,
          records: [record],
        });
      }
      return groups;
    }, []);
  }, [investorDemoRole, user, viewerRole]);

  const normalItems = items.filter((item) => item.category !== '投资者协议');
  const previewItem = previewState?.type === 'document' ? previewState.item : null;
  const previewRecord = previewState?.type === 'preAgreement' || previewState?.type === 'shareAgreement' ? previewState.record : null;
  const agreementMode = previewState?.type === 'preAgreement' ? 'preAgreement' : previewState?.type === 'shareAgreement' ? 'shareAgreement' : 'combined';

  const handleDownload = (title: string) => {
    alert(`下载：${title}`);
  };

  return (
    <>
      <Card className={cn(className)}>
        <CardHeader className="shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>协议与文件中心</CardTitle>
            {titleBadge}
          </div>
          <CardDescription>统一追溯 KYC/KYB、测评、认购协议书、份额确认书和参与方资料。</CardDescription>
        </CardHeader>
        <CardContent className={cn(contentClassName)}>
          <div className="space-y-3">
            {viewerRole !== 'investor' && (
              <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-sm text-blue-900">
                <div className="flex items-start gap-3">
                  <UploadCloud className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                  <div>
                    <p className="font-semibold">统一文件处理规范</p>
                    <p className="mt-1 leading-6 text-blue-800">
                      上传、查看、下载、版本说明、驳回原因和补正入口采用同一口径；中介机构资料单文件不得超过 200MB，超过限制时提示“单文件不能超过 200MB”。
                    </p>
                  </div>
                </div>
              </div>
            )}
            {viewerRole === 'investor' && investorAgreementGroups.map((group) => (
              <div key={group.assetId} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <div className="flex min-w-0 flex-col gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="min-w-0 break-words font-medium text-gray-900">{group.assetName}</p>
                        <Badge variant="outline">{group.assetCode}</Badge>
                        <Badge className="bg-blue-100 text-blue-700">{group.count} 笔认购</Badge>
                      </div>
                      <p className="mt-1 text-xs text-gray-500">按 RWA 资产归档展示该资产下的认购协议书与份额确认书</p>
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-gray-500">
                    <p>累计认购金额</p>
                    <p className="mt-1 text-sm font-semibold text-gray-900">${group.totalAmount.toLocaleString()}</p>
                  </div>
                </div>
                <div className="mt-4 space-y-3">
                  {group.records.map((record, index) => (
                    <div key={record.id} className="min-w-0 rounded-lg border bg-white p-4">
                      <div className="flex min-w-0 flex-col gap-3">
                        <div className="min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium text-gray-900">第 {index + 1} 笔认购</p>
                            <Badge className="bg-emerald-100 text-emerald-700">已归档</Badge>
                          </div>
                          <p className="mt-1 text-xs text-gray-500">
                            认购金额 ${record.amount.toLocaleString()} · 份额 {record.shares.toLocaleString()} {record.assetCode}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">完成时间：{record.completedAt}</p>
                          <div className="grid gap-2 text-xs text-gray-500">
                            <div className="rounded-md bg-slate-50 px-2 py-1.5">
                              <span className="font-medium text-gray-700">认购协议：</span>
                              <span className="break-all">{record.preAgreementId}</span>
                            </div>
                            <div className="rounded-md bg-slate-50 px-2 py-1.5">
                              <span className="font-medium text-gray-700">份额确认：</span>
                              <span className="break-all">{record.shareAgreementId}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" className="min-w-0 gap-1" onClick={() => setPreviewState({ type: 'preAgreement', record })}>
                            <Eye className="h-3.5 w-3.5" />
                            查看认购协议
                          </Button>
                          <Button variant="outline" size="sm" className="min-w-0 gap-1" onClick={() => setPreviewState({ type: 'shareAgreement', record })}>
                            <ChevronRight className="h-3.5 w-3.5" />
                            查看份额确认书
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {normalItems.map((item) => (
              <div key={item.id} className="flex min-w-0 flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="min-w-0 break-words font-medium text-gray-900">{item.title}</p>
                      <Badge className={statusClass[item.status]}>{item.status}</Badge>
                    </div>
                    <p className="mt-1 break-words text-xs text-gray-500">{item.category} · {item.owner} · {item.asset} · {item.updatedAt}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => setPreviewState({ type: 'document', item })}>
                    <Eye className="h-3.5 w-3.5" />
                    查看
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => handleDownload(item.title)}>
                    <Download className="h-3.5 w-3.5" />
                    下载
                  </Button>
                </div>
              </div>
            ))}
            {normalItems.length === 0 && investorAgreementGroups.length === 0 && (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-gray-500">
                暂无可查看的协议或文件记录
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <DocumentItemDetailDialog
        open={previewState?.type === 'document'}
        onOpenChange={(open) => !open && setPreviewState(null)}
        item={previewItem}
      />
      <AgreementDetailDialog
        open={previewState?.type === 'preAgreement' || previewState?.type === 'shareAgreement'}
        onOpenChange={(open) => !open && setPreviewState(null)}
        record={previewRecord}
        mode={agreementMode}
      />
    </>
  );
}
