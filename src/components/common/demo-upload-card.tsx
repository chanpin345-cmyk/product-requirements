'use client';

import { useState } from 'react';
import { Upload, CheckCircle2, AlertCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface DemoUploadPayload {
  fileName: string;
  sizeMb: number;
  versionNote: string;
}

interface DemoUploadCardProps {
  title?: string;
  description?: string;
  acceptLabel: string;
  maxSizeMb: number;
  defaultFileName?: string;
  versionNote?: string;
  buttonLabel?: string;
  mode?: 'compact' | 'panel';
  className?: string;
  onSubmit: (payload: DemoUploadPayload) => void;
}

export function DemoUploadCard({
  title = '上传文件',
  description = '选择或模拟上传一个文件，用于演示文件大小、版本说明和成功回显。',
  acceptLabel,
  maxSizeMb,
  defaultFileName = '',
  versionNote = '',
  buttonLabel = '确认上传',
  mode = 'panel',
  className,
  onSubmit,
}: DemoUploadCardProps) {
  const [fileName, setFileName] = useState(defaultFileName);
  const [sizeMb, setSizeMb] = useState('1.0');
  const [note, setNote] = useState(versionNote);
  const [error, setError] = useState('');
  const [successText, setSuccessText] = useState('');
  const [uploading, setUploading] = useState(false);

  const handleSubmit = () => {
    const parsedSize = Number.parseFloat(sizeMb);
    if (!fileName.trim()) {
      setError('请填写文件名称');
      setSuccessText('');
      return;
    }
    if (!Number.isFinite(parsedSize) || parsedSize <= 0) {
      setError('请填写有效的文件大小');
      setSuccessText('');
      return;
    }
    if (parsedSize > maxSizeMb) {
      setError(`单文件不能超过 ${maxSizeMb}MB`);
      setSuccessText('');
      return;
    }

    setError('');
    setUploading(true);
    window.setTimeout(() => {
      onSubmit({
        fileName: fileName.trim(),
        sizeMb: parsedSize,
        versionNote: note.trim(),
      });
      setUploading(false);
      setSuccessText(`${fileName.trim()} 已通过大小校验，演示大小 ${parsedSize.toFixed(1)} MB。`);
    }, 300);
  };

  return (
    <div className={cn('rounded-xl border bg-white p-4', mode === 'panel' && 'border-dashed', className)}>
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-blue-50 p-2">
          <Upload className="h-5 w-5 text-blue-600" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-900">{title}</p>
          <p className="mt-1 text-xs leading-5 text-gray-500">{description}</p>
          <p className="mt-1 text-xs text-gray-500">支持 {acceptLabel}，单文件最大 {maxSizeMb}MB。</p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_140px]">
        <div>
          <p className="mb-1.5 text-xs font-medium text-gray-700">文件名称</p>
          <Input value={fileName} onChange={(event) => setFileName(event.target.value)} placeholder="例如：项目审计报告_v1.pdf" />
        </div>
        <div>
          <p className="mb-1.5 text-xs font-medium text-gray-700">演示大小（MB）</p>
          <Input inputMode="decimal" value={sizeMb} onChange={(event) => setSizeMb(event.target.value)} />
        </div>
      </div>

      <div className="mt-3">
        <p className="mb-1.5 text-xs font-medium text-gray-700">版本说明</p>
        <textarea
          className="min-h-16 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="例如：补充估值假设、钱包报备审批编号或签章版本说明"
        />
      </div>

      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {successText && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{successText}</span>
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <Button onClick={handleSubmit} disabled={uploading}>
          {uploading ? '上传中...' : buttonLabel}
        </Button>
      </div>
    </div>
  );
}

