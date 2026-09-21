'use client';

import { Lock, Unlock, Landmark } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import {
  getRedemptionDueAmounts, getPledgeAnnualRate, getPledgeLoanTermDays, getPledgeFullTermInterest,
  type PledgeRecord, type RedemptionRecord,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';
import type { PledgePoolConfig } from '@/lib/pledge-pool-config';

/**
 * 质押 / 解押历史记录展示组件（V7.11 由 pledge-pool 页内渲染函数提取共享）：
 * 「我的质押」卡片历史入口跳转的历史记录页与卡片区共用同一渲染，保证口径一致。
 * 纯展示组件——数据与质押池配置经 props 传入，不含任何操作入口。
 */

export function PledgeHistoryEntry({ receiptNo, pledge, walletAddress, poolConfig }: {
  receiptNo: string;
  pledge: PledgeRecord;
  walletAddress?: string;
  poolConfig: PledgePoolConfig | null;
}) {
  const p = pledge;
  return (
    <div key={p.id} className="border border-gray-200 rounded-xl p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Lock className="h-4 w-4 text-amber-600" />
        <span className="text-xs text-gray-400 font-mono">{receiptNo}</span>
        <Badge className={
          p.lockStatus === 'failed' ? 'bg-red-100 text-red-700 hover:bg-red-100'
          : p.releasedAt ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100'
          : p.tokenTransferredAt ? 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100'
          : p.approvalStatus === 'approved' ? 'bg-blue-100 text-blue-800 hover:bg-blue-100'
          : p.approvalStatus === 'rejected' ? 'bg-red-100 text-red-700 hover:bg-red-100'
          : 'bg-amber-100 text-amber-800 hover:bg-amber-100'
        }>
          {p.lockStatus === 'failed' ? '仓库锁仓失败'
           : p.releasedAt ? '已放款（计息中）'
           : p.tokenTransferredAt ? '代币已入池 · 待放款'
           : p.approvalStatus === 'approved' ? '已审批 · 待代币入池'
           : p.approvalStatus === 'rejected' ? '审批被驳回'
           : '质押池审核中（人工定价）'}
        </Badge>
        <span className="text-xs text-gray-400 ml-auto">{new Date(p.startedAt).toLocaleString('zh-CN')}</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-4 text-sm">
        <div><div className="text-[11px] text-gray-400">质押代币数量</div><div className="font-medium text-gray-800">{formatTokenAmount(p.tokenAmount)} 个</div></div>
        <div><div className="text-[11px] text-gray-400">价值占比</div><div className="font-medium text-gray-800">{p.valueShare.toFixed(4)}%</div></div>
        <div><div className="text-[11px] text-gray-400">核定金额（人工定价）</div><div className="font-medium text-gray-800">{formatReceiptValue(p.approvedAmount)}</div></div>
        <div><div className="text-[11px] text-gray-400">已释放 HKDAP</div><div className="font-medium text-emerald-700">{formatReceiptValue(p.releasedHkdap)}</div></div>
      </div>
      {p.releasedHkdap > 0 && (
        <div className="grid gap-2 sm:grid-cols-3 text-sm">
          <div><div className="text-[11px] text-gray-400">年化利率</div><div className="font-medium text-gray-800">{getPledgeAnnualRate(p)}%</div></div>
          <div><div className="text-[11px] text-gray-400">借款周期</div><div className="font-medium text-gray-800">{getPledgeLoanTermDays(p)} 天</div></div>
          <div><div className="text-[11px] text-gray-400">借款利息（全周期）</div><div className="font-medium text-emerald-700">{formatReceiptValue(getPledgeFullTermInterest(p))}</div></div>
        </div>
      )}
      {/* 质押状态链：该笔记录在 审核→锁仓→入池→放款 各环节的状态（由记录字段推导） */}
      {(() => {
        const lockFailed = p.lockStatus === 'failed';
        const review = lockFailed ? { text: '未进入审核（锁仓失败）', cls: 'text-gray-400' }
          : p.approvalStatus === 'pending' ? { text: '审核中（人工定价）', cls: 'text-amber-700' }
          : p.approvalStatus === 'approved' ? { text: '审核通过 ✓', cls: 'text-emerald-700' }
          : { text: `已驳回${p.rejectReason ? ' · 可修改重提' : ''}`, cls: 'text-red-600' };
        const lock = lockFailed ? { text: '锁仓失败 ✕ · 货物已解锁', cls: 'text-red-600' }
          : p.approvalStatus === 'rejected' ? { text: '仓库已解锁（审核未通过）', cls: 'text-gray-400' }
          : { text: '仓库锁仓成功 ✓', cls: 'text-emerald-700' };
        const pool = p.tokenTransferredAt ? { text: `代币已入池 ✓${p.tokenTransferredAt ? ` · ${new Date(p.tokenTransferredAt).toLocaleDateString('zh-CN')}` : ''}`, cls: 'text-emerald-700' }
          : p.approvalStatus === 'approved' ? { text: '代币待入池（待签名转账）', cls: 'text-amber-700' }
          : p.approvalStatus === 'pending' ? { text: '待审核通过后入池', cls: 'text-gray-400' }
          : { text: '—', cls: 'text-gray-300' };
        const release = p.releasedAt ? { text: `已放款 ✓${p.releasedAt ? ` · ${new Date(p.releasedAt).toLocaleDateString('zh-CN')}` : ''}`, cls: 'text-emerald-700' }
          : p.tokenTransferredAt ? { text: '待放款（汇银核验后托管转账）', cls: 'text-amber-700' }
          : { text: '—', cls: 'text-gray-300' };
        const chainSteps = [
          { name: '① 仓库锁仓', ...lock },
          { name: '② 质押审核', ...review },
          { name: '③ 代币入池', ...pool },
          { name: '④ HKDAP 放款', ...release },
        ];
        return (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-2 rounded-lg border border-gray-200 bg-gray-50/60 p-2.5">
            {chainSteps.map((s) => (
              <div key={s.name} className="text-[11px] leading-relaxed">
                <div className="text-gray-400">{s.name}</div>
                <div className={`font-medium ${s.cls}`}>{s.text}</div>
              </div>
            ))}
          </div>
        );
      })()}
      <div className="flex flex-wrap gap-1.5">
        {p.lockedItems.map((li) => (
          <span key={li.itemName} className="text-[11px] bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 text-gray-700">
            {li.itemName}（{li.batchNo || '无批次'}） × {li.quantity}{li.unit}（{li.valueShare.toFixed(4)}%）
          </span>
        ))}
      </div>
      {/* 链上记录：用户钱包 → 质押池（RWA 代币入池）+ 质押池 → 用户钱包（HKDAP 放款） */}
      {(p.transferTxHash || p.custodyReleaseRefNo) && (
        <div className="rounded-lg bg-indigo-50/60 border border-indigo-100 p-2.5 space-y-1.5">
          <div className="text-[11px] font-medium text-indigo-700 flex items-center gap-1">
            <Landmark className="h-3 w-3" /> 链上记录 · 放款凭证
          </div>
          {p.transferTxHash && (
            <div className="text-[11px] text-gray-600 leading-relaxed">
              <b className="text-gray-800">① 代币入池</b>：你的钱包 {p.transferSignerWallet || walletAddress || '钱包'}
              → 汇银质押池托管地址（{poolConfig?.rwaReceiveAddress || '—'}）· <b className="text-gray-800">{formatTokenAmount(p.tokenAmount)} 个 RWA 代币</b>
              {p.tokenTransferredAt ? ` · ${new Date(p.tokenTransferredAt).toLocaleString('zh-CN')}` : ''}
              <span className="text-gray-400"> · TxHash </span>
              <CopyableValue value={p.transferTxHash} label="入池 TxHash" className="text-gray-400 text-[11px]" />
            </div>
          )}
          {p.custodyReleaseRefNo && p.releasedHkdap > 0 && (
            <div className="text-[11px] text-gray-600 leading-relaxed">
              <b className="text-gray-800">② HKDAP 放款</b>：第三方托管钱包系统（汇银线下操作）→ 你的稳定币接收钱包（<CopyableValue value={p.stablecoinWalletAddress || walletAddress || ''} label="稳定币接收钱包地址" className="text-[11px]" />）· <b className="text-gray-800">{formatReceiptValue(p.releasedHkdap)}</b>
              {p.releasedAt ? ` · ${new Date(p.releasedAt).toLocaleString('zh-CN')}` : ''}
              <span className="text-gray-400"> · 托管流水号 </span>
              <CopyableValue value={p.custodyReleaseRefNo} label="托管转账流水号" className="text-gray-400 text-[11px]" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function RedemptionHistoryEntry({ receiptNo, redemption, walletAddress, tokenSymbol, poolConfig }: {
  receiptNo: string;
  redemption: RedemptionRecord;
  walletAddress?: string;
  tokenSymbol?: string;
  poolConfig: PledgePoolConfig | null;
}) {
  const r = redemption;
  const due = getRedemptionDueAmounts(r);
  const statusBadge = r.approvalStatus === 'pending_review' ? { cls: 'bg-amber-100 text-amber-800 hover:bg-amber-100', text: '待汇银核算审核' }
    : r.approvalStatus === 'approved' ? { cls: 'bg-blue-100 text-blue-800 hover:bg-blue-100', text: '审核通过 · 待还款' }
    : r.approvalStatus === 'rejected' ? { cls: 'bg-red-100 text-red-700 hover:bg-red-100', text: '审核被驳回 · 可修改重提' }
    : r.approvalStatus === 'repaid' ? { cls: 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100', text: '已还款 · 待汇银确认回款' }
    : r.approvalStatus === 'cancelled' ? { cls: 'bg-gray-200 text-gray-500 hover:bg-gray-200', text: '异常冻结 · 需风控核实' }
    : { cls: 'bg-blue-100 text-blue-800 hover:bg-blue-100', text: '已解质押 · 货权已释放' };
  return (
    <div key={r.id} className="border border-gray-200 rounded-xl p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Unlock className="h-4 w-4 text-blue-600" />
        <span className="text-xs text-gray-400 font-mono">{receiptNo}</span>
        <Badge className={statusBadge.cls}>{statusBadge.text}</Badge>
        <span className="text-xs text-gray-400 ml-auto">
          {r.settledAt ? `解质押完成 ${new Date(r.settledAt).toLocaleString('zh-CN')}` : `申请 ${new Date(r.redeemedAt).toLocaleString('zh-CN')}`}
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-4 text-sm">
        <div><div className="text-[11px] text-gray-400">解押代币数量</div><div className="font-medium text-gray-800">{formatTokenAmount(r.redeemedTokenAmount)} 个</div></div>
        <div><div className="text-[11px] text-gray-400">价值占比</div><div className="font-medium text-gray-800">{r.redeemedValueShare.toFixed(4)}%</div></div>
        <div><div className="text-[11px] text-gray-400">{due.isApproved ? '核定应还本息（汇银核算）' : '应还本息'}</div><div className="font-medium text-blue-700">
          {due.isApproved
            ? <>{formatReceiptValue(due.total)}<span className="text-[10px] text-gray-400 font-normal">（本金 {formatReceiptValue(due.principal)} + 利息 {formatReceiptValue(due.interest)}）</span></>
            : <span className="text-gray-500 font-normal">待汇银业务管理员核算审核</span>}
        </div></div>
        <div><div className="text-[11px] text-gray-400">双指令</div><div className="font-medium text-emerald-700">
          {r.instructionWarehouse === 'done' && r.instructionPlatform === 'done' ? '仓库解锁 ✓ 返还代币 ✓' : '仓库解锁 … 返还代币 …'}
        </div></div>
      </div>
      {/* 申请信息：期望还款日期 + 汇银核定最晚还款日期 */}
      {(r.requestedRepayDate || r.latestRepayDate || r.rejectReason) && (
        <div className="text-xs text-gray-500 space-y-0.5">
          {r.requestedRepayDate && <div>期望还款日期：{r.requestedRepayDate}</div>}
          {r.latestRepayDate && r.approvalStatus !== 'rejected' && <div className="text-gray-600">汇银核定最晚还款日期：<b className="text-gray-800">{r.latestRepayDate}</b>{r.reviewNote ? ` · ${r.reviewNote}` : ''}</div>}
          {r.approvalStatus === 'rejected' && r.rejectReason && <div className="text-red-600">驳回理由：{r.rejectReason}{r.rejectedAt ? `（${new Date(r.rejectedAt).toLocaleString('zh-CN')}）` : ''}</div>}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {r.unlockedItems.map((ui) => (
          <span key={ui.itemName} className="text-[11px] bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5 text-gray-700">
            {ui.itemName}（{ui.batchNo || '无批次'}） × {ui.quantity}{ui.unit}（{ui.valueShare.toFixed(4)}%）
          </span>
        ))}
      </div>
      {/* 解押状态链：申请 → 汇银核算审核 → 还款 → 汇银确认回款 → 代币返还 → 仓库解锁（人工审核流） */}
      {(() => {
        const stepCls = { done: 'text-emerald-700', doing: 'text-amber-700', failed: 'text-red-600', na: 'text-gray-300' } as const;
        const apply = { text: `申请已提交 ✓${r.redeemedAt ? ` · ${new Date(r.redeemedAt).toLocaleDateString('zh-CN')}` : ''}`, cls: stepCls.done };
        const review = r.approvalStatus === 'pending_review' ? { text: '汇银核算审核中', cls: stepCls.doing }
          : r.approvalStatus === 'approved' ? { text: `审核通过 ✓${r.reviewedAt ? ` · ${new Date(r.reviewedAt).toLocaleDateString('zh-CN')}` : ''}`, cls: stepCls.done }
          : r.approvalStatus === 'rejected' ? { text: '审核被驳回 · 可修改重提', cls: stepCls.failed }
          : { text: `审核通过 ✓${r.reviewedAt ? ` · ${new Date(r.reviewedAt).toLocaleDateString('zh-CN')}` : ''}`, cls: stepCls.done };
        const repay = r.approvalStatus === 'pending_review' || r.approvalStatus === 'rejected' ? { text: r.approvalStatus === 'rejected' ? '驳回后需重新申请' : '待审核通过后还款', cls: stepCls.na }
          : r.approvalStatus === 'approved' ? { text: `待还款（最晚 ${r.latestRepayDate || '—'}）`, cls: stepCls.doing }
          : { text: `已还款 ✓${r.repaidAt ? ` · ${new Date(r.repaidAt).toLocaleDateString('zh-CN')}` : ''}`, cls: stepCls.done };
        const settle = r.approvalStatus === 'pending_review' || r.approvalStatus === 'approved' || r.approvalStatus === 'rejected' ? { text: '待还款后汇银确认', cls: stepCls.na }
          : r.approvalStatus === 'cancelled' ? { text: '异常冻结 · 需风控核实', cls: stepCls.failed }
          : r.approvalStatus === 'repaid' ? { text: '汇银人工核对回款中', cls: stepCls.doing }
          : { text: `回款确认 ✓${r.settledAt ? ` · ${new Date(r.settledAt).toLocaleDateString('zh-CN')}` : ''}`, cls: stepCls.done };
        const tokenBack = r.approvalStatus !== 'settled' ? { text: '待确认回款后释放', cls: stepCls.na }
          : r.instructionPlatform === 'done' ? { text: '代币已返还 ✓', cls: stepCls.done }
          : r.instructionPlatform === 'failed' ? { text: '返还指令失败 · 可重试', cls: stepCls.failed }
          : { text: '返还执行中…', cls: stepCls.doing };
        const unlock = r.approvalStatus !== 'settled' ? { text: '待确认回款后解锁', cls: stepCls.na }
          : r.instructionWarehouse === 'done' ? { text: '仓库已解锁 ✓', cls: stepCls.done }
          : r.instructionWarehouse === 'failed' ? { text: '解锁指令失败 · 可重试', cls: stepCls.failed }
          : { text: '解锁执行中…', cls: stepCls.doing };
        const chainSteps = [
          { name: '① 提交解押申请', ...apply },
          { name: '② 汇银核算审核', ...review },
          { name: '③ 还款本息', ...repay },
          { name: '④ 回款确认', ...settle },
          { name: '⑤ 代币释放', ...tokenBack },
          { name: '⑥ 仓库解锁', ...unlock },
        ];
        return (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-3 gap-y-2 rounded-lg border border-gray-200 bg-gray-50/60 p-2.5">
            {chainSteps.map((s) => (
              <div key={s.name} className="text-[11px] leading-relaxed">
                <div className="text-gray-400">{s.name}</div>
                <div className={`font-medium ${s.cls}`}>{s.text}</div>
              </div>
            ))}
          </div>
        );
      })()}
      {/* 链上记录 · 还款凭证：第三方托管钱包系统还款（线下）+ 质押池 → 用户钱包（RWA 代币解押返还） */}
      {(r.repayCustodyRefNo || r.returnTxHash) && (
        <div className="rounded-lg bg-indigo-50/60 border border-indigo-100 p-2.5 space-y-1.5">
          <div className="text-[11px] font-medium text-indigo-700 flex items-center gap-1">
            <Landmark className="h-3 w-3" /> 还款凭证 · 链上记录
          </div>
          {r.repayCustodyRefNo && (
            <div className="text-[11px] text-gray-600 leading-relaxed flex flex-wrap items-center gap-x-1">
              <b className="text-gray-800">① 本息 HKDAP 还款转入质押池</b>：第三方托管钱包系统（线下操作）· 还款钱包
              <CopyableValue value={r.repayFromWallet || r.repayWalletAddress || walletAddress || ''} label="还款钱包地址" className="text-[11px]" />
              → 汇银质押池（{poolConfig?.hkdapReceiveAddress || '—'}）· <b className="text-gray-800">{formatReceiptValue(due.total)}</b>
              {r.repaidAt ? ` · ${new Date(r.repaidAt).toLocaleString('zh-CN')}` : ''}
              <span className="text-gray-400"> · 托管流水号 </span>
              <CopyableValue value={r.repayCustodyRefNo} label="托管还款流水号" className="text-gray-400 text-[11px]" />
            </div>
          )}
          {r.returnTxHash && (
            <div className="text-[11px] text-gray-600 leading-relaxed space-y-0.5">
              <div><b className="text-gray-800">② RWA 代币解押返还</b>{r.settledAt ? ` · ${new Date(r.settledAt).toLocaleString('zh-CN')}` : ''}</div>
              <div>代币符号：{tokenSymbol || '—'} · 数量：<b className="text-gray-800">{formatTokenAmount(r.redeemedTokenAmount)} 个</b> · 交易哈希：<CopyableValue value={r.returnTxHash} label="代币返还 TxHash" className="text-gray-400 text-[11px]" /></div>
            </div>
          )}
          {r.walletMatched !== undefined && (
            <div className={`text-[11px] ${r.walletMatched ? 'text-emerald-700' : 'text-red-600'}`}>
              {r.walletMatched ? '✓ 还款来源地址与质押登记地址一致，汇银核对通过' : '⚠ 还款钱包地址与申请质押时不一致，请汇银风控介入核实'}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
