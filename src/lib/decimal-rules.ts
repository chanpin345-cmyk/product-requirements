'use client';

/**
 * 产品全局小数位规则（V9.127）
 * - 仓单代币（数字凭证数量）小数位：10 位
 * - USDC（金额）小数位：4 位
 * - 截断规则：超上限位数时不做四舍五入，只入不舍（ceil 进位到上限）；
 *   展示从倒数第 1 位开始，是 0 就截断（尾随 0 全部截去，整数不带小数点）。
 */

/** 仓单代币（数字凭证数量）小数位 */
export const RECEIPT_TOKEN_DECIMALS = 10;

/** USDC（金额）小数位 */
export const USDC_DECIMALS = 4;

/**
 * 只入不舍截到指定小数位（ceil 进位、不四舍五入）。
 * 先用 toPrecision(12) 消除浮点乘法误差（如 0.1×10000=1000.0000000000001 会被误进位成 1001）。
 */
export function ceilTo(value: number, decimals: number): number {
  if (!Number.isFinite(value)) return value;
  const factor = 10 ** decimals;
  const corrected = Number((value * factor).toPrecision(12));
  return Math.ceil(corrected) / factor;
}

/** 仓单代币数量按产品规则截位（10 位上限 · 只入不舍） */
export function ceilTokenAmount(amount: number): number {
  return ceilTo(amount, RECEIPT_TOKEN_DECIMALS);
}

/** USDC 金额按产品规则截位（4 位上限 · 只入不舍） */
export function ceilUsdcAmount(value: number): number {
  return ceilTo(value, USDC_DECIMALS);
}

/**
 * USDC 金额展示（4 位上限 · 只入不舍进位 · 千分位 · 尾随 0 截去）。
 * 值已 ceil 到 4 位以内，toLocaleString(maximumFractionDigits: 4) 不会再舍入、
 * 自动截去尾随 0（从倒数第 1 位开始遇 0 即截），整数不带小数点。
 */
export function formatUsdcAmount(value: number): string {
  const v = ceilUsdcAmount(value);
  return v.toLocaleString('zh-CN', { maximumFractionDigits: USDC_DECIMALS });
}

/**
 * 仓单代币数量展示（10 位上限 · 只入不舍进位 · 尾随 0 截去）。
 * toLocaleString 对极小数（1e-7 级）会转科学计数法，10 位精度必须用字符串截断。
 */
export function formatTokenAmountPrecise(amount: number): string {
  const v = ceilTo(amount, RECEIPT_TOKEN_DECIMALS);
  let s = v.toFixed(RECEIPT_TOKEN_DECIMALS);
  // 从倒数第 1 位开始，是 0 就截断（尾随 0 全部截去）
  while (s.includes('.') && (s.endsWith('0') || s.endsWith('.'))) {
    s = s.slice(0, -1);
  }
  return s === '' || s === '-' ? '0' : s;
}
