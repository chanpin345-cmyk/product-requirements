'use client';

/**
 * 转账链上进度（V9.24）
 *
 * 转账不是即时完成的：凭据校验通过、钱包签名并提交后，交易先进入「已签名 → 已广播 →
 * 打包出块 → 确认中 → 成功」的链上流程。本模块把每一笔已提交的转账落一条 pending 记录，
 * 供独立转账详情页 /transfer/[id] 按「提交时刻 + 相对时间轴」推导当前进度——
 * 因此刷新页面、换门户打开、甚至重进链接，进度都继续向前推进而不是从头再来。
 *
 * 依赖约束：本文件不 import warehouse-tokenization（与 mpc-wallet 同侧），
 * 仓单信息由调用方在提交转账时就地组装后写入记录。
 */

/** 转账业务类型（决定详情页文案与仓单展示口径） */
export type TransferBizType =
  | 'wallet_transfer'      // 钱包内主动转账
  | 'pledge_release'       // 金融机构 USDC 放款
  | 'redemption_repay'     // 商户解押还款（本息 USDC）
  | 'token_transfer_in'    // 仓单数字化凭证转币入池（商户确认质押 · 托管系统执行）
  | 'receipt_mint'         // 复核通过派发铸造任务 · 仓单数字化凭证铸造进度单
  | 'debt_cert_mint';      // 债权收益权数字凭证铸造进度单（进金融机构托管）

export const TRANSFER_BIZ_LABELS: Record<TransferBizType, string> = {
  wallet_transfer: '钱包转账',
  pledge_release: '质押放款',
  redemption_repay: '解押还款',
  token_transfer_in: '数字化凭证入池',
  receipt_mint: '仓单凭证铸造',
  debt_cert_mint: '债权凭证铸造',
};

/** 转账关联的仓单快照（提交时刻从状态机取，详情页不再回读，避免业务态推进后信息漂移） */
export interface TransferWarehouseSnapshot {
  receiptNo: string;
  receiptName?: string;
  ownerCompany?: string;
  /** 仓库 / 质押池 */
  location?: string;
  /** 涉及数字凭证数量（个） */
  tokenAmount?: number;
  /** 仓单价值占比（%） */
  valueShare?: number;
  tokenSymbol?: string;
  /** 提交时刻的仓单质押状态（中文标签） */
  pledgeStatusLabel?: string;
  /** 借款要素（放款 / 还款场景） */
  loanNo?: string;
  contractNo?: string;
  approvedAmount?: number;
  annualRate?: number;
  loanTermDays?: number;
  latestRepayDate?: string;
  /** 商品明细（锁仓 / 解锁品类） */
  items?: TransferWarehouseItem[];
}

export interface TransferWarehouseItem {
  itemName: string;
  batchNo?: string;
  quantity: number;
  unit: string;
  expiryDate?: string;
  unitPrice?: number;
}

/** 一笔已提交转账的链下 + 链上要素 */
export interface PendingTransfer {
  id: string;
  /** 提交（签名完成）时刻 ISO——进度时间轴的零点 */
  createdAt: string;
  /** 钱包转账记录 id（可回链钱包「记录」Tab） */
  walletRecordId?: string;
  txHash: string;
  fromAddress: string;
  fromLabel: string;
  toAddress: string;
  toLabel: string;
  symbol: string;
  amount: number;
  gasFee: number;
  gasSponsor: 'self' | 'sponsored';
  /** V9.112 平台服务费（独立名目，与 gas 费分列；undefined=该笔无服务费） */
  serviceFee?: number;
  serviceFeeNote?: string;
  /** V9.112 账户管理费（年度扣收，随转账扣；undefined=未扣） */
  accountFee?: number;
  /** 链 id（eth / base / …），展示走 getWalletChain */
  chainId: string;
  contractAddress?: string;
  note?: string;
  bizType: TransferBizType;
  /** 详情页副标题（如「质押放款 · WHX-WHR-2026-001」） */
  bizLabel: string;
  warehouse?: TransferWarehouseSnapshot;
  /** 链上完成后的业务后续（如「待金融机构人工确认回款」） */
  followUp?: string;
  /** 返回入口 */
  backHref: string;
  backLabel: string;
}

const STORAGE_KEY = 'starrysea_pending_transfers';
const MAX_RECORDS = 30;

/**
 * 链上进度时间轴（相对提交时刻的毫秒偏移）。
 * 演示口径压缩到约 20 秒走完 6 个确认，既体现「转账非即时完成」，又不阻塞演示节奏。
 */
const T_SIGNED = 0;
const T_BROADCAST = 1_200;
const T_POOL = 2_600;
const T_MINED = 4_200;
const T_FIRST_CONFIRM = 5_600;
const CONFIRM_INTERVAL = 2_200;
export const REQUIRED_CONFIRMATIONS = 6;
const T_SUCCESS = T_FIRST_CONFIRM + CONFIRM_INTERVAL * (REQUIRED_CONFIRMATIONS - 1);

export type TransferStageKey = 'signed' | 'broadcast' | 'pool' | 'mined' | 'confirming' | 'success';

export interface TransferStage {
  key: TransferStageKey;
  label: string;
  desc: string;
  at: string;
  done: boolean;
  active: boolean;
}

export interface TransferProgress {
  /** 是否已上链成功（确认数达标） */
  success: boolean;
  /** 当前所处阶段 */
  stageKey: TransferStageKey;
  stageLabel: string;
  /** 0–100 进度百分比 */
  percent: number;
  /** 已获确认数 */
  confirmations: number;
  requiredConfirmations: number;
  /** 出块后才有 */
  mined: boolean;
  blockNumber: number;
  blockTimestamp: string;
  /** 距出块的预估等待（毫秒，未出块时展示） */
  etaMs: number;
  /** 交易所在节点广播列表（广播阶段起展示） */
  nodes: Array<{ name: string; at: string; ok: boolean }>;
  gasLimit: number;
  gasUsed: number;
  /** Gwei */
  effectiveGasPrice: number;
  /** 累计 gas 费用（数字凭证计价） */
  cumulativeGasCost: number;
  nonce: number;
  stages: TransferStage[];
}

/** 由 txHash 稳定推导链上派生值（同一笔交易刷新后区块高度、gas 用量保持一致） */
function hashToNumber(hash: string, salt: number, mod: number): number {
  let acc = salt;
  for (let i = 2; i < hash.length; i += 1) {
    acc = (acc * 31 + hash.charCodeAt(i)) % 2_147_483_647;
  }
  return (acc % mod) + 1;
}

/** 落一条 pending 转账记录（各转账入口在钱包扣款成功后调用） */
export function recordPendingTransfer(input: Omit<PendingTransfer, 'id' | 'createdAt'>): PendingTransfer {
  const pending: PendingTransfer = {
    ...input,
    id: `pt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };
  const list = readAll();
  list.unshift(pending);
  writeAll(list.slice(0, MAX_RECORDS));
  return pending;
}

export function getPendingTransfer(id: string): PendingTransfer | null {
  return readAll().find((p) => p.id === id) || null;
}

export function listPendingTransfers(): PendingTransfer[] {
  return readAll();
}

/** 转账详情页跳转地址 */
export function transferDetailHref(id: string): string {
  return `/transfer/${id}`;
}

function readAll(): PendingTransfer[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PendingTransfer[];
    return Array.isArray(parsed) ? parsed.filter((p) => p && p.id && p.txHash) : [];
  } catch {
    return [];
  }
}

function writeAll(list: PendingTransfer[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // 存储不可用（隐私模式 / 配额）时静默降级：详情页读不到记录会展示「记录已过期」
  }
}

/**
 * 按「提交时刻 + 当前时刻」推导链上进度。
 * nowMs 可注入（便于测试与演示快进）。
 * 入参取 PendingTransfer 的最小子集——钱包历史记录（WalletTransferRecord）也能以
 * 自身 at/txHash/gasFee 直接复用同一时间轴推导（过去的记录自然落在「链上成功」）。
 */
export interface TransferProgressInput {
  createdAt: string;
  txHash: string;
  gasFee: number;
  gasSponsor: 'self' | 'sponsored';
}

export function computeTransferProgress(pending: TransferProgressInput, nowMs = Date.now()): TransferProgress {
  const startedAt = new Date(pending.createdAt).getTime();
  const elapsed = Math.max(0, nowMs - startedAt);

  const blockNumber = hashToNumber(pending.txHash, 7, 900_000) + 19_000_000;
  const gasLimit = hashToNumber(pending.txHash, 13, 20_000) + 21_000;
  const gasUsed = Math.round(gasLimit * (0.62 + (hashToNumber(pending.txHash, 29, 1_000) / 10_000)));
  const effectiveGasPrice = Number((pending.gasFee > 0 ? (pending.gasFee / gasUsed) * 1e9 : 18.4).toFixed(2));
  const nonce = hashToNumber(pending.txHash, 41, 4_000);
  const mined = elapsed >= T_MINED;
  const confirmations = elapsed < T_FIRST_CONFIRM
    ? 0
    : Math.min(REQUIRED_CONFIRMATIONS, 1 + Math.floor((elapsed - T_FIRST_CONFIRM) / CONFIRM_INTERVAL));
  const success = elapsed >= T_SUCCESS;

  const stageDefs: Array<{ key: TransferStageKey; label: string; desc: string; at: number }> = [
    { key: 'signed', label: '已签名', desc: 'MPC 多方计算签名完成，交易已在本地构造', at: T_SIGNED },
    { key: 'broadcast', label: '已广播', desc: '交易已广播至区块链节点网络', at: T_BROADCAST },
    { key: 'pool', label: '进入内存池', desc: '节点已接收，等待打包器选取交易', at: T_POOL },
    { key: 'mined', label: '打包出块', desc: '交易已被出块节点打包进区块', at: T_MINED },
    { key: 'confirming', label: '确认中', desc: `区块确认累积中（共需 ${REQUIRED_CONFIRMATIONS} 个确认）`, at: T_FIRST_CONFIRM },
    { key: 'success', label: '链上成功', desc: '确认数达标，转账已最终生效', at: T_SUCCESS },
  ];

  const stages: TransferStage[] = stageDefs.map((d, idx) => {
    const done = elapsed >= d.at;
    const nextAt = stageDefs[idx + 1]?.at;
    const active = done && (nextAt === undefined || elapsed < nextAt);
    return {
      key: d.key,
      label: d.label,
      desc: d.desc,
      at: new Date(startedAt + d.at).toISOString(),
      done,
      active,
    };
  });

  const currentStage = [...stages].reverse().find((s) => s.done) || stages[0];
  const percent = Math.min(100, Math.round((elapsed / T_SUCCESS) * 100));

  const nodeDefs = ['StarrySea 全节点 · 华东', 'StarrySea 全节点 · 新加坡', '公共 RPC 网关 · 法兰克福'];
  const nodes = elapsed < T_BROADCAST
    ? []
    : nodeDefs.map((name, i) => ({
        name,
        at: new Date(startedAt + T_BROADCAST + i * 260).toISOString(),
        ok: elapsed >= T_BROADCAST + i * 260,
      }));

  return {
    success,
    stageKey: currentStage.key,
    stageLabel: currentStage.label,
    percent,
    confirmations,
    requiredConfirmations: REQUIRED_CONFIRMATIONS,
    mined,
    blockNumber,
    blockTimestamp: new Date(startedAt + T_MINED).toISOString(),
    etaMs: mined ? 0 : Math.max(0, T_MINED - elapsed),
    nodes,
    gasLimit,
    gasUsed,
    effectiveGasPrice,
    cumulativeGasCost: Number(((gasUsed * effectiveGasPrice) / 1e9).toFixed(8)),
    nonce,
    stages,
  };
}

/** 演示快进：把提交时刻提前，直接看到后续阶段（详情页「跳过等待」入口） */
export function fastForwardTransfer(id: string): PendingTransfer | null {
  const list = readAll();
  const target = list.find((p) => p.id === id);
  if (!target) return null;
  target.createdAt = new Date(Date.now() - T_SUCCESS - 1_000).toISOString();
  writeAll(list);
  return target;
}
