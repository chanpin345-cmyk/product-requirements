'use client';

import { useEffect, useState } from 'react';
import { MERCHANT_SHARED_ADDRESS } from '@/lib/pledge-pool-config';
import { generateBase32Secret, verifyTOTP } from '@/lib/totp';
import { formatUsdcAmount } from './decimal-rules';

/**
 * 仓单凭证数字化 · MPC 钱包数据层（V9.0）
 * 三账户设计：merchant（发行方商户钱包）/ huiyin（金融机构管理员钱包）/ starrysea（平台钱包），数据独立存储、同 key 分账户读写。
 * 激活流程（V9.39）：邮箱 + 验证码 → 绑定身份验证器（TOTP 密钥）+ 钱包口令；转账 / 放款 / 还款凭据 = 身份验证器验证码。
 * 仿 warehouse-issuer-profile 模式：localStorage 持久化 + 自定义事件跨页广播 + signal hook。
 * 依赖约束：本文件禁止 import warehouse-tokenization（防循环依赖）；联动记账由 tokenization 单向调用 walletDeposit/walletTransfer。
 */

export type WalletAccountKind = 'merchant' | 'huiyin' | 'starrysea';

export interface WalletAsset {
  /** 数字凭证符号（USDC / WHR001 / …） */
  symbol: string;
  /** 合约地址（模拟） */
  contractAddress: string;
  chain: string;
  balance: number;
  addedAt: string;
}

export interface WalletTransferRecord {
  id: string;
  /** in=收款 / out=转账 */
  direction: 'in' | 'out';
  counterpartyAddress: string;
  /** 对方名称（业务标签，如「金融机构质押池（USDC 放款）」） */
  counterpartyLabel?: string;
  symbol: string;
  amount: number;
  txHash: string;
  at: string;
  /** 业务关联备注（如 质押放款 · WHX-WHR-2026-001） */
  note?: string;
  /** V9.4：gas 费（以转出数字凭证符号计价，默认 0.0001） */
  gasFee?: number;
  /** V9.4：gas 代付方（self=本钱包支付 / sponsored=对方代付） */
  gasSponsor?: 'self' | 'sponsored';
  /** V9.112：平台服务费（独立名目，严禁与 gas 费混同——链上可查 gas，服务费为平台收费需单列） */
  serviceFee?: number;
  /** V9.112：服务费说明（如「融资服务费 0.2%（千二）· 封顶内计收」/「放款服务费 0.3%（千三）· 金融机构支付」） */
  serviceFeeNote?: string;
  /** V9.112：账户管理费（年度扣收，随转账一并扣，记录名目） */
  accountFee?: number;
}

export interface WalletContact {
  id: string;
  name: string;
  address: string;
  /** 默认联系人（激活时写入，不可删除） */
  system?: boolean;
  createdAt: string;
}

export interface MpcWalletAccount {
  kind: WalletAccountKind;
  activated: boolean;
  /** 激活/换绑邮箱 */
  email: string;
  /** MPC 地址（激活时生成，模拟 0x 42 位） */
  mpcAddress: string;
  /**
   * V9.39：身份验证器（TOTP）密钥（Base32）——创建钱包时绑定，替代原支付密码；
   * 转账 / 放款 / 还款凭据校验输入验证器动态码。
   */
  totpSecret: string;
  /** 身份验证器绑定时间 */
  totpBoundAt: string;
  /**
   * V9.39：身份验证器验证码连续校验失败次数（校验成功清零）。
   */
  twoFaFailedAttempts?: number;
  /** V9.39：身份验证器锁定截止时间 ISO（连续失败达上限后写入；到期自动解锁并重置次数） */
  twoFaLockedUntil?: string;
  /** 钱包口令（V9.18：字母+数字组合 ≥8 位；用户自行妥善保存，用于钱包丢失后找回——恢复流程须校验） */
  passphrase: string;
  /** 口令设置时间 */
  passphraseSetAt: string;
  /** 口令文件是否已下载（V9.18：创建成功强制下载——未下载前钱包主界面被 gate 拦截） */
  passphraseFileDownloaded: boolean;
  /** V9.46：钱包恢复码（MFA 设备丢失时的唯一兜底凭据；创建钱包时生成，恢复码弹窗确认已保存后随激活落库） */
  recoveryCodes?: string;
  activatedAt: string;
  assets: WalletAsset[];
  transfers: WalletTransferRecord[];
  contacts: WalletContact[];
}

interface WalletStore {
  version: number;
  accounts: Partial<Record<WalletAccountKind, MpcWalletAccount>>;
  updatedAt: string;
}

const STORAGE_KEY = 'starrysea_mpc_wallets';
const EVENT = 'starrysea-mpc-wallet-changed';
const VERIFICATION_KEY = 'starrysea_mpc_wallet_verifications';
const VERIFICATION_EXPIRY_MS = 10 * 60 * 1000;
/** V9.18：口令保管库（模拟服务端留存口令哈希——钱包本地存档被清后仍可凭口令找回） */
const PASSPHRASE_VAULT_KEY = 'starrysea_mpc_wallet_passphrase_vault';
/** V9.39：身份验证器密钥保管库（模拟服务端留存——恢复钱包时本地存档已清，凭此库校验动态码） */
const TWOFA_VAULT_KEY = 'starrysea_mpc_wallet_2fa_vault';
/** V9.42：钱包地址保管库（模拟服务端留存——恢复钱包沿用原 MPC 地址，不再重新分配） */
const ADDRESS_VAULT_KEY = 'starrysea_mpc_wallet_address_vault';
/** V9.46：恢复码保管库（模拟服务端留存——创建时登记，恢复钱包沿用同一组恢复码） */
const RECOVERY_CODES_VAULT_KEY = 'starrysea_mpc_wallet_recovery_codes_vault';
const WALLET_VERSION = 6; // V9.43：初始资产新增 HKDAP / USDT 币种——版本变更触发旧存档自动重置（回未激活态重新演示三币种）
const WALLET_VERSION_KEY = 'starrysea_mpc_wallet_version';
/** 激活初始入金（演示资金：覆盖放款本金外的利息差额） */
export const DEMO_INITIAL_DEPOSIT = 100_000;
/** USDC 演示合约地址（V9.17：全线计价单位统一 USDC，原 HKDAP 合约地址沿用为主USDC合约） */
export const USDC_DEMO_CONTRACT = '0xA3d8F2b9C4e17D6a5B0f8E3c2D9a1B4f6E7c5D8a';
/** V9.43：HKDAP / USDT USDC演示合约地址 */
export const HKDAP_DEMO_CONTRACT = '0x7C4aE1b93Df6028B5aC9e47D1f3A6B0c8E5d2F91';
export const USDT_DEMO_CONTRACT = '0x2F8bD6c41Ae9073C6bD5e82F0a4C7d9E1b3F6a80';
/** USDC初始入金（演示余额：HKDAP / USDT 各 10,000） */
export const DEMO_STABLECOIN_BALANCE = 10_000;
/**
 * V9.7：各数字凭证对 USDC 的演示汇率（稳定币 1:1；仓单数字化凭证按创建时仓单价值锚定，
 * 演示统一取 1 数字凭证 ≈ 30,000 USDC 的中位口径）。
 * V9.43：外币稳定币资产恢复多币种——USDC / HKDAP / USDT 均 1:1 计入总额。
 */
export const DEMO_USDC_RATES: Record<string, number> = {
  USDC: 1,
  HKDAP: 1,
  USDT: 1,
};
const DEMO_RWA_TOKEN_RATE = 30_000;

/** 未知数字凭证的 USDC 折算汇率（稳定币 1:1，其余按 RWA 中位口径） */
export function getHkdapRate(symbol: string): number {
  return DEMO_USDC_RATES[symbol] ?? DEMO_RWA_TOKEN_RATE;
}

/** 钱包资产总额（USDC 计价，约等于） */
export function getWalletTotalInHkdap(kind: WalletAccountKind): number {
  const account = getMpcWalletAccount(kind);
  if (!account) return 0;
  return account.assets.reduce((sum, a) => sum + a.balance * getHkdapRate(a.symbol), 0);
}

export const WALLET_ACCOUNT_LABELS: Record<WalletAccountKind, string> = {
  merchant: '商户钱包',
  huiyin: '金融机构管理员钱包',
  starrysea: 'Starrysea 平台钱包',
};

/** V9.23：创建 / 恢复的「进行中」加载时长（模拟 MPC 密钥分片生成 + 链上开户耗时） */
export const WALLET_PROVISIONING_MS = 15_000;

/** V9.39：身份验证器验证码连续错误上限 */
export const TWOFA_MAX_ATTEMPTS = 3;
/** V9.39：身份验证器锁定时长（30 分钟） */
export const TWOFA_LOCK_MS = 30 * 60 * 1000;

export interface TwoFaLockState {
  /** 是否处于锁定期 */
  locked: boolean;
  /** 解锁剩余毫秒（未锁定为 0） */
  remainingMs: number;
  /** 已连续失败次数（锁定已到期按 0 计） */
  failedAttempts: number;
  /** 剩余可尝试次数（锁定时为 0） */
  remainingAttempts: number;
}

/**
 * 身份验证器锁定状态（V9.39，沿用 V9.23 支付密码锁定口径）：连续错误达 TWOFA_MAX_ATTEMPTS 次即锁定 TWOFA_LOCK_MS，
 * 锁定期内校验一律拒绝；锁定到期后重置失败次数（重新给满尝试次数）。
 * 供各凭据弹窗渲染前拦截与倒计时展示。
 */
export function getTwoFaLockState(kind: WalletAccountKind): TwoFaLockState {
  const account = getMpcWalletAccount(kind);
  const lockedUntilMs = account?.twoFaLockedUntil ? new Date(account.twoFaLockedUntil).getTime() : 0;
  const locked = lockedUntilMs > Date.now();
  // 曾锁定但已到期 → 失败次数按 0 计（与校验函数的重置口径一致）
  const failedAttempts = !locked && lockedUntilMs > 0 ? 0 : account?.twoFaFailedAttempts ?? 0;
  return {
    locked,
    remainingMs: locked ? lockedUntilMs - Date.now() : 0,
    failedAttempts,
    remainingAttempts: locked ? 0 : Math.max(0, TWOFA_MAX_ATTEMPTS - failedAttempts),
  };
}

/** 身份验证器锁定提示文案（未锁定返回 null）——含解锁时刻与剩余分钟，供弹窗红条 / toast 复用 */
export function getTwoFaLockMessage(kind: WalletAccountKind): string | null {
  const state = getTwoFaLockState(kind);
  if (!state.locked) return null;
  const unlockAt = new Date(Date.now() + state.remainingMs);
  const hhmm = `${String(unlockAt.getHours()).padStart(2, '0')}:${String(unlockAt.getMinutes()).padStart(2, '0')}`;
  return `身份验证器验证码连续输入错误 ${TWOFA_MAX_ATTEMPTS} 次，已锁定，请于 ${hhmm} 后重试（约 ${Math.ceil(state.remainingMs / 60_000)} 分钟）`;
}

/** 模拟生成 MPC 地址（0x + 40 位字母数字，与演示种子地址风格一致） */
function generateMpcAddress(): string {
  const chars = '0123456789abcdefABCDEF';
  let body = '';
  for (let i = 0; i < 40; i += 1) {
    body += chars[Math.floor(Math.random() * chars.length)];
  }
  return `0x${body}`;
}

function genId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/** 模拟 TxHash（0x + 40 位，照 settleRedemption 种子格式） */
function genTxHash(): string {
  const chars = '0123456789abcdef';
  let body = '';
  for (let i = 0; i < 40; i += 1) {
    body += chars[Math.floor(Math.random() * chars.length)];
  }
  return `0x${body}`;
}

function readStore(): WalletStore {
  if (typeof window === 'undefined') return { version: WALLET_VERSION, accounts: {}, updatedAt: '' };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { version: WALLET_VERSION, accounts: {}, updatedAt: '' };
    const parsed = JSON.parse(raw) as WalletStore;
    if (!parsed || typeof parsed !== 'object' || !parsed.accounts) {
      return { version: WALLET_VERSION, accounts: {}, updatedAt: '' };
    }
    // 版本守卫：存档版本与当前不一致（如 V9.16 去 USDT + 链改 eth）→ 旧存档自动重置
    if (parsed.version !== WALLET_VERSION) {
      return { version: WALLET_VERSION, accounts: {}, updatedAt: '' };
    }
    return parsed;
  } catch {
    return { version: WALLET_VERSION, accounts: {}, updatedAt: '' };
  }
}

function writeStore(store: WalletStore) {
  if (typeof window === 'undefined') return;
  store.updatedAt = new Date().toISOString();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  localStorage.setItem(WALLET_VERSION_KEY, String(WALLET_VERSION));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { updatedAt: store.updatedAt } }));
}

/** 读取指定账户（未激活返回 null） */
export function getMpcWalletAccount(kind: WalletAccountKind): MpcWalletAccount | null {
  const store = readStore();
  const account = store.accounts[kind];
  if (!account || !account.activated) return null;
  // V9.126 兜底：已激活但资产为空（历史种子脚本/旧存档残留）——按 V9.43 初始资产口径补默认三币种（HKDAP/USDC/USDT），
  // 不写回存档（下次激活路径仍走 activateWallet 的完整初始资产），仅读取时展示默认展示币种
  if (!account.assets || account.assets.length === 0) {
    const now = account.activatedAt || new Date().toISOString();
    return {
      ...account,
      assets: [
        { symbol: 'USDC', contractAddress: USDC_DEMO_CONTRACT, chain: 'eth', balance: 0, addedAt: now },
        { symbol: 'HKDAP', contractAddress: HKDAP_DEMO_CONTRACT, chain: 'eth', balance: 0, addedAt: now },
        { symbol: 'USDT', contractAddress: USDT_DEMO_CONTRACT, chain: 'eth', balance: 0, addedAt: now },
      ],
    };
  }
  return account;
}

/** 钱包是否已激活 */
export function isWalletActivated(kind: WalletAccountKind): boolean {
  return getMpcWalletAccount(kind) !== null;
}

/** 钱包 MPC 地址（未激活返回 null） */
export function getWalletMpcAddress(kind: WalletAccountKind): string | null {
  return getMpcWalletAccount(kind)?.mpcAddress ?? null;
}

/**
 * V9.1：质押池 USDC接收地址 resolver——自动联动金融机构管理员钱包 MPC 地址。
 * 金融机构钱包已激活 → 返回其 MPC 地址；未激活 → 返回 null（不回退池配置，消费点显示引导文案）。
 */
export function getHkdapReceiveAddress(): string | null {
  return getMpcWalletAccount('huiyin')?.mpcAddress ?? null;
}

// ── V9.21：转账链与 Gas 报价（还款 / 放款确认弹窗共用同一口径） ──

/** 链族：本期仅 EVM 主网，L2 / 多链为预留扩展位 */
export type WalletChainFamily = 'evm' | 'l2';

export interface WalletChainDescriptor {
  id: string;
  name: string;
  family: WalletChainFamily;
  /** 链族展示徽标（EVM / L2）——与 name 组合为「EVM · Ethereum 主网」 */
  badge: string;
  /** 是否本期启用；false = 预留扩展位（接入时改 true 并补链参数，弹窗展示自动生效） */
  enabled: boolean;
}

/**
 * 转账目标链登记表（本期 EVM，预留多链 / L2 扩展）。
 * 弹窗按资产 chain 字段经 getWalletChain 解析展示；新增链只需在此登记并置 enabled。
 */
export const WALLET_CHAINS: Record<string, WalletChainDescriptor> = {
  eth: { id: 'eth', name: 'Ethereum 主网', family: 'evm', badge: 'EVM', enabled: true },
  base: { id: 'base', name: 'Base', family: 'l2', badge: 'L2', enabled: false },
  arbitrum: { id: 'arbitrum', name: 'Arbitrum One', family: 'l2', badge: 'L2', enabled: false },
  polygon: { id: 'polygon', name: 'Polygon PoS', family: 'l2', badge: 'L2', enabled: false },
};

/** 默认转账链（资产未登记 chain 时回退） */
export const DEFAULT_WALLET_CHAIN_ID = 'eth';

/** 按资产 chain 字段解析链描述（未知 chain 回退默认链） */
export function getWalletChain(chainId?: string | null): WalletChainDescriptor {
  return WALLET_CHAINS[chainId || ''] ?? WALLET_CHAINS[DEFAULT_WALLET_CHAIN_ID];
}

/** 预留扩展链（本期不启用，仅用于转账信息「多链 / L2 预留」说明） */
export function getReservedWalletChains(): WalletChainDescriptor[] {
  return Object.values(WALLET_CHAINS).filter((c) => !c.enabled);
}

/** 演示 gas 费基准（以转出数字凭证计价，与钱包转账面板「推荐」档一致） */
export const DEFAULT_WALLET_GAS_FEE = 0.0001;

/**
 * 转账金额展示（USDC 4 位小数上限 · 只入不舍 · 尾随 0 截去——V9.127 全局小数位规则）。
 * gas（0.0001）为 4 位小数，4 位上限不会截掉。
 */
export function formatWalletAmount(value: number): string {
  return formatUsdcAmount(value);
}

export type WalletTransferQuoteReason =
  | 'ok'
  | 'wallet_not_activated'
  | 'asset_missing'
  | 'insufficient_amount'
  | 'insufficient_gas';

export interface WalletTransferQuote {
  walletKind: WalletAccountKind;
  walletLabel: string;
  /** 付款钱包 MPC 地址（未激活为 null） */
  walletAddress: string | null;
  symbol: string;
  chain: WalletChainDescriptor;
  amount: number;
  gasFee: number;
  gasSponsor: 'self' | 'sponsored';
  /** 本次自本钱包扣减合计（sponsored 时不含 gas） */
  totalDebit: number;
  /** 当前余额（钱包未激活 / 资产缺失为 0） */
  balance: number;
  sufficient: boolean;
  /** 不足差额（足够时为 0） */
  shortfall: number;
  reason: WalletTransferQuoteReason;
  /** 拦截提示文案（sufficient=true 时为空串） */
  blockMessage: string;
}

/** 金额比对按 1e-8 收敛，避免浮点尾差误判「余额不足」 */
function round8(n: number): number {
  return Math.round(n * 1e8) / 1e8;
}

/**
 * 转账前置报价与余额校验（V9.21）：还款 / 放款确认弹窗在渲染期调用，
 * 一次性给出付款钱包、余额、gas、目标链、扣减合计与是否可放行——余额不足时由弹窗置灰按钮并展示 blockMessage。
 * 校验口径与 walletTransfer 一致（本钱包付 gas 需覆盖金额 + gas；对方代付仅校验金额）。
 */
export function getWalletTransferQuote(
  kind: WalletAccountKind,
  input: { symbol: string; amount: number; gasFee?: number; gasSponsor?: 'self' | 'sponsored' },
): WalletTransferQuote {
  const gasFee = input.gasFee !== undefined && input.gasFee >= 0 ? input.gasFee : DEFAULT_WALLET_GAS_FEE;
  const gasSponsor: 'self' | 'sponsored' = input.gasSponsor === 'sponsored' ? 'sponsored' : 'self';
  const amount = round8(Number(input.amount) || 0);
  const account = getMpcWalletAccount(kind);
  const base = {
    walletKind: kind,
    walletLabel: WALLET_ACCOUNT_LABELS[kind],
    walletAddress: account?.mpcAddress ?? null,
    symbol: input.symbol,
    chain: getWalletChain(account?.assets.find((a) => a.symbol === input.symbol)?.chain),
    amount,
    gasFee,
    gasSponsor,
    balance: 0,
    shortfall: 0,
  };

  if (!account) {
    return {
      ...base,
      totalDebit: round8(gasSponsor === 'self' ? amount + gasFee : amount),
      sufficient: false,
      reason: 'wallet_not_activated',
      blockMessage: `${WALLET_ACCOUNT_LABELS[kind]}未激活，请先激活钱包后再发起转账`,
    };
  }

  const asset = account.assets.find((a) => a.symbol === input.symbol);
  if (!asset) {
    return {
      ...base,
      totalDebit: round8(gasSponsor === 'self' ? amount + gasFee : amount),
      sufficient: false,
      reason: 'asset_missing',
      blockMessage: `${WALLET_ACCOUNT_LABELS[kind]}内无 ${input.symbol} 资产，无法转账`,
    };
  }

  const balance = round8(asset.balance);
  const totalDebit = round8(gasSponsor === 'self' ? amount + gasFee : amount);
  const withMeta = { ...base, chain: getWalletChain(asset.chain), balance, totalDebit };

  if (balance < amount) {
    return {
      ...withMeta,
      sufficient: false,
      shortfall: round8(amount - balance),
      reason: 'insufficient_amount',
      blockMessage: `余额不足：可用 ${balance} ${input.symbol}，本次转账需 ${amount} ${input.symbol}`,
    };
  }
  if (gasSponsor === 'self' && balance < totalDebit) {
    return {
      ...withMeta,
      sufficient: false,
      shortfall: round8(totalDebit - balance),
      reason: 'insufficient_gas',
      blockMessage: `余额不足支付 Gas 费：可用 ${balance} ${input.symbol}，需 ${amount} + Gas ${gasFee} = ${totalDebit} ${input.symbol}`,
    };
  }
  return { ...withMeta, sufficient: true, shortfall: 0, reason: 'ok', blockMessage: '' };
}

/** 身份验证器验证码格式：6 位纯数字（V9.39） */
export function isValidTwoFaCode(code: string): boolean {
  return /^\d{6}$/.test(code.trim());
}

/** 钱包口令规则（V9.18）：字母+数字组合、长度 ≥8（同时含字母与数字） */
export function isValidPassphrase(pw: string): boolean {
  const v = pw.trim();
  return v.length >= 8 && /[A-Za-z]/.test(v) && /\d/.test(v);
}

/**
 * V9.46：生成钱包恢复码——MFA 设备丢失时的唯一兜底凭据。
 * 100 位大写十六进制按 10/10/10/10/10/6/10/10/10/14 分组、「 . 」连接
 * （末组按样例在 10 位后加一空格），如 8E67B82D36 . D4EB5B995C . … . 55628CA57C 7EB5。
 */
export function generateRecoveryCodes(): string {
  const chars = '0123456789ABCDEF';
  let hex = '';
  for (let i = 0; i < 100; i += 1) hex += chars[Math.floor(Math.random() * chars.length)];
  const sizes = [10, 10, 10, 10, 10, 6, 10, 10, 10, 14];
  const groups: string[] = [];
  let pos = 0;
  for (const n of sizes) {
    groups.push(hex.slice(pos, pos + n));
    pos += n;
  }
  groups[groups.length - 1] = `${groups[groups.length - 1].slice(0, 10)} ${groups[groups.length - 1].slice(10)}`;
  return groups.join(' . ');
}

/** 恢复码文件字段标签（TXT 每行「标签：值」） */
const RECOVERY_FILE_LABELS = {
  accountKind: '钱包标识',
  email: '绑定邮箱',
  codes: '钱包恢复码',
} as const;

/**
 * 生成恢复码文件内容（V9.46：TXT 文本格式，演示明文；真实环境应加密保存）。
 */
export function buildRecoveryCodesFile(kind: WalletAccountKind, email: string, codes: string): string {
  return [
    'Starrysea RWA 钱包恢复码文件',
    '========================================',
    `${RECOVERY_FILE_LABELS.accountKind}：${kind}`,
    `账户类型：${WALLET_ACCOUNT_LABELS[kind]}`,
    `${RECOVERY_FILE_LABELS.email}：${email}`,
    `${RECOVERY_FILE_LABELS.codes}：${codes}`,
    '',
    `生成时间：${new Date().toISOString()}`,
    `版本：${WALLET_VERSION}`,
    '',
    '请妥善保存本文件——恢复码是 MFA 设备丢失时的唯一兜底凭据，切勿分享给他人。',
    '',
  ].join('\n');
}

/** 口令文件字段标签（TXT 每行「标签：值」；解析时全角 / 半角冒号均可） */
const PASSPHRASE_FILE_LABELS = {
  accountKind: '钱包标识',
  email: '绑定邮箱',
  passphrase: '钱包口令',
} as const;

/**
 * 生成口令文件内容（V9.22：TXT 文本格式——钱包标识 + 绑定邮箱 + 钱包口令 + 生成时间）。
 * 演示环境明文，真实环境应为加密 keystore。
 */
export function buildPassphraseFile(kind: WalletAccountKind, email: string, passphrase: string): string {
  return [
    'Starrysea RWA 钱包口令文件',
    '========================================',
    `${PASSPHRASE_FILE_LABELS.accountKind}：${kind}`,
    `账户类型：${WALLET_ACCOUNT_LABELS[kind]}`,
    `${PASSPHRASE_FILE_LABELS.email}：${email}`,
    `${PASSPHRASE_FILE_LABELS.passphrase}：${passphrase}`,
    '',
    `生成时间：${new Date().toISOString()}`,
    `版本：${WALLET_VERSION}`,
    '',
    '请妥善保存本文件——钱包丢失后需凭口令（手动输入或上传本文件）找回。',
    '',
  ].join('\n');
}

/** V9.18：标记口令文件已下载（gate 放行） */
export function markPassphraseFileDownloaded(kind: WalletAccountKind): boolean {
  return Boolean(updateAccount(kind, (acc) => {
    acc.passphraseFileDownloaded = true;
    return acc;
  }));
}

/**
 * 解析上传的口令文件：取口令、钱包标识与绑定邮箱（格式不符返回 null）。
 * V9.22 起口令文件为 TXT；保留 V9.18 JSON 文件解析，便于恢复早期下载的旧文件。
 */
export function parsePassphraseFile(content: string): { passphrase: string; accountKind?: string; email?: string } | null {
  const text = content.trim();
  if (!text) return null;
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text) as { passphrase?: string; accountKind?: string; email?: string };
      if (typeof parsed?.passphrase === 'string' && parsed.passphrase.trim()) {
        return { passphrase: parsed.passphrase, accountKind: parsed.accountKind, email: parsed.email };
      }
    } catch {
      return null;
    }
    return null;
  }
  const readField = (label: string): string | undefined => {
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line.startsWith(`${label}：`) && !line.startsWith(`${label}:`)) continue;
      const value = line.slice(label.length + 1).trim();
      if (value) return value;
    }
    return undefined;
  };
  const passphrase = readField(PASSPHRASE_FILE_LABELS.passphrase);
  if (!passphrase) return null;
  return {
    passphrase,
    accountKind: readField(PASSPHRASE_FILE_LABELS.accountKind),
    email: readField(PASSPHRASE_FILE_LABELS.email),
  };
}

/** 校验身份验证器验证码（不含锁定计次；供恢复预校验等只读场景） */
export function checkWalletTwoFaCode(kind: WalletAccountKind, code: string): boolean {
  const account = getMpcWalletAccount(kind);
  if (!account?.totpSecret) return false;
  return verifyTOTP(account.totpSecret, code);
}

/**
 * 校验身份验证器验证码（V9.39，沿用 V9.23 支付密码锁定机制）：连续失败达上限即锁定 30 分钟，
 * 锁定期内一律返回 false；校验成功清零失败次数。
 * 所有消费点（还款 / 放款 / 转账）共用本函数，故错误尝试也统一计数。
 */
export function verifyWalletTwoFaCode(kind: WalletAccountKind, code: string): boolean {
  const account = getMpcWalletAccount(kind);
  if (!account) return false;
  const lockedUntilMs = account.twoFaLockedUntil ? new Date(account.twoFaLockedUntil).getTime() : 0;
  // 锁定期内直接拒绝（不消耗尝试次数，也不延长锁定时长）
  if (lockedUntilMs > Date.now()) return false;
  const matched = Boolean(account.totpSecret) && verifyTOTP(account.totpSecret, code);
  updateAccount(kind, (acc) => {
    if (matched) {
      acc.twoFaFailedAttempts = 0;
      acc.twoFaLockedUntil = undefined;
      return acc;
    }
    // 曾锁定但已到期 → 本轮重新计次
    const expiredLock = acc.twoFaLockedUntil ? new Date(acc.twoFaLockedUntil).getTime() <= Date.now() : false;
    const attempts = (expiredLock ? 0 : acc.twoFaFailedAttempts ?? 0) + 1;
    acc.twoFaFailedAttempts = attempts;
    if (attempts >= TWOFA_MAX_ATTEMPTS) {
      acc.twoFaLockedUntil = new Date(Date.now() + TWOFA_LOCK_MS).toISOString();
    }
    return acc;
  });
  return matched;
}

/**
 * 生成新的身份验证器密钥（创建钱包绑定用 / 安全面板重新绑定用）。
 * 返回 secret + otpauth:// URI（真实扫码器可用；演示 UI 展示手输密钥 + 伪 QR）。
 */
export function createWalletTwoFaSecret(email: string): { secret: string; otpauthUrl: string } {
  const secret = generateBase32Secret(32);
  return { secret, otpauthUrl: `otpauth://totp/${encodeURIComponent(`Starrysea MPC Wallet:${email || 'wallet'}`)}?secret=${secret}&issuer=Starrysea%20MPC%20Wallet&algorithm=SHA1&digits=6&period=30` };
}

/**
 * 重新绑定身份验证器（V9.39 · 安全面板）：当前验证器动态码由调用方先行 verifyWalletTwoFaCode 授权
 * （含失败锁定计次），本函数校验新验证器对新生成 secret 的动态码，通过后换绑（本地存档 + 保管库同步）。
 */
export function rebindWalletTwoFa(
  kind: WalletAccountKind,
  input: { newSecret: string; newCode: string },
): { success: boolean; message?: string } {
  const account = getMpcWalletAccount(kind);
  if (!account) return { success: false, message: '钱包未激活' };
  const lockMessage = getTwoFaLockMessage(kind);
  if (lockMessage) return { success: false, message: lockMessage };
  if (!isValidTwoFaCode(input.newCode)) return { success: false, message: '新验证器动态码需为 6 位数字' };
  if (!verifyTOTP(input.newSecret, input.newCode)) return { success: false, message: '新验证器动态码与新生成密钥不匹配——请确认已录入新密钥后，按验证器当前显示的动态码重新输入' };
  const updated = updateAccount(kind, (acc) => {
    acc.totpSecret = input.newSecret.trim().toUpperCase();
    acc.totpBoundAt = new Date().toISOString();
    acc.twoFaFailedAttempts = 0;
    acc.twoFaLockedUntil = undefined;
    return acc;
  });
  if (!updated) return { success: false, message: '换绑失败' };
  saveTwoFaToVault(kind, updated.totpSecret);
  return { success: true };
}

/** 更换绑定邮箱（验证码校验通过后调用）——V9.22 起安全面板下线该入口，数据层保留备用 */
export function updateWalletEmail(kind: WalletAccountKind, newEmail: string): MpcWalletAccount | null {
  const account = getMpcWalletAccount(kind);
  if (!account) return null;
  const store = readStore();
  const next = store.accounts[kind];
  if (!next) return null;
  next.email = newEmail.trim();
  writeStore(store);
  return next;
}

// ── 钱包验证码（独立于平台注册验证码，按账户类型隔离） ──

interface WalletVerificationRecord {
  kind: WalletAccountKind;
  email: string;
  code: string;
  issuedAt: string;
  expiresAt: string;
}

function readVerifications(): WalletVerificationRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(VERIFICATION_KEY) || '[]') as WalletVerificationRecord[];
  } catch {
    return [];
  }
}

function saveVerifications(records: WalletVerificationRecord[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(VERIFICATION_KEY, JSON.stringify(records));
}

/** 发送钱包邮箱验证码（演示环境回显验证码） */
export function requestWalletVerificationCode(kind: WalletAccountKind, email: string): { success: boolean; message: string; code?: string } {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !normalized.includes('@')) {
    return { success: false, message: '请输入有效的邮箱地址。', code: undefined };
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const records = readVerifications().filter(
    (r) => !(r.kind === kind && r.email.trim().toLowerCase() === normalized),
  );
  records.push({
    kind,
    email: normalized,
    code,
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + VERIFICATION_EXPIRY_MS).toISOString(),
  });
  saveVerifications(records);
  return { success: true, message: `验证码已发送至 ${normalized}。演示环境已在页面显示验证码。`, code };
}

/** 校验钱包邮箱验证码 */
export function validateWalletVerificationCode(kind: WalletAccountKind, email: string, code: string): { valid: boolean; message: string } {
  const normalized = email.trim().toLowerCase();
  const normalizedCode = code.trim();
  if (!normalizedCode) {
    return { valid: false, message: '请输入邮箱验证码。' };
  }
  const matched = readVerifications().find(
    (r) => r.kind === kind && r.email.trim().toLowerCase() === normalized && r.code === normalizedCode,
  );
  if (!matched) {
    return { valid: false, message: '邮箱验证码不正确，请重新输入或重新获取。' };
  }
  if (new Date(matched.expiresAt).getTime() < Date.now()) {
    return { valid: false, message: '邮箱验证码已过期，请重新获取。' };
  }
  return { valid: true, message: '' };
}

// ── 账户操作 ──

function buildDefaultContacts(kind: WalletAccountKind): WalletContact[] {
  const now = new Date().toISOString();
  const list: WalletContact[] = [];
  if (kind === 'merchant') {
    // 商户钱包默认联系人（V9.1）：金融机构质押池 USDC 收款地址 = 金融机构管理员钱包 MPC 地址（未激活则跳过，activateWallet 时由 ensureHuiyinDefaultContact 补写）
    const addr = getHkdapReceiveAddress();
    if (addr) {
      list.push({ id: genId('wc'), name: '金融机构质押池（USDC 收款）', address: addr, system: true, createdAt: now });
    }
  } else if (kind === 'huiyin') {
    // 金融机构钱包默认联系人：商户共享托管地址（A）
    if (MERCHANT_SHARED_ADDRESS) {
      list.push({ id: genId('wc'), name: '商户共享托管地址（A）', address: MERCHANT_SHARED_ADDRESS, system: true, createdAt: now });
    }
  }
  // starrysea 平台钱包（V9.23）：无默认联系人（独立后台，无固定对手方）
  return list;
}

/** V9.1：商户钱包缺「金融机构质押池」默认联系人时补写（金融机构钱包激活晚于商户时由 activateWallet('huiyin') 调用） */
function ensureHuiyinDefaultContact() {
  const merchant = getMpcWalletAccount('merchant');
  if (!merchant) return;
  if (merchant.contacts.some((c) => c.name === '金融机构质押池（USDC 收款）')) return;
  const addr = getHkdapReceiveAddress();
  if (!addr) return;
  updateAccount('merchant', (acc) => {
    acc.contacts.push({ id: genId('wc'), name: '金融机构质押池（USDC 收款）', address: addr, system: true, createdAt: new Date().toISOString() });
    return acc;
  });
}

/** 激活钱包：生成 MPC 地址 + 绑定身份验证器密钥 + 初始资产（USDC，链 eth）与入金 + 默认联系人；恢复时传入 mpcAddress 沿用原地址；创建时传入恢复码（V9.46） */
export function activateWallet(kind: WalletAccountKind, input: { email: string; totpSecret: string; passphrase: string; mpcAddress?: string; recoveryCodes?: string }): MpcWalletAccount {
  const now = new Date().toISOString();
  const account: MpcWalletAccount = {
    kind,
    activated: true,
    email: input.email.trim().toLowerCase(),
    mpcAddress: input.mpcAddress?.trim() || generateMpcAddress(),
    totpSecret: input.totpSecret.trim().toUpperCase(),
    totpBoundAt: now,
    passphrase: input.passphrase.trim(),
    passphraseSetAt: now,
    passphraseFileDownloaded: false,
    recoveryCodes: input.recoveryCodes?.trim() || undefined,
    activatedAt: now,
    assets: [
      {
        symbol: 'USDC',
        contractAddress: USDC_DEMO_CONTRACT,
        chain: 'eth',
        balance: DEMO_INITIAL_DEPOSIT,
        addedAt: now,
      },
      // V9.43：新增HKDAP 币种 HKDAP / USDT（各 10,000 演示余额，独立合约，链 eth）
      {
        symbol: 'HKDAP',
        contractAddress: HKDAP_DEMO_CONTRACT,
        chain: 'eth',
        balance: DEMO_STABLECOIN_BALANCE,
        addedAt: now,
      },
      {
        symbol: 'USDT',
        contractAddress: USDT_DEMO_CONTRACT,
        chain: 'eth',
        balance: DEMO_STABLECOIN_BALANCE,
        addedAt: now,
      },
    ],
    transfers: [
      {
        id: genId('wt'),
        direction: 'in',
        counterpartyAddress: 'MPC 系统',
        counterpartyLabel: '激活初始入金（演示初始资金）',
        symbol: 'USDC',
        amount: DEMO_INITIAL_DEPOSIT,
        txHash: genTxHash(),
        at: now,
        note: '钱包激活初始入金',
      },
      {
        id: genId('wt'),
        direction: 'in',
        counterpartyAddress: 'MPC 系统',
        counterpartyLabel: '激活初始入金（演示初始资金）',
        symbol: 'HKDAP',
        amount: DEMO_STABLECOIN_BALANCE,
        txHash: genTxHash(),
        at: now,
        note: '钱包激活初始入金',
      },
      {
        id: genId('wt'),
        direction: 'in',
        counterpartyAddress: 'MPC 系统',
        counterpartyLabel: '激活初始入金（演示初始资金）',
        symbol: 'USDT',
        amount: DEMO_STABLECOIN_BALANCE,
        txHash: genTxHash(),
        at: now,
        note: '钱包激活初始入金',
      },
    ],
    contacts: buildDefaultContacts(kind),
  };
  const store = readStore();
  store.accounts[kind] = account;
  writeStore(store);
  // V9.18：口令同步登记到保管库（模拟服务端留存，钱包丢失后找回的比对依据）
  savePassphraseToVault(kind, input.passphrase.trim());
  // V9.39：身份验证器密钥同步登记到保管库（本地存档被清后恢复流程仍可校验动态码）
  saveTwoFaToVault(kind, account.totpSecret);
  // V9.42：MPC 地址登记到保管库（恢复钱包凭此沿用原地址，不重新分配）
  saveAddressToVault(kind, account.mpcAddress);
  // V9.46：恢复码登记到保管库（创建时用户确认已保存后随激活写入；恢复钱包沿用同一组）
  if (account.recoveryCodes) saveRecoveryCodesToVault(kind, account.recoveryCodes);
  // V9.1：金融机构钱包激活时补写商户钱包的「金融机构质押池」默认联系人（覆盖先商户后金融机构的激活顺序）
  if (kind === 'huiyin') {
    ensureHuiyinDefaultContact();
  }
  return account;
}

function updateAccount(kind: WalletAccountKind, mutate: (account: MpcWalletAccount) => MpcWalletAccount | null): MpcWalletAccount | null {
  const store = readStore();
  const account = store.accounts[kind];
  if (!account || !account.activated) return null;
  const next = mutate(account);
  if (!next) return null;
  store.accounts[kind] = next;
  writeStore(store);
  return next;
}

/** 钱包转账：余额校验 → 扣减 + out 记录 */
export function walletTransfer(
  kind: WalletAccountKind,
  input: { toAddress: string; toLabel?: string; symbol: string; amount: number; note?: string; gasFee?: number; gasSponsor?: 'self' | 'sponsored'; serviceFee?: number; serviceFeeNote?: string; chargeAccountFee?: boolean },
): { success: boolean; message?: string; account?: MpcWalletAccount; serviceFee?: number; accountFee?: number } {
  if (!input.toAddress?.trim()) return { success: false, message: '请输入收款地址' };
  if (!input.amount || input.amount <= 0) return { success: false, message: '请输入有效的转账金额' };
  const gasFee = input.gasFee !== undefined && input.gasFee >= 0 ? input.gasFee : DEFAULT_WALLET_GAS_FEE;
  const gasSponsor: 'self' | 'sponsored' = input.gasSponsor === 'sponsored' ? 'sponsored' : 'self';
  // V9.112 平台服务费：独立名目（调用方传入，费率与封顶规则见 platform-fees.ts；严禁与 gas 费混同展示）
  const serviceFee = input.serviceFee !== undefined && input.serviceFee > 0 ? input.serviceFee : 0;
  // V9.112 账户管理费：纯钱包用户兜底（chargeAccountFee=true 且到期未缴 → 随转账扣 100 USDC/年；有融资免收）
  let accountFee = 0;
  if (input.chargeAccountFee && input.symbol === 'USDC') {
    accountFee = getAccountManagementFeeDue(kind).amount;
  }
  // V9.4：本钱包支付 gas 时需余额覆盖（金额 + gas + 服务费 + 账户管理费）；对方代付时校验金额 + 服务费 + 管理费
  const extraDebit = serviceFee + accountFee;
  const result = updateAccount(kind, (account) => {
    const asset = account.assets.find((a) => a.symbol === input.symbol);
    if (!asset) return null;
    if (gasSponsor === 'self' && asset.balance < input.amount + gasFee + extraDebit) return null;
    if (gasSponsor === 'sponsored' && asset.balance < input.amount + extraDebit) return null;
    asset.balance -= input.amount;
    if (gasSponsor === 'self') {
      asset.balance -= gasFee;
    }
    asset.balance -= extraDebit;
    const record: WalletTransferRecord = {
      id: genId('wt'),
      direction: 'out',
      counterpartyAddress: input.toAddress.trim(),
      counterpartyLabel: input.toLabel,
      symbol: input.symbol,
      amount: input.amount,
      txHash: genTxHash(),
      at: new Date().toISOString(),
      note: input.note,
      gasFee,
      gasSponsor,
      serviceFee: serviceFee > 0 ? serviceFee : undefined,
      serviceFeeNote: input.serviceFeeNote,
      accountFee: accountFee > 0 ? accountFee : undefined,
    };
    account.transfers.unshift(record);
    return account;
  });
  if (!result) return { success: false, message: gasSponsor === 'self' ? '转账失败：资产不存在或余额不足（需覆盖金额 + gas 费 + 平台服务费）' : '转账失败：资产不存在或余额不足' };
  // V9.112 账户管理费扣收成功 → 落缴费留痕（本年度不再重收）
  if (accountFee > 0) {
    markAccountManagementFeePaid(kind, accountFee);
  }
  return { success: true, account: result, serviceFee: serviceFee > 0 ? serviceFee : undefined, accountFee: accountFee > 0 ? accountFee : undefined };
}

/* ============ V9.112 账户管理费（纯钱包用户兜底 · 100 USDC/年 · 有融资免收） ============ */

/** 账户管理费年费标准（USDC/年）——与 platform-fees.ACCOUNT_MANAGEMENT_FEE_YEARLY 保持一致 */
export const ACCOUNT_FEE_YEARLY = 100;
const ACCOUNT_FEE_PAID_KEY = 'starrysea_account_management_fee';
const ACCOUNT_FEE_EVENT = 'starrysea-account-management-fee-changed';

interface AccountFeePaidRecord {
  kind: WalletAccountKind;
  amount: number;
  chargedAt: string;
  feeYear: string;
}

function readAccountFeePaid(): AccountFeePaidRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ACCOUNT_FEE_PAID_KEY);
    return raw ? (JSON.parse(raw) as AccountFeePaidRecord[]) : [];
  } catch {
    return [];
  }
}

/**
 * 账户管理费到期判定：本计费年度未缴 → 到期（随该用户下次转账扣收）；
 * 有融资（账户存在「质押放款」到账记录）则当年免收（类信用卡免年费）——纯钱包用户兜底堵「只当钱包用」漏洞。
 */
export function getAccountManagementFeeDue(kind: WalletAccountKind, nowMs = Date.now()): { due: boolean; amount: number; waived?: boolean; waiveReason?: string } {
  const feeYear = String(new Date(nowMs).getFullYear());
  if (readAccountFeePaid().some((r) => r.kind === kind && r.feeYear === feeYear)) {
    return { due: false, amount: 0 };
  }
  const account = getMpcWalletAccount(kind);
  const hasFinancing = (account?.transfers ?? []).some((r) => r.direction === 'in' && (r.note ?? '').includes('质押放款'));
  if (hasFinancing) {
    return { due: false, amount: 0, waived: true, waiveReason: '本年度有融资记录，账户管理费免收（类信用卡免年费）' };
  }
  return { due: true, amount: ACCOUNT_FEE_YEARLY };
}

/** 扣收成功落缴费留痕（本计费年度不再重收） */
function markAccountManagementFeePaid(kind: WalletAccountKind, amount: number, nowMs = Date.now()) {
  if (typeof window === 'undefined') return;
  const record: AccountFeePaidRecord = { kind, amount, chargedAt: new Date(nowMs).toISOString(), feeYear: String(new Date(nowMs).getFullYear()) };
  localStorage.setItem(ACCOUNT_FEE_PAID_KEY, JSON.stringify([...readAccountFeePaid(), record]));
  window.dispatchEvent(new CustomEvent(ACCOUNT_FEE_EVENT));
}

/** 钱包入账：资产不存在自动添加 + 入账 + in 记录（供 tokenization 联动调用） */
export function walletDeposit(
  kind: WalletAccountKind,
  input: { fromAddress?: string; fromLabel?: string; symbol: string; contractAddress?: string; chain?: string; amount: number; note?: string },
): MpcWalletAccount | null {
  if (!input.amount || input.amount <= 0) return null;
  return updateAccount(kind, (account) => {
    let asset = account.assets.find((a) => a.symbol === input.symbol);
    if (!asset) {
      asset = {
        symbol: input.symbol,
        contractAddress: input.contractAddress || genTxHash(),
        chain: input.chain || 'eth',
        balance: 0,
        addedAt: new Date().toISOString(),
      };
      account.assets.push(asset);
    }
    asset.balance += input.amount;
    const record: WalletTransferRecord = {
      id: genId('wt'),
      direction: 'in',
      counterpartyAddress: input.fromAddress || 'MPC 系统',
      counterpartyLabel: input.fromLabel,
      symbol: input.symbol,
      amount: input.amount,
      txHash: genTxHash(),
      at: new Date().toISOString(),
      note: input.note,
    };
    account.transfers.unshift(record);
    return account;
  });
}

/** 添加数字凭证资产 */
export function addWalletAsset(
  kind: WalletAccountKind,
  input: { symbol: string; contractAddress: string; chain?: string },
): { success: boolean; message?: string } {
  const symbol = input.symbol.trim().toUpperCase();
  if (!symbol) return { success: false, message: '请输入数字凭证符号' };
  if (!input.contractAddress.trim()) return { success: false, message: '请输入数字凭证合约地址' };
  const result = updateAccount(kind, (account) => {
    if (account.assets.some((a) => a.symbol === symbol)) return null;
    account.assets.push({
      symbol,
      contractAddress: input.contractAddress.trim(),
      chain: input.chain?.trim() || 'eth',
      balance: 0,
      addedAt: new Date().toISOString(),
    });
    return account;
  });
  if (!result) return { success: false, message: '添加失败：该数字凭证资产已存在' };
  return { success: true };
}

/** 添加转账联系人 */
export function addWalletContact(kind: WalletAccountKind, input: { name: string; address: string }): { success: boolean; message?: string; contact?: WalletContact } {
  const name = input.name.trim();
  const address = input.address.trim();
  if (!name) return { success: false, message: '请输入联系人名称' };
  if (!address) return { success: false, message: '请输入钱包地址' };
  const account = getMpcWalletAccount(kind);
  if (!account) return { success: false, message: '钱包未激活' };
  const contact: WalletContact = { id: genId('wc'), name, address, createdAt: new Date().toISOString() };
  return updateAccount(kind, (acc) => {
    acc.contacts.push(contact);
    return acc;
  }) ? { success: true, contact } : { success: false, message: '添加失败' };
}

/** 删除联系人（默认联系人不可删） */
export function removeWalletContact(kind: WalletAccountKind, id: string): { success: boolean; message?: string } {
  const account = getMpcWalletAccount(kind);
  if (!account) return { success: false, message: '钱包未激活' };
  const target = account.contacts.find((c) => c.id === id);
  if (!target) return { success: false, message: '联系人不存在' };
  if (target.system) return { success: false, message: '默认联系人不可删除' };
  return updateAccount(kind, (acc) => {
    acc.contacts = acc.contacts.filter((c) => c.id !== id);
    return acc;
  }) ? { success: true } : { success: false, message: '删除失败' };
}

/** 读取口令保管库（kind → 口令哈希；演示明文存储） */
function readPassphraseVault(): Partial<Record<WalletAccountKind, string>> {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem(PASSPHRASE_VAULT_KEY) || '{}') as Partial<Record<WalletAccountKind, string>>;
  } catch {
    return {};
  }
}

/** 写入口令保管库（激活/恢复成功时同步留存，模拟服务端侧口令登记） */
function savePassphraseToVault(kind: WalletAccountKind, passphrase: string) {
  if (typeof window === 'undefined') return;
  const vault = readPassphraseVault();
  vault[kind] = passphrase;
  localStorage.setItem(PASSPHRASE_VAULT_KEY, JSON.stringify(vault));
}

/** 读取身份验证器密钥保管库（kind → TOTP secret；模拟服务端留存，V9.39） */
function readTwoFaVault(): Partial<Record<WalletAccountKind, string>> {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem(TWOFA_VAULT_KEY) || '{}') as Partial<Record<WalletAccountKind, string>>;
  } catch {
    return {};
  }
}

/** 写入身份验证器密钥保管库（激活/恢复成功时同步留存——本地存档被清后恢复流程仍可校验动态码） */
function saveTwoFaToVault(kind: WalletAccountKind, secret: string) {
  if (typeof window === 'undefined') return;
  const vault = readTwoFaVault();
  vault[kind] = secret;
  localStorage.setItem(TWOFA_VAULT_KEY, JSON.stringify(vault));
}

/** 读取钱包地址保管库（kind → MPC 地址；模拟服务端留存，V9.42——恢复钱包沿用原地址） */
function readAddressVault(): Partial<Record<WalletAccountKind, string>> {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem(ADDRESS_VAULT_KEY) || '{}') as Partial<Record<WalletAccountKind, string>>;
  } catch {
    return {};
  }
}

/** 写入钱包地址保管库（激活时登记——恢复流程凭此沿用原 MPC 地址，不重新分配） */
function saveAddressToVault(kind: WalletAccountKind, address: string) {
  if (typeof window === 'undefined') return;
  const vault = readAddressVault();
  vault[kind] = address;
  localStorage.setItem(ADDRESS_VAULT_KEY, JSON.stringify(vault));
}

/** 读取恢复码保管库（kind → 恢复码；模拟服务端留存，V9.46——恢复钱包沿用同一组恢复码） */
function readRecoveryCodesVault(): Partial<Record<WalletAccountKind, string>> {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem(RECOVERY_CODES_VAULT_KEY) || '{}') as Partial<Record<WalletAccountKind, string>>;
  } catch {
    return {};
  }
}

/** 写入恢复码保管库（创建钱包时登记；恢复流程凭此沿用同一组恢复码） */
function saveRecoveryCodesToVault(kind: WalletAccountKind, codes: string) {
  if (typeof window === 'undefined') return;
  const vault = readRecoveryCodesVault();
  vault[kind] = codes;
  localStorage.setItem(RECOVERY_CODES_VAULT_KEY, JSON.stringify(vault));
}

/** 读取钱包恢复码（V9.46：本地存档优先，保管库兜底——恢复场景存档可能已被清） */
export function getWalletRecoveryCodes(kind: WalletAccountKind): string | null {
  return getMpcWalletAccount(kind)?.recoveryCodes ?? readRecoveryCodesVault()[kind] ?? null;
}

/** 读取钱包绑定的身份验证器密钥（保管库优先——恢复场景本地存档可能已被清；无登记返回 null） */
export function getWalletTwoFaSecret(kind: WalletAccountKind): string | null {
  return readTwoFaVault()[kind] ?? getMpcWalletAccount(kind)?.totpSecret ?? null;
}

/**
 * V9.39：恢复前的身份验证器预校验（与 recoverWallet 的保管库比对同口径）——
 * 动态码按保管库登记的 secret 校验（演示后门 123456 同口径通过）；保管库无登记时仅后门码可通过。
 * 供激活面板在「钱包恢复中」耗时之前快速失败。
 */
export function verifyRecoveryTwoFaCode(kind: WalletAccountKind, code: string): boolean {
  const secret = readTwoFaVault()[kind];
  return verifyTOTP(secret || '', code);
}

/**
 * V9.23：恢复前的口令预校验（与 recoverWallet 的保管库比对同口径）。
 * 供激活面板在「钱包恢复中」耗时之前快速失败，避免用户等满加载时长才发现口令错误。
 */
export function verifyRecoveryPassphrase(kind: WalletAccountKind, passphrase: string): boolean {
  const vaultPassphrase = readPassphraseVault()[kind];
  // 保管库无登记（从未设置口令）直接通过
  return vaultPassphrase === undefined || vaultPassphrase === passphrase.trim();
}

/**
 * V9.12：恢复钱包（已有钱包，换设备/清缓存后）——
 * V9.39 凭据口径：邮箱验证码 + 身份验证器验证码 + 钱包口令三因子（口令与身份验证器密钥均比对保管库，
 * 本地存档被清后仍可校验）；通过后**恢复钱包**——沿用原 MPC 地址与原身份验证器密钥按初始资产重建
 * （V9.42 起不再重新分配地址，收款地址与验证器 App 均无需变更；保管库无登记时兜底生成）。
 */
export function recoverWallet(kind: WalletAccountKind, input: { email: string; totpCode: string; passphrase: string }): MpcWalletAccount | null {
  // 校验：必须先通过该邮箱的验证码（页面层已完成校验并传入），此处校验身份验证器验证码格式与保管库 secret 匹配
  if (!isValidTwoFaCode(input.totpCode)) return null;
  if (!verifyRecoveryTwoFaCode(kind, input.totpCode)) return null;
  // V9.18 口令找回校验：与口令保管库登记口令比对（本地存档被清后仍可校验）
  if (!verifyRecoveryPassphrase(kind, input.passphrase)) return null;
  // 沿用原身份验证器密钥与原 MPC 地址重建钱包（用户验证器 App 与收款地址均无需变更）；保管库无登记时兜底生成
  const restored = activateWallet(kind, {
    email: input.email,
    totpSecret: readTwoFaVault()[kind] || generateBase32Secret(32),
    passphrase: input.passphrase,
    mpcAddress: readAddressVault()[kind],
    // V9.46：沿用创建时登记的恢复码（保管库无登记时不生成——恢复流程不再二次弹恢复码窗）
    recoveryCodes: readRecoveryCodesVault()[kind],
  });
  if (restored) {
    savePassphraseToVault(kind, input.passphrase.trim());
    saveTwoFaToVault(kind, restored.totpSecret);
  }
  return restored;
}

/** 清空钱包数据（演示重置用） */
export function resetMpcWallets() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(WALLET_VERSION_KEY);
  localStorage.removeItem(VERIFICATION_KEY);
  localStorage.removeItem(PASSPHRASE_VAULT_KEY);
  localStorage.removeItem(TWOFA_VAULT_KEY);
  localStorage.removeItem(ADDRESS_VAULT_KEY);
  localStorage.removeItem(RECOVERY_CODES_VAULT_KEY);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { updatedAt: new Date().toISOString() } }));
}

/** 跨页面信号 hook：钱包数据变化时触发重渲染 */
export function useMpcWalletSignal(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const handle = () => setVersion((v) => v + 1);
    window.addEventListener(EVENT, handle);
    window.addEventListener('storage', handle);
    return () => {
      window.removeEventListener(EVENT, handle);
      window.removeEventListener('storage', handle);
    };
  }, []);
  return version;
}
