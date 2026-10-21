'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, ClipboardList, Download, Eye, FileText,
  Lock, PackageOpen, Unlock, Upload,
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
import { formatReceiptValue, formatTokenAmount, type WarehouseReceipt } from '@/lib/warehouse-receipts';
import {
  getAllReceiptsWithState, useWarehouseTokenizationSignal,
  submitLockVoucher, reportLockFailure, submitUnlockVoucher,
  type ItemSelection, type PledgeRecord, type RedemptionRecord,
  type WarehouseVoucherFile,
} from '@/lib/warehouse-tokenization';

/**
 * 汇银无锡仓 · 仓库管理系统（WMS）· 凭证工作台（V9.29 核心页）
 * 仓库管理员在此为「待仓库锁仓」的质押申请上传锁仓凭证（或回执锁仓失败），
 * 为「待仓库解锁凭证」的解押申请上传解锁仓凭证，并查阅已交凭证记录。
 * 数据经 warehouse-tokenization 数据层读写，useWarehouseTokenizationSignal 跨页实时刷新。
 */

/** 已交凭证行（锁仓/解锁合并视图） */
interface VoucherRow {
  key: string;
  kind: 'lock' | 'unlock';
  receiptNo: string;
  recordId: string;
  file: WarehouseVoucherFile;
}

const MAX_FILE_BYTES = 200 * 1024 * 1024;
const OPERATOR = '汇银无锡仓 · 仓库管理员';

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

/** 锁定/解锁商品明细 chips（与质押池页同口径：品名（批次）× 数量单位 · 效期） */
function ItemChips({ label, items }: { label: string; items: ItemSelection[] }) {
  if (!items?.length) return null;
  return (
    <div className="flex items-start gap-1.5 flex-wrap mt-2">
      <span className="text-xs text-gray-400 shrink-0">{label}：</span>
      {items.map((li, idx) => (
        <Badge key={`${li.itemName}-${idx}`} variant="outline" className="bg-white text-[11px] font-normal text-gray-600">
          {li.itemName}（{li.batchNo || '无批次'}）× {li.quantity}{li.unit} · 效期 {li.expiryDate}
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
function VoucherUploadDialog({ open, onOpenChange, title, hint, noPlaceholder, onConfirm }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  hint: string;
  noPlaceholder: string;
  onConfirm: (voucher: WarehouseVoucherFile) => boolean;
}) {
  const [picked, setPicked] = useState<{ name: string; size: number; dataUrl?: string } | null>(null);
  const [voucherNo, setVoucherNo] = useState('');
  const [busy, setBusy] = useState(false);

  // 每次打开重置选择态
  useEffect(() => {
    if (open) { setPicked(null); setVoucherNo(''); setBusy(false); }
  }, [open]);

  const handlePick = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) {
      toast.error('单文件不能超过 200MB');
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await readFileAsDataUrl(f);
      setPicked({ name: f.name, size: f.size, dataUrl });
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
    const ok = onConfirm({
      name: no ? `${no}_${picked.name}` : picked.name,
      size: picked.size,
      dataUrl: picked.dataUrl,
      uploadedAt: new Date().toISOString(),
      uploadedBy: OPERATOR,
    });
    if (ok) { setPicked(null); setVoucherNo(''); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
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
                onChange={(e) => { void handlePick(e.target.files?.[0]); e.target.value = ''; }}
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
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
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
      <DialogContent className="sm:max-w-lg">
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
          <p className="text-[11px] text-gray-400 leading-relaxed">
            回执锁仓失败后，该批货物解锁回「可质押」，本次质押申请不进入汇银审批，发行方可修改品类/数量后重新发起。
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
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

export default function WmsWorkbenchPage() {
  const signal = useWarehouseTokenizationSignal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // 弹窗目标态（非空即打开）
  const [lockTarget, setLockTarget] = useState<{ receipt: WarehouseReceipt; pledge: PledgeRecord } | null>(null);
  const [unlockTarget, setUnlockTarget] = useState<{ receipt: WarehouseReceipt; redemption: RedemptionRecord } | null>(null);
  const [failTarget, setFailTarget] = useState<{ receipt: WarehouseReceipt; pledge: PledgeRecord } | null>(null);
  const [previewRow, setPreviewRow] = useState<VoucherRow | null>(null);

  // 三大区块数据：待锁仓 / 待解锁凭证 / 已交凭证（signal 驱动跨页实时刷新）
  const { lockRows, unlockRows, voucherRows } = useMemo(() => {
    const empty = { lockRows: [] as { receipt: WarehouseReceipt; pledge: PledgeRecord; tokenSymbol?: string }[], unlockRows: [] as { receipt: WarehouseReceipt; redemption: RedemptionRecord }[], voucherRows: [] as VoucherRow[] };
    if (!mounted) return empty;
    const all = getAllReceiptsWithState();
    const lock: typeof empty.lockRows = [];
    const unlock: typeof empty.unlockRows = [];
    const vouchers: VoucherRow[] = [];
    all.forEach(({ receipt, state }) => {
      state.pledgeHistory.forEach((p) => {
        if (p.lockStatus === 'pending') lock.push({ receipt, pledge: p, tokenSymbol: state.mintDelivery?.tokenSymbol });
        // 已交锁仓凭证：仅 locked（failed 不显示凭证）
        if (p.lockVoucher && p.lockStatus === 'locked') {
          vouchers.push({ key: `lock-${p.id}`, kind: 'lock', receiptNo: p.receiptNo, recordId: p.id, file: p.lockVoucher });
        }
      });
      state.redemptionHistory.forEach((r) => {
        if (r.approvalStatus === 'awaiting_unlock') unlock.push({ receipt, redemption: r });
        if (r.unlockVoucher) {
          vouchers.push({ key: `unlock-${r.id}`, kind: 'unlock', receiptNo: r.receiptNo, recordId: r.id, file: r.unlockVoucher });
        }
      });
    });
    lock.sort((a, b) => b.pledge.startedAt.localeCompare(a.pledge.startedAt));
    unlock.sort((a, b) => (b.redemption.settledAt || '').localeCompare(a.redemption.settledAt || ''));
    vouchers.sort((a, b) => b.file.uploadedAt.localeCompare(a.file.uploadedAt));
    return { lockRows: lock, unlockRows: unlock, voucherRows: vouchers };
  }, [mounted, signal]);

  const handleLockConfirm = (t: { receipt: WarehouseReceipt; pledge: PledgeRecord }, voucher: WarehouseVoucherFile) => {
    const next = submitLockVoucher(t.receipt.id, t.pledge.id, voucher, OPERATOR);
    if (!next) {
      toast.error('上传失败', { description: '该质押申请状态已变更（非待锁仓），请刷新后重试' });
      return false;
    }
    toast.success('锁仓凭证已上传 · 该质押申请已进入汇银审批');
    setLockTarget(null);
    return true;
  };

  const handleFailConfirm = (t: { receipt: WarehouseReceipt; pledge: PledgeRecord }, reason: string) => {
    const next = reportLockFailure(t.receipt.id, t.pledge.id, reason, OPERATOR);
    if (!next) {
      toast.error('回执失败', { description: '该质押申请状态已变更（非待锁仓），请刷新后重试' });
      return false;
    }
    toast.success('已回执锁仓失败 · 货物回「可质押」，发行方可修改后重新发起');
    setFailTarget(null);
    return true;
  };

  const handleUnlockConfirm = (t: { receipt: WarehouseReceipt; redemption: RedemptionRecord }, voucher: WarehouseVoucherFile) => {
    const next = submitUnlockVoucher(t.receipt.id, t.redemption.id, voucher, OPERATOR);
    if (!next) {
      toast.error('上传失败', { description: '该解押申请状态已变更（非待解锁），请刷新后重试' });
      return false;
    }
    toast.success('解锁仓凭证已上传 · 货权已释放，解质押流程完成');
    setUnlockTarget(null);
    return true;
  };

  if (!mounted) return <div className="py-16 text-center text-sm text-gray-400">正在加载仓库凭证指令…</div>;

  return (
    <div className="space-y-6">
      {/* 页头 */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <ClipboardList className="h-6 w-6 text-amber-600" />
          凭证工作台
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          接收汇银质押池锁仓 / 解锁指令，上传锁仓凭证与解锁仓凭证；凭证上传后对应申请方进入下一环节，全程留痕。
        </p>
      </div>

      {/* 统计卡 */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-xs text-gray-500"><Lock className="h-3.5 w-3.5 text-amber-600" />待锁仓</div>
            <div className="text-2xl font-bold text-gray-900 mt-1">{lockRows.length} <span className="text-sm font-normal text-gray-400">笔质押申请</span></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-xs text-gray-500"><Unlock className="h-3.5 w-3.5 text-blue-600" />待解锁凭证</div>
            <div className="text-2xl font-bold text-gray-900 mt-1">{unlockRows.length} <span className="text-sm font-normal text-gray-400">笔解押申请</span></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-xs text-gray-500"><FileText className="h-3.5 w-3.5 text-emerald-600" />已交凭证</div>
            <div className="text-2xl font-bold text-gray-900 mt-1">{voucherRows.length} <span className="text-sm font-normal text-gray-400">份留痕可查</span></div>
          </CardContent>
        </Card>
      </div>

      {/* 区块 A：待提供锁仓凭证 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Lock className="h-4 w-4 text-amber-600" />
            待提供锁仓凭证
            <Badge className="bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-100 font-normal">{lockRows.length}</Badge>
          </CardTitle>
          <p className="text-xs text-gray-400 -mt-1">发行方已提交质押申请，货物待本仓锁仓；上传锁仓凭证后该申请进入汇银审批。</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {lockRows.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-400 flex flex-col items-center gap-2">
              <PackageOpen className="h-8 w-8 text-gray-300" />
              暂无待锁仓的质押申请
            </div>
          ) : lockRows.map(({ receipt, pledge, tokenSymbol }) => (
            <div key={pledge.id} className="rounded-lg border border-amber-200 bg-amber-50/30 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-3 min-w-0">
                  <Field label="质押单 ID"><span className="font-mono">{pledge.id}</span></Field>
                  <Field label="仓单号"><span className="font-mono">{receipt.receiptNo}</span></Field>
                  <Field label="归属商家">{receipt.ownerCompany}</Field>
                  <Field label="质押代币">{formatTokenAmount(pledge.tokenAmount)} 个（占比 {pledge.valueShare}%）</Field>
                  <Field label="代币符号">{tokenSymbol || '—'}</Field>
                  <Field label="申请时间">{fmtTime(pledge.startedAt)}</Field>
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
          ))}
        </CardContent>
      </Card>

      {/* 区块 B：待提供解锁仓凭证 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Unlock className="h-4 w-4 text-blue-600" />
            待提供解锁仓凭证
            <Badge className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-50 font-normal">{unlockRows.length}</Badge>
          </CardTitle>
          <p className="text-xs text-gray-400 -mt-1">汇银已确认回款并返还代币，货物待本仓解锁；上传解锁仓凭证后货权释放，解质押流程完成。</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {unlockRows.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-400 flex flex-col items-center gap-2">
              <PackageOpen className="h-8 w-8 text-gray-300" />
              暂无待解锁的解押申请
            </div>
          ) : unlockRows.map(({ receipt, redemption }) => (
            <div key={redemption.id} className="rounded-lg border border-blue-200 bg-blue-50/30 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-3 min-w-0">
                  <Field label="解押单 ID"><span className="font-mono">{redemption.id}</span></Field>
                  <Field label="仓单号"><span className="font-mono">{receipt.receiptNo}</span></Field>
                  <Field label="归属商家">{receipt.ownerCompany}</Field>
                  <Field label="解押代币">{formatTokenAmount(redemption.redeemedTokenAmount)} 个（占比 {redemption.redeemedValueShare}%）</Field>
                  <Field label="核定本息">{formatReceiptValue(redemption.approvedTotalAmount ?? redemption.repaidAmount)}</Field>
                  <Field label="最晚还款日期">{redemption.latestRepayDate || '—'}</Field>
                  <Field label="汇银确认回款时间">{fmtTime(redemption.settledAt)}</Field>
                  <Field label="返还 TxHash"><CopyableValue value={redemption.returnTxHash || ''} label="返还 TxHash" /></Field>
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
          ))}
        </CardContent>
      </Card>

      {/* 区块 C：已交凭证记录 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-4 w-4 text-emerald-600" />
            已交凭证记录
            <Badge className="bg-gray-100 text-gray-700 border-gray-200 hover:bg-gray-100 font-normal">{voucherRows.length}</Badge>
          </CardTitle>
          <p className="text-xs text-gray-400 -mt-1">本仓已上传的锁仓凭证 / 解锁仓凭证，按上传时间倒序，支持预览与下载。</p>
        </CardHeader>
        <CardContent className="space-y-2">
          {voucherRows.length === 0 ? (
            <div className="py-10 text-center text-sm text-gray-400">暂无已交凭证</div>
          ) : voucherRows.map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2.5">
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
                <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => setPreviewRow(row)}>
                  <Eye className="h-3.5 w-3.5 mr-1" /> 预览
                </Button>
                <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={() => downloadMaterialFile(row.file)}>
                  <Download className="h-3.5 w-3.5 mr-1" /> 下载
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* 上传锁仓凭证弹窗 */}
      <VoucherUploadDialog
        open={lockTarget !== null}
        onOpenChange={(open) => !open && setLockTarget(null)}
        title={lockTarget ? `上传锁仓凭证 · ${lockTarget.receipt.receiptNo}` : '上传锁仓凭证'}
        hint="上传货物锁仓完成的凭证（仓单锁定回单/现场封存照片等）。上传后该质押申请进入汇银审批。"
        noPlaceholder="如 WMS-LOCK-2026-0001"
        onConfirm={(voucher) => (lockTarget ? handleLockConfirm(lockTarget, voucher) : false)}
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
        hint="上传货物解锁放行的凭证（出库放行单/解封确认单等）。上传后货权释放，解质押流程完成。"
        noPlaceholder="如 WMS-UNLOCK-2026-0001"
        onConfirm={(voucher) => (unlockTarget ? handleUnlockConfirm(unlockTarget, voucher) : false)}
      />

      {/* 凭证预览弹窗（有 dataUrl 内嵌渲染，否则模拟文档键值行） */}
      <FilePreviewDialog
        open={previewRow !== null}
        onOpenChange={(open) => !open && setPreviewRow(null)}
        title={previewRow ? `${previewRow.kind === 'lock' ? '锁仓凭证' : '解锁仓凭证'}预览 · ${previewRow.receiptNo}` : '凭证预览'}
        docLabel={previewRow ? `${previewRow.kind === 'lock' ? '锁仓凭证' : '解锁仓凭证'}（汇银无锡仓 WMS）` : '凭证'}
        rows={previewRow ? [
          ['凭证类型', previewRow.kind === 'lock' ? '锁仓凭证' : '解锁仓凭证'],
          ['仓单号', previewRow.receiptNo],
          [previewRow.kind === 'lock' ? '质押单号' : '解押单号', previewRow.recordId],
          ['文件名', previewRow.file.name],
          ['文件大小', previewRow.file.size ? `${(previewRow.file.size / 1024 / 1024).toFixed(1)} MB` : '—'],
          ['上传时间', fmtTime(previewRow.file.uploadedAt)],
          ['上传人', previewRow.file.uploadedBy || '—'],
        ] : []}
        file={previewRow ? ({ name: previewRow.file.name, size: previewRow.file.size, dataUrl: previewRow.file.dataUrl } as PreviewableFile) : null}
      />
    </div>
  );
}
