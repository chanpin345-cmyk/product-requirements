'use client';

/**
 * 钱包「记录详情」弹窗（V9.26）——设计参考转账详情页 /transfer/[id] 的结构：
 * 头部金额 + 链上状态徽标 + 进度条 → 广播上链状态（六段时间轴 + 节点广播回执）→
 * 链上信息 → 转账信息 → 关联仓单信息（含商品明细）。
 *
 * 记录为历史数据，computeTransferProgress 按 at 推导自然落在「链上成功」，
 * 与实时转账共用同一时间轴与字段口径；仓单信息从 note「业务 · 仓单号」解析并查状态机。
 * 「记录」Tab 与资产详情流水行点击共用本弹窗。
 */

import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getMpcWalletAccount, type WalletAccountKind, type WalletTransferRecord } from '@/lib/mpc-wallet';
import {
  getAllReceiptsWithState, PLEDGE_STATUS_LABELS,
  type ItemSelection, type WarehouseTokenizationState,
} from '@/lib/warehouse-tokenization';
import { computeTransferProgress, type TransferWarehouseSnapshot } from '@/lib/wallet-transfer-progress';
import {
  TransferBizSection, TransferDetailHeader, TransferOnChainSection,
  TransferSectionTitle, TransferStageTimeline, TransferWarehouseSection,
  type TransferOnChainFields,
} from './transfer-detail-sections';

export function WalletTransferDetailDialog({ record, account, onClose }: {
  record: WalletTransferRecord | null;
  /** 当前钱包账户（取本方 MPC 地址 / 资产链与合约信息） */
  account: WalletAccountKind;
  onClose: () => void;
}) {
  const detail = useTransferDetail(record, account);

  return (
    <Dialog open={record !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>记录详情</DialogTitle>
        </DialogHeader>
        {record && detail && (
          <div className="space-y-5">
            <TransferDetailHeader
              amount={record.amount}
              symbol={record.symbol}
              bizLabel={detail.bizLabel}
              createdAt={record.at}
              progress={detail.progress}
              compact
            />

            <section>
              <TransferSectionTitle icon="stage" text="广播上链状态" />
              <TransferStageTimeline progress={detail.progress} />
            </section>

            <section>
              <TransferSectionTitle icon="chain" text="链上信息" />
              <TransferOnChainSection progress={detail.progress} fields={detail.fields} />
            </section>

            <section>
              <TransferSectionTitle icon="biz" text="转账信息" />
              <TransferBizSection fields={detail.fields} />
            </section>

            {detail.warehouse && (
              <section>
                <TransferSectionTitle icon="warehouse" text="关联仓单信息" />
                <TransferWarehouseSection warehouse={detail.warehouse} />
              </section>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>关闭</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** 由钱包记录推导详情页所需字段：链上进度 / 链上信息 / 转账信息 / 仓单快照 */
function useTransferDetail(record: WalletTransferRecord | null, account: WalletAccountKind) {
  return useMemo(() => {
    if (!record) return null;
    const acct = getMpcWalletAccount(account);
    const asset = acct?.assets.find((a) => a.symbol === record.symbol);
    const isIn = record.direction === 'in';
    const gasFee = record.gasFee ?? 0;
    const gasSponsor = record.gasSponsor ?? 'self';
    const progress = computeTransferProgress({
      createdAt: record.at,
      txHash: record.txHash,
      gasFee,
      gasSponsor,
    });

    const fromAddress = isIn ? record.counterpartyAddress : (acct?.mpcAddress || '—');
    const toAddress = isIn ? (acct?.mpcAddress || '—') : record.counterpartyAddress;
    const fromLabel = isIn ? (record.counterpartyLabel || '外部地址') : (acct ? `${acct.kind === 'merchant' ? '商户钱包' : acct.kind === 'huiyin' ? '金融机构管理员钱包' : 'Starrysea 平台钱包'}` : '本钱包');
    const toLabel = isIn ? '本钱包' : (record.counterpartyLabel || '外部地址');
    const bizLabel = record.counterpartyLabel || (isIn ? '收款（转入）' : '转账（转出）');

    const fields: TransferOnChainFields = {
      txHash: record.txHash,
      chainId: asset?.chain || 'eth',
      fromAddress,
      fromLabel,
      toAddress,
      toLabel,
      symbol: record.symbol,
      amount: record.amount,
      gasFee,
      gasSponsor,
      contractAddress: asset?.contractAddress,
      note: record.note,
      bizLabel,
    };

    const warehouse = resolveWarehouseFromNote(record, isIn);
    return { progress, fields, bizLabel, warehouse };
  }, [record, account]);
}

/**
 * 从 note「业务 · 仓单号」解析仓单关联，查状态机组装快照
 * （放款=质押锁仓明细 / 还款·返还=解押解锁明细；与详情页同一字段口径）。
 */
function resolveWarehouseFromNote(record: WalletTransferRecord, isIn: boolean): TransferWarehouseSnapshot | undefined {
  const note = record.note || '';
  const sepIdx = note.indexOf(' · ');
  if (sepIdx <= 0) return undefined;
  const bizLabel = note.slice(0, sepIdx);
  const receiptNo = note.slice(sepIdx + 3).trim();
  if (!receiptNo) return undefined;
  const entry = getAllReceiptsWithState().find((e) => e.receipt.receiptNo === receiptNo);
  if (!entry) return { receiptNo };
  const { receipt, state }: { receipt: import('@/lib/warehouse-receipts').WarehouseReceipt; state: WarehouseTokenizationState } = entry;

  const toItems = (list: ItemSelection[] | undefined) => (list || []).map((i) => ({
    itemName: i.itemName, batchNo: i.batchNo, quantity: i.quantity, unit: i.unit,
    expiryDate: i.expiryDate, unitPrice: i.unitPrice,
  }));

  const base: TransferWarehouseSnapshot = {
    receiptNo: receipt.receiptNo,
    receiptName: receipt.name,
    ownerCompany: receipt.ownerCompany,
    location: receipt.warehouse,
    tokenSymbol: state.mintDelivery?.tokenSymbol,
    pledgeStatusLabel: PLEDGE_STATUS_LABELS[state.pledgeStatus],
  };

  if (bizLabel.includes('放款')) {
    const hit = latestPledge(state, receiptNo);
    if (!hit) return base;
    return {
      ...base,
      tokenAmount: hit.tokenAmount,
      valueShare: hit.valueShare,
      loanNo: hit.id,
      contractNo: hit.contractNo,
      approvedAmount: hit.approvedAmount,
      annualRate: hit.annualRate,
      loanTermDays: hit.loanTermDays ?? hit.termDays,
      items: toItems(hit.lockedItems),
    };
  }
  if (bizLabel.includes('还款') || bizLabel.includes('返还')) {
    const hit = latestRedemption(state, receiptNo);
    if (!hit) return base;
    return {
      ...base,
      tokenAmount: hit.redeemedTokenAmount,
      valueShare: hit.redeemedValueShare,
      loanNo: hit.id,
      approvedAmount: hit.approvedTotalAmount,
      latestRepayDate: hit.latestRepayDate,
      items: toItems(hit.unlockedItems),
    };
  }
  return base;
}

function latestPledge(state: WarehouseTokenizationState, receiptNo: string) {
  return state.pledgeHistory
    .filter((p) => p.receiptNo === receiptNo)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
}

function latestRedemption(state: WarehouseTokenizationState, receiptNo: string) {
  return state.redemptionHistory
    .filter((r) => r.receiptNo === receiptNo)
    .sort((a, b) => new Date(b.redeemedAt).getTime() - new Date(a.redeemedAt).getTime())[0];
}
