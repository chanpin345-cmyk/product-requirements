'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Clock, Download, ExternalLink, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DocumentHistoryItem {
  version: string;
  updatedAt: string;
  status?: 'approved' | 'pending' | 'rejected' | 'uncompleted';
  summary: string;
  isLatest: boolean;
  previewUrl?: string;
  hash?: string;
}

export interface DocumentPreviewData {
  id?: string;
  name: string;
  typeLabel?: string;
  source?: string;
  updatedAt?: string;
  status?: 'approved' | 'pending' | 'rejected' | 'uncompleted';
  statusLabel?: string;
  description?: string;
  summary?: string;
  previewUrl?: string;
  downloadUrl?: string;
  hash?: string;
  history?: DocumentHistoryItem[];
}

interface DocumentPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: DocumentPreviewData | null;
  description?: string;
  showDownload?: boolean;
  onDownload?: (doc: DocumentPreviewData) => void;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  contentClassName?: string;
}

export function DocumentPreviewDialog({
  open,
  onOpenChange,
  document,
  description,
  showDownload = false,
  onDownload,
  children,
  footer,
  contentClassName,
}: DocumentPreviewDialogProps) {
  const [selectedVersion, setSelectedVersion] = useState<string | null>(null);

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setSelectedVersion(null);
    }
    onOpenChange(open);
  };

  const activePreviewUrl = selectedVersion
    ? document?.history?.find((h) => h.version === selectedVersion)?.previewUrl || document?.previewUrl
    : document?.previewUrl;

  const activeUpdatedAt = selectedVersion
    ? document?.history?.find((h) => h.version === selectedVersion)?.updatedAt
    : document?.updatedAt;

  const activeHash = selectedVersion
    ? document?.history?.find((h) => h.version === selectedVersion)?.hash || document?.hash
    : document?.hash;

  const statusLabel = document?.statusLabel ||
    (document?.status === 'approved'
      ? '已披露'
      : document?.status === 'rejected'
        ? '需补正'
        : document?.status === 'pending'
          ? '审核中'
          : '已披露');

  const statusBadgeClass = document?.status === 'rejected'
    ? 'bg-red-100 text-red-700'
    : document?.status === 'pending'
      ? 'bg-blue-100 text-blue-700'
      : 'bg-emerald-100 text-emerald-700';

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className={cn("max-w-3xl max-h-[90vh] overflow-hidden flex flex-col", contentClassName)}>
        <DialogHeader>
          <DialogTitle>{document?.name}</DialogTitle>
          <DialogDescription>
            {description || '查看该文件的详细内容与历史版本。'}
          </DialogDescription>
        </DialogHeader>
        {document && (
          <div className="space-y-4 overflow-y-auto flex-1 pr-2">
            {selectedVersion && (() => {
              const activeVersion = document.history?.find((h) => h.version === selectedVersion);
              return (
                <div className="flex items-center justify-between rounded-lg bg-amber-50 border border-amber-200 px-4 py-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Clock className="h-4 w-4 text-amber-600" />
                    <span className="text-amber-800">
                      正在查看 <span className="font-semibold">{activeVersion?.version}</span> 历史版本
                      （更新于 {activeVersion?.updatedAt}）
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-blue-600 hover:text-blue-800"
                    onClick={() => setSelectedVersion(null)}
                  >
                    返回最新版本
                  </Button>
                </div>
              );
            })()}

            <div className="grid gap-3 rounded-lg bg-slate-50 p-4 text-sm md:grid-cols-2">
              {document.typeLabel && (
                <div>
                  <p className="text-xs text-gray-500">资料分类</p>
                  <p className="mt-1 font-medium text-gray-900">{document.typeLabel}</p>
                </div>
              )}
              {document.source && (
                <div>
                  <p className="text-xs text-gray-500">提交方</p>
                  <p className="mt-1 font-medium text-gray-900">{document.source}</p>
                </div>
              )}
              {activeUpdatedAt && (
                <div>
                  <p className="text-xs text-gray-500">更新时间</p>
                  <p className="mt-1 font-medium text-gray-900">{activeUpdatedAt}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-gray-500">审核状态</p>
                <Badge className={statusBadgeClass}>{statusLabel}</Badge>
              </div>
              {activeHash && (
                <div className="md:col-span-2">
                  <p className="text-xs text-gray-500">链上哈希</p>
                  <a
                    href={`https://ipfs.io/ipfs/${activeHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 font-mono text-sm text-blue-600 hover:text-blue-800 hover:underline"
                  >
                    {activeHash.length > 16 ? activeHash.slice(0, 8) + '...' + activeHash.slice(-8) : activeHash}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>

            <div className="rounded-lg border bg-white overflow-hidden">
              {activePreviewUrl ? (
                <div className="relative">
                  <div className="flex items-center justify-between bg-slate-50 border-b px-4 py-2">
                    <div className="flex items-center gap-2 text-sm text-gray-700">
                      <FileText className="h-4 w-4 text-red-500" />
                      <span className="font-medium">PDF 在线预览</span>
                      <span className="text-xs text-gray-500">· {document.name}</span>
                    </div>
                    <a
                      href={activePreviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800"
                    >
                      <ExternalLink className="h-3 w-3" />
                      新窗口打开
                    </a>
                  </div>
                  <iframe
                    src={activePreviewUrl}
                    title={document.name}
                    className="w-full h-[500px] border-0"
                  />
                </div>
              ) : (
                <div className="min-h-[240px] p-5">
                  <div className="flex h-full min-h-[200px] flex-col justify-center rounded-lg border border-dashed bg-slate-50 px-6 py-8">
                    <FileText className="mb-4 h-10 w-10 text-slate-400" />
                    <p className="text-base font-semibold text-gray-900">{document.name}</p>
                    {(document.summary || document.description) && (
                      <p className="mt-2 text-sm leading-relaxed text-gray-600">
                        {document.summary || document.description}
                      </p>
                    )}
                    {document.description && document.summary && (
                      <p className="mt-3 text-sm leading-relaxed text-gray-500">
                        {document.description}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {(document.summary || document.description || (document.history && document.history.length > 0)) && (
                <div className="border-t bg-slate-50/50 p-5 space-y-4">
                  {(document.summary || document.description) && (
                    <div>
                      {document.summary && (
                        <p className="text-sm text-gray-600">{document.summary}</p>
                      )}
                      {document.description && document.summary && document.description !== document.summary && (
                        <p className="mt-2 text-sm text-gray-500">{document.description}</p>
                      )}
                      {document.description && !document.summary && (
                        <p className="text-sm text-gray-600">{document.description}</p>
                      )}
                    </div>
                  )}

                  {document.history && document.history.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-gray-500 mb-2">历史版本记录（点击查看）</p>
                      <div className="space-y-2">
                        {document.history.map((historyItem) => {
                          const isSelected = selectedVersion === historyItem.version;
                          const isLatest = historyItem.isLatest;
                          return (
                            <div
                              key={`${document.id || document.name}-${historyItem.version}`}
                              className={cn(
                                'rounded-md border px-3 py-2 text-left text-xs cursor-pointer transition-all',
                                isSelected
                                  ? 'border-blue-300 bg-blue-50 ring-1 ring-blue-200'
                                  : 'bg-white text-gray-600 hover:bg-gray-50 hover:border-gray-300'
                              )}
                              onClick={() => setSelectedVersion(historyItem.version)}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2">
                                  <span className={cn(
                                    'font-medium',
                                    isSelected ? 'text-blue-700' : 'text-gray-900'
                                  )}>{historyItem.version}</span>
                                  {isLatest && (
                                    <Badge className="bg-emerald-100 text-emerald-700 text-xs">最新</Badge>
                                  )}
                                  {isSelected && (
                                    <Badge className="bg-blue-100 text-blue-700 text-xs">预览中</Badge>
                                  )}
                                </div>
                                <span className="text-gray-400">{historyItem.updatedAt}</span>
                              </div>
                              <p className="mt-1">{historyItem.summary}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {children}

            {footer !== undefined ? footer : (
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => onOpenChange(false)}>关闭</Button>
                {showDownload && (
                  <Button onClick={() => onDownload?.(document)}>
                    <Download className="mr-2 h-4 w-4" />
                    下载文件
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
