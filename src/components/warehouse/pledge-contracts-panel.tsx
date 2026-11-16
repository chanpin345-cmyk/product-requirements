'use client';

import { useState } from 'react';
import { FileSignature } from 'lucide-react';
import { getReceiptWithState, PLEDGE_CONTRACT_LABELS, type PledgeContractFile } from '@/lib/warehouse-tokenization';
import { downloadMaterialFile } from '@/components/warehouse/mint-materials';
import { FilePreviewDialog } from '@/components/warehouse/file-preview';

/**
 * 质押审批合同面板（V9.77）：金融机构业务专员初审上传的审批合同（借款/质押/担保/其他）
 * 逐行展示，商户与其他金融机构管理员均可预览、下载。contracts-only——不混排创建材料/锁仓凭证。
 * pledgeId 缺省取当前在押（state.pledge），指定时定位历史某笔（state.pledgeHistory）。
 */
export function PledgeContractsPanel({ receiptId, pledgeId, title }: {
  receiptId: string;
  pledgeId?: string;
  title?: string;
}) {
  const [preview, setPreview] = useState<{ kindLabel: string; file: PledgeContractFile } | null>(null);

  const view = getReceiptWithState(receiptId);
  if (!view) return null;
  const { state } = view;
  const pledge = pledgeId
    ? state.pledgeHistory.find((p) => p.id === pledgeId) || state.pledge
    : state.pledge;
  const contracts: PledgeContractFile[] = pledge?.contracts ?? [];

  // 同类型多份时序号后缀区分（如「其他合同文件 2」）
  const labeled = contracts.map((c, i) => {
    const sameKind = contracts.filter((x) => x.kind === c.kind);
    const suffix = sameKind.length > 1 ? ` ${sameKind.indexOf(c) + 1}` : '';
    return { key: `${c.kind}-${i}`, kindLabel: `${PLEDGE_CONTRACT_LABELS[c.kind]}${suffix}`, file: c };
  });

  return (
    <>
      <div className="rounded-lg border border-violet-200 bg-violet-50/40 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-xs font-medium text-violet-900 flex items-center gap-1.5">
            <FileSignature className="h-3.5 w-3.5 text-violet-600" /> {title ?? '审批合同（金融机构审批上传 · 可预览下载）'}
          </div>
          {labeled.length > 0 && <div className="text-[11px] text-gray-400">{labeled.length} 份</div>}
        </div>
        {/* V9.77 修订：合同归属质押单（一笔质押的合同与它绑定） */}
        {pledge && (
          <div className="text-[11px] text-gray-500 flex items-center gap-1 flex-wrap">
            归属质押单 <span className="font-mono font-medium text-gray-700">{pledge.id}</span>
            {pledge.approvedAt && <span className="text-gray-400">· 审批通过 {new Date(pledge.approvedAt).toLocaleString('zh-CN')}</span>}
          </div>
        )}
        {labeled.length === 0 ? (
          <div className="rounded-md border border-dashed border-gray-200 bg-gray-50 px-2.5 py-2 text-xs text-gray-400">暂无审批合同</div>
        ) : (
          <div className="space-y-1.5">
            {labeled.map(({ key, kindLabel, file }) => (
              <div key={key} className="flex items-center justify-between gap-2 rounded-md border border-violet-200 bg-white px-2.5 py-1.5 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200 shrink-0 whitespace-nowrap">{kindLabel}</span>
                  <span className="text-gray-700 truncate">{file.name}{file.size ? <span className="text-gray-400"> · {(file.size / 1024 / 1024).toFixed(1)} MB</span> : ''}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" className="text-sky-600 hover:underline" onClick={() => setPreview({ kindLabel, file })}>预览</button>
                  <span className="text-gray-200">|</span>
                  <button type="button" className="text-sky-600 hover:underline" onClick={() => downloadMaterialFile(file)}>下载</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {preview && (
        <FilePreviewDialog
          open
          onOpenChange={(open) => { if (!open) setPreview(null); }}
          title={`合同预览 · ${preview.kindLabel}`}
          docLabel={`${preview.kindLabel}（${view.receipt.receiptNo}）`}
          rows={[
            ['合同类型', preview.kindLabel],
            ['仓单号', view.receipt.receiptNo],
            ['归属商家', view.receipt.ownerCompany],
            ['文件名', preview.file.name],
            ['文件大小', preview.file.size ? `${(preview.file.size / 1024 / 1024).toFixed(1)} MB` : '—'],
            ['上传时间', new Date(preview.file.uploadedAt).toLocaleString('zh-CN')],
            ['上传人', preview.file.uploadedBy || '金融机构业务专员'],
          ]}
          file={{ name: preview.file.name, size: preview.file.size, dataUrl: preview.file.dataUrl }}
        />
      )}
    </>
  );
}
