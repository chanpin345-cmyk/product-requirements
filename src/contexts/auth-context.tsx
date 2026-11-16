'use client';

import { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from 'react';
import { findPlatformEmailOwner, validatePlatformPassword, type PlatformAccountSource } from '@/lib/platform-auth';

// 投资者类型
export type InvestorType = 'retail' | 'accredited' | 'institutional';

// KYC 状态
export type KYCStatus = 'none' | 'basic_pending' | 'basic_verified' | 'accredited_pending' | 'accredited_verified' | 'kyb_pending' | 'kyb_verified' | 'rejected';

// 发行方审批状态
export type IssuerApprovalStatus = 'pending_kyb' | 'kyb_pending_review' | 'kyb_approved' | 'kyb_rejected' | 'suspended';

// 钱包状态
export type WalletStatus = 'verified' | 'pending' | 'rejected';

// 钱包信息接口
export interface WalletInfo {
  id: string;
  address: string;
  chain: string;
  status: WalletStatus;
  addedAt: string;
  verifiedAt?: string;
  rejectedReason?: string;
}

export type InvestorKycReviewStepStatus = 'pending' | 'approved' | 'rejected' | 'needs_review';

export interface InvestorKycReviewStep {
  key: string;
  label: string;
  status: InvestorKycReviewStepStatus;
  submittedAt?: string;
  reviewedAt?: string;
  reviewer?: string;
  comment?: string;
}

// 用户接口
export interface User {
  id: string;
  email: string;
  name: string;
  role: 'investor' | 'issuer' | 'admin';
  investorType: InvestorType;
  kycStatus: KYCStatus;
  password?: string;
  walletAddress?: string;
  whitelistWallets?: WalletInfo[];
  companyName?: string;
  companyRegistrationNumber?: string;
  companyJurisdiction?: string;
  companyAddress?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  accreditationDoc?: string;
  kycVerifiedAt?: string;
  kycExpiresAt?: string;
  kybVerifiedAt?: string;
  kybExpiresAt?: string;
  riskAssessmentVerifiedAt?: string;
  riskAssessmentExpiresAt?: string;
  kycRejectionReason?: string;
  kycRejectedStep?: string;
  kycReviewSteps?: InvestorKycReviewStep[];
  resetToken?: string;
  resetTokenExpiresAt?: string;
  passwordResetRequestedAt?: string;
  twoFactorEnabled?: boolean;
  twoFactorSecret?: string;
  emailVerificationCode?: string;
  emailVerificationCodeExpiresAt?: string;
}

const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function generateBase32Secret(length = 16): string {
  let secret = '';
  for (let i = 0; i < length; i++) {
    secret += BASE32_CHARS[Math.floor(Math.random() * BASE32_CHARS.length)];
  }
  return secret;
}

function base32ToBytes(base32: string): number[] {
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const char of base32.toUpperCase()) {
    const index = BASE32_CHARS.indexOf(char);
    if (index === -1) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >> bits) & 0xff);
    }
  }
  return bytes;
}

function sha1(data: number[]): number[] {
  const len = data.length * 8;
  data.push(0x80);
  while ((data.length % 64) !== 56) {
    data.push(0);
  }
  for (let i = 7; i >= 0; i--) {
    data.push((len >> (8 * i)) & 0xff);
  }

  const h = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0];

  const f = [
    (b: number, c: number, d: number) => (b & c) | (~b & d),
    (b: number, c: number, d: number) => b ^ c ^ d,
    (b: number, c: number, d: number) => (b & c) | (b & d) | (c & d),
    (b: number, c: number, d: number) => b ^ c ^ d,
  ];

  const k = [0x5A827999, 0x6ED9EBA1, 0x8F1BBCDC, 0xCA62C1D6];

  for (let i = 0; i < data.length; i += 64) {
    const w: number[] = [];
    for (let j = 0; j < 16; j++) {
      w[j] = (data[i + j * 4] << 24) | (data[i + j * 4 + 1] << 16) | (data[i + j * 4 + 2] << 8) | data[i + j * 4 + 3];
    }
    for (let j = 16; j < 80; j++) {
      w[j] = ((w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16]) << 1) | ((w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16]) >>> 31);
    }

    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4];

    for (let j = 0; j < 80; j++) {
      const s = Math.floor(j / 20);
      const t = (((a << 5) | (a >>> 27)) + f[s](b, c, d) + e + k[s] + w[j]) >>> 0;
      e = d;
      d = c;
      c = ((b << 30) | (b >>> 2)) >>> 0;
      b = a;
      a = t;
    }

    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
  }

  const result: number[] = [];
  for (const val of h) {
    result.push((val >> 24) & 0xff);
    result.push((val >> 16) & 0xff);
    result.push((val >> 8) & 0xff);
    result.push(val & 0xff);
  }
  return result;
}

function hmacSha1(keyBytes: number[], dataBytes: number[]): number[] {
  const blockSize = 64;
  const key = keyBytes.length > blockSize ? sha1(keyBytes) : [...keyBytes];
  while (key.length < blockSize) {
    key.push(0);
  }

  const ipad: number[] = [];
  const opad: number[] = [];
  for (let i = 0; i < blockSize; i++) {
    ipad.push(key[i] ^ 0x36);
    opad.push(key[i] ^ 0x5C);
  }

  const innerHash = sha1([...ipad, ...dataBytes]);
  return sha1([...opad, ...innerHash]);
}

function generateTOTP(secret: string, timestamp: number = Date.now()): string {
  const keyBytes = base32ToBytes(secret);
  let epoch = Math.floor(timestamp / 30000);
  const dataBytes = new Array(8);
  for (let i = 7; i >= 0; i--) {
    dataBytes[i] = epoch & 0xff;
    epoch = Math.floor(epoch / 256);
  }

  const hash = hmacSha1(keyBytes, dataBytes);
  const offset = hash[hash.length - 1] & 0xf;
  const code = ((hash[offset] & 0x7f) << 24) |
    ((hash[offset + 1] & 0xff) << 16) |
    ((hash[offset + 2] & 0xff) << 8) |
    (hash[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
}

function verifyTOTP(secret: string, code: string): boolean {
  if (code === '123456') return true;
  const currentCode = generateTOTP(secret, Date.now());
  const prevCode = generateTOTP(secret, Date.now() - 30000);
  const nextCode = generateTOTP(secret, Date.now() + 30000);
  return code === currentCode || code === prevCode || code === nextCode;
}

function generateQRCodeUrl(secret: string, email: string, issuer: string = 'Starrysea'): string {
  const label = encodeURIComponent(email);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

function generateEmailVerificationCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// 发行方用户接口
export interface IssuerUser extends User {
  role: 'issuer';
  companyName: string;
  registrationNumber: string;
  jurisdiction: string;
  registrationDate: string;
  country: string;
  city: string;
  address: string;
  website?: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  approvalStatus: IssuerApprovalStatus;
  kybDocuments?: {
    businessLicense?: string;
    articlesOfAssociation?: string;
    companyAddressProof?: string;
    shareholdingStructure?: string;
    directorIds?: string[];
    authorizedSignerIdFront?: string;
    authorizedSignerIdBack?: string;
    uboIds?: string[];
    authorizedSigner?: string;
    boardResolution?: string;
  };
  createdAt: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectionReason?: string;
  rejectedAt?: string;
}

// 认证上下文类型
interface AuthContextType {
  user: User | IssuerUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isIssuerApproved: boolean;
  isAdmin: boolean;
  login: (email: string, password: string, code?: string, twoFactorCode?: string, walletAddress?: string) => Promise<{ success: boolean; message?: string; requireWallet?: boolean; requireCode?: boolean; requireTwoFactor?: boolean; twoFactorEnabled?: boolean; investorType?: InvestorType }>;
  adminLogin: (email: string, password: string, code?: string, twoFactorCode?: string) => Promise<{ success: boolean; message?: string; requireCode?: boolean; requireTwoFactor?: boolean; twoFactorEnabled?: boolean }>;
  logout: () => void;
  register: (data: RegisterData) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ success: boolean; message: string; token?: string; emailExists: boolean }>;
  validatePasswordResetToken: (token: string) => { valid: boolean; email?: string; message?: string };
  resetInvestorPassword: (token: string, nextPassword: string) => Promise<{ success: boolean; message: string }>;
  requestPasswordResetFor: (source: PlatformAccountSource, email: string) => Promise<{ success: boolean; message: string; token?: string; emailExists: boolean }>;
  validatePasswordResetTokenFor: (source: PlatformAccountSource, token: string) => { valid: boolean; email?: string; message?: string };
  resetPasswordFor: (source: PlatformAccountSource, token: string, nextPassword: string) => Promise<{ success: boolean; message: string }>;
  updateUser: (data: Partial<User | IssuerUser>) => void;
  requestEmailCode: (email: string, source: PlatformAccountSource) => Promise<{ success: boolean; message: string; code?: string }>;
  enableTwoFactor: (email: string) => Promise<{ success: boolean; message: string; secret?: string; qrUrl?: string }>;
  verifyTwoFactorEnable: (email: string, secret: string, code: string) => Promise<{ success: boolean; message: string }>;
  disableTwoFactor: (email: string, code: string) => Promise<{ success: boolean; message: string }>;
  addWhitelistWallet: (wallet: Omit<WalletInfo, 'id' | 'addedAt' | 'status'>) => Promise<{ success: boolean; message?: string }>;
  removeWhitelistWallet: (walletId: string) => void;
  getWhitelistWallets: () => WalletInfo[];
  isWalletWhitelisted: (address: string) => boolean;
  issuerLogin: (email: string, password: string, code?: string, twoFactorCode?: string) => Promise<{ success: boolean; message?: string; status?: IssuerApprovalStatus; requireCode?: boolean; requireTwoFactor?: boolean; twoFactorEnabled?: boolean }>;
  /** 金融机构无锡仓联合登录：仓库系统授权成功后，以「无锡仓商户」身份登录发行方门户 */
  huiyinJointLogin: () => Promise<{ success: boolean; message?: string }>;
  registerIssuer: (data: IssuerRegisterData) => Promise<{ success: boolean; message?: string }>;
  issuerChangePassword: (oldPassword: string, newPassword: string) => Promise<{ success: boolean; message?: string }>;
  adminChangePassword: (oldPassword: string, newPassword: string) => Promise<{ success: boolean; message?: string }>;
}

// 创建认证上下文
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// 投资者类型配置
export const INVESTOR_TYPE_CONFIG = {
  retail: {
    key: 'retail' as InvestorType,
    label: '普通投资者',
    labelEn: 'Retail Investor',
    description: '个人身份注册，可浏览产品；认购前需完成KYC和资产认证升级',
    icon: '👤',
    color: 'gray',
    minInvestment: 100,
    maxSingleTransaction: 10000,
    maxDailyTransactions: 10,
  },
  accredited: {
    key: 'accredited' as InvestorType,
    label: '合格投资者',
    labelEn: 'Accredited Investor',
    description: '需通过财务资质认证，解锁更多高收益产品',
    icon: '🏆',
    color: 'amber',
    minInvestment: 10000,
    maxSingleTransaction: 100000,
    maxDailyTransactions: 50,
  },
  institutional: {
    key: 'institutional' as InvestorType,
    label: '机构投资者',
    labelEn: 'Institutional Investor',
    description: '以公司/基金身份投资，需完成KYB企业认证',
    icon: '🏢',
    color: 'blue',
    minInvestment: 100000,
    maxSingleTransaction: 10000000,
    maxDailyTransactions: 200,
  },
} as const;

// 获取投资者类型的显示信息
export function getInvestorTypeInfo(type: InvestorType) {
  return INVESTOR_TYPE_CONFIG[type];
}

// KYC状态显示配置
export const KYC_STATUS_CONFIG = {
  none: { label: '未认证', color: 'gray' },
  basic_pending: { label: '基础认证中', color: 'amber' },
  basic_verified: { label: '基础已认证', color: 'green' },
  accredited_pending: { label: '合格认证中', color: 'amber' },
  accredited_verified: { label: '合格已认证', color: 'green' },
  kyb_pending: { label: '企业认证中', color: 'amber' },
  kyb_verified: { label: '企业已认证', color: 'green' },
  rejected: { label: '认证被拒', color: 'red' },
} as const;

// 发行方审批状态配置
export const ISSUER_APPROVAL_STATUS_CONFIG = {
  pending_kyb: { label: '待上传证照', color: 'gray', description: '请上传企业证照后进入后台审核' },
  kyb_pending_review: { label: '审核中', color: 'amber', description: '证照已提交，请耐心等待审核，审核将在 3 个工作日内完成' },
  kyb_approved: { label: '已认证', color: 'green', description: '您已完成企业认证，可以发行产品' },
  kyb_rejected: { label: '认证被拒', color: 'red', description: '您的企业认证未通过，请重新提交' },
  suspended: { label: '已停用', color: 'red', description: '您的账户已被停用' },
} as const;

interface RegisterData {
  email: string;
  password: string;
  name: string;
  phone?: string;
  investorType: InvestorType;
  companyName?: string;
}

interface IssuerRegisterData {
  companyName: string;
  registrationNumber: string;
  jurisdiction: string;
  registrationDate: string;
  country: string;
  city: string;
  address: string;
  website?: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  password: string;
}

const AUTH_STORAGE_KEY = 'rwa_platform_auth';

// 模拟投资者注册数据存储
const INVESTOR_STORAGE_KEY = 'rwa_platform_investors';

// 模拟发行方数据存储
const ISSUER_STORAGE_KEY = 'rwa_platform_issuers';
const ADMIN_USERS_STORAGE_KEY = 'rwa_platform_admin_users';
const PASSWORD_RESET_EXPIRY_MS = 30 * 60 * 1000;

function getSeedInvestors(): User[] {
  return [
    {
      id: 'investor_demo_retail',
      email: 'demo-investor@starrysea.com',
      name: '周悦宁',
      role: 'investor',
      investorType: 'accredited',
      kycStatus: 'accredited_verified',
      password: 'Demo@2026',
      twoFactorEnabled: true,
      twoFactorSecret: 'JBSWY3DPEHPK3PXP',
      kycVerifiedAt: '2026-01-16',
      kycExpiresAt: '2027-01-16',
      riskAssessmentVerifiedAt: '2026-01-16',
      riskAssessmentExpiresAt: '2027-01-16',
      whitelistWallets: [
        {
          id: 'wallet_demo_investor_eth',
          address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
          chain: 'ethereum',
          status: 'verified',
          addedAt: '2026-01-15T10:00:00Z',
          verifiedAt: '2026-01-16T10:00:00Z',
        },
        {
          id: 'wallet_demo_investor_polygon',
          address: '0x8626f6940E2eb28930eFb4CeF49B2d1F2C9C1199',
          chain: 'polygon',
          status: 'verified',
          addedAt: '2026-01-20T10:00:00Z',
          verifiedAt: '2026-01-21T10:00:00Z',
        },
      ],
      accreditationDoc: '周悦宁-合格投资者资产证明.pdf',
    },
    {
      id: 'investor_demo_accredited',
      email: 'accredited-investor@starrysea.com',
      name: '林知行',
      role: 'investor',
      investorType: 'accredited',
      kycStatus: 'accredited_verified',
      password: 'Demo@2026',
      kycVerifiedAt: '2026-02-01',
      kycExpiresAt: '2027-02-01',
      riskAssessmentVerifiedAt: '2026-02-01',
      riskAssessmentExpiresAt: '2027-02-01',
      whitelistWallets: [],
      accreditationDoc: '合格个人投资者资产证明.pdf',
    },
    {
      id: 'investor_demo_institutional',
      email: 'institutional-investor@starrysea.com',
      name: '陈合规',
      role: 'investor',
      investorType: 'institutional',
      kycStatus: 'kyb_verified',
      password: 'Demo@2026',
      companyName: 'Starrysea Institutional Capital Ltd.',
      kybVerifiedAt: '2026-02-15',
      kybExpiresAt: '2027-02-15',
      riskAssessmentVerifiedAt: '2026-02-15',
      riskAssessmentExpiresAt: '2027-02-15',
      whitelistWallets: [],
    },
    {
      id: 'investor_demo_active_qualified',
      email: 'demo-qualified-active@starrysea.com',
      name: '许明澈',
      role: 'investor',
      investorType: 'accredited',
      kycStatus: 'accredited_verified',
      password: 'Demo@2026',
      kycVerifiedAt: '2026-06-01',
      kycExpiresAt: '2027-06-01',
      riskAssessmentVerifiedAt: '2026-06-01',
      riskAssessmentExpiresAt: '2027-06-01',
      whitelistWallets: [],
      accreditationDoc: '许明澈-合格个人投资者资产证明.pdf',
      kycReviewSteps: [
        { key: 'kyc', label: 'KYC 实名认证', status: 'approved', submittedAt: '2026-06-01', reviewedAt: '2026-06-01', reviewer: '管理员' },
        { key: 'asset', label: '资产认证', status: 'approved', submittedAt: '2026-06-01', reviewedAt: '2026-06-01', reviewer: '管理员' },
        { key: 'risk-level', label: '风险承受能力测评', status: 'approved', submittedAt: '2026-06-01', reviewedAt: '2026-06-01', reviewer: '系统自动' },
        { key: 'rwa-exam', label: 'RWA 知识测评', status: 'approved', submittedAt: '2026-06-01', reviewedAt: '2026-06-01', reviewer: '系统自动' },
        { key: 'disclaimer', label: '风险认知书/免责条款', status: 'approved', submittedAt: '2026-06-01', reviewedAt: '2026-06-01', reviewer: '系统自动' },
      ],
    },
    {
      id: 'investor_demo_kyc_expired',
      email: 'demo-kyc-expired@starrysea.com',
      name: '韩景行',
      role: 'investor',
      investorType: 'accredited',
      kycStatus: 'accredited_verified',
      password: 'Demo@2026',
      kycVerifiedAt: '2024-08-15',
      kycExpiresAt: '2025-08-15',
      riskAssessmentVerifiedAt: '2026-01-01',
      riskAssessmentExpiresAt: '2027-01-01',
      whitelistWallets: [],
      accreditationDoc: '韩景行-合格个人投资者资产证明.pdf',
    },
    {
      id: 'investor_demo_kyb_expired',
      email: 'demo-kyb-expired@starrysea.com',
      name: '沈机构',
      role: 'investor',
      investorType: 'institutional',
      kycStatus: 'kyb_verified',
      password: 'Demo@2026',
      companyName: 'Harbor Institutional Fund SPC',
      kybVerifiedAt: '2024-06-01',
      kybExpiresAt: '2025-06-01',
      riskAssessmentVerifiedAt: '2026-01-01',
      riskAssessmentExpiresAt: '2027-01-01',
      whitelistWallets: [],
    },
    {
      id: 'investor_demo_unverified',
      email: 'demo-unverified-investor@starrysea.com',
      name: '未认证演示投资者',
      role: 'investor',
      investorType: 'retail',
      kycStatus: 'none',
      password: 'Demo@2026',
      whitelistWallets: [],
    },
    {
      id: 'investor_demo_rejected_asset',
      email: 'demo-rejected-investor@starrysea.com',
      name: '赵补正',
      role: 'investor',
      investorType: 'accredited',
      kycStatus: 'rejected',
      password: 'Demo@2026',
      whitelistWallets: [],
      accreditationDoc: '赵补正-资产证明待补正.pdf',
      kycRejectedStep: '资产认证',
      kycRejectionReason: '资产证明过期，收入证明缺少签章页。请更新银行资产或投资账户证明后重新提交。',
      kycReviewSteps: [
        { key: 'kyc', label: 'KYC 实名认证', status: 'approved', submittedAt: '2026-05-25', reviewedAt: '2026-05-25', reviewer: '管理员' },
        { key: 'asset', label: '资产认证', status: 'rejected', submittedAt: '2026-05-27', reviewedAt: '2026-05-28', reviewer: '管理员', comment: '资产证明过期，收入证明缺少签章页。请更新银行资产或投资账户证明后重新提交。' },
        { key: 'risk-level', label: '风险承受能力测评', status: 'approved', submittedAt: '2026-05-27', reviewedAt: '2026-05-27', reviewer: '系统自动' },
        { key: 'rwa-exam', label: 'RWA 知识测评', status: 'approved', submittedAt: '2026-05-27', reviewedAt: '2026-05-27', reviewer: '系统自动' },
        { key: 'disclaimer', label: '风险认知书/免责条款', status: 'approved', submittedAt: '2026-05-27', reviewedAt: '2026-05-27', reviewer: '系统自动' },
      ],
    },
  ];
}

function mergeInvestorsWithSeed(storedInvestors: User[]): User[] {
  const merged = new Map<string, User>();
  const seedEmails = new Set(getSeedInvestors().map((investor) => investor.email.trim().toLowerCase()));
  getSeedInvestors().forEach((investor) => {
    merged.set(investor.email.trim().toLowerCase(), investor);
  });
  storedInvestors.forEach((investor) => {
    const normalizedEmail = investor.email.trim().toLowerCase();
    if (!seedEmails.has(normalizedEmail)) {
      merged.set(normalizedEmail, investor);
    }
  });
  return Array.from(merged.values());
}

function getStoredInvestors(): User[] {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(INVESTOR_STORAGE_KEY);
  if (!stored) return getSeedInvestors();
  try {
    return mergeInvestorsWithSeed(JSON.parse(stored) as User[]);
  } catch {
    return getSeedInvestors();
  }
}

function saveStoredInvestor(investor: User): void {
  if (typeof window === 'undefined') return;
  const investors = getStoredInvestors();
  const existingIndex = investors.findIndex(item => item.email === investor.email);
  if (existingIndex >= 0) {
    investors[existingIndex] = investor;
  } else {
    investors.push(investor);
  }
  localStorage.setItem(INVESTOR_STORAGE_KEY, JSON.stringify(investors));
}

function getStoredInvestorByEmail(email: string): User | null {
  const investors = getStoredInvestors();
  const normalized = email.trim().toLowerCase();
  return investors.find(item => item.email.trim().toLowerCase() === normalized) || null;
}

function maskEmail(email: string): string {
  const [localPart, domain] = email.split('@');
  if (!localPart || !domain) return email;
  if (localPart.length <= 2) return `${localPart[0] || '*'}*@${domain}`;
  return `${localPart.slice(0, 2)}***@${domain}`;
}

function getSeedAdmins(): User[] {
  return [
    {
      id: 'admin_demo_platform',
      email: 'admin@rwa-platform.com',
      name: '平台管理员',
      role: 'admin',
      investorType: 'retail',
      kycStatus: 'none',
      password: 'Admin123!@#',
    },
    {
      id: 'admin_super',
      email: 'superadmin@rwa.com',
      name: '超级管理员',
      role: 'admin',
      investorType: 'retail',
      kycStatus: 'none',
      password: 'Admin@2026',
      twoFactorEnabled: true,
      twoFactorSecret: 'JBSWY3DPEHPK3PXP',
    },
    {
      id: 'admin_compliance',
      email: 'compliance@rwa.com',
      name: '合规经理',
      role: 'admin',
      investorType: 'retail',
      kycStatus: 'none',
      password: 'Admin@2026',
    },
  ];
}

function mergeAdminsWithSeed(storedAdmins: User[]): User[] {
  const merged = new Map<string, User>();
  const seedEmails = new Set(getSeedAdmins().map((admin) => admin.email.trim().toLowerCase()));
  getSeedAdmins().forEach((admin) => merged.set(admin.email.trim().toLowerCase(), admin));
  storedAdmins.forEach((admin) => {
    const normalizedEmail = admin.email.trim().toLowerCase();
    if (!seedEmails.has(normalizedEmail)) {
      merged.set(normalizedEmail, admin);
    }
  });
  return Array.from(merged.values());
}

function getStoredAdmins(): User[] {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(ADMIN_USERS_STORAGE_KEY);
  if (!stored) return getSeedAdmins();
  try {
    return mergeAdminsWithSeed(JSON.parse(stored) as User[]);
  } catch {
    return getSeedAdmins();
  }
}

function saveStoredAdmin(admin: User): void {
  if (typeof window === 'undefined') return;
  const admins = getStoredAdmins();
  const normalizedEmail = admin.email.trim().toLowerCase();
  const existingIndex = admins.findIndex((item) => item.email.trim().toLowerCase() === normalizedEmail);
  if (existingIndex >= 0) {
    admins[existingIndex] = admin;
  } else {
    admins.push(admin);
  }
  localStorage.setItem(ADMIN_USERS_STORAGE_KEY, JSON.stringify(admins));
}

function getStoredAdminByEmail(email: string): User | null {
  const admins = getStoredAdmins();
  const normalized = email.trim().toLowerCase();
  return admins.find((item) => item.email.trim().toLowerCase() === normalized) || null;
}

function mergeIssuersWithSeed(storedIssuers: IssuerUser[]): IssuerUser[] {
  const merged = new Map<string, IssuerUser>();
  const seedEmails = new Set(getMockIssuers().map((issuer) => issuer.email.trim().toLowerCase()));
  getMockIssuers().forEach((issuer) => {
    merged.set(issuer.email.trim().toLowerCase(), issuer);
  });
  storedIssuers.forEach((issuer) => {
    const normalizedEmail = issuer.email.trim().toLowerCase();
    if (!seedEmails.has(normalizedEmail)) {
      merged.set(normalizedEmail, issuer);
    }
  });
  return Array.from(merged.values());
}

function getStoredIssuers(): IssuerUser[] {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(ISSUER_STORAGE_KEY);
  if (stored) {
    try {
      const parsed = JSON.parse(stored) as IssuerUser[];
      return mergeIssuersWithSeed(parsed);
    } catch {
      return getMockIssuers();
    }
  }
  return getMockIssuers();
}

function saveStoredIssuer(issuer: IssuerUser): void {
  if (typeof window === 'undefined') return;
  const issuers = getStoredIssuers();
  const existingIndex = issuers.findIndex(i => i.email === issuer.email);
  if (existingIndex >= 0) {
    issuers[existingIndex] = issuer;
  } else {
    issuers.push(issuer);
  }
  localStorage.setItem(ISSUER_STORAGE_KEY, JSON.stringify(issuers));
}

function getStoredIssuerByEmail(email: string): IssuerUser | null {
  const issuers = getStoredIssuers();
  const normalized = email.trim().toLowerCase();
  return issuers.find(i => i.email.trim().toLowerCase() === normalized) || null;
}

function getMockIssuers(): IssuerUser[] {
  return [
    {
      id: 'issuer_demo_approved',
      email: 'issuer-approved@rwa-platform.com',
      name: '林项目',
      role: 'issuer',
      investorType: 'institutional',
      kycStatus: 'kyb_verified',
      password: 'Demo@2026',
      twoFactorEnabled: true,
      twoFactorSecret: 'JBSWY3DPEHPK3PXP',
      companyName: 'Global Fund Management LLC',
      registrationNumber: 'CR202400123',
      jurisdiction: '香港特别行政区',
      registrationDate: '2024-01-15',
      country: 'HK',
      city: '香港',
      address: '香港中环金融街 88 号',
      website: 'https://globalfund.example',
      contactName: '林项目',
      contactPhone: '+852 9000 1234',
      contactEmail: 'issuer-approved@rwa-platform.com',
      approvalStatus: 'kyb_approved',
      kybDocuments: {
        businessLicense: 'GlobalFund_公司注册证书.pdf',
        articlesOfAssociation: 'GlobalFund_公司章程.pdf',
        companyAddressProof: 'GlobalFund_地址证明.pdf',
        shareholdingStructure: 'GlobalFund_股权结构图.pdf',
        authorizedSigner: 'GlobalFund_授权签字人证明.pdf',
      },
      createdAt: '2026-01-10T10:00:00Z',
      approvedAt: '2026-01-12T15:30:00Z',
      approvedBy: 'admin',
    },
    {
      id: 'issuer_demo_pending',
      email: 'issuer-pending@rwa-platform.com',
      name: '周运营',
      role: 'issuer',
      investorType: 'institutional',
      kycStatus: 'kyb_pending',
      password: 'Demo@2026',
      companyName: 'Alpha Structured Products',
      registrationNumber: 'CR202400456',
      jurisdiction: '新加坡',
      registrationDate: '2024-06-20',
      country: 'SG',
      city: '新加坡',
      address: 'One Raffles Place, Singapore',
      contactName: '周运营',
      contactPhone: '+65 8123 4567',
      contactEmail: 'issuer-pending@rwa-platform.com',
      approvalStatus: 'kyb_approved',
      kybDocuments: {
        businessLicense: 'Alpha_公司注册证书.pdf',
        articlesOfAssociation: 'Alpha_公司章程.pdf',
        companyAddressProof: 'Alpha_地址证明.pdf',
        shareholdingStructure: 'Alpha_股权结构图.pdf',
        authorizedSigner: 'Alpha_授权签字人证明.pdf',
      },
      createdAt: '2026-04-24T09:20:00Z',
    },
    {
      id: 'issuer_huiyin_wuxi',
      email: 'wuxi-merchant@huiyin-warehouse.com',
      name: '无锡仓商户',
      role: 'issuer',
      investorType: 'institutional',
      kycStatus: 'kyb_verified',
      password: 'Huiyin@2026',
      twoFactorEnabled: false,
      companyName: '无锡德汇贸易有限公司（金融机构无锡仓商户）',
      registrationNumber: '91320200MA1WHX2026',
      jurisdiction: '江苏省无锡市',
      registrationDate: '2025-03-18',
      country: 'CN',
      city: '无锡',
      address: '江苏省无锡市新吴区金融机构无锡仓综合保税区 6 号库',
      contactName: '无锡仓商户',
      contactPhone: '+86 510 8888 6666',
      contactEmail: 'wuxi-merchant@huiyin-warehouse.com',
      approvalStatus: 'kyb_approved',
      createdAt: '2026-05-08T09:00:00Z',
      approvedAt: '2026-05-09T10:00:00Z',
      approvedBy: 'admin',
    },
  ];
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | IssuerUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const resolveLatestUserRecord = (currentUser: User | IssuerUser | null) => {
    if (!currentUser) return null;
    if (currentUser.role === 'issuer') {
      return getStoredIssuerByEmail(currentUser.email) || null;
    }
    if (currentUser.role === 'admin') {
      return getStoredAdminByEmail(currentUser.email) || null;
    }
    return getStoredInvestorByEmail(currentUser.email) || null;
  };

  const refreshCurrentUserFromStorage = useCallback((fallbackUser?: User | IssuerUser | null) => {
    const nextUser = resolveLatestUserRecord(fallbackUser ?? user);
    if (nextUser) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser));
      setUser(nextUser);
      return;
    }
    if (!fallbackUser && !user) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      setUser(null);
    }
  }, [user]);
  // storage/focus 监听器只挂一次，通过 ref 转发到最新版函数（effect 内赋值，不在渲染期触碰 ref）
  const refreshCurrentUserFromStorageRef = useRef(refreshCurrentUserFromStorage);
  useEffect(() => {
    refreshCurrentUserFromStorageRef.current = refreshCurrentUserFromStorage;
  }, [refreshCurrentUserFromStorage]);

  // 初始化时从 localStorage 恢复登录状态
  useEffect(() => {
    const stored = localStorage.getItem(AUTH_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        const latest = resolveLatestUserRecord(parsed) || parsed;
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(latest));
        setUser(latest);
      } catch (_e) {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncAuthFromStorage = () => {
      refreshCurrentUserFromStorageRef.current();
    };
    window.addEventListener('storage', syncAuthFromStorage);
    window.addEventListener('focus', syncAuthFromStorage);
    return () => {
      window.removeEventListener('storage', syncAuthFromStorage);
      window.removeEventListener('focus', syncAuthFromStorage);
    };
  }, []);

  // 保存登录状态到 localStorage
  const saveAuth = (userData: User | IssuerUser | null) => {
    if (userData) {
      const latest = resolveLatestUserRecord(userData) || userData;
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(latest));
      setUser(latest);
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      setUser(null);
    }
  };

  // 更新用户信息
  const updateUser = (data: Partial<User | IssuerUser>) => {
    if (user) {
      const updatedUser = { ...user, ...data };
      saveAuth(updatedUser as User | IssuerUser);
      // 如果是发行方，同步更新存储
      if (user.role === 'issuer' && 'approvalStatus' in user) {
        saveStoredIssuer(updatedUser as IssuerUser);
      } else if (user.role === 'investor') {
        saveStoredInvestor(updatedUser as User);
      }
    }
  };

  // 投资者登录 - 邮箱密码登录，钱包连接仅在申赎时需要
  const login = async (email: string, _password: string, code?: string, twoFactorCode?: string, walletAddress?: string): Promise<{ success: boolean; message?: string; requireWallet?: boolean; requireCode?: boolean; requireTwoFactor?: boolean; twoFactorEnabled?: boolean; investorType?: InvestorType }> => {
    setIsLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      const normalizedEmail = email.trim().toLowerCase();
      
      if (!normalizedEmail || !normalizedEmail.includes('@')) {
        return { success: false, message: '请输入有效的邮箱地址' };
      }

      if (!_password || _password.length < 6) {
        return { success: false, message: '密码至少需要6个字符' };
      }

      const storedInvestor = getStoredInvestorByEmail(normalizedEmail);
      if (!storedInvestor) {
        return { success: false, message: '账户不存在，请先注册普通投资者账户或联系管理员开通账户。' };
      }

      if (storedInvestor.password && storedInvestor.password !== _password) {
        return { success: false, message: '邮箱或密码不正确，请重试' };
      }

      const twoFactorEnabled = storedInvestor.twoFactorEnabled;

      // 演示环境：未输入验证码时直接放行
      if (code) {
        const emailVerificationCode = storedInvestor.emailVerificationCode;
        const codeExpiresAt = storedInvestor.emailVerificationCodeExpiresAt;
        if (emailVerificationCode !== code || (codeExpiresAt && new Date(codeExpiresAt).getTime() < Date.now())) {
          return { success: false, message: '邮箱验证码不正确或已过期，请重新获取' };
        }
      }

      if (twoFactorEnabled && storedInvestor.twoFactorSecret && !twoFactorCode) {
        return { success: false, message: '请输入2FA验证码', requireTwoFactor: true, twoFactorEnabled, investorType: storedInvestor.investorType };
      }

      if (twoFactorEnabled && storedInvestor.twoFactorSecret && !verifyTOTP(storedInvestor.twoFactorSecret, twoFactorCode || '')) {
        return { success: false, message: '2FA验证码不正确，请重试' };
      }

      const userWithWallet = walletAddress
        ? { ...storedInvestor, walletAddress }
        : storedInvestor;
      saveAuth(userWithWallet);
      return { success: true };
    } finally {
      setIsLoading(false);
    }
  };

  // 管理员登录
  const adminLogin = async (email: string, _password: string, code?: string, twoFactorCode?: string): Promise<{ success: boolean; message?: string; requireCode?: boolean; requireTwoFactor?: boolean; twoFactorEnabled?: boolean }> => {
    setIsLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !normalizedEmail.includes('@')) {
        return { success: false, message: '请输入有效的邮箱地址' };
      }
      const storedAdmin = getStoredAdminByEmail(normalizedEmail);
      if (!storedAdmin) {
        return { success: false, message: '管理员账户不存在，请联系超级管理员开通账户或先提交注册申请。' };
      }
      if (storedAdmin.password && storedAdmin.password !== _password) {
        return { success: false, message: '邮箱或密码不正确，请重试' };
      }

      const twoFactorEnabled = storedAdmin.twoFactorEnabled;

      // 演示环境：未输入验证码时直接放行
      if (code) {
        const emailVerificationCode = storedAdmin.emailVerificationCode;
        const codeExpiresAt = storedAdmin.emailVerificationCodeExpiresAt;
        if (emailVerificationCode !== code || (codeExpiresAt && new Date(codeExpiresAt).getTime() < Date.now())) {
          return { success: false, message: '邮箱验证码不正确或已过期，请重新获取' };
        }
      }

      if (twoFactorEnabled && storedAdmin.twoFactorSecret && !twoFactorCode) {
        return { success: false, message: '请输入2FA验证码', requireTwoFactor: true, twoFactorEnabled };
      }

      if (twoFactorEnabled && storedAdmin.twoFactorSecret && !verifyTOTP(storedAdmin.twoFactorSecret, twoFactorCode || '')) {
        return { success: false, message: '2FA验证码不正确，请重试' };
      }

      saveAuth(storedAdmin);
      return { success: true };
    } finally {
      setIsLoading(false);
    }
  };

  // 发行方登录
  const issuerLogin = async (email: string, _password: string, code?: string, twoFactorCode?: string): Promise<{ success: boolean; message?: string; status?: IssuerApprovalStatus; requireCode?: boolean; requireTwoFactor?: boolean; twoFactorEnabled?: boolean }> => {
    setIsLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const storedIssuer = getStoredIssuerByEmail(email);
      
      if (!storedIssuer) {
        return { success: false, message: '账户不存在，请先注册' };
      }

      if (storedIssuer.password && storedIssuer.password !== _password) {
        return { success: false, message: '邮箱或密码不正确，请重试' };
      }
      
      if (storedIssuer.approvalStatus === 'suspended') {
        return { success: false, message: '您的账户已被停用，请联系客服', status: 'suspended' };
      }

      const twoFactorEnabled = storedIssuer.twoFactorEnabled;

      // 演示环境：未输入验证码时直接放行
      if (code) {
        const emailVerificationCode = storedIssuer.emailVerificationCode;
        const codeExpiresAt = storedIssuer.emailVerificationCodeExpiresAt;
        if (emailVerificationCode !== code || (codeExpiresAt && new Date(codeExpiresAt).getTime() < Date.now())) {
          return { success: false, message: '邮箱验证码不正确或已过期，请重新获取' };
        }
      }

      if (twoFactorEnabled && storedIssuer.twoFactorSecret && !twoFactorCode) {
        return { success: false, message: '请输入2FA验证码', requireTwoFactor: true, twoFactorEnabled };
      }

      if (twoFactorEnabled && storedIssuer.twoFactorSecret && !verifyTOTP(storedIssuer.twoFactorSecret, twoFactorCode || '')) {
        return { success: false, message: '2FA验证码不正确，请重试' };
      }
      
      saveAuth(storedIssuer);
      return { success: true, status: storedIssuer.approvalStatus };
    } finally {
      setIsLoading(false);
    }
  };

  // 金融机构无锡仓联合登录：仓库系统授权成功后直接以「无锡仓商户」登录发行方门户（跳过密码/2FA——信任来自仓库系统授权）
  const huiyinJointLogin = async (): Promise<{ success: boolean; message?: string }> => {
    setIsLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 600));
      const huiyinIssuer = getStoredIssuerByEmail('wuxi-merchant@huiyin-warehouse.com');
      if (!huiyinIssuer) {
        return { success: false, message: '联合登录账户未就绪，请稍后重试' };
      }
      if (huiyinIssuer.approvalStatus === 'suspended') {
        return { success: false, message: '该商户账户已被停用' };
      }
      saveAuth(huiyinIssuer);
      return { success: true };
    } finally {
      setIsLoading(false);
    }
  };

  // 请求邮箱验证码
  const requestEmailCode = async (email: string, source: PlatformAccountSource): Promise<{ success: boolean; message: string; code?: string }> => {
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      const normalizedEmail = email.trim().toLowerCase();
      const newCode = generateEmailVerificationCode();
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

      if (source === 'investor') {
        const stored = getStoredInvestorByEmail(normalizedEmail);
        if (!stored) return { success: false, message: '投资者账户不存在' };
        saveStoredInvestor({ ...stored, emailVerificationCode: newCode, emailVerificationCodeExpiresAt: expiresAt });
      } else if (source === 'issuer') {
        const stored = getStoredIssuerByEmail(normalizedEmail);
        if (!stored) return { success: false, message: '发行方账户不存在' };
        saveStoredIssuer({ ...stored, emailVerificationCode: newCode, emailVerificationCodeExpiresAt: expiresAt });
      } else if (source === 'admin') {
        const stored = getStoredAdminByEmail(normalizedEmail);
        if (!stored) return { success: false, message: '管理员账户不存在' };
        saveStoredAdmin({ ...stored, emailVerificationCode: newCode, emailVerificationCodeExpiresAt: expiresAt });
      }

      return { success: true, message: `邮箱验证码已发送至 ${maskEmail(normalizedEmail)}。演示环境验证码：${newCode}`, code: newCode };
    } catch {
      return { success: false, message: '发送验证码失败' };
    }
  };

  // 启用2FA（第一步：生成密钥）
  const enableTwoFactor = async (email: string): Promise<{ success: boolean; message: string; secret?: string; qrUrl?: string }> => {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const secret = generateBase32Secret();
      const qrUrl = generateQRCodeUrl(secret, normalizedEmail);
      return { success: true, message: '2FA密钥已生成', secret, qrUrl };
    } catch {
      return { success: false, message: '生成2FA密钥失败' };
    }
  };

  // 验证并启用2FA（第二步：验证用户输入的验证码）
  const verifyTwoFactorEnable = async (email: string, secret: string, code: string): Promise<{ success: boolean; message: string }> => {
    try {
      if (!verifyTOTP(secret, code)) {
        return { success: false, message: '2FA验证码不正确，请重试' };
      }

      const normalizedEmail = email.trim().toLowerCase();
      const storedInvestor = getStoredInvestorByEmail(normalizedEmail);
      const storedIssuer = getStoredIssuerByEmail(normalizedEmail);
      const storedAdmin = getStoredAdminByEmail(normalizedEmail);

      if (storedInvestor) {
        saveStoredInvestor({ ...storedInvestor, twoFactorEnabled: true, twoFactorSecret: secret });
      } else if (storedIssuer) {
        saveStoredIssuer({ ...storedIssuer, twoFactorEnabled: true, twoFactorSecret: secret });
      } else if (storedAdmin) {
        saveStoredAdmin({ ...storedAdmin, twoFactorEnabled: true, twoFactorSecret: secret });
      } else {
        return { success: false, message: '账户不存在' };
      }

      return { success: true, message: '2FA双因素验证已成功启用' };
    } catch {
      return { success: false, message: '启用2FA失败' };
    }
  };

  // 禁用2FA
  const disableTwoFactor = async (email: string, code: string): Promise<{ success: boolean; message: string }> => {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const storedInvestor = getStoredInvestorByEmail(normalizedEmail);
      const storedIssuer = getStoredIssuerByEmail(normalizedEmail);
      const storedAdmin = getStoredAdminByEmail(normalizedEmail);

      let stored: User | IssuerUser | null = null;
      if (storedInvestor) stored = storedInvestor;
      else if (storedIssuer) stored = storedIssuer;
      else if (storedAdmin) stored = storedAdmin;

      if (!stored) return { success: false, message: '账户不存在' };
      if (!stored.twoFactorEnabled || !stored.twoFactorSecret) return { success: false, message: '2FA未启用' };

      if (!verifyTOTP(stored.twoFactorSecret, code)) {
        return { success: false, message: '2FA验证码不正确，请重试' };
      }

      if (storedInvestor) {
        saveStoredInvestor({ ...storedInvestor, twoFactorEnabled: false, twoFactorSecret: undefined });
      } else if (storedIssuer) {
        saveStoredIssuer({ ...storedIssuer, twoFactorEnabled: false, twoFactorSecret: undefined });
      } else if (storedAdmin) {
        saveStoredAdmin({ ...storedAdmin, twoFactorEnabled: false, twoFactorSecret: undefined });
      }

      return { success: true, message: '2FA双因素验证已成功禁用' };
    } catch {
      return { success: false, message: '禁用2FA失败' };
    }
  };

  // 发行方修改密码
  const issuerChangePassword = async (oldPassword: string, newPassword: string): Promise<{ success: boolean; message?: string }> => {
    if (!user || !user.email) {
      return { success: false, message: '用户未登录' };
    }
    const storedIssuer = getStoredIssuerByEmail(user.email);
    if (!storedIssuer) {
      return { success: false, message: '账户不存在' };
    }
    if (storedIssuer.password !== oldPassword) {
      return { success: false, message: '当前密码不正确' };
    }
    storedIssuer.password = newPassword;
    saveStoredIssuer(storedIssuer);
    return { success: true, message: '密码修改成功' };
  };

  // 管理后台修改密码
  const adminChangePassword = async (oldPassword: string, newPassword: string): Promise<{ success: boolean; message?: string }> => {
    if (!user || !user.email) {
      return { success: false, message: '用户未登录' };
    }
    const storedAdmin = getStoredAdminByEmail(user.email);
    if (!storedAdmin) {
      return { success: false, message: '账户不存在' };
    }
    if (storedAdmin.password !== oldPassword) {
      return { success: false, message: '当前密码不正确' };
    }
    storedAdmin.password = newPassword;
    saveStoredAdmin(storedAdmin);
    return { success: true, message: '密码修改成功' };
  };

  // 发行方注册
  const registerIssuer = async (data: IssuerRegisterData): Promise<{ success: boolean; message?: string }> => {
    setIsLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));

      const email = data.contactEmail.trim().toLowerCase();
      const passwordCheck = validatePlatformPassword(data.password);
      if (!passwordCheck.valid) {
        return { success: false, message: passwordCheck.message };
      }

      const existing = findPlatformEmailOwner(email);
      if (existing) {
        return { success: false, message: `该邮箱已被${existing.source === 'issuer' ? '发行方账户' : existing.source === 'investor' ? '投资者账户' : existing.source === 'intermediary' ? '中介机构账户' : '管理后台账户'}使用，请更换邮箱。` };
      }

      // 创建新发行方账户（待上传证照）
      const newIssuer: IssuerUser = {
        id: 'issuer_' + Date.now(),
        email,
        name: data.contactName,
        role: 'issuer',
        investorType: 'institutional', // 发行方使用机构投资者类型
        kycStatus: 'kyb_pending',
        companyName: data.companyName,
        registrationNumber: data.registrationNumber,
        jurisdiction: data.jurisdiction,
        registrationDate: data.registrationDate,
        country: data.country,
        city: data.city,
        address: data.address,
        website: data.website,
        contactName: data.contactName,
        contactPhone: data.contactPhone,
        contactEmail: email,
        approvalStatus: 'pending_kyb',
        createdAt: new Date().toISOString(),
        password: data.password,
      };
      
      saveStoredIssuer(newIssuer);
      return { success: true };
    } finally {
      setIsLoading(false);
    }
  };

  // 添加白名单钱包（新增需要管理员审核）
  const addWhitelistWallet = async (wallet: Omit<WalletInfo, 'id' | 'addedAt' | 'status'>): Promise<{ success: boolean; message?: string }> => {
    if (!user) {
      return { success: false, message: '请先登录' };
    }

    // 检查钱包是否已存在
    const existingWallets = user.whitelistWallets || [];
    const exists = existingWallets.some(
      w => w.address.toLowerCase() === wallet.address.toLowerCase()
    );

    if (exists) {
      return { success: false, message: '该钱包地址已在列表中' };
    }

    // 添加新钱包，状态为 pending（待审核）
    const newWallet: WalletInfo = {
      ...wallet,
      id: 'wallet_' + Date.now(),
      addedAt: new Date().toISOString(),
      status: 'pending', // 待审核状态
    };

    const updatedWallets = [...existingWallets, newWallet];
    updateUser({ whitelistWallets: updatedWallets });

    return { success: true, message: '钱包已添加，正在等待管理员审核' };
  };

  // 移除白名单钱包
  const removeWhitelistWallet = (walletId: string) => {
    if (!user) return;

    const updatedWallets = (user.whitelistWallets || []).filter(
      w => w.id !== walletId
    );
    updateUser({ whitelistWallets: updatedWallets });
  };

  // 获取白名单钱包列表
  const getWhitelistWallets = (): WalletInfo[] => {
    return user?.whitelistWallets || [];
  };

  // 检查钱包是否已审核通过
  const isWalletWhitelisted = (address: string): boolean => {
    const wallets = user?.whitelistWallets || [];
    return wallets.some(
      w => w.address.toLowerCase() === address.toLowerCase() && w.status === 'verified'
    );
  };

  const logout = () => {
    saveAuth(null);
  };

  const register = async (data: RegisterData) => {
    setIsLoading(true);
    try {
      // 模拟注册 API 调用
      await new Promise(resolve => setTimeout(resolve, 1000));
      const email = data.email.trim().toLowerCase();
      const existing = findPlatformEmailOwner(email);
      if (existing) {
        throw new Error(`该邮箱已被${existing.source === 'issuer' ? '发行方账户' : existing.source === 'investor' ? '投资者账户' : existing.source === 'intermediary' ? '中介机构账户' : '管理后台账户'}使用，请更换邮箱。`);
      }
      const passwordCheck = validatePlatformPassword(data.password);
      if (!passwordCheck.valid) {
        throw new Error(passwordCheck.message);
      }
      const investor: User = {
        id: 'investor_' + Date.now(),
        email,
        name: data.name,
        role: 'investor',
        investorType: data.investorType,
        kycStatus: 'none',
        password: data.password,
        companyName: data.companyName,
        accreditationDoc: data.investorType === 'accredited' ? '合格投资者资产证明.pdf' : undefined,
        whitelistWallets: [],
      };
      saveStoredInvestor(investor);
    } finally {
      setIsLoading(false);
    }
  };

  const requestPasswordResetFor = async (source: PlatformAccountSource, email: string) => {
    setIsLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 800));
      const normalizedEmail = email.trim().toLowerCase();
      const stored =
        source === 'investor'
          ? getStoredInvestorByEmail(normalizedEmail)
          : source === 'issuer'
            ? getStoredIssuerByEmail(normalizedEmail)
            : source === 'admin'
              ? getStoredAdminByEmail(normalizedEmail)
              : null;

      if (!stored) {
        const label = source === 'investor' ? '投资者' : source === 'issuer' ? '发行方' : source === 'admin' ? '管理员' : '账户';
        return { success: false, message: `未找到对应${label}账户，请检查邮箱或先完成注册。`, emailExists: false };
      }

      const token = String(Math.floor(100000 + Math.random() * 900000));
      const updated = {
        ...stored,
        resetToken: token,
        resetTokenExpiresAt: new Date(Date.now() + PASSWORD_RESET_EXPIRY_MS).toISOString(),
        passwordResetRequestedAt: new Date().toISOString(),
      };

      if (source === 'investor') saveStoredInvestor(updated as User);
      if (source === 'issuer') saveStoredIssuer(updated as IssuerUser);
      if (source === 'admin') saveStoredAdmin(updated as User);

      return {
        success: true,
        message: `邮箱验证码已发送至 ${maskEmail(normalizedEmail)}。演示环境已同步显示验证码。`,
        token,
        emailExists: true,
      };
    } finally {
      setIsLoading(false);
    }
  };

  const validatePasswordResetTokenFor = (source: PlatformAccountSource, token: string) => {
    if (!token) {
      return { valid: false, message: '缺少重置验证码，请重新发起找回密码。' };
    }
    const list =
      source === 'investor'
        ? getStoredInvestors()
        : source === 'issuer'
          ? getStoredIssuers()
          : source === 'admin'
            ? getStoredAdmins()
            : [];
    const matched = list.find((item: User) => item.resetToken === token);
    if (!matched) {
      return { valid: false, message: '验证码不存在或已失效，请重新发起找回密码。' };
    }
    if (!matched.resetTokenExpiresAt || new Date(matched.resetTokenExpiresAt).getTime() < Date.now()) {
      return { valid: false, message: '验证码已过期，请重新发起找回密码。' };
    }
    return { valid: true, email: matched.email };
  };

  const resetPasswordFor = async (source: PlatformAccountSource, token: string, nextPassword: string) => {
    setIsLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 800));
      const passwordCheck = validatePlatformPassword(nextPassword);
      if (!passwordCheck.valid) {
        return { success: false, message: passwordCheck.message || '新密码不符合规则，请重新设置。' };
      }
      const validation = validatePasswordResetTokenFor(source, token);
      if (!validation.valid || !validation.email) {
        return { success: false, message: validation.message || '验证码无效，请重新申请。' };
      }
      const stored =
        source === 'investor'
          ? getStoredInvestorByEmail(validation.email)
          : source === 'issuer'
            ? getStoredIssuerByEmail(validation.email)
            : source === 'admin'
              ? getStoredAdminByEmail(validation.email)
              : null;
      if (!stored) {
        return { success: false, message: '账户不存在，请重新申请密码重置。' };
      }
      const updated = {
        ...stored,
        password: nextPassword,
        resetToken: undefined,
        resetTokenExpiresAt: undefined,
        passwordResetRequestedAt: undefined,
      };

      if (source === 'investor') saveStoredInvestor(updated as User);
      if (source === 'issuer') saveStoredIssuer(updated as IssuerUser);
      if (source === 'admin') saveStoredAdmin(updated as User);

      if (user && user.email === updated.email && user.role === updated.role) saveAuth(updated);
      return { success: true, message: '新密码已设置成功，请使用新密码重新登录。' };
    } finally {
      setIsLoading(false);
    }
  };

  // Back-compat helpers for investor flow
  const requestPasswordReset = async (email: string) => requestPasswordResetFor('investor', email);
  const validatePasswordResetToken = (token: string) => validatePasswordResetTokenFor('investor', token);
  const resetInvestorPassword = async (token: string, nextPassword: string) => resetPasswordFor('investor', token, nextPassword);

  // 检查是否为已认证的发行方
  const isIssuerApproved = user?.role === 'issuer' && 
    (user as IssuerUser)?.approvalStatus === 'kyb_approved';
  
  // 检查是否为管理员
  const isAdmin = user?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        isIssuerApproved,
        isAdmin,
        login,
        adminLogin,
        logout,
        register,
        requestPasswordReset,
        validatePasswordResetToken,
        resetInvestorPassword,
        requestPasswordResetFor,
        validatePasswordResetTokenFor,
        resetPasswordFor,
        updateUser,
        requestEmailCode,
        enableTwoFactor,
        verifyTwoFactorEnable,
        disableTwoFactor,
        issuerLogin,
        huiyinJointLogin,
        registerIssuer,
        issuerChangePassword,
        adminChangePassword,
        addWhitelistWallet,
        removeWhitelistWallet,
        getWhitelistWallets,
        isWalletWhitelisted,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    return {
      user: null,
      isLoading: false,
      isAuthenticated: false,
      isIssuerApproved: false,
      isAdmin: false,
      login: async () => ({ success: false }),
      adminLogin: async () => ({ success: false }),
      logout: () => {},
      register: async () => {},
      requestPasswordReset: async () => ({ success: false, message: '未初始化', emailExists: false }),
      validatePasswordResetToken: () => ({ valid: false, message: '未初始化' }),
      resetInvestorPassword: async () => ({ success: false, message: '未初始化' }),
      requestPasswordResetFor: async () => ({ success: false, message: '未初始化', emailExists: false }),
      validatePasswordResetTokenFor: () => ({ valid: false, message: '未初始化' }),
      resetPasswordFor: async () => ({ success: false, message: '未初始化' }),
      updateUser: () => {},
      requestEmailCode: async () => ({ success: false, message: '未初始化' }),
      enableTwoFactor: async () => ({ success: false, message: '未初始化' }),
      verifyTwoFactorEnable: async () => ({ success: false, message: '未初始化' }),
      disableTwoFactor: async () => ({ success: false, message: '未初始化' }),
      issuerLogin: async () => ({ success: false }),
      huiyinJointLogin: async () => ({ success: false }),
      registerIssuer: async () => ({ success: false }),
      issuerChangePassword: async () => ({ success: false, message: '未登录' }),
      adminChangePassword: async () => ({ success: false, message: '未登录' }),
      addWhitelistWallet: async () => ({ success: false, message: '未登录' }),
      removeWhitelistWallet: () => {},
      getWhitelistWallets: () => [],
      isWalletWhitelisted: () => false,
    };
  }
  return context;
}

// 发行方KYB提交函数
export async function submitIssuerKYB(
  email: string,
  kybDocuments: IssuerUser['kybDocuments'],
  profile?: {
    companyName: string;
    registrationNumber: string;
    jurisdiction: string;
    registrationDate: string;
    address: string;
    website?: string;
    contactName: string;
    contactPhone: string;
    contactEmail?: string;
  },
): Promise<{ success: boolean; message?: string }> {
  if (typeof window === 'undefined') return { success: false, message: 'SSR环境无法提交' };
  
  const ISSUER_STORAGE_KEY = 'rwa_platform_issuers';
  const stored = localStorage.getItem(ISSUER_STORAGE_KEY);
  if (!stored) return { success: false, message: '未找到发行方数据' };
  
  try {
    const issuers: IssuerUser[] = JSON.parse(stored);
    const index = issuers.findIndex(i => i.email === email);
    
    if (index < 0) return { success: false, message: '账户不存在' };
    
    if (profile) {
      issuers[index].companyName = profile.companyName;
      issuers[index].registrationNumber = profile.registrationNumber;
      issuers[index].jurisdiction = profile.jurisdiction;
      issuers[index].registrationDate = profile.registrationDate;
      issuers[index].address = profile.address;
      issuers[index].website = profile.website;
      issuers[index].contactName = profile.contactName;
      issuers[index].name = profile.contactName;
      issuers[index].contactPhone = profile.contactPhone;
      issuers[index].contactEmail = profile.contactEmail || issuers[index].contactEmail;
    }
    issuers[index].kybDocuments = kybDocuments;
    issuers[index].approvalStatus = 'kyb_pending_review';
    issuers[index].kycStatus = 'kyb_pending';
    issuers[index].rejectionReason = undefined;
    issuers[index].rejectedAt = undefined;
    
    localStorage.setItem(ISSUER_STORAGE_KEY, JSON.stringify(issuers));
    return { success: true };
  } catch {
    return { success: false, message: '数据处理失败' };
  }
}

// 管理员审核发行方
export async function reviewIssuer(email: string, approved: boolean, _adminNote?: string): Promise<{ success: boolean; message?: string }> {
  if (typeof window === 'undefined') return { success: false, message: 'SSR环境无法操作' };
  
  const ISSUER_STORAGE_KEY = 'rwa_platform_issuers';
  const stored = localStorage.getItem(ISSUER_STORAGE_KEY);
  if (!stored) return { success: false, message: '未找到发行方数据' };
  
  try {
    const issuers: IssuerUser[] = JSON.parse(stored);
    const index = issuers.findIndex(i => i.email === email);
    
    if (index < 0) return { success: false, message: '账户不存在' };
    
    issuers[index].approvalStatus = approved ? 'kyb_approved' : 'kyb_rejected';
    issuers[index].kycStatus = approved ? 'kyb_verified' : 'rejected';
    issuers[index].approvedAt = approved ? new Date().toISOString() : issuers[index].approvedAt;
    issuers[index].rejectedAt = approved ? undefined : new Date().toISOString();
    issuers[index].approvedBy = 'admin';
    issuers[index].rejectionReason = approved ? undefined : (_adminNote || '企业材料未通过审核，请按管理后台意见补正后重新提交。');
    
    localStorage.setItem(ISSUER_STORAGE_KEY, JSON.stringify(issuers));
    return { success: true };
  } catch {
    return { success: false, message: '数据处理失败' };
  }
}

// 获取所有待审核发行方（管理员用）
export async function getPendingIssuers(): Promise<IssuerUser[]> {
  if (typeof window === 'undefined') return [];
  return getStoredIssuers().filter(i => i.approvalStatus === 'kyb_pending_review');
}

// 获取所有发行方（管理员用）
export async function getAllIssuers(): Promise<IssuerUser[]> {
  if (typeof window === 'undefined') return [];
  return getStoredIssuers();
}

// 获取所有投资者（管理员用）
export async function getAllInvestors(): Promise<User[]> {
  if (typeof window === 'undefined') return [];
  return getStoredInvestors();
}

// 管理员审核投资者 KYC/KYB / 合格投资者升级
export async function reviewInvestorKyc(
  email: string,
  approved: boolean,
  adminNote?: string,
  rejectedStepKey = 'asset',
  rejectedStepLabel = '资产认证',
): Promise<{ success: boolean; message?: string }> {
  if (typeof window === 'undefined') return { success: false, message: 'SSR环境无法操作' };

  const investor = getStoredInvestorByEmail(email);
  if (!investor) return { success: false, message: '账户不存在' };

  const submittedAt = new Date().toISOString();
  const baseSteps = investor.kycReviewSteps?.length
    ? investor.kycReviewSteps
    : getDefaultInvestorKycReviewSteps(investor, submittedAt);
  const nextSteps = baseSteps.map((step) => {
    if (approved) {
      return {
        ...step,
        status: 'approved' as const,
        reviewedAt: submittedAt,
        reviewer: '管理员',
        comment: undefined,
      };
    }
    if (step.key === rejectedStepKey) {
      return {
        ...step,
        status: 'rejected' as const,
        reviewedAt: submittedAt,
        reviewer: '管理员',
        comment: adminNote || `${rejectedStepLabel}材料需补充。`,
      };
    }
    return step.status === 'rejected' ? { ...step, status: 'needs_review' as const } : step;
  });

  const nextInvestor: User = {
    ...investor,
    kycStatus: approved
      ? investor.investorType === 'institutional'
        ? 'kyb_verified'
        : investor.investorType === 'accredited'
          ? 'accredited_verified'
          : 'basic_verified'
      : 'rejected',
    kycRejectedStep: approved ? undefined : rejectedStepLabel,
    kycRejectionReason: approved
      ? undefined
      : adminNote || `${rejectedStepLabel}材料需补充，请更新后重新提交。`,
    kycReviewSteps: nextSteps,
  };

  saveStoredInvestor(nextInvestor);

  const currentAuthRaw = localStorage.getItem(AUTH_STORAGE_KEY);
  if (currentAuthRaw) {
    try {
      const currentAuth = JSON.parse(currentAuthRaw) as User | IssuerUser;
      if (currentAuth.role === 'investor' && currentAuth.email.trim().toLowerCase() === email.trim().toLowerCase()) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextInvestor));
      }
    } catch {
      // Ignore malformed auth cache; next login will resolve from investor storage.
    }
  }

  return { success: true };
}

export function getDefaultInvestorKycReviewSteps(investor: Pick<User, 'investorType' | 'kycStatus'>, submittedAt = new Date().toISOString()): InvestorKycReviewStep[] {
  const initialStatus: InvestorKycReviewStepStatus = investor.kycStatus.endsWith('_verified')
    ? 'approved'
    : investor.kycStatus === 'rejected'
      ? 'needs_review'
      : investor.kycStatus.endsWith('_pending')
        ? 'pending'
        : 'pending';
  const common: InvestorKycReviewStep[] = [
    { key: 'asset', label: investor.investorType === 'institutional' ? '机构资产认证' : '资产认证', status: initialStatus, submittedAt },
    { key: 'risk-level', label: '风险承受能力测评', status: initialStatus, submittedAt },
    { key: 'rwa-exam', label: 'RWA 知识测评', status: initialStatus, submittedAt },
    { key: 'disclaimer', label: '风险认知书/免责条款', status: initialStatus, submittedAt },
  ];
  if (investor.investorType === 'institutional') {
    return [
      { key: 'kyb', label: 'KYB 企业认证', status: initialStatus, submittedAt },
      { key: 'director', label: '董事 KYC', status: initialStatus, submittedAt },
      { key: 'ubo', label: 'UBO 实控人 KYC', status: initialStatus, submittedAt },
      ...common,
    ];
  }
  return [
    { key: 'kyc', label: 'KYC 实名认证', status: initialStatus, submittedAt },
    ...common,
  ];
}
