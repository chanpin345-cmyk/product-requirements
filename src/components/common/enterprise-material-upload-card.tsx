'use client';

import { useId } from 'react';
import { CheckCircle2, FileText, UploadCloud } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface EnterpriseMaterialUploadCardProps {
  title: string;
  description: string;
  hints: string[];
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}

export function EnterpriseMaterialUploadCard({
  title,
  description,
  hints,
  value,
  placeholder,
  onChange,
}: EnterpriseMaterialUploadCardProps) {
  const inputId = useId();
  const completed = value.trim().length > 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <FileText className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
              <Badge
                variant="outline"
                className={cn(
                  'rounded-full px-2 py-0 text-[11px]',
                  completed
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700',
                )}
              >
                {completed ? '已填写' : '待上传'}
              </Badge>
            </div>
            <p className="text-xs leading-5 text-slate-500">{description}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <label
          htmlFor={inputId}
          className={cn(
            'block cursor-pointer rounded-2xl border border-dashed p-5 transition',
            completed
              ? 'border-emerald-300 bg-emerald-50/70'
              : 'border-slate-300 bg-slate-50/80 hover:border-slate-400 hover:bg-slate-100/80',
          )}
        >
          <input
            id={inputId}
            type="file"
            className="hidden"
            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                onChange(file.name);
              }
            }}
          />
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-500 shadow-sm">
              {completed ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <UploadCloud className="h-5 w-5" />}
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <p className="text-sm font-medium text-slate-800">{completed ? '已选择文件' : '点击上传或拖拽文件到此处'}</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  支持 PDF、Word、JPG、PNG。当前为演示上传组件样式，后续可直接接入真实文件上传接口。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {hints.map((hint) => (
                  <span
                    key={hint}
                    className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600"
                  >
                    {hint}
                  </span>
                ))}
              </div>
              {completed && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm text-emerald-700">
                  <FileText className="h-4 w-4" />
                  <span className="truncate">{value}</span>
                </div>
              )}
            </div>
          </div>
        </label>

        <div className="space-y-2">
          <Label className="text-xs font-medium text-slate-600">文件名 / 演示回填</Label>
          <Input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="bg-white" />
          <p className="text-[11px] leading-5 text-slate-500">
            演示时可直接手动填写文件名；接真实上传后这里也可作为上传成功后的文件名回显区。
          </p>
        </div>
      </div>
    </div>
  );
}
