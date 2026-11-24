'use client';

import { getAllReceiptsWithState, DEMO_DATA_VERSION, type PledgeRecord, type RedemptionRecord, type BurnRecord, type WarehouseTokenizationState } from '@/lib/warehouse-tokenization';
import type { WarehouseReceipt } from '@/lib/warehouse-receipts';
import { getPledgePoolConfig, getMerchantSharedAddress, CUSTODY_SYSTEM_OPERATOR, type PledgePoolConfig } from '@/lib/pledge-pool-config';
import { getMpcWalletAccount } from '@/lib/mpc-wallet';
import { listPendingTransfers } from '@/lib/wallet-transfer-progress';

/**
 * RWA 代币托管钱包系统 · 代币事件流水层（V8.1）
 * Append-only 事件表：各门户确认指令执行时写入（历史事件从状态机数据推导回填，口径一致）。
 * 读取优先级：事件表 → 无表时回退推导（buildCustodyEvents 的推导结果会一次性落库，此后只增不改）。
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
  /** Token 合约地址（V8.7：托管门户各表格展示） */
  tokenContract?: string;
  /** 所在链（V8.7：托管门户各表格展示，如 starrysea） */
  chain?: string;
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
  /** 指令来源门户（V8.1 操作审计） */
  sourcePortal?: string;
  /** 指令发起人（V8.1 操作审计；铸造事件为系统入账） */
  confirmedBy?: string;
  /** 链上执行状态（V8.1：done=已上链 / executing=执行中 / failed=失败可重试；undefined 视为 done） */
  chainStatus?: 'done' | 'executing' | 'failed';
  /** 失败原因（chainStatus=failed 时展示，可重试） */
  failReason?: string;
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

const LEDGER_KEY = 'starrysea_custody_ledger';
const LEDGER_VERSION_KEY = 'starrysea_custody_ledger_version';
const LEDGER_EVENT = 'starrysea-custody-ledger-changed';

function readLedger(): CustodyEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LEDGER_KEY);
    return raw ? (JSON.parse(raw) as CustodyEvent[]) : [];
  } catch {
    return [];
  }
}

function writeLedger(events: CustodyEvent[]) {
  localStorage.setItem(LEDGER_KEY, JSON.stringify(events.slice(-2000)));
  window.dispatchEvent(new CustomEvent(LEDGER_EVENT, { detail: { updatedAt: new Date().toISOString() } }));
}

/** 追加事件（append-only：同 id 幂等跳过；供各门户指令执行与推导回填调用） */
export function appendCustodyEvents(events: CustodyEvent[]) {
  if (typeof window === 'undefined' || events.length === 0) return;
  const existing = readLedger();
  const seen = new Set(existing.map((e) => e.id));
  const merged = [...existing, ...events.filter((e) => !seen.has(e.id))];
  writeLedger(merged);
}

/** 订阅信号（跨页联动） */
export function useCustodyLedgerVersion() {
  return typeof window === 'undefined' ? 0 : 0;
}

/** 事件推导（口径与 V8.0 推导层一致）：由状态机数据生成全部历史事件 */
function deriveEvents(): CustodyEvent[] {
  const config = getPledgePoolConfig();
  const addressA = getMerchantSharedAddress();
  const events: CustodyEvent[] = [];

  for (const { receipt, state } of getAllReceiptsWithState()) {
    const tokenSymbol = state.mintDelivery?.tokenSymbol || receipt.receiptNo.replace('WHX-WHR-', 'WHR');
    const tokenContract = state.mintDelivery?.contractAddress;
    const chain = state.mintDelivery?.chain || 'starrysea';

    if (state.alternativeListingStatus === 'delivered_to_issuer' && state.mintDelivery) {
      events.push({
        id: `mint_${state.receiptId}`,
        at: state.mintDelivery.deliveredAt,
        type: 'mint',
        receiptId: state.receiptId,
        receiptNo: receipt.receiptNo,
        ownerCompany: receipt.ownerCompany,
        tokenSymbol,
        tokenContract,
        chain,
        amount: state.mintDelivery.mintedAmount,
        toAddress: addressA,
        txHash: state.mintDelivery.mintTxHash,
        operator: '合约技术服务机构（铸造）· RWA 托管系统入账',
        sourcePortal: '中介后台',
        confirmedBy: '系统入账',
      });
    }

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
        tokenContract,
        chain,
          amount: p.tokenAmount,
          fromAddress: addressA,
          toAddress: config.rwaReceiveAddress,
          txHash: p.transferTxHash,
          operator: p.transferSignerWallet || CUSTODY_SYSTEM_OPERATOR,
          refId: p.id,
          sourcePortal: '发行方门户',
          confirmedBy: '无锡仓商户',
        });
      }
    }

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
        tokenContract,
        chain,
          amount: r.redeemedTokenAmount,
          fromAddress: config.rwaReceiveAddress,
          toAddress: addressA,
          txHash: r.returnTxHash,
          operator: CUSTODY_SYSTEM_OPERATOR,
          refId: r.id,
          sourcePortal: '汇银 SCF 后台',
          confirmedBy: '汇银财务管理员',
        });
      }
    }

    if (state.transferredAt && state.transferredToAddress) {
      events.push({
        id: `odt_${state.receiptId}`,
        at: state.transferredAt,
        type: 'overdue_transfer',
        receiptId: state.receiptId,
        receiptNo: receipt.receiptNo,
        ownerCompany: receipt.ownerCompany,
        tokenSymbol,
        tokenContract,
        chain,
        amount: state.pledge?.tokenAmount ?? 0,
        fromAddress: config.rwaReceiveAddress,
        toAddress: state.transferredToAddress,
        operator: CUSTODY_SYSTEM_OPERATOR,
        sourcePortal: '汇银 SCF 后台',
        confirmedBy: '汇银财务管理员',
      });
    }

    for (const b of state.burnHistory as BurnRecord[]) {
      events.push({
        id: `burn_${b.id}`,
        at: b.burnedAt,
        type: b.burnedBy === 'issuer' ? 'burn_issuer' : 'burn_huiyin',
        receiptId: state.receiptId,
        receiptNo: receipt.receiptNo,
        ownerCompany: receipt.ownerCompany,
        tokenSymbol,
        tokenContract,
        chain,
        amount: b.burnedTokenAmount,
        fromAddress: b.burnedBy === 'issuer' ? addressA : config.overdueReceiveAddress,
        txHash: b.burnTxHash,
        operator: CUSTODY_SYSTEM_OPERATOR,
        sourcePortal: b.burnedBy === 'issuer' ? '发行方门户' : '汇银 SCF 后台',
        confirmedBy: b.burnedBy === 'issuer' ? '无锡仓商户' : '汇银财务管理员',
      });
    }
  }

  return events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

/**
 * 读取全部事件：事件表已建立则直接读；否则从状态机推导一次性落库（append-only，此后只增不改）。
 * 状态机数据重置（演示重置/版本迁移）后事件表一并重建。
 */
export function loadCustodyEvents(): CustodyEvent[] {
  if (typeof window === 'undefined') return [];
  let ledger = readLedger();
  // 版本联动守卫：演示数据版本变化（旧版种子缺 tokenContract/chain 等新字段）→ 事件表清空重建
  const storedVersion = Number(localStorage.getItem(LEDGER_VERSION_KEY) || 0);
  if (ledger.length > 0 && storedVersion !== DEMO_DATA_VERSION) {
    localStorage.removeItem(LEDGER_KEY);
    ledger = [];
  }
  // 数据一致性守卫：事件表为空但状态机有数据 → 首次落库
  if (ledger.length === 0) {
    ledger = deriveEvents();
    if (ledger.length > 0) {
      writeLedger(ledger);
      localStorage.setItem(LEDGER_VERSION_KEY, String(DEMO_DATA_VERSION));
    }
  }
  // 演示种子（V8.1）：三种链上执行状态各一条，供直接查看——
  // ① executing（执行中，每次读取保持执行中态供演示）；② failed（失败可重试，重试走 executing→done）；③ done 已上链为默认态
  const demoSeeds: CustodyEvent[] = [
    {
      id: 'demo_exec_001',
      at: new Date(Date.now() - 3600000).toISOString(),
      type: 'pledge_in',
      receiptId: 'whr_demo_exec',
      receiptNo: 'WHX-WHR-2026-100',
      ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
      tokenSymbol: 'WHR100',
      amount: 1,
      fromAddress: getMerchantSharedAddress(),
      toAddress: getPledgePoolConfig().rwaReceiveAddress,
      operator: CUSTODY_SYSTEM_OPERATOR,
      sourcePortal: '发行方门户',
      confirmedBy: '无锡仓商户',
      chainStatus: 'executing',
    },
    {
      id: 'demo_fail_001',
      at: new Date(Date.now() - 7200000).toISOString(),
      type: 'redeem_release' as const,
      receiptId: 'whr_demo_fail',
      receiptNo: 'WHX-WHR-2026-016',
      ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
      tokenSymbol: 'WHR016',
      amount: 0.3,
      fromAddress: getPledgePoolConfig().rwaReceiveAddress,
      toAddress: getMerchantSharedAddress(),
      operator: CUSTODY_SYSTEM_OPERATOR,
      sourcePortal: '汇银 SCF 后台',
      confirmedBy: '汇银财务管理员',
      chainStatus: 'failed' as const,
      failReason: '链上拥堵：nonce 冲突导致交易回滚（托管系统自动重试中）',
    },
  ];
  let seeded = false;
  for (const d of demoSeeds) {
    const existing = ledger.find((e) => e.id === d.id);
    if (!existing) {
      ledger = [...ledger, d];
      seeded = true;
    } else if (d.id === 'demo_exec_001' && existing.chainStatus !== 'executing') {
      // 执行中事件保持演示态：每次读取恢复为 executing
      ledger = ledger.map((e) => (e.id === d.id ? { ...e, chainStatus: 'executing' as const } : e));
      seeded = true;
    } else if (d.id === 'demo_fail_001' && existing.chainStatus !== 'failed') {
      // 失败事件保持演示态：每次读取恢复为 failed（重试后刷新页面即恢复，供反复演示）
      ledger = ledger.map((e) => (e.id === d.id ? { ...e, chainStatus: 'failed' as const } : e));
      seeded = true;
    }
  }
  if (seeded) writeLedger(ledger);
  return [...ledger].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

/** 更新事件链上状态（失败重试流程用） */
export function setEventChainStatus(id: string, status: 'done' | 'executing' | 'failed', reason?: string) {
  if (typeof window === 'undefined') return;
  const ledger = readLedger().map((e) => (e.id === id ? { ...e, chainStatus: status, failReason: status === 'failed' ? (reason || e.failReason) : undefined } : e));
  writeLedger(ledger);
}

/** 清空事件表（演示数据重置时联动调用，下次读取自动重建推导） */
export function resetCustodyLedger() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(LEDGER_KEY);
}

/** 地址角色标签 */
export function getAddressRole(addr: string, config: PledgePoolConfig): string {
  if (addr === getMerchantSharedAddress()) return '商家共用地址（A）';
  if (addr === config.rwaReceiveAddress) return '质押池接收（B）';
  if (addr === config.overdueReceiveAddress) return '逾期接收（C）';
  return '外部地址';
}

/** 单仓单三类托管地址持仓拆分（与 getCustodyAddressStats 同口径，V8.5：stats 与持仓页共用此推导，保证分仓单之和 = 地址总余额） */
export interface ReceiptCustodySplit {
  receiptId: string;
  receiptNo: string;
  tokenSymbol: string;
  /** Token 合约地址（V8.7：托管门户各表格展示） */
  tokenContract?: string;
  /** 所在链（V8.7） */
  chain?: string;
  /** 归属商家 */
  ownerCompany: string;
  /** A 商家共用地址持仓 */
  amountA: number;
  /** B 质押池地址持仓 */
  amountB: number;
  /** C 逾期地址持仓 */
  amountC: number;
  /** 推导明细（勾稽差异排查用） */
  detail: { minted: number; inPool: number; heldByC: number; settledRedeemed: number; burnedByIssuer: number; burnedByHuiyin: number };
}

export function computeReceiptCustodySplit(receipt: WarehouseReceipt, state: WarehouseTokenizationState): ReceiptCustodySplit {
  const minted = state.mintDelivery?.mintedAmount ?? 1;
  const settledRedeemed = state.redemptionHistory.filter((r) => r.approvalStatus === 'settled').reduce((s, r) => s + r.redeemedTokenAmount, 0);
  const burnedByIssuer = state.burnHistory.filter((b) => b.burnedBy === 'issuer').reduce((s, b) => s + b.burnedTokenAmount, 0);
  const burnedByHuiyin = state.burnHistory.filter((b) => b.burnedBy === 'huiyin').reduce((s, b) => s + b.burnedTokenAmount, 0);
  // V9.110：'transferred' 态取消——approved（凭证已铸·待放款）代币仍在商户托管 A；
  // 放款确认时平台自动入池（tokenTransferredAt 三件套落库）后才计入 B 地址
  const activePledge = ['pledged', 'approved', 'accruing'].includes(state.pledgeStatus);
  // V9.29：awaiting_unlock——汇银确认回款后 RWA 代币已返还商家钱包（仓库解锁凭证只释放货权），
  // 托管池（B 地址）不再持有该份额：在押口径按已返还量扣减
  const inFlightRelease = state.redemptionHistory
    .filter((r) => r.approvalStatus === 'awaiting_unlock')
    .reduce((s, r) => s + r.redeemedTokenAmount, 0);
  const inPool = activePledge
    ? Math.max(0, (state.pledge?.tokenAmount ?? 0) - inFlightRelease)
    : state.pledgeStatus === 'partially_redeemed'
      ? Math.max(0, minted - settledRedeemed)
      : 0;
  const heldByHuiyin = state.ownership === 'held_by_huiyin' && !state.burnHistory.some((b) => b.burnedBy === 'huiyin');
  const heldByC = heldByHuiyin ? (state.pledge?.tokenAmount ?? 0) : 0;
  return {
    receiptId: state.receiptId,
    receiptNo: receipt.receiptNo,
    tokenSymbol: state.mintDelivery?.tokenSymbol || receipt.receiptNo.replace('WHX-WHR-', 'WHR'),
    tokenContract: state.mintDelivery?.contractAddress,
    chain: state.mintDelivery?.chain || 'starrysea',
    ownerCompany: receipt.ownerCompany,
    // 已结算解押：代币已实际返还 A（与事件流水同口径）
    amountA: minted - inPool - heldByC - burnedByIssuer - burnedByHuiyin + settledRedeemed,
    amountB: inPool,
    amountC: heldByC,
    detail: { minted, inPool, heldByC, settledRedeemed, burnedByIssuer, burnedByHuiyin },
  };
}

/** 三类地址当前托管代币统计（balance=状态机口径含在途；ledgerBalance=事件流水口径已完成动作；inFlight=在途差额）。
 *  V9.111 修订六：新增第四卡「债权凭证托管钱包（D）· 汇银托管」——持有全部债权数字凭证（每笔已放款质押一张，余额=active 凭证张数）。 */
export function getCustodyAddressStats(): { address: string; role: string; balance: number; ledgerBalance: number; ledgerCount: number; inFlight: number }[] {
  const config = getPledgePoolConfig();
  const addressA = getMerchantSharedAddress();
  const receipts = typeof window === 'undefined' ? [] : getAllReceiptsWithState();
  const events = loadCustodyEvents();

  let balanceA = 0;
  let balanceB = 0;
  let balanceC = 0;

  for (const { receipt, state } of receipts) {
    if (state.alternativeListingStatus !== 'delivered_to_issuer') continue;
    const split = computeReceiptCustodySplit(receipt, state);
    balanceA += split.amountA;
    balanceB += split.amountB;
    balanceC += split.amountC;
  }

  // V9.111 修订六：债权凭证托管钱包（D）——汇银 MPC 地址；balance=active 状态凭证张数（整笔粒度 1 张/笔）
  const debtWalletAddress = getMpcWalletAccount('huiyin')?.mpcAddress ?? '';
  const activeDebtCount = receipts.reduce((sum, { state }) => sum + (state.debtCertificates ?? []).filter((c) => c.status === 'active').length, 0);

  // 余额勾稽：各地址的流水净流入（+入 −出）
  const netOf = (addr: string) => events.reduce((sum, e) => {
    if (e.type === 'mint') return sum + (e.toAddress === addr ? e.amount : 0);
    if (e.type.startsWith('burn')) return sum - (e.fromAddress === addr ? e.amount : 0);
    return sum + (e.toAddress === addr ? e.amount : 0) - (e.fromAddress === addr ? e.amount : 0);
  }, 0);

  const statsA = { address: addressA, role: '商家共用地址（A）· 铸造入账', balance: Math.max(0, balanceA), ledgerBalance: netOf(addressA), ledgerCount: events.filter((e) => e.toAddress === addressA || e.fromAddress === addressA).length, inFlight: 0 };
  const statsB = { address: config.rwaReceiveAddress, role: '质押池 RWA 代币接收（B）· 质押/解质押', balance: balanceB, ledgerBalance: netOf(config.rwaReceiveAddress), ledgerCount: events.filter((e) => e.toAddress === config.rwaReceiveAddress || e.fromAddress === config.rwaReceiveAddress).length, inFlight: 0 };
  const statsC = { address: config.overdueReceiveAddress, role: '逾期仓单接收（C）· 逾期归汇银', balance: balanceC, ledgerBalance: netOf(config.overdueReceiveAddress), ledgerCount: events.filter((e) => e.toAddress === config.overdueReceiveAddress || e.fromAddress === config.overdueReceiveAddress).length, inFlight: 0 };
  // 债权凭证托管钱包（D）：ledger 口径按 debt_cert_mint 进度单聚合（V9.112 bizType），余额=active 凭证张数
  const statsD = { address: debtWalletAddress || '—（汇银钱包未激活）', role: '债权凭证托管钱包（D）· 汇银托管', balance: activeDebtCount, ledgerBalance: activeDebtCount, ledgerCount: (typeof window !== 'undefined' ? listPendingTransfers() : []).filter((t) => t.bizType === 'debt_cert_mint').length, inFlight: 0 };
  // 在途差额 = 状态机口径 − 流水口径（已申请未完成的转移，如逾期转移已登记未执行）
  for (const s of [statsA, statsB, statsC]) {
    s.inFlight = Math.round((s.balance - s.ledgerBalance) * 100) / 100;
  }
  return [statsA, statsB, statsC, statsD];
}

/** 单地址分仓单持仓行 */
export interface CustodyHoldingRow {
  receiptId: string;
  receiptNo: string;
  tokenSymbol: string;
  /** Token 合约地址（V8.7） */
  tokenContract?: string;
  /** 所在链（V8.7） */
  chain?: string;
  ownerCompany: string;
  /** 该地址下该仓单代币持仓数量（个，round2） */
  amount: number;
}

/** 三地址分仓单持仓（V8.5 地址持仓页数据源）：地址级数字直接取 getCustodyAddressStats（单一来源），明细由共享 helper 拆分 */
export interface CustodyAddressHoldings {
  address: string;
  role: string;
  balance: number;
  ledgerBalance: number;
  inFlight: number;
  /** 持仓明细（仅 amount>0，按数量倒序） */
  holdings: CustodyHoldingRow[];
  /** 可见明细合计（Σ 正数行，round2） */
  sumShown: number;
  /** 全部仓单原始合计（含负数行，用于与 balance 勾稽判定） */
  sumRaw: number;
}

export function getCustodyAddressHoldings(): CustodyAddressHoldings[] {
  if (typeof window === 'undefined') return [];
  const config = getPledgePoolConfig();
  const addressA = getMerchantSharedAddress();
  const stats = getCustodyAddressStats();
  const splits = getAllReceiptsWithState()
    .filter(({ state }) => state.alternativeListingStatus === 'delivered_to_issuer')
    .map(({ receipt, state }) => computeReceiptCustodySplit(receipt, state));
  const round2 = (x: number) => Math.round(x * 100) / 100;

  const pick = (address: string, role: string, stat: (typeof stats)[number], get: (h: ReceiptCustodySplit) => number): CustodyAddressHoldings => {
    const rows: CustodyHoldingRow[] = splits
      .map((h) => ({ receiptId: h.receiptId, receiptNo: h.receiptNo, tokenSymbol: h.tokenSymbol, tokenContract: h.tokenContract, chain: h.chain, ownerCompany: h.ownerCompany, amount: round2(get(h)) }))
      .filter((r) => r.amount > 0)
      .sort((a, b) => b.amount - a.amount);
    return {
      address,
      role,
      balance: stat.balance,
      ledgerBalance: stat.ledgerBalance,
      inFlight: stat.inFlight,
      holdings: rows,
      sumShown: round2(rows.reduce((t, r) => t + r.amount, 0)),
      sumRaw: round2(splits.reduce((t, h) => t + get(h), 0)),
    };
  };

  return [
    pick(addressA, '商家共用地址（A）· 铸造入账', stats[0], (h) => h.amountA),
    pick(config.rwaReceiveAddress, '质押池 RWA 代币接收（B）· 质押/解质押', stats[1], (h) => h.amountB),
    pick(config.overdueReceiveAddress, '逾期仓单接收（C）· 逾期归汇银', stats[2], (h) => h.amountC),
    // V9.111 修订六：债权凭证托管钱包（D）——持仓行=每笔 active 债权凭证（DC 符号，1 张/笔，面额见 /scf/debt-certificates）
    (() => {
      const addressD = getMpcWalletAccount('huiyin')?.mpcAddress ?? '';
      const rows: CustodyHoldingRow[] = getAllReceiptsWithState()
        .flatMap(({ state }) => (state.debtCertificates ?? []).filter((c) => c.status === 'active').map((c) => ({
          receiptId: `${state.receiptId}_${c.pledgeId}`,
          receiptNo: c.receiptNo,
          tokenSymbol: c.tokenSymbol,
          tokenContract: c.contractAddress,
          chain: 'starrysea' as const,
          ownerCompany: c.ownerCompany ?? '—',
          amount: 1,
        })));
      const stat = stats[3];
      return {
        address: addressD,
        role: stat?.role ?? '债权凭证托管钱包（D）· 汇银托管',
        balance: stat?.balance ?? rows.length,
        ledgerBalance: stat?.ledgerBalance ?? rows.length,
        inFlight: 0,
        holdings: rows,
        sumShown: rows.length,
        sumRaw: rows.length,
      };
    })(),
  ];
}

/** 区块浏览器基础地址（演示链 StarrySea；真实环境按链配置） */
export const EXPLORER_BASE_URL = 'https://explorer.starrysea.io';

/** 区块浏览器跳转地址（V8.7）：kind = tx（交易）/ token（合约）/ address（地址）；value 为空返回空串 */
export function getExplorerUrl(chain: string | undefined, kind: 'tx' | 'token' | 'address', value: string): string {
  if (!value) return '';
  void chain; // 演示数据同属 StarrySea 链；多链时按 chain 切换 base
  return `${EXPLORER_BASE_URL}/${kind}/${value}`;
}

/** 指令执行审计条目 */
export interface CustodyInstructionEntry {
  id: string;
  at: string;
  action: string;
  receiptNo: string;
  detail: string;
  sourcePortal: string;
  confirmedBy: string;
  /** 指令执行状态（V8.1 三态 + 失败可重试；历史条目默认 done） */
  status?: CustodyInstructionStatus;
}

/** 指令执行事件（各门户确认指令执行后调用，append-only 落审计） */
export function recordCustodyInstruction(entry: Omit<CustodyInstructionEntry, 'id' | 'at' | 'status'> & { status?: CustodyInstructionStatus }) {
  if (typeof window === 'undefined') return;
  const KEY = 'starrysea_custody_instructions';
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as CustodyInstructionEntry[]) : [];
    list.unshift({ id: `ci_${Date.now()}`, at: new Date().toISOString(), status: 'done', ...entry });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 200)));
    window.dispatchEvent(new CustomEvent(LEDGER_EVENT, { detail: { updatedAt: new Date().toISOString() } }));
  } catch {
    // ignore
  }
}

/** 读取指令执行日志（审计页用） */
export function getCustodyInstructions(): CustodyInstructionEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('starrysea_custody_instructions');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/** 指令执行状态（V8.1 三态：confirmed → executing → done，失败可重试） */
export type CustodyInstructionStatus = 'confirmed' | 'executing' | 'done' | 'failed';

export function setInstructionStatus(id: string, status: CustodyInstructionStatus) {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem('starrysea_custody_instructions');
    const list = raw ? (JSON.parse(raw) as Array<{ id: string; at: string; status?: CustodyInstructionStatus } & Record<string, unknown>>) : [];
    const next = list.map((e) => (e.id === id ? { ...e, status } : e));
    localStorage.setItem('starrysea_custody_instructions', JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(LEDGER_EVENT, { detail: { updatedAt: new Date().toISOString() } }));
  } catch {
    // ignore
  }
}
