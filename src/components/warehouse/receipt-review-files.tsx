'use client';

/**
 * 金融机构审核文件面板（V9.34）——质押审批 / USD 等值 放款 / 解押核算审核 / 确认回款四个弹窗共用：
 * 审核商户数字凭证创建申请时提交的五类随附单据（采购合同/发货单/物流单据/报关单/入库单）
 * + 保税仓后台（WMS）上传的锁仓凭证，逐份支持预览与下载。
 * 数据按 receiptId 读状态机（mintMaterials + pledge.lockVoucher），只读展示。
 */

import { useState } from 'react';
import { CheckCircle2, Download, Eye, FilePlus2, FileSignature, FileText, Lock, Paperclip } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { FilePreviewDialog, type PreviewableFile } from '@/components/warehouse/file-preview';
import { downloadMaterialFile } from '@/components/warehouse/mint-materials';
import {
  getReceiptWithState, MINT_MATERIAL_KEYS, MINT_MATERIAL_LABELS,
  PLEDGE_CONTRACT_LABELS,
  type MintMaterialKey, type PledgeMaterialChangeEntry, type PledgeRecord,
} from '@/lib/warehouse-tokenization';

interface ReviewFileRow {
  key: string;
  label: string;
  kind: 'material' | 'lock' | 'contract';
  file?: { name: string; size?: number; dataUrl?: string; uploadedAt: string; uploadedBy?: string };
}

function fmtTime(iso?: string) {
  return iso ? new Date(iso).toLocaleString('zh-CN') : '—';
}

/**
 * 审核文件面板：五类创建材料 + 锁仓凭证逐行列示；includeContracts 时追加
 * 业务管理员审批时上传的审批合同文件（借款合同/质押合同/担保合同/其他）——
 * 供财务管理员放款核验时查看同一批文件（V9.37）。
 * @param receiptId 仓单 id（读 mintMaterials / pledge.lockVoucher）
 * @param pledgeId  关联质押单 id（缺省取当前 pledge——解押语境下即该仓单在押质押单）
 * @param title     面板标题（缺省按 includeContracts 自动取）
 */
export function ReceiptReviewFilesPanel({ receiptId, pledgeId, includeContracts = false, title }: {
  receiptId: string;
  pledgeId?: string;
  includeContracts?: boolean;
  title?: string;
}) {
  const [preview, setPreview] = useState<ReviewFileRow | null>(null);

  const view = getReceiptWithState(receiptId);
  if (!view) return null;
  const { receipt, state } = view;
  const pledge = pledgeId
    ? state.pledgeHistory.find((p) => p.id === pledgeId) || state.pledge
    : state.pledge;

  const contractFiles = includeContracts ? (pledge?.contracts || []) : [];
  const rows: ReviewFileRow[] = [
    // V9.50：质押材料快照优先（审的是提交轮副本），老记录/无快照回落创建存档
    ...MINT_MATERIAL_KEYS.map((k: MintMaterialKey) => ({
      key: k,
      label: MINT_MATERIAL_LABELS[k],
      kind: 'material' as const,
      file: pledge?.pledgeMaterials?.[k] ?? state.mintMaterials?.[k],
    })),
    {
      key: 'lock-voucher',
      label: '锁仓凭证（仓库上传）',
      kind: 'lock' as const,
      file: pledge?.lockVoucher,
    },
    ...(includeContracts
      ? (contractFiles.length > 0
          // 每份审批合同一行（同类型多份时序号后缀区分，如「其他合同文件 2」）
          ? contractFiles.map((c, i) => {
              const sameKind = contractFiles.filter((x) => x.kind === c.kind);
              const suffix = sameKind.length > 1 ? ` ${sameKind.indexOf(c) + 1}` : '';
              return {
                key: `contract-${c.kind}-${i}`,
                label: `${PLEDGE_CONTRACT_LABELS[c.kind]}（审批上传）${suffix}`,
                kind: 'contract' as const,
                file: c,
              };
            })
          : [{
              key: 'contracts-empty',
              label: '审批合同文件（业务管理员上传）',
              kind: 'contract' as const,
              file: undefined,
            }])
      : []),
  ];
  const uploadedCount = rows.filter((r) => r.file).length;
  const panelTitle = title ?? (includeContracts ? '审核文件（创建材料 + 锁仓凭证 + 审批合同）' : '审核文件（创建材料 + 锁仓凭证）');

  return (
    <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-xs font-medium text-sky-900 flex items-center gap-1.5">
          <Paperclip className="h-3.5 w-3.5" /> {panelTitle}
        </div>
        <div className="text-[11px] text-gray-400">{uploadedCount} / {rows.length} 已上传</div>
      </div>
      <div className="space-y-1.5">
        {rows.map((row) => (
          <div key={row.key} className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs ${row.file ? 'border-sky-200 bg-white' : 'border-dashed border-gray-200 bg-gray-50'}`}>
            <div className="flex items-center gap-2 min-w-0">
              {row.kind === 'lock'
                ? <Lock className={`h-3.5 w-3.5 shrink-0 ${row.file ? 'text-amber-600' : 'text-gray-300'}`} />
                : row.kind === 'contract'
                  ? <FileSignature className={`h-3.5 w-3.5 shrink-0 ${row.file ? 'text-violet-600' : 'text-gray-300'}`} />
                  : <FileText className={`h-3.5 w-3.5 shrink-0 ${row.file ? 'text-sky-600' : 'text-gray-300'}`} />}
              <span className="font-medium text-gray-700 shrink-0">{row.label}</span>
              {row.file ? (
                <span className="text-gray-400 truncate">
                  {row.file.name} · {row.file.size ? `${(row.file.size / 1024 / 1024).toFixed(1)} MB · ` : ''}{fmtTime(row.file.uploadedAt)}
                </span>
              ) : (
                <span className="text-gray-300">未上传</span>
              )}
            </div>
            {row.file && (
              <div className="flex items-center gap-1 shrink-0">
                <button type="button" className="text-sky-600 hover:text-sky-700 hover:underline text-[11px] inline-flex items-center" onClick={() => setPreview(row)}>
                  <Eye className="h-3 w-3 mr-0.5" /> 预览
                </button>
                <span className="text-gray-200">|</span>
                <button
                  type="button"
                  className="text-sky-600 hover:text-sky-700 hover:underline text-[11px] inline-flex items-center"
                  onClick={() => downloadMaterialFile({ name: row.file!.name, size: row.file!.size, dataUrl: row.file!.dataUrl, uploadedAt: row.file!.uploadedAt, uploadedBy: row.file!.uploadedBy })}
                >
                  <Download className="h-3 w-3 mr-0.5" /> 下载
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      {row0Complete(rows) && (
        <div className="text-[11px] text-emerald-700 flex items-center gap-1">
          <CheckCircle2 className="h-3 w-3" /> {includeContracts ? '创建材料、锁仓凭证与审批合同齐全' : '创建材料五类与锁仓凭证齐全'}
        </div>
      )}

      {/* 文件预览（真实文件内嵌渲染；无 dataUrl 走模拟文档键值行） */}
      <FilePreviewDialog
        open={preview !== null}
        onOpenChange={(open) => !open && setPreview(null)}
        title={preview ? `文件预览 · ${preview.label}` : '文件预览'}
        docLabel={preview ? `${preview.label}（${receipt.receiptNo}）` : '文件'}
        rows={preview && preview.file ? [
          ['文件类型', preview.label],
          ['仓单号', receipt.receiptNo],
          ['归属商家', receipt.ownerCompany],
          ['文件名', preview.file.name],
          ['文件大小', preview.file.size ? `${(preview.file.size / 1024 / 1024).toFixed(1)} MB` : '—'],
          ['上传时间', fmtTime(preview.file.uploadedAt)],
          ['上传人', preview.file.uploadedBy || '—'],
        ] : []}
        file={preview?.file ? ({ name: preview.file.name, size: preview.file.size, dataUrl: preview.file.dataUrl } as PreviewableFile) : null}
      />
    </div>
  );
}

function row0Complete(rows: ReviewFileRow[]): boolean {
  return rows.every((r) => r.file);
}

/**
 * 更新文件展示模块（V9.50 · 仅 SCF 质押审批弹窗）：列示本轮相对上一轮被替换/新增/删除的质押材料，
 * 逐项标「新上传」徽章（replaced=替换 / added=新增，均文案「新上传」，副文案区分），
 * 供金融机构复核。materialUpdateLog 为空（首轮提交或本轮无材料变更）时整块不渲染。
 */
export function PledgeMaterialUpdatesPanel({ pledge, receiptNo }: {
  pledge: PledgeRecord;
  receiptNo: string;
}) {
  const [preview, setPreview] = useState<{ label: string; file: { name: string; size?: number; dataUrl?: string; uploadedAt: string; uploadedBy?: string } } | null>(null);
  const log = pledge.materialUpdateLog ?? [];
  if (log.length === 0) return null;

  const resolveFile = (entry: PledgeMaterialChangeEntry) => {
    if (entry.key.startsWith('extra:')) {
      return pledge.extraMaterials?.find((f) => f.id === entry.key.slice('extra:'.length)) ?? null;
    }
    return pledge.pledgeMaterials?.[entry.key as MintMaterialKey] ?? null;
  };

  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50/60 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-xs font-medium text-amber-900 flex items-center gap-1.5">
          <FilePlus2 className="h-3.5 w-3.5" /> 更新文件展示模块 · 本轮新上传/替换材料
        </div>
        <span className="text-[11px] text-gray-400">共 {log.length} 项变更</span>
      </div>
      <div className="space-y-1.5">
        {log.map((entry) => {
          const file = resolveFile(entry);
          const kindLabel = entry.kind === 'removed' ? '已移除' : entry.kind === 'added' ? '新增' : '替换';
          const badge = entry.kind === 'removed'
            ? 'bg-gray-100 text-gray-500 border-gray-200'
            : 'bg-amber-100 text-amber-700 border-amber-200';
          return (
            <div key={entry.key} className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs ${file ? 'border-amber-200 bg-white' : 'border-dashed border-gray-200 bg-gray-50'}`}>
              <div className="flex items-center gap-2 min-w-0">
                <FileText className={`h-3.5 w-3.5 shrink-0 ${file ? 'text-amber-600' : 'text-gray-300'}`} />
                <span className="font-medium text-gray-700 shrink-0">{entry.label}</span>
                <span className="text-gray-400 truncate">
                  {file ? `${file.name} · ${file.size ? `${(file.size / 1024 / 1024).toFixed(1)} MB · ` : ''}${fmtTime(file.uploadedAt)}` : '已移除（本轮未包含）'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Badge className={`text-[10px] font-medium ${badge}`}>新上传 · {kindLabel}</Badge>
                {file && (
                  <>
                    <button type="button" className="text-sky-600 hover:text-sky-700 hover:underline text-[11px] inline-flex items-center" onClick={() => setPreview({ label: entry.label, file })}>
                      <Eye className="h-3 w-3 mr-0.5" /> 预览
                    </button>
                    <span className="text-gray-200">|</span>
                    <button type="button" className="text-sky-600 hover:text-sky-700 hover:underline text-[11px] inline-flex items-center" onClick={() => downloadMaterialFile(file)}>
                      <Download className="h-3 w-3 mr-0.5" /> 下载
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <FilePreviewDialog
        open={preview !== null}
        onOpenChange={(open) => !open && setPreview(null)}
        title={preview ? `更新材料预览 · ${preview.label}` : '更新材料预览'}
        docLabel={preview ? `${preview.label}（${receiptNo}）` : '文件'}
        rows={preview ? [
          ['文件类型', preview.label],
          ['仓单号', receiptNo],
          ['文件名', preview.file.name],
          ['文件大小', preview.file.size ? `${(preview.file.size / 1024 / 1024).toFixed(1)} MB` : '—'],
          ['上传时间', fmtTime(preview.file.uploadedAt)],
          ['上传人', preview.file.uploadedBy || '—'],
        ] : []}
        file={preview?.file ? ({ name: preview.file.name, size: preview.file.size, dataUrl: preview.file.dataUrl } as PreviewableFile) : null}
      />
    </div>
  );
}
