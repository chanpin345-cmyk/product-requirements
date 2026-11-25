'use client';

/**
 * WMS 凭证页共享工作区（V9.32）——「锁仓凭证」「解锁仓凭证」两个菜单页共用：
 * mode=lock：待提供锁仓凭证（质押申请单，上传凭证 / 回执锁仓失败）；
 * mode=unlock：待提供解锁仓凭证（解押申请单，上传凭证）。
 * 待办清单支持搜索（仓单号/单号/商家名称）与分页；
 * 已交凭证改为超链接入口，点击进入独立记录页（/wms/{mode}-vouchers/submitted，搜索+分页）。
 * 数据经 warehouse-tokenization 数据层读写，useWarehouseTokenizationSignal 跨页实时刷新。
 */

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle, CheckCircle2, ChevronRight, Download, Eye, FileText,
  Lock, PackageOpen, Search, Unlock, Upload, Wand2, XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { FilePreviewDialog, type PreviewableFile } from '@/components/warehouse/file-preview';
import { downloadMaterialFile } from '@/components/warehouse/mint-materials';
import { DataPagination } from '@/components/common/data-pagination';
import { formatReceiptValue, formatTokenAmount, type WarehouseReceipt } from '@/lib/warehouse-receipts';
import {
  getAllReceiptsWithState, useWarehouseTokenizationSignal,
  submitLockVoucher, reportLockFailure, submitUnlockVoucher,
  submitPledgeCancelUnlockVoucher,
  formatRemainingShelfDays,
  type ItemSelection, type PledgeRecord, type RedemptionRecord,
  type WarehouseVoucherFile,
} from '@/lib/warehouse-tokenization';

const MAX_FILE_BYTES = 200 * 1024 * 1024;
const OPERATOR = '金融机构无锡仓 · 保税仓管理员';
const PAGE_SIZE = 10;

/** 已交凭证行 */
export interface VoucherRow {
  key: string;
  kind: 'lock' | 'unlock';
  receiptNo: string;
  recordId: string;
  file: WarehouseVoucherFile;
}

/** 待锁仓行 / 待解锁行 */
export interface LockPendingRow { receipt: WarehouseReceipt; pledge: PledgeRecord; tokenSymbol?: string }
export interface UnlockPendingRow { receipt: WarehouseReceipt; redemption: RedemptionRecord }

/** V9.71 质押撤销解锁待办行：用户撤销被驳回质押申请，仓库解除锁仓中 */
export interface PledgeCancelRow { receipt: WarehouseReceipt; pledge: PledgeRecord }


/** 读取文件为 dataUrl（>2MB 仅记元信息，预览走模拟文档）——与 mint-materials 同口径 */
async function readFileAsDataUrl(f: File): Promise<string | undefined> {
  if (f.size > 2 * 1024 * 1024) return undefined;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(f);
  });
}

function fmtTime(iso?: string) {
  return iso ? new Date(iso).toLocaleString('zh-CN') : '—';
}

/**
 * WMS 凭证数据 hook（工作区与已交记录页共用）：
 * 返回待锁仓 / 待解锁 / 已交锁仓凭证 / 已交解锁仓凭证四组数据，signal 驱动跨页实时刷新。
 */
export function useWmsVoucherData() {
  const signal = useWarehouseTokenizationSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const data = useMemo(() => {
    const empty = {
      mounted: false,
      lockRows: [] as LockPendingRow[],
      unlockRows: [] as UnlockPendingRow[],
      pledgeCancelRows: [] as PledgeCancelRow[],
      lockVouchers: [] as VoucherRow[],
      unlockVouchers: [] as VoucherRow[],
    };
    if (!mounted) return empty;
    const all = getAllReceiptsWithState();
    const lock: LockPendingRow[] = [];
    const unlock: UnlockPendingRow[] = [];
    const pledgeCancelRows: PledgeCancelRow[] = [];
    const lockVouchers: VoucherRow[] = [];
    const unlockVouchers: VoucherRow[] = [];
    all.forEach(({ receipt, state }) => {
      state.pledgeHistory.forEach((p) => {
        if (p.lockStatus === 'pending') lock.push({ receipt, pledge: p, tokenSymbol: state.mintDelivery?.tokenSymbol });
        // V9.71 质押撤销解锁：用户撤销被驳回质押申请，仓库上传解锁凭证完成撤销
        if (p.approvalStatus === 'cancelled' && p.cancelUnlockPending) pledgeCancelRows.push({ receipt, pledge: p });
        // 已交锁仓凭证：仅 locked（failed 不显示凭证）
        if (p.lockVoucher && p.lockStatus === 'locked') {
          lockVouchers.push({ key: `lock-${p.id}`, kind: 'lock', receiptNo: p.receiptNo, recordId: p.id, file: p.lockVoucher });
        }
        // V9.86 撤销完成凭证：质押撤销的解锁仓凭证同入「已交解锁仓凭证」留痕
        if (p.cancelUnlockVoucher) {
          unlockVouchers.push({ key: `pledge-cancel-${p.id}`, kind: 'unlock', receiptNo: p.receiptNo, recordId: p.id, file: p.cancelUnlockVoucher });
        }
      });
      state.redemptionHistory.forEach((r) => {
        if (r.approvalStatus === 'awaiting_unlock') unlock.push({ receipt, redemption: r });
        if (r.unlockVoucher) {
          unlockVouchers.push({ key: `unlock-${r.id}`, kind: 'unlock', receiptNo: r.receiptNo, recordId: r.id, file: r.unlockVoucher });
        }
      });
    });
    lock.sort((a, b) => b.pledge.startedAt.localeCompare(a.pledge.startedAt));
    unlock.sort((a, b) => (b.redemption.settledAt || '').localeCompare(a.redemption.settledAt || ''));
    lockVouchers.sort((a, b) => b.file.uploadedAt.localeCompare(a.file.uploadedAt));
    unlockVouchers.sort((a, b) => b.file.uploadedAt.localeCompare(a.file.uploadedAt));
    pledgeCancelRows.sort((a, b) => (b.pledge.cancelledAt || '').localeCompare(a.pledge.cancelledAt || ''));
    return { mounted: true, lockRows: lock, unlockRows: unlock, pledgeCancelRows, lockVouchers, unlockVouchers };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, signal]);

  return data;
}

/** 锁定/解锁商品明细 chips（与质押池页同口径：品名（批次）× 数量单位 · 效期 · 剩余效期） */
function ItemChips({ label, items }: { label: string; items: ItemSelection[] }) {
  if (!items?.length) return null;
  return (
    <div className="flex items-start gap-1.5 flex-wrap mt-2">
      <span className="text-xs text-gray-400 shrink-0">{label}：</span>
      {items.map((li, idx) => (
        <Badge key={`${li.itemName}-${idx}`} variant="outline" className="bg-white text-[11px] font-normal text-gray-600">
          {li.itemName}（{li.batchNo || '无批次'}）× {li.quantity}{li.unit} · 效期 {li.expiryDate} · {formatRemainingShelfDays(li.expiryDate)}
        </Badge>
      ))}
    </div>
  );
}

/** 字段键值格（卡片信息栅格） */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-gray-400">{label}</div>
      <div className="text-xs text-gray-800 mt-0.5 break-words">{children}</div>
    </div>
  );
}

/**
 * 凭证上传弹窗（锁仓/解锁仓共用）：文件选择（.pdf/.png/.jpg/.jpeg/.webp，>200MB 拦截）
 * + 已选文件回显 + 凭证编号选填（编号拼入凭证文件名，落库后可在预览/下载中追溯）。
 * onConfirm 返回 true 表示数据层落库成功（弹窗由父级关闭）。
 */
function VoucherUploadDialog({ open, onOpenChange, title, hint, noPlaceholder, onConfirm, withEReceipt = false }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  hint: string;
  noPlaceholder: string;
  onConfirm: (voucher: WarehouseVoucherFile, extras?: { eReceipt?: WarehouseVoucherFile; lockVoucherCode?: string; eReceiptCode?: string }) => boolean;
  /** V9.114 锁仓场景：额外上传电子仓单凭证（选传）+ 两类凭证编码（非必填） */
  withEReceipt?: boolean;
}) {
  const [picked, setPicked] = useState<{ name: string; size: number; dataUrl?: string } | null>(null);
  const [voucherNo, setVoucherNo] = useState('');
  const [eReceiptPicked, setEReceiptPicked] = useState<{ name: string; size: number; dataUrl?: string } | null>(null);
  const [eReceiptNo, setEReceiptNo] = useState('');
  const [busy, setBusy] = useState(false);

  // 每次打开重置选择态
  useEffect(() => {
    if (open) { setPicked(null); setVoucherNo(''); setEReceiptPicked(null); setEReceiptNo(''); setBusy(false); }
  }, [open]);

  /** 演示预填：一键填入拟真演示凭证（无本地文件也可完整演示上传流程） */
  const handleDemoFill = () => {
    const isLock = /锁仓/.test(title);
    const seq = String(Math.floor(Math.random() * 900) + 100);
    setVoucherNo(`WMS-${isLock ? 'LOCK' : 'UNLOCK'}-2026-${seq}`);
    setPicked({
      name: isLock ? `WMS-LOCK-2026-${seq}_锁仓凭证_封存照片.pdf` : `WMS-UNLOCK-2026-${seq}_出库放行单.pdf`,
      size: 486_000,
      dataUrl: undefined,
    });
    toast.info('已填入演示凭证', { description: '文件与凭证编号为拟真演示数据，可直接确认上传' });
  };

  const handlePick = async (f: File | undefined, target: 'main' | 'eReceipt') => {
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) {
      toast.error('单文件不能超过 200MB');
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await readFileAsDataUrl(f);
      if (target === 'main') setPicked({ name: f.name, size: f.size, dataUrl });
      else setEReceiptPicked({ name: f.name, size: f.size, dataUrl });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = () => {
    if (!picked) {
      toast.error('请先选择凭证文件');
      return;
    }
    const no = voucherNo.trim();
    const voucher: WarehouseVoucherFile = {
      name: no ? `${no}_${picked.name}` : picked.name,
      size: picked.size,
      dataUrl: picked.dataUrl,
      uploadedAt: new Date().toISOString(),
      uploadedBy: OPERATOR,
    };
    const eNo = eReceiptNo.trim();
    const eReceipt: WarehouseVoucherFile | undefined = withEReceipt && eReceiptPicked ? {
      name: eNo ? `${eNo}_${eReceiptPicked.name}` : eReceiptPicked.name,
      size: eReceiptPicked.size,
      dataUrl: eReceiptPicked.dataUrl,
      uploadedAt: new Date().toISOString(),
      uploadedBy: OPERATOR,
    } : undefined;
    const extras = withEReceipt ? { eReceipt, lockVoucherCode: no || undefined, eReceiptCode: eNo || undefined } : undefined;
    const ok = onConfirm(voucher, extras);
    if (ok) { setPicked(null); setVoucherNo(''); setEReceiptPicked(null); setEReceiptNo(''); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5 text-amber-600" />
            {title}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-xs text-gray-500 leading-relaxed">{hint}</p>
          <div className="space-y-2">
            <Label>凭证文件 <span className="text-red-500">*</span></Label>
            <label className={`flex items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-6 text-sm cursor-pointer transition-colors ${picked ? 'border-amber-300 bg-amber-50/60 text-amber-800' : 'border-gray-300 bg-gray-50 text-gray-500 hover:border-amber-300 hover:bg-amber-50/40'}`}>
              {busy ? '读取中…' : picked ? <><CheckCircle2 className="h-4 w-4 text-amber-600" />{picked.name}{`（${(picked.size / 1024 / 1024).toFixed(1)} MB）`}</> : <><FileText className="h-4 w-4" />点击选择 PDF / 图片文件（单文件不超过 200MB）</>}
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                className="hidden"
                disabled={busy}
                onChange={(e) => { void handlePick(e.target.files?.[0], 'main'); e.target.value = ''; }}
              />
            </label>
          </div>
          <div className="space-y-2">
            <Label htmlFor="wms-voucher-no">凭证编号（选填）</Label>
            <Input
              id="wms-voucher-no"
              value={voucherNo}
              onChange={(e) => setVoucherNo(e.target.value)}
              placeholder={noPlaceholder}
            />
          </div>
          {/* V9.114 锁仓场景：电子仓单凭证（选传）+ 电子仓单凭证编码（非必填） */}
          {withEReceipt && (
            <>
              <div className="space-y-2">
                <Label>电子仓单凭证（选传）</Label>
                <label className={`flex items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-5 text-sm cursor-pointer transition-colors ${eReceiptPicked ? 'border-violet-300 bg-violet-50/60 text-violet-800' : 'border-gray-300 bg-gray-50 text-gray-500 hover:border-violet-300 hover:bg-violet-50/40'}`}>
                  {busy ? '读取中…' : eReceiptPicked ? <><CheckCircle2 className="h-4 w-4 text-violet-600" />{eReceiptPicked.name}{`（${(eReceiptPicked.size / 1024 / 1024).toFixed(1)} MB）`}</> : <><FileText className="h-4 w-4" />点击选择电子仓单凭证文件（PDF / 图片）</>}
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    disabled={busy}
                    onChange={(e) => { void handlePick(e.target.files?.[0], 'eReceipt'); e.target.value = ''; }}
                  />
                </label>
              </div>
              <div className="space-y-2">
                <Label htmlFor="wms-ereceipt-no">电子仓单凭证编码（选填）</Label>
                <Input
                  id="wms-ereceipt-no"
                  value={eReceiptNo}
                  onChange={(e) => setEReceiptNo(e.target.value)}
                  placeholder="如 ER-2026-0001"
                />
              </div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
          {/* V9.110 演示预填：一键填入演示凭证 */}
          <Button variant="ghost" className="text-emerald-700" onClick={handleDemoFill}>
            <Wand2 className="h-4 w-4 mr-1" /> 演示填充
          </Button>
          <Button className="bg-amber-600 hover:bg-amber-700 text-white" onClick={handleConfirm} disabled={busy || !picked}>
            确认上传
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** 回执锁仓失败弹窗（失败理由必填） */
function LockFailDialog({ open, onOpenChange, title, onConfirm }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  onConfirm: (reason: string) => boolean;
}) {
  const [reason, setReason] = useState('');
  useEffect(() => { if (open) setReason(''); }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-600" />
            {title}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="wms-fail-reason">失败理由 <span className="text-red-500">*</span></Label>
          <Textarea
            id="wms-fail-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="如：现场核验批次效期不符，拒绝锁仓"
            rows={3}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
          {/* V9.110 演示预填：一键填入演示失败理由 */}
          <Button variant="ghost" className="text-emerald-700" onClick={() => setReason('现场核验批次效期不符，拒绝锁仓——请发行方核对后重新发起')}>
            <Wand2 className="h-4 w-4 mr-1" /> 演示填充
          </Button>
          <Button
            variant="destructive"
            disabled={!reason.trim()}
            onClick={() => { if (onConfirm(reason.trim())) setReason(''); }}
          >
            确认回执锁仓失败
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** 凭证行预览弹窗（工作区与记录页共用） */
export function VoucherPreviewDialog({ row, onClose }: { row: VoucherRow | null; onClose: () => void }) {
  return (
    <FilePreviewDialog
      open={row !== null}
      onOpenChange={(open) => !open && onClose()}
      title={row ? `${row.kind === 'lock' ? '锁仓凭证' : '解锁仓凭证'}预览 · ${row.receiptNo}` : '凭证预览'}
      docLabel={row ? `${row.kind === 'lock' ? '锁仓凭证' : '解锁仓凭证'}（金融机构无锡仓 WMS）` : '凭证'}
      rows={row ? [
        ['凭证类型', row.kind === 'lock' ? '锁仓凭证' : '解锁仓凭证'],
        ['仓单号', row.receiptNo],
        [row.kind === 'lock' ? '质押单号' : '解押单号', row.recordId],
        ['文件名', row.file.name],
        ['文件大小', row.file.size ? `${(row.file.size / 1024 / 1024).toFixed(1)} MB` : '—'],
        ['上传时间', fmtTime(row.file.uploadedAt)],
        ['上传人', row.file.uploadedBy || '—'],
      ] : []}
      file={row ? ({ name: row.file.name, size: row.file.size, dataUrl: row.file.dataUrl } as PreviewableFile) : null}
    />
  );
}

/** 已交凭证单行（记录页列表项） */
function VoucherRecordRow({ row, onPreview }: { row: VoucherRow; onPreview: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <Badge variant="outline" className={`shrink-0 text-[11px] font-medium ${row.kind === 'lock' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>
          {row.kind === 'lock' ? '锁仓凭证' : '解锁仓凭证'}
        </Badge>
        <span className="font-mono text-xs text-gray-600 shrink-0">{row.receiptNo}</span>
        <span className="font-mono text-[11px] text-gray-400 shrink-0">{row.recordId}</span>
        <div className="min-w-0">
          <div className="text-sm font-medium text-gray-800 truncate">{row.file.name}</div>
          <div className="text-[11px] text-gray-500 truncate">
            {row.file.size ? `${(row.file.size / 1024 / 1024).toFixed(1)} MB` : '—'} · 上传于 {fmtTime(row.file.uploadedAt)} · {row.file.uploadedBy}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={onPreview}>
          <Eye className="h-3.5 w-3.5 mr-1" /> 预览
        </Button>
        <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => downloadMaterialFile(row.file)}>
          <Download className="h-3.5 w-3.5 mr-1" /> 下载
        </Button>
      </div>
    </div>
  );
}

/**
 * 已交凭证记录页（V9.32）：搜索（仓单号/单号/文件名）+ 分页 + 预览/下载。
 * 锁仓 / 解锁两页共用，由 mode 决定数据源与文案。
 */
export function VoucherRecordsPage({ mode }: { mode: 'lock' | 'unlock' }) {
  const { mounted, lockVouchers, unlockVouchers } = useWmsVoucherData();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [previewRow, setPreviewRow] = useState<VoucherRow | null>(null);

  const isLock = mode === 'lock';
  const all = isLock ? lockVouchers : unlockVouchers;
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter((v) => v.receiptNo.toLowerCase().includes(q) || v.recordId.toLowerCase().includes(q) || v.file.name.toLowerCase().includes(q));
  }, [all, search]);
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/wms/${isLock ? 'lock' : 'unlock'}-vouchers`}
          className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-amber-700 transition-colors w-fit mb-2"
        >
          <ChevronRight className="h-3.5 w-3.5 rotate-180" /> 返回{isLock ? '锁仓凭证' : '解锁仓凭证'}
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <FileText className="h-6 w-6 text-emerald-600" />
          已交{isLock ? '锁仓' : '解锁仓'}凭证记录
        </h1>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-base">凭证列表（{filtered.length}{search.trim() ? ` / 共 ${all.length}` : ''}）</CardTitle>
            <div className="relative w-full sm:max-w-xs">
              <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="搜索：仓单号 / 单号 / 文件名"
                className="h-9 pl-8 text-sm"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {!mounted ? (
            <div className="py-10 text-center text-sm text-gray-400">正在加载凭证记录…</div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-400">{search.trim() ? '没有匹配「' + search.trim() + '」的凭证' : '暂无已交凭证'}</div>
          ) : (
            pageRows.map((row) => <VoucherRecordRow key={row.key} row={row} onPreview={() => setPreviewRow(row)} />)
          )}
          <DataPagination currentPage={page} pageSize={PAGE_SIZE} totalItems={filtered.length} onPageChange={setPage} />
        </CardContent>
      </Card>

      <VoucherPreviewDialog row={previewRow} onClose={() => setPreviewRow(null)} />
    </div>
  );
}

/** 凭证页共享工作区：待办清单（搜索+分页）+ 已交凭证超链接入口 + 上传/失败回执/预览弹窗 */
export function VoucherWorkspace({ mode }: { mode: 'lock' | 'unlock' }) {
  const { mounted, lockRows, unlockRows, pledgeCancelRows, lockVouchers, unlockVouchers } = useWmsVoucherData();

  // 弹窗目标态（非空即打开）
  const [lockTarget, setLockTarget] = useState<LockPendingRow | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<UnlockPendingRow | null>(null);
  // V9.71 质押撤销解锁目标
  const [pledgeCancelTarget, setPledgeCancelTarget] = useState<PledgeCancelRow | null>(null);
  const [failTarget, setFailTarget] = useState<LockPendingRow | null>(null);
  // 待办清单搜索 + 分页（V9.32）
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const handleLockConfirm = (t: LockPendingRow, voucher: WarehouseVoucherFile, extras?: { eReceipt?: WarehouseVoucherFile; lockVoucherCode?: string; eReceiptCode?: string }) => {
    const next = submitLockVoucher(t.receipt.id, t.pledge.id, voucher, OPERATOR, extras);
    if (!next) {
      toast.error('上传失败', { description: '该质押申请状态已变更（非待锁仓），请刷新后重试' });
      return false;
    }
    toast.success('锁仓凭证已上传 · 该质押申请已进入金融机构审批');
    setLockTarget(null);
    return true;
  };

  const handleFailConfirm = (t: LockPendingRow, reason: string) => {
    const next = reportLockFailure(t.receipt.id, t.pledge.id, reason, OPERATOR);
    if (!next) {
      toast.error('回执失败', { description: '该质押申请状态已变更（非待锁仓），请刷新后重试' });
      return false;
    }
    toast.success('已回执锁仓失败 · 货物回「可质押」，发行方可修改后重新发起');
    setFailTarget(null);
    return true;
  };

  const handleUnlockConfirm = (t: UnlockPendingRow, voucher: WarehouseVoucherFile) => {
    const next = submitUnlockVoucher(t.receipt.id, t.redemption.id, voucher, OPERATOR);
    if (!next) {
      toast.error('上传失败', { description: '该解押申请状态已变更（非待解锁），请刷新后重试' });
      return false;
    }
    toast.success('解锁仓凭证已上传 · 货权已释放，解质押流程完成');
    setUnlockTarget(null);
    return true;
  };

  // V9.71 质押撤销解锁：仓库上传解锁凭证，完成用户撤销质押单需求
  const handlePledgeCancelUnlockConfirm = (t: PledgeCancelRow, voucher: WarehouseVoucherFile) => {
    const next = submitPledgeCancelUnlockVoucher(t.receipt.id, t.pledge.id, voucher, OPERATOR);
    if (!next) {
      toast.error('上传失败', { description: '该撤销申请状态已变更，请刷新后重试' });
      return false;
    }
    toast.success('解锁仓凭证已上传 · 质押撤销完成，货物回「可质押」');
    setPledgeCancelTarget(null);
    return true;
  };

  const isLock = mode === 'lock';
  // V9.86 解锁页：待办 = 常规待解锁 + 质押撤销解锁（合并一个卡统一搜索分页）
  const pendingAll = isLock ? lockRows : [...unlockRows, ...pledgeCancelRows];
  const submittedCount = isLock ? lockVouchers.length : unlockVouchers.length;
  const PageIcon = isLock ? Lock : Unlock;

  const filteredPending = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pendingAll;
    if (isLock) {
      return (pendingAll as LockPendingRow[]).filter(({ receipt, pledge }) =>
        receipt.receiptNo.toLowerCase().includes(q) || receipt.name.toLowerCase().includes(q) || pledge.id.toLowerCase().includes(q) || receipt.ownerCompany.toLowerCase().includes(q));
    }
    // V9.86 解锁页合并行：常规行按解押单号、撤销行按质押单号过滤
    return (pendingAll as (UnlockPendingRow | PledgeCancelRow)[]).filter((row) =>
      'redemption' in row
        ? row.redemption.id.toLowerCase().includes(q) || row.receipt.receiptNo.toLowerCase().includes(q) || row.receipt.name.toLowerCase().includes(q) || row.receipt.ownerCompany.toLowerCase().includes(q)
        : row.pledge.id.toLowerCase().includes(q) || row.receipt.receiptNo.toLowerCase().includes(q) || row.receipt.name.toLowerCase().includes(q) || row.receipt.ownerCompany.toLowerCase().includes(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, lockRows, unlockRows, pledgeCancelRows, isLock, pendingAll]);
  const pageRows = filteredPending.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (!mounted) return <div className="py-16 text-center text-sm text-gray-400">正在加载仓库凭证指令…</div>;

  return (
    <div className="space-y-6">
      {/* 页头 */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <PageIcon className={`h-6 w-6 ${isLock ? 'text-amber-600' : 'text-blue-600'}`} />
          {isLock ? '锁仓凭证' : '解锁仓凭证'}
        </h1>
      </div>

      {/* 统计卡 */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-xs text-gray-500"><PageIcon className={`h-3.5 w-3.5 ${isLock ? 'text-amber-600' : 'text-blue-600'}`} />{isLock ? '待锁仓' : '待解锁凭证'}</div>
            <div className="text-2xl font-bold text-gray-900 mt-1">{pendingAll.length} <span className="text-sm font-normal text-gray-400">{isLock ? '笔质押申请' : '笔解押申请'}</span></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-xs text-gray-500"><FileText className="h-3.5 w-3.5 text-emerald-600" />已交{isLock ? '锁仓' : '解锁仓'}凭证</div>
            <div className="text-2xl font-bold text-gray-900 mt-1">{submittedCount} <span className="text-sm font-normal text-gray-400">份留痕可查</span></div>
          </CardContent>
        </Card>
      </div>

      {/* 待办清单（搜索 + 分页） */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-base flex items-center gap-2">
              <PageIcon className={`h-4 w-4 ${isLock ? 'text-amber-600' : 'text-blue-600'}`} />
              待提供{isLock ? '锁仓' : '解锁仓'}凭证{!isLock && pledgeCancelRows.length > 0 && <span className="text-[11px] font-normal text-red-500">（含质押撤销解除锁仓 {pledgeCancelRows.length} 笔）</span>}
              <Badge className={`font-normal ${isLock ? 'bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-100' : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-50'}`}>{filteredPending.length}{search.trim() ? ` / 共 ${pendingAll.length}` : ''}</Badge>
            </CardTitle>
            <div className="relative w-full sm:max-w-xs">
              <Search className="h-3.5 w-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder={isLock ? '搜索：仓单号 / 质押单号 / 商家名称' : '搜索：仓单号 / 解押单号 / 商家名称'}
                className="h-9 pl-8 text-sm"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {filteredPending.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-400 flex flex-col items-center gap-2">
              <PackageOpen className="h-8 w-8 text-gray-300" />
              {search.trim()
                ? '没有匹配的待办申请'
                : isLock ? '暂无待锁仓的质押申请' : '暂无待解锁的解押申请（含质押撤销解除锁仓）'}
            </div>
          ) : isLock ? (pageRows as LockPendingRow[]).map(({ receipt, pledge }) => (
            <div key={pledge.id} className="rounded-lg border border-amber-200 bg-amber-50/30 p-4">
              <div className="flex items-start justify-between gap-3">
                {/* V9.87 修订三：质押单号/归属仓单/归属商家/申请发起方/发起时间（质押数字凭证与数字凭证符号属金融机构口径，保税仓锁仓只对品核对商品） */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-4 gap-y-3 min-w-0">
                  <Field label="质押单号"><span className="font-mono">{pledge.id}</span></Field>
                  <Field label="归属仓单"><span className="font-mono">{receipt.receiptNo}</span></Field>
                  <Field label="归属商家">{receipt.ownerCompany}</Field>
                  <Field label="申请发起方">商户（发行方）</Field>
                  <Field label="发起时间">{fmtTime(pledge.startedAt)}</Field>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                  <Button
                    variant="outline" size="sm"
                    className="h-8 text-xs border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                    onClick={() => setFailTarget({ receipt, pledge })}
                  >
                    <AlertTriangle className="h-3.5 w-3.5 mr-1" /> 回执锁仓失败
                  </Button>
                  <Button
                    size="sm"
                    className="h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white"
                    onClick={() => setLockTarget({ receipt, pledge })}
                  >
                    <Upload className="h-3.5 w-3.5 mr-1" /> 上传锁仓凭证
                  </Button>
                </div>
              </div>
              <ItemChips label="锁定商品" items={pledge.lockedItems} />
            </div>
          )) : (pageRows as (UnlockPendingRow | PledgeCancelRow)[]).map((row) =>
            'redemption' in row ? (() => {
              const { receipt, redemption } = row;
              return (
            <div key={redemption.id} className="rounded-lg border border-blue-200 bg-blue-50/30 p-4">
              <div className="flex items-start justify-between gap-3">
                {/* V9.87 修订二：解押单号/归属质押单/归属仓单/归属商家/申请发起方/发起时间 + 解锁商品（金额/日期/TxHash 属金融机构口径，保税仓侧不需要） */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-3 min-w-0">
                  <Field label="解押单号"><span className="font-mono">{redemption.id}</span></Field>
                  <Field label="归属质押单"><span className="font-mono">{redemption.pledgeId || '—'}</span></Field>
                  <Field label="归属仓单"><span className="font-mono">{receipt.receiptNo}</span></Field>
                  <Field label="归属商家">{receipt.ownerCompany}</Field>
                  <Field label="申请发起方">商户（发行方）</Field>
                  <Field label="发起时间">{fmtTime(redemption.redeemedAt)}</Field>
                </div>
                <div className="shrink-0">
                  <Button
                    size="sm"
                    className="h-8 text-xs bg-amber-600 hover:bg-amber-700 text-white"
                    onClick={() => setUnlockTarget({ receipt, redemption })}
                  >
                    <Upload className="h-3.5 w-3.5 mr-1" /> 上传解锁仓凭证
                  </Button>
                </div>
              </div>
              <ItemChips label="解锁商品" items={redemption.unlockedItems} />
            </div>
              );
            })() : (() => {
              const { receipt, pledge } = row;
              return (
            <div key={pledge.id} className="rounded-lg border border-red-200 bg-red-50/30 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-3 min-w-0">
                  <Field label="质押单 ID"><span className="font-mono">{pledge.id}</span></Field>
                  <Field label="仓单号"><span className="font-mono">{receipt.receiptNo}</span></Field>
                  <Field label="归属商家">{receipt.ownerCompany}</Field>
                  <Field label="类型"><Badge className="bg-red-50 text-red-700 border-red-200 hover:bg-red-50 font-normal text-[10px]">质押撤销 · 解除锁仓</Badge></Field>
                  <Field label="撤销时间">{pledge.cancelledAt ? fmtTime(pledge.cancelledAt) : '—'}</Field>
                  <Field label="撤销人">{pledge.cancelledBy || '—'}</Field>
                </div>
                <div className="shrink-0">
                  <Button
                    size="sm"
                    className="h-8 text-xs bg-blue-600 hover:bg-blue-700 text-white"
                    onClick={() => setPledgeCancelTarget({ receipt, pledge })}
                  >
                    <Upload className="h-3.5 w-3.5 mr-1" /> 上传解锁仓凭证
                  </Button>
                </div>
              </div>
              {pledge.lockedItems.length > 0 && <ItemChips label="锁定商品" items={pledge.lockedItems} />}
            </div>
              );
            })()
          )}
          <DataPagination currentPage={page} pageSize={PAGE_SIZE} totalItems={filteredPending.length} onPageChange={setPage} />
        </CardContent>
      </Card>

      {/* 已交凭证记录超链接入口（V9.32：点击进入记录页，搜索+分页） */}
      <Link href={`/wms/${isLock ? 'lock' : 'unlock'}-vouchers/submitted`} className="block group">
        <Card className="transition-colors hover:border-emerald-300 hover:bg-emerald-50/30">
          <CardContent className="py-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                  已交{isLock ? '锁仓' : '解锁仓'}凭证记录
                  <Badge className="bg-gray-100 text-gray-700 border-gray-200 hover:bg-gray-100 font-normal">{submittedCount}</Badge>
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-gray-300 group-hover:text-emerald-500 group-hover:translate-x-0.5 transition-all shrink-0" />
          </CardContent>
        </Card>
      </Link>

      {/* 上传锁仓凭证弹窗（V9.114：含电子仓单凭证选传与两类编码） */}
      <VoucherUploadDialog
        open={lockTarget !== null}
        onOpenChange={(open) => !open && setLockTarget(null)}
        title={lockTarget ? `上传锁仓凭证 · ${lockTarget.receipt.receiptNo}` : '上传锁仓凭证'}
        hint="上传货物锁仓完成的凭证（仓单锁定回单/现场封存照片等）。"
        noPlaceholder="如 WMS-LOCK-2026-0001"
        withEReceipt
        onConfirm={(voucher, extras) => (lockTarget ? handleLockConfirm(lockTarget, voucher, extras) : false)}
      />

      {/* 回执锁仓失败弹窗 */}
      <LockFailDialog
        open={failTarget !== null}
        onOpenChange={(open) => !open && setFailTarget(null)}
        title={failTarget ? `回执锁仓失败 · ${failTarget.receipt.receiptNo}` : '回执锁仓失败'}
        onConfirm={(reason) => (failTarget ? handleFailConfirm(failTarget, reason) : false)}
      />

      {/* 上传解锁仓凭证弹窗 */}
      <VoucherUploadDialog
        open={unlockTarget !== null}
        onOpenChange={(open) => !open && setUnlockTarget(null)}
        title={unlockTarget ? `上传解锁仓凭证 · ${unlockTarget.receipt.receiptNo}` : '上传解锁仓凭证'}
        hint="上传货物解锁放行的凭证（出库放行单/解封确认单等）。"
        noPlaceholder="如 WMS-UNLOCK-2026-0001"
        onConfirm={(voucher) => (unlockTarget ? handleUnlockConfirm(unlockTarget, voucher) : false)}
      />

      {/* V9.71 质押撤销解锁凭证上传弹窗 */}
      <VoucherUploadDialog
        open={pledgeCancelTarget !== null}
        onOpenChange={(open) => !open && setPledgeCancelTarget(null)}
        title={pledgeCancelTarget ? `质押撤销 · 上传解锁仓凭证 · ${pledgeCancelTarget.receipt.receiptNo}` : '质押撤销 · 上传解锁仓凭证'}
        hint="上传货物解锁放行的凭证（出库放行单/解封确认单等），完成质押撤销。"
        noPlaceholder="如 WMS-UNLOCK-2026-0002"
        onConfirm={(voucher) => (pledgeCancelTarget ? handlePledgeCancelUnlockConfirm(pledgeCancelTarget, voucher) : false)}
      />
    </div>
  );
}
