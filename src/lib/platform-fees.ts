'use client';

/**
 * 平台收费体系（V9.112）
 *
 * 两笔名目铁律：钱包转账 = 真实链上 gas 费 + 平台服务费——严禁把服务费叫 gas 费（链上可查，有法律风险）。
 *
 * 费率与封顶（写入付费协议）：
 * - 商户（小 B）转账服务费 0.2%（千二）：按「融资款优先」计收——即融资放款到账金额部分的转出按千二收服务费，
 *   累计服务费封顶 = 累计融资放款总额 × 0.2%（超出融资额度的转出部分只收真实 gas 费，不再收服务费）
 * - 金融机构（大 B）放款服务费 0.3%（千三）：放款时金融机构额外支付（不动放款本金，商户实收=核定金额）
 * - 合计：商户千二 + 金融机构千三 = 千五
 * - 账户管理费（纯钱包用户兜底）：100 USDC/年——账户年度周期最后一天仍有余额时，在该用户下次转账时扣收；
 *   有融资（存在质押放款记录）则当年免收（类信用卡免年费）
 *
 * 协议签署留痕：localStorage `starrysea_platform_fee_agreements`（商户在创建钱包/联合登录时勾选签署，
 * 金融机构在注册时签署一次永久有效；严禁默认勾选）。
 */

import { getMpcWalletAccount } from '@/lib/mpc-wallet';
import { ceilTo, USDC_DECIMALS } from './decimal-rules';

/** 商户转账服务费率：千二（0.2%） */
export const MERCHANT_SERVICE_FEE_RATE = 0.002;
/** 金融机构放款服务费率：千三（0.3%） */
export const HUIYIN_LOAN_FEE_RATE = 0.003;
/** 账户管理费（USDC/年）：纯钱包用户兜底 */
export const ACCOUNT_MANAGEMENT_FEE_YEARLY = 100;
/** 服务费计价币种 */
export const FEE_SYMBOL = 'USDC';
/** 协议版本（协议内容变更时 +1，旧签署不自动失效但重新登录时提示重阅） */
export const FEE_AGREEMENT_VERSION = '1.0';

const AGREEMENTS_KEY = 'starrysea_platform_fee_agreements';
const AGREEMENTS_EVENT = 'starrysea-platform-fee-agreements-changed';

/** 付费协议签署留痕 */
export interface PlatformFeeAgreement {
  /** 签署主体：merchant=商户（创建钱包/联合登录时） / huiyin=金融机构（注册时，一次永久有效） */
  party: 'merchant' | 'huiyin';
  /** 签署人标识（邮箱 / 操作者） */
  signedBy: string;
  signedAt: string;
  agreementVersion: string;
  /** 签署入口：wallet_activation=创建钱包 / joint_login=联合登录 / scf_register=金融机构注册 */
  source: 'wallet_activation' | 'joint_login' | 'scf_register';
}

function readAgreements(): PlatformFeeAgreement[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(AGREEMENTS_KEY);
    return raw ? (JSON.parse(raw) as PlatformFeeAgreement[]) : [];
  } catch {
    return [];
  }
}

function writeAgreements(list: PlatformFeeAgreement[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(AGREEMENTS_KEY, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent(AGREEMENTS_EVENT));
}

/** 是否已签署付费协议（party 维度；merchant 可按签署入口放行） */
export function hasFeeAgreement(party: 'merchant' | 'huiyin'): boolean {
  return readAgreements().some((a) => a.party === party && a.agreementVersion === FEE_AGREEMENT_VERSION);
}

/** 签署付费协议（勾选=签字，法律效力；调用方须保证 checkbox 主动勾选，严禁默认勾选） */
export function signFeeAgreement(input: { party: 'merchant' | 'huiyin'; signedBy: string; source: PlatformFeeAgreement['source'] }): PlatformFeeAgreement | null {
  if (!input.signedBy?.trim()) return null;
  if (hasFeeAgreement(input.party)) return readAgreements().find((a) => a.party === input.party) ?? null;
  const record: PlatformFeeAgreement = {
    party: input.party,
    signedBy: input.signedBy.trim(),
    signedAt: new Date().toISOString(),
    agreementVersion: FEE_AGREEMENT_VERSION,
    source: input.source,
  };
  writeAgreements([...readAgreements(), record]);
  return record;
}

/* ============ 商户转账服务费（融资款优先扣千二 · 封顶=融资总额×0.2%） ============ */

/** 服务费余量：累计融资封顶额度 − 已收服务费（>0 时对融资部分的转出计千二；用尽后只收 gas） */
export interface MerchantFeeQuota {
  /** 累计融资放款总额（USDC，从 merchant 钱包转入记录「质押放款」聚合） */
  financedTotal: number;
  /** 服务费封顶额度 = financedTotal × 0.2% */
  feeCap: number;
  /** 已收商户服务费累计（USDC） */
  feeChargedTotal: number;
  /** 剩余可计服务费额度（max(0, feeCap − charged)） */
  remaining: number;
}

/** 商户融资服务费余量（从 merchant 钱包转账记录聚合；putting 演示口径：note 含「质押放款」的 in 记录即融资到账） */
export function getMerchantFeeQuota(): MerchantFeeQuota {
  const account = getMpcWalletAccount('merchant');
  const records = account?.transfers ?? [];
  const financedTotal = records
    .filter((r) => r.direction === 'in' && (r.note ?? '').includes('质押放款'))
    .reduce((sum, r) => sum + r.amount, 0);
  const feeChargedTotal = records
    .filter((r) => r.direction === 'out' && (r.note ?? '').includes('平台服务费'))
    .reduce((sum, r) => sum + r.amount, 0);
  const feeCap = round2(financedTotal * MERCHANT_SERVICE_FEE_RATE);
  return { financedTotal, feeCap, feeChargedTotal, remaining: Math.max(0, round2(feeCap - feeChargedTotal)) };
}

/**
 * 计算一笔转账的服务费（融资款优先扣千二）：
 * 服务费基数 = min(转账金额, 剩余可计额度 ÷ 0.2%)——即先吃融资额度内的千二，吃满封顶后只收 gas。
 */
export function calcMerchantServiceFee(amount: number): { fee: number; financedPortion: number; nonFinancedPortion: number } {
  const quota = getMerchantFeeQuota();
  if (quota.remaining <= 0 || amount <= 0) {
    return { fee: 0, financedPortion: 0, nonFinancedPortion: Math.max(0, amount) };
  }
  // 剩余额度可覆盖的转账金额 = remaining / rate
  const financeCoveredAmount = quota.remaining / MERCHANT_SERVICE_FEE_RATE;
  const financedPortion = Math.min(amount, financeCoveredAmount);
  const fee = round2(financedPortion * MERCHANT_SERVICE_FEE_RATE);
  return { fee, financedPortion: round2(financedPortion), nonFinancedPortion: round2(Math.max(0, amount - financedPortion)) };
}

/** 金融机构放款服务费（千三，金融机构额外支付——不动放款本金） */
export function calcHuiyinLoanFee(loanAmount: number): number {
  return round2(Math.max(0, loanAmount) * HUIYIN_LOAN_FEE_RATE);
}

/**
 * 账户管理费判定（纯钱包用户兜底 · 100 USDC/年）——判定与扣收留痕实现在 mpc-wallet.ts
 * （getAccountManagementFeeDue / walletTransfer chargeAccountFee），本文件导出标准额供协议与展示层引用。
 */

/** 服务费按产品小数位规则只入不舍到 4 位（V9.127），不做四舍五入 */
function round2(n: number): number {
  return ceilTo(n, USDC_DECIMALS);
}
