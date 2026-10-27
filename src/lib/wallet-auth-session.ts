'use client';

import { useEffect, useState } from 'react';
import { isWalletActivated, validateWalletVerificationCode, type WalletAccountKind } from '@/lib/mpc-wallet';

/**
 * 钱包登录会话（V9.60，演示层）
 * 三账户（merchant / huiyin / starrysea）按 kind 隔离，sessionStorage 存 tab 级会话。
 * 语义：登录 = 身份确认（绑定邮箱验证码）；操作凭据（邮箱码 + 身份验证器动态码）= 交易确认，
 * 两层独立——登录会话有效期内执行放款 / 还款 / 转账仍需完整凭据（V9.39 口径不变，数据层零改动）。
 * 与 SCF 岗位登录（scfHuiyinRole）/ 商户门户联合登录 / 钱包后台运营员登录（wallet-console-auth）完全独立。
 * sessionStorage 天然 tab 级（关 tab 即失效），不登记演示重置清单（非持久数据）；
 * isWalletLoggedIn 附加 isWalletActivated 兜底——演示重置清掉钱包后残留会话自动判未登录（防幽灵会话）。
 */

const WALLET_LOGIN_EVENT = 'starrysea-mpc-wallet-login-changed';

/** 会话有效期：30 分钟 */
export const WALLET_LOGIN_SESSION_MS = 30 * 60 * 1000;

function sessionKey(kind: WalletAccountKind): string {
  return `starrysea_mpc_wallet_login_${kind}`;
}

export interface WalletLoginSessionInfo {
  loggedIn: boolean;
  /** 登录时刻 ISO */
  loginAt: string;
  /** 过期时刻 ISO */
  expiresAt: string;
  /** 剩余毫秒 */
  remainingMs: number;
}

function readSession(kind: WalletAccountKind): { loginAt: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(sessionKey(kind));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { loginAt?: string };
    if (!parsed?.loginAt) {
      sessionStorage.removeItem(sessionKey(kind));
      return null;
    }
    return { loginAt: parsed.loginAt };
  } catch {
    sessionStorage.removeItem(sessionKey(kind));
    return null;
  }
}

function clearSession(kind: WalletAccountKind) {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(sessionKey(kind));
}

function dispatchChanged() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(WALLET_LOGIN_EVENT, { detail: { updatedAt: new Date().toISOString() } }));
}

/**
 * 钱包是否处于登录会话内：sessionStorage 有记录、30 分钟内、且钱包仍处于激活态。
 * 超时 / 存档损坏 / 钱包未激活（含演示重置后）→ 清除 key 并返回 false。
 */
export function isWalletLoggedIn(kind: WalletAccountKind): boolean {
  return getWalletLoginInfo(kind) !== null;
}

/** 读取会话详情（未登录返回 null；判定口径：记录存在 + 未超时 + 钱包激活态） */
export function getWalletLoginInfo(kind: WalletAccountKind): WalletLoginSessionInfo | null {
  if (typeof window === 'undefined') return null;
  if (!isWalletActivated(kind)) {
    clearSession(kind);
    return null;
  }
  const session = readSession(kind);
  if (!session) return null;
  const loginMs = new Date(session.loginAt).getTime();
  if (Number.isNaN(loginMs) || Date.now() - loginMs > WALLET_LOGIN_SESSION_MS) {
    clearSession(kind);
    dispatchChanged();
    return null;
  }
  return {
    loggedIn: true,
    loginAt: session.loginAt,
    expiresAt: new Date(loginMs + WALLET_LOGIN_SESSION_MS).toISOString(),
    remainingMs: WALLET_LOGIN_SESSION_MS - (Date.now() - loginMs),
  };
}

/**
 * 邮箱验证码登录钱包：复用 mpc-wallet 的 validateWalletVerificationCode（只读校验，
 * 10 分钟有效、演示环境页面回显，无锁定计次）。成功写会话并广播登录事件。
 */
export function loginWalletWithEmailCode(
  kind: WalletAccountKind,
  email: string,
  code: string,
): { success: boolean; message?: string } {
  if (typeof window === 'undefined') return { success: false, message: '环境异常，请刷新页面' };
  if (!isWalletActivated(kind)) return { success: false, message: '钱包未激活，请先激活钱包' };
  const check = validateWalletVerificationCode(kind, email, code);
  if (!check.valid) return { success: false, message: check.message };
  sessionStorage.setItem(sessionKey(kind), JSON.stringify({ loginAt: new Date().toISOString() }));
  dispatchChanged();
  return { success: true };
}

/** 退出钱包登录（清除该 kind 会话 + 广播事件；幂等） */
export function logoutWallet(kind: WalletAccountKind): void {
  clearSession(kind);
  dispatchChanged();
}

/** 跨组件信号 hook：登录 / 退出 / 过期清除时触发重渲染（sessionStorage 本就 tab 级，无需 storage 跨 tab 监听） */
export function useWalletLoginSignal(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const handle = () => setVersion((v) => v + 1);
    window.addEventListener(WALLET_LOGIN_EVENT, handle);
    return () => {
      window.removeEventListener(WALLET_LOGIN_EVENT, handle);
    };
  }, []);
  return version;
}
