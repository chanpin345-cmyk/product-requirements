'use client';

/**
 * 平台管理后台 · 轻量登录会话（V9.132，仿 wms-auth.ts 模式）
 * 纯账号密码 + sessionStorage 会话；与 auth-context 的 adminLogin（2FA 链路）相互独立。
 */

const SESSION_KEY = 'adminPlatformSession';
const OPERATOR_KEY = 'adminPlatformOperator';

export interface AdminSessionInfo {
  loggedIn: boolean;
  label: string;
}

export function getAdminSessionInfo(): AdminSessionInfo {
  if (typeof window === 'undefined') return { loggedIn: false, label: '演示直进' };
  const loggedIn = window.sessionStorage.getItem(SESSION_KEY) === '1';
  return { loggedIn, label: loggedIn ? '平台管理员' : '演示直进' };
}

/** 登录成功调用：写会话 + 存操作人邮箱（白名单操作 addedBy 留痕） */
export function setAdminLogin(operatorEmail?: string): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(SESSION_KEY, '1');
  if (operatorEmail) window.localStorage.setItem(OPERATOR_KEY, operatorEmail);
}

export function clearAdminLogin(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(SESSION_KEY);
}

/** 白名单操作留痕用：当前操作人邮箱（未登录演示直进时为 null） */
export function getAdminOperatorEmail(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(OPERATOR_KEY);
}

export interface AdminAccount {
  username: string;
  password: string;
}

/** 演示账户（与 auth-context getSeedAdmins 首个种子一致，保持演示凭证口径统一） */
export const ADMIN_DEFAULT_ACCOUNT: AdminAccount = { username: 'admin@rwa-platform.com', password: 'Admin123!@#' };

/** localStorage 覆盖 + 默认回落（仿 getWmsAccount） */
export function getAdminAccount(): AdminAccount {
  if (typeof window === 'undefined') return ADMIN_DEFAULT_ACCOUNT;
  try {
    const raw = window.localStorage.getItem('adminPlatformAccount');
    if (!raw) return ADMIN_DEFAULT_ACCOUNT;
    const parsed = JSON.parse(raw) as Partial<AdminAccount>;
    return { username: parsed.username ?? ADMIN_DEFAULT_ACCOUNT.username, password: parsed.password ?? ADMIN_DEFAULT_ACCOUNT.password };
  } catch {
    return ADMIN_DEFAULT_ACCOUNT;
  }
}
