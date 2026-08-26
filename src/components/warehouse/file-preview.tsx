'use client';

import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { FileText, ShieldCheck } from 'lucide-react';

/** 可预览的文件（合同 / 还款凭证）；dataUrl 存在时内嵌预览，否则渲染模拟文档 */
export interface PreviewableFile {
  name: string;
  size?: number;
  dataUrl?: string;
}

interface FilePreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** 「模拟文档」落款（数据层无 dataUrl 时展示） */
  docLabel: string;
  /** 模拟文档正文键值行 */
  rows: [string, string][];
  file?: PreviewableFile | null;
}

/**
 * 文件预览弹窗：优先用 iframe 内嵌 dataUrl 渲染上传的真实文件；
 * 无 dataUrl（历史/种子数据）时用仓单/金额等元信息生成模拟文档，保证演示可看。
 */
export function FilePreviewDialog({ open, onOpenChange, title, docLabel, rows, file }: FilePreviewDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-600" />
            {title}
            {file?.name ? <span className="text-sm font-normal text-gray-400 truncate">{file.name}</span> : null}
          </DialogTitle>
          <DialogDescription>文件预览 · 模拟环境（演示文件以模拟文档 + 可上传真实文件内嵌渲染）</DialogDescription>
        </DialogHeader>
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 min-h-[40vh] max-h-[62vh] overflow-auto">
          {file?.dataUrl ? (
            <iframe src={file.dataUrl} className="w-full h-[55vh] rounded bg-white" title={file.name || 'file'}
              style={{ pointerEvents: 'none' }} />
          ) : (
            <div className="mx-auto max-w-lg bg-white border border-gray-200 shadow-sm rounded-lg p-6 text-sm">
              <div className="text-center border-b border-gray-100 pb-3 mb-4">
                <div className="text-base font-semibold text-gray-800 flex items-center justify-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-blue-600" />{docLabel}
                </div>
                <div className="text-[11px] text-gray-400 mt-0.5">模拟文档 · {file?.name || '演示文件'}</div>
              </div>
              <div className="space-y-2">
                {rows.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <span className="text-gray-500 shrink-0">{k}</span>
                    <span className="font-medium text-gray-800 text-right break-all">{v}</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 pt-3 border-t border-gray-100 text-[11px] text-gray-400 text-center">
                （演示环境 · 以线下纸质文件及上链存证为准）
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export type { FilePreviewDialogProps };