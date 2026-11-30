'use client';

import { useEffect, useState } from 'react';
import {
  WAREHOUSE_RECEIPTS,
  getReceiptById,
  WarehouseReceipt,
  WarehouseReceiptStatus,
} from '@/lib/warehouse-receipts';
import { getPledgePoolConfig, CUSTODY_SYSTEM_OPERATOR, MERCHANT_SHARED_ADDRESS } from '@/lib/pledge-pool-config';
import { getWalletMpcAddress, getMpcWalletAccount, getHkdapReceiveAddress, validateWalletVerificationCode, verifyWalletTwoFaCode, walletDeposit, walletTransfer, DEFAULT_WALLET_GAS_FEE } from '@/lib/mpc-wallet';
import { recordPendingTransfer, type TransferWarehouseSnapshot } from '@/lib/wallet-transfer-progress';
import { can, canSecondApprove, type ScfOperatorIdentity, type ScfRole as ScfOperatorRole } from './scf-roles';
import { getActiveCredit, getCreditValidity } from './warehouse-credit-application';
import { calcHuiyinLoanFee, calcMerchantServiceFee } from './platform-fees';
import { createIssuerTaskAssignment } from './intermediary-task-assignments';
import { recordCustodyInstruction } from './custody-ledger';
import { ceilTokenAmount, ceilUsdcAmount } from './decimal-rules';

/**
 * 仓单凭证数字化跨门户状态层
 * 《异类资产发行（仓单凭证数字化）实施方案》—— 双状态机：
 * ① alternativeListingStatus（发行链）：pending_deployment → deploying → minted → delivered_to_issuer
 * ② pledgeStatus（质押链）：available → pledged → approved（复核通过=材料锁定+仓单数字化凭证已铸·待商户确认质押）→ transferred（商户确认质押·数字化凭证已入池·待放款）→ accruing（已放款·计息） → redeemed/partially_redeemed → burned/re_pledged
 * V9.114 质押全链路：材料上传在质押步骤（铸币前可改）；复核通过后台派发「仓单代币化铸币」任务由合约技术服务方启动自动化部署完成铸造；
 * 商户确认质押（数字化凭证入池，托管系统执行）；财务双审放款；财务主管发起债权收益权凭证铸造任务派合约技术服务方交付。
 * 仿 rwa-workflow-state 模式：localStorage + 自定义事件广播，发行方门户 / 中介后台 / 金融机构供应链金融后台三方联动。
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
  /** 数字凭证符号（中介创建时录入，如 WHR001，用于全站数字凭证展示） */
  tokenSymbol: string;
  mintTxHash: string;
  mintedAmount: number;
  deliveredWallet: string;
  note?: string;
  deliveredAt: string;
  deliveredBy: string;
}

/** 品类选择行（质押/解质押时用户指定品类+数量，系统按价值占比映射数字凭证数量） */
export interface ItemSelection {
  itemName: string;
  spec: string;
  /** 生产批次号（随品类快照透传，锁仓/解锁按批次核对） */
  batchNo?: string;
  expiryDate: string;
  quantity: number;
  unit: string;
  /** 报关单价（USDC 计价） */
  unitPrice: number;
  /** 该品类单件价值占比（%·创建时核定不变） */
  unitValueShare: number;
  /** 本行价值占比合计（%） */
  valueShare: number;
}

export interface PledgeRecord {
  id: string;
  receiptId: string;
  receiptNo: string;
  receiptName: string;
  /** 质押数字凭证数量（按品类价值占比自动计算，1 仓单 = 1 数字凭证，支持小数如 0.23） */
  tokenAmount: number;
  /** 质押价值占比合计（%） */
  valueShare: number;
  /** 质押率（沿用质押签约锁定值） */
  pledgeRate: number;
  /** 质押核定金额（人工定价；审批通过前为 0） */
  approvedAmount: number;
  /** 系统核定参考金额（提交时按仓单价值×占比×质押率计算，仅作审批预填参考，不冒充人工核定结果） */
  referenceAmount?: number;
  /** 已释放 USDC */
  releasedHkdap: number;
  /** 质押审批状态（仅质押需审批）：pending=待审批；approved=通过；rejected=驳回（可修改重新提交或撤销）；cancelled=用户撤销（仓库解除锁仓后货权释放） */
  approvalStatus: 'pending' | 'approved' | 'rejected' | 'cancelled';
  /** V9.71 撤销：仓库解除锁仓中（撤销后 true，仓库上传解锁凭证置 false） */
  cancelUnlockPending?: boolean;
  /** V9.71 撤销：仓库上传的解锁仓凭证（撤销流程完成凭证） */
  cancelUnlockVoucher?: WarehouseVoucherFile;
  /** V9.71 撤销：仓库完成解锁时间 */
  cancelUnlockedAt?: string;
  /** V9.71 撤销：用户撤销时间 */
  cancelledAt?: string;
  /** V9.71 撤销：撤销操作方（发行方） */
  cancelledBy?: string;
  /** 锁仓明细快照（品类+数量+价值占比——锁仓仅发生在质押期间） */
  lockedItems: ItemSelection[];
  /** 质押期限（天） */
  termDays: number;
  /** 年化利率（% · 金融机构审批时人工录入，用于按日计提借款利息；undefined 回退池参数默认值） */
  annualRate?: number;
  /** 借款周期（天 · 金融机构审批时人工录入，预填申请的质押期限可修改；undefined 回退 termDays） */
  loanTermDays?: number;
  /** 发行方提交质押申请时登记的USDC（USDC）接收钱包地址——V9.0 起放款由金融机构管理员钱包转账至该地址 */
  stablecoinWalletAddress?: string;
  startedAt: string;
  approvedAt?: string;
  /** V9.57 复核生效操作岗标签（第二道审批人，approved 时落） */
  approvedBy?: string;
  /** 复核生效岗位 key（强制换人留痕；'both'=演示直进代岗） */
  approvedPosition?: ScfOperatorRole;
  /** V9.84 质押复核备注（业务主管审核意见——后续放款环节可见） */
  approvedNote?: string;
  /** V9.57 双人复核：初审操作岗标签（初审通过即落，approved 前存在 → 「待复核」判据） */
  firstReviewedBy?: string;
  /** 初审时间 */
  firstReviewedAt?: string;
  /** 初审岗位 key（强制换人校验依据） */
  firstReviewedPosition?: ScfOperatorRole;
  /** V9.84 质押初审备注（运营专员审核意见——业务主管复核与后续环节可见） */
  firstReviewNote?: string;
  /** V9.57 驳回操作岗标签（初审/复核驳回共用） */
  rejectedBy?: string;
  /** V9.79 四级逐级驳回：驳回对象岗位（'ops_specialist'=退运营专员重审 / 'biz_supervisor'=退业务主管重审 / 'merchant'=终驳回打回商户修改重提；'fin_manager_review'=V9.88 财务专员驳回待财务主管复核 / 'fin_specialist'=V9.88 驳回被拒退财务专员重审） */
  rejectedToRole?: 'ops_specialist' | 'biz_supervisor' | 'merchant' | 'fin_manager_review' | 'fin_specialist';
  /** 驳回理由 / 驳回时间（金融机构驳回） */
  rejectReason?: string;
  rejectedAt?: string;
  /** 合同编号（V9.35 废止——审批改上传合同文件，字段保留兼容历史种子展示） */
  contractNo?: string;
  /** 合同文件（V9.35 废止——由 contracts 多类合同取代，字段保留兼容历史种子展示） */
  contractFile?: { name: string; size?: number; dataUrl?: string };
  /** 审批合同文件（V9.35：金融机构业务管理员审批时上传——借款合同/质押合同必传、担保合同与其他附件选传） */
  contracts?: PledgeContractFile[];
  /** 数字化凭证已由托管系统转账入质押池的时间（商户确认质押时落库） */
  tokenTransferredAt?: string;
  /** 转账入池 txHash（V9.110：放款时平台自动入池，托管系统执行） */
  transferTxHash?: string;
  /** 执行方（V9.110：固定 CUSTODY_SYSTEM_OPERATOR「RWA 托管系统」） */
  transferSignerWallet?: string;
  /** 材料锁定时间（复核通过=材料确认无误，材料锁定不可改） */
  materialsLockedAt?: string;
  /** 放款完成时间（V9.0：金融机构管理员钱包凭据化放款，联动记入商户钱包） */
  releasedAt?: string;
  releasedBy?: string;
  /** V9.57 放款初审操作岗标签（财务专员核验入池凭证，不转账） */
  releaseReviewedBy?: string;
  /** 放款初审时间 */
  releaseReviewedAt?: string;
  /** 放款初审岗位 key（强制换人校验依据） */
  releaseReviewedPosition?: ScfOperatorRole;
  /** 放款初审备注（核验结论） */
  releaseReviewNote?: string;
  /** V9.84 放款确认备注（财务管理岗审核意见——放款后可查） */
  releaseConfirmNote?: string;
  /** V9.88 财务主管对财务专员驳回的复核意见（同意=同意驳回意见 / 拒绝=拒绝理由） */
  rejectReviewNote?: string;
  /** V9.88 驳回复核操作岗标签（财务管理岗） */
  rejectReviewedBy?: string;
  /** V9.88 驳回复核时间 */
  rejectReviewedAt?: string;
  /** V9.88 驳回复核结论：true=同意驳回（释放数字凭证） / false=拒绝驳回（退财务专员重审） */
  rejectReviewApproved?: boolean;
  /** 保税仓锁仓回执状态（V9.29 起：提交质押申请 → 保税仓后台上传锁仓凭证 → 才进入金融机构审批；
   *  PRD 8.1 超时重试语义沿用）：
   *  pending=待保税仓锁仓（新提交默认，凭证未上传，金融机构侧不可见）；locked=锁仓成功（凭证已上传；无此字段的既有记录按此兼容）；
   *  failed=锁仓失败（货物解锁回「可质押」，该次质押未进入金融机构审批） */
  lockStatus?: 'pending' | 'locked' | 'failed';
  /** 锁仓失败原因（保税仓系统异步回执） */
  lockFailReason?: string;
  /** 锁仓失败时间 */
  lockFailedAt?: string;
  /** 保税仓锁仓凭证（V9.29：保税仓管理员在 WMS 后台上传，上传后质押申请进入金融机构审批） */
  lockVoucher?: WarehouseVoucherFile;
  /** 电子仓单凭证（仓库管理员上传，选传） */
  eReceiptVoucher?: WarehouseVoucherFile;
  /** 锁仓凭证编码（非必填） */
  lockVoucherCode?: string;
  /** 电子仓单凭证编码（非必填） */
  eReceiptCode?: string;
  /** 用款计划 · 期望用款日期（V9.52 · 商户申请时填写，YYYY-MM-DD——金融机构业务管理员人工核定的审核参考） */
  requestedFundDate?: string;
  /** 用款计划 · 金额需求（V9.52 · 商户申请时填写 USDC——非核定金额，审批时人工核定可与此不同） */
  requestedFundAmount?: number;
  /** 质押申请材料快照（V9.50）：提交质押申请时五类材料的副本——SCF 审核以本快照为准，不回写创建存档 state.mintMaterials */
  pledgeMaterials?: MintMaterials;
  /** 商户补充上传的其他材料（V9.50 · 自由命名可多份，与审批合同 contracts 区分） */
  extraMaterials?: PledgeExtraMaterialFile[];
  /** 本轮相对上一轮的材料变更标记（V9.50 · 仅驳回重提轮生成；首提交/锁仓失败重提为 undefined；SCF「更新文件展示模块」据此渲染） */
  materialUpdateLog?: PledgeMaterialChangeEntry[];
  /** V9.111 修订八：债权收益权凭证铸造任务状态（放款后由财务主管手动发起 → 派合约技术服务方完成铸造）
   *  未发起=undefined；pending_task=已派任务（待中介交付）；minted=中介交付完成、凭证已铸 */
  debtCertTask?: {
    status: 'pending_task' | 'minted';
    /** 任务派发时间（财务主管发起） */
    assignedAt: string;
    assignedBy: string;
    /** 中介交付时间（completeDebtCertMint 落） */
    deliveredAt?: string;
    deliveredBy?: string;
  };
}

/** 仓库方凭证文件（V9.29 锁仓/解锁仓凭证；dataUrl 存在时内嵌预览，否则模拟文档） */
export interface WarehouseVoucherFile {
  name: string;
  size?: number;
  dataUrl?: string;
  uploadedAt: string;
  uploadedBy: string;
}

/** 待保税仓锁仓判定（V9.29）：凭证未上传，金融机构审批前置拦截 */
export function isPledgeAwaitingLock(p: PledgeRecord): boolean {
  return p.lockStatus === 'pending';
}

/** V9.57 双人复核派生：待初审 = pending 且尚未初审（且非待锁仓） */
export function isPledgeAwaitingFirstReview(p: PledgeRecord): boolean {
  return p.approvalStatus === 'pending' && !p.firstReviewedBy && !isPledgeAwaitingLock(p);
}

/** V9.57 双人复核派生：待复核 = pending 且初审已通过 */
export function isPledgeAwaitingSecondReview(p: PledgeRecord): boolean {
  return p.approvalStatus === 'pending' && !!p.firstReviewedBy;
}

/** V9.57 双人复核派生：待放款初审 = 已审批+数字凭证已入池+未放款+尚未初审核验（V9.88：主管拒绝驳回退财务专员重审同样回到此态） */
export function isPledgeAwaitingReleaseFirstReview(p: PledgeRecord): boolean {
  return p.approvalStatus === 'approved' && !!p.tokenTransferredAt && !p.releasedAt && !p.releaseReviewedBy;
}

/** V9.88 待放款初审（含被主管拒绝驳回退回重审）：供「放款初审」按钮可见性用 */
export function isPledgeAwaitingReleaseFirstReviewOrReturned(p: PledgeRecord): boolean {
  return isPledgeAwaitingReleaseFirstReview(p) || (p.approvalStatus === 'approved' && !!p.tokenTransferredAt && !p.releasedAt && p.rejectedToRole === 'fin_specialist');
}

/** V9.57 双人复核派生：待放款确认 = 已审批+数字凭证已入池+未放款+初审核验已通过 */
export function isPledgeAwaitingReleaseConfirm(p: PledgeRecord): boolean {
  return p.approvalStatus === 'approved' && !!p.tokenTransferredAt && !p.releasedAt && !!p.releaseReviewedBy;
}

/** V9.114：待商户发出入池指令 = 已审批+凭证已铸+未入池（复核通过+中介铸币完成后，商户手动发起转币入池） */
export function isPledgeAwaitingTokenTransfer(p: PledgeRecord): boolean {
  return p.approvalStatus === 'approved' && !p.tokenTransferredAt && !p.releasedAt;
}

/** V9.57 双人复核派生：待回款初审 = 已还款且尚未初审核对 */
export function isRedemptionAwaitingSettleFirstReview(r: RedemptionRecord): boolean {
  return r.approvalStatus === 'repaid' && !r.settleReviewedBy;
}

/** V9.57 双人复核派生：待回款确认 = 已还款且初审核对已通过 */
export function isRedemptionAwaitingSettleConfirm(r: RedemptionRecord): boolean {
  return r.approvalStatus === 'repaid' && !!r.settleReviewedBy;
}

/** 锁仓失败判定：lockStatus 为 undefined 的既有记录视为 'locked' */
export function isPledgeLockFailed(p: PledgeRecord): boolean {
  return p.lockStatus === 'failed';
}

export interface RedemptionRecord {
  id: string;
  receiptId: string;
  receiptNo: string;
  receiptName: string;
  /** 关联质押单号（V9.66：解押第 2 步所选质押单——借款笔级借贷勾稽；undefined=历史种子/旧数据，按仓单号对齐） */
  pledgeId?: string;
  /** 解押数字凭证数量（按品类价值占比自动计算） */
  redeemedTokenAmount: number;
  /** 解押价值占比合计（%） */
  redeemedValueShare: number;
  /** 申请时系统预估本金（按解押占比折算已放款 USDC · 仅供参考，以金融机构核定为准） */
  principalAmount: number;
  /** 申请时系统预估利息（年化利率按日计提 · 仅供参考） */
  interestAmount: number;
  /** 申请时系统预估本息合计（仅供参考，以金融机构核定为准） */
  repaidAmount: number;
  /** 用户申请时期望的还款日期（ISO date · YYYY-MM-DD） */
  requestedRepayDate?: string;
  /** 用户还款钱包地址（V9.0 起自动取商户 MPC 地址，本息由商户钱包转账至质押池） */
  repayWalletAddress?: string;
  /**
   * 人工审核流状态：
   * pending_review=用户已提交解质押申请，待金融机构管理员核算审核；
   * approved=金融机构核算审核通过（核定本息合计 + 最晚还款日期），待用户确认还款；
   * rejected=金融机构驳回（附理由，可修改重新提交）；
   * repaid=用户已确认还款（本息 USDC 已签名转入质押池），待金融机构人工确认回款；
   * awaiting_unlock=V9.29 金融机构确认回款、数字凭证已返还，待保税仓后台上传解锁仓凭证（货权未释放）；
   * settled=仓库已上传解锁仓凭证，完成解锁仓流程（终态）；
   * cancelled=异常冻结（风控核实中，正常流程不出现）
   */
  approvalStatus: 'pending_review' | 'pending_second_review' | 'approved' | 'rejected' | 'repaid' | 'awaiting_unlock' | 'settled' | 'cancelled';
  /** 金融机构核算初审时间（V9.74 双人核算：业务专员初审 → 业务主管复核确认） */
  reviewedAt?: string;
  /** 金融机构核算初审操作岗（业务专员） */
  reviewedBy?: string;
  /** V9.74 核算初审岗位 key（强制换人校验依据） */
  reviewedPosition?: ScfOperatorRole;
  /** V9.74 核算复核时间（业务主管确认后落） */
  secondReviewedAt?: string;
  /** V9.74 核算复核操作岗（业务主管） */
  secondReviewedBy?: string;
  /** V9.74 核算复核岗位 key */
  secondReviewedPosition?: ScfOperatorRole;
  /** V9.74 核算复核备注 */
  secondReviewNote?: string;
  /** 金融机构核定本金（人工核算，可能与预估不同） */
  approvedPrincipal?: number;
  /** 金融机构核定利息 */
  approvedInterest?: number;
  /** 金融机构核定本息合计（用户按此金额还款） */
  approvedTotalAmount?: number;
  /** 金融机构核定最晚还款日期（逾期未还款申请作废/按协议处置） */
  latestRepayDate?: string;
  /** 金融机构审核备注（通过时选填，说明核定口径） */
  reviewNote?: string;
  /** V9.84 回款确认备注（财务管理岗审核意见——解押完成后可查） */
  settleConfirmNote?: string;
  /** 驳回理由 / 驳回时间（金融机构驳回） */
  rejectReason?: string;
  rejectedAt?: string;
  /** V9.79 四级逐级驳回：驳回对象岗位（fin_specialist=退回款初审重审 / biz_supervisor=退核算复核重审 / ops_specialist=退核算初审重审 / merchant=终驳回打回商户） */
  rejectedBy?: string;
  rejectedToRole?: 'fin_specialist' | 'ops_specialist' | 'biz_supervisor' | 'merchant';
  /** V9.79 用户撤销被驳回解押申请：撤销时间/操作方（cancelled 终态） */
  cancelledAt?: string;
  cancelledBy?: string;
  /** 用户标记已还款的时间（V9.0：商户钱包凭据化转账） */
  repaidAt?: string;
  /** 第三方托管钱包系统还款转账流水号（V9.0 起不再录入，历史种子保留展示） */
  repayCustodyRefNo?: string;
  /** 还款发起钱包（用户申请时登记的还款钱包地址 · 金融机构确认回款时人工核对） */
  repayFromWallet?: string;
  /** 钱包地址一致性校验结果（还款钱包地址须与质押申请时的钱包地址一致，金融机构确认回款时人工核对） */
  walletMatched?: boolean;
  /** 金融机构确认回款、释放数字凭证的时间（V9.29：此时状态推进 awaiting_unlock，保税仓解锁待凭证） */
  settledAt?: string;
  /** V9.57 回款确认操作岗标签（财务管理岗） */
  settledBy?: string;
  /** V9.57 回款初审操作岗标签（财务专员核对到账金额/来源钱包/TxHash） */
  settleReviewedBy?: string;
  /** 回款初审时间 */
  settleReviewedAt?: string;
  /** 回款初审岗位 key（强制换人校验依据） */
  settleReviewedPosition?: ScfOperatorRole;
  /** 回款初审备注 */
  settleReviewNote?: string;
  /** 质押池 → 用户钱包 仓单数字化凭证转账 txHash（链上解押返还记录） */
  returnTxHash?: string;
  /** 还款 USDC 转账 txHash（V9.66：商户钱包 → 金融机构收款地址，确认还款时落库；undefined=历史种子未存） */
  repayTxHash?: string;
  /** V9.123 解押单逾期处置判定：undefined=未判定/正常流程；'grace_period'=还款日在质押单有效期内（宽限期归还，货权回归主质押单正常计费）；'disposal'=还款日在质押单有效期外且逾期未还（按协议处置解押部分货权） */
  overdueDisposition?: 'grace_period' | 'disposal';
  /** V9.123 逾期处置判定/执行时间（ISO） */
  overdueDispositionAt?: string;
  /** V9.123 逾期处置执行操作方 */
  overdueDispositionBy?: string;
  /** V9.123 逾期处置判定说明（展示用：命中规则 + 日期对比） */
  overdueDispositionNote?: string;
  /** 双指令执行状态（金融机构确认回款后执行）：① 保税仓解锁（V9.29 起由保税仓后台上传解锁仓凭证置 done） + ② 数字凭证返还记录上链；failed=跨系统异步执行失败，可重试 */
  instructionWarehouse: 'pending' | 'done' | 'failed';
  instructionPlatform: 'pending' | 'done' | 'failed';
  /** 解锁仓凭证（V9.29：保税仓管理员在 WMS 后台上传，上传后完成解锁仓流程、货权释放） */
  unlockVoucher?: WarehouseVoucherFile;
  /** 保税仓解锁完成时间（凭证上传时刻） */
  unlockedAt?: string;
  /** 解锁明细（品类+数量+价值占比） */
  unlockedItems: ItemSelection[];
  /** 提交解质押申请的时间 */
  redeemedAt: string;
}

/** 解押记录的应还金额口径：有金融机构核定用核定值，否则用申请预估（审核前展示预估） */
export function getRedemptionDueAmounts(r: RedemptionRecord): { principal: number; interest: number; total: number; isApproved: boolean } {
  if (r.approvedTotalAmount !== undefined && r.approvedTotalAmount !== null) {
    return {
      principal: r.approvedPrincipal ?? 0,
      interest: r.approvedInterest ?? 0,
      total: r.approvedTotalAmount,
      isApproved: true,
    };
  }
  return { principal: r.principalAmount, interest: r.interestAmount, total: r.repaidAmount, isApproved: false };
}

/** 质押借款年化利率（%）：金融机构审批录入值，undefined（老数据/未审批）回退池参数默认利率 */
export function getPledgeAnnualRate(p: PledgeRecord): number {
  return p.annualRate ?? getPledgePoolConfig().annualRate;
}

/* ============ 仓单商品剩余效期（V9.67 · 全站展示） ============ */

/**
 * 单商品剩余效期（天）：到期日 − 今日（自然日向下取整）。
 * 非负正常显示；负数（已过期）返回 0 并由展示层标「已过期」；无到期日返回 null（显示 —）。
 * nowMs 由调用方传入页面挂载快照，避免渲染期直调 Date.now 造成 hydration 不一致。
 */
export function getItemRemainingShelfDays(expiryDate?: string | null, nowMs = Date.now()): number | null {
  if (!expiryDate) return null;
  const expiryMs = new Date(expiryDate).getTime();
  if (Number.isNaN(expiryMs)) return null;
  // 自然日差：到期日按当日 24:00 计（到期日当天仍有效），向下取整
  const days = Math.floor((expiryMs + 86400000 - nowMs) / 86400000);
  return Math.max(0, days);
}

/** 剩余效期中文标签（展示层统一口径，V9.67 修订：一律按天数展示、无「剩余」前缀——列头已表达语义）：null=—；0=已过期；n=n 天 */
export function formatRemainingShelfDays(expiryDate?: string | null, nowMs = Date.now()): string {
  const days = getItemRemainingShelfDays(expiryDate, nowMs);
  if (days === null) return '—';
  if (days === 0) return '已过期';
  return `${days} 天`;
}

/** 质押借款周期（天）：金融机构审批录入值，undefined 回退申请的质押期限 */
export function getPledgeLoanTermDays(p: PledgeRecord): number {
  return p.loanTermDays ?? p.termDays;
}

/**
 * 实际用款天数（解押应计利息口径）：放款日（releasedAt，老数据回退 approvedAt/startedAt）→ 今日，
 * 封顶借款周期（逾期按周期封顶）；未放款返回 0（不计息）。
 * nowMs 由调用方传入页面挂载快照，避免渲染期直调 Date.now 造成 hydration 不一致。
 */
export function getPledgeAccruedLoanDays(p: PledgeRecord, nowMs = Date.now()): number {
  if (p.releasedHkdap <= 0) return 0;
  const startMs = p.releasedAt ? new Date(p.releasedAt).getTime() : p.approvedAt ? new Date(p.approvedAt).getTime() : new Date(p.startedAt).getTime();
  const days = Math.floor((nowMs - startMs) / 86400000);
  return Math.max(0, Math.min(days, getPledgeLoanTermDays(p)));
}

/** 按日计提借款利息（4 位 · 只入不舍——V9.127 全局小数位规则）：principal 由调用方传入（全额=已放款额，部分解押传占比折算值），helper 不做折算 */
export function getPledgeAccruedInterest(p: PledgeRecord, principal: number, nowMs?: number): number {
  if (principal <= 0) return 0;
  const days = getPledgeAccruedLoanDays(p, nowMs);
  return ceilUsdcAmount(principal * (getPledgeAnnualRate(p) / 100) * (days / 365));
}

/** 借款利息（全周期口径，仓单信息展示用）：已放款本金 × 年化利率% × 借款周期 ÷ 365（4 位 · 只入不舍）；未放款为 0 */
export function getPledgeFullTermInterest(p: PledgeRecord): number {
  if (p.releasedHkdap <= 0) return 0;
  return ceilUsdcAmount(p.releasedHkdap * (getPledgeAnnualRate(p) / 100) * (getPledgeLoanTermDays(p) / 365));
}

/** 仓单总借款本息（对质押历史中已放款记录求和；逐笔利息已 2 位舍入，合计=逐行之和勾稽） */
export function getReceiptLoanTotals(state: Pick<WarehouseTokenizationState, 'pledgeHistory'>): { loanCount: number; totalPrincipal: number; totalInterest: number } {
  const released = state.pledgeHistory.filter((p) => p.releasedHkdap > 0);
  return {
    loanCount: released.length,
    totalPrincipal: released.reduce((sum, p) => sum + p.releasedHkdap, 0),
    totalInterest: released.reduce((sum, p) => sum + getPledgeFullTermInterest(p), 0),
  };
}

/* ============ 企业授信额度（V9.58 · 硬约束质押审批） ============ */

/** 授信额度在途占用：各仓单当前活跃质押 approvedAmount 合计。
 *  口径：pledged/approved/accruing/partially_redeemed（保守全额）/re_pledged 计入；
 *  rejected（回可质押）、redeemed、burned 不计。未初审记录 approvedAmount=0 自然计 0。 */
export function getCreditOccupiedAmount(): number {
  return getAllReceiptsWithState()
    .filter(({ state }) => state.pledge && ['pledged', 'approved', 'accruing', 'partially_redeemed', 're_pledged'].includes(state.pledgeStatus))
    .reduce((sum, { state }) => sum + (state.pledge!.approvedAmount || 0), 0);
}

export interface CreditRemaining {
  hasCredit: boolean;
  limit: number;
  occupied: number;
  remaining: number;
}

/**
 * 仓单质押材料固化判定（V9.70，锁定口径升级）：
 * 仓单已完成数字化凭证铸造交付（state.mintDelivery 存在）即彻底固化——铸币前（复核通过前）材料可改，
 * 铸币后材料锁定不可改（铸币存档为最终口径，二次质押只读沿用）。
 */
export function isPledgeMaterialsLocked(state: Pick<WarehouseTokenizationState, 'pledgeHistory'> & { mintDelivery?: MintTaskDelivery }): boolean {
  return Boolean(state.mintDelivery) || state.pledgeHistory.some((p) => p.approvalStatus === 'approved');
}

/** 剩余授信额度 = 生效授信 finalLimit − 在途占用（无生效授信时 hasCredit=false, remaining=0） */
export function getRemainingCredit(): CreditRemaining {
  const credit = getActiveCredit();
  if (!credit) return { hasCredit: false, limit: 0, occupied: 0, remaining: 0 };
  const limit = credit.finalLimit ?? 0;
  const occupied = getCreditOccupiedAmount();
  return { hasCredit: true, limit, occupied, remaining: Math.max(0, limit - occupied) };
}

/**
 * 质押审批授信门控判定（V9.67 修订四）：单笔与多笔累计双维度。
 * ① 单笔超授信总额：approvedAmount > finalLimit；
 * ② 累计超授信总额：在途占用（活跃质押 approvedAmount 合计）+ 本笔核定 > finalLimit。
 * 供 SCF 审批弹窗实时提醒+禁用审批，数据层初审/复核生效处兜底 return null。
 */
export interface CreditHeadroom {
  ok: boolean;
  /** single=单笔超授信总额；cumulative=多笔累计超授信总额；none=通过 */
  mode: 'none' | 'single' | 'cumulative';
  /** 授信总额 */
  limit: number;
  /** 在途占用（不含本笔） */
  occupied: number;
  /** 本笔核定金额 */
  amount: number;
  /** 超限金额 */
  excess: number;
}

export function getCreditHeadroomForAmount(amount: number): CreditHeadroom {
  const credit = getActiveCredit();
  const limit = credit?.finalLimit ?? 0;
  const occupied = getCreditOccupiedAmount();
  if (!credit) return { ok: false, mode: 'single', limit: 0, occupied, amount, excess: amount };
  if (amount > limit) return { ok: false, mode: 'single', limit, occupied, amount, excess: amount - limit };
  if (occupied + amount > limit) return { ok: false, mode: 'cumulative', limit, occupied, amount, excess: occupied + amount - limit };
  return { ok: true, mode: 'none', limit, occupied, amount, excess: 0 };
}

// V9.68：向 issuer-action-guard 注册在途占用 resolver（guard 被本模块 import，避免模块环）
if (typeof window !== 'undefined') {
  (globalThis as { __creditOccupiedResolver?: () => number }).__creditOccupiedResolver = getCreditOccupiedAmount;
}

/* ============ 债权数字凭证（V9.110：铸造生成；SPV/ABS 转让为后续迭代） ============ */

/**
 * 债权数字凭证：放款确认时平台自动铸造（商户无感），独立 token、携带仓单凭证信息（弱关联快照、
 * 非包含关系——债权转出（SPV/ABS，后续迭代）时仓单数字化凭证不跟走、永留金融机构侧）。
 * 一期我方托管：holder 固定 huiyin_custody；商户侧不展示。
 */
export interface DebtCertificate {
  id: string;
  /** 凭证编号（HY-DC-{年}-{序号}） */
  certNo: string;
  /** 生命周期锚点：关联质押借款单 id（凭证与质押单同生共死） */
  pledgeId: string;
  receiptId: string;
  receiptNo: string;
  receiptName: string;
  /** 底层资产融资主体 */
  ownerCompany?: string;
  /** 仓单凭证弱关联快照（转出不跟走） */
  receiptTokenSymbol?: string;
  receiptContractAddress?: string;
  /** 借款要素（放款时锁定，永不再变） */
  faceAmount: number;
  annualRate: number;
  termDays: number;
  /** 起息日 = 放款确认时刻 */
  releasedAt: string;
  /** 到期日（releasedAt + termDays，YYYY-MM-DD） */
  maturityDate: string;
  /** 链上要素（模拟） */
  contractAddress: string;
  tokenSymbol: string;
  mintTxHash: string;
  mintedAt: string;
  /** 铸后转入金融机构托管钱包留痕 */
  transferTxHash?: string;
  /** 当前固定我方托管；SPV/ABS 转让扩展预留 */
  holder: 'huiyin_custody';
  holderAddress?: string;
  /** 已解押结清本金累计（部分解押联动累加） */
  settledShare: number;
  status: 'active' | 'settled_locked' | 'overdue_disposed';
  /** 锁定时刻（settled/overdue 落库） */
  lockedAt?: string;
  /** 锁定说明（ERC-3643 强锁文案锚点） */
  lockNote?: string;
}

/** 债权凭证展示状态（惰性推导，无定时器）：active 且已到期 → 「已到期锁定（ERC-3643 强制锁定·系统内失效）」，不写库防 hydration 抖动 */
export type DebtCertificateDisplayStatus = DebtCertificate['status'] | 'maturity_locked';

/** 展示口径状态推导（页面须传挂载时 nowMs 快照，禁止渲染期直调 Date.now） */
export function deriveDebtStatus(cert: DebtCertificate, nowMs: number): DebtCertificateDisplayStatus {
  if (cert.status !== 'active') return cert.status;
  return nowMs > new Date(cert.maturityDate).getTime() ? 'maturity_locked' : 'active';
}

/** 债权凭证状态徽章文案 */
export const DEBT_STATUS_LABELS: Record<DebtCertificateDisplayStatus, string> = {
  active: '生效中',
  maturity_locked: '已到期锁定（ERC-3643 强制锁定 · 系统内失效）',
  settled_locked: '已结清锁定（系统内失效）',
  overdue_disposed: '已逾期处置',
};

/** 跨仓单平铺取全部债权凭证（金融机构侧展示用，与 getAllReceiptsWithState 同模式） */
export function getDebtCertificates(): DebtCertificate[] {
  return getAllReceiptsWithState().flatMap(({ state }) => state.debtCertificates ?? []);
}

/** 按质押借款单 id 取债权凭证 */
export function getDebtByPledgeId(receiptId: string, pledgeId: string): DebtCertificate | null {
  const state = getWarehouseTokenizationState(receiptId);
  return state?.debtCertificates?.find((c) => c.pledgeId === pledgeId) ?? null;
}

export interface BurnRecord {
  id: string;
  receiptId: string;
  receiptNo: string;
  receiptName: string;
  /** 销毁数字凭证数量（发行方直接输入未质押数字凭证数量，签名即销毁，无需品类映射） */
  burnedTokenAmount: number;
  burnTxHash: string;
  /** 销毁发起方：发行方主动 / 金融机构到期处置自行销毁 */
  burnedBy: 'issuer' | 'huiyin';
  burnedAt: string;
}

export interface WarehouseTokenizationState {
  receiptId: string;
  /** 发行链状态 */
  alternativeListingStatus: AlternativeListingStatus;
  /** 质押链状态 */
  pledgeStatus: PledgeStatus;
  /** 货权归属（到期未赎回 90 天 → 归金融机构） */
  ownership: HuiyinOwnershipStatus;
  /** 金融机构是否已解质押解锁仓库（货权归金融机构后，质押锁仓需金融机构解质押释放，方可提货/销毁） */
  heldPledgeReleased?: boolean;
  /** 逾期处置后，被质押 仓单数字化凭证转移至的金融机构接收地址（V6.1，配合质押池钱包地址配置） */
  transferredToAddress?: string;
  /** 数字凭证转移至金融机构接收地址的时间 */
  transferredAt?: string;
  /** 发行方提交数字凭证创建申请时的钱包地址 */
  issuerWalletAddress?: string;
  /** 数字凭证创建申请材料（V9.28：采购合同/发货单/物流单据/报关单/入库单五类，提交申请时必传齐全） */
  mintMaterials?: MintMaterials;
  /** 数字凭证创建任务交付信息（合约技术机构填写） */
  mintDelivery?: MintTaskDelivery;
  /** 质押记录（一条仓单当前/最近一次） */
  pledge?: PledgeRecord;
  /** 质押历史 */
  pledgeHistory: PledgeRecord[];
  redemptionHistory: RedemptionRecord[];
  burnHistory: BurnRecord[];
  /** V9.110 债权数字凭证（放款确认时自动铸造，一期商户不可见、金融机构托管；每笔质押借款一张，整笔粒度） */
  debtCertificates?: DebtCertificate[];
  lastUpdatedAt: string;
  lastUpdatedBy: string;
}

const STORAGE_KEY = 'starrysea_warehouse_tokenization';
/** 演示数据版本号：每次修改演示种子数据（新增/调整字段、替换演示地址等）时 +1——
 *  读取时校验 localStorage 中记录的版本，低于当前版本则自动重置为最新种子，
 *  规避「种子只在首次落盘生效、旧源残留旧数据」与跨 origin 数据分裂问题（V4.8）。 */
export const DEMO_DATA_VERSION = 36; // V9.125(2.0 线)+2.1 线合并：质押链新增 materialsLockedAt/eReceiptVoucher/lockVoucherCode/eReceiptCode/debtCertTask/债权凭证种子——旧存档自动重建
const DATA_VERSION_KEY = 'starrysea_warehouse_tokenization_version';
const STATE_EVENT = 'starrysea-warehouse-tokenization-changed';
/** V9.123 修订：解押单逾期自动处置幂等留痕 key（已自动执行过的解押单 id 集合，防重复回补/重复处置） */
const OVERDUE_AUTO_KEY = 'starrysea_warehouse_tokenization_overdue_auto';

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
  // 演示数据版本校验：旧版本数据（含用户操作残留）自动重置为最新种子，保证任何 origin / 任何历史操作后演示口径一致
  const storedVersion = Number(localStorage.getItem(DATA_VERSION_KEY) || 0);
  const stored = localStorage.getItem(STORAGE_KEY);
  if (storedVersion < DEMO_DATA_VERSION) {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.setItem(DATA_VERSION_KEY, String(DEMO_DATA_VERSION));
    return buildDemoSeedStates();
  }
  if (!stored) return buildDemoSeedStates();
  try {
    const parsed = JSON.parse(stored) as WarehouseTokenizationState[];
    // 数据版本迁移：旧版数据结构与新版（V4.0 金融机构人工核算审核流）不兼容，直接重置为演示种子。
    // 判据：处于「审核后」阶段的记录（approved/rejected/repaid/settled/cancelled）必然带 reviewedAt；
    // 缺 reviewedAt 即旧版（V1.2 凭证审核流 approvedAt/repaymentProof 或 V1.3 自动核付流）数据。
    // pending_review 为新版特有状态，天然不触发。
    const isLegacy = parsed.some((s) =>
      s.redemptionHistory?.some((r) =>
        ['approved', 'rejected', 'repaid', 'awaiting_unlock', 'settled', 'cancelled'].includes(r.approvalStatus) && !r.reviewedAt,
      ),
    );
    if (isLegacy) {
      localStorage.removeItem(STORAGE_KEY);
      return buildDemoSeedStates();
    }
    // V9.123 修订：解押单逾期自动处置——读取路径自动扫描并执行三规则效果（幂等，无需人工点按钮）。
    // 种子重建后首次读取也会先落盘种子再扫（storedVersion 校验在前面已 return 种子，此处只处理已落盘数据）。
    const autoApplied = autoApplyOverdueDispositions();
    if (autoApplied.length) {
      // 自动执行后广播状态刷新（各门户 signal hook 监听后重读），并重读落盘结果
      window.dispatchEvent(new CustomEvent(STATE_EVENT, { detail: { updatedAt: nowIso(), source: 'overdue-auto' } }));
      try {
        const refreshed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as WarehouseTokenizationState[];
        return refreshed.filter((s) => s && typeof s.receiptId === 'string');
      } catch {
        /* 重读失败回落 parsed（本轮已含自动执行前的状态，下轮读取会再扫） */
      }
    }
    return parsed.filter((s) => s && typeof s.receiptId === 'string');
  } catch {
    return buildDemoSeedStates();
  }
}

/**
 * 演示种子数据：localStorage 无数据时展示（首次进页即有全生命周期各状态的仓单，
 * 方便给开发同事讲解；用户任意操作后会写入真实数据并覆盖种子）。
 * - whr_001 服装仓单：走完全流程 → 已部分解质押（含质押/解押历史，余额可销毁演示）
 * - whr_002 百货仓单：进行中 → 质押计息中（在押，USDC 已放款）
 * - whr_004 食品仓单：180 天到期未赎回 → 货权归金融机构（含金融机构自行销毁记录，SCF 处置演示）
 * - whr_005 纺织仓单：数字凭证创建申请已提交 → 待部署（配套中介后台数字凭证创建任务，演示 Starry 接单）
 * - whr_007 服装辅料仓单：可数字化起点（未申请创建，演示发行方发起全流程）
 */
function buildDemoSeedStates(): WarehouseTokenizationState[] {
  // 债权凭证编号全局递增计数器（V9.110 种子补丁跨仓单共享，保证 certNo 唯一）
  (buildDemoSeedStates as unknown as { debtSeqCounter: number }).debtSeqCounter = 0;
  const now = new Date();  const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000).toISOString();

  const receipt1 = getReceiptById('whr_001');
  const receipt2 = getReceiptById('whr_002');
  const receipt4 = getReceiptById('whr_004');
  const receipt8 = getReceiptById('whr_008');
  const receipt10 = getReceiptById('whr_010');
  const receipt11 = getReceiptById('whr_011');
  const receipt12 = getReceiptById('whr_012');
  const receipt13 = getReceiptById('whr_013');
  const receipt14 = getReceiptById('whr_014');
  const receipt15 = getReceiptById('whr_015');
  const receipt16 = getReceiptById('whr_016');
  const receipt18 = getReceiptById('whr_018');
  const receipt19 = getReceiptById('whr_019');
  const receipt20 = getReceiptById('whr_020');
  const receipt21 = getReceiptById('whr_021');
  // 质押/解质押演示扩充批（6 张干净可质押 whr_101~106 + 6 张已放款计息中 whr_107~112）
  const demoReceipts = (['whr_101', 'whr_102', 'whr_103', 'whr_104', 'whr_105', 'whr_106', 'whr_107', 'whr_108', 'whr_109', 'whr_110', 'whr_111', 'whr_112'] as const)
    .map((id) => getReceiptById(id));
  const demoReceiptsValid = demoReceipts.every((r): r is NonNullable<typeof r> => Boolean(r));
  // 创建流程演示批（5 张可数字化 whr_113~117）
  const mintDemoReceipts = (['whr_113', 'whr_114', 'whr_115', 'whr_116', 'whr_117'] as const)
    .map((id) => getReceiptById(id));
  const mintDemoReceiptsValid = mintDemoReceipts.every((r): r is NonNullable<typeof r> => Boolean(r));
  // 部分质押/部分解质押演示批（6 张多数字凭证仓单 whr_118~123）
  const receipt118 = getReceiptById('whr_118');
  const receipt119 = getReceiptById('whr_119');
  const receipt120 = getReceiptById('whr_120');
  const receipt121 = getReceiptById('whr_121');
  const receipt122 = getReceiptById('whr_122');
  const receipt123 = getReceiptById('whr_123');
  // V9.29 仓库方凭证环节演示批：whr_124 待锁仓（质押已提交、锁仓凭证未上传）· whr_125 待解锁凭证（金融机构已确认回款、保税仓解锁凭证未上传）
  const receipt124 = getReceiptById('whr_124');
  const receipt125 = getReceiptById('whr_125');
  if (!receipt1 || !receipt2 || !receipt4 || !receipt8
    || !receipt10 || !receipt11 || !receipt12 || !receipt13 || !receipt14 || !receipt15 || !receipt16
    || !receipt18 || !receipt19 || !receipt20 || !receipt21 || !demoReceiptsValid || !mintDemoReceiptsValid
    || !receipt118 || !receipt119 || !receipt120 || !receipt121 || !receipt122 || !receipt123
    || !receipt124 || !receipt125) return [];

  const itemsOf = (receipt: typeof receipt1): ItemSelection[] =>
    receipt.items.map((i) => ({
      itemName: i.itemName,
      spec: i.spec,
      batchNo: i.batchNo,
      expiryDate: i.expiryDate,
      quantity: i.quantity,
      unit: i.unit,
      unitPrice: i.unitPrice,
      unitValueShare: i.valueShare / i.quantity,
      valueShare: i.valueShare,
    }));

  const seed1PledgeItems = itemsOf(receipt1);
  const seed1RedeemItems: ItemSelection[] = [
    { ...seed1PledgeItems[0], quantity: 6, valueShare: Number((seed1PledgeItems[0].unitValueShare * 6).toFixed(4)) },
    { ...seed1PledgeItems[1], quantity: 2, valueShare: Number((seed1PledgeItems[1].unitValueShare * 2).toFixed(4)) },
  ];
  const seed2PledgeItems = itemsOf(receipt2);

  const mkPledge = (id: string, receipt: typeof receipt1, opts: {
    approved: boolean; approvedAmount: number; released: number; startedDaysAgo: number; approvedDaysAgo?: number;
    /** 演示种子借款定价（已审批记录）：年化利率（%）与借款周期（天），未传用默认 8.5% / 90 天 */
    annualRate?: number; loanTermDays?: number;
  }): PledgeRecord => ({
    id,
    receiptId: receipt.id,
    receiptNo: receipt.receiptNo,
    receiptName: receipt.name,
    tokenAmount: 1,
    valueShare: 100,
    pledgeRate: 70,
    // USDC（USDC）接收钱包地址（演示种子：与数字凭证创建钱包一致）
    stablecoinWalletAddress: MERCHANT_SHARED_ADDRESS,
    approvedAmount: opts.approved ? opts.approvedAmount : 0,
    referenceAmount: opts.approvedAmount,
    releasedHkdap: opts.released,
    approvalStatus: opts.approved ? 'approved' : 'pending',
    lockedItems: itemsOf(receipt),
    termDays: 90,
    // 借款定价（已审批种子记录）：年化利率与借款周期（未审批记录不带，回退池参数）
    annualRate: opts.approved ? (opts.annualRate ?? 8.5) : undefined,
    loanTermDays: opts.approved ? (opts.loanTermDays ?? 90) : undefined,
    startedAt: daysAgo(opts.startedDaysAgo),
    approvedAt: opts.approvedDaysAgo !== undefined ? daysAgo(opts.approvedDaysAgo) : undefined,
    // 已放款的记录补凭证：托管指令转数字凭证入池（RWA 托管系统执行）+ 金融机构管理员钱包放款（V9.0；历史种子回填托管流水号）
    tokenTransferredAt: opts.released > 0 ? daysAgo(Math.max(0, (opts.approvedDaysAgo ?? opts.startedDaysAgo) - 1)) : undefined,
    transferTxHash: opts.released > 0 ? `0x${(opts.approvedAmount || 0).toString(16).padStart(6, '0')}c3d4a5f6e7b8c9d1a2f4e6b8` : undefined,
    transferSignerWallet: opts.released > 0 ? CUSTODY_SYSTEM_OPERATOR : undefined,
    releasedBy: opts.released > 0 ? '金融机构质押池风控岗' : undefined,
    releasedAt: opts.released > 0 ? daysAgo(Math.max(0, (opts.approvedDaysAgo ?? opts.startedDaysAgo) - 1)) : undefined,
  });

  /** 演示新质押流程中间态记录：已审批·待数字凭证入池（whr_008） */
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
    annualRate: 8.5,
    loanTermDays: 90,
    lockedItems: itemsOf(receipt8),
    termDays: 90,
    // USDC（USDC）接收钱包地址（演示种子：与数字凭证创建钱包一致）
    stablecoinWalletAddress: MERCHANT_SHARED_ADDRESS,
    startedAt: daysAgo(3),
    approvedAt: daysAgo(1),
    contractNo: 'HY-PL-2026-0088',
    contractFile: { name: '金融机构质押合同_家纺床品仓单.pdf', size: 1284000 },
  };
  const seedStates: WarehouseTokenizationState[] = [
    {
      receiptId: 'whr_001',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'partially_redeemed',
      ownership: 'issuer',
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      mintDelivery: {
        contractAddress: '0x7f4A9c3dE5b21F8a6C0d94e2B3f5A8d1C6e7B9f3',
        chain: 'starrysea',
        tokenSymbol: 'WHR001',
        mintTxHash: '0x9e2B5d7F1a4C8e3D6b0F2a5C9e7D1b4F8a3E6C9d',
        mintedAmount: 1,
        deliveredWallet: MERCHANT_SHARED_ADDRESS,
        deliveredAt: daysAgo(30),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: { ...mkPledge('plg_seed_001', receipt1, { approved: true, approvedAmount: 22680, released: 22680, startedDaysAgo: 28, approvedDaysAgo: 27 }), tokenAmount: 1, valueShare: 100 },
      // 历史质押两笔（已结清：解押后再质押）+ 当前在押一笔——借款本息多笔折叠演示（V7.14）
      pledgeHistory: [
        { ...mkPledge('plg_seed_001a', receipt1, { approved: true, approvedAmount: 10080, released: 10080, startedDaysAgo: 60, approvedDaysAgo: 59, annualRate: 8, loanTermDays: 45 }), tokenAmount: 0.4, valueShare: 40 },
        { ...mkPledge('plg_seed_001b', receipt1, { approved: true, approvedAmount: 7560, released: 7560, startedDaysAgo: 45, approvedDaysAgo: 44, annualRate: 9, loanTermDays: 60 }), tokenAmount: 0.3, valueShare: 30 },
        { ...mkPledge('plg_seed_001', receipt1, { approved: true, approvedAmount: 22680, released: 22680, startedDaysAgo: 28, approvedDaysAgo: 27 }), tokenAmount: 1, valueShare: 100 },
      ],
      redemptionHistory: [
        {
          id: 'rdm_seed_001c',
          receiptId: 'whr_001',
          receiptNo: receipt1.receiptNo,
          receiptName: receipt1.name,
          redeemedTokenAmount: 0.1,
          redeemedValueShare: 10,
          principalAmount: 2520,
          interestAmount: 4.54,
          repaidAmount: 2524.54,
          approvalStatus: 'cancelled',
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          reviewedAt: daysAgo(8),
          reviewedBy: '金融机构质押池风控岗',
          approvedPrincipal: 2520,
          approvedInterest: 4.54,
          approvedTotalAmount: 2524.54,
          latestRepayDate: daysAgo(7).slice(0, 10),
          rejectReason: undefined,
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
          redeemedTokenAmount: 0.1,
          redeemedValueShare: 10,
          principalAmount: 2520,
          interestAmount: 14.12,
          repaidAmount: 2534.12,
          requestedRepayDate: daysAgo(5).slice(0, 10),
          approvalStatus: 'settled',
          reviewedAt: daysAgo(7),
          reviewedBy: '金融机构质押池风控岗',
          approvedPrincipal: 2520,
          approvedInterest: 14.12,
          approvedTotalAmount: 2534.12,
          latestRepayDate: daysAgo(4).slice(0, 10),
          repaidAt: daysAgo(6),
          repayFromWallet: MERCHANT_SHARED_ADDRESS,
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          settledAt: daysAgo(5),
          returnTxHash: '0x6b2e8d4a1c9f3b7e5a0d8c2f6b4e9a1d7c3f5b8e',
          walletMatched: true,
          instructionWarehouse: 'done',
          instructionPlatform: 'done',
          unlockedItems: seed1RedeemItems,
          redeemedAt: daysAgo(8),
        },
        {
          id: 'rdm_seed_001d',
          receiptId: 'whr_001',
          receiptNo: receipt1.receiptNo,
          receiptName: receipt1.name,
          redeemedTokenAmount: 0.1,
          redeemedValueShare: 10,
          principalAmount: 2520,
          interestAmount: 13.10,
          repaidAmount: 2533.10,
          requestedRepayDate: daysAgo(-3).slice(0, 10),
          approvalStatus: 'pending_review',
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          instructionWarehouse: 'pending',
          instructionPlatform: 'pending',
          unlockedItems: seed1RedeemItems,
          redeemedAt: daysAgo(1),
        },
        {
          id: 'rdm_seed_001e',
          receiptId: 'whr_001',
          receiptNo: receipt1.receiptNo,
          receiptName: receipt1.name,
          redeemedTokenAmount: 0.1,
          redeemedValueShare: 10,
          principalAmount: 2520,
          interestAmount: 12.10,
          repaidAmount: 2532.10,
          requestedRepayDate: daysAgo(2).slice(0, 10),
          approvalStatus: 'approved',
          reviewedAt: daysAgo(3),
          reviewedBy: '金融机构质押池风控岗',
          approvedPrincipal: 2520,
          approvedInterest: 12.10,
          approvedTotalAmount: 2532.10,
          latestRepayDate: daysAgo(-1).slice(0, 10),
          reviewNote: '按申请日计息核定',
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          instructionWarehouse: 'pending',
          instructionPlatform: 'pending',
          unlockedItems: seed1RedeemItems,
          redeemedAt: daysAgo(4),
        },
        {
          id: 'rdm_seed_001f',
          receiptId: 'whr_001',
          receiptNo: receipt1.receiptNo,
          receiptName: receipt1.name,
          redeemedTokenAmount: 0.1,
          redeemedValueShare: 10,
          principalAmount: 2520,
          interestAmount: 13.10,
          repaidAmount: 2533.10,
          requestedRepayDate: daysAgo(5).slice(0, 10),
          approvalStatus: 'repaid',
          reviewedAt: daysAgo(5),
          reviewedBy: '金融机构质押池风控岗',
          approvedPrincipal: 2520,
          approvedInterest: 13.10,
          approvedTotalAmount: 2533.10,
          latestRepayDate: daysAgo(3).slice(0, 10),
          reviewNote: '按申请日计息核定',
          repaidAt: daysAgo(1),
          repayFromWallet: MERCHANT_SHARED_ADDRESS,
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          walletMatched: true,
          instructionWarehouse: 'pending',
          instructionPlatform: 'pending',
          unlockedItems: seed1RedeemItems,
          redeemedAt: daysAgo(6),
        },
        {
          // V8.9：解押驳回终态演示——金融机构核算审核驳回（历史记录页「解押 · 审核被驳回」状态来源）
          id: 'rdm_seed_001g',
          receiptId: 'whr_001',
          receiptNo: receipt1.receiptNo,
          receiptName: receipt1.name,
          redeemedTokenAmount: 0.1,
          redeemedValueShare: 10,
          principalAmount: 2520,
          interestAmount: 12.60,
          repaidAmount: 2532.60,
          requestedRepayDate: daysAgo(1).slice(0, 10),
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          approvalStatus: 'rejected',
          reviewedAt: daysAgo(2),
          reviewedBy: '金融机构质押池风控岗',
          rejectReason: '解押占比超出当前可解押额度，请降低解押数量后重新提交',
          rejectedAt: daysAgo(2),
          instructionWarehouse: 'pending',
          instructionPlatform: 'pending',
          unlockedItems: seed1RedeemItems,
          redeemedAt: daysAgo(3),
        },
      ],
      burnHistory: [],
      lastUpdatedAt: daysAgo(6),
      lastUpdatedBy: '南通仓商户',
    },
    {
      receiptId: 'whr_002',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'accruing',
      ownership: 'issuer',
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      mintDelivery: {
        contractAddress: '0x3c8D2b1F6a4E9d7C5b0A8e2F1d4C7b9A6e3D0F5c',
        chain: 'starrysea',
        tokenSymbol: 'WHR002',
        mintTxHash: '0x5a7C3e9B1d6F8a4E2c7B9d0A3f6C2e8B1d5A7f4E',
        mintedAmount: 1,
        deliveredWallet: MERCHANT_SHARED_ADDRESS,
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
          principalAmount: 14000,
          interestAmount: 47.15,
          repaidAmount: 14047.15,
          approvalStatus: 'cancelled',
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          reviewedAt: daysAgo(5),
          reviewedBy: '金融机构质押池风控岗',
          approvedPrincipal: 14000,
          approvedInterest: 47.15,
          approvedTotalAmount: 14047.15,
          latestRepayDate: daysAgo(4).slice(0, 10),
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
          principalAmount: 14000,
          interestAmount: 3.36,
          repaidAmount: 14003.36,
          requestedRepayDate: daysAgo(1).slice(0, 10),
          // 演示「用户已还款 · 待金融机构人工确认回款」中间态（SCF 解质押信息页「确认回款」按钮入口）
          approvalStatus: 'repaid',
          reviewedAt: daysAgo(2),
          reviewedBy: '金融机构质押池风控岗',
          approvedPrincipal: 14000,
          approvedInterest: 3.36,
          approvedTotalAmount: 14003.36,
          latestRepayDate: daysAgo(0).slice(0, 10),
          reviewNote: '按申请日计息 3 天核定',
          repaidAt: daysAgo(1),
          repayFromWallet: MERCHANT_SHARED_ADDRESS,
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          walletMatched: true,
          instructionWarehouse: 'pending',
          instructionPlatform: 'pending',
          unlockedItems: [seed2PledgeItems[0]],
          redeemedAt: daysAgo(3),
        },
      ],
      burnHistory: [],
      lastUpdatedAt: daysAgo(17),
      lastUpdatedBy: '金融机构质押池风控岗',
    },
    {
      receiptId: 'whr_004',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'redeemed',
      ownership: 'held_by_huiyin',
      transferredToAddress: '0x9A4dE7b1C6f2A8d3E5b0F7c9A2e4D6b8F1a3C5e7',
      transferredAt: new Date(Date.now() - 12 * 86400000).toISOString(),
      issuerWalletAddress: '0x5tR28e4B1aC73F9d26E80b5K9m4A3c7D1f6E2b9a',
      mintDelivery: {
        contractAddress: '0xe1D4a7B2c9F3e6A1d8C5b2F7a4E9d1C6b3A8f5E2',
        chain: 'starrysea',
        tokenSymbol: 'WHR004',
        mintTxHash: '0x2b8E5d1A7c4F9e3B6d2A8f5C1e7B4d9A3f6C2e8B',
        mintedAmount: 1,
        deliveredWallet: '0x5tR28e4B1aC73F9d26E80b5K9m4A3c7D1f6E2b9a',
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
      lastUpdatedBy: '金融机构质押池（到期处置）',
    },
    {
      receiptId: 'whr_005',
      alternativeListingStatus: 'pending_deployment',
      pledgeStatus: 'available',
      ownership: 'issuer',
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      pledgeHistory: [],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(1),
      lastUpdatedBy: '南通仓商户',
    },
    {
      receiptId: 'whr_008',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'approved',
      ownership: 'issuer',
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      mintDelivery: {
        contractAddress: '0xd4F9a2C7e1B8f5D6c3A0e9b2F7d5C8a1B4e6F0d3c',
        chain: 'starrysea',
        tokenSymbol: 'WHR008',
        mintTxHash: '0x2b8D5f9C4a7E1d6B3f0A8c5E2d9B7a4F1c6D8e0',
        mintedAmount: 1,
        deliveredWallet: MERCHANT_SHARED_ADDRESS,
        deliveredAt: daysAgo(4),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: seed8Pledge,
      pledgeHistory: [seed8Pledge],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(1),
      lastUpdatedBy: '金融机构质押池风控岗',
    },
    {
      receiptId: 'whr_010',
      alternativeListingStatus: 'deploying',
      pledgeStatus: 'available',
      ownership: 'issuer',
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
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
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      pledgeHistory: [],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(3),
      lastUpdatedBy: 'Starry 合约技术服务机构 · 孙工',
    },
    {
      // 服装辅料仓单：已交付 · 从未质押——扩充「发起质押」演示起点（可质押列表）
      receiptId: 'whr_007',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'available',
      ownership: 'issuer',
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      mintDelivery: {
        contractAddress: '0x5d9C3f7A2b6E8d1B4a0F5c8E3b7D2a9F6c1E4b8A',
        chain: 'starrysea',
        tokenSymbol: 'WHR007',
        mintTxHash: '0x2b8e5c1f9a4d7e3b6c0f2a8d5e1b7c4a9f3d6e2b',
        mintedAmount: 1,
        deliveredWallet: MERCHANT_SHARED_ADDRESS,
        deliveredAt: daysAgo(9),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledgeHistory: [],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(9),
      lastUpdatedBy: 'Starry 合约技术服务机构 · 孙工',
    },
    {
      receiptId: 'whr_012',
      alternativeListingStatus: 'mint_failed',
      pledgeStatus: 'available',
      ownership: 'issuer',
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      pledgeHistory: [],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(1),
      lastUpdatedBy: '合约技术服务机构（创建失败）',
    },
    {
      receiptId: 'whr_013',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'redeemed',
      ownership: 'issuer',
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      mintDelivery: {
        contractAddress: '0x4aB6C8d1e2F9a3b7C5d0E8f1A4c7B2e9D3f6A5c1',
        chain: 'starrysea',
        tokenSymbol: 'WHR013',
        mintTxHash: '0x9d1F3c6A8b4E2d7C5a9B1f8e3D6c4A2b7F9e1D0',
        mintedAmount: 1,
        deliveredWallet: MERCHANT_SHARED_ADDRESS,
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
          principalAmount: 28000,
          interestAmount: 51.78,
          repaidAmount: 28051.78,
          requestedRepayDate: daysAgo(2).slice(0, 10),
          approvalStatus: 'settled',
          reviewedAt: daysAgo(4),
          reviewedBy: '金融机构质押池风控岗',
          approvedPrincipal: 28000,
          approvedInterest: 51.78,
          approvedTotalAmount: 28051.78,
          latestRepayDate: daysAgo(1).slice(0, 10),
          repaidAt: daysAgo(3),
          repayFromWallet: MERCHANT_SHARED_ADDRESS,
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          settledAt: daysAgo(2),
          returnTxHash: '0x3e8b1d6a4f9c2e7b5a0d3f8c1e6b4a9d2f7c5e3b',
          walletMatched: true,
          instructionWarehouse: 'done',
          instructionPlatform: 'done',
          unlockedItems: itemsOf(receipt13),
          redeemedAt: daysAgo(5),
        },
      ],
      burnHistory: [],
      lastUpdatedAt: daysAgo(2),
      lastUpdatedBy: '南通仓商户',
    },
    {
      receiptId: 'whr_014',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'burned',
      ownership: 'issuer',
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      mintDelivery: {
        contractAddress: '0xc7E3a1B5f9D4e8A2c6Fb1d9C4e7A3f6B2d1E8c5A',
        chain: 'starrysea',
        tokenSymbol: 'WHR014',
        mintTxHash: '0x6a2E8c4B7d1F9a3D5b0C8e2A4f6d9B1c7E3a5F0',
        mintedAmount: 1,
        deliveredWallet: MERCHANT_SHARED_ADDRESS,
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
      lastUpdatedBy: '南通仓商户',
    },
    {
      receiptId: 'whr_015',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 're_pledged',
      ownership: 'issuer',
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      mintDelivery: {
        contractAddress: '0x2d8F6c1A4e7B9d3C5f0A2b8E6c1F4a9D7b3C5e8',
        chain: 'starrysea',
        tokenSymbol: 'WHR015',
        mintTxHash: '0x8c4A2f7B1e6D9a3C5b0E8f4d7A2c9B6e3F1d8a5',
        mintedAmount: 1,
        deliveredWallet: MERCHANT_SHARED_ADDRESS,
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
          principalAmount: 35000,
          interestAmount: 2.33,
          repaidAmount: 35002.33,
          requestedRepayDate: daysAgo(12).slice(0, 10),
          approvalStatus: 'settled',
          reviewedAt: daysAgo(14),
          reviewedBy: '金融机构质押池风控岗',
          approvedPrincipal: 35000,
          approvedInterest: 2.33,
          approvedTotalAmount: 35002.33,
          latestRepayDate: daysAgo(11).slice(0, 10),
          repaidAt: daysAgo(13),
          repayFromWallet: MERCHANT_SHARED_ADDRESS,
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          settledAt: daysAgo(12),
          returnTxHash: '0x5a8c2e6f9b3d1a7c4e0f8b2d5a9c6e1f3b7d4a8c',
          walletMatched: true,
          instructionWarehouse: 'done',
          instructionPlatform: 'done',
          unlockedItems: itemsOf(receipt15),
          redeemedAt: daysAgo(15),
        },
      ],
      burnHistory: [],
      lastUpdatedAt: daysAgo(9),
      lastUpdatedBy: '南通仓商户',
    },
    {
      receiptId: 'whr_016',
      alternativeListingStatus: 'delivered_to_issuer',
      // 驳回即解锁（V2.1）：审核未通过 → 保税仓解锁回「可质押」，卡片显示驳回横幅（修改重提）
      pledgeStatus: 'available',
      ownership: 'issuer',
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      mintDelivery: {
        contractAddress: '0x9c5E2b7A4f1D8a6C3b0F9e2A5d7B4c1E8a3F6d0C',
        chain: 'starrysea',
        tokenSymbol: 'WHR016',
        mintTxHash: '0x4e7C1a9F2b6D8c3A5e0B7f4d9A2c6E1b8F3a5D0c',
        mintedAmount: 1,
        deliveredWallet: MERCHANT_SHARED_ADDRESS,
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
      lastUpdatedBy: '金融机构质押池风控岗',
    },
    {
      receiptId: 'whr_018',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'redeemed',
      ownership: 'held_by_huiyin',
      transferredToAddress: '0x9A4dE7b1C6f2A8d3E5b0F7c9A2e4D6b8F1a3C5e7',
      transferredAt: new Date(Date.now() - 12 * 86400000).toISOString(),
      heldPledgeReleased: true,
      issuerWalletAddress: '0x5tR28e4B1aC73F9d26E80b5K9m4A3c7D1f6E2b9a',
      mintDelivery: {
        contractAddress: '0x8c1F4b7A2e6D9a3C5b0E8f1d4A7c2B9e6F3a8D0c',
        chain: 'starrysea',
        tokenSymbol: 'WHR018',
        mintTxHash: '0x3a9C6e1B8d4F7a2C5b0E9f3A6d8C1b4E7a2F5d9B',
        mintedAmount: 1,
        deliveredWallet: '0x5tR28e4B1aC73F9d26E80b5K9m4A3c7D1f6E2b9a',
        deliveredAt: daysAgo(210),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: mkPledge('plg_seed_018', receipt18, { approved: true, approvedAmount: 21840, released: 21840, startedDaysAgo: 205, approvedDaysAgo: 204 }),
      pledgeHistory: [mkPledge('plg_seed_018', receipt18, { approved: true, approvedAmount: 21840, released: 21840, startedDaysAgo: 205, approvedDaysAgo: 204 })],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(3),
      lastUpdatedBy: '金融机构质押池（解锁仓库）',
    },
    {
      receiptId: 'whr_019',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'burned',
      ownership: 'held_by_huiyin',
      transferredToAddress: '0x9A4dE7b1C6f2A8d3E5b0F7c9A2e4D6b8F1a3C5e7',
      transferredAt: new Date(Date.now() - 12 * 86400000).toISOString(),
      heldPledgeReleased: true,
      issuerWalletAddress: '0x5tR28e4B1aC73F9d26E80b5K9m4A3c7D1f6E2b9a',
      mintDelivery: {
        contractAddress: '0x2e6A9d3B8c5F1a7D4b0E9c2A5f7d1B4e8C3a6F0d',
        chain: 'starrysea',
        tokenSymbol: 'WHR019',
        mintTxHash: '0x7b1D6e3A9c4F8a2B5d0E7c3A6f9C2b1E4d7A8c5B',
        mintedAmount: 1,
        deliveredWallet: '0x5tR28e4B1aC73F9d26E80b5K9m4A3c7D1f6E2b9a',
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
      lastUpdatedBy: '金融机构质押池（到期处置）',
    },
    {
      receiptId: 'whr_020',
      alternativeListingStatus: 'delivered_to_issuer',
      pledgeStatus: 'pledged',
      ownership: 'issuer',
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      mintDelivery: {
        contractAddress: '0x5f1A8c3B9e2D6a4C7b0E5f8A3d1C6b9E4a7F2d0c',
        chain: 'starrysea',
        tokenSymbol: 'WHR020',
        mintTxHash: '0x1a9C4e8B3d6F5a2C7b0E9f1A4c8D3b6F5a9E2c7',
        mintedAmount: 1,
        deliveredWallet: MERCHANT_SHARED_ADDRESS,
        deliveredAt: daysAgo(5),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: mkPledge('plg_seed_020', receipt20, { approved: false, approvedAmount: 18200, released: 0, startedDaysAgo: 3 }),
      pledgeHistory: [mkPledge('plg_seed_020', receipt20, { approved: false, approvedAmount: 18200, released: 0, startedDaysAgo: 3 })],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(3),
      lastUpdatedBy: '南通仓商户',
    },
    {
      receiptId: 'whr_021',
      alternativeListingStatus: 'delivered_to_issuer',
      // 演示「数字化凭证已入池 · 待金融机构放款」中间态（SCF 质押信息「确认放款」按钮入口：钱包签名转账 USDC）
      pledgeStatus: 'transferred',
      ownership: 'issuer',
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      mintDelivery: {
        contractAddress: '0x2e7B9d4A6f1C3a8E5b0D6c9F2a4B7e1C8d3A5f0b',
        chain: 'starrysea',
        tokenSymbol: 'WHR021',
        mintTxHash: '0x9c2A5e7B1d4F8a3C6b0E2f5A9d7C1b4E8a6F3c5',
        mintedAmount: 1,
        deliveredWallet: MERCHANT_SHARED_ADDRESS,
        deliveredAt: daysAgo(6),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      },
      pledge: {
        ...mkPledge('plg_seed_021', receipt21, { approved: true, approvedAmount: 28560, released: 0, startedDaysAgo: 4, approvedDaysAgo: 3 }),
        materialsLockedAt: daysAgo(3),
        // V9.57 双人复核留痕（种子补：该演示单走完初审+复核，退回后业务主管才能看到复核待办）
        firstReviewedBy: '运营专员',
        firstReviewedAt: daysAgo(3.5),
        firstReviewedPosition: 'ops_specialist',
        approvedBy: '业务主管',
        approvedPosition: 'biz_supervisor',
        // 入池三件套（商户确认质押 · 托管系统执行）
        tokenTransferredAt: daysAgo(1),
        transferTxHash: '0x8f3d6b9c2a5e1f7b4d0c8a3e6f9b2d5c1a7e4f8b',
        transferSignerWallet: CUSTODY_SYSTEM_OPERATOR,
      },
      pledgeHistory: [
        {
          ...mkPledge('plg_seed_021', receipt21, { approved: true, approvedAmount: 28560, released: 0, startedDaysAgo: 4, approvedDaysAgo: 3 }),
          materialsLockedAt: daysAgo(3),
          firstReviewedBy: '运营专员',
          firstReviewedAt: daysAgo(3.5),
          firstReviewedPosition: 'ops_specialist',
          approvedBy: '业务主管',
          approvedPosition: 'biz_supervisor',
          tokenTransferredAt: daysAgo(1),
          transferTxHash: '0x8f3d6b9c2a5e1f7b4d0c8a3e6f9b2d5c1a7e4f8b',
          transferSignerWallet: CUSTODY_SYSTEM_OPERATOR,
        },
      ],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(1),
      lastUpdatedBy: '金融机构业务主管',
    },
    // ── 演示扩充批：6 张从未质押（可质押）+ 6 张已放款计息中（可解押），数据干净无历史噪音 ──
    ...demoReceipts.map((receipt, idx) => {
      const id = receipt.id;
      const seq = id.replace('whr_', '');
      const isPledgeable = idx < 6; // 101~106 可质押；107~112 已放款计息中
      const mintDaysAgo = 20 - idx;
      const mintDelivery = {
        contractAddress: `0xd${seq}a4C9f2E7b1D8a3F6c0E5b9A2d7F4c1B8e3A6f9C`,
        chain: 'starrysea' as const,
        tokenSymbol: `WHR${seq}`,
        mintTxHash: `0x${seq}d4a9c2f7e1b6d3a8c5f0e9b4d7a2c6f1e8b3d5a9`,
        mintedAmount: 1,
        deliveredWallet: MERCHANT_SHARED_ADDRESS,
        deliveredAt: daysAgo(mintDaysAgo),
        deliveredBy: 'Starry 合约技术服务机构 · 孙工',
      };
      if (isPledgeable) {
        // whr_105：保税仓锁仓失败（提交即锁仓 → 仓库异步回执失败 → 货物回「可质押」，SCF 不生成记录不可见）
        if (id === 'whr_105') {
          const lockFailedPledge: PledgeRecord = {
            ...mkPledge(`plg_seed_${seq}`, receipt, { approved: false, approvedAmount: Math.round(receipt.totalValue * 0.7), released: 0, startedDaysAgo: 1 }),
            lockStatus: 'failed',
            lockFailReason: '保税仓系统锁仓回执超时，自动重试 3 次仍失败（勃艮第白批次 B2026-34-44 库存占用冲突）',
            lockFailedAt: daysAgo(1),
          };
          return {
            receiptId: id,
            alternativeListingStatus: 'delivered_to_issuer' as const,
            pledgeStatus: 'available' as const,
            ownership: 'issuer' as const,
            issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
            mintDelivery,
            pledge: lockFailedPledge,
            pledgeHistory: [lockFailedPledge],
            redemptionHistory: [],
            burnHistory: [],
            lastUpdatedAt: daysAgo(1),
            lastUpdatedBy: '保税仓系统（锁仓失败回执）',
          };
        }
        // whr_102：质押审批中（已提交质押申请，待金融机构审批）
        if (id === 'whr_102') {
          const pledgePending = mkPledge(`plg_seed_${seq}`, receipt, { approved: false, approvedAmount: Math.round(receipt.totalValue * 0.7), released: 0, startedDaysAgo: 2 });
          return {
            receiptId: id,
            alternativeListingStatus: 'delivered_to_issuer' as const,
            pledgeStatus: 'pledged' as const,
            ownership: 'issuer' as const,
            issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
            mintDelivery,
            pledge: pledgePending,
            pledgeHistory: [pledgePending],
            redemptionHistory: [],
            burnHistory: [],
            lastUpdatedAt: daysAgo(1),
            lastUpdatedBy: '南通仓商户',
          };
        }
        // whr_103：待数字凭证入池（质押审批通过，待用户签名转数字凭证入池）
        if (id === 'whr_103') {
          const pledgeApproved = mkPledge(`plg_seed_${seq}`, receipt, { approved: true, approvedAmount: Math.round(receipt.totalValue * 0.7), released: 0, startedDaysAgo: 4, approvedDaysAgo: 2 });
          return {
            receiptId: id,
            alternativeListingStatus: 'delivered_to_issuer' as const,
            pledgeStatus: 'approved' as const,
            ownership: 'issuer' as const,
            issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
            mintDelivery,
            pledge: pledgeApproved,
            pledgeHistory: [pledgeApproved],
            redemptionHistory: [],
            burnHistory: [],
            lastUpdatedAt: daysAgo(1),
            lastUpdatedBy: '金融机构质押池风控岗',
          };
        }
        return {
          receiptId: id,
          alternativeListingStatus: 'delivered_to_issuer' as const,
          pledgeStatus: 'available' as const,
          ownership: 'issuer' as const,
          issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
          mintDelivery,
          pledgeHistory: [],
          redemptionHistory: [],
          burnHistory: [],
          lastUpdatedAt: daysAgo(mintDaysAgo),
          lastUpdatedBy: 'Starry 合约技术服务机构 · 孙工',
        };
      }
      // 已放款计息中（可解押）：审批 → 签名入池 → 金融机构放款全链凭证齐全
      const approvedAmount = Math.round(receipt.totalValue * 0.7);
      const pledge = {
        ...mkPledge(`plg_seed_${seq}`, receipt, { approved: true, approvedAmount, released: approvedAmount, startedDaysAgo: mintDaysAgo - 3, approvedDaysAgo: mintDaysAgo - 5 }),
        tokenTransferredAt: daysAgo(mintDaysAgo - 4),
        transferTxHash: `0x${seq}b7e2d9a4c1f6e3b8d5a0c7f2e9d4b1a6c3f8e2d5b`,
        transferSignerWallet: CUSTODY_SYSTEM_OPERATOR,
      };
      // 解质押在途演示数据（覆盖三种在途状态，各 2 条）：
      //  107,109 = 已审批待还款(approved) · 108,111 = 解质押审批中(pending_review) · 110,112 = 待金融机构确认回款(repaid)
      const interestEst = Number((approvedAmount * 0.073 * (mintDaysAgo - 5) / 365).toFixed(2));
      const redemptionInflight: RedemptionRecord[] = (() => {
        if (id === 'whr_107' || id === 'whr_109') {
          // 已审批待还款：金融机构核算审核通过，待用户确认还款
          return [{
            id: `rdm_seed_${seq}_approved`,
            receiptId: id,
            receiptNo: receipt.receiptNo,
            receiptName: receipt.name,
            redeemedTokenAmount: 1,
            redeemedValueShare: 100,
            principalAmount: approvedAmount,
            interestAmount: interestEst,
            repaidAmount: Number((approvedAmount + interestEst).toFixed(2)),
            requestedRepayDate: daysAgo(2).slice(0, 10),
            repayWalletAddress: MERCHANT_SHARED_ADDRESS,
            approvalStatus: 'approved' as const,
            reviewedAt: daysAgo(1),
            reviewedBy: '金融机构质押池风控岗',
            approvedPrincipal: approvedAmount,
            approvedInterest: interestEst,
            approvedTotalAmount: Number((approvedAmount + interestEst).toFixed(2)),
            latestRepayDate: daysAgo(-5).slice(0, 10),
            reviewNote: '按申请日计息核定，请于最晚还款日前确认还款',
            instructionWarehouse: 'pending' as const,
            instructionPlatform: 'pending' as const,
            unlockedItems: itemsOf(receipt),
            redeemedAt: daysAgo(3),
          }];
        }
        if (id === 'whr_108') {
          // 解质押审批中：用户已提交解质押申请，待金融机构管理员核算审核
          return [{
            id: `rdm_seed_${seq}_pending`,
            receiptId: id,
            receiptNo: receipt.receiptNo,
            receiptName: receipt.name,
            redeemedTokenAmount: 1,
            redeemedValueShare: 100,
            principalAmount: approvedAmount,
            interestAmount: interestEst,
            repaidAmount: Number((approvedAmount + interestEst).toFixed(2)),
            requestedRepayDate: daysAgo(-3).slice(0, 10),
            repayWalletAddress: MERCHANT_SHARED_ADDRESS,
            approvalStatus: 'pending_review' as const,
            instructionWarehouse: 'pending' as const,
            instructionPlatform: 'pending' as const,
            unlockedItems: itemsOf(receipt),
            redeemedAt: daysAgo(1),
          }];
        }
        if (id === 'whr_110') {
          // 待金融机构确认回款：用户已确认还款，本息已转入质押池，待金融机构人工确认回款
          return [{
            id: `rdm_seed_${seq}_repaid`,
            receiptId: id,
            receiptNo: receipt.receiptNo,
            receiptName: receipt.name,
            redeemedTokenAmount: 1,
            redeemedValueShare: 100,
            principalAmount: approvedAmount,
            interestAmount: interestEst,
            repaidAmount: Number((approvedAmount + interestEst).toFixed(2)),
            requestedRepayDate: daysAgo(3).slice(0, 10),
            repayWalletAddress: MERCHANT_SHARED_ADDRESS,
            approvalStatus: 'repaid' as const,
            reviewedAt: daysAgo(4),
            reviewedBy: '金融机构质押池风控岗',
            approvedPrincipal: approvedAmount,
            approvedInterest: interestEst,
            approvedTotalAmount: Number((approvedAmount + interestEst).toFixed(2)),
            latestRepayDate: daysAgo(1).slice(0, 10),
            reviewNote: '按申请日计息核定',
            repaidAt: daysAgo(1),
            repayFromWallet: MERCHANT_SHARED_ADDRESS,
            walletMatched: true,
            instructionWarehouse: 'pending' as const,
            instructionPlatform: 'pending' as const,
            unlockedItems: itemsOf(receipt),
            redeemedAt: daysAgo(5),
          }];
        }
        if (id === 'whr_111') {
          // 解质押审批中：用户已提交解质押申请，待金融机构管理员核算审核
          return [{
            id: `rdm_seed_${seq}_pending`,
            receiptId: id,
            receiptNo: receipt.receiptNo,
            receiptName: receipt.name,
            redeemedTokenAmount: 1,
            redeemedValueShare: 100,
            principalAmount: approvedAmount,
            interestAmount: interestEst,
            repaidAmount: Number((approvedAmount + interestEst).toFixed(2)),
            requestedRepayDate: daysAgo(-2).slice(0, 10),
            repayWalletAddress: MERCHANT_SHARED_ADDRESS,
            approvalStatus: 'pending_review' as const,
            instructionWarehouse: 'pending' as const,
            instructionPlatform: 'pending' as const,
            unlockedItems: itemsOf(receipt),
            redeemedAt: daysAgo(1),
          }];
        }
        if (id === 'whr_112') {
          // 待金融机构确认回款：用户已确认还款，本息已转入质押池，待金融机构人工确认回款
          return [{
            id: `rdm_seed_${seq}_repaid`,
            receiptId: id,
            receiptNo: receipt.receiptNo,
            receiptName: receipt.name,
            redeemedTokenAmount: 1,
            redeemedValueShare: 100,
            principalAmount: approvedAmount,
            interestAmount: interestEst,
            repaidAmount: Number((approvedAmount + interestEst).toFixed(2)),
            requestedRepayDate: daysAgo(4).slice(0, 10),
            repayWalletAddress: MERCHANT_SHARED_ADDRESS,
            approvalStatus: 'repaid' as const,
            reviewedAt: daysAgo(3),
            reviewedBy: '金融机构质押池风控岗',
            approvedPrincipal: approvedAmount,
            approvedInterest: interestEst,
            approvedTotalAmount: Number((approvedAmount + interestEst).toFixed(2)),
            latestRepayDate: daysAgo(0).slice(0, 10),
            reviewNote: '按申请日计息核定',
            repaidAt: daysAgo(1),
            repayFromWallet: MERCHANT_SHARED_ADDRESS,
            walletMatched: true,
            instructionWarehouse: 'pending' as const,
            instructionPlatform: 'pending' as const,
            unlockedItems: itemsOf(receipt),
            redeemedAt: daysAgo(4),
          }];
        }
        return [];
      })();
      return {
        receiptId: id,
        alternativeListingStatus: 'delivered_to_issuer' as const,
        pledgeStatus: 'accruing' as const,
        ownership: 'issuer' as const,
        issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
        mintDelivery,
        pledge,
        pledgeHistory: [pledge],
        redemptionHistory: redemptionInflight,
        burnHistory: [],
        lastUpdatedAt: daysAgo(1),
        lastUpdatedBy: '金融机构质押池风控岗',
      };
    }),
    // ── 部分质押/部分解质押演示批（6 张多数字凭证仓单 whr_118~123，展示部分质押/部分解质押各种状态）──
    // whr_118：3 创建 2 质押计息中 · 1 可质押（部分质押 · 计息中）
    (() => {
      const r = receipt118;
      const approved = Math.round(r.totalValue * 0.7 * (2 / 3));
      const pledge = {
        ...mkPledge('plg_seed_118', r, { approved: true, approvedAmount: approved, released: approved, startedDaysAgo: 12, approvedDaysAgo: 10 }),
        tokenAmount: 0.6667,
        valueShare: 66.67,
        tokenTransferredAt: daysAgo(11),
        transferTxHash: '0x118b7e2d9a4c1f6e3b8d5a0c7f2e9d4b1a6c3f8e2d5b',
        transferSignerWallet: CUSTODY_SYSTEM_OPERATOR,
      };
      return {
        receiptId: 'whr_118',
        alternativeListingStatus: 'delivered_to_issuer' as const,
        pledgeStatus: 'accruing' as const,
        ownership: 'issuer' as const,
        issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
        mintDelivery: {
          contractAddress: '0xe18a4C9f2E7b1D8a3F6c0E5b9A2d7F4c1B8e3A6f9C',
          chain: 'starrysea' as const,
          tokenSymbol: 'WHR118',
          mintTxHash: '0x118d4a9c2f7e1b6d3a8c5f0e9b4d7a2c6f1e8b3d5a9',
          mintedAmount: 1,
          deliveredWallet: MERCHANT_SHARED_ADDRESS,
          deliveredAt: daysAgo(15),
          deliveredBy: 'Starry 合约技术服务机构 · 孙工',
        },
        pledge,
        pledgeHistory: [pledge],
        redemptionHistory: [],
        burnHistory: [],
        lastUpdatedAt: daysAgo(1),
        lastUpdatedBy: '金融机构质押池风控岗',
      };
    })(),
    // whr_119：2 创建 1 质押审批中 · 1 可质押（部分质押 · 质押审批中）
    (() => {
      const r = receipt119;
      const refAmount = Math.round(r.totalValue * 0.7 * 0.5);
      const pledge = {
        ...mkPledge('plg_seed_119', r, { approved: false, approvedAmount: refAmount, released: 0, startedDaysAgo: 2 }),
        tokenAmount: 0.5,
        valueShare: 50,
      };
      return {
        receiptId: 'whr_119',
        alternativeListingStatus: 'delivered_to_issuer' as const,
        pledgeStatus: 'pledged' as const,
        ownership: 'issuer' as const,
        issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
        mintDelivery: {
          contractAddress: '0xe19a4C9f2E7b1D8a3F6c0E5b9A2d7F4c1B8e3A6f9C',
          chain: 'starrysea' as const,
          tokenSymbol: 'WHR119',
          mintTxHash: '0x119d4a9c2f7e1b6d3a8c5f0e9b4d7a2c6f1e8b3d5a9',
          mintedAmount: 1,
          deliveredWallet: MERCHANT_SHARED_ADDRESS,
          deliveredAt: daysAgo(14),
          deliveredBy: 'Starry 合约技术服务机构 · 孙工',
        },
        pledge,
        pledgeHistory: [pledge],
        redemptionHistory: [],
        burnHistory: [],
        lastUpdatedAt: daysAgo(1),
        lastUpdatedBy: '南通仓商户',
      };
    })(),
    // whr_120：2 创建 1 审批通过待入池 · 1 可质押（部分质押 · 待数字凭证入池）
    (() => {
      const r = receipt120;
      const approved = Math.round(r.totalValue * 0.7 * 0.5);
      const pledge = {
        ...mkPledge('plg_seed_120', r, { approved: true, approvedAmount: approved, released: 0, startedDaysAgo: 4, approvedDaysAgo: 2 }),
        tokenAmount: 0.5,
        valueShare: 50,
      };
      return {
        receiptId: 'whr_120',
        alternativeListingStatus: 'delivered_to_issuer' as const,
        pledgeStatus: 'approved' as const,
        ownership: 'issuer' as const,
        issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
        mintDelivery: {
          contractAddress: '0xe20a4C9f2E7b1D8a3F6c0E5b9A2d7F4c1B8e3A6f9C',
          chain: 'starrysea' as const,
          tokenSymbol: 'WHR120',
          mintTxHash: '0x120d4a9c2f7e1b6d3a8c5f0e9b4d7a2c6f1e8b3d5a9',
          mintedAmount: 1,
          deliveredWallet: MERCHANT_SHARED_ADDRESS,
          deliveredAt: daysAgo(13),
          deliveredBy: 'Starry 合约技术服务机构 · 孙工',
        },
        pledge,
        pledgeHistory: [pledge],
        redemptionHistory: [],
        burnHistory: [],
        lastUpdatedAt: daysAgo(1),
        lastUpdatedBy: '金融机构质押池风控岗',
      };
    })(),
    // whr_121：2 创建 2 质押计息中 · 1 数字凭证解质押审批中（部分解质押 · 计息中 + 解质押审批中）
    (() => {
      const r = receipt121;
      const approved = Math.round(r.totalValue * 0.7);
      const interest = Number((approved * 0.073 * 10 / 365).toFixed(2));
      const halfP = Math.round(approved / 2);
      const halfI = Number((interest / 2).toFixed(2));
      const pledge = {
        ...mkPledge('plg_seed_121', r, { approved: true, approvedAmount: approved, released: approved, startedDaysAgo: 12, approvedDaysAgo: 10 }),
        tokenAmount: 1,
        valueShare: 100,
        tokenTransferredAt: daysAgo(11),
        transferTxHash: '0x121b7e2d9a4c1f6e3b8d5a0c7f2e9d4b1a6c3f8e2d5b',
        transferSignerWallet: CUSTODY_SYSTEM_OPERATOR,
      };
      return {
        receiptId: 'whr_121',
        alternativeListingStatus: 'delivered_to_issuer' as const,
        pledgeStatus: 'accruing' as const,
        ownership: 'issuer' as const,
        issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
        mintDelivery: {
          contractAddress: '0xe21a4C9f2E7b1D8a3F6c0E5b9A2d7F4c1B8e3A6f9C',
          chain: 'starrysea' as const,
          tokenSymbol: 'WHR121',
          mintTxHash: '0x121d4a9c2f7e1b6d3a8c5f0e9b4d7a2c6f1e8b3d5a9',
          mintedAmount: 1,
          deliveredWallet: MERCHANT_SHARED_ADDRESS,
          deliveredAt: daysAgo(15),
          deliveredBy: 'Starry 合约技术服务机构 · 孙工',
        },
        pledge,
        pledgeHistory: [pledge],
        redemptionHistory: [{
          id: 'rdm_seed_121_pending',
          receiptId: 'whr_121',
          receiptNo: r.receiptNo,
          receiptName: r.name,
          redeemedTokenAmount: 0.5,
          redeemedValueShare: 50,
          principalAmount: halfP,
          interestAmount: halfI,
          repaidAmount: Number((halfP + halfI).toFixed(2)),
          requestedRepayDate: daysAgo(-2).slice(0, 10),
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          approvalStatus: 'pending_review' as const,
          instructionWarehouse: 'pending' as const,
          instructionPlatform: 'pending' as const,
          unlockedItems: itemsOf(r),
          redeemedAt: daysAgo(1),
        }],
        burnHistory: [],
        lastUpdatedAt: daysAgo(1),
        lastUpdatedBy: '金融机构质押池风控岗',
      };
    })(),
    // whr_122：2 创建 2 质押计息中 · 1 数字凭证待金融机构确认回款（部分解质押 · 计息中 + 待金融机构确认回款）
    (() => {
      const r = receipt122;
      const approved = Math.round(r.totalValue * 0.7);
      const interest = Number((approved * 0.073 * 10 / 365).toFixed(2));
      const halfP = Math.round(approved / 2);
      const halfI = Number((interest / 2).toFixed(2));
      const pledge = {
        ...mkPledge('plg_seed_122', r, { approved: true, approvedAmount: approved, released: approved, startedDaysAgo: 12, approvedDaysAgo: 10 }),
        tokenAmount: 1,
        valueShare: 100,
        tokenTransferredAt: daysAgo(11),
        transferTxHash: '0x122b7e2d9a4c1f6e3b8d5a0c7f2e9d4b1a6c3f8e2d5b',
        transferSignerWallet: CUSTODY_SYSTEM_OPERATOR,
      };
      return {
        receiptId: 'whr_122',
        alternativeListingStatus: 'delivered_to_issuer' as const,
        pledgeStatus: 'accruing' as const,
        ownership: 'issuer' as const,
        issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
        mintDelivery: {
          contractAddress: '0xe22a4C9f2E7b1D8a3F6c0E5b9A2d7F4c1B8e3A6f9C',
          chain: 'starrysea' as const,
          tokenSymbol: 'WHR122',
          mintTxHash: '0x122d4a9c2f7e1b6d3a8c5f0e9b4d7a2c6f1e8b3d5a9',
          mintedAmount: 1,
          deliveredWallet: MERCHANT_SHARED_ADDRESS,
          deliveredAt: daysAgo(15),
          deliveredBy: 'Starry 合约技术服务机构 · 孙工',
        },
        pledge,
        pledgeHistory: [pledge],
        redemptionHistory: [{
          id: 'rdm_seed_122_repaid',
          receiptId: 'whr_122',
          receiptNo: r.receiptNo,
          receiptName: r.name,
          redeemedTokenAmount: 0.5,
          redeemedValueShare: 50,
          principalAmount: halfP,
          interestAmount: halfI,
          repaidAmount: Number((halfP + halfI).toFixed(2)),
          requestedRepayDate: daysAgo(4).slice(0, 10),
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          approvalStatus: 'repaid' as const,
          reviewedAt: daysAgo(3),
          reviewedBy: '金融机构质押池风控岗',
          approvedPrincipal: halfP,
          approvedInterest: halfI,
          approvedTotalAmount: Number((halfP + halfI).toFixed(2)),
          latestRepayDate: daysAgo(0).slice(0, 10),
          reviewNote: '按申请日计息核定',
          repaidAt: daysAgo(1),
          repayFromWallet: MERCHANT_SHARED_ADDRESS,
          walletMatched: true,
          instructionWarehouse: 'pending' as const,
          instructionPlatform: 'pending' as const,
          unlockedItems: itemsOf(r),
          redeemedAt: daysAgo(4),
        }],
        burnHistory: [],
        lastUpdatedAt: daysAgo(1),
        lastUpdatedBy: '金融机构质押池风控岗',
      };
    })(),
    // whr_123：2 创建 2 质押 · 1 数字凭证已解押结算 · 1 仍在计息（部分解质押 · 已解押 + 计息中）
    (() => {
      const r = receipt123;
      const approved = Math.round(r.totalValue * 0.7);
      const interest = Number((approved * 0.073 * 8 / 365).toFixed(2));
      const halfP = Math.round(approved / 2);
      const halfI = Number((interest / 2).toFixed(2));
      const pledge = {
        ...mkPledge('plg_seed_123', r, { approved: true, approvedAmount: approved, released: approved, startedDaysAgo: 12, approvedDaysAgo: 10 }),
        tokenAmount: 1,
        valueShare: 100,
        tokenTransferredAt: daysAgo(11),
        transferTxHash: '0x123b7e2d9a4c1f6e3b8d5a0c7f2e9d4b1a6c3f8e2d5b',
        transferSignerWallet: CUSTODY_SYSTEM_OPERATOR,
      };
      return {
        receiptId: 'whr_123',
        alternativeListingStatus: 'delivered_to_issuer' as const,
        pledgeStatus: 'partially_redeemed' as const,
        ownership: 'issuer' as const,
        issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
        mintDelivery: {
          contractAddress: '0xe23a4C9f2E7b1D8a3F6c0E5b9A2d7F4c1B8e3A6f9C',
          chain: 'starrysea' as const,
          tokenSymbol: 'WHR123',
          mintTxHash: '0x123d4a9c2f7e1b6d3a8c5f0e9b4d7a2c6f1e8b3d5a9',
          mintedAmount: 1,
          deliveredWallet: MERCHANT_SHARED_ADDRESS,
          deliveredAt: daysAgo(15),
          deliveredBy: 'Starry 合约技术服务机构 · 孙工',
        },
        pledge,
        pledgeHistory: [pledge],
        redemptionHistory: [{
          id: 'rdm_seed_123_settled',
          receiptId: 'whr_123',
          receiptNo: r.receiptNo,
          receiptName: r.name,
          redeemedTokenAmount: 0.5,
          redeemedValueShare: 50,
          principalAmount: halfP,
          interestAmount: halfI,
          repaidAmount: Number((halfP + halfI).toFixed(2)),
          requestedRepayDate: daysAgo(6).slice(0, 10),
          approvalStatus: 'settled' as const,
          reviewedAt: daysAgo(7),
          reviewedBy: '金融机构质押池风控岗',
          approvedPrincipal: halfP,
          approvedInterest: halfI,
          approvedTotalAmount: Number((halfP + halfI).toFixed(2)),
          latestRepayDate: daysAgo(5).slice(0, 10),
          repaidAt: daysAgo(5),
          repayFromWallet: MERCHANT_SHARED_ADDRESS,
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          settledAt: daysAgo(4),
          returnTxHash: '0x123a5e8c2b6d3f1a7c4e0f8b2d5a9c6e1f3b7d4a8c',
          walletMatched: true,
          instructionWarehouse: 'done' as const,
          instructionPlatform: 'done' as const,
          unlockedItems: itemsOf(r),
          redeemedAt: daysAgo(7),
        }],
        burnHistory: [],
        lastUpdatedAt: daysAgo(1),
        lastUpdatedBy: '金融机构质押池风控岗',
      };
    })(),
    // ── V9.123 解押单逾期处置三规则演示批 ──
    // whr_113：规则① 逾期自动宽限归还完成态演示——质押单有效日期（放款+90 天，远期）> 解押还款日期（已过 3 天），
    //   逾期后系统自动执行宽限归还（无需人工点按钮）：解押数字凭证已回补主质押单（tokenAmount 1→1.5、锁仓数量回补）、借款继续计息，
    //   解押单落 overdueDisposition='grace_period' 留痕（SCF 解质押审核页「已逾期」tab 可见「解押逾期 · 已自动宽限归还主质押单继续计息」徽章）
    (() => {
      const r = demoReceipts.find((x) => x?.id === 'whr_110')!;
      const approved = Math.round(r.totalValue * 0.7);
      const interest = Number((approved * 0.073 * 8 / 365).toFixed(2));
      const pledge = {
        ...mkPledge('plg_seed_113', r, { approved: true, approvedAmount: approved, released: approved, startedDaysAgo: 12, approvedDaysAgo: 10, loanTermDays: 90 }),
        // 逾期自动回补已完成态：解押的 0.5 个凭证已回补（1 + 0.5 = 1.5）
        tokenAmount: 1.5,
        valueShare: 100,
        tokenTransferredAt: daysAgo(11),
        transferTxHash: '0x113b7e2d9a4c1f6e3b8d5a0c7f2e9d4b1a6c3f8e2d5b',
        transferSignerWallet: CUSTODY_SYSTEM_OPERATOR,
      };
      return {
        receiptId: 'whr_113',
        alternativeListingStatus: 'delivered_to_issuer' as const,
        pledgeStatus: 'accruing' as const,
        ownership: 'issuer' as const,
        issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
        mintDelivery: {
          contractAddress: '0xe13a4C9f2E7b1D8a3F6c0E5b9A2d7F4c1B8e3A6f9C',
          chain: 'starrysea' as const,
          tokenSymbol: 'WHR113X',
          mintTxHash: '0x113d4a9c2f7e1b6d3a8c5f0e9b4d7a2c6f1e8b3d5a9',
          mintedAmount: 1,
          deliveredWallet: MERCHANT_SHARED_ADDRESS,
          deliveredAt: daysAgo(15),
          deliveredBy: 'Starry 合约技术服务机构 · 孙工',
        },
        pledge,
        pledgeHistory: [pledge],
        redemptionHistory: [{
          id: 'rdm_seed_113_overdue',
          receiptId: 'whr_113',
          receiptNo: r.receiptNo,
          receiptName: r.name,
          pledgeId: 'plg_seed_113',
          redeemedTokenAmount: 0.5,
          redeemedValueShare: 50,
          principalAmount: Math.round(approved / 2),
          interestAmount: Number((interest / 2).toFixed(2)),
          repaidAmount: Number((approved / 2 + interest / 2).toFixed(2)),
          requestedRepayDate: daysAgo(5).slice(0, 10),
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          approvalStatus: 'approved' as const,
          reviewedAt: daysAgo(6),
          reviewedBy: '运营专员',
          reviewedPosition: 'ops_specialist' as never,
          approvedPrincipal: Math.round(approved / 2),
          approvedInterest: Number((interest / 2).toFixed(2)),
          approvedTotalAmount: Number((approved / 2 + interest / 2).toFixed(2)),
          latestRepayDate: daysAgo(3).slice(0, 10),
          reviewNote: '按申请日计息核定（还款日期早于质押单到期日，逾期自动宽限归还口径）',
          secondReviewedAt: daysAgo(5),
          secondReviewedBy: '业务主管',
          secondReviewedPosition: 'biz_supervisor' as never,
          // V9.123 修订：逾期自动宽限归还已完成留痕（读取路径自动执行，种子直接落完成态——凭证已回补主质押单 tokenAmount 1.5）
          overdueDisposition: 'grace_period' as const,
          overdueDispositionAt: daysAgo(0.05),
          overdueDispositionBy: '金融机构质押池（逾期自动处置）',
          overdueDispositionNote: '规则① 质押单有效日期（放款+90 天）> 解押还款日期，以质押单为准——解押部分货权已自动回归主质押单正常计费（宽限归还，无需处置）',
          instructionWarehouse: 'pending' as const,
          instructionPlatform: 'pending' as const,
          unlockedItems: itemsOf(r).map((ui) => ({ ...ui, quantity: Math.floor(ui.quantity / 2) })),
          redeemedAt: daysAgo(7),
        }],
        burnHistory: [],
        lastUpdatedAt: daysAgo(1),
        lastUpdatedBy: '金融机构质押池风控岗',
      };
    })(),
    // whr_114：规则② 逾期自动按协议处置完成态演示——还款日期（已过 5 天）> 质押单有效日期（放款+60 天，已过），
    //   逾期后系统自动执行处置：该解押部分货权/数字凭证归金融机构（整单 ownership→held_by_huiyin、数字凭证转移至逾期接收地址），
    //   解押单落 overdueDisposition='disposal' 留痕（SCF「已逾期」tab 紫「解押逾期 · 已按协议处置 · 货权归金融机构」徽章）
    (() => {
      const r = demoReceipts.find((x) => x?.id === 'whr_111')!;
      const approved = Math.round(r.totalValue * 0.7);
      const interest = Number((approved * 0.073 * 8 / 365).toFixed(2));
      const pledge = {
        ...mkPledge('plg_seed_114', r, { approved: true, approvedAmount: approved, released: approved, startedDaysAgo: 90, approvedDaysAgo: 88, loanTermDays: 60 }),
        tokenAmount: 1,
        valueShare: 100,
        tokenTransferredAt: daysAgo(89),
        transferTxHash: '0x114b7e2d9a4c1f6e3b8d5a0c7f2e9d4b1a6c3f8e2d5b',
        transferSignerWallet: CUSTODY_SYSTEM_OPERATOR,
      };
      return {
        receiptId: 'whr_114',
        alternativeListingStatus: 'delivered_to_issuer' as const,
        // 规则② 自动处置完成态：货权/数字凭证已归金融机构（maturedToHuiyin 语义）
        pledgeStatus: 'redeemed' as const,
        ownership: 'held_by_huiyin' as const,
        transferredToAddress: getPledgePoolConfig().overdueReceiveAddress,
        transferredAt: daysAgo(4),
        issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
        mintDelivery: {
          contractAddress: '0xe14a4C9f2E7b1D8a3F6c0E5b9A2d7F4c1B8e3A6f9C',
          chain: 'starrysea' as const,
          tokenSymbol: 'WHR114X',
          mintTxHash: '0x114d4a9c2f7e1b6d3a8c5f0e9b4d7a2c6f1e8b3d5a9',
          mintedAmount: 1,
          deliveredWallet: MERCHANT_SHARED_ADDRESS,
          deliveredAt: daysAgo(92),
          deliveredBy: 'Starry 合约技术服务机构 · 孙工',
        },
        pledge,
        pledgeHistory: [pledge],
        redemptionHistory: [{
          id: 'rdm_seed_114_disposal',
          receiptId: 'whr_114',
          receiptNo: r.receiptNo,
          receiptName: r.name,
          pledgeId: 'plg_seed_114',
          redeemedTokenAmount: 1,
          redeemedValueShare: 100,
          principalAmount: approved,
          interestAmount: interest,
          repaidAmount: Number((approved + interest).toFixed(2)),
          requestedRepayDate: daysAgo(10).slice(0, 10),
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          approvalStatus: 'approved' as const,
          reviewedAt: daysAgo(12),
          reviewedBy: '运营专员',
          reviewedPosition: 'ops_specialist' as never,
          approvedPrincipal: approved,
          approvedInterest: interest,
          approvedTotalAmount: Number((approved + interest).toFixed(2)),
          latestRepayDate: daysAgo(5).slice(0, 10),
          reviewNote: '按申请日计息核定（还款日期晚于质押单到期日，逾期自动处置口径）',
          secondReviewedAt: daysAgo(11),
          secondReviewedBy: '业务主管',
          secondReviewedPosition: 'biz_supervisor' as never,
          // 规则② 自动按协议处置完成态留痕（整单货权归金融机构）
          overdueDisposition: 'disposal' as const,
          overdueDispositionAt: daysAgo(4),
          overdueDispositionBy: '金融机构质押池（逾期自动处置）',
          overdueDispositionNote: '规则② 还款日期（逾期 5 天）> 质押单有效日期（放款+60 天，已过期），以还款日期为准——该解押部分货权已按协议处置归金融机构',
          instructionWarehouse: 'pending' as const,
          instructionPlatform: 'pending' as const,
          unlockedItems: itemsOf(r),
          redeemedAt: daysAgo(14),
        }],
        burnHistory: [],
        lastUpdatedAt: daysAgo(4),
        lastUpdatedBy: '金融机构质押池（逾期自动处置）',
      };
    })(),
    // whr_115：规则③ 逾期自动按协议处置完成态演示（还款日期=质押单有效日期，未还款）——
    //   逾期后系统自动执行处置：货权/数字凭证归金融机构，解押单落 overdueDisposition='disposal' 留痕
    (() => {
      const r = demoReceipts.find((x) => x?.id === 'whr_112')!;
      const approved = Math.round(r.totalValue * 0.7);
      const interest = Number((approved * 0.073 * 8 / 365).toFixed(2));
      const pledge = {
        ...mkPledge('plg_seed_115', r, { approved: true, approvedAmount: approved, released: approved, startedDaysAgo: 75, approvedDaysAgo: 73, loanTermDays: 70 }),
        tokenAmount: 0.6,
        valueShare: 60,
        tokenTransferredAt: daysAgo(74),
        transferTxHash: '0x115b7e2d9a4c1f6e3b8d5a0c7f2e9d4b1a6c3f8e2d5b',
        transferSignerWallet: CUSTODY_SYSTEM_OPERATOR,
      };
      return {
        receiptId: 'whr_115',
        alternativeListingStatus: 'delivered_to_issuer' as const,
        // 规则③ 自动处置完成态（部分解押处置）：货权/数字凭证已归金融机构
        pledgeStatus: 'redeemed' as const,
        ownership: 'held_by_huiyin' as const,
        transferredToAddress: getPledgePoolConfig().overdueReceiveAddress,
        transferredAt: daysAgo(3),
        issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
        mintDelivery: {
          contractAddress: '0xe15a4C9f2E7b1D8a3F6c0E5b9A2d7F4c1B8e3A6f9C',
          chain: 'starrysea' as const,
          tokenSymbol: 'WHR115X',
          mintTxHash: '0x115d4a9c2f7e1b6d3a8c5f0e9b4d7a2c6f1e8b3d5a9',
          mintedAmount: 1,
          deliveredWallet: MERCHANT_SHARED_ADDRESS,
          deliveredAt: daysAgo(78),
          deliveredBy: 'Starry 合约技术服务机构 · 孙工',
        },
        pledge,
        pledgeHistory: [pledge],
        redemptionHistory: [{
          id: 'rdm_seed_115_disposal',
          receiptId: 'whr_115',
          receiptNo: r.receiptNo,
          receiptName: r.name,
          pledgeId: 'plg_seed_115',
          redeemedTokenAmount: 0.6,
          redeemedValueShare: 60,
          principalAmount: Math.round(approved * 0.6),
          interestAmount: Number((interest * 0.6).toFixed(2)),
          repaidAmount: Number((approved * 0.6 + interest * 0.6).toFixed(2)),
          requestedRepayDate: daysAgo(8).slice(0, 10),
          repayWalletAddress: MERCHANT_SHARED_ADDRESS,
          approvalStatus: 'approved' as const,
          reviewedAt: daysAgo(9),
          reviewedBy: '运营专员',
          reviewedPosition: 'ops_specialist' as never,
          approvedPrincipal: Math.round(approved * 0.6),
          approvedInterest: Number((interest * 0.6).toFixed(2)),
          approvedTotalAmount: Number((approved * 0.6 + interest * 0.6).toFixed(2)),
          // 规则③：还款日期 = 质押单有效日期（放款+70 天）
          latestRepayDate: new Date(new Date(`2026-08-28T00:00:00Z`).getTime() + 70 * 86400000).toISOString().slice(0, 10),
          reviewNote: '按申请日计息核定（还款日期=质押单到期日，逾期自动处置口径）',
          secondReviewedAt: daysAgo(8),
          secondReviewedBy: '业务主管',
          secondReviewedPosition: 'biz_supervisor' as never,
          // 规则③ 自动按协议处置完成态留痕
          overdueDisposition: 'disposal' as const,
          overdueDispositionAt: daysAgo(3),
          overdueDispositionBy: '金融机构质押池（逾期自动处置）',
          overdueDispositionNote: '规则③ 还款日期=质押单有效日期，未按期还款——该解押部分货权已按协议处置归金融机构',
          instructionWarehouse: 'pending' as const,
          instructionPlatform: 'pending' as const,
          unlockedItems: itemsOf(r),
          redeemedAt: daysAgo(11),
        }],
        burnHistory: [],
        lastUpdatedAt: daysAgo(3),
        lastUpdatedBy: '金融机构质押池（逾期自动处置）',
      };
    })(),
    // ── V9.124 质押借款逾期监测演示批 ──
    // whr_116：借款已逾期 12 天演示——已放款（远期放款 95 天前 + 90 天周期，到期日已过）、仓单 accruing 计息中，
    //   质押审核列表「已逾期」chip 可筛出；行内红徽章「借款已逾期 · 12 天」，展开区红提示行（到期即标，不自动处置）
    (() => {
      const r = demoReceipts.find((x) => x?.id === 'whr_111')!;
      const approved = Math.round(r.totalValue * 0.7);
      const pledge = {
        ...mkPledge('plg_seed_116', r, { approved: true, approvedAmount: approved, released: approved, startedDaysAgo: 95, approvedDaysAgo: 93, loanTermDays: 90 }),
        tokenAmount: 1,
        valueShare: 100,
        tokenTransferredAt: daysAgo(94),
        transferTxHash: '0x116b7e2d9a4c1f6e3b8d5a0c7f2e9d4b1a6c3f8e2d5b',
        transferSignerWallet: CUSTODY_SYSTEM_OPERATOR,
        // 放款留痕（借款起算点：95 天前 → 到期日 = 95-90 = 5 天前已过）
        releasedAt: daysAgo(95),
        releasedBy: '财务管理岗',
        releaseReviewedBy: '财务专员',
        releaseReviewedAt: daysAgo(96),
        releaseReviewedPosition: 'fin_specialist' as never,
      };
      return {
        receiptId: 'whr_116',
        alternativeListingStatus: 'delivered_to_issuer' as const,
        pledgeStatus: 'accruing' as const,
        ownership: 'issuer' as const,
        issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
        mintDelivery: {
          contractAddress: '0xe16a4C9f2E7b1D8a3F6c0E5b9A2d7F4c1B8e3A6f9C',
          chain: 'starrysea' as const,
          tokenSymbol: 'WHR116X',
          mintTxHash: '0x116d4a9c2f7e1b6d3a8c5f0e9b4d7a2c6f1e8b3d5a9',
          mintedAmount: 1,
          deliveredWallet: MERCHANT_SHARED_ADDRESS,
          deliveredAt: daysAgo(98),
          deliveredBy: 'Starry 合约技术服务机构 · 孙工',
        },
        pledge,
        pledgeHistory: [pledge],
        redemptionHistory: [],
        burnHistory: [],
        lastUpdatedAt: daysAgo(1),
        lastUpdatedBy: '金融机构质押池风控岗',
      };
    })(),
    // ── 创建流程演示批：5 张可数字化（从未申请创建，工作台「申请创建」起点）──
    ...mintDemoReceipts.map((receipt) => ({
      receiptId: receipt.id,
      alternativeListingStatus: 'not_applied' as const,
      pledgeStatus: 'available' as const,
      ownership: 'issuer' as const,
      issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
      pledgeHistory: [],
      redemptionHistory: [],
      burnHistory: [],
      lastUpdatedAt: daysAgo(0),
      lastUpdatedBy: '南通仓商户',
    })),
    // ── V9.29 仓库方凭证环节演示批 ──
    // whr_124 机床配件仓单：质押申请已提交、保税仓锁仓凭证未上传（WMS 后台「待提供锁仓凭证」待办）
    (() => {
      const r = receipt124;
      const pledge: PledgeRecord = {
        ...mkPledge('plg_seed_124', r, { approved: false, approvedAmount: Math.round(r.totalValue * 0.7), released: 0, startedDaysAgo: 0 }),
        lockStatus: 'pending',
      };
      return {
        receiptId: 'whr_124',
        alternativeListingStatus: 'delivered_to_issuer' as const,
        pledgeStatus: 'pledged' as const,
        ownership: 'issuer' as const,
        issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
        mintDelivery: {
          contractAddress: '0x24a8F1c7d3E9b5A0c6D2e8F4a1B7c9D3e5F7a1B3',
          chain: 'starrysea' as const,
          tokenSymbol: 'WHR124',
          mintTxHash: '0x124f7c2a9e5b8d1f3a6c0e9b4d7f2a5c8e1b3d5f7a9',
          mintedAmount: 1,
          deliveredWallet: MERCHANT_SHARED_ADDRESS,
          deliveredAt: daysAgo(12),
          deliveredBy: 'Starry 合约技术服务机构 · 孙工',
        },
        pledge,
        pledgeHistory: [pledge],
        redemptionHistory: [],
        burnHistory: [],
        lastUpdatedAt: daysAgo(0),
        lastUpdatedBy: '南通仓商户',
      };
    })(),
    // whr_125 进口奶酪仓单：金融机构已确认回款、数字凭证已返还，保税仓解锁仓凭证未上传（WMS 后台「待提供解锁仓凭证」待办）
    (() => {
      const r = receipt125;
      const pledge = mkPledge('plg_seed_125', r, { approved: true, approvedAmount: 165200, released: 165200, startedDaysAgo: 40, approvedDaysAgo: 38 });
      const redemption: RedemptionRecord = {
        id: 'rdm_seed_125_unlock',
        receiptId: 'whr_125',
        receiptNo: r.receiptNo,
        receiptName: r.name,
        redeemedTokenAmount: 1,
        redeemedValueShare: 100,
        principalAmount: 165200,
        interestAmount: 1543.35,
        repaidAmount: 166743.35,
        requestedRepayDate: daysAgo(-3).slice(0, 10),
        repayWalletAddress: MERCHANT_SHARED_ADDRESS,
        approvalStatus: 'awaiting_unlock',
        reviewedAt: daysAgo(3),
        reviewedBy: '金融机构业务管理员',
        approvedPrincipal: 165200,
        approvedInterest: 1543.35,
        approvedTotalAmount: 166743.35,
        latestRepayDate: daysAgo(-3).slice(0, 10),
        repaidAt: daysAgo(1),
        repayFromWallet: MERCHANT_SHARED_ADDRESS,
        walletMatched: true,
        settledAt: daysAgo(0.5),
        returnTxHash: '0x125e9b3d7a1c5f8e2b6d0a4c8e1f3b5d7a9c1e3f',
        instructionWarehouse: 'pending',
        instructionPlatform: 'done',
        unlockedItems: itemsOf(r),
        redeemedAt: daysAgo(5),
      };
      return {
        receiptId: 'whr_125',
        alternativeListingStatus: 'delivered_to_issuer' as const,
        pledgeStatus: 'accruing' as const,
        ownership: 'issuer' as const,
        issuerWalletAddress: MERCHANT_SHARED_ADDRESS,
        mintDelivery: {
          contractAddress: '0x25b9E3f8a2C6d1B4e7F0a3C5d8E2f4A6b8C1d3E5',
          chain: 'starrysea' as const,
          tokenSymbol: 'WHR125',
          mintTxHash: '0x125d8f1a4c7e0b3d6a9c2f5e8b1d4f7a0c3e6b9d1f4',
          mintedAmount: 1,
          deliveredWallet: MERCHANT_SHARED_ADDRESS,
          deliveredAt: daysAgo(52),
          deliveredBy: 'Starry 合约技术服务机构 · 孙工',
        },
        pledge,
        pledgeHistory: [pledge],
        redemptionHistory: [redemption],
        burnHistory: [],
        lastUpdatedAt: daysAgo(0.5),
        lastUpdatedBy: '金融机构财务管理员',
      };
    })(),
  ];
  return seedStates.map((s) => {
    // V9.28 演示种子：已发起创建（待部署及之后各态）的仓单，五类随附材料按元信息归集
    // （无 dataUrl → 预览走模拟文档，保证演示可看）；未申请/创建失败态无材料。
    const minted = ['pending_deployment', 'deploying', 'minted', 'delivered_to_issuer'].includes(s.alternativeListingStatus);
    if (!minted || s.mintMaterials) return s;
    const receipt = getReceiptById(s.receiptId);
    const no = receipt?.receiptNo || s.receiptId;
    const at = s.lastUpdatedAt || daysAgo(31);
    const mk = (label: string, ext: string, idx: number): MintMaterialFile => ({
      name: `${no}_${label}.${ext}`,
      size: 420000 + idx * 137000,
      uploadedAt: at,
      uploadedBy: '金融机构南通仓 · 材料归集',
    });
    return {
      ...s,
      mintMaterials: {
        purchase_contract: mk('采购合同', 'pdf', 0),
        shipment_order: mk('发货单', 'pdf', 1),
        logistics_doc: mk('物流单据', 'pdf', 2),
        customs_declaration: mk('报关单', 'pdf', 3),
        warehouse_receipt: mk('入库单', 'pdf', 4),
      },
    };
  }).map((s) => {
    // V9.31 演示种子：历史已锁仓质押记录补「已交锁仓凭证」、历史已解押记录补「已解锁仓凭证」
    // （无 dataUrl → 预览走模拟文档），供 WMS 两页「已交凭证记录」列表演示；
    // 待锁仓（whr_124）与待解锁（whr_125）两条在途记录刻意不补——保留 WMS 待办演示。
    const receipt = getReceiptById(s.receiptId);
    const no = receipt?.receiptNo || s.receiptId;
    const mkVoucher = (label: string, at: string, idx: number): WarehouseVoucherFile => ({
      name: `${no}_${label}.pdf`,
      size: 380000 + idx * 96000,
      uploadedAt: at,
      uploadedBy: '金融机构南通仓 · 凭证归档',
    });
    const pledgeHistory = s.pledgeHistory.map((p, i) => {
      const withLock = p.lockVoucher || p.lockStatus === 'pending' || p.lockStatus === 'failed'
        ? p
        : (() => {
            // 历史种子 lockStatus 缺省（旧约定视为 locked）——补凭证时显式置 locked，与 WMS 已交列表过滤口径一致
            const at = p.tokenTransferredAt || p.approvedAt || p.startedAt;
            return { ...p, lockStatus: 'locked' as const, lockVoucher: mkVoucher('锁仓凭证', at, i) };
          })();
      // V9.35 演示种子：已审批的质押记录补审批合同文件（借款合同 + 质押合同必传两类，
      // 偶数序号追加担保合同、序号 0 追加其他附件）——无 dataUrl 预览走模拟文档；
      // 待审批记录不补，保留金融机构审批时上传合同的演示。
      if (withLock.approvalStatus !== 'approved' || withLock.contracts) return withLock;
      const at = withLock.approvedAt || withLock.startedAt;
      const mkContract = (kind: PledgeContractKind, idx: number): PledgeContractFile => ({
        kind,
        name: `${no}_${PLEDGE_CONTRACT_LABELS[kind]}.pdf`,
        size: 520000 + idx * 118000,
        dataUrl: undefined,
        uploadedAt: at,
        uploadedBy: '金融机构质押池风控岗',
      });
      const contracts: PledgeContractFile[] = [mkContract('loan', 0), mkContract('pledge', 1)];
      if (i % 2 === 0) contracts.push(mkContract('guarantee', 2));
      if (i === 0) contracts.push({ ...mkContract('other', 3), name: `${no}_补充担保协议.pdf` });
      return { ...withLock, contracts };
    });
    const redemptionHistory = s.redemptionHistory.map((r, i) => {
      if (r.unlockVoucher || r.approvalStatus !== 'settled') return r;
      return { ...r, unlockVoucher: mkVoucher('解锁仓凭证', r.settledAt || r.redeemedAt, i) };
    });
    // state.pledge 为当前质押单引用（与 pledgeHistory 同 id 记录内容一致但独立对象）——
    // 同步其锁仓凭证/lockStatus，保证解押审核等只读 state.pledge 的场景也能看到锁仓凭证
    const pledge = s.pledge
      ? pledgeHistory.find((p) => p.id === s.pledge!.id) || s.pledge
      : s.pledge;
    return { ...s, pledge, pledgeHistory, redemptionHistory };
  }).map((s) => {
    // V9.50 演示种子：已有质押记录按创建材料归集补「质押申请材料快照」（SCF 审核以快照为准）；
    // whr_016（驳回态演示）额外补 2 份补充材料演示商户补充上传能力。不造 materialUpdateLog——
    // 完整变更演示走真实驳回→重提闭环（submitPledge 落 log）。
    // uploadedAt 锚定 receipt.packagedAt（固定日期）而非构建时相对时间——种子跨构建重建时
    // 上传时间不变，驳回重提 diff 才能正确识别「未动的文件透传」。
    const receipt50 = getReceiptById(s.receiptId);
    const no = receipt50?.receiptNo || s.receiptId;
    const anchoredAt = receipt50?.packagedAt || s.lastUpdatedAt || daysAgo(31);
    const pledgeHistory = s.pledgeHistory.map((p) => {
      let next: PledgeRecord = p.pledgeMaterials
        ? p
        : {
            ...p,
            pledgeMaterials: {
              purchase_contract: { name: `${no}_采购合同.pdf`, size: 420000, uploadedAt: anchoredAt, uploadedBy: '南通仓商户' },
              shipment_order: { name: `${no}_发货单.pdf`, size: 388000, uploadedAt: anchoredAt, uploadedBy: '南通仓商户' },
              logistics_doc: { name: `${no}_物流单据.pdf`, size: 356000, uploadedAt: anchoredAt, uploadedBy: '南通仓商户' },
              customs_declaration: { name: `${no}_报关单.pdf`, size: 402000, uploadedAt: anchoredAt, uploadedBy: '南通仓商户' },
              warehouse_receipt: { name: `${no}_入库单.pdf`, size: 444000, uploadedAt: anchoredAt, uploadedBy: '南通仓商户' },
            },
          };
      // V9.50 补充材料种子（whr_016 驳回态演示）：2 份模拟补充材料（无 dataUrl → 预览走模拟文档）
      if (s.receiptId === 'whr_016' && !next.extraMaterials?.length) {
        next = {
          ...next,
          extraMaterials: [
            { id: 'ext_seed_whr_016_0', name: `WHX-WHR-2026-016_补充担保品清单.pdf`, size: 310000, uploadedAt: anchoredAt, uploadedBy: '南通仓商户' },
            { id: 'ext_seed_whr_016_1', name: `WHX-WHR-2026-016_仓单顺位承诺函.pdf`, size: 384000, uploadedAt: anchoredAt, uploadedBy: '南通仓商户' },
          ],
        };
      }
      return next;
    });
    // state.pledge 同步引用（材料快照/补充材料与 pledgeHistory 同 id 记录保持一致）
    const pledge = s.pledge
      ? pledgeHistory.find((p) => p.id === s.pledge!.id) || s.pledge
      : s.pledge;
    return { ...s, pledge, pledgeHistory };
  }).map((s) => {
    // V9.57 双人复核中间态演示种子：
    // ① whr_106（原可质押）→ 质押初审通过待业务主管复核（firstReviewedBy 落库、approved 空）
    // ② whr_021（transferred）→ 放款初审通过待财务管理岗确认
    // ③ repaid 记录（取 whr_107 主演示笔）→ 回款初审通过待财务管理岗确认
    // 旧字段缺省 = 已完成两道（历史终态记录不受影响）。
    if (s.receiptId === 'whr_106') {
      const mk = (id: string): PledgeRecord => {
        const receipt = getReceiptById('whr_106');
        const no = receipt?.receiptNo || 'WHX-WHR-2026-106';
        const at = daysAgo(0.5);
        return {
          id,
          receiptId: 'whr_106',
          receiptNo: no,
          receiptName: receipt?.name || '',
          tokenAmount: 1,
          valueShare: 100,
          pledgeRate: getPledgePoolConfig().pledgeRate,
          approvedAmount: 83440,
          referenceAmount: 83440,
          releasedHkdap: 0,
          approvalStatus: 'pending',
          lockedItems: (receipt?.items ?? []).map((i) => ({
            itemName: i.itemName, spec: i.spec, batchNo: i.batchNo, expiryDate: i.expiryDate,
            quantity: i.quantity, unit: i.unit, unitPrice: i.unitPrice,
            unitValueShare: i.valueShare / i.quantity, valueShare: i.valueShare,
          })),
          termDays: 90,
          startedAt: daysAgo(1),
          lockStatus: 'locked',
          lockVoucher: { name: `${no}_锁仓凭证.pdf`, size: 400000, uploadedAt: daysAgo(1), uploadedBy: '金融机构南通仓 · 凭证归档' },
          // V9.123 修订四：补质押申请材料快照（五类模拟材料——复核弹窗「审核文件」面板可见商户初审前上传的材料；
          // V9.50 材料快照 map 在本 map 之前跑，本笔新造 pledge 不会经过它，需在此直落）
          pledgeMaterials: {
            purchase_contract: { name: `${no}_采购合同.pdf`, size: 420000, uploadedAt: daysAgo(2), uploadedBy: '南通仓商户' },
            shipment_order: { name: `${no}_发货单.pdf`, size: 388000, uploadedAt: daysAgo(2), uploadedBy: '南通仓商户' },
            logistics_doc: { name: `${no}_物流单据.pdf`, size: 356000, uploadedAt: daysAgo(2), uploadedBy: '南通仓商户' },
            customs_declaration: { name: `${no}_报关单.pdf`, size: 402000, uploadedAt: daysAgo(2), uploadedBy: '南通仓商户' },
            warehouse_receipt: { name: `${no}_入库单.pdf`, size: 444000, uploadedAt: daysAgo(2), uploadedBy: '南通仓商户' },
          },
          firstReviewedBy: '运营专员',
          firstReviewedAt: at,
          firstReviewedPosition: 'ops_specialist',
        };
      };
      const rec = mk('plg_seed_106');
      return { ...s, pledgeStatus: 'pledged' as const, pledge: rec, pledgeHistory: [rec] };
    }
    if (s.receiptId === 'whr_021') {
      const patchPledge = (p: PledgeRecord): PledgeRecord => ({
        ...p,
        releaseReviewedBy: '财务专员',
        releaseReviewedAt: daysAgo(0.5),
        releaseReviewedPosition: 'fin_specialist',
        releaseReviewNote: '入池凭证核验无误（签名钱包 / TxHash / 入池时间一致）',
      });
      const pledge = s.pledge ? patchPledge(s.pledge) : s.pledge;
      const pledgeHistory = s.pledgeHistory.map((p) => (p.id === (s.pledge?.id) ? patchPledge(p) : p));
      return { ...s, pledge, pledgeHistory };
    }
    // ③ repaid 记录补回款初审（任一含 repaid 的仓单取第一笔）
    const hasRepaid = s.redemptionHistory.some((r) => r.approvalStatus === 'repaid');
    if (hasRepaid) {
      let patched = false;
      const redemptionHistory = s.redemptionHistory.map((r) => {
        if (!patched && r.approvalStatus === 'repaid' && !r.settleReviewedBy) {
          patched = true;
          return {
            ...r,
            settleReviewedBy: '财务专员',
            settleReviewedAt: daysAgo(0.5),
            settleReviewedPosition: 'fin_specialist' as const,
            settleReviewNote: '到账本息与来源钱包核对无误',
          };
        }
        return r;
      });
      return { ...s, redemptionHistory };
    }
    return s;
  }).map((s) => {
    // V9.110 种子补丁：已放款（releasedHkdap>0）的质押记录补自动入池三件套（放款时平台自动入池口径），
    // 并按质押单补债权数字凭证（active；全结清历史笔补 settled_locked 演示锁定生命周期）。
    // certNo 全局递增：用静态计数器跨仓单累计（buildDemoSeedStates 单次构建内共享）
    if (!s.pledgeHistory.some((p) => p.releasedHkdap > 0) && !(s.debtCertificates?.length)) return s;
    const receiptD = getReceiptById(s.receiptId);
    const debtCertificates: DebtCertificate[] = [...(s.debtCertificates ?? [])];
    const pledgeHistory = s.pledgeHistory.map((p, i) => {
      let next: PledgeRecord = p;
      if (p.releasedHkdap > 0 && !p.tokenTransferredAt) {
        const releasedAt = p.releasedAt || p.approvedAt || p.startedAt;
        next = {
          ...p,
          tokenTransferredAt: releasedAt,
          transferTxHash: `0x${(p.approvedAmount || 0).toString(16).padStart(6, '0')}a9c3d4a5f6e7b8c9d1a2f4e6b8${i}`,
          transferSignerWallet: CUSTODY_SYSTEM_OPERATOR,
        };
      }
      // 债权凭证：每笔已放款质押一张（整笔粒度）；pledgeId 缺省按 id 关联
      if (p.releasedHkdap > 0 && !debtCertificates.some((c) => c.pledgeId === p.id)) {
        const faceAmount = p.releasedHkdap;
        const rate = getPledgeAnnualRate(p);
        const term = getPledgeLoanTermDays(p);
        const releasedAt = p.releasedAt || p.approvedAt || p.startedAt;
        const maturityMs = new Date(releasedAt).getTime() + term * 86400000;
        const seq = String(++(buildDemoSeedStates as unknown as { debtSeqCounter: number }).debtSeqCounter).padStart(4, '0');
        const fullySettled = s.redemptionHistory.some((r) => (r.pledgeId ?? undefined) === p.id && r.approvalStatus === 'settled')
          && s.redemptionHistory.filter((r) => r.approvalStatus === 'settled').reduce((sum, r) => sum + r.redeemedValueShare, 0) >= 99.99;
        debtCertificates.push({
          id: `debt_seed_${s.receiptId}_${i}`,
          certNo: `HY-DC-2026-${seq}`,
          pledgeId: p.id,
          receiptId: s.receiptId,
          receiptNo: p.receiptNo,
          receiptName: p.receiptName,
          ownerCompany: receiptD?.ownerCompany,
          receiptTokenSymbol: s.mintDelivery?.tokenSymbol,
          receiptContractAddress: s.mintDelivery?.contractAddress,
          faceAmount,
          annualRate: rate,
          termDays: term,
          releasedAt,
          maturityDate: new Date(maturityMs).toISOString().slice(0, 10),
          contractAddress: `0x${seq}dC4a9c2f7e1b6d3a8c5f0e9b4d7a2c6f1e8b3d5`,
          tokenSymbol: `DC-${(s.mintDelivery?.tokenSymbol || 'WHR').replace('WHR', '')}-${seq}`,
          mintTxHash: `0x${seq}dcseed${s.receiptId.replace('whr_', '')}`,
          mintedAt: releasedAt,
          transferTxHash: `0x${seq}dtseed${s.receiptId.replace('whr_', '')}`,
          holder: 'huiyin_custody',
          holderAddress: '0xHuiyinCustodyWalletDemo000000000000000000',
          settledShare: fullySettled ? faceAmount : 0,
          status: fullySettled ? 'settled_locked' : 'active',
          lockedAt: fullySettled ? releasedAt : undefined,
          lockNote: fullySettled ? '借款本息已结清，债权凭证锁定失效（系统内）' : undefined,
        });
      }
      return next;
    });
    // state.pledge 同步引用（三件套与 pledgeHistory 同 id 记录保持一致）
    const pledge = s.pledge ? pledgeHistory.find((p) => p.id === s.pledge!.id) || s.pledge : s.pledge;
    return { ...s, pledge, pledgeHistory, debtCertificates };
  });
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
  if (state.pledgeStatus === 'pledged' || state.pledgeStatus === 'approved' || state.pledgeStatus === 'accruing') {
    receipt.status = 'pledged';
    return;
  }
  receipt.status = state.alternativeListingStatus as WarehouseReceiptStatus;
}

function saveStates(states: WarehouseTokenizationState[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(states));
  // 同步落当前数据版本号（读取路径校验用；仅清数据不写版本的路径会导致每次读都误重置）
  localStorage.setItem(DATA_VERSION_KEY, String(DEMO_DATA_VERSION));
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

/** 发行方提交数字凭证创建申请（选仓单 + 五类随附材料必传齐全；跳过券商复核与证监会审核） */
export function submitMintApplication(receiptId: string, walletAddress: string, materials?: MintMaterials, operator = '南通仓商户') {
  // V9.28 合规拦截：五类材料未齐不落申请（页面已置灰，此处数据层兜底）
  if (!isMintMaterialsComplete(materials)) return null;
  const next = upsertWarehouseTokenizationState(receiptId, {
    alternativeListingStatus: 'pending_deployment',
    issuerWalletAddress: walletAddress,
    mintMaterials: materials,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 数字凭证创建申请随附材料类型（V9.28 合规要求：发起数字凭证创建申请时五类单据全部必传） */
export const MINT_MATERIAL_KEYS = [
  'purchase_contract',
  'shipment_order',
  'logistics_doc',
  'customs_declaration',
  'warehouse_receipt',
] as const;

export type MintMaterialKey = (typeof MINT_MATERIAL_KEYS)[number];

export const MINT_MATERIAL_LABELS: Record<MintMaterialKey, string> = {
  purchase_contract: '采购合同',
  shipment_order: '发货单',
  logistics_doc: '物流单据',
  customs_declaration: '报关单',
  warehouse_receipt: '入库单',
};

/** 单份创建材料（dataUrl 存在时内嵌预览，否则按元信息生成模拟文档） */
export interface MintMaterialFile {
  name: string;
  size?: number;
  dataUrl?: string;
  uploadedAt: string;
  /** 上传人（发行方商户 / 演示种子为系统归集） */
  uploadedBy?: string;
}

export type MintMaterials = Partial<Record<MintMaterialKey, MintMaterialFile>>;

/** 材料是否五类齐全 */
export function isMintMaterialsComplete(materials?: MintMaterials): boolean {
  return MINT_MATERIAL_KEYS.every((key) => Boolean(materials?.[key]?.name));
}

/** 质押补充材料（V9.50 · 商户自由命名 · 可多份；id 供跨轮变更比对与列表 React key） */
export interface PledgeExtraMaterialFile {
  id: string;
  name: string;
  size?: number;
  /** >2MB 仅元信息（沿用 readFileAsDataUrl 口径），预览走模拟文档 */
  dataUrl?: string;
  uploadedAt: string;
  uploadedBy?: string;
}

/** 材料变更类型：replaced=五类重传/补充材料重传；added=新增补充材料；removed=删除补充材料 */
export type PledgeMaterialChangeKind = 'replaced' | 'added' | 'removed';

export interface PledgeMaterialChangeEntry {
  /** 文件标识：五类为 MintMaterialKey 原值；补充材料为 `extra:${id}` */
  key: string;
  /** 展示名：五类用 MINT_MATERIAL_LABELS[key]；补充材料用文件名 */
  label: string;
  kind: PledgeMaterialChangeKind;
  /** 当前轮文件名（removed 时为被删文件的上一轮文件名） */
  fileName?: string;
}

/** 深拷贝五类材料快照（逐份浅拷贝，避免 UI 编辑改到创建存档对象） */
function cloneMintMaterials(materials?: MintMaterials): MintMaterials {
  const next: MintMaterials = {};
  for (const key of MINT_MATERIAL_KEYS) {
    const file = materials?.[key];
    if (file) next[key] = { ...file };
  }
  return next;
}

/**
 * 比较两轮质押材料，生成变更标记（上传时间/文件名/大小任一不同即视为替换）。
 * 未动的文件透传上一轮对象、uploadedAt 不变——这是 diff 可靠的根基。
 * 补充材料按 id 对齐：新 id → added；消失 → removed；同 id 变化 → replaced。
 */
export function diffPledgeMaterials(
  prevFive: MintMaterials | undefined,
  nextFive: MintMaterials | undefined,
  prevExtra: PledgeExtraMaterialFile[] | undefined,
  nextExtra: PledgeExtraMaterialFile[] | undefined,
): PledgeMaterialChangeEntry[] {
  const changes: PledgeMaterialChangeEntry[] = [];
  for (const key of MINT_MATERIAL_KEYS) {
    const prevFile = prevFive?.[key];
    const nextFile = nextFive?.[key];
    if (!nextFile) continue;
    if (prevFile && (prevFile.uploadedAt !== nextFile.uploadedAt || prevFile.name !== nextFile.name || prevFile.size !== nextFile.size)) {
      changes.push({ key, label: MINT_MATERIAL_LABELS[key], kind: 'replaced', fileName: nextFile.name });
    }
  }
  const nextIds = new Set((nextExtra ?? []).map((f) => f.id));
  for (const file of nextExtra ?? []) {
    const prevFile = (prevExtra ?? []).find((f) => f.id === file.id);
    if (!prevFile) {
      changes.push({ key: `extra:${file.id}`, label: file.name, kind: 'added', fileName: file.name });
    } else if (prevFile.uploadedAt !== file.uploadedAt || prevFile.name !== file.name || prevFile.size !== file.size) {
      changes.push({ key: `extra:${file.id}`, label: file.name, kind: 'replaced', fileName: file.name });
    }
  }
  for (const file of prevExtra ?? []) {
    if (!nextIds.has(file.id)) {
      changes.push({ key: `extra:${file.id}`, label: file.name, kind: 'removed', fileName: file.name });
    }
  }
  return changes;
}

/** 质押审批合同类型（V9.35：借款合同/质押合同必传，担保合同与其他附件选传） */
export const PLEDGE_CONTRACT_KINDS = ['loan', 'pledge', 'guarantee', 'other'] as const;
export type PledgeContractKind = (typeof PLEDGE_CONTRACT_KINDS)[number];

export const PLEDGE_CONTRACT_LABELS: Record<PledgeContractKind, string> = {
  loan: '借款合同',
  pledge: '质押合同',
  guarantee: '担保合同',
  other: '其他合同文件',
};

/** 金融机构审批时上传的合同文件（dataUrl 存在时内嵌预览，否则模拟文档） */
export interface PledgeContractFile {
  kind: PledgeContractKind;
  name: string;
  size?: number;
  dataUrl?: string;
  /** V9.114 合同编码（业务专员上传时非必填录入） */
  code?: string;
  uploadedAt: string;
  uploadedBy?: string;
}

/** 必传两类合同是否齐全（借款合同 + 质押合同） */
export function isPledgeContractsComplete(contracts?: PledgeContractFile[]): boolean {
  return Boolean(contracts?.some((c) => c.kind === 'loan') && contracts?.some((c) => c.kind === 'pledge'));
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

/** 合约技术机构完成创建并交付（填写交付表单后） */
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
 * 发行方发起质押（按品类+数量选择 → 价值占比自动映射数字凭证数量）。
 * V9.29 流程改造：提交后进入「待保税仓锁仓」（lockStatus=pending，金融机构侧不可见）——
 * 保税仓管理员在 WMS 后台上传锁仓凭证（submitLockVoucher）后才进入金融机构审批。
 * V9.50 材料快照：提交时随申请落五类材料快照 + 补充材料副本（不回写创建存档）；
 * 驳回重提（复用 existing.id）时与上一轮快照 diff 生成 materialUpdateLog 供金融机构复核。
 * @param selections 用户指定的品类及数量（含单件价值占比，由页面用 calcItemSelection 构造）
 */
export function submitPledge(
  receiptId: string,
  selections: ItemSelection[],
  opts: {
    simulateLockFail?: boolean;
    /** 用款计划（V9.52 · 单笔）：期望用款日期 + 金额需求（USDC）——供金融机构业务管理员人工核定参考 */
    fundPlan?: { requestedFundDate: string; requestedFundAmount: number };
    /** 质押申请材料（V9.110 材料上传移入质押步骤）：五类快照（未铸币仓单须齐全）+ 补充材料；已铸币仓单缺省沿用铸币存档 */
    materials?: { pledgeMaterials: MintMaterials; extraMaterials: PledgeExtraMaterialFile[] };
    /** V9.111 修订三：协议由金融机构业务专员初审核定时上传（contracts 留痕）——商户发起质押不签署，参数保留兼容 */
    agreements?: { loanSignedAt: string; pledgeSignedAt: string };
  },
  operator = '南通仓商户',
) {
  const config = getPledgePoolConfig();
  const receipt = getReceiptById(receiptId);
  if (!receipt) return null;
  // V9.67 修订四：授信有效期门控（数据层兜底）——只能在授信有效期内发起质押借款申请
  const creditValidity = getCreditValidity();
  if (!creditValidity.hasCredit || !creditValidity.withinTerm) return null;
  // V9.0：USDC接收钱包地址由商户 MPC 钱包自动注入（未激活拦截在页面层，此处兜底）
  const walletAddress = getWalletMpcAddress('merchant');
  if (!walletAddress) return null;
  const state = getWarehouseTokenizationState(receiptId);
  const existing = state?.pledge && state.pledge.approvalStatus === 'rejected' ? state.pledge : null;
  // V9.111 修订三：协议由金融机构业务专员初审核定时上传——商户提交不再校验签署
  // V9.110 材料规则：未铸币仓单（无 mintDelivery）五类材料必传齐全；已铸币仓单沿用铸币存档（材料锁定不可改）
  const isMinted = Boolean(state?.mintDelivery);
  if (!isMinted && opts.materials && !isMintMaterialsComplete(opts.materials.pledgeMaterials)) return null;
  if (!isMinted && !opts.materials && !isMintMaterialsComplete(existing?.pledgeMaterials ?? state?.mintMaterials)) return null;
  const materialsInput = opts.materials
    ? {
        pledgeMaterials: cloneMintMaterials(opts.materials.pledgeMaterials),
        extraMaterials: (opts.materials.extraMaterials ?? []).map((f) => ({ ...f })),
      }
    : {
        pledgeMaterials: cloneMintMaterials(existing?.pledgeMaterials ?? state?.mintMaterials),
        extraMaterials: (existing?.extraMaterials ?? []).map((f) => ({ ...f })),
      };
  const valueShare = selections.reduce((sum, s) => sum + s.valueShare, 0);
  const tokenAmount = ceilTokenAmount(valueShare / 100);
  const pledgeRate = config.pledgeRate;
  const referenceAmount = Math.round(receipt.totalValue * (valueShare / 100) * (pledgeRate / 100));
  const now = nowIso();
  const lockFailed = opts.simulateLockFail === true;
  // V9.52 用款计划（单笔）：商户填写的期望用款日期与金额需求；驳回重提缺省沿用上一轮计划（可修改）
  const fundPlan = opts.fundPlan
    ? { requestedFundDate: opts.fundPlan.requestedFundDate.trim(), requestedFundAmount: Math.max(0, Math.round(opts.fundPlan.requestedFundAmount)) }
    : { requestedFundDate: existing?.requestedFundDate ?? '', requestedFundAmount: existing?.requestedFundAmount ?? 0 };
  if (!fundPlan.requestedFundDate || fundPlan.requestedFundAmount <= 0) return null;
  const materialUpdateLog = existing
    ? (() => {
        const changes = diffPledgeMaterials(existing.pledgeMaterials, materialsInput.pledgeMaterials, existing.extraMaterials, materialsInput.extraMaterials);
        return changes.length > 0 ? changes : undefined;
      })()
    : undefined;
  // V9.110 授信预检（数据层兜底）：按测算借款金额预检授信剩余额度（核定后仍由初审核定硬约束兜底）
  const remaining = getRemainingCredit();
  if (remaining.hasCredit && referenceAmount > remaining.remaining) return null;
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
    // V9.111 修订三：协议签署留痕由金融机构业务专员初审上传合同承载（contracts），商户侧不落 signedAgreements
    // 稳定币（USDC）接收钱包地址（V9.0：自动取商户 MPC 钱包地址，无需用户录入）
    stablecoinWalletAddress: walletAddress,
    startedAt: existing?.startedAt || now,
    // 重新提交：清除驳回与上一轮审批残留
    approvedAt: undefined,
    rejectReason: undefined,
    rejectedAt: undefined,
    contractNo: undefined,
    contractFile: undefined,
    contracts: undefined,
    // V9.29 流程改造：提交后进入「待保税仓锁仓」——保税仓后台上传锁仓凭证后才进入金融机构审批；
    // simulateLockFail 演示开关保留：置 failed 直接模拟仓库回执锁仓失败（货物回「可质押」，不进入审批）
    lockStatus: lockFailed ? 'failed' : 'pending',
    lockFailReason: lockFailed ? '保税仓系统锁仓回执超时，自动重试 3 次仍失败（WMS 批次库存占用冲突）' : undefined,
    lockFailedAt: lockFailed ? now : undefined,
    lockVoucher: undefined,
    // V9.52 用款计划：单笔期望用款日期 + 金额需求（驳回重提沿用上一轮，可修改）
    requestedFundDate: fundPlan.requestedFundDate,
    requestedFundAmount: fundPlan.requestedFundAmount,
    // V9.50 材料快照：五类副本 + 补充材料副本 + 驳回重提轮的变更标记
    pledgeMaterials: materialsInput.pledgeMaterials,
    extraMaterials: materialsInput.extraMaterials,
    materialUpdateLog,
  };
  const history = state?.pledgeHistory.some((p) => p.id === record.id)
    ? state.pledgeHistory.map((p) => (p.id === record.id ? record : p))
    : [...(state?.pledgeHistory || []), record];
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: lockFailed ? 'available' : 'pledged',
    pledge: record,
    pledgeHistory: history,
    lastUpdatedBy: lockFailed ? '保税仓系统（锁仓失败回执）' : operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * 仓库方上传锁仓凭证（V9.29 · WMS 后台）：质押申请「待保税仓锁仓」→ 凭证落库 lockStatus=locked，
 * 此后该质押申请进入金融机构后台待审批。
 */
export function submitLockVoucher(
  receiptId: string,
  pledgeId: string,
  voucher: WarehouseVoucherFile,
  operator = '金融机构南通仓 · 保税仓管理员',
  /** 电子仓单凭证（选传）+ 两类凭证的非必填编码 */
  extras?: { eReceipt?: WarehouseVoucherFile; lockVoucherCode?: string; eReceiptCode?: string },
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.pledgeHistory.find((p) => p.id === pledgeId);
  if (!target || target.lockStatus !== 'pending') return null;
  const record: PledgeRecord = {
    ...target,
    lockStatus: 'locked',
    lockVoucher: voucher,
    /** V9.114 电子仓单凭证（选传）与两类凭证编码（非必填） */
    eReceiptVoucher: extras?.eReceipt,
    lockVoucherCode: extras?.lockVoucherCode?.trim() || undefined,
    eReceiptCode: extras?.eReceiptCode?.trim() || undefined,
    lockFailReason: undefined,
    lockFailedAt: undefined,
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledgeId ? record : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledge: state.pledge?.id === pledgeId ? record : state.pledge,
    pledgeHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * 仓库方回执锁仓失败（V9.29 · WMS 后台）：待锁仓的质押申请货物解锁回「可质押」，
 * 该次质押不进入金融机构审批（与 V7.5 异步回执失败同口径），发行方可修改后重新发起。
 */
export function reportLockFailure(
  receiptId: string,
  pledgeId: string,
  reason: string,
  operator = '金融机构南通仓 · 保税仓管理员',
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.pledgeHistory.find((p) => p.id === pledgeId);
  if (!target || target.lockStatus !== 'pending') return null;
  const now = nowIso();
  const record: PledgeRecord = {
    ...target,
    lockStatus: 'failed',
    lockFailReason: reason.trim() || '仓库现场核验未通过，拒绝锁仓',
    lockFailedAt: now,
    lockVoucher: undefined,
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledgeId ? record : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    // 货物未锁定 → 回「可质押」，可修改品类/数量重新发起（生成新质押记录）
    pledgeStatus: state.pledge?.id === pledgeId ? 'available' : state.pledgeStatus,
    pledge: state.pledge?.id === pledgeId ? record : state.pledge,
    pledgeHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * V9.57 双人复核 · 质押初审（运营专员）：人工核定金额 + 上传审批合同文件（V9.35 口径）
 * → 定价/合同落库但 approvalStatus 保持 pending，进入「待业务主管复核」；生效由复核承载。
 */
export function firstApprovePledge(
  receiptId: string,
  opts: { approvedAmount: number; annualRate?: number; loanTermDays?: number; contracts: PledgeContractFile[]; note?: string },
  operator: ScfOperatorIdentity,
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const pledge = state.pledge;
  // V9.29 门控：保税仓锁仓凭证未上传（待锁仓）的申请不可审批——数据层兜底
  if (isPledgeAwaitingLock(pledge)) return null;
  // V9.57 门控：仅「待初审」可初审（防重复初审）
  if (!isPledgeAwaitingFirstReview(pledge)) return null;
  // V9.58 授信硬约束（数据层兜底）：无生效授信不可初审；超剩余授信额度（在途占用+本笔）不可初审
  const credit = getActiveCredit();
  if (!credit) return null;
  if (getCreditOccupiedAmount() + opts.approvedAmount > (credit.finalLimit ?? 0)) return null;
  // V9.35 合规：借款合同 + 质押合同必传（页面已置灰，此处数据层兜底）
  if (!isPledgeContractsComplete(opts.contracts)) return null;
  const record: PledgeRecord = {
    ...pledge,
    approvedAmount: opts.approvedAmount,
    annualRate: opts.annualRate,
    loanTermDays: opts.loanTermDays,
    contractNo: undefined,
    contractFile: undefined,
    contracts: opts.contracts,
    firstReviewedBy: operator.label,
    firstReviewedAt: nowIso(),
    firstReviewedPosition: operator.position,
    firstReviewNote: opts.note?.trim() || undefined,
    // V9.79 四级驳回流转残留清理：重审通过（回到业务主管复核）后痕迹清除
    rejectedBy: undefined,
    rejectReason: undefined,
    rejectedAt: undefined,
    rejectedToRole: undefined,
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? record : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'pledged',
    pledge: record,
    pledgeHistory: history,
    lastUpdatedBy: operator.label,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * V9.57 双人复核 · 质押复核生效（业务主管）：换人校验 → 置 approved。
 * 复核不接受改价——需调整定价由主管驳回退回运营专员重审（初审定价沿用）。
 */
/**
 * V9.110 复核通过=材料确认无误 → 材料锁定 + 自动铸造仓单数字凭证（后台瞬时执行、商户无感）。
 * 必须单次 upsert 合并 approve patch 与 mint patch（两次 upsert 会各自读旧快照互相覆盖）。
 * 已铸造仓单（二次质押）跳过铸造、材料沿用存档。
 */
export function secondApprovePledge(
  receiptId: string,
  opts: { note?: string } | undefined,
  operator: ScfOperatorIdentity,
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const receipt = getReceiptById(receiptId);
  const pledge = state.pledge;
  if (!isPledgeAwaitingSecondReview(pledge)) return null;
  // 强制换人：复核岗须与初审岗不同（演示直进豁免）
  if (!canSecondApprove(pledge.firstReviewedPosition, operator.position)) return null;
  // V9.58 授信硬约束防御校验：初审→复核窗口期并行质押占用超限则拦截（本笔已计入 occupied）
  const creditCheck = getActiveCredit();
  if (!creditCheck) return null;
  if (getCreditOccupiedAmount() > (creditCheck.finalLimit ?? 0)) return null;
  const now = nowIso();
  const record: PledgeRecord = {
    ...pledge,
    approvalStatus: 'approved',
    approvedAt: now,
    approvedBy: operator.label,
    approvedPosition: operator.position,
    approvedNote: opts?.note?.trim() || undefined,
    // V9.110 材料锁定：复核通过=材料确认无误，此后不可改（铸币存档为最终口径）
    materialsLockedAt: now,
    // V9.79 四级驳回流转残留清理：复核生效后驳回痕迹清除（rejectReason/阶段留痕一并清）
    rejectedBy: undefined,
    rejectReason: undefined,
    rejectedAt: undefined,
    rejectedToRole: undefined,
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? record : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'approved',
    pledge: record,
    pledgeHistory: history,
    lastUpdatedBy: operator.label,
  });
  // V9.114：复核通过后自动派发「仓单代币化铸币」任务给合约技术服务机构（管理员启动自动化部署完成铸造交付）。
  // V9.114 修订二：财务主管驳回释放入池凭证后重审再次复核通过的场景——凭证已铸（mintDelivery 已存在）不重复派发任务，
  // 商户直接重新触发「确认质押」入池即可。
  const assignment = state.mintDelivery ? null : createIssuerTaskAssignment({
    assetId: receiptId,
    intermediaryId: 'intermediary_starry',
    intermediaryName: 'Starry 合约技术服务机构',
    intermediaryType: 'contract_tech_firm',
    taskType: '仓单代币化铸币',
    sourceNode: '金融机构 SCF · 质押复核通过 · 仓单数字化凭证铸造',
    description: `仓单代币化铸币任务：仓单 ${pledge.receiptNo}（${pledge.receiptName}）质押借款复核通过（借款单 ${pledge.id}，核定 ${pledge.approvedAmount} USDC）。请完成合约部署与铸造，交付信息（合约地址/代币符号/铸币 TxHash/接收钱包 ${MERCHANT_SHARED_ADDRESS}）回填后，商户即可发出数字凭证入池指令。`,
    dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    assignedBy: `金融机构 ${operator.label}`,
    status: 'assigned',
    deliverables: ['合约地址', '铸币交易哈希', '铸币数量', '交付钱包地址'],
  });
  syncReceiptStatus(receiptId);
  return next;
}
/** 金融机构驳回质押申请（附理由）→ 状态仍质押中（锁仓保留），发行方可修改后重新提交 */
export function rejectPledge(receiptId: string, reason: string, operator: ScfOperatorIdentity) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge || state.pledge.approvalStatus !== 'pending') return null;
  const pledge: PledgeRecord = {
    ...state.pledge,
    approvalStatus: 'rejected',
    rejectReason: reason,
    rejectedAt: nowIso(),
    rejectedBy: operator.label,
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? pledge : p));
  // 驳回即解锁货权（V2.1 业务规则：审核未通过 → 仓库直接解锁，回「可质押」；发行方可修改品类/数量后重新提交，提交时重新锁仓）
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'available',
    pledge,
    pledgeHistory: history,
    lastUpdatedBy: operator.label,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * V9.71 用户撤销被驳回的质押申请：approvalStatus → 'cancelled'，仓库解除锁仓中。
 * pledgeStatus 保持 'pledged'（货品仍锁仓，等仓库上传解锁凭证后货权释放）；
 * 仓库上传解锁凭证（submitPledgeCancelUnlockVoucher）后回 'available' 可重新质押。
 */
/**
 * V9.79 四级逐级驳回（质押链）：财务主管→财务专员→业务主管→运营专员→商户。
 * 驳回退职责链上一环重审（重审通过回到驳回你的那一级）；只有运营专员驳回才终驳打回商户。
 * - 财务管理岗（放款确认岗）驳回 → 财务专员（放款初审）重审：approved 保留、releaseReviewedBy 清空
 * - 财务专员（放款初审岗）驳回 → 业务主管（质押复核）重审：releaseReviewedBy 清空且 approved 撤回 → 复核态
 * - 业务主管（质押复核岗）驳回 → 运营专员（质押初审）重审：回初审态（firstReviewedBy 保留留痕，清 firstReview 定稿）
 * - 运营专员（初审岗）驳回 → 终驳回打回商户（rejected，V2.1 驳回即解锁）
 * 须填写驳回理由（必填，数据层兜底）。
 */
export function escalateRejectPledge(
  receiptId: string,
  opts: { reason: string },
  operator: ScfOperatorIdentity,
) {
  const reason = opts.reason.trim();
  if (!reason) return null;
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const pledge = state.pledge;
  const now = nowIso();
  const base: PledgeRecord = { ...pledge, rejectedBy: operator.label, rejectReason: reason, rejectedAt: now };
  let record: PledgeRecord | null = null;
  if (isPledgeAwaitingReleaseConfirm(pledge)) {
    // V9.114 修订二（口径修正）：财务主管（放款确认岗）驳回 → **释放已入池的仓单数字凭证返还商户**（联动记账：质押池 B → 商户托管 A）
    // + 清空入池三件套 + 退业务主管（质押复核）重审（approvalStatus 撤回 'pending'，否则业务主管在「待审批」筛选与复核按钮下都看不到该记录）。
    // 重审通过后商户需重新触发「确认质押」将数字化凭证再次入池，方可继续放款流程。
    walletDeposit('merchant', {
      fromAddress: getPledgePoolConfig().rwaReceiveAddress,
      fromLabel: '金融机构质押池（驳回释放返还）',
      symbol: state.mintDelivery?.tokenSymbol || 'RWA',
      amount: pledge.tokenAmount,
      note: `驳回释放返还 · ${pledge.receiptNo}`,
    });
    // V9.114 修订二：托管事件流水对称记录（B→A 出账，与入池时的 A→B 对应——托管门户持仓勾稽）
    recordCustodyInstruction({
      action: '托管指令 · 驳回释放返还',
      receiptNo: pledge.receiptNo,
      detail: `${pledge.tokenAmount} 个数字化凭证由金融机构质押池（B）退回商家托管地址（A）——放款确认驳回`,
      sourcePortal: '金融机构供应链金融后台',
      confirmedBy: operator.label,
    });
    record = { ...base, approvalStatus: 'pending' as never, releaseReviewedBy: undefined, releaseReviewedAt: undefined, releaseReviewedPosition: undefined, releaseReviewNote: undefined, approvedAt: undefined, approvedBy: undefined, approvedPosition: undefined, approvedNote: undefined, tokenTransferredAt: undefined, transferTxHash: undefined, transferSignerWallet: undefined, rejectedToRole: 'biz_supervisor' as never };
  } else if (isPledgeAwaitingReleaseFirstReview(pledge)) {
    // V9.88 财务专员（放款初审岗）驳回 → 进入「待财务主管复核驳回」（放款流程内驳回，approvalStatus 保持 approved）
    record = { ...base, releaseReviewedBy: undefined, releaseReviewedAt: undefined, releaseReviewedPosition: undefined, releaseReviewNote: undefined, approvedAt: undefined, approvedBy: undefined, approvedPosition: undefined, rejectedToRole: 'fin_manager_review' as never };
  } else if (isPledgeAwaitingSecondReview(pledge)) {
    // 业务主管驳回 → 运营专员重审：回初审态（初审留痕保留——上一轮由运营专员重审）
    record = { ...base, rejectedToRole: 'ops_specialist' as never };
  } else if (isPledgeAwaitingFirstReview(pledge)) {
    // 运营专员终驳回 → 打回商户（rejected + 驳回即解锁 V2.1）
    record = { ...base, rejectedToRole: 'merchant' as never };
  }
  if (!record) return null;
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? record : p));
  let pledgeStatus = state.pledgeStatus;
  if (record.rejectedToRole === 'merchant') {
    // V2.1 驳回即解锁
    pledgeStatus = 'available';
  } else if (record.rejectedToRole === 'biz_supervisor') {
    // 退回复核待办（approvalStatus 已回 pending → pledgeStatus 回 'pledged' 质押审批中；
    // 若财务主管驳回已释放入池凭证（tokenTransferredAt 清空），pledgeStatus 回 'approved' 待商户重新确认质押）
    pledgeStatus = record.tokenTransferredAt ? ('pledged' as never) : ('approved' as never);
  } else {
    // 财务线驳回（fin_manager_review/fin_specialist）：pledgeStatus 保持 'approved'（放款流程内退回，凭证已铸不动）
    pledgeStatus = 'approved';
  }
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus,
    pledge: record,
    pledgeHistory: history,
    lastUpdatedBy: operator.label,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * V9.88 财务主管复核财务专员驳回——「同意驳回」：
 * 释放质押池中的 仓单数字化凭证返还商户（联动记账），随后退回业务主管（质押复核）重审。
 * 数据口径：approved 撤回（approvedAt/By/Position 清）、放款初审留痕保持清空；数字凭证返还记账后
 * transferTxHash/SignerWallet/At 清空（入池记录随重审重建）。rejectedToRole → 'biz_supervisor'。
 */
export function approvePledgeFinSpecialistReject(
  receiptId: string,
  opts: { note?: string },
  operator: ScfOperatorIdentity,
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const pledge = state.pledge;
  if (pledge.rejectedToRole !== 'fin_manager_review') return null;
  if (!can(operator.position, 'pledge.second_release')) return null;
  // V9.114 修订二（口径修正）：财务主管同意财务专员驳回 → **释放已入池凭证返还商户**（联动记账：质押池 B → 商户托管 A）
  // + 清空入池三件套 + 退业务主管重审（approvalStatus 撤回 'pending'，pledgeStatus 回 'approved' 待商户重新确认质押）
  const now = nowIso();
  const record: PledgeRecord = {
    ...pledge,
    approvalStatus: 'pending',
    approvedAt: undefined,
    approvedBy: undefined,
    approvedPosition: undefined,
    approvedNote: undefined,
    releaseReviewedBy: undefined,
    releaseReviewedAt: undefined,
    releaseReviewedPosition: undefined,
    releaseReviewNote: undefined,
    tokenTransferredAt: undefined,
    transferTxHash: undefined,
    transferSignerWallet: undefined,
    rejectedToRole: 'biz_supervisor',
    rejectReviewNote: opts.note?.trim() || undefined,
    rejectReviewedBy: operator.label,
    rejectReviewedAt: now,
    rejectReviewApproved: true,
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? record : p));
  walletDeposit('merchant', {
    fromAddress: getPledgePoolConfig().rwaReceiveAddress,
    fromLabel: '金融机构质押池（驳回释放返还）',
    symbol: state.mintDelivery?.tokenSymbol || 'RWA',
    amount: pledge.tokenAmount,
    note: `驳回释放返还 · ${pledge.receiptNo}`,
  });
  // V9.114 修订二：托管事件流水对称记录（B→A 出账）
  recordCustodyInstruction({
    action: '托管指令 · 驳回释放返还',
    receiptNo: pledge.receiptNo,
    detail: `${pledge.tokenAmount} 个数字化凭证由金融机构质押池（B）退回商家托管地址（A）——财务主管同意财务专员驳回`,
    sourcePortal: '金融机构供应链金融后台',
    confirmedBy: operator.label,
  });
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'approved',
    pledge: record,
    pledgeHistory: history,
    lastUpdatedBy: operator.label,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * V9.88 财务主管复核财务专员驳回——「拒绝驳回」：
 * 不释放数字凭证，退回财务专员（放款初审）重审；须填写拒绝理由（落 rejectReviewNote 供专员查看）。
 */
export function rejectPledgeFinSpecialistReject(
  receiptId: string,
  opts: { reason: string },
  operator: ScfOperatorIdentity,
) {
  const reason = opts.reason.trim();
  if (!reason) return null;
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const pledge = state.pledge;
  if (pledge.rejectedToRole !== 'fin_manager_review') return null;
  if (!can(operator.position, 'pledge.second_release')) return null;
  const now = nowIso();
  const record: PledgeRecord = {
    ...pledge,
    rejectedToRole: 'fin_specialist',
    rejectReviewNote: reason,
    rejectReviewedBy: operator.label,
    rejectReviewedAt: now,
    rejectReviewApproved: false,
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? record : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    // V9.114：入池态保留（transferred 下同意驳回同样不回退 approved）
    pledgeStatus: state.pledgeStatus,
    pledge: record,
    pledgeHistory: history,
    lastUpdatedBy: operator.label,
  });
  syncReceiptStatus(receiptId);
  return next;
}

export function cancelPledge(receiptId: string, pledgeId: string, operator = '南通仓商户') {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.pledgeHistory.find((p) => p.id === pledgeId);
  if (!target || target.approvalStatus !== 'rejected') return null;
  const record: PledgeRecord = {
    ...target,
    approvalStatus: 'cancelled',
    cancelledAt: nowIso(),
    cancelledBy: operator,
    cancelUnlockPending: true,
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledgeId ? record : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    // 货品仍锁仓中（仓库解除锁仓在途）——不回可质押，等仓库上传解锁凭证
    pledgeStatus: 'pledged',
    pledge: state.pledge?.id === pledgeId ? record : state.pledge,
    pledgeHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * V9.71 仓库上传质押撤销的解锁仓凭证：解除锁仓完成 → pledgeStatus 回 'available'（货权释放，可重新质押）。
 * approvalStatus 保持 'cancelled'（终态）；state.pledge 引用清除。
 */
export function submitPledgeCancelUnlockVoucher(
  receiptId: string,
  pledgeId: string,
  voucher: WarehouseVoucherFile,
  operator = '金融机构南通仓 · 保税仓管理员',
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.pledgeHistory.find((p) => p.id === pledgeId);
  if (!target || target.approvalStatus !== 'cancelled' || !target.cancelUnlockPending) return null;
  const record: PledgeRecord = {
    ...target,
    cancelUnlockPending: false,
    cancelUnlockVoucher: voucher,
    cancelUnlockedAt: nowIso(),
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledgeId ? record : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    // 解锁完成 → 货权释放回「可质押」，可重新发起新质押
    pledgeStatus: 'available',
    // 当前质押引用清除（该笔已撤销，仓单回空闲态）
    pledge: state.pledge?.id === pledgeId ? undefined : state.pledge,
    pledgeHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 演示：模拟某条双指令跨系统异步执行失败（用于展示「重试」能力） */
export function simulateInstructionFailure(receiptId: string, redemptionId: string, which: 'warehouse' | 'platform', operator = '质押池合约（自动核付）') {
  return setRedemptionInstruction(receiptId, redemptionId, which, 'failed', operator);
}

/** 失败指令重试 → 重跑并置为已确认 */
export function retryInstruction(receiptId: string, redemptionId: string, which: 'warehouse' | 'platform', operator = '质押池合约（自动核付）') {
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

/**
 * 金融机构后台标记已放款（V9.0 凭据化）：核验用户已质押数字凭证入池凭证后，放款由金融机构管理员钱包执行
 * （核定金额 USDC 转账至用户登记的USDC接收钱包地址），回填托管流水号 → 计息开始，完成质押流程。
 */
/**
 * 金融机构后台标记已放款（V9.0 凭据化：金融机构管理员钱包凭据验证后直接放款，本系统做凭证核验、凭据验证与联动记账）：
 * 风控岗核验数字凭证入池凭证（签名钱包/TxHash/入池时间）无误后，凭邮箱验证码与身份验证器验证码将核定金额 USDC
 * 转账至发行方质押申请时登记的USDC接收钱包地址 → 在后台录入托管转账流水号并标记「已放款」→ 计息开始。
 */
/**
 * V9.57 双人复核 · 放款初审（财务专员）：核验入池凭证 → 留痕，不转账、不改主状态——
 * 真实转账由财务管理岗在「确认放款」时执行。
 */
export function firstReviewRelease(
  receiptId: string,
  opts: { note?: string },
  operator: ScfOperatorIdentity,
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const pledge = state.pledge;
  if (!isPledgeAwaitingReleaseFirstReview(pledge)) return null;
  const record: PledgeRecord = {
    ...pledge,
    releaseReviewedBy: operator.label,
    releaseReviewedAt: nowIso(),
    releaseReviewedPosition: operator.position,
    releaseReviewNote: opts.note?.trim() || undefined,
    // V9.79 四级驳回流转残留清理：重审通过（回到驳回你的那一级——财务主管确认）后痕迹清除
    rejectedBy: undefined,
    rejectReason: undefined,
    rejectedAt: undefined,
    rejectedToRole: undefined,
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? record : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    // V9.114：入池态保留——tokenTransferredAt 已有（商户已发出入池指令），不得回退 approved
    pledgeStatus: state.pledgeStatus,
    pledge: record,
    pledgeHistory: history,
    lastUpdatedBy: operator.label,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * V9.57 双人复核 · 确认放款（财务管理岗）：换人校验 → 执行真实转账（原 releasePledgeHkdap 主体逻辑全保留）。
 * releasedAt/releasedBy 语义 = 确认放款时刻/确认操作岗（财务管理岗）。
 */
export function confirmReleasePledge(
  receiptId: string,
  opts: { emailCode: string; twoFaCode: string; note?: string },
  operator: ScfOperatorIdentity,
): { state: WarehouseTokenizationState; transferId: string } | null {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const receipt = getReceiptById(receiptId);
  const pledge = state.pledge;
  if (!isPledgeAwaitingReleaseConfirm(pledge)) return null;
  // 强制换人：确认岗须与初审岗不同（演示直进豁免）
  if (!canSecondApprove(pledge.releaseReviewedPosition, operator.position)) return null;
  // V9.39：放款凭据验证（金融机构管理员钱包）——激活态 + 邮箱验证码 + 身份验证器验证码三重校验
  const huiyinWallet = getMpcWalletAccount('huiyin');
  if (!huiyinWallet) return null;
  if (!validateWalletVerificationCode('huiyin', huiyinWallet.email, opts.emailCode).valid) return null;
  if (!verifyWalletTwoFaCode('huiyin', opts.twoFaCode)) return null;
  // ── V9.114 放款确认（用户已手动入池——tokenTransferred 三件套由 recordTokenTransferred 落库）──
  // V9.111 修订八：债权凭证不再放款时自动铸造——由财务主管放款后手动发起「铸造债权收益权数字凭证」任务，派合约技术服务方完成
  const poolNow = nowIso();
  const record: PledgeRecord = {
    ...pledge,
    releasedHkdap: pledge.approvedAmount,
    releasedAt: poolNow,
    releasedBy: operator.label,
    releaseConfirmNote: opts.note?.trim() || undefined,
  };
  // V9.21 联动记账（放款前置）：放款本金 + gas 自金融机构管理员 MPC 钱包转出至用户登记的USDC接收钱包；
  // 余额不足（含 gas）在此整体失败——与弹窗侧的置灰拦截同口径，作为数据层兜底。
  const releaseToAddress = state.pledge.stablecoinWalletAddress || huiyinWallet.mpcAddress;
  // V9.112 金融机构放款服务费（千三 · 金融机构额外支付——不动放款本金，商户实收=核定金额；与商户千二合计千五）
  const huiyinLoanFee = calcHuiyinLoanFee(state.pledge.approvedAmount);
  const releaseTransfer = walletTransfer('huiyin', {
    toAddress: releaseToAddress,
    toLabel: '商户钱包（USDC 放款）',
    symbol: 'USDC',
    amount: state.pledge.approvedAmount,
    note: `质押放款 · ${state.pledge.receiptNo}`,
    serviceFee: huiyinLoanFee,
    serviceFeeNote: `放款服务费 0.3%（千三）· 金融机构支付 · 放款总额 ${state.pledge.approvedAmount} USDC`,
  });
  if (!releaseTransfer.success) return null;
  const history = state.pledgeHistory.map((p) => (p.id === record.id ? record : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'accruing',
    pledge: record,
    pledgeHistory: history,
    lastUpdatedBy: operator.label,
  })!;
  syncReceiptStatus(receiptId);
  const config = getPledgePoolConfig();
  // V9.0 联动记账：放款入商户 MPC 钱包（USDC 本金）
  walletDeposit('merchant', {
    fromAddress: config.rwaReceiveAddress,
    fromLabel: '金融机构质押池（USDC 放款）',
    symbol: 'USDC',
    amount: state.pledge.approvedAmount,
    note: `质押放款 · ${state.pledge.receiptNo}`,
  });
  // V9.24：登记链上进度——放款提交后进转账详情页看广播/出块/确认全过程
  const releaseNote = `质押放款 · ${pledge.receiptNo}`;
  const releaseRecord = releaseTransfer.account?.transfers.find((t) => t.txHash && t.note === releaseNote);
  const releaseReceipt = receipt;
  const pending = recordPendingTransfer({
    walletRecordId: releaseRecord?.id,
    txHash: releaseRecord?.txHash || '',
    fromAddress: huiyinWallet.mpcAddress,
    fromLabel: '金融机构管理员钱包',
    toAddress: releaseToAddress,
    toLabel: '商户USDC接收钱包',
    symbol: 'USDC',
    amount: state.pledge.approvedAmount,
    gasFee: releaseRecord?.gasFee ?? DEFAULT_WALLET_GAS_FEE,
    gasSponsor: releaseRecord?.gasSponsor ?? 'self',
    // V9.114 平台服务费（放款服务费千三）随进度单落库——转账详情页可见
    serviceFee: releaseTransfer.serviceFee,
    serviceFeeNote: releaseTransfer.serviceFee ? `放款服务费 0.3%（千三）· 金融机构支付` : undefined,
    chainId: 'eth',
    note: releaseRecord?.note,
    bizType: 'pledge_release',
    bizLabel: `质押放款 · ${state.pledge.receiptNo}`,
    warehouse: {
      receiptNo: state.pledge.receiptNo,
      receiptName: state.pledge.receiptName,
      ownerCompany: releaseReceipt?.ownerCompany,
      location: releaseReceipt?.warehouse,
      tokenAmount: state.pledge.tokenAmount,
      valueShare: state.pledge.valueShare,
      tokenSymbol: state.mintDelivery?.tokenSymbol,
      pledgeStatusLabel: PLEDGE_STATUS_LABELS.accruing,
      loanNo: pledge.id,
      contractNo: pledge.contractNo,
      approvedAmount: pledge.approvedAmount,
      annualRate: getPledgeAnnualRate(pledge),
      loanTermDays: getPledgeLoanTermDays(pledge),
      items: (pledge.lockedItems || []).map((i) => ({
        itemName: i.itemName, batchNo: i.batchNo, quantity: i.quantity, unit: i.unit,
        expiryDate: i.expiryDate, unitPrice: i.unitPrice,
      })),
    },
    followUp: '链上确认后放款本金到账，质押进入「计息中」，按日计提借款利息；财务主管可发起「铸造债权收益权数字凭证」任务派合约技术服务方铸造；商户可在「金融机构质押池」发起解质押。',
    backHref: '/scf/pledges',
    backLabel: '返回质押信息',
  });
  return { state: next, transferId: pending.id };
}

/* ============ V9.114：商户手动发出数字凭证入池指令（复核通过+中介铸币完成后） ============ */

/** 发行方发出数字凭证入池指令（V9.114 恢复商户手动触发）：
 *  复核通过+仓单凭证铸造交付后，商户在质押池发起托管指令——RWA 代币由商家共用地址（A）转入质押池（B），
 *  托管系统执行（无需连接钱包）；入池后进入金融机构财务初审。 */
export function recordTokenTransferred(
  receiptId: string,
  opts: { signerWallet: string; txHash: string },
  operator = '南通仓商户',
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const pledge = state.pledge;
  // 门控：已审批（凭证已铸）+未入池——商户手动入池指令入口
  if (!isPledgeAwaitingTokenTransfer(pledge)) return null;
  const poolTxHash = opts.txHash || `0x${Date.now().toString(16)}c${pledge.id.replace(/\D/g, '').slice(-4).padStart(4, '0')}`;
  const record: PledgeRecord = {
    ...pledge,
    tokenTransferredAt: nowIso(),
    transferTxHash: poolTxHash,
    transferSignerWallet: CUSTODY_SYSTEM_OPERATOR,
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? record : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: 'transferred',
    pledge: record,
    pledgeHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  // 托管指令留痕（A→B）+ 链上进度单（存证）
  const config = getPledgePoolConfig();
  const receipt = getReceiptById(receiptId);
  recordCustodyInstruction({
    action: '托管指令 · 数字凭证入池',
    receiptNo: pledge.receiptNo,
    detail: `${pledge.tokenAmount} 个代币由商家共用地址（A）转入质押池（B）`,
    sourcePortal: '发行方门户',
    confirmedBy: operator,
  });
  recordPendingTransfer({
    txHash: poolTxHash,
    fromAddress: state.mintDelivery?.deliveredWallet || MERCHANT_SHARED_ADDRESS,
    fromLabel: '商户托管地址（A）',
    toAddress: config.rwaReceiveAddress,
    toLabel: '金融机构质押池（B）',
    symbol: state.mintDelivery?.tokenSymbol || 'RWA',
    amount: pledge.tokenAmount,
    gasFee: 0,
    gasSponsor: 'sponsored',
    chainId: 'starrysea',
    note: `数字凭证入池 · ${pledge.receiptNo}`,
    bizType: 'token_transfer_in',
    bizLabel: `数字凭证入池（商户指令）· ${pledge.receiptNo}`,
    warehouse: {
      receiptNo: pledge.receiptNo,
      receiptName: pledge.receiptName,
      ownerCompany: receipt?.ownerCompany,
      location: receipt?.warehouse,
      tokenAmount: pledge.tokenAmount,
      valueShare: pledge.valueShare,
      tokenSymbol: state.mintDelivery?.tokenSymbol,
      pledgeStatusLabel: PLEDGE_STATUS_LABELS.transferred,
      loanNo: pledge.id,
      contractNo: pledge.contractNo,
      approvedAmount: pledge.approvedAmount,
      annualRate: getPledgeAnnualRate(pledge),
      loanTermDays: getPledgeLoanTermDays(pledge),
      items: (pledge.lockedItems || []).map((i) => ({
        itemName: i.itemName, batchNo: i.batchNo, quantity: i.quantity, unit: i.unit,
        expiryDate: i.expiryDate, unitPrice: i.unitPrice,
      })),
    },
    followUp: '数字凭证入池完成（托管系统执行，链上存证）；金融机构财务专员初审、财务管理岗确认放款后，放款本金经金融机构管理员钱包转至你的接收钱包。',
    backHref: '/issuer/warehouse/pledge-pool',
    backLabel: '返回金融机构质押池',
  });
  return next;
}

/* ============ V9.111 修订八：债权收益权数字凭证铸造任务（财务主管发起 → 合约技术服务方交付） ============ */

/** 债权收益权凭证铸造任务派发（财务主管 · 放款确认完成后发起）：
 *  落 PledgeRecord.debtCertTask=pending_task + 派发中介铸币任务（合约技术服务机构），凭证本体由中介交付时铸造。 */
export function assignDebtCertMintTask(
  receiptId: string,
  operator: ScfOperatorIdentity,
): { state: WarehouseTokenizationState; assignmentId: string } | null {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const pledge = state.pledge;
  // 门控：仅已放款（accruing/计息中）且未派过任务
  if (state.pledgeStatus !== 'accruing') return null;
  if (pledge.debtCertTask?.status) return null;
  const now = nowIso();
  const record: PledgeRecord = {
    ...pledge,
    debtCertTask: { status: 'pending_task', assignedAt: now, assignedBy: operator.label },
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? record : p));
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledge: record,
    pledgeHistory: history,
    lastUpdatedBy: operator.label,
  });
  syncReceiptStatus(receiptId);
  // 派发中介任务（合约技术服务机构 · 与发行方铸币任务同通道，任务名含「债权收益权凭证铸造」供中介端识别）
  const receipt = getReceiptById(receiptId);
  const assignment = createIssuerTaskAssignment({
    assetId: receiptId,
    intermediaryId: 'intermediary_starry',
    intermediaryName: 'Starry 合约技术服务机构',
    intermediaryType: 'contract_tech_firm',
    taskType: '债权收益权数字凭证铸造',
    sourceNode: '金融机构 SCF · 放款后债权凭证铸造',
    description: `债权收益权数字凭证铸造任务：底层资产为仓单 ${pledge.receiptNo}（${pledge.receiptName}）质押借款（借款单 ${pledge.id}），放款本金 ${pledge.approvedAmount} USDC · 年化 ${getPledgeAnnualRate(pledge)}% · 借款周期 ${getPledgeLoanTermDays(pledge)} 天。完成债权收益权凭证合约部署与铸造，交付信息（凭证合约地址/TxHash/凭证符号）回填后凭证进入金融机构托管钱包。`,
    dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    assignedBy: `金融机构 ${operator.label}`,
    status: 'assigned',
    deliverables: ['凭证合约地址', '铸造交易哈希', '凭证符号', '铸造数量'],
  });
  return { state: next!, assignmentId: assignment.id };
}

/** 债权收益权凭证铸造交付（合约技术服务方 · 中介门户提交）：
 *  按交付信息铸造 DebtCertificate（进金融机构托管钱包）→ debtCertTask=minted → 任务完成。 */
export function completeDebtCertMint(
  receiptId: string,
  delivery: { contractAddress: string; tokenSymbol: string; mintTxHash: string },
  operator = 'Starry 合约技术服务机构',
): DebtCertificate | null {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state?.pledge) return null;
  const pledge = state.pledge;
  // 门控：当前质押单须处于「凭证铸造任务待交付」状态（pledgeId 由数据层从 state.pledge 取，中介侧无需传）
  if (pledge.debtCertTask?.status !== 'pending_task') return null;
  const huiyinWallet = getMpcWalletAccount('huiyin');
  const now = nowIso();
  // 凭证编号全局递增（与种子补丁计数口径一致，保证 certNo 唯一）
  const debtSeq = String(getDebtCertificates().length + 1).padStart(4, '0');
  const receipt = getReceiptById(receiptId);
  const debtCert: DebtCertificate = {
    id: `debt_${Date.now()}`,
    certNo: `HY-DC-${new Date().getFullYear()}-${debtSeq}`,
    pledgeId: pledge.id,
    receiptId,
    receiptNo: pledge.receiptNo,
    receiptName: pledge.receiptName,
    ownerCompany: receipt?.ownerCompany,
    receiptTokenSymbol: state.mintDelivery?.tokenSymbol,
    receiptContractAddress: state.mintDelivery?.contractAddress,
    faceAmount: pledge.approvedAmount,
    annualRate: getPledgeAnnualRate(pledge),
    termDays: getPledgeLoanTermDays(pledge),
    releasedAt: pledge.releasedAt || now,
    maturityDate: new Date(new Date(pledge.releasedAt || now).getTime() + getPledgeLoanTermDays(pledge) * 86400000).toISOString().slice(0, 10),
    contractAddress: delivery.contractAddress.trim(),
    tokenSymbol: delivery.tokenSymbol.trim().toUpperCase(),
    mintTxHash: delivery.mintTxHash.trim(),
    mintedAt: now,
    holder: 'huiyin_custody',
    holderAddress: huiyinWallet?.mpcAddress,
    settledShare: 0,
    status: 'active',
  };
  const record: PledgeRecord = {
    ...pledge,
    debtCertTask: { ...pledge.debtCertTask!, status: 'minted', deliveredAt: now, deliveredBy: operator },
  };
  const history = state.pledgeHistory.map((p) => (p.id === pledge.id ? record : p));
  upsertWarehouseTokenizationState(receiptId, {
    pledge: record,
    pledgeHistory: history,
    debtCertificates: [...(state.debtCertificates ?? []), debtCert],
    lastUpdatedBy: operator,
  });
  // 凭证入金融机构托管钱包（商户不可见）
  walletDeposit('huiyin', {
    fromAddress: '0x0000000000000000000000000000000000000000',
    fromLabel: '合约技术服务方铸造 · 债权收益权凭证',
    symbol: debtCert.tokenSymbol,
    amount: 1,
    note: `债权收益权凭证铸造 · ${pledge.receiptNo}`,
  });
  // 链上留痕：凭证铸造（金融机构侧可见）
  recordPendingTransfer({
    txHash: debtCert.mintTxHash,
    fromAddress: '0x0000000000000000000000000000000000000000',
    fromLabel: '合约技术服务方铸造',
    toAddress: huiyinWallet?.mpcAddress ?? '',
    toLabel: '债权凭证托管钱包（D）',
    symbol: debtCert.tokenSymbol,
    amount: 1,
    gasFee: 0,
    gasSponsor: 'sponsored',
    chainId: 'starrysea',
    note: `债权收益权凭证铸造 · ${pledge.receiptNo}`,
    bizType: 'debt_cert_mint',
    bizLabel: `债权收益权凭证铸造 · ${debtCert.certNo}`,
    warehouse: {
      receiptNo: pledge.receiptNo,
      receiptName: pledge.receiptName,
      ownerCompany: receipt?.ownerCompany,
      location: receipt?.warehouse,
      tokenAmount: pledge.tokenAmount,
      valueShare: pledge.valueShare,
      tokenSymbol: state.mintDelivery?.tokenSymbol,
      pledgeStatusLabel: PLEDGE_STATUS_LABELS.accruing,
      loanNo: pledge.id,
      approvedAmount: debtCert.faceAmount,
      annualRate: debtCert.annualRate,
      loanTermDays: debtCert.termDays,
    },
    followUp: '债权收益权数字凭证已铸造并进入金融机构托管钱包（一期我方托管）；生命周期与质押单一致，解押结清后自动锁定失效，到期未结清按逾期处置。',
    backHref: '/scf/debt-certificates',
    backLabel: '返回债权凭证',
  });
  return debtCert;
}

/**
 * 发行方提交解质押申请（人工审核流第一步，落申请单）：
 * 用户选在押仓单 → 勾选品类/数量 + 填写期望还款日期 → 提交后状态「待金融机构核算审核」，
 * 具体应还本息合计金额由金融机构管理员核算审核后确定（申请时系统预估仅供参考）。
 */
export function redeemPledge(
  receiptId: string,
  selections: ItemSelection[],
  amounts: { principal: number; interest: number; total: number },
  opts: { requestedRepayDate: string; pledgeId?: string },
  operator = '南通仓商户',
) {
  const receipt = getReceiptById(receiptId);
  const state = getWarehouseTokenizationState(receiptId);
  if (!receipt || !state) return null;
  // V9.0：还款钱包地址由商户 MPC 钱包自动注入（未激活拦截在页面层，此处兜底）
  const walletAddress = getWalletMpcAddress('merchant');
  if (!walletAddress) return null;
  const valueShare = selections.reduce((sum, s) => sum + s.valueShare, 0);
  const now = nowIso();
  const record: RedemptionRecord = {
    id: `rdm_${Date.now()}`,
    receiptId,
    receiptNo: receipt.receiptNo,
    receiptName: receipt.name,
    pledgeId: opts.pledgeId,
    redeemedTokenAmount: valueShare / 100,
    redeemedValueShare: valueShare,
    principalAmount: amounts.principal,
    interestAmount: amounts.interest,
    repaidAmount: amounts.total,
    requestedRepayDate: opts.requestedRepayDate,
    // 还款钱包地址（V9.0：自动取商户 MPC 钱包地址，无需用户录入）
    repayWalletAddress: walletAddress,
    // 提交申请即「待金融机构核算审核」——本息合计与最晚还款日期由金融机构管理员核算后确定
    approvalStatus: 'pending_review',
    instructionWarehouse: 'pending',
    instructionPlatform: 'pending',
    unlockedItems: selections,
    redeemedAt: now,
  };
  const next = upsertWarehouseTokenizationState(receiptId, {
    redemptionHistory: [...state.redemptionHistory, record],
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 被驳回的解质押申请：发行方修改品类/数量与期望还款日期后重新提交（复用原记录 id，重置审核链） */
/**
 * V9.72 用户撤销被驳回的解押申请：approvalStatus → 'cancelled'（终态，无需仓库配合——
 * 解押申请本身未产生锁仓，货品锁仓仍在原质押上不受影响）。
 */
export function cancelRedemption(receiptId: string, redemptionId: string, operator = '南通仓商户') {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId && r.approvalStatus === 'rejected');
  if (!target) return null;
  const record: RedemptionRecord = {
    ...target,
    approvalStatus: 'cancelled',
    cancelledAt: nowIso(),
    cancelledBy: operator,
  };
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));
  const next = upsertWarehouseTokenizationState(receiptId, {
    redemptionHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

export function resubmitRedemption(
  receiptId: string,
  redemptionId: string,
  selections: ItemSelection[],
  amounts: { principal: number; interest: number; total: number },
  opts: { requestedRepayDate: string; pledgeId?: string },
  operator = '南通仓商户',
) {  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  // V9.0：还款钱包地址自动取商户 MPC 钱包地址
  const walletAddress = getWalletMpcAddress('merchant');
  if (!walletAddress) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId && r.approvalStatus === 'rejected');
  if (!target) return null;
  const valueShare = selections.reduce((sum, s) => sum + s.valueShare, 0);
  const record: RedemptionRecord = {
    ...target,
    redeemedTokenAmount: valueShare / 100,
    redeemedValueShare: valueShare,
    principalAmount: amounts.principal,
    interestAmount: amounts.interest,
    repaidAmount: amounts.total,
    requestedRepayDate: opts.requestedRepayDate,
    repayWalletAddress: walletAddress,
    approvalStatus: 'pending_review',
    // 重新提交：清除上一轮审核与还款残留
    reviewedAt: undefined,
    reviewedBy: undefined,
    approvedPrincipal: undefined,
    approvedInterest: undefined,
    approvedTotalAmount: undefined,
    latestRepayDate: undefined,
    reviewNote: undefined,
    rejectReason: undefined,
    rejectedAt: undefined,
    repaidAt: undefined,
    repayFromWallet: undefined,
    walletMatched: undefined,
    settledAt: undefined,
    settledBy: undefined,
    settleReviewedBy: undefined,
    settleReviewedAt: undefined,
    settleReviewedPosition: undefined,
    settleReviewNote: undefined,
    returnTxHash: undefined,
    instructionWarehouse: 'pending',
    instructionPlatform: 'pending',
    unlockedItems: selections,
    redeemedAt: nowIso(),
  };
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));
  const next = upsertWarehouseTokenizationState(receiptId, {
    redemptionHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * 金融机构管理员核算审核（人工审核流第二步）：
 * 核定应还本金/利息/本息合计金额 + 最晚还款日期（均可人工调整，不自动采信系统预估）→ 通过；
 * 或填写理由驳回（发行方可修改后重新提交）。
 */
/**
 * V9.74 解押核算拆双人复核：
 * 初审（业务专员）：核定本金/利息/本息合计 + 最晚还款日期 → 'pending_second_review'（留痕不接受后续改价）；
 * 复核（业务主管）：确认核定结果（强制换人）→ 'approved'（用户可还款）。驳回任一阶段均可（rejected，可修改重提）。
 */
export function reviewRedemption(
  receiptId: string,
  redemptionId: string,
  decision: { approved: boolean; principal?: number; interest?: number; total: number; latestRepayDate: string; note?: string; rejectReason?: string },
  operator: ScfOperatorIdentity,
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId && r.approvalStatus === 'pending_review');
  if (!target) return null;
  const record: RedemptionRecord = decision.approved
    ? {
        ...target,
        approvalStatus: 'pending_second_review',
        reviewedAt: nowIso(),
        reviewedBy: operator.label,
        reviewedPosition: operator.position,
        approvedPrincipal: decision.principal ?? target.principalAmount,
        approvedInterest: decision.interest ?? target.interestAmount,
        approvedTotalAmount: decision.total,
        latestRepayDate: decision.latestRepayDate,
        reviewNote: decision.note,
      }
    : {
        ...target,
        approvalStatus: 'rejected',
        reviewedAt: nowIso(),
        reviewedBy: operator.label,
        reviewedPosition: operator.position,
        rejectReason: decision.rejectReason || '核算不通过',
        rejectedAt: nowIso(),
      };
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));
  const next = upsertWarehouseTokenizationState(receiptId, {
    redemptionHistory: history,
    lastUpdatedBy: operator.label,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * V9.74 解押核算复核（业务主管）：强制换人（须与初审岗不同，演示直进豁免）；
 * 确认核定结果（可调整不涉及——本复核不接受改价，需调整请驳回退回重审）→ 'approved'。
 */
export function secondReviewRedemption(
  receiptId: string,
  redemptionId: string,
  opts: { note?: string },
  operator: ScfOperatorIdentity,
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId && r.approvalStatus === 'pending_second_review');
  if (!target) return null;
  if (!canSecondApprove(target.reviewedPosition, operator.position)) return null;
  const record: RedemptionRecord = {
    ...target,
    approvalStatus: 'approved',
    secondReviewedAt: nowIso(),
    secondReviewedBy: operator.label,
    secondReviewedPosition: operator.position,
    secondReviewNote: opts.note?.trim() || undefined,
  };
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));
  const next = upsertWarehouseTokenizationState(receiptId, {
    redemptionHistory: history,
    lastUpdatedBy: operator.label,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** V9.74 解押核算待复核判定 */
export function isRedemptionAwaitingSecondReview(r: RedemptionRecord): boolean {
  return r.approvalStatus === 'pending_second_review';
}

/**
 * V9.79 四级逐级驳回（解押链）：回款确认岗（财务管理岗）→ 回款初审岗（财务专员）→ 核算复核岗（业务主管）→ 核算初审岗（运营专员）→ 商户。
 * - 财务管理岗（回款确认）驳回 → 财务专员（回款初审）重审：settleReviewedBy 清空（退回回款初审）
 * - 财务专员（回款初审）驳回 → 业务主管（核算复核）重审：回款初审留痕清空 + 核定撤回 → pending_second_review 复核态
 * - 业务主管（核算复核）驳回 → 运营专员（核算初审）重审：pending_second_review → pending_review（初审核定保留留痕，复核重开）
 * - 迴营专员（核算初审）驳回 → 终驳回打回商户（rejected，可修改重提）
 * 须填写驳回理由（必填，数据层兜底）。
 */
export function escalateRejectRedemption(
  receiptId: string,
  redemptionId: string,
  opts: { reason: string },
  operator: ScfOperatorIdentity,
) {
  const reason = opts.reason.trim();
  if (!reason) return null;
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId);
  if (!target) return null;
  const now = nowIso();
  const base: RedemptionRecord = { ...target, rejectedBy: operator.label, rejectReason: reason, rejectedAt: now };
  let record: RedemptionRecord | null = null;
  if (isRedemptionAwaitingSettleConfirm(target)) {
    // 财务主管（回款确认岗）驳回 → 财务专员重审
    record = { ...base, settleReviewedBy: undefined, settleReviewedAt: undefined, settleReviewedPosition: undefined, settleReviewNote: undefined, rejectedToRole: 'fin_specialist' as never };
  } else if (isRedemptionAwaitingSettleFirstReview(target)) {
    // 财务专员（回款初审岗）驳回 → 业务主管重审：回款初审留痕清空 + 核定撤回 → 核算复核态
    record = { ...base, settleReviewedBy: undefined, settleReviewedAt: undefined, settleReviewedPosition: undefined, settleReviewNote: undefined, approvalStatus: 'pending_second_review' as never, rejectedToRole: 'biz_supervisor' as never };
  } else if (target.approvalStatus === 'pending_second_review') {
    // 业务主管（核算复核岗）驳回 → 运营专员重审：退回初审态（复核可重新驳回/初审可改核定重审）
    record = { ...base, approvalStatus: 'pending_review' as never, secondReviewedAt: undefined, secondReviewedBy: undefined, secondReviewedPosition: undefined, secondReviewNote: undefined, rejectedToRole: 'ops_specialist' };
  } else if (target.approvalStatus === 'pending_review') {
    // 运营专员终驳回 → 打回商户（rejected，可修改重提）
    record = { ...base, approvalStatus: 'rejected' };
  }
  if (!record) return null;
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));
  const next = upsertWarehouseTokenizationState(receiptId, {
    redemptionHistory: history,
    lastUpdatedBy: operator.label,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * 用户确认还款（人工审核流第三步 · 需审核通过后进行）：
 * 用户连接钱包（须与质押申请钱包一致）签名将金融机构核定的本息 USDC 一次性转至质押池
 * → 落还款记录（TxHash）→ 状态「已还款 · 待金融机构确认回款」。
 */
export function confirmRedemptionRepayment(
  receiptId: string,
  redemptionId: string,
  opts: { emailCode: string; twoFaCode: string },
  operator = '南通仓商户',
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId && r.approvalStatus === 'approved');
  if (!target) return null;
  // V9.39：还款凭据验证（商户钱包）——激活态 + 邮箱验证码 + 身份验证器验证码三重校验
  const merchantWallet = getMpcWalletAccount('merchant');
  if (!merchantWallet) return null;
  if (!validateWalletVerificationCode('merchant', merchantWallet.email, opts.emailCode).valid) return null;
  if (!verifyWalletTwoFaCode('merchant', opts.twoFaCode)) return null;
  // V9.1 联动记账：本息自商户 MPC 钱包转出至金融机构 USDC 收款地址（= 金融机构管理员钱包 MPC 地址；未激活整体失败）
  const hkdapReceiveAddress = getHkdapReceiveAddress();
  if (!hkdapReceiveAddress) return null;
  const due = getRedemptionDueAmounts(target);
  // V9.112 商户还款服务费（千二 · 商户支付——融资款优先扣千二、累计封顶=融资总额×0.2%；gas 费商户钱包支付）
  const repayServiceFee = calcMerchantServiceFee(due.total).fee;
  const transferResult = walletTransfer('merchant', {
    toAddress: hkdapReceiveAddress,
    toLabel: '金融机构质押池（USDC 收款）',
    symbol: 'USDC',
    amount: due.total,
    note: `解押还款 · ${target.receiptNo}`,
    serviceFee: repayServiceFee,
    serviceFeeNote: `还款服务费 0.2%（千二）· 商户支付 · 封顶内计收`,
  });
  if (!transferResult.success) return null;
  // V9.136 财务对账联动：商户还款到账金融机构钱包（huiyin in 记录——对账科目「商户还款」，与商户 out 记录勾稽）
  walletDeposit('huiyin', {
    fromAddress: merchantWallet.mpcAddress,
    fromLabel: '商户钱包（解押还款）',
    symbol: 'USDC',
    amount: due.total,
    note: `商户还款 · ${target.receiptNo}`,
  });
  // 新流程商户必用自己 MPC 地址还款，地址一致性恒一致（字段保留兼容历史种子）
  const walletMatched = true;
  // V9.66：还款转账哈希在落库前取（本次转账记录即含 txHash）
  const repayRecord = transferResult.account?.transfers.find((t) => t.txHash && t.note === `解押还款 · ${target.receiptNo}`);
  const record: RedemptionRecord = {
    ...target,
    approvalStatus: 'repaid',
    repaidAt: nowIso(),
    repayFromWallet: merchantWallet.mpcAddress,
    walletMatched,
    repayTxHash: repayRecord?.txHash || target.repayTxHash,
  };
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));
  const next = upsertWarehouseTokenizationState(receiptId, {
    redemptionHistory: history,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  // V9.24：登记链上进度——还款提交后进转账详情页看广播/出块/确认全过程
  const repayReceipt = getReceiptById(receiptId);
  const pending = recordPendingTransfer({
    walletRecordId: repayRecord?.id,
    txHash: repayRecord?.txHash || '',
    fromAddress: merchantWallet.mpcAddress,
    fromLabel: '商户钱包',
    toAddress: hkdapReceiveAddress,
    toLabel: '金融机构质押池（USDC 收款）',
    symbol: 'USDC',
    amount: due.total,
    gasFee: repayRecord?.gasFee ?? DEFAULT_WALLET_GAS_FEE,
    gasSponsor: repayRecord?.gasSponsor ?? 'self',
    // V9.114 平台服务费（还款服务费千二）随进度单落库——转账详情页可见
    serviceFee: transferResult.serviceFee,
    serviceFeeNote: transferResult.serviceFee ? `还款服务费 0.2%（千二）· 商户支付` : undefined,
    chainId: 'eth',
    note: repayRecord?.note,
    bizType: 'redemption_repay',
    bizLabel: `解押还款 · ${target.receiptNo}`,
    warehouse: {
      receiptNo: target.receiptNo,
      receiptName: target.receiptName,
      ownerCompany: repayReceipt?.ownerCompany,
      location: repayReceipt?.warehouse,
      tokenAmount: target.redeemedTokenAmount,
      valueShare: target.redeemedValueShare,
      tokenSymbol: state.mintDelivery?.tokenSymbol,
      pledgeStatusLabel: PLEDGE_STATUS_LABELS[state.pledgeStatus],
      loanNo: target.id,
      approvedAmount: target.approvedTotalAmount,
      latestRepayDate: target.latestRepayDate,
      items: (target.unlockedItems || []).map((i) => ({
        itemName: i.itemName, batchNo: i.batchNo, quantity: i.quantity, unit: i.unit,
        expiryDate: i.expiryDate, unitPrice: i.unitPrice,
      })),
    },
    followUp: '链上确认后本息到账，等待金融机构风控岗人工核对——核对无误将释放被质押数字凭证并通知保税仓解锁所选品类。',
    backHref: '/issuer/warehouse/pledge-pool',
    backLabel: '返回金融机构质押池',
  });
  return { state: next, transferId: pending.id };
}

/**
 * 金融机构人工确认回款（人工审核流第四步 · 终审）：
 * 风控岗核对到账本息金额（与核定一致）、来源钱包地址（与质押登记地址一致）、还款 TxHash 无误后确认 →
 * ① 质押池释放对应被质押的仓单 仓单数字化凭证转账回用户钱包（生成 TxHash）；
 * ② 同步通知保税仓系统解除所选品类锁仓（双指令，失败可重试）→ 状态「已解质押」。
 */
/**
 * V9.57 双人复核 · 回款初审（财务专员）：核对到账本息/来源钱包/TxHash → 留痕，
 * 不释放数字凭证——释放与双指令由财务管理岗在「确认回款」时执行。
 */
export function firstReviewSettlement(
  receiptId: string,
  redemptionId: string,
  opts: { note?: string },
  operator: ScfOperatorIdentity,
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId);
  if (!target || !isRedemptionAwaitingSettleFirstReview(target)) return null;
  const record: RedemptionRecord = {
    ...target,
    settleReviewedBy: operator.label,
    settleReviewedAt: nowIso(),
    settleReviewedPosition: operator.position,
    settleReviewNote: opts.note?.trim() || undefined,
    // V9.79 四级驳回流转残留清理：重审通过（回到回款确认岗）后痕迹清除
    rejectedBy: undefined,
    rejectReason: undefined,
    rejectedAt: undefined,
    rejectedToRole: undefined,
  };
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));
  const next = upsertWarehouseTokenizationState(receiptId, {
    redemptionHistory: history,
    lastUpdatedBy: operator.label,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * V9.57 双人复核 · 确认回款（财务管理岗）：换人校验 → 原 settleRedemption 主体（释放数字凭证 + 双指令）。
 */
export function confirmSettlement(
  receiptId: string,
  redemptionId: string,
  opts: { note?: string } | undefined,
  operator: ScfOperatorIdentity,
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId);
  if (!target || !isRedemptionAwaitingSettleConfirm(target)) return null;
  // 强制换人：确认岗须与初审岗不同（演示直进豁免）
  if (!canSecondApprove(target.settleReviewedPosition, operator.position)) return null;
  const timestamp = Date.now();
  const returnTxHash = `0x${timestamp.toString(16).padStart(8, '0')}...redeem`;
  // V9.29：金融机构确认回款 → 释放 仓单数字化凭证（指令② done）+ 状态推进「待保税仓解锁凭证」（awaiting_unlock）；
  // 保税仓解锁指令（指令①）保持 pending，由保税仓后台上传解锁仓凭证后置 done 并落终态 settled。
  const record: RedemptionRecord = {
    ...target,
    approvalStatus: 'awaiting_unlock',
    settledAt: nowIso(),
    settledBy: operator.label,
    settleConfirmNote: opts?.note?.trim() || undefined,
    returnTxHash,
    instructionWarehouse: 'pending',
    instructionPlatform: 'done',
  };
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));
  const next = upsertWarehouseTokenizationState(receiptId, {
    redemptionHistory: history,
    lastUpdatedBy: operator.label,
  });
  syncReceiptStatus(receiptId);
  // V9.0 联动记账：被质押 仓单数字化凭证解押返还入商户 MPC 钱包（资产不存在自动添加）
  walletDeposit('merchant', {
    fromAddress: getPledgePoolConfig().rwaReceiveAddress,
    fromLabel: '金融机构质押池（解押返还）',
    symbol: state.mintDelivery?.tokenSymbol || 'RWA',
    amount: target.redeemedTokenAmount,
    note: `解押返还 · ${target.receiptNo}`,
  });
  return next;
}
/**
 * 仓库方上传解锁仓凭证（V9.29 · WMS 后台）：解押申请「待保税仓解锁凭证」→ 凭证落库、
 * 保税仓解锁指令置 done、状态推进终态 settled，并按累计已解押占比落 redeemed/partially_redeemed（货权释放）。
 */
export function submitUnlockVoucher(
  receiptId: string,
  redemptionId: string,
  voucher: WarehouseVoucherFile,
  operator = '金融机构南通仓 · 保税仓管理员',
) {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId && r.approvalStatus === 'awaiting_unlock');
  if (!target) return null;
  const record: RedemptionRecord = {
    ...target,
    approvalStatus: 'settled',
    unlockVoucher: voucher,
    unlockedAt: nowIso(),
    instructionWarehouse: 'done',
  };
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));
  const settledShare = history
    .filter((r) => r.approvalStatus === 'settled')
    .reduce((sum, r) => sum + r.redeemedValueShare, 0);
  // V9.110 债权凭证生命周期联动：结清份额累加（部分解押）→ 全结清（≥99.99%）锁定失效（系统内），与质押单周期一致
  const debtCertificates = (state.debtCertificates ?? []).map((cert) => {
    if (cert.pledgeId !== target.pledgeId || cert.status !== 'active') return cert;
    const settledPrincipal = Math.round(cert.faceAmount * (Math.min(100, settledShare) / 100));
    if (settledShare >= 99.99) {
      return { ...cert, settledShare: settledPrincipal, status: 'settled_locked' as const, lockedAt: nowIso(), lockNote: '借款本息已结清，债权凭证锁定失效（系统内）' };
    }
    return { ...cert, settledShare: settledPrincipal };
  });
  const next = upsertWarehouseTokenizationState(receiptId, {
    pledgeStatus: settledShare >= 99.99 ? 'redeemed' : 'partially_redeemed',
    redemptionHistory: history,
    debtCertificates,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/**
 * 发行方销毁数字凭证（独立「数字凭证销毁」页面；直接输入未质押的数字凭证数量，签名即销毁——
 * 无需录入品类/效期/数量换算；所有未质押的数字凭证均可销毁，无需审批，不触发仓库动作）。
 */
export function burnTokens(
  receiptId: string,
  burnAmount: number,
  burnTxHash: string,
  operator = '南通仓商户',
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

/** V9.123 质押单有效日期（借款到期日）：放款日 + 借款周期（天）；放款时间缺省回退审批/发起时间；无放款为 null。解押还款日期判定与逾期处置的基准日期。 */
export function getPledgeMaturityDate(p: PledgeRecord): string | null {
  if (p.releasedHkdap <= 0) return null;
  const anchor = p.releasedAt ?? p.approvedAt ?? p.startedAt;
  if (!anchor) return null;
  const ms = new Date(anchor).getTime() + getPledgeLoanTermDays(p) * 86400000;
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * V9.124 质押借款逾期判定（质押审核页「已逾期」监测口径，到期即标、不触发处置）：
 * 已放款（releasedHkdap>0 且 releasedAt 落库）+ 仓单仍处活跃质押链（未结清）+ 今日已过借款到期日。
 * 注意区分：releasedAt 语义是确认放款时刻（存在条件），「未结清」由调用方按 pledgeStatus ∈ {accruing, partially_redeemed} 判定；
 * 与解押单逾期处置（evaluateRedemptionOverdueDisposition，处置后留痕）分属两个口径——本函数是处置前的日期监测。
 * @returns null=未逾期/不可判定；数字=已逾期天数（today − maturity，自然日）
 */
export function getPledgeOverdueDays(p: PledgeRecord, nowMs = Date.now()): number | null {
  const maturity = getPledgeMaturityDate(p);
  if (!maturity) return null;
  const today = new Date(nowMs).toISOString().slice(0, 10);
  if (today <= maturity) return null;
  return Math.floor((new Date(`${today}T00:00:00Z`).getTime() - new Date(`${maturity}T00:00:00Z`).getTime()) / 86400000);
}

/** V9.123 解押单逾期处置三规则判定结果 */
export interface RedemptionOverdueDispositionDecision {
  action: 'grace_period' | 'disposal' | null;
  ruleNo: 0 | 1 | 2 | 3;
  note: string;
  pledgeMaturityDate: string | null;
  latestRepayDate: string | null;
}

/**
 * V9.123 解押单逾期处置三规则判定（解押单 approved 且已过最晚还款日期时调用）。
 * 总纲：判断逾期依据 = 还款日期是否在质押单有效期之内——在有效期内一律不算逾期处置；有效期外看实际还款是否在解押限定时间内完成，未完成按逾期处置。
 */
export function evaluateRedemptionOverdueDisposition(
  redemption: RedemptionRecord,
  pledge: PledgeRecord | null,
): RedemptionOverdueDispositionDecision {
  const today = nowIso().slice(0, 10);
  const repayDate = redemption.latestRepayDate || null;
  const maturity = pledge ? getPledgeMaturityDate(pledge) : null;
  if (!repayDate || today <= repayDate) {
    return { action: null, ruleNo: 0, note: '未逾期——还款日期未到', pledgeMaturityDate: maturity, latestRepayDate: repayDate };
  }
  // 规则① 还款日期 < 质押单有效日期（以质押单为准）：解押逾期不处置——货权回归主质押单正常计费
  if (maturity && repayDate < maturity) {
    return { action: 'grace_period', ruleNo: 1, note: `规则① 质押单有效日期（${maturity}）> 解押还款日期（${repayDate}），以质押单为准——解押部分货权回归主质押单正常计费`, pledgeMaturityDate: maturity, latestRepayDate: repayDate };
  }
  // 规则③ 还款日期 = 质押单有效日期：正常还款则解质押，未还款则逾期处置
  if (maturity && repayDate === maturity) {
    return { action: 'disposal', ruleNo: 3, note: `规则③ 还款日期=质押单有效日期（${repayDate}），未按期还款 → 逾期处置解押部分货权`, pledgeMaturityDate: maturity, latestRepayDate: repayDate };
  }
  // 规则② 还款日期 > 质押单有效日期（以还款日期为准）：逾期未还 → 处置解押部分货权；无可比主质押单（无放款）同样按协议处置
  if (!maturity || repayDate > maturity) {
    const cmp = maturity ? `规则② 还款日期（${repayDate}）> 质押单有效日期（${maturity}），以还款日期为准` : '规则② 无已放款主质押单可比（无借款敞口），按协议处置';
    return { action: 'disposal', ruleNo: 2, note: cmp, pledgeMaturityDate: maturity, latestRepayDate: repayDate };
  }
  return { action: null, ruleNo: 0, note: '未逾期', pledgeMaturityDate: maturity, latestRepayDate: repayDate };
}

/** V9.123 解押单逾期处置执行结果 */
export interface RedemptionOverdueExecutionResult {
  state: WarehouseTokenizationState;
  decision: RedemptionOverdueDispositionDecision;
}

/**
 * V9.123 修订：解押单逾期处置自动执行（无需人工点按钮）——解押单 approved 态且已过最晚还款日期时，
 * 读取路径自动扫描并执行三规则效果（幂等留痕防重复），本函数保留为手动兜底入口（同幂等保护）。
 * 规则①（还款日 < 质押单有效日期，宽限归还）：解押部分货权自动回归主质押单正常计费——解押数字凭证回补主质押单
 * （tokenAmount/valueShare 回补、lockedItems 数量回补），解押单落 overdueDisposition='grace_period' 留痕（审核流终止，不再可还款），
 * 主质押单期限/利率不变继续计息。
 * 规则②③（还款日 >= 质押单有效日期，按协议处置）：整单处置——货权/数字凭证归金融机构（maturedToHuiyin 语义），
 * 解押单落 overdueDisposition='disposal' 留痕。
 */
export function executeRedemptionOverdueDisposition(
  receiptId: string,
  redemptionId: string,
  operator: ScfOperatorIdentity,
): RedemptionOverdueExecutionResult | null {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state) return null;
  const target = state.redemptionHistory.find((r) => r.id === redemptionId && r.approvalStatus === 'approved');
  if (!target) return null;
  // 幂等保护：已自动执行过的不重复执行
  if (target.overdueDisposition) return null;
  // 关联质押单（pledgeId 指向；旧数据回退当前质押单）
  const pledge = (target.pledgeId && state.pledgeHistory.find((p) => p.id === target.pledgeId)) || state.pledge || null;
  const decision = evaluateRedemptionOverdueDisposition(target, pledge);
  if (!decision.action) return null;
  const stamp = nowIso();
  const dispositionNote = decision.note;
  const dispositionAt = stamp;
  const dispositionBy = operator.label;
  const record: RedemptionRecord = {
    ...target,
    overdueDisposition: decision.action,
    overdueDispositionAt: dispositionAt,
    overdueDispositionBy: dispositionBy,
    overdueDispositionNote: dispositionNote,
  };
  const history = state.redemptionHistory.map((r) => (r.id === redemptionId ? record : r));

  if (decision.action === 'grace_period') {
    // 规则① 宽限归还：解押数字凭证回补主质押单（凭证数量/占比回补 + 锁仓数量回补），主质押单继续计息
    const pledgeRec = (target.pledgeId && state.pledgeHistory.find((p) => p.id === target.pledgeId)) || state.pledge;
    if (!pledgeRec) return null;
    const patchedPledge: PledgeRecord = {
      ...pledgeRec,
      tokenAmount: pledgeRec.tokenAmount + target.redeemedTokenAmount,
      valueShare: Math.min(100, pledgeRec.valueShare + target.redeemedValueShare),
      lockedItems: pledgeRec.lockedItems.map((li) => {
        const back = target.unlockedItems.find((ui) => ui.itemName === li.itemName);
        return back ? { ...li, quantity: li.quantity + back.quantity } : li;
      }),
    };
    const pledgeHistory = state.pledgeHistory.map((p) => (p.id === patchedPledge.id ? patchedPledge : p));
    const next = upsertWarehouseTokenizationState(receiptId, {
      redemptionHistory: history,
      pledge: patchedPledge.id === state.pledge?.id ? patchedPledge : undefined,
      pledgeHistory,
      lastUpdatedBy: operator.label,
    });
    syncReceiptStatus(receiptId);
    // 联动记账：解押待释放的数字凭证未释放，货权回归——商户钱包无需入账（凭证一直在主质押单侧），不记账
    if (!next) return null;
    return { state: next, decision };
  }
  // 规则②③ 按协议处置：整单货权/数字凭证归金融机构（maturedToHuiyin 语义——transferredToAddress/transferredAt 落库）
  const config = getPledgePoolConfig();
  const debtCertificates = (state?.debtCertificates ?? []).map((cert) => (
    cert.status === 'active'
      ? { ...cert, status: 'overdue_disposed' as const, lockedAt: nowIso(), lockNote: '到期未结清，货权/数字化凭证归金融机构逾期处置，债权凭证随之失效' }
      : cert
  ));
  const next = upsertWarehouseTokenizationState(receiptId, {
    ownership: 'held_by_huiyin',
    pledgeStatus: 'redeemed',
    transferredToAddress: config.overdueReceiveAddress,
    transferredAt: stamp,
    redemptionHistory: history,
    lastUpdatedBy: operator.label,
  });
  if (!next) return null;
  syncReceiptStatus(receiptId);
  return { state: next, decision };
}

/** V9.123 修订：解押单逾期自动处置幂等留痕（localStorage，记录已自动执行过的解押单 id） */
function readOverdueAutoSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    return new Set(JSON.parse(localStorage.getItem(OVERDUE_AUTO_KEY) || '[]') as string[]);
  } catch {
    return new Set();
  }
}

function writeOverdueAutoSet(ids: Set<string>) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(OVERDUE_AUTO_KEY, JSON.stringify([...ids]));
}

/**
 * V9.123 修订：解押单逾期自动处置扫描（读取路径挂载，无需人工点按钮）——
 * 遍历全部仓单，对 approved 态且已过最晚还款日期、且尚未执行处置的解押单自动执行三规则效果：
 * 规则① 宽限归还（货权回归主质押单继续计息）/ 规则②③ 按协议处置（货权归金融机构）。
 * 幂等：单笔执行前查解押单 overdueDisposition 与自动留痕集合，防重复回补/重复处置。
 * @returns 本轮扫描实际执行的解押单 id（供调用方广播状态刷新事件）
 */
function autoApplyOverdueDispositions(): string[] {
  const applied: string[] = [];
  const autoSet = readOverdueAutoSet();
  const states = ((): WarehouseTokenizationState[] => {
    if (typeof window === 'undefined') return [];
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as WarehouseTokenizationState[];
    } catch {
      return [];
    }
  })();
  for (const state of states) {
    for (const r of state.redemptionHistory || []) {
      if (r.approvalStatus !== 'approved' || r.overdueDisposition) continue;
      if (autoSet.has(r.id)) continue;
      const pledge = (r.pledgeId && state.pledgeHistory.find((p) => p.id === r.pledgeId)) || state.pledge || null;
      const decision = evaluateRedemptionOverdueDisposition(r, pledge);
      if (!decision.action) continue;
      // 复用 executeRedemptionOverdueDisposition 主体（单笔写路径同幂等），执行后记自动留痕
      const result = executeRedemptionOverdueDisposition(state.receiptId, r.id, { label: '金融机构质押池（逾期自动处置）', position: 'both' as never });
      if (result) {
        autoSet.add(r.id);
        applied.push(r.id);
      }
    }
  }
  if (applied.length) writeOverdueAutoSet(autoSet);
  return applied;
}

/** 180 天到期未赎回：货权/数字凭证归金融机构 → 金融机构解押释放货权（销毁与否自定）。关联债权凭证联动「已逾期处置」（失效） */
export function maturedToHuiyin(receiptId: string, operator = '金融机构质押池') {
  const config = getPledgePoolConfig();
  const state = getWarehouseTokenizationState(receiptId);
  // 债权凭证生命周期联动：逾期处置 → active 凭证全部失效（overdue_disposed）
  const debtCertificates = (state?.debtCertificates ?? []).map((cert) => (
    cert.status === 'active'
      ? { ...cert, status: 'overdue_disposed' as const, lockedAt: nowIso(), lockNote: '到期未结清，货权/数字化凭证归金融机构逾期处置，债权凭证随之失效' }
      : cert
  ));
  const next = upsertWarehouseTokenizationState(receiptId, {
    ownership: 'held_by_huiyin',
    pledgeStatus: 'redeemed',
    // 被质押 仓单数字化凭证归金融机构：转移至池配置的「逾期仓单（仓单数字化凭证）接收地址」（V6.1）
    transferredToAddress: config.overdueReceiveAddress,
    transferredAt: nowIso(),
    debtCertificates,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 货权归金融机构的仓单 → 金融机构解质押仓库（解锁质押锁仓，置为「未锁定」，方可达提货/自行销毁） */
export function releaseHuiyinPledge(receiptId: string, operator = '金融机构质押池') {
  const state = getWarehouseTokenizationState(receiptId);
  if (!state || state.ownership !== 'held_by_huiyin') return null;
  const next = upsertWarehouseTokenizationState(receiptId, {
    heldPledgeReleased: true,
    lastUpdatedBy: operator,
  });
  syncReceiptStatus(receiptId);
  return next;
}

/** 金融机构到期处置后自行销毁（整仓销毁：1 仓单 = 1 数字凭证） */
export function huiyinBurnAfterMaturity(
  receiptId: string,
  burnTxHash: string,
  operator = '金融机构质押池',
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
  minted: '已创建',
  delivered_to_issuer: '数字凭证已交付发行方',
  mint_failed: '创建失败（任务关闭，仓单随时可用）',
};

export const PLEDGE_STATUS_LABELS: Record<PledgeStatus, string> = {
  available: '可质押',
  pledged: '质押中 · 审批中',
  approved: '已审批 · 待数字凭证入池',
  transferred: '数字凭证已入池 · 待放款',
  accruing: '计息中',
  redeemed: '已解质押（赎回）',
  partially_redeemed: '部分解质押',
  burned: '已销毁',
  re_pledged: '已再次质押',
};

/** 跨门户状态徽章（综合两轴） */
export function getWarehouseBadgeLabel(state: WarehouseTokenizationState): string {
  if (state.ownership === 'held_by_huiyin') {
    return state.heldPledgeReleased ? '货权归金融机构 · 未锁定（可提货）' : '货权归金融机构 · 质押锁仓中（待金融机构解质押）';
  }
  if (state.pledgeStatus === 'burned') return '已销毁';
  if (state.pledgeStatus === 'redeemed' || state.pledgeStatus === 'partially_redeemed') {
    return state.pledgeStatus === 'redeemed' ? '已解质押（赎回）' : '部分解质押';
  }
  if (state.pledgeStatus === 're_pledged') return '已再次质押';
  // 保税仓锁仓失败（V7.5）：货物已解锁回可质押，徽章优先暴露失败态（发行方工作台等跨门户入口可见）
  if (state.pledgeStatus === 'available' && state.pledge?.lockStatus === 'failed') return '保税仓锁仓失败 · 货物可重新质押';
  if (state.pledgeStatus === 'approved') return '已审批 · 待数字凭证入池';
  if (state.pledgeStatus === 'transferred') return '数字凭证已入池 · 待放款';
  if (state.pledgeStatus === 'accruing') return '质押计息中';
  // V9.29：质押链在途细分——保税仓锁仓凭证未上传时徽章为「待保税仓锁仓」
  if (state.pledgeStatus === 'pledged') return state.pledge && isPledgeAwaitingLock(state.pledge) ? '待保税仓锁仓 · 凭证待上传' : '质押审批中';
  return ALTERNATIVE_LISTING_LABELS[state.alternativeListingStatus];
}

/** 解押单状态徽章文案（V9.29 含 awaiting_unlock 新态；各门户共用同一口径） */
export function getRedemptionStatusLabel(status: RedemptionRecord['approvalStatus']): string {
  switch (status) {
    case 'pending_review': return '待金融机构核算审核';
    case 'pending_second_review': return '核算初审通过 · 待业务主管复核';
    case 'approved': return '审核通过 · 待还款';
    case 'rejected': return '审核被驳回 · 可修改重提';
    case 'repaid': return '已还款 · 待金融机构确认回款';
    case 'awaiting_unlock': return '金融机构已确认回款 · 待保税仓解锁凭证';
    case 'cancelled': return '异常冻结 · 需风控核实';
    default: return '已解质押 · 货权已释放';
  }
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
  // 版本 key 保留为当前值——重置是"回到当前版本种子"，不是降级
  localStorage.setItem(DATA_VERSION_KEY, String(DEMO_DATA_VERSION));
  WAREHOUSE_RECEIPTS.forEach((r) => { r.status = 'available'; });
  window.dispatchEvent(new CustomEvent(STATE_EVENT, { detail: { updatedAt: nowIso() } }));
}
