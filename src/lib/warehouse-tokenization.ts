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
 * ② pledgeStatus（质押链）：available → pledged → **approved（已审批·待代币入池）→ transferred（代币已入池·待放款）** → accruing（已放款·计息） → redeemed/partially_redeemed → burned/re_pledged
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
  | 'approved'
  | 'transferred'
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
  /** 代币符号（中介铸币时录入，如 WHR001，用于全站代币展示） */
  tokenSymbol: string;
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
  /** 报关单价（元） */
  unitPrice: number;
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
  /** 质押核定金额（人工定价；审批通过前为 0） */
  approvedAmount: number;
  /** 系统核定参考金额（提交时按仓单价值×占比×质押率计算，仅作审批预填参考，不冒充人工核定结果） */
  referenceAmount?: number;
  /** 已释放 HKDAP */
  releasedHkdap: number;
  /** 质押审批状态（仅质押需审批）：pending=待审批；approved=通过；rejected=驳回（可修改重新提交）；cancelled=发行方撤销 */
  approvalStatus: 'pending' | 'approved' | 'rejected' | 'cancelled';
  /** 锁仓明细快照（品类+数量+价值占比——锁仓仅发生在质押期间） */
  lockedItems: ItemSelection[];
  /** 质押期限（天） */
  termDays: number;
  startedAt: string;
  approvedAt?: string;
  /** 驳回理由 / 驳回时间（汇银驳回） */
  rejectReason?: string;
  rejectedAt?: string;
  /** 撤销时间（发行方在待审批阶段撤销） */
  cancelledAt?: string;
  /** 合同编号（汇银审批时录入） */
  contractNo?: string;
  /** 合同文件（汇银审批时上传，模拟；dataUrl 用于预览） */
  contractFile?: { name: string; size?: number; dataUrl?: string };
  /** 代币已签名转账入汇银质押池的时间 */
  tokenTransferredAt?: string;
  /** 转账入池 txHash（钱包签名模拟） */
  transferTxHash?: string;
  /** 签名钱包（插件钱包/WalletConnect 选择） */
  transferSignerWallet?: string;
  /** 放款完成时间（代币入池后汇银放款） */
  releasedAt?: string;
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
  /** 已还款凭证（用户申请时上传，模拟；dataUrl 用于预览） */
  repaymentProof?: { name: string; size?: number; dataUrl?: string };
  /** 解质押审核状态：pending=提交后待汇银审核；approved=汇银审核通过已执行；rejected=汇银驳回；cancelled=发行方撤销 */
  approvalStatus: 'pending' | 'approved' | 'rejected' | 'cancelled';
  /** 审核通过时间 */
  approvedAt?: string;
  /** 驳回理由 / 驳回时间（汇银驳回） */
  rejectReason?: string;
  rejectedAt?: string;
  /** 撤销时间（发行方撤销申请） */
  cancelledAt?: string;
  /** 双指令执行状态（审核通过后执行）：① 仓库解锁（同步通知仓库系统解锁商品） + ② 质押池合约返还 RWA 代币到用户钱包（平台更新代币状态）；failed=跨系统异步执行失败，可重试 */
  instructionWarehouse: 'pending' | 'done' | 'failed';
  instructionPlatform: 'pending' | 'done' | 'failed';
  /** 解锁明细（品类+数量+价值占比） */
  unlockedItems: ItemSelection[];
  /** 提交解质押申请的时间 */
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
  /** 汇银是否已解质押解锁仓库（货权归汇银后，质押锁仓需汇银解质押释放，方可提货/销毁） */
  heldPledgeReleased?: boolean;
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
  const receipt6 = getReceiptById('whr_006');
  const receipt8 = getReceiptById('whr_008');
  const receipt9 = getReceiptById('whr_009');
  const receipt10 = getReceiptById('whr_010');
  const receipt11 = getReceiptById('whr_011');
  const receipt12 = getReceiptById('whr_012');
  const receipt13 = getReceiptById('whr_013');
  const receipt14 = getReceiptById('whr_014');
  const receipt15 = getReceiptById('whr_015');
  const receipt16 = getReceiptById('whr_016');
  const receipt17 = getReceiptById('whr_017');
  const receipt18 = getReceiptById('whr_018');
  const receipt19 = getReceiptById('whr_019');
  const receipt20 = getReceiptById('whr_020');
  const receipt21 = getReceiptById('whr_021');
  if (!receipt1 || !receipt2 || !receipt3 || !receipt4 || !receipt6 || !receipt8 || !receipt9
    || !receipt10 || !receipt11 || !receipt12 || !receipt13 || !receipt14 || !receipt15 || !receipt16 || !receipt17
    || !receipt18 || !receipt19 || !receipt20 || !receipt21) return [];

  const itemsOf = (receipt: typeof receipt1): ItemSelection[] =>
    receipt.items.map((i) => ({
      itemName: i.itemName,
      spec: i.spec,
      expiryDate: i.expiryDate,
      quantity: i.quantity,
      unit: i.unit,
      unitPrice: i.unitPrice,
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
    approvedAmount: opts.approved ? opts.approvedAmount : 0,
    referenceAmount: opts.approvedAmount,
    releasedHkdap: opts.released,
    approvalStatus: opts.approved ? 'approved' : 'pending',
    lockedItems: itemsOf(receipt),
    termDays: 180,
    startedAt: daysAgo(opts.startedDaysAgo),
    approvedAt: opts.approvedDaysAgo !== undefined ? daysAgo(opts.approvedDaysAgo) : undefined,
  });

  /** 演示新质押流程两条中间态记录：已审批·待代币入池（whr_008） / 代币已入池·待放款（whr_009） */
  const seed8Pledge: PledgeRecord = {
    id: 'plg_seed_008',
    receiptId: 'whr_008',
    receiptNo: 'WHX-WHR-2026-008',
    receiptName: '家纺床品仓单',
    tokenAmount: 1,
    valueShare: 100,
    pledgeRate: 70,
    approvedAmount: 70000,
    referenceAmount: 70000,
    releasedHkdap: 0,
    approvalStatus: 'approved',
    lockedItems: itemsOf(receipt8),
    termDays: 180,
    startedAt: daysAgo(3),
    approvedAt: daysAgo(1),
    contractNo: 'HY-PL-2026-0088',
    contractFile: { name: '汇银质押合同_家纺床品仓单.pdf', size: 1284000 },
  };
  const seed9Pledge: PledgeRecord = {
    id: 'plg_seed_009',
    receiptId: 'whr_009',
    receiptNo: 'WHX-WHR-2026-009',
    receiptName: '电子数码仓单',
    tokenAmount: 1,
    valueShare: 100,
    pledgeRate: 70,
    approvedAmount: 95200,
    referenceAmount: 95200,
    releasedHkdap: 0,
    approvalStatus: 'approved',
    lockedItems: itemsOf(receipt9),
    termDays: 180,
    startedAt: daysAgo(4),
    approvedAt: daysAgo(3),
    contractNo: 'HY-PL-2026-0089',
    contractFile: { name: '汇银质押合同_电子数码仓单.pdf', size: 1423000 },
    tokenTransferredAt: daysAgo(1),
    transferTxHash: '0x3f9a2e6b8c1d45a7f0e2b9c3d4a5f6e7b8c9d1a2f',
    transferSignerWallet: 'MetaMask · 0x9Wx4...F3b2',
  };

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
        tokenSymbol: 'WHR001',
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
          id: 'rdm_seed_001c',
          receiptId: 'whr_001',
          receiptNo: receipt1.receiptNo,
          receiptName: receipt1.name,
          redeemedTokenAmount: 0.4167,
          redeemedValueShare: 41.67,
          repaidAmount: 10500,
          approvalStatus: 'cancelled',
          cancelledAt: daysAgo(8),
          instructionWarehouse: 'pending',
          instructionPlatform: 'pending',
          unlockedItems: seed1RedeemItems,
          redeemedAt: daysAgo(9),
        },
        {
          id: 'rdm_seed_001',
          receiptId: 'whr_001',
          receiptNo: receipt1.receiptNo,
          receiptName: receipt1.name,
          redeemedTokenAmount: 0.4167,
          redeemedValueShare: 41.67,
          repaidAmount: 10500,
          approvalStatus: 'approved',
          approvedAt: daysAgo(5),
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
        tokenSymbol: 'WHR002',
        mintTxHash: '0x5a7C3e9B1d6F8a4E2c7B9d0A3f6C2e8B1d5A7f4E',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(20),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: mkPledge('plg_seed_002', receipt2, { approved: true, approvedAmount: 26600, released: 26600, startedDaysAgo: 18, approvedDaysAgo: 17 }),
      pledgeHistory: [
        { ...mkPledge('plg_seed_002r', receipt2, { approved: false, approvedAmount: 26600, released: 0, startedDaysAgo: 20 }), approvalStatus: 'rejected', rejectReason: '质押率 70% 偏高，需补充担保品后重新提交', rejectedAt: daysAgo(19) },
        mkPledge('plg_seed_002', receipt2, { approved: true, approvedAmount: 26600, released: 26600, startedDaysAgo: 18, approvedDaysAgo: 17 }),
      ],
      redemptionHistory: [
        {
          id: 'rdm_seed_002r',
          receiptId: 'whr_002',
          receiptNo: receipt2.receiptNo,
          receiptName: receipt2.name,
          redeemedTokenAmount: 0.5263,
          redeemedValueShare: 52.63,
          repaidAmount: 14000,
          repaymentProof: { name: '还款凭证_日用百货仓单.pdf', size: 986000 },
          approvalStatus: 'rejected',
          rejectReason: '还款凭证金额与到账记录不符，请核实后重新提交',
          rejectedAt: daysAgo(5),
          instructionWarehouse: 'pending',
          instructionPlatform: 'pending',
          unlockedItems: [seed2PledgeItems[0]],
          redeemedAt: daysAgo(6),
        },
        {
          id: 'rdm_seed_002',
          receiptId: 'whr_002',
          receiptNo: receipt2.receiptNo,
          receiptName: receipt2.name,
          redeemedTokenAmount: 0.5263,
          redeemedValueShare: 52.63,
          repaidAmount: 14000,
          repaymentProof: { name: '还款凭证_日用百货仓单.pdf', size: 986000 },
          approvalStatus: 'pending',
          instructionWarehouse: 'pending',
          instructionPlatform: 'pending',
          unlockedItems: [seed2PledgeItems[0]],
          redeemedAt: daysAgo(1),
        },
      ],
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
        tokenSymbol: 'WHR003',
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
        tokenSymbol: 'WHR004',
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
        tokenSymbol: 'WHR006',
        mintTxHash: '0x8e1B4d7C2a5F9e3D6b1A8c4F7d2E5b9C3a6D1f8B',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(2),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledgeHistory: [
        { ...mkPledge('plg_seed_006c', receipt6, { approved: false, approvedAmount: 10500, released: 0, startedDaysAgo: 7 }), approvalStatus: 'cancelled', cancelledAt: daysAgo(5) },
      ],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(2),
      lastUpdatedBy: 'Starry 合约技术服务机构 · 孙工',
    },
    {
      receiptId: 'whr_008',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'approved',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      mintDelivery: {
        contractAddress: '0xd4F9a2C7e1B8f5D6c3A0e9b2F7d5C8a1B4e6F0d3c',
        chain: 'starrysea',
        tokenSymbol: 'WHR008',
        mintTxHash: '0x2b8D5f9C4a7E1d6B3f0A8c5E2d9B7a4F1c6D8e0',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(4),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: seed8Pledge,
      pledgeHistory: [seed8Pledge],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(1),
      lastUpdatedBy: '汇银质押池风控岗',
    },
    {
      receiptId: 'whr_009',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'transferred',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      mintDelivery: {
        contractAddress: '0xf2A7d9C4b6E1a8F3c5B0d7E2a9F4c6B1d8E3a0C5f',
        chain: 'starrysea',
        tokenSymbol: 'WHR009',
        mintTxHash: '0x6c1E9b4D7a2F8c5B0e3A6d9C2f5E8b1A4c7D0f3a',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(5),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: seed9Pledge,
      pledgeHistory: [seed9Pledge],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(1),
      lastUpdatedBy: '无锡仓商户',
    },
    {
      receiptId: 'whr_010',
      alternativeListingStatus: 'deploying',
      pledgeStatus: 'available',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      pledgeHistory: [],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(1),
      lastUpdatedBy: 'Starry 合约技术服务机构 · 孙工',
    },
    {
      receiptId: 'whr_011',
      alternativeListingStatus: 'minted',
      pledgeStatus: 'available',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      pledgeHistory: [],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(3),
      lastUpdatedBy: 'Starry 合约技术服务机构 · 孙工',
    },
    {
      receiptId: 'whr_012',
      alternativeListingStatus: 'mint_failed',
      pledgeStatus: 'available',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      pledgeHistory: [],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(1),
      lastUpdatedBy: '合约技术服务机构（铸币失败）',
    },
    {
      receiptId: 'whr_013',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'redeemed',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      mintDelivery: {
        contractAddress: '0x4aB6C8d1e2F9a3b7C5d0E8f1A4c7B2e9D3f6A5c1',
        chain: 'starrysea',
        tokenSymbol: 'WHR013',
        mintTxHash: '0x9d1F3c6A8b4E2d7C5a9B1f8e3D6c4A2b7F9e1D0',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(30),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: mkPledge('plg_seed_013', receipt13, { approved: true, approvedAmount: 28000, released: 28000, startedDaysAgo: 25, approvedDaysAgo: 24 }),
      pledgeHistory: [mkPledge('plg_seed_013', receipt13, { approved: true, approvedAmount: 28000, released: 28000, startedDaysAgo: 25, approvedDaysAgo: 24 })],
      redemptionHistory: [
        {
          id: 'rdm_seed_013',
          receiptId: 'whr_013',
          receiptNo: receipt13.receiptNo,
          receiptName: receipt13.name,
          redeemedTokenAmount: 1,
          redeemedValueShare: 100,
          repaidAmount: 28000,
          repaymentProof: { name: '还款凭证_文具办公仓单.pdf', size: 1024000 },
          approvalStatus: 'approved',
          approvedAt: daysAgo(2),
          instructionWarehouse: 'done',
          instructionPlatform: 'done',
          unlockedItems: itemsOf(receipt13),
          redeemedAt: daysAgo(3),
        },
      ],
      burnHistory: [],
      lastUpdatedAt: daysAgo(2),
      lastUpdatedBy: '无锡仓商户',
    },
    {
      receiptId: 'whr_014',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'burned',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      mintDelivery: {
        contractAddress: '0xc7E3a1B5f9D4e8A2c6Fb1d9C4e7A3f6B2d1E8c5A',
        chain: 'starrysea',
        tokenSymbol: 'WHR014',
        mintTxHash: '0x6a2E8c4B7d1F9a3D5b0C8e2A4f6d9B1c7E3a5F0',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(14),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledgeHistory: [],
      redemptionHistory: [],
      burnHistory: [
        {
          id: 'burn_seed_014',
          receiptId: 'whr_014',
          receiptNo: receipt14.receiptNo,
          receiptName: receipt14.name,
          burnedTokenAmount: 1,
          burnTxHash: '0x5f2d8a1c4b7e9f3a6c0d8b2e5f7a1c4d8b3e6f2',
          burnedBy: 'issuer',
          burnedAt: daysAgo(4),
        },
      ],
      lastUpdatedAt: daysAgo(4),
      lastUpdatedBy: '无锡仓商户',
    },
    {
      receiptId: 'whr_015',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 're_pledged',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      mintDelivery: {
        contractAddress: '0x2d8F6c1A4e7B9d3C5f0A2b8E6c1F4a9D7b3C5e8',
        chain: 'starrysea',
        tokenSymbol: 'WHR015',
        mintTxHash: '0x8c4A2f7B1e6D9a3C5b0E8f4d7A2c9B6e3F1d8a5',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(45),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: mkPledge('plg_seed_015b', receipt15, { approved: true, approvedAmount: 35000, released: 35000, startedDaysAgo: 10, approvedDaysAgo: 9 }),
      pledgeHistory: [
        mkPledge('plg_seed_015a', receipt15, { approved: true, approvedAmount: 35000, released: 35000, startedDaysAgo: 40, approvedDaysAgo: 39 }),
        mkPledge('plg_seed_015b', receipt15, { approved: true, approvedAmount: 35000, released: 35000, startedDaysAgo: 10, approvedDaysAgo: 9 }),
      ],
      redemptionHistory: [
        {
          id: 'rdm_seed_015',
          receiptId: 'whr_015',
          receiptNo: receipt15.receiptNo,
          receiptName: receipt15.name,
          redeemedTokenAmount: 1,
          redeemedValueShare: 100,
          repaidAmount: 35000,
          approvalStatus: 'approved',
          approvedAt: daysAgo(12),
          instructionWarehouse: 'done',
          instructionPlatform: 'done',
          unlockedItems: itemsOf(receipt15),
          redeemedAt: daysAgo(13),
        },
      ],
      burnHistory: [],
      lastUpdatedAt: daysAgo(9),
      lastUpdatedBy: '无锡仓商户',
    },
    {
      receiptId: 'whr_016',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'pledged',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      mintDelivery: {
        contractAddress: '0x9c5E2b7A4f1D8a6C3b0F9e2A5d7B4c1E8a3F6d0C',
        chain: 'starrysea',
        tokenSymbol: 'WHR016',
        mintTxHash: '0x4e7C1a9F2b6D8c3A5e0B7f4d9A2c6E1b8F3a5D0c',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(5),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: {
        ...mkPledge('plg_seed_016', receipt16, { approved: false, approvedAmount: 35000, released: 0, startedDaysAgo: 3 }),
        approvalStatus: 'rejected',
        rejectReason: '质押率 70% 偏高，需补充担保品后重新提交',
        rejectedAt: daysAgo(1),
      },
      pledgeHistory: [
        {
          ...mkPledge('plg_seed_016', receipt16, { approved: false, approvedAmount: 35000, released: 0, startedDaysAgo: 3 }),
          approvalStatus: 'rejected',
          rejectReason: '质押率 70% 偏高，需补充担保品后重新提交',
          rejectedAt: daysAgo(1),
        },
      ],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(1),
      lastUpdatedBy: '汇银质押池风控岗',
    },
    {
      receiptId: 'whr_017',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'accruing',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      mintDelivery: {
        contractAddress: '0x3aB7d9E2f1C6b8A4e5D0c3F7a2B9e4C1d8F6a3B0',
        chain: 'starrysea',
        tokenSymbol: 'WHR017',
        mintTxHash: '0x7c2A9e5D1b8F4a6C3e0B7d2A5f9c6E1b8D4a3F7c',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(26),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: mkPledge('plg_seed_017', receipt17, { approved: true, approvedAmount: 56280, released: 56280, startedDaysAgo: 25, approvedDaysAgo: 23 }),
      pledgeHistory: [mkPledge('plg_seed_017', receipt17, { approved: true, approvedAmount: 56280, released: 56280, startedDaysAgo: 25, approvedDaysAgo: 23 })],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(23),
      lastUpdatedBy: '汇银质押池风控岗',
    },
    {
      receiptId: 'whr_018',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'redeemed',
      ownership: 'held_by_huiyin',
      heldPledgeReleased: true,
      issuerWalletAddress: '0x5tR2...K9m4',
      mintDelivery: {
        contractAddress: '0x8c1F4b7A2e6D9a3C5b0E8f1d4A7c2B9e6F3a8D0c',
        chain: 'starrysea',
        tokenSymbol: 'WHR018',
        mintTxHash: '0x3a9C6e1B8d4F7a2C5b0E9f3A6d8C1b4E7a2F5d9B',
        mintedAmount: 1,
        deliveredWallet: '0x5tR2...K9m4',
        deliveredAt: daysAgo(210),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: mkPledge('plg_seed_018', receipt18, { approved: true, approvedAmount: 21840, released: 21840, startedDaysAgo: 205, approvedDaysAgo: 204 }),
      pledgeHistory: [mkPledge('plg_seed_018', receipt18, { approved: true, approvedAmount: 21840, released: 21840, startedDaysAgo: 205, approvedDaysAgo: 204 })],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(3),
      lastUpdatedBy: '汇银质押池（解锁仓库）',
    },
    {
      receiptId: 'whr_019',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'burned',
      ownership: 'held_by_huiyin',
      heldPledgeReleased: true,
      issuerWalletAddress: '0x5tR2...K9m4',
      mintDelivery: {
        contractAddress: '0x2e6A9d3B8c5F1a7D4b0E9c2A5f7d1B4e8C3a6F0d',
        chain: 'starrysea',
        tokenSymbol: 'WHR019',
        mintTxHash: '0x7b1D6e3A9c4F8a2B5d0E7c3A6f9C2b1E4d7A8c5B',
        mintedAmount: 1,
        deliveredWallet: '0x5tR2...K9m4',
        deliveredAt: daysAgo(215),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledgeHistory: [mkPledge('plg_seed_019', receipt19, { approved: true, approvedAmount: 8400, released: 8400, startedDaysAgo: 210, approvedDaysAgo: 209 })],
      redemptionHistory: [],
      burnHistory: [
        {
          id: 'burn_seed_019',
          receiptId: 'whr_019',
          receiptNo: receipt19.receiptNo,
          receiptName: receipt19.name,
          burnedTokenAmount: 1,
          burnTxHash: '0x6b3e8d2a5f1c9a4b7e0d6c3f8a2b5e1d4c7a9f3b',
          burnedBy: 'huiyin',
          burnedAt: daysAgo(2),
        },
      ],
      lastUpdatedAt: daysAgo(2),
      lastUpdatedBy: '汇银质押池（到期处置）',
    },
    {
      receiptId: 'whr_020',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'pledged',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      mintDelivery: {
        contractAddress: '0x5f1A8c3B9e2D6a4C7b0E5f8A3d1C6b9E4a7F2d0c',
        chain: 'starrysea',
        tokenSymbol: 'WHR020',
        mintTxHash: '0x1a9C4e8B3d6F5a2C7b0E9f1A4c8D3b6F5a9E2c7',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(5),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: mkPledge('plg_seed_020', receipt20, { approved: false, approvedAmount: 18200, released: 0, startedDaysAgo: 3 }),
      pledgeHistory: [mkPledge('plg_seed_020', receipt20, { approved: false, approvedAmount: 18200, released: 0, startedDaysAgo: 3 })],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(3),
      lastUpdatedBy: '无锡仓商户',
    },
    {
      receiptId: 'whr_021',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'pledged',
      ownership: 'issuer',
      issuerWalletAddress: '0x9Wx4...F3b2',
      mintDelivery: {
        contractAddress: '0x2e7B9d4A6f1C3a8E5b0D6c9F2a4B7e1C8d3A5f0b',
        chain: 'starrysea',
        tokenSymbol: 'WHR021',
        mintTxHash: '0x9c2A5e7B1d4F8a3C6b0E2f5A9d7C1b4E8a6F3c5',
        mintedAmount: 1,
        deliveredWallet: '0x9Wx4...F3b2',
        deliveredAt: daysAgo(6),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: mkPledge('plg_seed_021', receipt21, { approved: false, approvedAmount: 28560, released: 0, startedDaysAgo: 4 }),
      pledgeHistory: [mkPledge('plg_seed_021', receipt21, { approved: false, approvedAmount: 28560, released: 0, startedDaysAgo: 4 })],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(4),
      lastUpdatedBy: '无锡仓商户',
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
  if (state.pledgeStatus === 'pledged' || state.pledgeStatus === 'approved' || state.pledgeStatus === 'transferred' || state.pledgeStatus === 'accruing') {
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
  const state = getWarehouseTokenizationState(receiptId);
  const existing = state?.pledge && state.pledge.approvalStatus === 'rejected' ? state.pledge : null;
  const valueShare = selections.reduce((sum, s) => sum + s.valueShare, 0);
  const tokenAmount = valueShare / 100;
  const pledgeRate = config.pledgeRate;
  const referenceAmount = Math.round(receipt.totalValue * (valueShare / 100) * (pledgeRate / 100));
  const now = nowIso();
  const record: PledgeRecord = {
    id: existing?.id || `plg_${Date.now()}`,
    receiptId,
    receiptNo: receipt.receiptNo,
    receiptName: receipt.name,
    tokenAmount,
    valueShare,
    pledgeRate,
    approvedAmount: 0,
    referenceAmount,
    releasedHkdap: 0,
    approvalStatus: 'pending',
    lockedItems: selections,
    termDays: config.termDays,
    startedAt: existing?.startedAt || now,
    // 重新提交：清除驳回与上一轮审批残留
    approvedAt: undefined,
    rejectReason: undefined,
    rejectedAt: undefined,
    cancelledAt: undefined,
    contractNo: undefined,
    contractFile: undefined,
  };
  const history = state?.pledgeHistory.some((p) => p.id === record.id)
    ? state.pledgeHistory.map((p) => (p.id === record.id ? record : p))
    : [...(state?.pledgeHistory || []), record];
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'pledged',
    pledge: record,
    pledgeHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 质押池审批通过：人工核定金额 + 合同编号/合同文件 → 状态「已审批·待代币入池」（放款需等发行方钱包签名转入代币后另做） */
export function approvePledge(
  receiptId: string,
  opts: { approvedAmount: number; contractNo: string; contractFile?: { name: string; size?: number } },
  operator = '汇银质押池风控岗',
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const pledge: PledgeRecord = {
    ...state.pledge,
    approvalStatus: 'approved',
    approvedAmount: opts.approvedAmount,
    contractNo: opts.contractNo,
    contractFile: opts.contractFile,
    approvedAt: nowIso(),
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? pledge : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'approved',
    pledge,
    pledgeHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 汇银驳回质押申请（附理由）→ 状态仍质押中（锁仓保留），发行方可修改后重新提交 */
export function rejectPledge(receiptId: string, reason: string, operator = '汇银质押池风控岗') {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge || state.pledge.approvalStatus !== 'pending') return null;
  const pledge: PledgeRecord = {
    ...state.pledge,
    approvalStatus: 'rejected',
    rejectReason: reason,
    rejectedAt: nowIso(),
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? pledge : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'pledged',
    pledge,
    pledgeHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 发行方在待审批阶段撤销质押申请 → 货权解锁回「可质押」，历史保留已撤销记录 */
export function cancelPledge(receiptId: string, operator = '无锡仓商户') {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge || state.pledge.approvalStatus !== 'pending') return null;
  const cancelled: PledgeRecord = {
    ...state.pledge,
    approvalStatus: 'cancelled',
    cancelledAt: nowIso(),
  };
  const history = state.pledgeHistory.map((p) => (p.id === cancelled.id ? cancelled : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'available',
    pledge: undefined,
    pledgeHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 汇银驳回解质押申请（附理由）→ 申请打回，仓单仍计息在押；发行方可重新提交 */
export function rejectRedemption(receiptId: string, redemptionId: string, reason: string, operator = '汇银质押池风控岗') {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId && r.approvalStatus === 'pending');
  if (!target) return null;
  const record: RedemptionRecord = {
    ...target,
    approvalStatus: 'rejected',
    rejectReason: reason,
    rejectedAt: nowIso(),
  };
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));
  const next = upsertWarehouseTokenizationState(receiptId, {
    redemptionHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 发行方撤销待审核的解质押申请 → 申请取消，仓单恢复可再次发起解押 */
export function cancelRedemption(receiptId: string, redemptionId: string, operator = '无锡仓商户') {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId && r.approvalStatus === 'pending');
  if (!target) return null;
  const record: RedemptionRecord = {
    ...target,
    approvalStatus: 'cancelled',
    cancelledAt: nowIso(),
  };
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));
  const next = upsertWarehouseTokenizationState(receiptId, {
    redemptionHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 演示：模拟某条双指令跨系统异步执行失败（用于展示「重试」能力） */
export function simulateInstructionFailure(receiptId: string, redemptionId: string, which: 'warehouse' | 'platform', operator = '汇银质押池风控岗') {
  return setRedemptionInstruction(receiptId, redemptionId, which, 'failed', operator);
}

/** 失败指令重试 → 重跑并置为已确认 */
export function retryInstruction(receiptId: string, redemptionId: string, which: 'warehouse' | 'platform', operator = '汇银质押池风控岗') {
  return setRedemptionInstruction(receiptId, redemptionId, which, 'done', operator);
}

function setRedemptionInstruction(
  receiptId: string,
  redemptionId: string,
  which: 'warehouse' | 'platform',
  value: 'done' | 'failed',
  operator: string,
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId);
  if (!target) return null;
  const record: RedemptionRecord = {
    ...target,
    instructionWarehouse: which === 'warehouse' ? value : target.instructionWarehouse,
    instructionPlatform: which === 'platform' ? value : target.instructionPlatform,
  };
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));
  const next = upsertWarehouseTokenizationState(receiptId, {
    redemptionHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 发行方钱包签名确认 → RWA 代币转账入汇银质押池（状态「代币已入池·待放款」） */
export function recordTokenTransferred(
  receiptId: string,
  opts: { signerWallet: string; txHash: string },
  operator = '无锡仓商户',
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const pledge: PledgeRecord = {
    ...state.pledge,
    tokenTransferredAt: nowIso(),
    transferTxHash: opts.txHash,
    transferSignerWallet: opts.signerWallet,
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? pledge : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'transferred',
    pledge,
    pledgeHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 汇银确认代币已入池 → 放款（按审批核定金额），状态「已放款·计息中」并标记已放款时间 */
export function releasePledge(receiptId: string, operator = '汇银质押池风控岗') {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const pledge: PledgeRecord = {
    ...state.pledge,
    releasedHkdap: state.pledge.approvedAmount,
    releasedAt: nowIso(),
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
 * 发行方提交解质押申请（按品类+数量选择 → 价值占比自动映射代币数量；上传已还款凭证 → 提交汇银后台审核）。
 * 审核通过前不改在押状态（双指令待执行）；审核通过后（approveRedemption）才返还代币 + 仓库解锁。
 */
export function redeemPledge(
  receiptId: string,
  selections: ItemSelection[],
  repaidAmount: number,
  repaymentProof?: { name: string; size?: number },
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
    repaymentProof,
    approvalStatus: 'pending',
    instructionWarehouse: 'pending',
    instructionPlatform: 'pending',
    unlockedItems: selections,
    redeemedAt: nowIso(),
  };
  const next = upsertWarehouseTokenizationState(receiptId, {
    redemptionHistory: [...state.redemptionHistory, record],
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * 汇银审核通过解质押申请：确认已收到该笔还款 → 双指令执行（① 质押池合约返还 RWA 代币到用户钱包地址 ② 同步通知仓库系统解锁商品品类及数量）；
 * 按累计已审核通过的解押占比推进 pledged 状态为 redeemed（≥100%）/ partially_redeemed。
 */
export function approveRedemption(receiptId: string, redemptionId: string, operator = '汇银质押池风控岗') {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId);
  if (!target) return null;
  const record: RedemptionRecord = {
    ...target,
    approvalStatus: 'approved',
    approvedAt: nowIso(),
    instructionWarehouse: 'done',
    instructionPlatform: 'done',
  };
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));
  const approvedShare = history
    .filter((r) => r.approvalStatus === 'approved')
    .reduce((sum, r) => sum + r.redeemedValueShare, 0);
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: approvedShare >= 99.99 ? 'redeemed' : 'partially_redeemed',
    redemptionHistory: history,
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

/** 货权归汇银的仓单 → 汇银解质押仓库（解锁质押锁仓，置为「未锁定」，方可达提货/自行销毁） */
export function releaseHuiyinPledge(receiptId: string, operator = '汇银质押池') {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state || state.ownership !== 'held_by_huiyin') return null;
  const next = upsertWarehouseTokenizationState(receiptId, {
    heldPledgeReleased: true,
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
  approved: '已审批 · 待代币入池',
  transferred: '代币已入池 · 待放款',
  accruing: '计息中',
  redeemed: '已解质押（赎回）',
  partially_redeemed: '部分解质押',
  burned: '已销毁',
  re_pledged: '已再次质押',
};

/** 跨门户状态徽章（综合两轴） */
export function getWarehouseBadgeLabel(state: WarehouseTokenizationState): string {
  if (state.ownership === 'held_by_huiyin') {
    return state.heldPledgeReleased ? '货权归汇银 · 未锁定（可提货）' : '货权归汇银 · 质押锁仓中（待汇银解质押）';
  }
  if (state.pledgeStatus === 'burned') return '已销毁';
  if (state.pledgeStatus === 'redeemed' || state.pledgeStatus === 'partially_redeemed') {
    return state.pledgeStatus === 'redeemed' ? '已解质押（赎回）' : '部分解质押';
  }
  if (state.pledgeStatus === 're_pledged') return '已再次质押';
  if (state.pledgeStatus === 'approved') return '已审批 · 待代币入池';
  if (state.pledgeStatus === 'transferred') return '代币已入池 · 待放款';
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
