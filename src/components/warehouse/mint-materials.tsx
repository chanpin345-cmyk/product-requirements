'use client';

/**
 * 数字凭证创建申请材料（V9.28 合规）——共享组件：
 * ① MintMaterialsUploadList：数字凭证创建申请弹窗内的五类单据上传列表（采购合同/发货单/物流单据/报关单/入库单，全部必传）；
 * ② WarehouseMaterialsDialog：仓单「仓单材料」弹窗——已上传创建材料的预览 / 下载。
 * 预览复用 FilePreviewDialog（有 dataUrl 内嵌渲染，种子/历史材料无 dataUrl 走模拟文档）。
 */

import { useState } from 'react';
import { CheckCircle2, Download, Eye, FileText, Plus, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FilePreviewDialog, type PreviewableFile } from '@/components/warehouse/file-preview';
import {
  MINT_MATERIAL_KEYS, MINT_MATERIAL_LABELS, isMintMaterialsComplete,
  type MintMaterialFile, type MintMaterials, type PledgeExtraMaterialFile,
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
 * 创建/质押申请材料上传列表（五类必传）：
 * 每行 = 材料名 + 上传/重传按钮 + 已上传态（文件名/大小/预览/移除）。
 * V9.50：title 可选参数——质押弹窗复用时标题改「质押申请材料」。
 */
export function MintMaterialsUploadList({ materials, onChange, title = '数字凭证创建申请材料', readOnly = false, hint }: {
  materials: MintMaterials;
  /** 函数式更新——多文件连续/并发上传时避免以渲染期旧快照互相覆盖 */
  onChange: (updater: (prev: MintMaterials) => MintMaterials) => void;
  /** 上下文标题（质押弹窗传「质押申请材料」） */
  title?: string;
  /** V9.70 只读态：首押审批通过后材料固化——后续质押仅可查看不可替换 */
  readOnly?: boolean;
  /** 提示文案（只读=固化提示；可编辑=首押唯一一次提示） */
  hint?: string;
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
        <div className="text-sm font-medium text-gray-800">{title}{!readOnly && <span className="text-red-500"> *</span>}</div>
        <div className="text-[11px] text-gray-400">{MINT_MATERIAL_KEYS.filter((k) => materials[k]).length} / {MINT_MATERIAL_KEYS.length} 已上传</div>
      </div>
      {hint && (
        <div className={`rounded-md border px-2.5 py-1.5 text-[11px] ${readOnly ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-sky-200 bg-sky-50 text-sky-700'}`}>{hint}</div>
      )}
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
                {!readOnly && (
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
                )}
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
            <p className="text-sm text-gray-400 text-center py-10">该仓单暂无数字凭证创建申请材料</p>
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
 * 创建材料只读列表（V9.28）——中介数字凭证创建任务面板核验商家随附单据用：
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
        <span className="font-medium text-emerald-900">商家数字凭证创建申请材料（发行方随单上传）</span>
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

/**
 * 质押补充材料上传区（V9.50）：自由命名 · 可多份 · 可增删/重传/预览（选传，不设数量上限）。
 * 与五类材料区分：五类必传不可移除；补充材料按 id 增删改，重传同 id 覆盖（提交时 diff 判 replaced）。
 */
export function PledgeExtraMaterialsUploadList({ files, onChange, appendOnly = false }: {
  files: PledgeExtraMaterialFile[];
  onChange: (updater: (prev: PledgeExtraMaterialFile[]) => PledgeExtraMaterialFile[]) => void;
  /** V9.111 材料追加规则：铸币后补充材料仅可追加（append）——不可删除、不可重传替换（映射关系更新、token 不变） */
  appendOnly?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const previewFile = files.find((f) => f.id === previewId) ?? null;

  const handlePick = async (f: File | undefined, replaceId?: string) => {
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) {
      toast.error('单文件不能超过 200MB');
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await readFileAsDataUrl(f);
      const base = { name: f.name, size: f.size, dataUrl, uploadedAt: new Date().toISOString(), uploadedBy: '无锡仓商户' };
      if (replaceId && appendOnly) {
        // V9.111 appendOnly：铸币后不可重传替换——仅可追加新文件（映射关系更新、代币不变）
        toast.warning('材料已锁定 · 仅可追加', { description: '核心五类材料铸币后锁定不可改；补充材料仅可追加新文件，不可替换或删除已有材料（映射关系更新、代币不变）' });
        return;
      }
      if (replaceId) {
        // 重新上传：同 id 覆盖（uploadedAt 更新 → 提交时 diff 判 replaced）
        onChange((prev) => prev.map((x) => (x.id === replaceId ? { ...x, ...base } : x)));
      } else {
        const id = `ext_${Date.now()}_${files.length}`;
        onChange((prev) => [...prev, { id, ...base }]);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = (id: string) => {
    // V9.111 appendOnly：铸币后补充材料不可删除（仅追加）
    if (appendOnly) {
      toast.warning('材料已锁定 · 仅可追加', { description: '补充材料铸币后仅可追加新文件，不可删除已有材料' });
      return;
    }
    onChange((prev) => prev.filter((f) => f.id !== id));
    if (previewId === id) setPreviewId(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-gray-800">其他补充材料 <span className="text-[11px] font-normal text-gray-400">选传 · 可多份</span></div>
        <label className="inline-flex items-center h-7 px-2.5 rounded-md text-xs cursor-pointer border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors">
          {busy ? '读取中…' : <><Plus className="h-3.5 w-3.5 mr-0.5" /> 添加</>}
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            className="hidden"
            disabled={busy}
            onChange={(e) => { void handlePick(e.target.files?.[0]); e.target.value = ''; }}
          />
        </label>
      </div>
      {files.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-3 py-4 text-center text-[11px] text-gray-400">
          暂无补充材料 · 可选，如担保补充协议、检测报告等
        </div>
      ) : (
        <div className="space-y-1.5">
          {files.map((file) => (
            <div key={file.id} className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-7 w-7 rounded-md bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-800 truncate">{file.name}</div>
                  <div className="text-[11px] text-gray-500 truncate">
                    {file.size ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : '—'} · {new Date(file.uploadedAt).toLocaleString('zh-CN')}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs text-blue-600 hover:text-blue-700" onClick={() => setPreviewId(file.id)}>
                  <Eye className="h-3.5 w-3.5 mr-0.5" /> 预览
                </Button>
                <label className={`inline-flex items-center h-7 px-2.5 rounded-md text-xs transition-colors ${appendOnly ? 'cursor-not-allowed border border-gray-100 bg-gray-50 text-gray-300' : 'cursor-pointer border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                  {busy ? '读取中…' : appendOnly ? '已锁定' : '重新上传'}
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    disabled={busy || appendOnly}
                    onChange={(e) => { void handlePick(e.target.files?.[0], file.id); e.target.value = ''; }}
                  />
                </label>
                {/* V9.111 appendOnly：铸币后补充材料不可删除（仅追加），删除按钮隐藏 */}
                {!appendOnly && (
                  <button
                    type="button"
                    className="h-7 w-7 rounded-md flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                    onClick={() => handleRemove(file.id)}
                  >
                    <XCircle className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <FilePreviewDialog
        open={previewId !== null}
        onOpenChange={(open) => !open && setPreviewId(null)}
        title={previewFile ? `补充材料预览 · ${previewFile.name}` : '补充材料预览'}
        docLabel={previewFile ? `${previewFile.name}（质押补充材料）` : '补充材料'}
        rows={previewFile ? [
          ['文件名', previewFile.name],
          ['文件大小', previewFile.size ? `${(previewFile.size / 1024 / 1024).toFixed(1)} MB` : '—'],
          ['上传时间', new Date(previewFile.uploadedAt).toLocaleString('zh-CN')],
          ['上传人', previewFile.uploadedBy || '—'],
          ['材料类别', '其他补充材料（自由命名）'],
        ] : []}
        file={previewFile ? { name: previewFile.name, size: previewFile.size, dataUrl: previewFile.dataUrl } : null}
      />
    </div>
  );
}
