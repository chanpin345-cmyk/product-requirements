'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FileText, Image as ImageIcon, FileCheck2, Download, Calendar, FileBox } from 'lucide-react';

export interface MaterialPreviewData {
  label: string;
  fileName?: string;
  uploadedAt?: string;
  status?: 'approved' | 'pending' | 'rejected' | 'uploaded' | 'verified';
  statusLabel?: string;
  description?: string;
  fileSize?: string;
}

interface MaterialPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  material: MaterialPreviewData | null;
}

function getFileExtension(fileName?: string): string {
  if (!fileName) return '';
  const parts = fileName.split('.');
  return parts.length > 1 ? parts.pop()!.toLowerCase() : '';
}

function getFileIcon(fileName?: string) {
  const ext = getFileExtension(fileName);
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) {
    return <ImageIcon className="h-16 w-16 text-blue-500" />;
  }
  if (['pdf'].includes(ext)) {
    return <FileText className="h-16 w-16 text-red-500" />;
  }
  if (['doc', 'docx'].includes(ext)) {
    return <FileText className="h-16 w-16 text-blue-600" />;
  }
  return <FileCheck2 className="h-16 w-16 text-gray-400" />;
}

function getFileTypeLabel(fileName?: string): string {
  const ext = getFileExtension(fileName);
  if (!ext) return '文件资料';
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext)) return '图片文件';
  if (['pdf'].includes(ext)) return 'PDF 文档';
  if (['doc', 'docx'].includes(ext)) return 'Word 文档';
  if (['xls', 'xlsx'].includes(ext)) return 'Excel 表格';
  return `${ext.toUpperCase()} 文件`;
}

function formatDate(isoString?: string): string {
  if (!isoString) return '—';
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  } catch {
    return isoString;
  }
}

export function MaterialPreviewDialog({ open, onOpenChange, material }: MaterialPreviewDialogProps) {
  if (!material) return null;

  const fileIcon = getFileIcon(material.fileName);
  const fileTypeLabel = getFileTypeLabel(material.fileName);
  const displayFileName = material.fileName || '文件已上传';
  const hasImage = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(getFileExtension(material.fileName));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileBox className="h-5 w-5 text-indigo-600" />
            {material.label}
          </DialogTitle>
          <DialogDescription>
            以下为您在完善资料时提交的{material.label}，可在线查看文件信息。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border bg-gray-50 p-4">
            <div className="flex items-center gap-3">
              {fileIcon}
              <div>
                <p className="text-sm font-medium text-gray-900">{displayFileName}</p>
                <p className="mt-0.5 text-xs text-gray-500">{fileTypeLabel}</p>
              </div>
            </div>
            {material.statusLabel && (
              <Badge
                className={
                  material.status === 'approved' || material.status === 'verified'
                    ? 'bg-emerald-100 text-emerald-700'
                    : material.status === 'rejected'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-amber-100 text-amber-700'
                }
              >
                {material.statusLabel}
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border p-3">
              <p className="text-xs text-gray-500">材料名称</p>
              <p className="mt-1 text-sm font-medium text-gray-900">{material.label}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-gray-500">文件类型</p>
              <p className="mt-1 text-sm font-medium text-gray-900">{fileTypeLabel}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="flex items-center gap-1 text-xs text-gray-500">
                <Calendar className="h-3 w-3" />
                上传时间
              </p>
              <p className="mt-1 text-sm font-medium text-gray-900">{formatDate(material.uploadedAt)}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs text-gray-500">文件大小</p>
              <p className="mt-1 text-sm font-medium text-gray-900">{material.fileSize || '—'}</p>
            </div>
          </div>

          <div className="rounded-lg border-2 border-dashed border-gray-200 bg-gray-50/50 p-6">
            <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
              {hasImage ? (
                <div className="flex flex-col items-center gap-2">
                  <ImageIcon className="h-12 w-12 text-gray-300" />
                  <p className="text-sm text-gray-400">图片文件预览区</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <FileText className="h-12 w-12 text-gray-300" />
                  <p className="text-sm text-gray-400">文档文件预览区</p>
                </div>
              )}
              <p className="text-xs text-gray-400">
                演示环境下仅记录文件名，正式环境中将显示文件内容在线预览。
              </p>
            </div>
          </div>

          {material.description && (
            <div className="rounded-lg border p-3">
              <p className="text-xs text-gray-500">备注</p>
              <p className="mt-1 text-sm text-gray-700">{material.description}</p>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            关闭
          </Button>
          <Button size="sm" className="gap-1.5">
            <Download className="h-4 w-4" />
            下载文件
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
