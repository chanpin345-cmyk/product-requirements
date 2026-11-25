'use client';

/**
 * 转账详情共享区块（V9.26）——转账详情页 /transfer/[id] 与钱包「记录详情」弹窗同一套结构：
 * 链上进度时间轴（含节点广播回执）/ 链上信息 / 转账信息 / 关联仓单信息。
 * 钱包历史记录（WalletTransferRecord）以自身 at/txHash 复用 computeTransferProgress——
 * 过去的记录推导结果自然落在「链上成功」，展示与实时转账同一视觉语言。
 */

import { useState } from 'react';
import { Check, CheckCircle2, Circle, Gem, Layers, Loader2, Radio, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CopyableValue } from '@/components/warehouse/copyable-value';
import { ExplorerLink } from '@/components/warehouse/explorer-link';
import { formatWalletAmount, getWalletChain } from '@/lib/mpc-wallet';
import { formatRemainingShelfDays, getItemRemainingShelfDays } from '@/lib/warehouse-tokenization';
import type { TransferProgress, TransferWarehouseSnapshot } from '@/lib/wallet-transfer-progress';

/** 头部金额 + 阶段徽标 + 进度条（详情页整卡展示；记录弹窗紧凑版） */
export function TransferDetailHeader({
  amount, symbol, bizLabel, createdAt, progress, compact = false,
}: {
  amount: number;
  symbol: string;
  bizLabel: string;
  createdAt: string;
  progress: TransferProgress;
  compact?: boolean;
}) {
  return (
    <div className={compact ? 'space-y-3' : ''}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs text-gray-500">提交于 {new Date(createdAt).toLocaleString('zh-CN')}</div>
          <div className="mt-1 flex items-baseline gap-2 flex-wrap">
            <span className={`${compact ? 'text-2xl' : 'text-3xl'} font-bold text-gray-900 tabular-nums`}>{formatWalletAmount(amount)}</span>
            <span className={`${compact ? 'text-base' : 'text-lg'} font-semibold text-gray-700`}>{symbol}</span>
          </div>
          <div className="text-xs text-gray-500 mt-1 truncate">{bizLabel}</div>
        </div>
        <div className="shrink-0">
          {progress.success ? (
            <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 text-sm px-3 py-1.5">
              <CheckCircle2 className="h-4 w-4 mr-1" /> 链上成功
            </Badge>
          ) : (
            <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 text-sm px-3 py-1.5">
              <Loader2 className="h-4 w-4 mr-1 animate-spin" /> {progress.stageLabel}
            </Badge>
          )}
        </div>
      </div>
      <div>
        <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-1000 ease-linear ${progress.success ? 'bg-emerald-500' : 'bg-amber-500'}`}
            style={{ width: `${progress.percent}%` }}
          />
        </div>
        <div className="mt-2 text-xs text-gray-500">
          {progress.success
            ? `已完成 ${progress.confirmations}/${progress.requiredConfirmations} 个区块确认`
            : progress.mined
              ? `已出块 · 区块确认 ${progress.confirmations}/${progress.requiredConfirmations}`
              : `交易广播中，预计 ${Math.ceil(progress.etaMs / 1000)} 秒内出块`}
        </div>
      </div>
    </div>
  );
}

/** 广播上链状态：六段时间轴 + 节点广播回执 */
export function TransferStageTimeline({ progress }: { progress: TransferProgress }) {
  return (
    <div>
      <ol className="space-y-0">
        {progress.stages.map((s, i) => (
          <li key={s.key} className="flex gap-3">
            <div className="flex flex-col items-center">
              <div className={`flex h-6 w-6 items-center justify-center rounded-full shrink-0 ${
                s.done ? 'bg-emerald-600 text-white' : s.active ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-400'
              }`}>
                {s.done && !s.active ? <Check className="h-3.5 w-3.5" />
                  : s.active ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    : <Circle className="h-2.5 w-2.5" />}
              </div>
              {i < progress.stages.length - 1 && (
                <div className={`w-px flex-1 min-h-6 ${progress.stages[i + 1].done ? 'bg-emerald-200' : 'bg-gray-200'}`} />
              )}
            </div>
            <div className={`pb-4 flex-1 min-w-0 ${i === progress.stages.length - 1 ? 'pb-0' : ''}`}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-sm font-medium ${s.done ? 'text-gray-900' : 'text-gray-400'}`}>{s.label}</span>
                {s.active && !s.done && <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 text-[10px]">进行中</Badge>}
                {s.done && (
                  <span className="text-[11px] text-gray-400 font-mono">{new Date(s.at).toLocaleTimeString('zh-CN', { hour12: false })}</span>
                )}
              </div>
              <div className={`text-xs mt-0.5 ${s.done ? 'text-gray-500' : 'text-gray-300'}`}>{s.desc}</div>
              {s.key === 'mined' && s.done && (
                <div className="text-[11px] text-gray-500 mt-1 font-mono">区块高度 #{progress.blockNumber.toLocaleString('en-US')}</div>
              )}
              {s.key === 'confirming' && s.done && (
                <div className="text-[11px] text-gray-500 mt-1">
                  {progress.success
                    ? `${progress.requiredConfirmations}/${progress.requiredConfirmations} 确认 · 交易最终性达成`
                    : `${progress.confirmations}/${progress.requiredConfirmations} 确认`}
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      {progress.nodes.length > 0 && (
        <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50/70 p-3">
          <div className="text-[11px] font-medium text-gray-500 mb-2 flex items-center gap-1.5">
            <Radio className="h-3 w-3" /> 节点广播回执
          </div>
          <div className="space-y-1.5">
            {progress.nodes.map((n) => (
              <div key={n.name} className="flex items-center justify-between text-xs">
                <span className={n.ok ? 'text-gray-700' : 'text-gray-400'}>{n.name}</span>
                <span className="flex items-center gap-1.5">
                  <span className="text-[11px] text-gray-400 font-mono">{new Date(n.at).toLocaleTimeString('zh-CN', { hour12: false })}</span>
                  {n.ok
                    ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    : <Loader2 className="h-3.5 w-3.5 text-gray-300 animate-spin" />}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export interface TransferOnChainFields {
  txHash: string;
  chainId: string;
  fromAddress: string;
  fromLabel: string;
  toAddress: string;
  toLabel: string;
  symbol: string;
  amount: number;
  gasFee: number;
  gasSponsor: 'self' | 'sponsored';
  /** V9.112 平台服务费（独立名目） */
  serviceFee?: number;
  serviceFeeNote?: string;
  /** V9.112 账户管理费 */
  accountFee?: number;
  contractAddress?: string;
  note?: string;
  bizLabel: string;
}

/** 链上信息：TxHash / 区块 / 链 / 地址 / 合约（V9.40 起不再展示区块确认数与 Nonce；TxHash 与数字凭证合约完整展示不截断；Gas 费仅在转账信息区展示一行） */
export function TransferOnChainSection({ progress, fields }: { progress: TransferProgress; fields: TransferOnChainFields }) {
  const chain = getWalletChain(fields.chainId);
  return (
    <div className="space-y-2.5 text-sm">
      <DetailRow label="交易哈希 TxHash">
        {progress.mined
          ? <ExplorerLink chain={fields.chainId} kind="tx" value={fields.txHash} label="交易哈希" full className="justify-end text-right" />
          : <span className="font-mono text-xs text-gray-500 break-all text-right">{fields.txHash}<span className="text-gray-400">（出块后可查）</span></span>}
      </DetailRow>
      <DetailRow label="状态">
        {progress.mined
          ? <span className="text-xs"><span className="text-emerald-700 font-medium">已打包</span> · 区块 <span className="font-mono">#{progress.blockNumber.toLocaleString('en-US')}</span> · {new Date(progress.blockTimestamp).toLocaleString('zh-CN')}</span>
          : <span className="text-xs text-amber-700">等待出块</span>}
      </DetailRow>
      <DetailRow label="目标链">
        <span className="text-xs"><Badge variant="outline" className="text-[10px] mr-1">{chain.badge}</Badge>{chain.name}</span>
      </DetailRow>
      <DetailRow label="付款地址">
        <CopyableValue value={fields.fromAddress} label="付款地址" className="justify-end text-right text-xs" nowrap />
      </DetailRow>
      <DetailRow label="收款地址">
        <CopyableValue value={fields.toAddress} label="收款地址" className="justify-end text-right text-xs" nowrap />
      </DetailRow>
      {fields.contractAddress && (
        <DetailRow label="代币合约">
          <ExplorerLink chain={fields.chainId} kind="token" value={fields.contractAddress} label="数字凭证合约地址" full className="justify-end text-right" />
        </DetailRow>
      )}
    </div>
  );
}

/** 转账信息：付款方 / 收款方 / 金额 / Gas / 平台服务费 / 账户管理费 / 合计扣减 / 业务类型 / 备注 */
export function TransferBizSection({ fields }: { fields: TransferOnChainFields }) {
  const extraFees = (fields.serviceFee ?? 0) + (fields.accountFee ?? 0);
  return (
    <div className="space-y-2.5 text-sm">
      <DetailRow label="付款方"><span className="font-medium text-xs">{fields.fromLabel}</span></DetailRow>
      <DetailRow label="收款方"><span className="font-medium text-xs">{fields.toLabel}</span></DetailRow>
      <DetailRow label="转账金额"><span className="font-medium">{fields.symbol} {formatWalletAmount(fields.amount)}</span></DetailRow>
      <DetailRow label="预估手续费（链上 gas 费）"><span className="font-mono text-xs">{formatWalletAmount(fields.gasFee)} {fields.symbol}</span></DetailRow>
      {(fields.serviceFee ?? 0) > 0 && (
        <DetailRow label="平台服务费">
          <span className="font-mono text-xs">{formatWalletAmount(fields.serviceFee!)} {fields.symbol}{fields.serviceFeeNote ? <span className="text-gray-400 ml-1">（{fields.serviceFeeNote}）</span> : null}</span>
        </DetailRow>
      )}
      {(fields.accountFee ?? 0) > 0 && (
        <DetailRow label="账户管理费"><span className="font-mono text-xs">{formatWalletAmount(fields.accountFee!)} {fields.symbol}</span></DetailRow>
      )}
      <DetailRow label="合计扣减">
        <span className="font-medium">{fields.symbol} {formatWalletAmount(fields.gasSponsor === 'sponsored' ? fields.amount + extraFees : fields.amount + fields.gasFee + extraFees)}</span>
      </DetailRow>
      <DetailRow label="业务类型"><span className="text-xs">{fields.bizLabel}</span></DetailRow>
      {fields.note && <DetailRow label="备注"><span className="text-xs text-right">{fields.note}</span></DetailRow>}
    </div>
  );
}

/** 关联仓单信息（与仓单关联的转账展示）：字段 + 商品明细表 */
export function TransferWarehouseSection({ warehouse }: { warehouse: TransferWarehouseSnapshot }) {
  /** V9.67 剩余效期计算的时间锚点（挂载快照，防 hydration 不一致） */
  const [shelfNowTs] = useState(() => Date.now());
  return (
    <div className="space-y-2.5 text-sm">
      <DetailRow label="仓单号"><span className="font-mono font-medium text-sm">{warehouse.receiptNo}</span></DetailRow>
      {warehouse.receiptName && <DetailRow label="仓单名称"><span className="text-xs">{warehouse.receiptName}</span></DetailRow>}
      {warehouse.ownerCompany && <DetailRow label="归属商家"><span className="text-xs">{warehouse.ownerCompany}</span></DetailRow>}
      {warehouse.location && <DetailRow label="存放仓库"><span className="text-xs">{warehouse.location}</span></DetailRow>}
      {warehouse.pledgeStatusLabel && <DetailRow label="仓单状态"><Badge variant="outline" className="text-[11px]">{warehouse.pledgeStatusLabel}</Badge></DetailRow>}
      {warehouse.tokenAmount !== undefined && (
        <DetailRow label="涉及代币">
          <span className="font-medium">{formatWalletAmount(warehouse.tokenAmount)} 个{warehouse.tokenSymbol ? `（${warehouse.tokenSymbol}）` : ''}{warehouse.valueShare !== undefined ? ` · 占比 ${warehouse.valueShare.toFixed(4)}%` : ''}</span>
        </DetailRow>
      )}
      {warehouse.approvedAmount !== undefined && <DetailRow label="核定金额"><span className="font-medium text-emerald-700">USDC {formatWalletAmount(warehouse.approvedAmount)}</span></DetailRow>}
      {warehouse.annualRate !== undefined && <DetailRow label="年化利率"><span className="font-medium">{warehouse.annualRate}%</span></DetailRow>}
      {warehouse.loanTermDays !== undefined && <DetailRow label="借款周期"><span className="font-medium">{warehouse.loanTermDays} 天</span></DetailRow>}
      {warehouse.latestRepayDate && <DetailRow label="最晚还款日期"><span className="font-medium">{warehouse.latestRepayDate}</span></DetailRow>}
      {warehouse.contractNo && <DetailRow label="合同编号"><span className="font-mono text-xs">{warehouse.contractNo}</span></DetailRow>}
      {warehouse.loanNo && <DetailRow label="业务单号"><span className="font-mono text-xs">{warehouse.loanNo}</span></DetailRow>}
      {warehouse.items && warehouse.items.length > 0 && (
        <div className="pt-1">
          <div className="text-xs font-medium text-gray-500 mb-1.5">商品明细（{warehouse.items.length} 项）</div>
          <div className="rounded-lg border border-gray-200 overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100 text-left text-gray-400">
                  <th className="px-3 py-2 font-medium">项目目录</th>
                  <th className="px-3 py-2 font-medium">批次</th>
                  <th className="px-3 py-2 font-medium">效期</th>
                  <th className="px-3 py-2 font-medium">剩余效期</th>
                  <th className="px-3 py-2 font-medium text-right">数量</th>
                </tr>
              </thead>
              <tbody>
                {warehouse.items.map((item, i) => (
                  <tr key={`${item.itemName}-${i}`} className="border-b border-gray-50 last:border-0">
                    <td className="px-3 py-2 text-gray-800">{item.itemName}</td>
                    <td className="px-3 py-2 text-gray-500 font-mono">{item.batchNo || '—'}</td>
                    <td className="px-3 py-2 text-gray-500">{item.expiryDate || '—'}</td>
                    <td className="px-3 py-2 text-xs">
                      <span className={(() => { const d = getItemRemainingShelfDays(item.expiryDate, shelfNowTs); return d === null ? 'text-gray-400' : d === 0 ? 'text-red-600 font-medium' : d < 90 ? 'text-amber-600' : 'text-gray-600'; })()}>{formatRemainingShelfDays(item.expiryDate, shelfNowTs)}</span>
                    </td>
                    <td className="px-3 py-2 text-right text-gray-700 font-medium">{item.quantity} {item.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

/** 带图标的小节标题（页面 Card 与弹窗区块共用视觉） */
export function TransferSectionTitle({ icon, text }: { icon: 'chain' | 'biz' | 'warehouse' | 'stage'; text: string }) {
  const Icon = icon === 'chain' ? Layers : icon === 'biz' ? Wallet : icon === 'warehouse' ? Gem : Radio;
  return (
    <div className="text-sm font-semibold text-gray-800 flex items-center gap-1.5 mb-3">
      <Icon className="h-4 w-4 text-emerald-700" /> {text}
    </div>
  );
}

export function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-gray-500 shrink-0 text-sm">{label}</span>
      <span className="min-w-0 text-right">{children}</span>
    </div>
  );
}
