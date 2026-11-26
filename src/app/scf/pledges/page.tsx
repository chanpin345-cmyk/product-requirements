'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Lock, Loader2, ChevronDown, ChevronRight, CircleDollarSign, CheckCircle2, Clock, ClipboardCheck, Wallet, FileText, Ban, Eye, Landmark, Upload, XCircle, ShieldCheck, Scale, ReceiptText } from 'lucide-react';
import { useScfPermission } from '@/lib/scf-roles';
import { demoPledgeContracts, DEMO_TOTP_FILL_CODE } from '@/lib/demo-autofill';
import { getPledgePoolConfig, usePledgePoolConfigSignal, type PledgePoolConfig } from '@/lib/pledge-pool-config';
import { formatWalletAmount, getMpcWalletAccount, getTwoFaLockMessage, getTwoFaLockState, getWalletTransferQuote, requestWalletVerificationCode, useMpcWalletSignal } from '@/lib/mpc-wallet';
import { WalletLoginDialog } from '@/components/wallet/wallet-login-dialog';
import { isWalletLoggedIn } from '@/lib/wallet-auth-session';
import { transferDetailHref } from '@/lib/wallet-transfer-progress';
import { WalletTwoFaLockNotice } from '@/components/wallet/wallet-twofa-lock-notice';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { FilePreviewDialog, type PreviewableFile } from '@/components/warehouse/file-preview';
import { downloadMaterialFile } from '@/components/warehouse/mint-materials';
import { ReceiptReviewFilesPanel, PledgeMaterialUpdatesPanel } from '@/components/warehouse/receipt-review-files';
import { getScfOperator } from '@/lib/scf-roles';
import { getRemainingCredit, getCreditHeadroomForAmount, getPledgeOverdueDays, getPledgeMaturityDate } from '@/lib/warehouse-tokenization';
import { calcHuiyinLoanFee } from '@/lib/platform-fees';
import { CopyableValue } from '@/components/warehouse/copyable-value';
// V9.66 金融机构侧财务对账单：与商户侧同一数据构建层（预览与导出同源）
import { PledgeStatementPreviewDialog } from '@/components/warehouse/pledge-statement-preview';
import {
  getAllReceiptsWithState, firstApprovePledge, secondApprovePledge, firstReviewRelease, confirmReleasePledge, isPledgeAwaitingFirstReview, isPledgeAwaitingSecondReview, isPledgeAwaitingReleaseFirstReview, isPledgeAwaitingReleaseFirstReviewOrReturned, isPledgeAwaitingReleaseConfirm, escalateRejectPledge, useWarehouseTokenizationSignal,
  getPledgeFullTermInterest, getPledgeAnnualRate, getPledgeLoanTermDays, PLEDGE_CONTRACT_LABELS, type PledgeContractFile,
  getItemRemainingShelfDays, formatRemainingShelfDays,
  approvePledgeFinSpecialistReject, rejectPledgeFinSpecialistReject,
  assignDebtCertMintTask, type PledgeRecord,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';

/**
 * 质押审核（金融机构供应链金融后台）
 * 归属金融机构的质押记录 + 仓单锁仓明细（项目目录/效期/数量）+ 质押审批（人工定价）与 USDC 放款（钱包签名转账）
 */
/** 模块级：读取文件为 dataUrl（>2MB 仅记元信息，预览走模拟文档） */
async function readContractDataUrl(f: File): Promise<string | undefined> {
  if (f.size > 2 * 1024 * 1024) return undefined;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(f);
  });
}

/** 单个合同槽（V9.35 审批弹窗；V9.114 加非必填合同编码）：标题 + 必传标记 + 编码输入 + 选择/重传 + 已选回显（预览/移除） */
function ContractSlot({ label, required, file, code, onCodeChange, onPick, onClear, onPreview }: {
  label: string;
  required?: boolean;
  file: PreviewableFile | null;
  /** V9.114 合同编码（非必填） */
  code?: string;
  onCodeChange?: (code: string) => void;
  onPick: (f: PreviewableFile) => void;
  onClear: () => void;
  onPreview: (f: PreviewableFile) => void;
}) {
  return (
    <div className={`rounded-lg border px-3 py-2.5 ${file ? 'border-amber-200 bg-amber-50/50' : required ? 'border-amber-200 bg-white' : 'border-gray-200 bg-white'}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-medium text-gray-800">
            {label} {required && <span className="text-red-500">*</span>}
          </div>
          {file ? (
            <div className="text-[11px] text-gray-500 truncate mt-0.5">
              {file.name}{file.size ? ` · ${(file.size / 1024).toFixed(0)} KB` : ''}
            </div>
          ) : (
            <div className="text-[11px] text-gray-400 mt-0.5">{required ? '必传 · PDF / 图片' : '选传 · PDF / 图片'}</div>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {file && (
            <>
              <button type="button" className="inline-flex items-center text-xs text-blue-600 hover:underline" onClick={() => onPreview(file)}>
                <Eye className="h-3.5 w-3.5 mr-0.5" /> 预览
              </button>
              <button type="button" className="text-xs text-gray-400 hover:text-red-600" onClick={onClear} title="移除">
                <XCircle className="h-4 w-4" />
              </button>
            </>
          )}
          <label className="inline-flex items-center h-7 px-2.5 rounded-md text-xs cursor-pointer border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100">
            {file ? '重传' : '选择'}
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) onPick({ name: f.name, size: f.size, dataUrl: await readContractDataUrl(f) });
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>
      {/* V9.114 合同编码（非必填） */}
      {onCodeChange && (
        <div className="mt-2 pt-2 border-t border-gray-100">
          <Input value={code ?? ''} onChange={(e) => onCodeChange(e.target.value)} placeholder="合同编码（选填，如 HT-LOAN-2026-001）" className="h-8 text-xs font-mono" />
        </div>
      )}
    </div>
  );
}

/**
 * 质押商品明细表（V9.81）：项目目录/批次/效期/剩余效期/锁定数量——放款初审与确认弹窗（财务专员/财务管理岗）
 * 共用，核对放款对应质押单的锁仓商品。
 */
function PledgeLockedItemsTable({ items }: {
  items: import('@/lib/warehouse-tokenization').ItemSelection[];
}) {
  const [nowTs] = useState(() => Date.now());
  return (
    <div className="rounded-lg border border-gray-200 overflow-hidden">
      <div className="px-3 py-2 bg-gray-50 text-xs font-medium text-gray-500">质押商品明细（该质押单锁仓商品）</div>
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-gray-100 text-left text-gray-400">
            <th className="px-3 py-2 font-medium">项目目录</th>
            <th className="px-3 py-2 font-medium">批次</th>
            <th className="px-3 py-2 font-medium">效期</th>
            <th className="px-3 py-2 font-medium">剩余效期</th>
            <th className="px-3 py-2 font-medium text-right">锁定数量</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => (
            <tr key={i} className="border-b border-gray-50 last:border-0">
              <td className="px-3 py-2 text-gray-800">{item.itemName}</td>
              <td className="px-3 py-2 text-gray-500 font-mono">{item.batchNo || '—'}</td>
              <td className="px-3 py-2 text-gray-500">{item.expiryDate}</td>
              <td className="px-3 py-2 text-xs">
                <span className={(() => { const d = getItemRemainingShelfDays(item.expiryDate, nowTs); return d === null ? 'text-gray-400' : d === 0 ? 'text-red-600 font-medium' : d < 90 ? 'text-amber-600' : 'text-gray-600'; })()}>{formatRemainingShelfDays(item.expiryDate, nowTs)}</span>
              </td>
              <td className="px-3 py-2 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ScfPledgesPage() {
  const warehouseSignal = useWarehouseTokenizationSignal();
  usePledgePoolConfigSignal();
  // V9.21：金融机构管理员钱包变化（余额 / 激活态）触发重渲染，放款弹窗的余额与 Gas 展示保持实时
  const walletSignal = useMpcWalletSignal();
  const [poolConfig, setPoolConfig] = useState<PledgePoolConfig | null>(null);
  // 角色权限（审批与放款分离）：审批/驳回→业务管理员；放款→财务管理员；演示直进全放行
  const { can, role } = useScfPermission();
  const [mounted, setMounted] = useState(false);
  /** V9.67 剩余效期计算的时间锚点（挂载快照，防 hydration 不一致） */
  const [nowTs] = useState(() => Date.now());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [amountInput, setAmountInput] = useState('');
  /** V9.111 财务驳回退回重审模式：初审弹窗仅开放合同替换（金额/利率/周期只读定死；合同可换，其余不可动） */
  const [finRejectResubmit, setFinRejectResubmit] = useState(false);
  // V9.84 审核备注：初审（运营专员）/复核（业务主管）/放款确认（财务管理岗）弹窗输入，通过后落库供后续环节查看
  const [firstApproveNote, setFirstApproveNote] = useState('');
  const [secondApproveNote, setSecondApproveNote] = useState('');
  const [releaseConfirmNote, setReleaseConfirmNote] = useState('');
  // V9.88 财务主管复核财务专员驳回：弹窗目标与意见输入（同意=可附意见；拒绝=拒绝理由必填）
  const [rejectReviewDialogOpen, setRejectReviewDialogOpen] = useState(false);
  /** V9.111 修订八：债权收益权凭证铸造任务（财务主管发起 → 派合约技术服务方） */
  const [debtCertDialogOpen, setDebtCertDialogOpen] = useState(false);
  const [debtCertTarget, setDebtCertTarget] = useState<{ receiptId: string; pledgeId: string; receiptNo: string } | null>(null);
  const [rejectReviewNote, setRejectReviewNote] = useState('');
  /** V9.35 审批合同文件：借款合同/质押合同必传、担保合同选传 + 更多合同文件（替代原合同编号 + 单合同文件） */
  const [contractLoan, setContractLoan] = useState<PreviewableFile | null>(null);
  const [contractPledge, setContractPledge] = useState<PreviewableFile | null>(null);
  const [contractGuarantee, setContractGuarantee] = useState<PreviewableFile | null>(null);
  // V9.114 合同编码（非必填）：借款/质押/担保合同各一，更多合同逐份携带
  const [contractLoanCode, setContractLoanCode] = useState('');
  const [contractPledgeCode, setContractPledgeCode] = useState('');
  const [contractGuaranteeCode, setContractGuaranteeCode] = useState('');
  const [contractOthers, setContractOthers] = useState<(PreviewableFile & { code?: string })[]>([]);
  // 借款定价输入（年化利率 % / 借款周期 天）：金融机构审批时人工录入
  const [rateInput, setRateInput] = useState('');
  const [termInput, setTermInput] = useState('');
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  // USDC 放款标记（V9.0：数字凭证已入池·待放款 → 核验凭证 → 金融机构管理员钱包凭据验证放款 → 联动记账）
  const [releaseDialogOpen, setReleaseDialogOpen] = useState(false);
  // V9.60 放款双审阶段：first=财务专员初审 / confirm=财务管理岗确认
  const [releaseStage, setReleaseStage] = useState<'first' | 'confirm'>('first');
  const [releaseReviewNote, setReleaseReviewNote] = useState('');
  // V9.60 钱包登录：放款前置登录弹窗（huiyin 钱包身份确认）
  const [walletLoginOpen, setWalletLoginOpen] = useState(false);
  // V9.66 金融机构侧财务对账单：预览弹窗（与商户侧同口径）
  const [statementDialogOpen, setStatementDialogOpen] = useState(false);
  // V9.57 质押复核弹窗（业务主管只读确认）
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  /** V9.39：放款凭据（金融机构管理员钱包——邮箱验证码 + 身份验证器验证码）替代托管流水号录入 */
  const [releaseEmailCode, setReleaseEmailCode] = useState('');
  const [releaseIssuedCode, setReleaseIssuedCode] = useState('');
  const [releaseTwoFaCode, setReleaseTwoFaCode] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<PreviewableFile | null>(null);
  const [previewRows, setPreviewRows] = useState<[string, string][]>([]);
  const [previewDocLabel, setPreviewDocLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  /** 按仓单筛选（仓单号 / 仓单名称模糊匹配，空 = 全部） */
  const [receiptFilter, setReceiptFilter] = useState('');
  /** 状态筛选（审批/放款链路组合态） */
  const [statusFilter, setStatusFilter] = useState('all');

  /** 打开合同/凭证文件预览：有 dataUrl 内嵌渲染，无则展示模拟文档 */
  const openPreview = (file: PreviewableFile | null | undefined, docLabel: string, rows: [string, string][]) => {
    setPreviewFile(file ?? null);
    setPreviewDocLabel(docLabel);
    setPreviewRows(rows);
    setPreviewOpen(true);
  };

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (mounted) setPoolConfig(getPledgePoolConfig());
  }, [mounted, warehouseSignal]);

  const records = useMemo(() => {
    void warehouseSignal; // 放款/审批后数据信号触发重读，刷新列表与按钮
    if (!mounted) return [];
    return getAllReceiptsWithState()
      .filter(({ state }) => state.pledgeHistory.length > 0)
      .flatMap(({ receipt, state }) =>
        // V9.29：待保税仓锁仓（lockStatus=pending，锁仓凭证未上传）与锁仓失败（V7.5）的质押均未进入金融机构审批流，SCF 全站不可见
        state.pledgeHistory
          .filter((pledge) => pledge.lockStatus !== 'failed' && pledge.lockStatus !== 'pending')
          .map((pledge) => ({ receipt, pledge, currentStatus: state.pledgeStatus, issuerWalletAddress: state.issuerWalletAddress, mintDelivery: state.mintDelivery })),
      )
      .sort((a, b) => new Date(b.pledge.startedAt).getTime() - new Date(a.pledge.startedAt).getTime());
  }, [mounted, warehouseSignal]);

  const selected = useMemo(() => records.find((r) => r.receipt.id === selectedReceiptId) || null, [records, selectedReceiptId]);

  // V9.66 金融机构侧财务对账单数据源：全部含质押历史的仓单（与商户侧同一 buildPledgeStatementTables 口径，
  // 仅已完结款项；范围跟随当前搜索筛选——搜索命中仓单号/质押单号/商家名称时收窄）
  const statementEntries = useMemo(() => {
    if (!mounted) return [];
    const all = getAllReceiptsWithState().filter(({ state }) => state.pledgeHistory.length > 0);
    const q = receiptFilter.trim();
    if (!q) return all;
    return all.filter(({ receipt, state }) =>
      receipt.receiptNo.toLowerCase().includes(q.toLowerCase())
      || receipt.name.toLowerCase().includes(q.toLowerCase())
      || receipt.ownerCompany.toLowerCase().includes(q.toLowerCase())
      || state.pledgeHistory.some((p) => p.id.toLowerCase().includes(q.toLowerCase())),
    );
  }, [mounted, warehouseSignal, receiptFilter]);

  /**
   * V9.21：放款转账报价——付款钱包（金融机构管理员 MPC 钱包）余额 / Gas / 目标链 / 合计扣减。
   * 与还款侧同一 getWalletTransferQuote 口径：余额不足（含 Gas）或钱包未激活时置灰放款按钮并展示拦截文案；
   * 数据层 releasePledgeHkdap 以同一 walletTransfer 校验兜底。
   */
  const releaseQuote = useMemo(() => {
    if (!selected) return null;
    return getWalletTransferQuote('huiyin', { symbol: 'USDC', amount: selected.pledge.approvedAmount });
  }, [selected, walletSignal]);

  /** V9.39：金融机构管理员钱包身份验证器锁定态——锁定期内禁用放款确认 */
  const releaseTwoFaLockMessage = getTwoFaLockMessage('huiyin');
  const releaseTwoFaLocked = getTwoFaLockState('huiyin').locked;

  const filteredRecords = useMemo(() => {
    const q = receiptFilter.trim().toLowerCase();
    return records.filter(({ receipt, pledge, currentStatus }) => {
      const matchQ = !q || pledge.receiptNo.toLowerCase().includes(q) || pledge.receiptName.toLowerCase().includes(q) || pledge.id.toLowerCase().includes(q) || receipt.ownerCompany.toLowerCase().includes(q);
      if (!matchQ) return false;
      if (statusFilter === 'all') return true;
      const a = pledge.approvalStatus;
      switch (statusFilter) {
        case 'pending': return a === 'pending';
        case 'approved': return a === 'approved' && !pledge.releasedAt;
        case 'released': return !!pledge.releasedAt;
        // V9.124 已逾期：已放款且未结清（活跃质押链）且已过借款到期日——关注视角子集（逾期 ⊂ 已放款）
        case 'overdue': return !!pledge.releasedAt && ['accruing', 'partially_redeemed'].includes(currentStatus) && getPledgeOverdueDays(pledge, nowTs) !== null;
        case 'rejected': return a === 'rejected';
        default: return true;
      }
    });
  }, [records, receiptFilter, statusFilter, nowTs]);

  const handleApprove = async () => {
    if (!selectedReceiptId || !selected) return;
    const amount = Number(amountInput);
    if (!amount || amount <= 0) {
      toast.error('请输入人工核定金额（USDC）');
      return;
    }
    const rate = Number(rateInput);
    if (!rate || rate <= 0) {
      toast.error('请录入年化利率（%）');
      return;
    }
    const term = Math.floor(Number(termInput));
    if (!term || term <= 0) {
      toast.error('请录入借款周期（天）');
      return;
    }
    // V9.58 授信硬约束页面预检（数据层 firstApprovePledge 另有兜底）
    const remPre = getRemainingCredit();
    if (!remPre.hasCredit) {
      toast.error('该企业暂无生效授信', { description: '请先在「授信管理」完成企业预授信审批后再审批质押' });
      return;
    }
    if (amount > remPre.remaining) {
      toast.error('超出剩余授信额度', {
        description: `生效授信 ${formatReceiptValue(remPre.limit)} · 在途占用 ${formatReceiptValue(remPre.occupied)} · 剩余 ${formatReceiptValue(remPre.remaining)}，本笔核定 ${formatReceiptValue(amount)}`,
      });
      return;
    }
    // V9.35 合规：借款合同 + 质押合同必传（担保合同与更多合同文件选传）
    if (!contractLoan || !contractPledge) {
      toast.error('请上传借款合同与质押合同', { description: '两类合同为审批必传文件' });
      return;
    }
    const now = new Date().toISOString();
    const operator = getScfOperator();
    const contracts: PledgeContractFile[] = [
      { kind: 'loan', ...contractLoan, code: contractLoanCode.trim() || undefined, uploadedAt: now, uploadedBy: operator.label },
      { kind: 'pledge', ...contractPledge, code: contractPledgeCode.trim() || undefined, uploadedAt: now, uploadedBy: operator.label },
    ];
    if (contractGuarantee) contracts.push({ kind: 'guarantee', ...contractGuarantee, code: contractGuaranteeCode.trim() || undefined, uploadedAt: now, uploadedBy: operator.label });
    contractOthers.forEach((f) => contracts.push({ kind: 'other', ...f, code: f.code?.trim() || undefined, uploadedAt: now, uploadedBy: operator.label }));
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      const result = firstApprovePledge(
        selectedReceiptId,
        { approvedAmount: amount, annualRate: rate, loanTermDays: term, contracts, note: firstApproveNote },
        operator,
      );
      if (!result) {
        toast.error('初审提交失败', { description: '该质押申请状态已变更，请刷新后重试' });
        return;
      }
      toast.success('质押初审通过 · 待业务主管复核', {
        description: `核定放款 ${formatReceiptValue(amount)} · 年化 ${rate}% · 借款周期 ${term} 天 · 已归档 ${contracts.length} 份合同 · 复核生效后进入「待数字凭证入池」`,
      });
      setApproveDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /** V9.57 复核生效（业务主管）：只读确认初审定价，换人校验在数据层 */
  const handleSecondApprove = async () => {
    if (!selectedReceiptId || !selected) return;
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      const result = secondApprovePledge(selectedReceiptId, { note: secondApproveNote }, getScfOperator());
      if (!result) {
        // 数据层三类 null：换人校验 / 状态已变更 / V9.58 授信占用超限（初审→复核窗口期占用变化）——给具体口径
        const head = getRemainingCredit();
        const overCredit = head.hasCredit && head.occupied > head.limit;
        toast.error('复核失败', {
          description: overCredit
            ? `授信占用超限：在途占用 ${formatReceiptValue(head.occupied)} 已超生效授信 ${formatReceiptValue(head.limit)}（初审→复核窗口期可能有并行质押生效）——请调整授信额度后重试`
            : '复核人须与初审人不同岗位，或该记录状态已变更',
        });
        return;
      }
      const p = selected.pledge;
      toast.success('质押审批已生效 · 已派发仓单数字化凭证铸造任务', {
        description: `复核确认初审定价 · 核定放款 ${formatReceiptValue(p.firstReviewedBy ? p.approvedAmount : 0)} · 初审 ${p.firstReviewedBy || '—'} / 复核 ${getScfOperator().label} · 合约技术服务方完成铸造后商户确认质押（数字化凭证入池），财务双重审核后放款`,
      });
      setReviewDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /** V9.88 财务主管「同意驳回」：释放已入池凭证返还商户 + 退业务主管重审 */
  const handleApproveFinReject = async () => {
    if (!selectedReceiptId || !selected) return;
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 800));
      const result = approvePledgeFinSpecialistReject(selectedReceiptId, { note: rejectReviewNote }, getScfOperator());
      if (!result) {
        toast.error('操作失败', { description: '该记录状态已变更，请刷新后重试' });
        return;
      }
      toast.success('已同意驳回 · 已释放入池凭证并退回业务主管重审', {
        description: `${selected.receipt.receiptNo} 入池数字化凭证已释放返还商户托管钱包 · 退回业务主管（质押复核）重审；重审通过后商户需重新确认质押（凭证入池）`,
      });
      setRejectReviewDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /** V9.88 财务主管「拒绝驳回」：不释放数字凭证，退财务专员重审（拒绝理由必填） */
  const handleRejectFinReject = async () => {
    if (!selectedReceiptId || !selected) return;
    if (!rejectReviewNote.trim()) {
      toast.error('请填写拒绝驳回理由');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 600));
      const result = rejectPledgeFinSpecialistReject(selectedReceiptId, { reason: rejectReviewNote.trim() }, getScfOperator());
      if (!result) {
        toast.error('操作失败', { description: '该记录状态已变更，请刷新后重试' });
        return;
      }
      toast.success('已拒绝驳回 · 退回财务专员重审', {
        description: `${selected.receipt.receiptNo} 数字凭证不入池释放 · 财务专员重新核验（拒绝理由：${rejectReviewNote.trim()}）`,
      });
      setRejectReviewDialogOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  /** V9.79 逐级驳回对象提示（按驳回岗判定——数据层 escalateRejectPledge 同口径） */
  const rejectToHint = (() => {
    if (!selected) return '';
    const p = selected.pledge;
    if (isPledgeAwaitingReleaseConfirm(p)) return '驳回将释放已入池凭证返还商户，并退回业务主管（质押复核）重审';
    if (isPledgeAwaitingReleaseFirstReview(p)) return '驳回后退回业务主管（质押复核）重审';
    if (isPledgeAwaitingSecondReview(p)) return '驳回后退回运营专员（质押初审）重审';
    return '驳回后发行方可修改并重新提交';
  })();

  /** 债权收益权凭证铸造任务发起（派合约技术服务方） */
  const handleAssignDebtCertTask = () => {
    if (!debtCertTarget) return;
    setSubmitting(true);
    try {
      const result = assignDebtCertMintTask(debtCertTarget.receiptId, getScfOperator());
      if (!result) {
        toast.error('任务发起失败', { description: '该记录状态已变更或任务已发起，请刷新后重试' });
        return;
      }
      toast.success('铸造任务已发起 · 已派发合约技术服务方', {
        description: `${debtCertTarget.receiptNo} 的债权收益权数字凭证铸造任务已派发给 Starry 合约技术服务机构，交付完成后凭证进入金融机构托管钱包（债权凭证页可见）`,
      });
      setDebtCertDialogOpen(false);
      setDebtCertTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!selectedReceiptId || !selected) return;
    if (!rejectReason.trim()) {
      toast.error('请填写驳回理由');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const op = getScfOperator();
      // V9.79 四级逐级驳回：按驳回岗判定退回对象（财务主管→财务专员 / 财务专员→业务主管 / 业务主管→运营专员 / 运营专员→商户终驳回）
      const result = escalateRejectPledge(selectedReceiptId, { reason: rejectReason.trim() }, op);
      if (!result) {
        toast.error('驳回失败', { description: '该记录状态已变更，请刷新后重试' });
        return;
      }
      const toLabel = { fin_specialist: '财务专员（放款初审）重审', biz_supervisor: '业务主管（质押复核）重审', ops_specialist: '运营专员（质押初审）重审', merchant: '发行方（终驳回，可修改后重新提交）', fin_manager_review: '财务管理岗（复核驳回申请）' }[result.pledge?.rejectedToRole ?? 'merchant'];
      const releasedPooled = !result.pledge?.tokenTransferredAt && !!selected.pledge.tokenTransferredAt;
      toast.success('已驳回并退回重审', { description: `${selected.receipt.receiptNo} 退回 ${toLabel}${releasedPooled ? ' · 已入池数字化凭证已释放返还商户（重审通过后商户需重新确认质押）' : ' · 驳回不影响已铸仓单凭证'} · 驳回理由：${rejectReason.trim()}` });
      setRejectDialogOpen(false);
      // V9.36：驳回从审批弹窗内发起——驳回成功后同步关闭审批弹窗（记录已驳回，父弹窗内容失效）
      setApproveDialogOpen(false);
      setReviewDialogOpen(false);
      setReleaseDialogOpen(false);
      setRejectReason('');
    } finally {
      setSubmitting(false);
    }
  };

  /** USDC 放款标记（V9.0）：确认转账信息 + 金融机构管理员钱包凭据（邮箱验证码 + 身份验证器验证码，V9.39）→ 完成放款 → 计息开始 */
  const handleRelease = async () => {
    if (!selectedReceiptId || !selected) return;
    // V9.57 初审视图：财务专员核验留痕（不转账、不校验钱包凭据）
    if (releaseStage === 'first') {
      setSubmitting(true);
      try {
        await new Promise((resolve) => setTimeout(resolve, 600));
        const result = firstReviewRelease(selectedReceiptId, { note: releaseReviewNote }, getScfOperator());
        if (!result) {
          toast.error('初审提交失败', { description: '该记录状态已变更，请刷新后重试' });
          return;
        }
        toast.success('放款初审通过 · 待财务管理岗确认转账', {
          description: '入池凭证核验留痕完成 · 财务管理岗确认（凭据验证 + 真实转账）后放款',
        });
        setReleaseDialogOpen(false);
      } finally {
        setSubmitting(false);
      }
      return;
    }
    // V9.57 确认视图：财务管理岗凭据验证 + 真实转账（V9.21/V9.39 拦截保留）
    if (releaseQuote && !releaseQuote.sufficient) {
      toast.error('无法发起放款', { description: releaseQuote.blockMessage });
      return;
    }
    if (!releaseEmailCode.trim()) {
      toast.error('请输入邮箱验证码');
      return;
    }
    if (releaseTwoFaLocked) {
      toast.error('身份验证器已锁定', { description: releaseTwoFaLockMessage || undefined });
      return;
    }
    if (!releaseTwoFaCode.trim()) {
      toast.error('请输入身份验证器验证码');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 900));
      const result = confirmReleasePledge(selectedReceiptId, { emailCode: releaseEmailCode.trim(), twoFaCode: releaseTwoFaCode.trim(), note: releaseConfirmNote }, getScfOperator());
      if (!result) {
        // V9.39：区分「刚触发锁定」与「普通校验失败（含剩余次数）」
        const lockMessage = getTwoFaLockMessage('huiyin');
        toast.error(lockMessage ? '身份验证器已锁定' : '放款验证失败', {
          description: lockMessage || `邮箱验证码或身份验证器验证码不正确（剩余 ${getTwoFaLockState('huiyin').remainingAttempts} 次尝试）`,
        });
        return;
      }
      // V9.24：放款提交后进转账详情页看广播上链进度（转账非即时完成）
      window.location.href = transferDetailHref(result.transferId);
    } finally {
      setSubmitting(false);
    }
  };

  /** 读取文件为 dataUrl（本地预览用）；>2MB 仅记元信息 */
  const readFileAsDataUrl = (f: File): Promise<string | undefined> =>
    new Promise((resolve) => {
      if (f.size > 2 * 1024 * 1024) return resolve(undefined);
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined);
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(f);
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Lock className="h-6 w-6 text-amber-600" />
          质押审核
        </h1>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-base">质押记录（{filteredRecords.length}{(receiptFilter.trim() || statusFilter !== 'all') ? ` / 共 ${records.length}` : ''}）</CardTitle>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
              <div className="relative w-full sm:w-64">
                <Input
                  value={receiptFilter}
                  onChange={(e) => setReceiptFilter(e.target.value)}
                  placeholder="仓单号/质押单号/商家名称"
                  className="h-9 text-sm pr-8"
                />
                {receiptFilter && (
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                    onClick={() => setReceiptFilter('')}
                  >✕</button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: 'all', label: '全部' },
                  { key: 'pending', label: '待审批' },
                  { key: 'approved', label: '待数字凭证入池' },
                  { key: 'transferred', label: '待放款' },
                  { key: 'released', label: '已放款' },
                  { key: 'overdue', label: '已逾期' },
                  { key: 'rejected', label: '已驳回' },
                ].map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`px-2.5 py-1 rounded-full text-xs whitespace-nowrap transition-colors ${statusFilter === key ? 'bg-emerald-700 text-white font-medium' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {/* V9.66 金融机构侧财务对账单：与商户侧同口径（仅已完结款项 · 弹窗内可下载 Excel），范围跟随当前搜索——置于筛选行最右 */}
              <Button
                variant="outline"
                size="sm"
                disabled={!mounted || statementEntries.length === 0}
                title={`在线查看并下载 ${statementEntries.length} 张仓单的财务对账单（仓单汇总/质押明细/解押明细/逾期处置四表 · 仅已完结款项 · 弹窗内可下载 Excel）`}
                className="shrink-0 h-8 text-xs gap-1.5 sm:ml-auto"
                onClick={() => setStatementDialogOpen(true)}
              >
                <FileText className="h-3.5 w-3.5" />
                财务对账单
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {!mounted ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
          ) : filteredRecords.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-12">{receiptFilter.trim() ? '没有匹配该仓单的质押记录' : '暂无质押记录——发行方在「金融机构质押池」发起质押后将在此显示'}</p>
          ) : (
            filteredRecords.map(({ receipt, pledge, currentStatus }) => {
              const key = `${receipt.id}_${pledge.id}`;
              const isOpen = expanded === key;
              const isPending = pledge.approvalStatus === 'pending';
              // V9.57 双人复核子阶段：待初审 / 待复核；放款待初审 / 待确认
              const awaitingFirst = isPledgeAwaitingFirstReview(pledge);
              const awaitingSecond = isPledgeAwaitingSecondReview(pledge);
              const awaitingReleaseFirst = isPledgeAwaitingReleaseFirstReviewOrReturned(pledge);
              const awaitingReleaseConfirm = isPledgeAwaitingReleaseConfirm(pledge);
              const isActive = currentStatus === 'pledged' || currentStatus === 'approved' || currentStatus === 'accruing';
              const badge =
                isPending && pledge.rejectedToRole === 'biz_supervisor' ? { text: '财务驳回退回 · 待业务主管复核', cls: 'bg-orange-100 text-orange-800 hover:bg-orange-100' } :
                isPending && awaitingFirst ? { text: '待初审（人工定价）', cls: 'bg-amber-100 text-amber-800 hover:bg-amber-100' } :
                isPending && awaitingSecond ? { text: '初审通过 · 待业务主管复核', cls: 'bg-blue-100 text-blue-800 hover:bg-blue-100' } :
                pledge.approvalStatus === 'rejected' ? { text: '已驳回', cls: 'bg-red-100 text-red-700 hover:bg-red-100' } :
                pledge.approvalStatus === 'cancelled' ? { text: '已撤销', cls: 'bg-gray-100 text-gray-500 hover:bg-gray-100' } :
                currentStatus === 'approved' && !pledge.tokenTransferredAt ? { text: '凭证已铸 · 待商户确认质押', cls: 'bg-sky-100 text-sky-800 hover:bg-sky-100' } :
                currentStatus === 'transferred' && awaitingReleaseFirst ? { text: '数字凭证已入池 · 待放款初审', cls: 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100' } :
                currentStatus === 'transferred' && awaitingReleaseConfirm ? { text: '数字凭证已入池 · 待放款确认', cls: 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100' } :
                currentStatus === 'transferred' && pledge.rejectedToRole === 'fin_manager_review' ? { text: '放款初审驳回 · 待财务主管复核', cls: 'bg-orange-100 text-orange-800 hover:bg-orange-100' } :
                currentStatus === 'transferred' && pledge.rejectedToRole === 'fin_specialist' ? { text: '驳回被拒 · 待放款初审重审', cls: 'bg-orange-100 text-orange-800 hover:bg-orange-100' } :
                currentStatus === 'transferred' ? { text: '数字化凭证已入池 · 待放款', cls: 'bg-blue-100 text-blue-800 hover:bg-blue-100' } :
                currentStatus === 'approved' ? { text: '凭证已铸 · 待商户确认质押', cls: 'bg-sky-100 text-sky-800 hover:bg-sky-100' } :
                currentStatus === 'accruing' && pledge.debtCertTask?.status === 'minted' ? { text: '已放款 · 债权凭证已铸', cls: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100' } :
                currentStatus === 'accruing' && pledge.debtCertTask?.status === 'pending_task' ? { text: '已放款 · 凭证铸造任务待交付', cls: 'bg-violet-100 text-violet-800 hover:bg-violet-100' } :
                currentStatus === 'accruing' ? { text: '已放款', cls: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100' } :
                null;
              return (
                <div key={key} className="border border-gray-200 rounded-xl overflow-hidden">
                  <div
                    role="button"
                    tabIndex={0}
                    className="w-full flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 bg-gray-50/70 hover:bg-gray-50 transition-colors text-left cursor-pointer"
                    onClick={() => setExpanded(isOpen ? null : key)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setExpanded(isOpen ? null : key); }}
                  >
                    <div className="flex items-center gap-3">
                      {isOpen ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-gray-900 font-mono">{receipt.receiptNo}</span>
                          {badge ? <Badge className={badge.cls}>{badge.text}</Badge> : null}
                          {/* V9.124：借款逾期附加徽章（已放款未结清且已过借款到期日——到期即标的监测口径，红 + 流程态并存） */}
                          {(() => {
                            if (!['accruing', 'partially_redeemed'].includes(currentStatus) || !pledge.releasedAt) return null;
                            const od = getPledgeOverdueDays(pledge, nowTs);
                            if (od === null) return null;
                            return <Badge className="bg-red-100 text-red-700 hover:bg-red-100">借款已逾期 · {od} 天</Badge>;
                          })()}
                          {/* V9.50：待审批且本轮材料有变更时提示「材料已更新」（已审批记录的 log 保留审计不挂徽章） */}
                          {pledge.approvalStatus === 'pending' && (pledge.materialUpdateLog?.length ?? 0) > 0 && (
                            <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 text-[11px]">材料已更新</Badge>
                          )}
                          {!isActive && <Badge variant="outline" className="text-[11px]">已结束</Badge>}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          质押 {formatTokenAmount(pledge.tokenAmount)} 个数字凭证（占比 {pledge.valueShare.toFixed(4)}%）· 期限 {pledge.termDays} 天 · {new Date(pledge.startedAt).toLocaleString('zh-CN')} · 归属商家 {receipt.ownerCompany}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="text-right">
                        <div className="text-[11px] text-gray-400">核定金额</div>
                        <div className="font-bold text-gray-800">{formatReceiptValue(pledge.approvedAmount)}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-gray-400">已放款 USDC</div>
                        <div className="font-bold text-emerald-700">{formatReceiptValue(pledge.releasedHkdap)}</div>
                      </div>
                      {/* V9.57 复核（业务主管）：换人校验——同岗位隐藏，演示直进豁免 */}
                      {isPending && awaitingSecond && isActive && can('pledge.second_approve') && (role === 'both' || pledge.firstReviewedPosition !== role) && (
                        <Button
                          size="sm"
                          className="bg-blue-600 hover:bg-blue-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedReceiptId(receipt.id);
                            setSecondApproveNote('');
                            setReviewDialogOpen(true);
                          }}
                        >
                          <ShieldCheck className="h-3.5 w-3.5 mr-1" /> 复核生效
                        </Button>
                      )}
                      {isPending && awaitingFirst && isActive && can('pledge.first_approve') && (
                        <Button
                          size="sm"
                          className="bg-amber-600 hover:bg-amber-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedReceiptId(receipt.id);
                            // V9.111 财务驳回退回重审（rejectedToRole=fin_specialist 后回到初审）：仅可换合同——金额/利率/周期定死只读
                            const isFinRejectResubmit = pledge.rejectedToRole === 'fin_specialist' || pledge.rejectedToRole === 'fin_manager_review';
                            setFinRejectResubmit(isFinRejectResubmit);
                            setAmountInput(String(pledge.approvedAmount ?? pledge.referenceAmount ?? ''));
                            // 借款定价预填：利率取池参数默认，周期预填申请的质押期限（均可改）；财务驳回重审态定死已有值
                            setRateInput(String(pledge.annualRate ?? poolConfig?.annualRate ?? 8.5));
                            setTermInput(String(pledge.loanTermDays ?? pledge.termDays));
                            // V9.35：审批合同文件——打开时重置四类槽位（驳回重提场景可回显此前已传合同）
                            {
                              const prev = pledge.contracts || [];
                              const demo = demoPledgeContracts();
                              setContractLoan(prev.find((c) => c.kind === 'loan') || demo.loan);
                              setContractPledge(prev.find((c) => c.kind === 'pledge') || demo.pledge);
                              setContractGuarantee(prev.find((c) => c.kind === 'guarantee') || demo.guarantee);
                              setContractOthers(prev.filter((c) => c.kind === 'other').length > 0 ? prev.filter((c) => c.kind === 'other') : demo.others);
                              // V9.114 合同编码回显（驳回重提场景回显此前编码，初次为空）
                              setContractLoanCode(prev.find((c) => c.kind === 'loan')?.code ?? '');
                              setContractPledgeCode(prev.find((c) => c.kind === 'pledge')?.code ?? '');
                              setContractGuaranteeCode(prev.find((c) => c.kind === 'guarantee')?.code ?? '');
                            }
                            // V9.110 演示预填：初审备注拟真文案（可修改）
                            setFirstApproveNote('核定金额与报关价匹配，质押率在授信范围内，同意提交复核');
                            setApproveDialogOpen(true);
                          }}
                        >
                          <ClipboardCheck className="h-3.5 w-3.5 mr-1" /> {pledge.rejectedToRole === 'fin_specialist' || pledge.rejectedToRole === 'fin_manager_review' ? '重审（仅可换合同）' : '审批'}
                        </Button>
                      )}
                      {/* V9.38：行级「驳回」按钮移除——驳回功能已内联于审批弹窗底部 */}
                      {currentStatus === 'transferred' && awaitingReleaseFirst && can('pledge.first_release') && (
                        <Button
                          size="sm"
                          className="bg-indigo-600 hover:bg-indigo-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedReceiptId(receipt.id);
                            setReleaseStage('first');
                            // V9.110 演示预填：初审备注拟真文案
                            setReleaseReviewNote('入池凭证核验无误（签名钱包 / TxHash / 入池时间一致），同意提交财务管理岗确认');
                            setReleaseConfirmNote('');
                            setReleaseDialogOpen(true);
                          }}
                        >
                          <CircleDollarSign className="h-3.5 w-3.5 mr-1" /> 放款初审
                        </Button>
                      )}
                      {currentStatus === 'transferred' && pledge.rejectedToRole === 'fin_manager_review' && can('pledge.second_release') && (
                        <Button
                          size="sm"
                          className="bg-orange-600 hover:bg-orange-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedReceiptId(receipt.id);
                            // V9.110 演示预填：复核意见（同意可附说明，拒绝时必填拒绝理由）
                            setRejectReviewNote('同意驳回——入池凭证与核定要素不符属实，释放入池凭证退回业务主管重审');
                            setRejectReviewDialogOpen(true);
                          }}
                        >
                          <Scale className="h-3.5 w-3.5 mr-1" /> 复核驳回申请
                        </Button>
                      )}
                      {currentStatus === 'transferred' && awaitingReleaseConfirm && can('pledge.second_release') && (role === 'both' || pledge.releaseReviewedPosition !== role) && (
                        <Button
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedReceiptId(receipt.id);
                            setReleaseStage('confirm');
                            // V9.60 钱包登录前置：huiyin 钱包未登录先弹登录验证
                            if (!isWalletLoggedIn('huiyin')) {
                              setWalletLoginOpen(true);
                              return;
                            }
                            // V9.110 演示预填：凭据直接填入演示验证码
                            const demoCode = requestWalletVerificationCode('huiyin', getMpcWalletAccount('huiyin')?.email || '');
                            setReleaseEmailCode(demoCode.code || '');
                            setReleaseIssuedCode(demoCode.code || '');
                            setReleaseTwoFaCode(DEMO_TOTP_FILL_CODE);
                            setReleaseConfirmNote('入池凭证与核定要素核对无误，执行转账放款');
                            setReleaseDialogOpen(true);
                          }}
                        >
                          <CircleDollarSign className="h-3.5 w-3.5 mr-1" /> 确认放款
                        </Button>
                      )}
                      {/* V9.111 修订八：财务主管放款后发起「铸造债权收益权数字凭证」任务 → 派合约技术服务方 */}
                      {currentStatus === 'accruing' && !pledge.debtCertTask?.status && can('pledge.second_release') && (
                        <Button
                          size="sm"
                          className="bg-violet-600 hover:bg-violet-700"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDebtCertTarget({ receiptId: receipt.id, pledgeId: pledge.id, receiptNo: pledge.receiptNo });
                            setDebtCertDialogOpen(true);
                          }}
                        >
                          <ReceiptText className="h-3.5 w-3.5 mr-1" /> 铸造债权收益权凭证
                        </Button>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-gray-100">
                      {/* V9.124：借款逾期提示行（已放款未结清且已过借款到期日——到期即标，处置走解押/逾期处置流程） */}
                      {(() => {
                        if (!['accruing', 'partially_redeemed'].includes(currentStatus) || !pledge.releasedAt) return null;
                        const od = getPledgeOverdueDays(pledge, nowTs);
                        if (od === null) return null;
                        return (
                          <div className="px-4 py-2 bg-red-50/60 border-b border-red-100 text-xs text-red-700">
                            借款已逾期 {od} 天（到期日 {getPledgeMaturityDate(pledge)}）——请通过解押审核或逾期处置流程处理（系统到期即标，不自动处置）。
                          </div>
                        );
                      })()}
                      {/* 锁仓明细（项目目录 / 效期 / 数量） */}
                      <div className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mb-2">
                          <FileText className="h-3.5 w-3.5" />
                          仓单锁仓明细
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
                                <th className="py-2 pr-4 font-medium">项目目录</th>
                                <th className="py-2 pr-4 font-medium">批次</th>
                                <th className="py-2 pr-4 font-medium">效期</th>
                                <th className="py-2 pr-4 font-medium">剩余效期</th>
                                <th className="py-2 pr-4 font-medium text-right">锁定数量</th>
                                <th className="py-2 pr-4 font-medium text-right">报关单价</th>
                                <th className="py-2 font-medium text-right">报关价总估值</th>
                              </tr>
                            </thead>
                            <tbody>
                              {pledge.lockedItems.map((item, i) => (
                                <tr key={i} className="border-b border-gray-50 last:border-0">
                                  <td className="py-2.5 pr-4 text-gray-800">{item.itemName}</td>
                                  <td className="py-2.5 pr-4 text-gray-500 font-mono text-xs">{item.batchNo || '—'}</td>
                                  <td className="py-2.5 pr-4 text-gray-500">{item.expiryDate}</td>
                                  <td className="py-2.5 pr-4 text-xs">
                                    <span className={(() => { const d = getItemRemainingShelfDays(item.expiryDate, nowTs); return d === null ? 'text-gray-400' : d === 0 ? 'text-red-600 font-medium' : d < 90 ? 'text-amber-600' : 'text-gray-600'; })()}>{formatRemainingShelfDays(item.expiryDate, nowTs)}</span>
                                  </td>
                                  <td className="py-2.5 pr-4 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                                  <td className="py-2.5 pr-4 text-right text-gray-500 text-xs">{formatReceiptValue(item.unitPrice ?? 0)}</td>
                                  <td className="py-2.5 text-right text-emerald-700 font-medium">{formatReceiptValue(((item.unitPrice ?? 0) * item.quantity))}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                      <div className="px-4 pb-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-gray-500 border-t border-gray-50 pt-3">
                        <span>质押数字凭证数量：{formatTokenAmount(pledge.tokenAmount)} 个（占比 {pledge.valueShare.toFixed(4)}%）</span>
                        <span>质押率（人工核定）：{pledge.approvalStatus === 'approved' ? `${pledge.pledgeRate}%` : '—'}</span>
                        <span>年化利率：{pledge.annualRate !== undefined ? `${pledge.annualRate}%` : '—'}</span>
                        <span>借款周期：{pledge.loanTermDays !== undefined ? `${pledge.loanTermDays} 天` : '—'}</span>
                        <span>借款利息（全周期）：{pledge.releasedHkdap > 0 ? formatReceiptValue(getPledgeFullTermInterest(pledge)) : '未放款'}</span>
                        {pledge.contracts && pledge.contracts.length > 0 && (
                          <span className="inline-flex items-center gap-1 flex-wrap">
                            <FileText className="h-3 w-3 text-gray-400" />审批合同 {pledge.contracts.length} 份：
                            {pledge.contracts.map((c, ci) => (
                              <span key={`${c.kind}-${ci}`} className="inline-flex items-center gap-1 text-[11px]">
                                <button type="button"
                                  onClick={(e) => { e.stopPropagation(); openPreview(c, PLEDGE_CONTRACT_LABELS[c.kind] || '合同文件', [['合同类型', PLEDGE_CONTRACT_LABELS[c.kind] || '合同文件'], ['仓单', receipt.receiptNo], ['核定金额', formatReceiptValue(pledge.approvedAmount)], ['签署日期', pledge.approvedAt ? new Date(pledge.approvedAt).toLocaleDateString('zh-CN') : '—'], ['上传人', c.uploadedBy || '—']]); }}
                                  className="inline-flex items-center text-blue-600 hover:underline">
                                  {PLEDGE_CONTRACT_LABELS[c.kind] || '合同文件'}
                                </button>
                                {/* V9.77：全员可下载 */}
                                <button type="button" onClick={(e) => { e.stopPropagation(); downloadMaterialFile(c); }}
                                  className="text-sky-600 hover:underline">下载</button>
                                {ci < pledge.contracts!.length - 1 ? '、' : ''}
                              </span>
                            ))}
                          </span>
                        )}
                        {/* 历史种子兼容：V9.35 前的单合同文件展示 */}
                        {!pledge.contracts?.length && pledge.contractNo && (
                          <span className="inline-flex items-center gap-1"><FileText className="h-3 w-3 text-gray-400" />合同 {pledge.contractNo}{pledge.contractFile ? ` · ${pledge.contractFile.name}` : ''}
                            {pledge.contractFile && (
                              <button type="button" onClick={(e) => { e.stopPropagation(); openPreview(pledge.contractFile, '质押合同', [['合同编号', pledge.contractNo ?? '—'], ['仓单', receipt.receiptNo], ['质押数字凭证', `${formatTokenAmount(pledge.tokenAmount)} 个（占比 ${pledge.valueShare.toFixed(2)}%）`], ['核定金额', formatReceiptValue(pledge.approvedAmount)], ['签署日期', pledge.approvedAt ? new Date(pledge.approvedAt).toLocaleDateString('zh-CN') : '—']]); }}
                                className="inline-flex items-center text-blue-600 hover:underline ml-1 text-[11px]"><Eye className="h-3 w-3 mr-0.5" />预览</button>
                            )}
                          </span>
                        )}
                        {pledge.rejectReason && (
                          <span className="inline-flex items-center gap-1 text-red-600"><Ban className="h-3 w-3" />驳回理由：{pledge.rejectReason}{pledge.rejectedAt ? `（${new Date(pledge.rejectedAt).toLocaleString('zh-CN')}）` : ''}</span>
                        )}
                        {pledge.approvalStatus === 'cancelled' && (
                          <span className="inline-flex items-center gap-1 text-gray-500"><XCircle className="h-3 w-3" />已撤销{pledge.cancelledAt ? `（${new Date(pledge.cancelledAt).toLocaleString('zh-CN')}）` : ''}{pledge.cancelUnlockPending ? ' · 仓库解除锁仓中' : pledge.cancelUnlockVoucher ? ' · 仓库已解锁货权' : ''}</span>
                        )}
                        {pledge.approvedAt && (
                          <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-emerald-500" />审批通过 {new Date(pledge.approvedAt).toLocaleString('zh-CN')}</span>
                        )}
                        {pledge.tokenTransferredAt && (
                          <span className="inline-flex items-center gap-1"><Wallet className="h-3 w-3 text-indigo-500" />数字化凭证已入池 {new Date(pledge.tokenTransferredAt).toLocaleString('zh-CN')}{pledge.transferSignerWallet ? ` · 执行：${pledge.transferSignerWallet}` : ''}{pledge.transferTxHash ? ` · ${pledge.transferTxHash.slice(0, 14)}…` : ''}</span>
                        )}
                        {pledge.releasedAt && (
                          <span className="inline-flex items-center gap-1"><CircleDollarSign className="h-3 w-3 text-emerald-500" />已放款 {formatReceiptValue(pledge.releasedHkdap)} · {new Date(pledge.releasedAt).toLocaleString('zh-CN')}{pledge.stablecoinWalletAddress ? ' · 接收钱包 ' : ''}{pledge.stablecoinWalletAddress && <CopyableValue value={pledge.stablecoinWalletAddress} label="接收钱包地址" className="text-[11px]" />}{pledge.releasedBy ? ` · ${pledge.releasedBy}` : ''}</span>
                        )}
                        {currentStatus === 'approved' && (
                          <span className="inline-flex items-center gap-1 text-amber-700"><Clock className="h-3 w-3 text-amber-500" />仓单数字化凭证已铸 · 待商户确认质押（入池）</span>
                        )}
                        {currentStatus === 'transferred' && (
                          <span className="inline-flex items-center gap-1 text-amber-700"><Clock className="h-3 w-3 text-amber-500" />数字化凭证已入池 · 待金融机构放款</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* 审批 Dialog：人工核定金额 + 合同编号 + 合同文件上传 → 状态「已审批·待数字凭证入池」 */}
      <Dialog open={approveDialogOpen} onOpenChange={(o) => { setApproveDialogOpen(o); if (o) setFirstApproveNote(''); }}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-600" />
              质押审批 · 人工定价 + 合同
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono text-sm">{selected.receipt.receiptNo}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押数字凭证数量</span><span className="font-medium">{formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 {selected.pledge.valueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500">申请时间</span><span className="font-medium">{new Date(selected.pledge.startedAt).toLocaleString('zh-CN')}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押期限</span><span className="font-medium">{selected.pledge.termDays} 天</span></div>
                <div className="flex justify-between"><span className="text-gray-500 shrink-0">待审批质押项商品报关价总估值</span><span className="font-medium">{formatReceiptValue(selected.pledge.referenceAmount ?? selected.pledge.approvedAmount)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">锁定商品</span><span className="font-medium">{selected.pledge.lockedItems.length} 项</span></div>
              </div>
              {/* 锁仓明细（含生产批次——仓库 WMS 按批次锁仓/解锁的核对依据） */}
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100 text-left text-gray-400">
                      <th className="px-3 py-2 font-medium">项目目录</th>
                      <th className="px-3 py-2 font-medium">批次</th>
                      <th className="px-3 py-2 font-medium">效期</th>
                      <th className="px-3 py-2 font-medium">剩余效期</th>
                      <th className="px-3 py-2 font-medium text-right">锁定数量</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.pledge.lockedItems.map((item, i) => (
                      <tr key={i} className="border-b border-gray-50 last:border-0">
                        <td className="px-3 py-2 text-gray-800">{item.itemName}</td>
                        <td className="px-3 py-2 text-gray-500 font-mono">{item.batchNo || '—'}</td>
                        <td className="px-3 py-2 text-gray-500">{item.expiryDate}</td>
                        <td className="px-3 py-2 text-xs">
                          <span className={(() => { const d = getItemRemainingShelfDays(item.expiryDate, nowTs); return d === null ? 'text-gray-400' : d === 0 ? 'text-red-600 font-medium' : d < 90 ? 'text-amber-600' : 'text-gray-600'; })()}>{formatRemainingShelfDays(item.expiryDate, nowTs)}</span>
                        </td>
                        <td className="px-3 py-2 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {/* 用户质押申请时提交的信息（人工定价核对依据） */}
              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-sm space-y-2">
                <div className="text-xs font-medium text-amber-700 flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" /> 用户申请时提交的信息
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-gray-500 shrink-0">USDC收款地址（USDC 接收钱包）</span>
                  <CopyableValue
                    value={selected.pledge.stablecoinWalletAddress || ''}
                    display={selected.pledge.stablecoinWalletAddress || '—'}
                    label="USDC收款地址"
                    className="justify-end text-right"
                    nowrap
                  />
                </div>
                {/* V9.58 企业授信额度（质押核定硬上限） */}
                {(() => {
                  const rem = getRemainingCredit();
                  return rem.hasCredit ? (
                    <div className="flex justify-between gap-3">
                      <span className="text-gray-500 shrink-0">企业授信额度（生效 / 占用 / 剩余）</span>
                      <span className="text-right text-xs">
                        <span className="font-medium text-gray-800">{rem.limit.toLocaleString('zh-CN')}</span>
                        <span className="text-gray-400 mx-1">/</span>
                        <span className="text-gray-800">{rem.occupied.toLocaleString('zh-CN')}</span>
                        <span className="text-gray-400 mx-1">/</span>
                        <span className={`font-semibold ${rem.remaining >= Number(amountInput || 0) ? 'text-emerald-700' : 'text-red-600'}`}>{rem.remaining.toLocaleString('zh-CN')}</span>
                      </span>
                    </div>
                  ) : (
                    <div className="rounded-md border border-red-200 bg-red-50 px-2 py-1.5 text-[11px] text-red-700">该企业暂无生效授信——请先在「授信管理」完成预授信审批后再审批质押</div>
                  );
                })()}
                {/* V9.52 用款计划（商户申请填写 · 人工核定参考） */}
                <div className="flex justify-between gap-3">
                  <span className="text-gray-500 shrink-0">用款计划（期望用款日期 / 金额需求）</span>
                  <span className="text-right">
                    <span className="font-medium text-gray-800">{selected.pledge.requestedFundDate || '—'}</span>
                    <span className="text-gray-400 mx-1">/</span>
                    <span className="font-medium text-gray-800">
                      {selected.pledge.requestedFundAmount ? formatReceiptValue(selected.pledge.requestedFundAmount) : '—'}
                    </span>
                  </span>
                </div>
              </div>
              {/* V9.34 合规审核：创建五类材料 + 保税仓锁仓凭证（预览/下载）；V9.50 快照优先 */}
              <ReceiptReviewFilesPanel receiptId={selected.receipt.id} pledgeId={selected.pledge.id} />
              {/* V9.50 更新文件展示模块：本轮新上传/替换材料（log 为空整块隐藏） */}
              <PledgeMaterialUpdatesPanel pledge={selected.pledge} receiptNo={selected.receipt.receiptNo} />
              {/* V9.111 财务驳回退回重审：仅可换合同——金额/利率/周期定死只读 */}
              {finRejectResubmit && (
                <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 text-xs text-orange-800 space-y-1">
                  <div className="font-medium">财务驳回退回重审 · 仅可更换合同文件</div>
                </div>
              )}
              <div className="space-y-1.5">
                <Label>人工核定放款金额（USDC）{finRejectResubmit && <span className="text-[11px] text-orange-600 font-normal">（已定死 · 不可修改）</span>}</Label>
                <Input type="number" value={amountInput} onChange={(e) => setAmountInput(e.target.value)} className="h-11" disabled={finRejectResubmit} />
                {/* V9.67 修订四：单笔与多笔累计双维度授信门控——超限实时提醒且不可审批通过（触发重新调整授信结果） */}
                {(() => {
                  const amount = Number(amountInput);
                  if (!amount || amount <= 0) return null;
                  const head = getCreditHeadroomForAmount(amount);
                  if (head.ok) return null;
                  return (
                    <div className="rounded-md border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-700 space-y-0.5">
                      <div className="font-medium">{head.mode === 'single' ? '单笔核定金额超出授信总额' : '多笔累计超出授信总额'}</div>
                      <div>生效授信 {head.limit.toLocaleString('zh-CN')} · 在途占用 {head.occupied.toLocaleString('zh-CN')} · 本笔核定 {head.amount.toLocaleString('zh-CN')}{head.mode === 'cumulative' ? ' · 累计超限' : ''}（超出 {head.excess.toLocaleString('zh-CN')} USDC）</div>
                      <div>无法审批通过——请对该商户重新调整授信结果（授信管理 → 调整额度）后再审批，或降低本笔核定金额。</div>
                    </div>
                  );
                })()}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>年化利率（%）<span className="text-red-500">*</span>{finRejectResubmit && <span className="text-[11px] text-orange-600 font-normal">（已定死）</span>}</Label>
                  <Input type="number" min={0} step={0.1} value={rateInput} onChange={(e) => setRateInput(e.target.value)} className="h-11" disabled={finRejectResubmit} />
                </div>
                <div className="space-y-1.5">
                  <Label>借款周期（天）<span className="text-red-500">*</span>{finRejectResubmit && <span className="text-[11px] text-orange-600 font-normal">（已定死）</span>}</Label>
                  <Input type="number" min={1} step={1} value={termInput} onChange={(e) => setTermInput(e.target.value)} className="h-11" disabled={finRejectResubmit} />
                </div>
              </div>
              {/* V9.35 审批合同文件（替代原合同编号 + 单合同文件）：借款合同/质押合同必传、担保合同选传、更多合同文件 */}
              <div className="space-y-2">
                <div className="text-sm font-medium text-gray-800">审批合同文件</div>
                <ContractSlot
                  label="借款合同" required file={contractLoan}
                  code={contractLoanCode} onCodeChange={setContractLoanCode}
                  onPick={setContractLoan} onClear={() => setContractLoan(null)}
                  onPreview={(f) => openPreview(f, '借款合同', [['仓单', selected.receipt.receiptNo], ['质押数字凭证', `${formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 ${selected.pledge.valueShare.toFixed(2)}%）`], ['核定金额', formatReceiptValue(Number(amountInput) || 0)], ['签署日期', new Date().toLocaleDateString('zh-CN')]])}
                />
                <ContractSlot
                  label="质押合同" required file={contractPledge}
                  code={contractPledgeCode} onCodeChange={setContractPledgeCode}
                  onPick={setContractPledge} onClear={() => setContractPledge(null)}
                  onPreview={(f) => openPreview(f, '质押合同', [['仓单', selected.receipt.receiptNo], ['质押数字凭证', `${formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 ${selected.pledge.valueShare.toFixed(2)}%）`], ['核定金额', formatReceiptValue(Number(amountInput) || 0)], ['签署日期', new Date().toLocaleDateString('zh-CN')]])}
                />
                <ContractSlot
                  label="担保合同" file={contractGuarantee}
                  code={contractGuaranteeCode} onCodeChange={setContractGuaranteeCode}
                  onPick={setContractGuarantee} onClear={() => setContractGuarantee(null)}
                  onPreview={(f) => openPreview(f, '担保合同', [['仓单', selected.receipt.receiptNo], ['核定金额', formatReceiptValue(Number(amountInput) || 0)], ['签署日期', new Date().toLocaleDateString('zh-CN')]])}
                />
                {/* 更多合同文件（选传，可多份） */}
                <div className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-medium text-gray-800">更多合同文件 <span className="text-[11px] text-gray-400 font-normal">（选传 · 可多份）</span></div>
                    <label className="inline-flex items-center h-7 px-2.5 rounded-md text-xs cursor-pointer border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100">
                      <Upload className="h-3.5 w-3.5 mr-1" /> 添加
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            const dataUrl = await readContractDataUrl(f);
                            setContractOthers((prev) => [...prev, { name: f.name, size: f.size, dataUrl }]);
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  {contractOthers.length > 0 && (
                    <div className="space-y-2">
                      {contractOthers.map((f, i) => (
                        <div key={`${f.name}-${i}`} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-gray-500 truncate">{f.name}{f.size ? ` · ${(f.size / 1024).toFixed(0)} KB` : ''}</span>
                            <span className="flex items-center gap-1.5 shrink-0">
                              <button type="button" className="text-blue-600 hover:underline" onClick={() => openPreview(f, '合同文件', [['仓单', selected.receipt.receiptNo]])}>预览</button>
                              <button type="button" className="text-gray-400 hover:text-red-600" onClick={() => setContractOthers((prev) => prev.filter((_, idx) => idx !== i))}><XCircle className="h-3.5 w-3.5" /></button>
                            </span>
                          </div>
                          <Input
                            value={f.code ?? ''}
                            onChange={(e) => setContractOthers((prev) => prev.map((o, idx) => (idx === i ? { ...o, code: e.target.value } : o)))}
                            placeholder="合同编码（选填）"
                            className="h-8 text-xs font-mono"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          {/* V9.84：审核备注（选填）——初审意见随通过落库，业务主管复核与后续环节可见 */}
          <div className="space-y-1.5">
            <Label className="text-xs">审核备注（选填）</Label>
            <Textarea value={firstApproveNote} onChange={(e) => setFirstApproveNote(e.target.value)} rows={2} placeholder="如：核定金额与报关价匹配，质押率在授信范围内，同意提交复核" />
          </div>
          <DialogFooter>
            {/* V9.36：审批弹窗去掉「取消」，直接展示驳回 + 审核通过两个决策动作；财务驳回重审模式隐藏驳回（已驳回过，仅可换合同重提） */}
            {!finRejectResubmit && (
              <Button
                variant="outline"
                className="text-red-600 border-red-200 hover:bg-red-50"
                onClick={() => { setRejectReason(''); setRejectDialogOpen(true); }}
              >
                <Ban className="h-4 w-4 mr-1" /> 驳回质押申请
              </Button>
            )}
            <Button className="bg-amber-600 hover:bg-amber-700" onClick={handleApprove} disabled={submitting || (Number(amountInput) > 0 && !getCreditHeadroomForAmount(Number(amountInput)).ok)}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
              {finRejectResubmit ? '重审通过 · 提交业务主管复核（合同已更换）' : '初审通过 · 提交业务主管复核'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* V9.57 质押复核弹窗（业务主管）：只读展示初审定价/合同/材料/锁仓明细/初审留痕，确认生效或驳回 */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="sm:max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-blue-600" />
              质押复核 · 业务主管确认生效
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono text-sm">{selected.receipt.receiptNo}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押数字凭证数量</span><span className="font-medium">{formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 {selected.pledge.valueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500 shrink-0">待审批质押项商品报关价总估值</span><span className="font-medium">{formatReceiptValue(selected.pledge.referenceAmount ?? selected.pledge.approvedAmount)}</span></div>
              </div>
              {/* 初审结果（只读） */}
              <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-sm space-y-2">
                <div className="text-xs font-medium text-blue-700 flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> 初审结果（运营专员已定价 · 本复核不接受改价，需调整请驳回退回重审）</div>
                <div className="flex justify-between"><span className="text-gray-500">初审核定放款金额</span><span className="font-semibold text-blue-900">{formatReceiptValue(selected.pledge.approvedAmount)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">年化利率 / 借款周期</span><span className="font-medium">{selected.pledge.annualRate ?? getPledgeAnnualRate(selected.pledge)}% / {getPledgeLoanTermDays(selected.pledge)} 天</span></div>
                <div className="flex justify-between"><span className="text-gray-500">初审留痕</span><span className="text-xs">{selected.pledge.firstReviewedBy} · {selected.pledge.firstReviewedAt ? new Date(selected.pledge.firstReviewedAt).toLocaleString('zh-CN') : ''}</span></div>
                {selected.pledge.firstReviewNote && <div className="flex justify-between gap-3"><span className="text-gray-500 shrink-0">初审意见</span><span className="text-xs text-blue-900 text-right">{selected.pledge.firstReviewNote}</span></div>}
                {selected.pledge.contracts && selected.pledge.contracts.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="text-gray-500">初审合同（可预览/下载）</div>
                    {selected.pledge.contracts.map((c, ci) => (
                      <div key={`first-c-${ci}`} className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-gray-700 truncate">{PLEDGE_CONTRACT_LABELS[c.kind]} · {c.name}</span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          <button type="button" className="text-sky-600 hover:underline" onClick={() => openPreview(c, PLEDGE_CONTRACT_LABELS[c.kind] || '合同文件', [['合同类型', PLEDGE_CONTRACT_LABELS[c.kind] || '合同文件'], ['仓单', selected.receipt.receiptNo], ['核定金额', formatReceiptValue(selected.pledge.approvedAmount)], ['上传人', c.uploadedBy || '—']])}>预览</button>
                          <span className="text-gray-200">|</span>
                          <button type="button" className="text-sky-600 hover:underline" onClick={() => downloadMaterialFile(c)}>下载</button>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {/* V9.81 修订三：初审合同展示收口——仅保留初审结果卡内逐份预览/下载行（原卡外列表与之重复，移除） */}
              {/* V9.81 修订：质押商品明细——业务主管复核时可核对该质押单锁仓商品 */}
              <PledgeLockedItemsTable items={selected.pledge.lockedItems} />
              <ReceiptReviewFilesPanel receiptId={selected.receipt.id} pledgeId={selected.pledge.id} />
              <PledgeMaterialUpdatesPanel pledge={selected.pledge} receiptNo={selected.receipt.receiptNo} />
              {/* V9.67 修订四：复核生效前再校验授信门控（初审→复核窗口期授信可能已调整/占用变化） */}
              {(() => {
                const head = getCreditHeadroomForAmount(selected?.pledge.approvedAmount ?? 0);
                if (head.ok) return null;
                return (
                  <div className="rounded-md border border-red-200 bg-red-50 px-2.5 py-2 text-xs text-red-700 space-y-0.5">
                    <div className="font-medium">该笔核定已超出授信总额（{head.mode === 'single' ? '单笔超限' : '多笔累计超限'}）</div>
                    <div>生效授信 {head.limit.toLocaleString('zh-CN')} · 在途占用 {head.occupied.toLocaleString('zh-CN')} · 本笔核定 {head.amount.toLocaleString('zh-CN')}（超出 {head.excess.toLocaleString('zh-CN')} USDC）——无法审批生效，请重新调整授信结果后复核。</div>
                  </div>
                );
              })()}
            </div>
          )}
          {/* V9.84：复核备注（选填）——复核意见随生效落库，后续放款环节可见 */}
          <div className="space-y-1.5">
            <Label className="text-xs">审核备注（选填）</Label>
            <Textarea value={secondApproveNote} onChange={(e) => setSecondApproveNote(e.target.value)} rows={2} placeholder="如：初审定价与授信额度匹配，同意生效" />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              className="text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => { setRejectReason('初审定价与授信占用核对存在偏差，退回运营专员重新核定'); setRejectDialogOpen(true); }}
            >
              <Ban className="h-4 w-4 mr-1" /> 驳回质押申请
            </Button>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleSecondApprove} disabled={submitting || !getCreditHeadroomForAmount(selected?.pledge.approvedAmount ?? 0).ok}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
              复核通过 · 审批生效
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* USDC 放款标记 Dialog：核验铸造记录与入池凭证 → 金融机构管理员钱包凭据验证（邮箱验证码+身份验证器）放款 */}
      <Dialog open={releaseDialogOpen} onOpenChange={setReleaseDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Landmark className="h-5 w-5 text-emerald-600" />
              {releaseStage === 'first' ? 'USDC 放款初审 · 核验仓单凭证铸造记录（财务专员）' : 'USDC 放款确认 · 凭据验证并执行转账（财务管理岗）'}
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono text-sm">{selected.receipt.receiptNo}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">仓单凭证</span><span className="font-medium font-mono text-xs">{selected.mintDelivery?.tokenSymbol || '—'}（{formatTokenAmount(selected.pledge.tokenAmount)} 个在押 · 占比 {selected.pledge.valueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between gap-3 items-center">
                  <span className="text-gray-500 shrink-0">铸造记录</span>
                  <span className="font-medium font-mono text-xs break-all text-right flex items-center gap-2">
                    {selected.mintDelivery ? `合约 ${selected.mintDelivery.contractAddress.slice(0, 12)}… · ${selected.mintDelivery.mintTxHash.slice(0, 14)}…（${new Date(selected.mintDelivery.deliveredAt).toLocaleString('zh-CN')}）` : '—'}
                    {selected.mintDelivery && <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 text-[10px] shrink-0">核验通过 ✓</Badge>}
                  </span>
                </div>
                <div className="flex justify-between"><span className="text-gray-500">审批核定</span><span className="font-bold text-emerald-700 text-base">{formatReceiptValue(selected.pledge.approvedAmount)}</span></div>
              </div>
              {/* V9.81：质押商品明细——财务两岗放款初审/确认均可核对该质押单锁仓商品 */}
              <PledgeLockedItemsTable items={selected.pledge.lockedItems} />
              {/* V9.69 放款展示收口：初审（财务专员）只展示转账金额与质押信息——不展示余额/手续费/收付款地址/目标链（去 Web3 化文案）；确认放款（财务管理岗）展示完整转账要素（余额校验口径不变） */}
              {releaseStage === 'first' ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-sm space-y-1.5">
                  <div className="text-xs font-medium text-emerald-900">转账信息</div>
                  <div className="flex justify-between items-baseline">
                    <span className="text-gray-500">转账金额</span>
                    <span className="font-bold text-emerald-700 text-base">{releaseQuote ? `${releaseQuote.symbol} ${formatWalletAmount(releaseQuote.amount)}` : '—'}</span>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-sm space-y-1.5">
                  <div className="text-xs font-medium text-emerald-900">转账信息</div>
                  <div className="flex justify-between items-baseline">
                    <span className="text-gray-500">转账金额</span>
                    <span className="font-bold text-emerald-700 text-base">{releaseQuote ? `${releaseQuote.symbol} ${formatWalletAmount(releaseQuote.amount)}` : '—'}</span>
                  </div>
                  <div className="flex justify-between gap-3 items-center">
                    <span className="text-gray-500 shrink-0">付款钱包</span>
                    <CopyableValue
                      value={releaseQuote?.walletAddress || '（金融机构管理员钱包未激活）'}
                      label="付款钱包地址（金融机构管理员 MPC 钱包）"
                      className="justify-end text-right text-xs"
                      nowrap
                    />
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">账户余额</span>
                    <span className="font-medium">{releaseQuote ? `${releaseQuote.symbol} ${formatWalletAmount(releaseQuote.balance)}` : '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">预估手续费（链上 gas 费）</span>
                    <span className="font-medium font-mono">
                      {releaseQuote ? `${formatWalletAmount(releaseQuote.gasFee)} ${releaseQuote.symbol}` : '—'}
                      <span className="text-gray-400 font-normal font-sans ml-1">（金融机构管理员钱包支付）</span>
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">平台服务费（放款服务费 0.3% · 千三）</span>
                    <span className="font-medium font-mono">
                      {releaseQuote ? `${formatWalletAmount(calcHuiyinLoanFee(selected.pledge.approvedAmount))} ${releaseQuote.symbol}` : '—'}
                      <span className="text-gray-400 font-normal font-sans ml-1">（金融机构支付 · 额外支付 · 不动放款本金）</span>
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-emerald-100 pt-1.5">
                    <span className="text-gray-500">合计扣减（本金 + gas + 平台服务费）</span>
                    <span className="font-medium font-mono">{releaseQuote ? `${releaseQuote.symbol} ${formatWalletAmount(releaseQuote.totalDebit + calcHuiyinLoanFee(selected.pledge.approvedAmount))}` : '—'}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-gray-500 shrink-0">目标链</span>
                    <span className="text-right text-xs text-gray-700">
                      <span className="font-medium text-gray-900">{releaseQuote?.chain.badge || '—'}</span>
                      {releaseQuote ? ` · ${releaseQuote.chain.name}` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 items-center">
                    <span className="text-gray-500 shrink-0">收款钱包</span>
                    <CopyableValue
                      value={selected.pledge.stablecoinWalletAddress || selected.issuerWalletAddress || ''}
                      label="收款钱包地址（用户登记的USDC接收钱包）"
                      className="justify-end text-right text-xs"
                      nowrap
                    />
                  </div>
                  {releaseQuote && !releaseQuote.sufficient && (
                    <div className="rounded-md border border-red-200 bg-red-50 px-2 py-1.5 text-xs text-red-700">
                      {releaseQuote.blockMessage}
                    </div>
                  )}
                </div>
              )}
              {/* V9.34 合规审核 + V9.37：创建五类材料 + 锁仓凭证 + 业务管理员审批合同（预览/下载） */}
              <ReceiptReviewFilesPanel receiptId={selected.receipt.id} pledgeId={selected.pledge.id} includeContracts />
              {/* V9.57 初审视图：备注输入（财务专员核验结论） */}
              {releaseStage === 'first' && (
                <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-3 space-y-2">
                  <Label className="text-xs text-indigo-800">核验备注（选填）</Label>
                  <Input value={releaseReviewNote} onChange={(e) => setReleaseReviewNote(e.target.value)} placeholder="如：入池凭证核验无误（签名钱包 / TxHash / 入池时间一致）" className="h-9 text-sm" />
                </div>
              )}
              {/* V9.69：确认视图展示放款初审留痕（财务专员核验意见——财务管理岗确认前可见） */}
              {releaseStage === 'confirm' && selected.pledge.releaseReviewedBy && (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 text-sm space-y-1">
                  <div className="text-xs font-medium text-indigo-700 flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> 放款初审留痕（财务专员）</div>
                  <div className="text-xs text-gray-600">
                    {selected.pledge.releaseReviewedBy} · {selected.pledge.releaseReviewedAt ? new Date(selected.pledge.releaseReviewedAt).toLocaleString('zh-CN') : ''}
                    {selected.pledge.releaseReviewNote ? ` · ${selected.pledge.releaseReviewNote}` : ''}
                  </div>
                </div>
              )}
              {/* V9.84：确认视图展示复核意见（业务主管审批备注——上游环节审核意见可追溯） */}
              {releaseStage === 'confirm' && selected.pledge.approvedBy && (
                <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3 text-sm space-y-1">
                  <div className="text-xs font-medium text-blue-700 flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> 质押复核意见（业务主管）</div>
                  <div className="text-xs text-gray-600">
                    {selected.pledge.approvedBy} · {selected.pledge.approvedAt ? new Date(selected.pledge.approvedAt).toLocaleString('zh-CN') : ''}
                    {selected.pledge.approvedNote ? ` · ${selected.pledge.approvedNote}` : ''}
                  </div>
                </div>
              )}
              {/* V9.39：金融机构管理员钱包凭据验证（邮箱验证码 + 身份验证器验证码）替代托管流水号录入——仅确认视图 */}
              <div className={`rounded-lg bg-indigo-50 border border-indigo-200 p-3 space-y-2.5 ${releaseStage === 'first' ? 'hidden' : ''}`}>
                <div className="text-xs font-medium text-indigo-800">金融机构管理员钱包凭据验证</div>
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <span>绑定邮箱：</span>
                  <span className="font-mono">{getMpcWalletAccount('huiyin')?.email || '（未激活——请先在「用户钱包」激活金融机构钱包）'}</span>
                </div>
                <div className="space-y-1">
                  <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
                    <Input value={releaseEmailCode} onChange={(e) => setReleaseEmailCode(e.target.value)} placeholder="输入6位验证码" className="h-9 font-mono" />
                    <Button variant="outline" className="h-9 text-xs" onClick={async () => {
                      const email = getMpcWalletAccount('huiyin')?.email || '';
                      const r = requestWalletVerificationCode('huiyin', email);
                      if (r.success) setReleaseIssuedCode(r.code || '');
                    }}>
                      发送验证码
                    </Button>
                  </div>
                  {releaseIssuedCode && (
                    <p className="text-xs text-indigo-700 bg-white border border-indigo-200 rounded px-2 py-1">验证码：<span className="font-mono font-semibold">{releaseIssuedCode}</span></p>
                  )}
                </div>
                <div className="space-y-1">
                  <Input type="text" maxLength={6} inputMode="numeric" value={releaseTwoFaCode} onChange={(e) => setReleaseTwoFaCode(e.target.value.replace(/\D/g, ''))} placeholder="身份验证器验证码（6 位）" className="h-9 font-mono tracking-widest" />
                  <p className="text-[11px] text-gray-400">打开验证器 App 获取当前动态码</p>
                </div>
                {/* V9.39：身份验证器连续错误达上限后的锁定提示 */}
                <WalletTwoFaLockNotice message={releaseTwoFaLockMessage} />
              </div>
            </div>
          )}
          {/* V9.84：放款确认备注（选填，仅确认视图）——财务管理岗意见随放款落库可查 */}
          {releaseStage === 'confirm' && (
            <div className="space-y-1.5">
              <Label className="text-xs">审核备注（选填）</Label>
              <Textarea value={releaseConfirmNote} onChange={(e) => setReleaseConfirmNote(e.target.value)} rows={2} placeholder="如：凭据验证通过，放款金额与核定一致，同意转账" />
            </div>
          )}
          <DialogFooter className="flex-col items-stretch gap-2 sm:items-stretch">
            {/* V9.79 四级逐级驳回：放款初审/确认弹窗均可驳回（财务专员→业务主管 / 财务主管→财务专员），须填驳回理由 */}
            <Button
              variant="outline"
              className="text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => { setRejectReason('入池凭证签名钱包与登记地址不一致，需退回核实'); setRejectDialogOpen(true); }}
            >
              <Ban className="h-4 w-4 mr-1" /> 驳回退回重审
            </Button>
            <div className="flex items-center justify-between gap-2">
              <Button variant="outline" onClick={() => setReleaseDialogOpen(false)}>取消</Button>
              {releaseStage === 'first' ? (
                <Button className="bg-indigo-600 hover:bg-indigo-700" onClick={handleRelease} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
                  初审通过 · 提交财务管理岗确认
                </Button>
              ) : (
                <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleRelease} disabled={submitting || releaseTwoFaLocked || (releaseQuote !== null && !releaseQuote.sufficient)} title={releaseTwoFaLocked ? releaseTwoFaLockMessage || undefined : releaseQuote && !releaseQuote.sufficient ? releaseQuote.blockMessage : undefined}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
                核验无误 · 确认放款 {selected ? formatReceiptValue(selected.pledge.approvedAmount) : ''}
              </Button>
            )}
              </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* V9.88 财务主管复核驳回申请 Dialog：质押单信息 + 仓单数字化凭证信息 + 财务专员驳回意见 → 同意驳回（释放数字凭证+退业务主管）/ 拒绝驳回（意见必填+退财务专员） */}
      <Dialog open={rejectReviewDialogOpen} onOpenChange={setRejectReviewDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Scale className="h-5 w-5 text-orange-600" />
              复核放款初审驳回申请（财务管理岗）
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              {/* 质押单信息 */}
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="text-xs font-semibold text-gray-700 mb-1 flex items-center gap-1.5"><FileText className="h-3.5 w-3.5" />质押单信息</div>
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono text-sm">{selected.receipt.receiptNo}<span className="text-gray-400 font-normal text-xs"> · {selected.receipt.name}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押单号</span><span className="font-mono text-xs">{selected.pledge.id}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">归属商家</span><span className="font-medium">{selected.receipt.ownerCompany}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">核定放款金额</span><span className="font-bold text-emerald-700">{formatReceiptValue(selected.pledge.approvedAmount)}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">年化利率 / 借款周期</span><span className="font-medium">{selected.pledge.annualRate ?? getPledgeAnnualRate(selected.pledge)}% / {getPledgeLoanTermDays(selected.pledge)} 天</span></div>
              </div>
              {/* 仓单数字化凭证信息 */}
              <div className="border border-indigo-200 bg-indigo-50/60 rounded-lg p-3 text-sm space-y-1">
                <div className="text-xs font-semibold text-indigo-800 mb-1 flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5" />仓单数字化凭证信息（质押池内）</div>
                <div className="flex justify-between"><span className="text-gray-500">入池数字凭证</span><span className="font-medium">{formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 {selected.pledge.valueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between gap-3 items-center"><span className="text-gray-500 shrink-0">入池时间</span><span className="font-medium text-xs">{selected.pledge.tokenTransferredAt ? new Date(selected.pledge.tokenTransferredAt).toLocaleString('zh-CN') : '—'}</span></div>
                <div className="flex justify-between gap-2 items-center">
                  <span className="text-gray-500 shrink-0">入池 TxHash</span>
                  <span className="font-mono text-xs text-right break-all">{selected.pledge.transferTxHash || '—'}</span>
                </div>
              </div>
              {/* 财务专员驳回意见 */}
              <div className="border border-red-200 bg-red-50/60 rounded-lg p-3 text-sm space-y-1">
                <div className="text-xs font-semibold text-red-700 mb-1 flex items-center gap-1.5"><Ban className="h-3.5 w-3.5" />财务专员驳回意见（放款初审）</div>
                <div className="flex justify-between"><span className="text-gray-500">驳回人</span><span className="font-medium text-xs">{selected.pledge.rejectedBy || '—'} · {selected.pledge.rejectedAt ? new Date(selected.pledge.rejectedAt).toLocaleString('zh-CN') : ''}</span></div>
                <div className="text-xs text-red-900 leading-relaxed bg-white border border-red-100 rounded px-2 py-1.5">{selected.pledge.rejectReason || '—'}</div>
              </div>
              {/* 复核意见（同意=选填 / 拒绝=必填理由） */}
              <div className="space-y-1.5">
                <Label>复核意见</Label>
                <Textarea value={rejectReviewNote} onChange={(e) => setRejectReviewNote(e.target.value)} rows={2} placeholder="如：同意——入池凭证与核定要素不符属实 / 拒绝——凭证核验无误，请重新核验" />
              </div>
            </div>
          )}
          <DialogFooter className="flex-col items-stretch gap-2 sm:items-stretch">
            <div className="flex items-center justify-between gap-2">
              <Button variant="outline" onClick={() => setRejectReviewDialogOpen(false)}>取消</Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  className="text-red-600 border-red-200 hover:bg-red-50"
                  onClick={handleRejectFinReject}
                  disabled={submitting || !rejectReviewNote.trim()}
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <XCircle className="h-4 w-4 mr-1" />}
                  拒绝驳回
                </Button>
                <Button className="bg-orange-600 hover:bg-orange-700" onClick={handleApproveFinReject} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
                  同意驳回
                </Button>
              </div>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* V9.79 驳回 Dialog：四级逐级驳回（财务主管→财务专员→业务主管→运营专员→商户），必填驳回理由 */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ban className="h-5 w-5 text-red-600" />
              驳回并退回重审
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono text-sm">{selected.receipt.receiptNo}<span className="text-gray-400 font-normal text-xs"> · 归属商家 {selected.receipt.ownerCompany}</span></span></div>
                <div className="flex justify-between"><span className="text-gray-500">质押数字凭证</span><span className="font-medium">{formatTokenAmount(selected.pledge.tokenAmount)} 个（占比 {selected.pledge.valueShare.toFixed(4)}%）</span></div>
                <div className="flex justify-between"><span className="text-gray-500 shrink-0">待审批质押项商品报关价总估值</span><span className="font-medium">{formatReceiptValue(selected.pledge.referenceAmount ?? selected.pledge.approvedAmount)}</span></div>
              </div>
              <div className="space-y-1.5">
                <Label>驳回理由（必填）</Label>
                <Input value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="如：质押率过高需补充担保 / 品类清单需调整 / 入池凭证与审批不符" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>取消</Button>
            <Button variant="destructive" onClick={handleReject} disabled={submitting || !rejectReason.trim()}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Ban className="h-4 w-4 mr-1" />}
              确认驳回
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 文件预览（合同） */}
      <FilePreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title="合同文件预览"
        docLabel={previewDocLabel}
        rows={previewRows}
        file={previewFile}
      />

      {/* V9.60 钱包登录弹窗：放款前置登录（登录成功接开原放款弹窗） */}
      <WalletLoginDialog
        open={walletLoginOpen}
        onOpenChange={setWalletLoginOpen}
        kind="huiyin"
        onSuccess={() => {
          setReleaseEmailCode(''); setReleaseIssuedCode(''); setReleaseTwoFaCode('');
          setReleaseDialogOpen(true);
        }}
      />

      {/* V9.66 金融机构侧财务对账单预览弹窗：与商户侧同口径（仅已完结款项 · 四表 · 支持导出期间） */}
      <PledgeStatementPreviewDialog
        open={statementDialogOpen}
        onOpenChange={setStatementDialogOpen}
        entries={statementEntries}
        operator={{ name: getScfOperator().label }}
        scopeLabel={`${receiptFilter.trim() ? '筛选结果' : '全部'} · ${statementEntries.length} 张仓单`}
      />

      {/* V9.111 修订八：发起「铸造债权收益权数字凭证」任务弹窗（财务主管 · 放款后） */}
      <Dialog open={debtCertDialogOpen} onOpenChange={setDebtCertDialogOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ReceiptText className="h-5 w-5 text-violet-600" />
              发起铸造 · 债权收益权数字凭证
            </DialogTitle>
          </DialogHeader>
          {debtCertTarget && (
            <div className="space-y-4">
              <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1">
                <div className="flex justify-between"><span className="text-gray-500">仓单</span><span className="font-medium font-mono text-sm">{debtCertTarget.receiptNo}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">承接方</span><span className="font-medium">Starry 合约技术服务机构</span></div>
                <div className="flex justify-between"><span className="text-gray-500">交付物</span><span className="font-medium text-xs">凭证合约地址 / 铸造 TxHash / 凭证符号 / 铸造数量</span></div>
              </div>
              <div className="text-[11px] text-gray-500 leading-relaxed">
                发起后铸造任务派发至中介门户（合约技术服务机构）；其完成铸造交付后，债权收益权数字凭证进入金融机构托管钱包（债权凭证页可见），本笔借款单标记「凭证已铸」。
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDebtCertDialogOpen(false)}>取消</Button>
            <Button className="bg-violet-600 hover:bg-violet-700" onClick={handleAssignDebtCertTask} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ReceiptText className="h-4 w-4 mr-1" />}
              发起铸造任务
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
