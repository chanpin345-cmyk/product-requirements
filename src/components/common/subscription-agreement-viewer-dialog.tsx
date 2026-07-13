'use client';

import { ExternalLink, FileText } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { SubscriptionAgreementRecord } from '@/lib/subscription-agreements';

export type SubscriptionAgreementViewerType = 'subscription' | 'confirmation';

export function SubscriptionAgreementViewerDialog({
  open,
  onOpenChange,
  record,
  type,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record: SubscriptionAgreementRecord | null;
  type: SubscriptionAgreementViewerType;
}) {
  if (!open || !record) return null;

  const isConfirmation = type === 'confirmation';
  const title = isConfirmation ? '份额确认书' : '认购协议书';
  const description = isConfirmation ? '链上交易订单与份额确认归档' : '认购协议正文与投资者签署归档';
  const documentId = isConfirmation ? record.shareAgreementId : record.preAgreementId;
  const body = isConfirmation
    ? [
        `认购人姓名：${record.investorName}`,
        `认购钱包地址：${record.walletAddress}`,
        `交易哈希：${record.txHash}`,
        `项目：${record.assetName}（${record.assetCode}）`,
        `链：${record.chainId}`,
        `确认份额：${record.shares.toLocaleString()}`,
        `认购金额：${record.currency} ${record.amount.toLocaleString()}`,
        record.agreementBody,
      ].join('\n')
    : record.agreementBody;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="max-h-[88vh] w-full max-w-3xl overflow-auto rounded-xl bg-background p-0 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b px-6 py-5">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            关闭
          </Button>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div className="rounded-xl border bg-slate-50 p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-gray-900">{isConfirmation ? '确认书内容' : '协议正文'}</p>
              <Badge variant="outline">已生成</Badge>
            </div>
            <p className="whitespace-pre-line rounded-lg bg-white p-4 text-sm leading-7 text-gray-700">{body}</p>
          </div>

          <div className="rounded-xl border bg-white p-5">
            <p className="mb-3 text-sm font-semibold text-gray-900">投资者签字</p>
            {record.investorSignatureDataUrl ? (
              <img
                src={record.investorSignatureDataUrl}
                alt="投资者签字"
                className="h-28 w-full rounded-lg border bg-slate-50 object-contain"
              />
            ) : (
              <div className="flex h-28 items-center justify-center rounded-lg border bg-slate-50 text-sm text-muted-foreground">
                签字：{record.investorSignatoryName || record.investorName}
              </div>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              签署人：{record.investorSignatoryName || record.investorName}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-muted-foreground">
            <span>生成时间：{isConfirmation ? record.completedAt : record.signedAt}</span>
            <span>文档编号：{documentId}</span>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
            <Button variant="outline" size="sm" className="gap-1">
              <FileText className="h-3.5 w-3.5" />
              下载PDF
            </Button>
            <Button variant="outline" size="sm" className="gap-1">
              <ExternalLink className="h-3.5 w-3.5" />
              链上验证
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
