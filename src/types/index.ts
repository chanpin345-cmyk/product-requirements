// ============================================
// RWA Asset Platform - Type Definitions
// ============================================

// ============================================
// Core Types
// ============================================

// 产品审核流程状态 - 完整的多级审核流程
//
// 说明：admin-prd V1.7 已将旧的「平台初审 + SFC审核 + 平台终审 + 代币铸造」
// 合并为「持牌券商接管 → 证监会审核 → 券商发起上线申请并同步提交项目基础信息资料由管理后台上线审核」一次上线审核。
// 下方标注 @deprecated 的旧状态仍被部分页面（issuer/assets、audit-progress、rwa-asset-view 等）
// 按旧流程渲染，故暂保留以避免编译错误；新代码请使用新状态：
//   - pending_broker_takeover  待持牌券商接管
//   - broker_in_progress       持牌券商处理中
//   - broker_supplementing     券商准备发起上线申请中
//   - pending_listing_review   待管理后台上线审核
//   - listing_review_approved  上线审核通过
//   - listing_review_rejected  上线审核驳回
export type ProductAuditStatus =
  | 'draft'                        // 草稿状态
  /** @deprecated 旧「平台初审」流程已合并至持牌券商接管环节，新代码应迁移到 'pending_broker_takeover' */
  | 'pending_platform_review'      // 待平台初审
  /** @deprecated 旧「平台初审通过」已合并至持牌券商接管环节，新代码应迁移到 'broker_in_progress' 或 'pending_sfc_review' */
  | 'platform_approved'            // 平台初审通过，待SFC审核
  /** @deprecated 旧「平台初审驳回」已合并至持牌券商接管环节，新代码应迁移到 'revision' */
  | 'platform_rejected'            // 平台初审驳回
  | 'pending_sfc_review'           // 持牌券商复核通过，提交证监会审核中
  | 'sfc_approved'                 // 证监会审核通过
  | 'sfc_rejected'                 // 证监会审核驳回
  /** @deprecated 旧「平台终审通过」已由「管理后台上线审核」取代，新代码应迁移到 'pending_listing_review' 或 'listing_review_approved' */
  | 'platform_final_approved'      // 平台根据SFC结果终审通过
  /** @deprecated 旧「平台终审驳回」已由「管理后台上线审核」取代，新代码应迁移到 'listing_review_rejected' */
  | 'platform_final_rejected'      // 平台根据SFC结果终审驳回
  | 'approved'                     // 完全通过，待上架
  | 'rejected'                     // 被永久拒绝
  | 'revision'                     // 待发行方修改
  /** @deprecated 旧「代币铸造」独立步骤已合并至「上线」环节，新代码应迁移到 'trading' */
  | 'minting'                      // 代币铸造中
  | 'trading';                     // 已上线交易

// SFC审核结果
export type SFCResult = 'approved' | 'rejected' | 'pending' | 'conditions' | 'withdrawn';

// 平台审核结果
export type PlatformResult = 'approved' | 'rejected' | 'conditions' | 'revision';

// 审核记录
export interface AuditRecord {
  id: string;
  productId: string;
  stage: 'platform_first' | 'sfc' | 'platform_final';
  action: 'submit' | 'approve' | 'reject' | 'revision_request' | 'resubmit' | 'sfc_result_received';
  operatorId?: string;
  operatorName: string;
  operatorRole: 'issuer' | 'platform_operator' | 'platform_compliance' | 'sfc';
  result?: PlatformResult | SFCResult;
  comment?: string;
  attachments?: { name: string; url: string }[];
  createdAt: string;
}

// 代币铸造信息
export interface TokenMintInfo {
  mpcWalletAddress: string;
  chainId: ChainId;
  totalSupply: number;
  mintingFee: number;
  mintingTxHash?: string;
  mintingStatus: 'pending' | 'minting' | 'completed' | 'failed';
  mintedAt?: string;
  mintedBy: string;
}

// 产品完整信息
export interface Product {
  // 基本信息
  id: string;
  code: string;
  name: string;
  ticker: string;
  fullName: string;
  
  // 发行方信息
  issuerId: string;
  issuerName: string;
  issuerEmail: string;
  issuerPhone?: string;
  issuerKYB?: {
    companyName: string;
    registrationNumber: string;
    jurisdiction: string;
    registrationDate: string;
    registeredAddress: string;
    website?: string;
    authorizedSignatory: string;
    signatoryId: string;
    uboInfo?: { name: string; ownership: string; id: string }[];
  };
  
  // 产品类型
  type: AssetType;
  assetTypeName: string;
  description: string;
  tags: string[];
  
  // 投资信息
  totalValue: number;
  minInvestment: number;
  expectedReturn: number;
  distributionFrequency?: string;
  investmentPeriod?: string;
  lockPeriod?: string;
  riskLevel: 'low' | 'medium' | 'high';
  targetInvestors: ('retail' | 'accredited' | 'institutional')[];
  jurisdiction: string;
  
  // 底层资产
  underlyingAsset?: string;
  underlyingAssetDetails?: string;
  
  // 区块链信息
  chains: ChainId[];
  tokenStandard?: string;
  
  // 智能合约
  contractAddress?: string;
  
  // 审计报告
  auditReports?: {
    id: string;
    type: string;
    name: string;
    status: 'pending' | 'uploaded' | 'verified' | 'rejected';
    uploadDate?: string;
    verifiedDate?: string;
    chainWriteStatus?: 'pending' | 'success' | 'failed';
  }[];
  
  // 费用结构
  feeStructure?: {
    managementFee?: string;
    performanceFee?: string;
    entryFee?: string;
    exitFee?: string;
  };
  
  // 投资亮点
  investmentHighlights?: string[];
  
  // 风险披露
  riskDisclosure?: string;
  
  // 审核流程状态
  auditStatus: ProductAuditStatus;
  sfcReferenceNumber?: string;      // SFC审核编号
  sfcResult?: SFCResult;            // SFC审核结果
  sfcResultDate?: string;           // SFC结果日期
  sfcConditions?: string;           // SFC附加条件
  platformRejectionReason?: string;  // 平台驳回原因
  revisionComment?: string;         // 修改意见
  
  // 代币铸造信息
  mintInfo?: TokenMintInfo;
  
  // 审核记录
  auditRecords: AuditRecord[];
  
  // 时间戳
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;             // 提交审核时间
  approvedAt?: string;              // 最终批准时间
}

export type AssetStatus = 
  | 'draft'
  | 'pending_operator_review'
  | 'returned_for_revision'
  | 'pending_compliance_review'
  | 'approved_pending_deployment'
  | 'fundraising'
  | 'trading'
  | 'paused'
  | 'liquidating'
  | 'terminated';

export type AssetType = 
  | 'money_market_fund'
  | 'fixed_income_fund'
  | 'equity_fund'
  | 'corporate_equity'
  | 'financial_lease'
  | 'private_fund';

export type ChainId = 'ethereum' | 'arbitrum' | 'optimism' | 'base' | 'polygon';

export type KYCStatus = 
  | 'not_submitted'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'expired';

export type InvestorType = 'retail' | 'accredited' | 'institutional';

export type SubscriptionStatus = 
  | 'pending_payment'
  | 'confirming'
  | 'confirmed'
  | 'pending_mint'
  | 'minting'
  | 'completed'
  | 'confirm_failed'
  | 'mint_failed'
  | 'rejected'
  | 'cancelled';

export type RedemptionStatus = 
  | 'pending_review'
  | 'burning'
  | 'payout_pending'
  | 'paying'
  | 'completed'
  | 'burn_failed'
  | 'payout_failed'
  | 'rejected'
  | 'cancelled';

export type DividendType = 'cash' | 'reinvestment';

export type ChangeRequestStatus = 
  | 'change_pending_operator_review'
  | 'change_returned_for_revision'
  | 'change_pending_compliance_review'
  | 'change_approved_executing'
  | 'change_closed'
  | 'change_rejected'
  | 'change_withdrawn';

// ============================================
// User & Account Types
// ============================================

export interface User {
  id: string;
  email: string;
  name: string;
  userType: 'admin' | 'issuer' | 'investor';
  status: 'active' | 'inactive' | 'pending_activation';
  createdAt: string;
  updatedAt: string;
}

export interface AdminUser extends User {
  userType: 'admin';
  roles: AdminRole[];
}

export interface IssuerUser extends User {
  userType: 'issuer';
  companyName: string;
  companyRegistrationNumber?: string;
  kybStatus: KYCStatus;
  businessLicense?: Document;
}

export interface InvestorUser extends User {
  userType: 'investor';
  investorType: InvestorType;
  kycStatus: KYCStatus;
  tradingAccountStatus: KYCStatus;
  wallets: Wallet[];
  phone?: string;
  country?: string;
  profileCompleted?: boolean;
  kycRecords?: KYCRecord[];
}

export type AdminRole = 
  | 'super_admin'
  | 'compliance_admin'
  | 'asset_admin'
  | 'ops_admin'
  | 'user_admin'
  | 'auditor';

export interface Wallet {
  id: string;
  chainId: ChainId;
  address: string;
  isVerified: boolean;
  verifiedAt?: string;
}

export interface Document {
  id: string;
  name: string;
  type: string;
  url: string;
  sha256Hash: string;
  uploadedAt: string;
  uploadedBy: string;
}

export interface KYCRecord {
  id: string;
  investorId: string;
  kycType: 'basic' | 'enhanced' | 'accredited';
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  reviewedAt?: string;
  reviewerId?: string;
  rejectionReason?: string;
}

// ============================================
// Asset Types
// ============================================

export interface Asset {
  id: string;
  code: string;
  name: string;
  fullName: string;
  type: AssetType;
  status: AssetStatus;
  issuerId: string;
  issuerName: string;
  description: string;
  tags: string[];
  
  // NAV
  currentNav: number;
  navCurrency: string;
  navUpdatedAt: string;
  
  // Metrics
  totalValueLocked: number;
  totalShares: number;
  annualReturn: number;
  
  // Subscription
  minSubscription: number;
  maxSubscription?: number;
  subscriptionFee: number;
  
  // Redemption
  redemptionFee: number;
  redemptionPeriod: number;
  
  // Lock Period
  lockPeriodDays: number;
  lockPeriodStart: 'subscription_date' | 'first_nav_date';
  
  // Dividend
  isDividendEnabled: boolean;
  dividendType?: DividendType;
  dividendRatio?: number;
  dividendFrequency?: 'monthly' | 'quarterly' | 'annually';
  
  // Jurisdiction
  jurisdiction: string;
  requiresAccreditedInvestor: boolean;
  
  // Chains
  deployments: AssetDeployment[];
  
  // Compliance Documents
  complianceDocuments: ComplianceDocument[];

  // Service Provider Profiles
  assetManagerProfile?: {
    name?: string;
    license?: string;
    aum?: number;
    established?: string;
    rating?: string;
  };
  custodianProfile?: {
    name?: string;
    license?: string;
    assetSafeguard?: string;
  };
  auditorProfile?: {
    name?: string;
    report?: string;
    lastAuditDate?: string;
  };

  createdAt: string;
  updatedAt: string;
}

export interface AssetDeployment {
  chainId: ChainId;
  contractAddress: string;
  status: 'pending' | 'success' | 'failed';
  deployedAt?: string;
  txHash?: string;
}

export interface ComplianceDocument {
  id: string;
  type: 'audit_report' | 'custody_proof' | 'rating_report' | 'legal_opinion';
  name: string;
  url: string;
  sha256Hash: string;
  chainWriteStatus: 'pending' | 'success' | 'failed';
  uploadedAt: string;
}

// ============================================
// Position & Transaction Types
// ============================================

export interface Position {
  id: string;
  investorId: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  
  totalShares: number;
  lockedShares: number;
  availableShares: number;
  
  averageCost: number;
  totalCost: number;
  currentValue: number;
  
  unrealizedPnL: number;
  unrealizedPnLPercent: number;
  realizedPnL: number;
  
  dividendsReceived: number;
  
  chains: PositionChain[];
  
  createdAt: string;
  updatedAt: string;
}

export interface PositionChain {
  chainId: ChainId;
  shares: number;
  lockedShares: number;
  contractAddress: string;
}

export interface LockLot {
  id: string;
  positionId: string;
  sourceSubscriptionId: string;
  
  lockedShares: number;
  releasedShares: number;
  remainingShares: number;
  
  lockedAt: string;
  unlockAt?: string;
  status: 'active' | 'fully_released' | 'cancelled';
}

export interface Subscription {
  id: string;
  investorId: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  
  status: SubscriptionStatus;
  
  amount: number;
  currency: string;
  nav: number;
  shares: number;
  
  chainId: ChainId;
  txHash?: string;
  paymentTxHash?: string;
  paymentTxTime?: string;
  mintTxHash?: string;
  mintTxTime?: string;

  quoteId?: string;
  quoteExpiresAt?: string;

  createdAt: string;
  updatedAt: string;
}

export interface Redemption {
  id: string;
  investorId: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  
  status: RedemptionStatus;
  
  shares: number;
  nav: number;
  grossAmount: number;
  fee: number;
  netAmount: number;
  currency: string;
  
  chainId: ChainId;
  burnTxHash?: string;
  payoutTxHash?: string;
  burnTxTime?: string;
  payoutTxTime?: string;
  
  quoteId?: string;
  quoteExpiresAt?: string;
  
  createdAt: string;
  updatedAt: string;
}

export interface DividendBatch {
  id: string;
  assetId: string;
  assetCode?: string;
  batchNumber: number;
  type: DividendType;
  
  recordTime: string;
  distributionDate?: string;
  nav: number;
  amountPerShare: number;
  
  totalInvestors: number;
  totalAmount: number;
  successCount: number;
  failedCount: number;
  
  status: 'draft' | 'snapshotting' | 'ready' | 'executing' | 'completed' | 'partial_failed' | 'cancelled';
  
  createdAt: string;
  completedAt?: string;
}

export interface DividendClaim {
  id: string;
  batchId: string;
  investorId: string;
  assetId: string;
  assetCode: string;
  
  status: 'pending' | 'completed' | 'failed';
  
  shares: number;
  amountPerShare: number;
  amount: number;
  currency: string;
  
  txHash?: string;
  distributionDate?: string;
  
  claimedAt?: string | null;
}

export interface DividendRecord {
  id: string;
  batchId: string;
  investorId: string;
  
  shares: number;
  amount: number;
  type: DividendType;
  
  chainId?: ChainId;
  txHash?: string;
  status: 'pending' | 'executed' | 'failed';
  
  createdAt: string;
  executedAt?: string;
}

// ============================================
// Change Request Types
// ============================================

export interface ChangeRequest {
  id: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  
  status: ChangeRequestStatus;
  
  changeType: 'parameters' | 'documents' | 'information';
  changeContent: string;
  changeReason: string;
  
  attachments: Document[];
  
  submittedBy: string;
  submittedAt: string;
  
  operatorReview?: {
    reviewedBy: string;
    reviewedAt: string;
    status: 'approved' | 'rejected';
    comment?: string;
  };
  
  complianceReview?: {
    reviewedBy: string;
    reviewedAt: string;
    status: 'approved' | 'rejected';
    comment?: string;
  };
  
  executedAt?: string;
  closedAt?: string;
}

// ============================================
// Ledger & Reconciliation Types
// ============================================

export interface LedgerEntry {
  id: string;
  entryType: 'subscription' | 'redemption' | 'dividend' | 'transfer' | 'fee' | 'adjustment';
  
  assetId?: string;
  investorId?: string;
  chainId?: ChainId;
  
  amount: number;
  shares?: number;
  currency: string;
  
  sourceTag: 'onchain' | 'offchain';
  txHash?: string;
  orderId?: string;
  
  status: 'pending' | 'posted' | 'reversed';
  reversedEntryId?: string;
  reversalReason?: string;
  
  postedAt: string;
  createdAt: string;
}

export interface ReconciliationRun {
  id: string;
  level: 'L1' | 'L2' | 'L3' | 'L4' | 'L5';
  
  scope: string;
  checkedAt: string;
  
  status: 'passed' | 'warning' | 'failed';
  
  expectedValue: number;
  actualValue: number;
  difference: number;
  differencePercent: number;
  
  handledBy?: string;
  handledAt?: string;
  handlerComment?: string;
  
  createdAt: string;
}

export interface ProofOfReserve {
  id: string;
  assetId: string;
  
  underlyingValue: number;
  tokenMarketValue: number;
  reserveRatio: number;
  
  reportUrl?: string;
  reportHash?: string;
  
  status: 'normal' | 'warning' | 'critical';
  
  recordedAt: string;
}

// ============================================
// NAV Types
// ============================================

export interface NAVRecord {
  id: string;
  assetId: string;
  
  adoptedNav: number;
  currency: string;
  
  sources: NAVSource[];
  
  circuitState: 'normal' | 'warning' | 'tripped';
  
  effectiveAt: string;
  publishedAt?: string;
}

export interface NAVSource {
  sourceId: string;
  sourceName: string;
  rawPrice: number;
  weight: number;
  adopted: boolean;
  deviation?: number;
}

export interface NAVAttestation {
  id: string;
  navRecordId: string;
  
  chainId: ChainId;
  txHash: string;
  
  signers: string[];
  
  status: 'pending' | 'confirmed' | 'failed';
  
  createdAt: string;
  confirmedAt?: string;
}

// ============================================
// API Response Types
// ============================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ============================================
// Filter & Sort Types
// ============================================

export interface AssetFilter {
  status?: AssetStatus[];
  type?: AssetType[];
  jurisdiction?: string[];
  minNav?: number;
  maxNav?: number;
  search?: string;
}

export type AssetSortField = 'name' | 'currentNav' | 'annualReturn' | 'totalValueLocked' | 'createdAt';
export type SortOrder = 'asc' | 'desc';

export interface PositionFilter {
  assetId?: string;
  chainId?: ChainId;
  minValue?: number;
  maxValue?: number;
}

export interface TransactionFilter {
  type?: 'subscription' | 'redemption' | 'dividend';
  status?: string;
  assetId?: string;
  startDate?: string;
  endDate?: string;
}
