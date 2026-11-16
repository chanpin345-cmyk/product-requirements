'use client';

import { Lock, Unlock, Landmark } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { PledgeContractsPanel } from '@/components/warehouse/pledge-contracts-panel';
import {
  getRedemptionDueAmounts, getPledgeAnnualRate, getPledgeLoanTermDays, getPledgeFullTermInterest,
  type PledgeRecord, type RedemptionRecord, formatRemainingShelfDays,
} from '@/lib/warehouse-tokenization';
import { formatReceiptValue, formatTokenAmount } from '@/lib/warehouse-receipts';
import type { PledgePoolConfig } from '@/lib/pledge-pool-config';
import { getHkdapReceiveAddress } from '@/lib/mpc-wallet';

/**
 * 质押 / 解押历史记录展示组件（V7.11 由 pledge-pool 页内渲染函数提取共享）：
 * 「我的质押」卡片历史入口跳转的历史记录页与卡片区共用同一渲染，保证口径一致。
 * 纯展示组件——数据与质押池配置经 props 传入，不含任何操作入口。
 */

export function PledgeHistoryEntry({ receiptNo, receiptId, pledge, walletAddress, poolConfig }: {
  receiptNo: string;
  /** V9.77：审批合同面板定位（无则不挂面板） */
  receiptId?: string;
  pledge: PledgeRecord;
  walletAddress?: string;
  poolConfig: PledgePoolConfig | null;
}) {
  const p = pledge;
  const receiptIdForPanel = receiptId;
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
          : p.approvalStatus === 'cancelled' ? (p.cancelUnlockPending ? 'bg-amber-100 text-amber-800 hover:bg-amber-100' : 'bg-gray-100 text-gray-500 hover:bg-gray-100')
          : 'bg-amber-100 text-amber-800 hover:bg-amber-100'
        }>
          {p.lockStatus === 'failed' ? '保税仓锁仓失败'
           : p.lockStatus === 'pending' ? '待保税仓锁仓 · 凭证待上传'
           : p.releasedAt ? '已放款（计息中）'
           : p.tokenTransferredAt ? '数字凭证已入池 · 待放款'
           : p.approvalStatus === 'approved' ? '已审批 · 待数字凭证入池'
           : p.approvalStatus === 'rejected' ? '审批被驳回'
           : p.approvalStatus === 'cancelled' ? (p.cancelUnlockPending ? '已撤销 · 保税仓解锁中' : '已撤销 · 货权已释放')
           : '质押池审核中（人工定价）'}
        </Badge>
        <span className="text-xs text-gray-400 ml-auto">{new Date(p.startedAt).toLocaleString('zh-CN')}</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-4 text-sm">
        <div><div className="text-[11px] text-gray-400">质押数字凭证数量</div><div className="font-medium text-gray-800">{formatTokenAmount(p.tokenAmount)} 个</div></div>
        <div><div className="text-[11px] text-gray-400">价值占比</div><div className="font-medium text-gray-800">{p.valueShare.toFixed(4)}%</div></div>
        <div><div className="text-[11px] text-gray-400">核定金额（人工定价）</div><div className="font-medium text-gray-800">{formatReceiptValue(p.approvedAmount)}</div></div>
        <div><div className="text-[11px] text-gray-400">已释放 USD 等值</div><div className="font-medium text-emerald-700">{formatReceiptValue(p.releasedHkdap)}</div></div>
      </div>
      {p.releasedHkdap > 0 && (
        <div className="grid gap-2 sm:grid-cols-3 text-sm">
          <div><div className="text-[11px] text-gray-400">年化利率</div><div className="font-medium text-gray-800">{getPledgeAnnualRate(p)}%</div></div>
          <div><div className="text-[11px] text-gray-400">借款周期</div><div className="font-medium text-gray-800">{getPledgeLoanTermDays(p)} 天</div></div>
          <div><div className="text-[11px] text-gray-400">借款利息（全周期）</div><div className="font-medium text-emerald-700">{formatReceiptValue(getPledgeFullTermInterest(p))}</div></div>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {p.lockedItems.map((li) => (
          <span key={li.itemName} className="text-[11px] bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 text-gray-700">
            {li.itemName}（{li.batchNo || '无批次'}） × {li.quantity}{li.unit}（{li.valueShare.toFixed(4)}%）· {formatRemainingShelfDays(li.expiryDate)}
          </span>
        ))}
      </div>
      {/* V9.71 撤销流程：撤销时间/驳回关联 + 保税仓解锁凭证（撤销中占位/完成展示） */}
      {p.approvalStatus === 'cancelled' && (
        <div className="space-y-1">
          <div className="text-[11px] text-gray-500">
            用户撤销（驳回后未重新提交）：撤销于 <b className="text-gray-700">{p.cancelledAt ? new Date(p.cancelledAt).toLocaleString('zh-CN') : '—'}</b>{p.rejectReason ? ` · 原驳回理由：${p.rejectReason}` : ''}
          </div>
          {p.cancelUnlockPending ? (
            <div className="text-[11px] text-amber-600">仓库解除锁仓中——请耐心等待仓库上传解锁仓凭证（上传后货权释放，可重新发起新质押）</div>
          ) : p.cancelUnlockVoucher ? (
            <div className="text-[11px] text-gray-500">
              保税仓解锁仓凭证：<b className="text-gray-700">{p.cancelUnlockVoucher.name}</b> · {new Date(p.cancelUnlockedAt || p.cancelUnlockVoucher.uploadedAt).toLocaleString('zh-CN')} · {p.cancelUnlockVoucher.uploadedBy}
            </div>
          ) : null}
        </div>
      )}
      {/* V9.29：保税仓锁仓凭证（WMS 后台上传；待锁仓时显示占位） */}
      {p.lockStatus === 'pending' ? (
        <div className="text-[11px] text-amber-600">保税仓锁仓凭证：待保税仓后台上传</div>
      ) : p.lockVoucher ? (
        <div className="text-[11px] text-gray-500">
          保税仓锁仓凭证：<b className="text-gray-700">{p.lockVoucher.name}</b> · {new Date(p.lockVoucher.uploadedAt).toLocaleString('zh-CN')} · {p.lockVoucher.uploadedBy}
        </div>
      ) : null}
      {/* V9.77：审批合同（金融机构审批上传）——已审批后的记录均可预览/下载 */}
      {(p.approvalStatus === 'approved' || p.releasedAt || p.tokenTransferredAt) && receiptIdForPanel && (
        <PledgeContractsPanel receiptId={receiptIdForPanel} pledgeId={p.id} title="审批合同（金融机构审批上传）" />
      )}
      {/* 链上记录：用户钱包 → 质押池（仓单数字化凭证入池）+ 质押池 → 用户钱包（USD 等值 放款 · V9.0 新记录由金融机构钱包转账） */}
      {(p.transferTxHash || p.releasedHkdap > 0) && (
        <div className="rounded-lg bg-indigo-50/60 border border-indigo-100 p-2.5 space-y-1.5">
          <div className="text-[11px] font-medium text-indigo-700 flex items-center gap-1">
            <Landmark className="h-3 w-3" /> 链上记录 · 放款凭证
          </div>
          {p.transferTxHash && (
            <div className="text-[11px] text-gray-600 leading-relaxed">
              <b className="text-gray-800">① 数字凭证入池</b>：{p.transferSignerWallet || 'RWA 托管系统'}（自商家共用地址转出）
              → 金融机构质押池托管地址（{poolConfig?.rwaReceiveAddress || '—'}）· <b className="text-gray-800">{formatTokenAmount(p.tokenAmount)} 个 仓单数字化凭证</b>
              {p.tokenTransferredAt ? ` · ${new Date(p.tokenTransferredAt).toLocaleString('zh-CN')}` : ''}
              <span className="text-gray-400"> · TxHash </span>
              <CopyableValue value={p.transferTxHash} label="入池 TxHash" className="text-gray-400 text-[11px]" />
            </div>
          )}
          {p.releasedHkdap > 0 && (
            <div className="text-[11px] text-gray-600 leading-relaxed">
              <b className="text-gray-800">② USD 等值 放款</b>：金融机构钱包转账 → 你的USD 等值接收钱包（<CopyableValue value={p.stablecoinWalletAddress || walletAddress || ''} label="USD 等值接收钱包地址" className="text-[11px]" />）· <b className="text-gray-800">{formatReceiptValue(p.releasedHkdap)}</b>
              {p.releasedAt ? ` · ${new Date(p.releasedAt).toLocaleString('zh-CN')}` : ''}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function RedemptionHistoryEntry({ receiptNo, redemption, walletAddress, tokenSymbol }: {
  receiptNo: string;
  redemption: RedemptionRecord;
  walletAddress?: string;
  tokenSymbol?: string;
}) {
  const r = redemption;
  const due = getRedemptionDueAmounts(r);
  const statusBadge = r.approvalStatus === 'pending_review' ? { cls: 'bg-amber-100 text-amber-800 hover:bg-amber-100', text: '待金融机构核算审核' }
    : r.approvalStatus === 'approved' ? { cls: 'bg-blue-100 text-blue-800 hover:bg-blue-100', text: '审核通过 · 待还款' }
    : r.approvalStatus === 'rejected' ? { cls: 'bg-red-100 text-red-700 hover:bg-red-100', text: '审核被驳回 · 可修改重提' }
    : r.approvalStatus === 'repaid' ? { cls: 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100', text: '已还款 · 待金融机构确认回款' }
    : r.approvalStatus === 'awaiting_unlock' ? { cls: 'bg-violet-100 text-violet-800 hover:bg-violet-100', text: '回款确认 · 待保税仓解锁凭证' }
    : r.approvalStatus === 'cancelled' ? { cls: 'bg-gray-200 text-gray-500 hover:bg-gray-200', text: '异常冻结 · 需风控核实' }
    : { cls: 'bg-blue-100 text-blue-800 hover:bg-blue-100', text: '已解质押 · 货权已释放' };
  return (
    <div key={r.id} className="border border-gray-200 rounded-xl p-4 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Unlock className="h-4 w-4 text-blue-600" />
        <span className="text-xs text-gray-400 font-mono">{receiptNo}</span>
        {r.pledgeId && <span className="text-xs text-gray-400 font-mono">关联质押单 {r.pledgeId}</span>}
        <Badge className={statusBadge.cls}>{statusBadge.text}</Badge>
        <span className="text-xs text-gray-400 ml-auto">
          {r.settledAt ? `解质押完成 ${new Date(r.settledAt).toLocaleString('zh-CN')}` : r.approvalStatus === 'rejected' && r.rejectedAt ? `驳回 ${new Date(r.rejectedAt).toLocaleString('zh-CN')}` : `申请 ${new Date(r.redeemedAt).toLocaleString('zh-CN')}`}
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-4 text-sm">
        <div><div className="text-[11px] text-gray-400">解押数字凭证数量</div><div className="font-medium text-gray-800">{formatTokenAmount(r.redeemedTokenAmount)} 个</div></div>
        <div><div className="text-[11px] text-gray-400">价值占比</div><div className="font-medium text-gray-800">{r.redeemedValueShare.toFixed(4)}%</div></div>
        <div><div className="text-[11px] text-gray-400">{due.isApproved ? '核定应还本息（金融机构核算）' : '应还本息'}</div><div className="font-medium text-blue-700">
          {r.approvalStatus === 'rejected'
            ? <span className="text-red-600 font-normal">审核驳回 · 未核定本息</span>
            : due.isApproved
              ? <>{formatReceiptValue(due.total)}<span className="text-[10px] text-gray-400 font-normal">（本金 {formatReceiptValue(due.principal)} + 利息 {formatReceiptValue(due.interest)}）</span></>
              : <span className="text-gray-500 font-normal">待金融机构业务管理员核算审核</span>}
        </div></div>
        <div><div className="text-[11px] text-gray-400">双指令</div><div className="font-medium text-emerald-700">
          {r.instructionWarehouse === 'done' && r.instructionPlatform === 'done' ? '保税仓解锁 ✓ 返还数字凭证 ✓' : '保税仓解锁 … 返还数字凭证 …'}
        </div></div>
      </div>
      {/* 申请信息：期望还款日期 + 金融机构核定最晚还款日期 */}
      {(r.requestedRepayDate || r.latestRepayDate || r.rejectReason) && (
        <div className="text-xs text-gray-500 space-y-0.5">
          {r.requestedRepayDate && <div>期望还款日期：{r.requestedRepayDate}</div>}
          {r.latestRepayDate && r.approvalStatus !== 'rejected' && <div className="text-gray-600">金融机构核定最晚还款日期：<b className="text-gray-800">{r.latestRepayDate}</b>{r.reviewNote ? ` · ${r.reviewNote}` : ''}</div>}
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
      {/* V9.29：保税仓解锁仓凭证（WMS 后台上传；待解锁时显示占位） */}
      {r.approvalStatus === 'awaiting_unlock' ? (
        <div className="text-[11px] text-violet-600">保税仓解锁仓凭证：待保税仓后台上传（上传后完成解锁仓流程、货权释放）</div>
      ) : r.unlockVoucher ? (
        <div className="text-[11px] text-gray-500">
          保税仓解锁仓凭证：<b className="text-gray-700">{r.unlockVoucher.name}</b> · {new Date(r.unlockVoucher.uploadedAt).toLocaleString('zh-CN')} · {r.unlockVoucher.uploadedBy}
        </div>
      ) : null}
      {/* 链上记录 · 还款凭证（V9.0 新记录由商户钱包转账）+ 质押池 → 用户钱包（仓单数字化凭证解押返还） */}
      {(r.repaidAt || r.returnTxHash) && (
        <div className="rounded-lg bg-indigo-50/60 border border-indigo-100 p-2.5 space-y-1.5">
          <div className="text-[11px] font-medium text-indigo-700 flex items-center gap-1">
            <Landmark className="h-3 w-3" /> 还款凭证 · 链上记录
          </div>
          {r.repaidAt && (
            <div className="text-[11px] text-gray-600 leading-relaxed flex flex-wrap items-center gap-x-1">
              <b className="text-gray-800">① 本息 USD 等值 还款转入质押池</b>：商户钱包转账 · 还款钱包
              <CopyableValue value={r.repayFromWallet || r.repayWalletAddress || walletAddress || ''} label="还款钱包地址" className="text-[11px]" />
              → 金融机构质押池（{getHkdapReceiveAddress() || '—'}）· <b className="text-gray-800">{formatReceiptValue(due.total)}</b>
              {r.repaidAt ? ` · ${new Date(r.repaidAt).toLocaleString('zh-CN')}` : ''}
            </div>
          )}
          {r.returnTxHash && (
            <div className="text-[11px] text-gray-600 leading-relaxed space-y-0.5">
              <div><b className="text-gray-800">② 仓单数字化凭证解押返还</b>{r.settledAt ? ` · ${new Date(r.settledAt).toLocaleString('zh-CN')}` : ''}</div>
              <div>数字凭证符号：{tokenSymbol || '—'} · 数量：<b className="text-gray-800">{formatTokenAmount(r.redeemedTokenAmount)} 个</b> · 交易哈希：<CopyableValue value={r.returnTxHash} label="数字凭证返还 TxHash" className="text-gray-400 text-[11px]" /></div>
            </div>
          )}
          {r.walletMatched !== undefined && (
            <div className={`text-[11px] ${r.walletMatched ? 'text-emerald-700' : 'text-red-600'}`}>
              {r.walletMatched ? '✓ 还款来源地址与质押登记地址一致，金融机构核对通过' : '⚠ 还款钱包地址与申请质押时不一致，请金融机构风控介入核实'}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
