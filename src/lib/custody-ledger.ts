'use client';

import {
  getAllReceiptsWithState, type PledgeRecord, type RedemptionRecord, type BurnRecord,
} from '@/lib/warehouse-tokenization';
import { getPledgePoolConfig, getMerchantSharedAddress, type PledgePoolConfig } from '@/lib/pledge-pool-config';

/**
 * RWA 代币托管钱包系统 · 统一代币流水推导层（V8.0）：
 * 从仓单状态机数据（mintDelivery / pledgeHistory / redemptionHistory / burnHistory / 逾期转移）
 * 聚合推导三类托管地址（A 商家共用 / B 质押池 RWA 接收 / C 逾期接收）的全部代币事件流水。
 * 纯函数、无写入——/custody 三页共用同一口径。
 */

export type CustodyEventType = 'mint' | 'pledge_in' | 'redeem_release' | 'overdue_transfer' | 'burn_issuer' | 'burn_huiyin';

export interface CustodyEvent {
  id: string;
  /** 事件时间（ISO） */
  at: string;
  type: CustodyEventType;
  receiptId: string;
  receiptNo: string;
  /** 归属商家 */
  ownerCompany: string;
  tokenSymbol: string;
  /** 代币数量（个） */
  amount: number;
  /** 转出方向地址（销毁时 = 来源地址） */
  fromAddress?: string;
  /** 转入方向地址 */
  toAddress?: string;
  /** 链上 TxHash / 托管流水号 */
  txHash?: string;
  /** 执行方（RWA 托管系统） */
  operator?: string;
  /** 关联质押单 / 解押单 ID */
  refId?: string;
}

export const CUSTODY_EVENT_LABELS: Record<CustodyEventType, string> = {
  mint: '铸造入账',
  pledge_in: '质押转入',
  redeem_release: '解押释放',
  overdue_transfer: '逾期归汇银',
  burn_issuer: '销毁（发行方）',
  burn_huiyin: '销毁（汇银处置）',
};

/** 事件类型徽章配色（铸造绿 / 转入蓝 / 释放靛 / 转移琥珀 / 销毁红） */
export const CUSTODY_EVENT_BADGES: Record<CustodyEventType, string> = {
  mint: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100',
  pledge_in: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
  redeem_release: 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100',
  overdue_transfer: 'bg-amber-100 text-amber-800 hover:bg-amber-100',
  burn_issuer: 'bg-red-100 text-red-700 hover:bg-red-100',
  burn_huiyin: 'bg-red-100 text-red-700 hover:bg-red-100',
};

/** 地址角色标签（A/B/C） */
export function getAddressRole(addr: string, config: PledgePoolConfig): string {
  if (addr === getMerchantSharedAddress()) return '商家共用地址（A）';
  if (addr === config.rwaReceiveAddress) return '质押池接收（B）';
  if (addr === config.overdueReceiveAddress) return '逾期接收（C）';
  return '外部地址';
}

/** 全量代币事件流水（时间倒序） */
export function buildCustodyEvents(): CustodyEvent[] {
  if (typeof window === 'undefined') return [];
  const config = getPledgePoolConfig();
  const addressA = getMerchantSharedAddress();
  const events: CustodyEvent[] = [];

  for (const { receipt, state } of getAllReceiptsWithState()) {
    const tokenSymbol = state.mintDelivery?.tokenSymbol || receipt.receiptNo.replace('WHX-WHR-', 'WHR');

    // ① 铸造入账：代币由托管系统铸造至商家共用地址（A）
    if (state.alternativeListingStatus === 'delivered_to_issuer' && state.mintDelivery) {
      events.push({
        id: `mint_${state.receiptId}`,
        at: state.mintDelivery.deliveredAt,
        type: 'mint',
        receiptId: state.receiptId,
        receiptNo: receipt.receiptNo,
        ownerCompany: receipt.ownerCompany,
        tokenSymbol,
        amount: state.mintDelivery.mintedAmount,
        fromAddress: undefined,
        toAddress: addressA,
        txHash: state.mintDelivery.mintTxHash,
        operator: '合约技术服务机构（铸造）· RWA 托管系统入账',
      });
    }

    // ② 质押转入：A → B（托管系统执行）
    for (const p of state.pledgeHistory as PledgeRecord[]) {
      if (p.tokenTransferredAt) {
        events.push({
          id: `pin_${p.id}`,
          at: p.tokenTransferredAt,
          type: 'pledge_in',
          receiptId: state.receiptId,
          receiptNo: receipt.receiptNo,
          ownerCompany: receipt.ownerCompany,
          tokenSymbol,
          amount: p.tokenAmount,
          fromAddress: addressA,
          toAddress: config.rwaReceiveAddress,
          txHash: p.transferTxHash,
          operator: p.transferSignerWallet || 'RWA 托管系统',
          refId: p.id,
        });
      }
    }

    // ③ 解押释放：B → A（托管系统执行）
    for (const r of state.redemptionHistory as RedemptionRecord[]) {
      if (r.settledAt) {
        events.push({
          id: `rel_${r.id}`,
          at: r.settledAt,
          type: 'redeem_release',
          receiptId: state.receiptId,
          receiptNo: receipt.receiptNo,
          ownerCompany: receipt.ownerCompany,
          tokenSymbol,
          amount: r.redeemedTokenAmount,
          fromAddress: config.rwaReceiveAddress,
          toAddress: addressA,
          txHash: r.returnTxHash,
          operator: 'RWA 托管系统',
          refId: r.id,
        });
      }
    }

    // ④ 逾期归汇银：B → C
    if (state.transferredAt && state.transferredToAddress) {
      events.push({
        id: `odt_${state.receiptId}`,
        at: state.transferredAt,
        type: 'overdue_transfer',
        receiptId: state.receiptId,
        receiptNo: receipt.receiptNo,
        ownerCompany: receipt.ownerCompany,
        tokenSymbol,
        amount: state.pledge?.tokenAmount ?? 0,
        fromAddress: config.rwaReceiveAddress,
        toAddress: state.transferredToAddress,
        operator: 'RWA 托管系统',
      });
    }

    // ⑤⑥ 销毁（发行方：A 销毁 / 汇银处置：C 销毁）
    for (const b of state.burnHistory as BurnRecord[]) {
      events.push({
        id: `burn_${b.id}`,
        at: b.burnedAt,
        type: b.burnedBy === 'issuer' ? 'burn_issuer' : 'burn_huiyin',
        receiptId: state.receiptId,
        receiptNo: receipt.receiptNo,
        ownerCompany: receipt.ownerCompany,
        tokenSymbol,
        amount: b.burnedTokenAmount,
        fromAddress: b.burnedBy === 'issuer' ? addressA : config.overdueReceiveAddress,
        toAddress: undefined,
        txHash: b.burnTxHash,
        operator: 'RWA 托管系统',
      });
    }
  }

  return events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

/** 三类地址当前托管代币统计 */
export function getCustodyAddressStats(): { address: string; role: string; balance: number }[] {
  const config = getPledgePoolConfig();
  const addressA = getMerchantSharedAddress();
  const receipts = typeof window === 'undefined' ? [] : getAllReceiptsWithState();

  let balanceA = 0;
  let balanceB = 0;
  let balanceC = 0;

  for (const { state } of receipts) {
    if (state.alternativeListingStatus !== 'delivered_to_issuer') continue;
    const minted = state.mintDelivery?.mintedAmount ?? 1;
    const burnedByIssuer = state.burnHistory.filter((b) => b.burnedBy === 'issuer').reduce((s, b) => s + b.burnedTokenAmount, 0);
    const burnedByHuiyin = state.burnHistory.filter((b) => b.burnedBy === 'huiyin').reduce((s, b) => s + b.burnedTokenAmount, 0);
    const inPool = ['pledged', 'approved', 'transferred', 'accruing'].includes(state.pledgeStatus) ? (state.pledge?.tokenAmount ?? 0) : 0;
    const heldByHuiyin = state.ownership === 'held_by_huiyin' && !state.burnHistory.some((b) => b.burnedBy === 'huiyin');

    // A = 铸造总量 − 在押（转入池部分）− 归汇银 − 已销毁
    balanceA += minted - inPool - (heldByHuiyin ? (state.pledge?.tokenAmount ?? 0) : 0) - burnedByIssuer - burnedByHuiyin;
    balanceB += inPool;
    balanceC += heldByHuiyin ? (state.pledge?.tokenAmount ?? 0) : 0;
  }

  return [
    { address: addressA, role: '商家共用地址（A）· 铸造入账', balance: Math.max(0, balanceA) },
    { address: config.rwaReceiveAddress, role: '质押池 RWA 代币接收（B）· 质押/解质押', balance: balanceB },
    { address: config.overdueReceiveAddress, role: '逾期仓单接收（C）· 逾期归汇银', balance: balanceC },
  ];
}
