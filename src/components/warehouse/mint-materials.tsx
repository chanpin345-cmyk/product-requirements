'use client';

/**
 * 铸币申请材料（V9.28 合规）——共享组件：
 * ① MintMaterialsUploadList：铸币申请弹窗内的五类单据上传列表（采购合同/发货单/物流单据/报关单/入库单，全部必传）；
 * ② WarehouseMaterialsDialog：仓单「仓单材料」弹窗——已上传铸币材料的预览 / 下载。
 * 预览复用 FilePreviewDialog（有 dataUrl 内嵌渲染，种子/历史材料无 dataUrl 走模拟文档）。
 */

import { useState } from 'react';
import { CheckCircle2, Download, Eye, FileText, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FilePreviewDialog, type PreviewableFile } from '@/components/warehouse/file-preview';
import {
  MINT_MATERIAL_KEYS, MINT_MATERIAL_LABELS, isMintMaterialsComplete,
  type MintMaterialFile, type MintMaterials,
} from '@/lib/warehouse-tokenization';

/** dataUrl → Blob 下载（原始文件名）；无 dataUrl 的演示材料提示不可下载 */
export function downloadMaterialFile(file: MintMaterialFile) {
  if (!file.dataUrl) {
    toast.info('演示归集材料未附原始文件', { description: '预览为模拟文档；真实环境支持原文件下载' });
    return;
  }
  try {
    const link = document.createElement('a');
    link.href = file.dataUrl;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    toast.success(`已开始下载 ${file.name}`);
  } catch {
    toast.error('下载失败，请重试');
  }
}

const MAX_FILE_BYTES = 200 * 1024 * 1024;

/** 读取文件为 dataUrl（>2MB 仅记元信息，预览走模拟文档） */
async function readFileAsDataUrl(f: File): Promise<string | undefined> {
  if (f.size > 2 * 1024 * 1024) return undefined;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(f);
  });
}

/**
 * 铸币申请材料上传列表（五类必传）：
 * 每行 = 材料名 + 上传/重传按钮 + 已上传态（文件名/大小/预览/移除）。
 */
export function MintMaterialsUploadList({ materials, onChange }: {
  materials: MintMaterials;
  /** 函数式更新——多文件连续/并发上传时避免以渲染期旧快照互相覆盖 */
  onChange: (updater: (prev: MintMaterials) => MintMaterials) => void;
}) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [previewKey, setPreviewKey] = useState<string | null>(null);

  const handlePick = async (key: (typeof MINT_MATERIAL_KEYS)[number], f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) {
      toast.error('单文件不能超过 200MB');
      return;
    }
    setBusyKey(key);
    try {
      const dataUrl = await readFileAsDataUrl(f);
      const file: MintMaterialFile = { name: f.name, size: f.size, dataUrl, uploadedAt: new Date().toISOString(), uploadedBy: '无锡仓商户' };
      onChange((prev) => ({ ...prev, [key]: file }));
    } finally {
      setBusyKey(null);
    }
  };

  const previewFile = previewKey ? materials[previewKey as (typeof MINT_MATERIAL_KEYS)[number]] : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-gray-800">铸币申请材料 <span className="text-red-500">*</span></div>
        <div className="text-[11px] text-gray-400">{MINT_MATERIAL_KEYS.filter((k) => materials[k]).length} / {MINT_MATERIAL_KEYS.length} 已上传</div>
      </div>
      {MINT_MATERIAL_KEYS.map((key) => {
        const file = materials[key];
        return (
          <div key={key} className={`rounded-lg border px-3 py-2.5 ${file ? 'border-emerald-200 bg-emerald-50/50' : 'border-gray-200 bg-white'}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className={`h-7 w-7 rounded-md flex items-center justify-center shrink-0 ${file ? 'bg-emerald-100 text-emerald-600' : 'bg-gray-100 text-gray-400'}`}>
                  {file ? <CheckCircle2 className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-800">{MINT_MATERIAL_LABELS[key]}</div>
                  {file ? (
                    <div className="text-[11px] text-gray-500 truncate">
                      {file.name}{file.size ? ` · ${(file.size / 1024 / 1024).toFixed(1)} MB` : ''} · {new Date(file.uploadedAt).toLocaleString('zh-CN')}
                    </div>
                  ) : (
                    <div className="text-[11px] text-gray-400">必传 · PDF / 图片，单文件不超过 200MB</div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {file && (
                  <Button type="button" variant="ghost" size="sm" className="h-7 text-xs text-blue-600 hover:text-blue-700" onClick={() => setPreviewKey(key)}>
                    <Eye className="h-3.5 w-3.5 mr-0.5" /> 预览
                  </Button>
                )}
                <label className={`inline-flex items-center h-7 px-2.5 rounded-md text-xs cursor-pointer border transition-colors ${file ? 'border-gray-200 text-gray-600 hover:bg-gray-50' : 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}`}>
                  {busyKey === key ? '读取中…' : file ? '重新上传' : '上传'}
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    disabled={busyKey === key}
                    onChange={(e) => { void handlePick(key, e.target.files?.[0]); e.target.value = ''; }}
                  />
                </label>
              </div>
            </div>
          </div>
        );
      })}
      {/* 材料预览（复用统一预览弹窗） */}
      <FilePreviewDialog
        open={previewKey !== null}
        onOpenChange={(open) => !open && setPreviewKey(null)}
        title={previewKey ? `材料预览 · ${MINT_MATERIAL_LABELS[previewKey as (typeof MINT_MATERIAL_KEYS)[number]]}` : '材料预览'}
        docLabel={previewKey ? MINT_MATERIAL_LABELS[previewKey as (typeof MINT_MATERIAL_KEYS)[number]] : '材料'}
        rows={previewKey && previewFile ? materialDocRows(MINT_MATERIAL_LABELS[previewKey as (typeof MINT_MATERIAL_KEYS)[number]], previewFile) : []}
        file={previewFile ? toPreviewable(previewFile) : null}
      />
    </div>
  );
}

/**
 * 仓单材料弹窗：五类已上传材料逐行展示——预览（有 dataUrl 内嵌渲染，否则模拟文档）+ 下载。
 */
export function WarehouseMaterialsDialog({ open, onOpenChange, receiptNo, materials }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receiptNo: string;
  materials?: MintMaterials;
}) {
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const complete = isMintMaterialsComplete(materials);
  const previewFile = previewKey && materials ? materials[previewKey as (typeof MINT_MATERIAL_KEYS)[number]] : null;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-4xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-emerald-600" />
              仓单材料 · <span className="font-mono">{receiptNo}</span>
            </DialogTitle>
          </DialogHeader>
          {!complete ? (
            <p className="text-sm text-gray-400 text-center py-10">该仓单暂无铸币申请材料</p>
          ) : (
            <div className="space-y-2">
              {MINT_MATERIAL_KEYS.map((key) => {
                const file = materials?.[key];
                if (!file) return null;
                return (
                  <div key={key} className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-8 w-8 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-gray-800">{MINT_MATERIAL_LABELS[key]}</div>
                        <div className="text-[11px] text-gray-500 truncate">
                          {file.name}{file.size ? ` · ${(file.size / 1024 / 1024).toFixed(1)} MB` : ''} · 上传于 {new Date(file.uploadedAt).toLocaleString('zh-CN')}
                          {file.uploadedBy ? ` · ${file.uploadedBy}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => setPreviewKey(key)}>
                        <Eye className="h-3.5 w-3.5 mr-1" /> 预览
                      </Button>
                      <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => downloadMaterialFile(file)}>
                        <Download className="h-3.5 w-3.5 mr-1" /> 下载
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>关闭</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* 预览弹窗（叠层于材料列表之上） */}
      <FilePreviewDialog
        open={previewKey !== null}
        onOpenChange={(open) => !open && setPreviewKey(null)}
        title={previewKey ? `材料预览 · ${MINT_MATERIAL_LABELS[previewKey as (typeof MINT_MATERIAL_KEYS)[number]]}` : '材料预览'}
        docLabel={previewKey ? `${MINT_MATERIAL_LABELS[previewKey as (typeof MINT_MATERIAL_KEYS)[number]]}（${receiptNo}）` : '材料'}
        rows={previewKey && previewFile ? materialDocRows(MINT_MATERIAL_LABELS[previewKey as (typeof MINT_MATERIAL_KEYS)[number]], previewFile) : []}
        file={previewFile ? toPreviewable(previewFile) : null}
      />
    </>
  );
}

function toPreviewable(file: MintMaterialFile): PreviewableFile {
  return { name: file.name, size: file.size, dataUrl: file.dataUrl };
}

/**
 * 铸币材料只读列表（V9.28）——中介铸币任务面板核验商家随附单据用：
 * 五类材料逐行展示（未上传显示占位），支持预览 / 下载。
 */
export function MintMaterialsInlineList({ materials, receiptNo }: {
  materials?: MintMaterials;
  receiptNo: string;
}) {
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const previewFile = previewKey && materials ? materials[previewKey as (typeof MINT_MATERIAL_KEYS)[number]] : null;
  const uploadedCount = MINT_MATERIAL_KEYS.filter((k) => materials?.[k]).length;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-emerald-900">商家铸币申请材料（发行方随单上传）</span>
        <span className="text-gray-400">{uploadedCount} / {MINT_MATERIAL_KEYS.length}</span>
      </div>
      {MINT_MATERIAL_KEYS.map((key) => {
        const file = materials?.[key];
        return (
          <div key={key} className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs ${file ? 'border-emerald-200 bg-white' : 'border-dashed border-gray-200 bg-gray-50'}`}>
            <div className="flex items-center gap-2 min-w-0">
              <FileText className={`h-3.5 w-3.5 shrink-0 ${file ? 'text-emerald-600' : 'text-gray-300'}`} />
              <span className="font-medium text-gray-700 shrink-0">{MINT_MATERIAL_LABELS[key]}</span>
              <span className="text-gray-400 truncate">{file ? file.name : '未上传'}</span>
            </div>
            {file && (
              <div className="flex items-center gap-1 shrink-0">
                <button type="button" className="text-blue-600 hover:underline text-[11px]" onClick={() => setPreviewKey(key)}>预览</button>
                <span className="text-gray-200">|</span>
                <button type="button" className="text-blue-600 hover:underline text-[11px]" onClick={() => downloadMaterialFile(file)}>下载</button>
              </div>
            )}
          </div>
        );
      })}
      <FilePreviewDialog
        open={previewKey !== null}
        onOpenChange={(open) => !open && setPreviewKey(null)}
        title={previewKey ? `材料预览 · ${MINT_MATERIAL_LABELS[previewKey as (typeof MINT_MATERIAL_KEYS)[number]]}` : '材料预览'}
        docLabel={previewKey ? `${MINT_MATERIAL_LABELS[previewKey as (typeof MINT_MATERIAL_KEYS)[number]]}（${receiptNo}）` : '材料'}
        rows={previewKey && previewFile ? materialDocRows(MINT_MATERIAL_LABELS[previewKey as (typeof MINT_MATERIAL_KEYS)[number]], previewFile) : []}
        file={previewFile ? toPreviewable(previewFile) : null}
      />
    </div>
  );
}

/** 无 dataUrl 时模拟文档的键值行（材料名/文件名/大小/上传时间/上传人） */
function materialDocRows(label: string, file: MintMaterialFile): [string, string][] {
  return [
    ['材料类型', label],
    ['文件名', file.name],
    ['文件大小', file.size ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : '—'],
    ['上传时间', new Date(file.uploadedAt).toLocaleString('zh-CN')],
    ['上传人', file.uploadedBy || '—'],
  ];
}
