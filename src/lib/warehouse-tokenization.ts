'use client';

import { useEffect, useState } from 'react';
import {
  WAREHOUSE_RECEIPTS,
  getReceiptById,
  WarehouseReceipt,
  WarehouseReceiptStatus,
} from '@/lib/warehouse-receipts';
import { getPledgePoolConfig } from '@/lib/pledge-pool-config';

/**
 * 仓单代币化跨门户状态层
 * 《异类资产发行（仓单代币化）实施方案》—— 双状态机：
 * ① alternativeListingStatus（发行链）：pending_deployment → deploying → minted → delivered_to_issuer
 * ② pledgeStatus（质押链）：available → pledged → accruing → redeemed/partially_redeemed → burned/re_pledged
 * 仿 rwa-workflow-state 模式：localStorage + 自定义事件广播，发行方门户 / 中介后台 / 汇银供应链金融后台三方联动。
 */

export type AlternativeListingStatus =
  | 'not_applied'
  | 'pending_deployment'
  | 'deploying'
  | 'minted'
  | 'delivered_to_issuer'
  | 'mint_failed';

export type PledgeStatus =
  | 'available'
  | 'pledged'
  | 'accruing'
  | 'redeemed'
  | 'partially_redeemed'
  | 'burned'
  | 're_pledged';

export type HuiyinOwnershipStatus = 'issuer' | 'held_by_huiyin';

export interface MintTaskDelivery {
  /** 中介（合约技术服务机构）填写的交付信息 */
  contractAddress: string;
  chain: string;
  mintTxHash: string;
  mintedAmount: number;
  deliveredWallet: string;
  note?: string;
  deliveredAt: string;
  deliveredBy: string;
}

/** 品类选择行（质押/解质押时用户指定品类+数量，系统按价值占比映射代币数量） */
export interface ItemSelection {
  itemName: string;
  spec: string;
  expiryDate: string;
  quantity: number;
  unit: string;
  /** 该品类单件价值占比（%·铸币时核定不变） */
  unitValueShare: number;
  /** 本行价值占比合计（%） */
  valueShare: number;
}

export interface PledgeRecord {
  id: string;
  receiptId: string;
  receiptNo: string;
  receiptName: string;
  /** 质押代币数量（按品类价值占比自动计算，1 仓单 = 1 代币，支持小数如 0.23） */
  tokenAmount: number;
  /** 质押价值占比合计（%） */
  valueShare: number;
  /** 质押率（沿用质押签约锁定值） */
  pledgeRate: number;
  /** 质押核定金额（人工定价） */
  approvedAmount: number;
  /** 已释放 HKDAP */
  releasedHkdap: number;
  /** 质押审批状态（仅质押需审批） */
  approvalStatus: 'pending' | 'approved';
  /** 锁仓明细快照（品类+数量+价值占比——锁仓仅发生在质押期间） */
  lockedItems: ItemSelection[];
  /** 质押期限（天） */
  termDays: number;
  startedAt: string;
  approvedAt?: string;
}

export interface RedemptionRecord {
  id: string;
  receiptId: string;
  receiptNo: string;
  receiptName: string;
  /** 解押代币数量（按品类价值占比自动计算） */
  redeemedTokenAmount: number;
  /** 解押价值占比合计（%） */
  redeemedValueShare: number;
  /** 还款金额 */
  repaidAmount: number;
  /** 双指令执行状态：仓库解锁 + 平台更新代币状态 */
  instructionWarehouse: 'pending' | 'done';
  instructionPlatform: 'pending' | 'done';
  /** 解锁明细（品类+数量+价值占比） */
  unlockedItems: ItemSelection[];
  redeemedAt: string;
}

export interface BurnRecord {
  id: string;
  receiptId: string;
  receiptNo: string;
  receiptName: string;
  /** 销毁代币数量（发行方直接输入未质押代币数量，签名即销毁，无需品类映射） */
  burnedTokenAmount: number;
  burnTxHash: string;
  /** 销毁发起方：发行方主动 / 汇银到期处置自行销毁 */
  burnedBy: 'issuer' | 'huiyin';
  burnedAt: string;
}

export interface WarehouseTokenizationState {
  receiptId: string;
  /** 发行链状态 */
  alternativeListingStatus: AlternativeListingStatus;
  /** 质押链状态 */
  pledgeStatus: PledgeStatus;
  /** 货权归属（到期未赎回 180 天 → 归汇银） */
  ownership: HuiyinOwnershipStatus;
  /** 发行方提交铸币申请时的钱包地址 */
  issuerWalletAddress?: string;
  /** 铸币任务交付信息（合约技术机构填写） */
  mintDelivery?: MintTaskDelivery;
  /** 质押记录（一条仓单当前/最近一次） */
  pledge?: PledgeRecord;
  /** 质押历史 */
  pledgeHistory: PledgeRecord[];
  redemptionHistory: RedemptionRecord[];
  burnHistory: BurnRecord[];
  lastUpdatedAt: string;
  lastUpdatedBy: string;
}

const STORAGE_KEY = 'starrysea_warehouse_tokenization';
const STATE_EVENT = 'starrysea-warehouse-tokenization-changed';

function nowIso() {
  return new Date().toISOString();
}

function defaultState(receipt: WarehouseReceipt): WarehouseTokenizationState {
  return {
    receiptId: receipt.id,
    alternativeListingStatus: 'not_applied',
    pledgeStatus: 'available',
    ownership: 'issuer',
    pledgeHistory: [],
    redemptionHistory: [],
    burnHistory: [],
    lastUpdatedAt: nowIso(),
    lastUpdatedBy: '系统',
  };
}

export function getWarehouseTokenizationStates(): WarehouseTokenizationState[] {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return buildDemoSeedStates();
  try {
    const parsed = JSON.parse(stored) as WarehouseTokenizationState[];
    return parsed.filter((s) => s && typeof s.receiptId === 'string');
  } catch {
    return buildDemoSeedStates();
  }
}

/**
 * 演示种子数据：localStorage 无数据时展示（首次进页即有全生命周期各状态的仓单，
 * 方便给开发同事讲解；用户任意操作后会写入真实数据并覆盖种子）。
 * - whr_001 服装仓单：走完全流程 → 已部分解质押（含质押/解押历史，余额可销毁演示）
 * - whr_002 百货仓单：进行中 → 质押计息中（在押，HKDAP 已放款）
 * - whr_003 小家电仓单：质押审批中（待 SCF 后台「审批并放款」演示）
 * - whr_004 食品仓单：180 天到期未赎回 → 货权归汇银（含汇银自行销毁记录，SCF 处置演示）
 * - whr_005 纺织仓单：铸币申请已提交 → 待部署（配套中介后台铸币任务，演示 Starry 接单）
 * - whr_006 五金仓单：已交付且从未质押（演示发行方「按品类发起质押」——全部/部分质押入口）
 * - whr_007 服装辅料仓单：可代币化起点（未申请铸币，演示发行方发起全流程）
 */
function buildDemoSeedStates(): WarehouseTokenizationState[] {
  const now = new Date();
  const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000).toISOString();

  const receipt1 = getReceiptById('whr_001');
  const receipt2 = getReceiptById('whr_002');
  const receipt3 = getReceiptById('whr_003');
  const receipt4 = getReceiptById('whr_004');
  if (!receipt1 || !receipt2 || !receipt3 || !receipt4) return [];

  const itemsOf = (receipt: typeof receipt1): ItemSelection[] =>
    receipt.items.map((i) => ({
      itemName: i.itemName,
      spec: i.spec,
      expiryDate: i.expiryDate,
      quantity: i.quantity,
      unit: i.unit,
      unitValueShare: i.valueShare / i.quantity,
      valueShare: i.valueShare,
    }));

  const seed1PledgeItems = itemsOf(receipt1);
  const seed3PledgeItems = itemsOf(receipt3);
  const seed4PledgeItems = itemsOf(receipt4);
  const seed1RedeemItems: ItemSelection[] = [
    { ...seed1PledgeItems[0], quantity: 30, valueShare: Number((seed1PledgeItems[0].unitValueShare * 30).toFixed(4)) },
  ];
  const seed2PledgeItems = itemsOf(receipt2);

  const mkPledge = (id: string, receipt: typeof receipt1, opts: {
    approved: boolean; approvedAmount: number; released: number; startedDaysAgo: number; approvedDaysAgo?: number;
  }): PledgeRecord => ({
    id,
    receiptId: receipt.id,
    receiptNo: receipt.receiptNo,
    receiptName: receipt.name,
    tokenAmount: 1,
    valueShare: 100,
    pledgeRate: 70,
    approvedAmount: opts.approvedAmount,
    releasedHkdap: opts.released,
    approvalStatus: opts.approved ? 'approved' : 'pending',
    lockedItems: itemsOf(receipt),
    termDays: 180,
    startedAt: daysAgo(opts.startedDaysAgo),
    approvedAt: opts.approvedDaysAgo !== undefined ? daysAgo(opts.approvedDaysAgo) : undefined,
  });

  return [
    {
      receiptId: 'whr_001',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'partially_redeemed',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      mintDelivery: {
        contractAddress: '0x7f4A9c3dE5b21F8a6C0d94e2B3f5A8d1C6e7B9f3',
        chain: 'starrysea',
        mintTxHash: '0x9e2B5d7F1a4C8e3D6b0F2a5C9e7D1b4F8a3E6C9d',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(30),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: mkPledge('plg_seed_001', receipt1, { approved: true, approvedAmount: 25200, released: 25200, startedDaysAgo: 28, approvedDaysAgo: 27 }),
      pledgeHistory: [mkPledge('plg_seed_001', receipt1, { approved: true, approvedAmount: 25200, released: 25200, startedDaysAgo: 28, approvedDaysAgo: 27 })],
      redemptionHistory: [
        {
          id: 'rdm_seed_001',
          receiptId: 'whr_001',
          receiptNo: receipt1.receiptNo,
          receiptName: receipt1.name,
          redeemedTokenAmount: 0.4167,
          redeemedValueShare: 41.67,
          repaidAmount: 10500,
          instructionWarehouse: 'done',
          instructionPlatform: 'done',
          unlockedItems: seed1RedeemItems,
          redeemedAt: daysAgo(6),
        },
      ],
      burnHistory: [],
      lastUpdatedAt: daysAgo(6),
      lastUpdatedBy: '无锡仓商户',
    },
    {
      receiptId: 'whr_002',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'accruing',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      mintDelivery: {
        contractAddress: '0x3c8D2b1F6a4E9d7C5b0A8e2F1d4C7b9A6e3D0F5c',
        chain: 'starrysea',
        mintTxHash: '0x5a7C3e9B1d6F8a4E2c7B9d0A3f6C2e8B1d5A7f4E',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(20),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: mkPledge('plg_seed_002', receipt2, { approved: true, approvedAmount: 26600, released: 26600, startedDaysAgo: 18, approvedDaysAgo: 17 }),
      pledgeHistory: [mkPledge('plg_seed_002', receipt2, { approved: true, approvedAmount: 26600, released: 26600, startedDaysAgo: 18, approvedDaysAgo: 17 })],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(17),
      lastUpdatedBy: '汇银质押池风控岗',
    },
    {
      receiptId: 'whr_003',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'pledged',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      mintDelivery: {
        contractAddress: '0xb2E7a1C9d4F6b8A3e5D0c7F2a9B4e1D8c6A3f7E0',
        chain: 'starrysea',
        mintTxHash: '0x7d4E1b8C2a6F9d3E5c7B1a4D8e2F6b9C3d5A1f8E',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(4),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: mkPledge('plg_seed_003', receipt3, { approved: false, approvedAmount: 31500, released: 0, startedDaysAgo: 2 }),
      pledgeHistory: [mkPledge('plg_seed_003', receipt3, { approved: false, approvedAmount: 31500, released: 0, startedDaysAgo: 2 })],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(2),
      lastUpdatedBy: '无锡仓商户',
    },
    {
      receiptId: 'whr_004',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'redeemed',
      ownership: 'held_by_huiyin',
      issuerWalletAddress: '0x5tR2...K9m4',
      mintDelivery: {
        contractAddress: '0xe1D4a7B2c9F3e6A1d8C5b2F7a4E9d1C6b3A8f5E2',
        chain: 'starrysea',
        mintTxHash: '0x2b8E5d1A7c4F9e3B6d2A8f5C1e7B4d9A3f6C2e8B',
        mintedAmount: 1,
        deliveredWallet: '0x5tR2...K9m4',
        deliveredAt: daysAgo(210),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: mkPledge('plg_seed_004', receipt4, { approved: true, approvedAmount: 22400, released: 22400, startedDaysAgo: 200, approvedDaysAgo: 199 }),
      pledgeHistory: [mkPledge('plg_seed_004', receipt4, { approved: true, approvedAmount: 22400, released: 22400, startedDaysAgo: 200, approvedDaysAgo: 199 })],
      redemptionHistory: [],
      burnHistory: [
        {
          id: 'brn_seed_004',
          receiptId: 'whr_004',
          receiptNo: receipt4.receiptNo,
          receiptName: receipt4.name,
          burnedTokenAmount: 1,
          burnTxHash: '0x4f1A8d3E6b9C2a7F5d0E4c8B1a6F3d9C7e2B5a8D',
          burnedBy: 'huiyin',
          burnedAt: daysAgo(3),
        },
      ],
      lastUpdatedAt: daysAgo(3),
      lastUpdatedBy: '汇银质押池（到期处置）',
    },
    {
      receiptId: 'whr_005',
      alternativeListingStatus: 'pending_deployment',
      pledgeStatus: 'available',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      pledgeHistory: [],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(1),
      lastUpdatedBy: '无锡仓商户',
    },
    {
      receiptId: 'whr_006',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'available',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      mintDelivery: {
        contractAddress: '0xa9C3f6E1d8B4a7C2e5F9b1D4a8E6c3B0f7D2a5E8',
        chain: 'starrysea',
        mintTxHash: '0x8e1B4d7C2a5F9e3D6b1A8c4F7d2E5b9C3a6D1f8B',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(2),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledgeHistory: [],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(2),
      lastUpdatedBy: 'Starry 合约技术服务机构 · 孙工',
    },
  ];
}

export function getWarehouseTokenizationState(receiptId: string): WarehouseTokenizationState | null {
  return getWarehouseTokenizationStates().find((s) => s.receiptId === receiptId) || null;
}

/** 组合视图：仓单静态数据 + 动态状态（未提交过申请的仓单返回默认态） */
export function getReceiptWithState(
  receiptId: string,
): { receipt: WarehouseReceipt; state: WarehouseTokenizationState } | null {
  const receipt = getReceiptById(receiptId);
  if (!receipt) return null;
  const state = getWarehouseTokenizationState(receiptId) || defaultState(receipt);
  return { receipt, state };
}

export function getAllReceiptsWithState(): { receipt: WarehouseReceipt; state: WarehouseTokenizationState }[] {
  const all = WAREHOUSE_RECEIPTS.map((receipt) => ({
    receipt,
    state: getWarehouseTokenizationState(receipt.id) || defaultState(receipt),
  }));
  // 读取时同步仓单静态状态（种子数据/外部写入后保证徽章一致）
  all.forEach(({ receipt, state }) => applyReceiptStatus(receipt, state));
  return all;
}

/** 按双状态机推导仓单静态状态（供读取路径与操作路径共用） */
function applyReceiptStatus(receipt: WarehouseReceipt, state: WarehouseTokenizationState) {
  if (state.ownership === 'held_by_huiyin') {
    receipt.status = 'held_by_huiyin';
    return;
  }
  if (state.pledgeStatus === 'burned') {
    receipt.status = 'burned';
    return;
  }
  if (state.pledgeStatus === 'redeemed' || state.pledgeStatus === 'partially_redeemed' || state.pledgeStatus === 're_pledged') {
    receipt.status = 'redeemed';
    return;
  }
  if (state.pledgeStatus === 'pledged' || state.pledgeStatus === 'accruing') {
    receipt.status = 'pledged';
    return;
  }
  receipt.status = state.alternativeListingStatus as WarehouseReceiptStatus;
}

function saveStates(states: WarehouseTokenizationState[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(states));
  window.dispatchEvent(new CustomEvent(STATE_EVENT, { detail: { updatedAt: nowIso() } }));
}

export function upsertWarehouseTokenizationState(
  receiptId: string,
  patch: Partial<Omit<WarehouseTokenizationState, 'receiptId' | 'lastUpdatedAt'>>,
) {
  const receipt = getReceiptById(receiptId);
  if (!receipt) return null;
  const states = getWarehouseTokenizationStates();
  const index = states.findIndex((s) => s.receiptId === receiptId);
  const base = index >= 0 ? states[index] : defaultState(receipt);
  const next: WarehouseTokenizationState = {
    ...base,
    ...patch,
    receiptId,
    lastUpdatedAt: nowIso(),
    lastUpdatedBy: patch.lastUpdatedBy || base.lastUpdatedBy || '系统',
  };
  const nextStates = [...states];
  if (index >= 0) nextStates[index] = next;
  else nextStates.push(next);
  saveStates(nextStates);
  return next;
}

/* ============ 业务操作（状态机推进 + 记录追加） ============ */

/** 发行方提交铸币申请（选仓单 + 钱包地址；跳过券商复核与证监会审核） */
export function submitMintApplication(receiptId: string, walletAddress: string, operator = '无锡仓商户') {
  const next = upsertWarehouseTokenizationState(receiptId, {
    alternativeListingStatus: 'pending_deployment',
    issuerWalletAddress: walletAddress,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 合约技术服务机构完成部署（deploying） */
export function startContractDeployment(receiptId: string, operator = '合约技术服务机构') {
  const next = upsertWarehouseTokenizationState(receiptId, {
    alternativeListingStatus: 'deploying',
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 合约技术机构完成铸币并交付（填写交付表单后） */
export function completeMintDelivery(
  receiptId: string,
  delivery: Omit<MintTaskDelivery, 'deliveredAt' | 'deliveredBy'>,
  operator = '合约技术服务机构',
) {
  const next = upsertWarehouseTokenizationState(receiptId, {
    alternativeListingStatus: 'delivered_to_issuer',
    mintDelivery: { ...delivery, deliveredAt: nowIso(), deliveredBy: operator },
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * 发行方发起质押（按品类+数量选择 → 价值占比自动映射代币数量；进入质押池审批）。
 * @param selections 用户指定的品类及数量（含单件价值占比，由页面用 calcItemSelection 构造）
 */
export function submitPledge(
  receiptId: string,
  selections: ItemSelection[],
  operator = '无锡仓商户',
) {
  const config = getPledgePoolConfig();
  const receipt = getReceiptById(receiptId);
  if (!receipt) return null;
  const valueShare = selections.reduce((sum, s) => sum + s.valueShare, 0);
  const tokenAmount = valueShare / 100;
  const pledgeRate = config.pledgeRate;
  const approvedAmount = Math.round(receipt.totalValue * (valueShare / 100) * pledgeRate);
  const record: PledgeRecord = {
    id: `plg_${Date.now()}`,
    receiptId,
    receiptNo: receipt.receiptNo,
    receiptName: receipt.name,
    tokenAmount,
    valueShare,
    pledgeRate,
    approvedAmount,
    releasedHkdap: 0,
    approvalStatus: 'pending',
    lockedItems: selections,
    termDays: config.termDays,
    startedAt: nowIso(),
  };
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'pledged',
    pledge: record,
    pledgeHistory: [...(getWarehouseTokenizationState(receiptId)?.pledgeHistory || []), record],
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 质押池审批通过 + 按人工核定金额释放 HKDAP（进入计息） */
export function approvePledgeAndRelease(receiptId: string, releasedHkdap: number, operator = '汇银质押池') {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const pledge: PledgeRecord = {
    ...state.pledge,
    approvalStatus: 'approved',
    releasedHkdap,
    approvedAt: nowIso(),
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? pledge : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'accruing',
    pledge,
    pledgeHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * 发行方解质押（按品类+数量选择 → 价值占比自动映射代币数量；还款到账确认 → 双指令：仓库解锁 + 平台更新代币状态）。
 * 全部解押（占比 ≥ 100%）→ redeemed；部分解押 → partially_redeemed。
 */
export function redeemPledge(
  receiptId: string,
  selections: ItemSelection[],
  repaidAmount: number,
  operator = '无锡仓商户',
) {
  const receipt = getReceiptById(receiptId);
  const state = getWarehouseTokenizationState(receiptId);
  if (!receipt || !state) return null;
  const valueShare = selections.reduce((sum, s) => sum + s.valueShare, 0);
  const record: RedemptionRecord = {
    id: `rdm_${Date.now()}`,
    receiptId,
    receiptNo: receipt.receiptNo,
    receiptName: receipt.name,
    redeemedTokenAmount: valueShare / 100,
    redeemedValueShare: valueShare,
    repaidAmount,
    instructionWarehouse: 'done',
    instructionPlatform: 'done',
    unlockedItems: selections,
    redeemedAt: nowIso(),
  };
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: valueShare >= 99.99 ? 'redeemed' : 'partially_redeemed',
    redemptionHistory: [...state.redemptionHistory, record],
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * 发行方销毁代币（独立「代币销毁」页面；直接输入未质押的代币数量，签名即销毁——
 * 无需录入品类/效期/数量换算；所有未质押的代币均可销毁，无需审批，不触发仓库动作）。
 */
export function burnTokens(
  receiptId: string,
  burnAmount: number,
  burnTxHash: string,
  operator = '无锡仓商户',
) {
  const receipt = getReceiptById(receiptId);
  const state = getWarehouseTokenizationState(receiptId);
  if (!receipt || !state) return null;
  const record: BurnRecord = {
    id: `brn_${Date.now()}`,
    receiptId,
    receiptNo: receipt.receiptNo,
    receiptName: receipt.name,
    burnedTokenAmount: burnAmount,
    burnTxHash,
    burnedBy: 'issuer',
    burnedAt: nowIso(),
  };
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'burned',
    burnHistory: [...state.burnHistory, record],
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 180 天到期未赎回：货权/代币归汇银 → 汇银解押释放货权（销毁与否自定） */
export function maturedToHuiyin(receiptId: string, operator = '汇银质押池') {
  const next = upsertWarehouseTokenizationState(receiptId, {
    ownership: 'held_by_huiyin',
    pledgeStatus: 'redeemed',
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 汇银到期处置后自行销毁（整仓销毁：1 仓单 = 1 代币） */
export function huiyinBurnAfterMaturity(
  receiptId: string,
  burnTxHash: string,
  operator = '汇银质押池',
) {
  const receipt = getReceiptById(receiptId);
  const state = getWarehouseTokenizationState(receiptId);
  if (!receipt || !state) return null;
  const record: BurnRecord = {
    id: `brn_${Date.now()}`,
    receiptId,
    receiptNo: receipt.receiptNo,
    receiptName: receipt.name,
    burnedTokenAmount: 1,
    burnTxHash,
    burnedBy: 'huiyin',
    burnedAt: nowIso(),
  };
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'burned',
    burnHistory: [...state.burnHistory, record],
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 内部：同步仓单静态状态（页面直接读 WAREHOUSE_RECEIPTS 时保持一致） */
function syncReceiptStatus(receiptId: string) {
  const receipt = getReceiptById(receiptId);
  const state = getWarehouseTokenizationState(receiptId);
  if (!receipt || !state) return;
  applyReceiptStatus(receipt, state);
}

/* ============ 状态展示 ============ */

export const ALTERNATIVE_LISTING_LABELS: Record<AlternativeListingStatus, string> = {
  not_applied: '未申请',
  pending_deployment: '待部署',
  deploying: '部署中（不锁仓）',
  minted: '已铸币',
  delivered_to_issuer: '代币已交付发行方',
  mint_failed: '铸币失败（任务关闭，仓单随时可用）',
};

export const PLEDGE_STATUS_LABELS: Record<PledgeStatus, string> = {
  available: '可质押',
  pledged: '质押中 · 审批中',
  accruing: '计息中',
  redeemed: '已解质押（赎回）',
  partially_redeemed: '部分解质押',
  burned: '已销毁',
  re_pledged: '已再次质押',
};

/** 跨门户状态徽章（综合两轴） */
export function getWarehouseBadgeLabel(state: WarehouseTokenizationState): string {
  if (state.ownership === 'held_by_huiyin') return '到期未赎回 · 货权归汇银';
  if (state.pledgeStatus === 'burned') return '已销毁';
  if (state.pledgeStatus === 'redeemed' || state.pledgeStatus === 'partially_redeemed') {
    return state.pledgeStatus === 'redeemed' ? '已解质押（赎回）' : '部分解质押';
  }
  if (state.pledgeStatus === 'accruing') return '质押计息中';
  if (state.pledgeStatus === 'pledged') return '质押审批中';
  return ALTERNATIVE_LISTING_LABELS[state.alternativeListingStatus];
}

/** 跨门户联动信号 hook（监听自定义事件 + 原生 storage 跨标签页） */
export function useWarehouseTokenizationSignal() {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const handleSignal = () => setVersion((prev) => prev + 1);
    window.addEventListener(STATE_EVENT, handleSignal);
    window.addEventListener('storage', handleSignal);
    return () => {
      window.removeEventListener(STATE_EVENT, handleSignal);
      window.removeEventListener('storage', handleSignal);
    };
  }, []);
  return version;
}

/** 重置演示数据 */
export function resetWarehouseTokenization() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
  WAREHOUSE_RECEIPTS.forEach((r) => { r.status = 'available'; });
  window.dispatchEvent(new CustomEvent(STATE_EVENT, { detail: { updatedAt: nowIso() } }));
}
