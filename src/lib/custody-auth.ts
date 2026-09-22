'use client';

/**
 * RWA 代币托管钱包系统 · 登录会话（演示层，V8.0）
 * 单一托管方角色（区别于 SCF 的业务/财务双岗分权）；演示直进（未登录）兼容既有演示链路。
 */

const SESSION_KEY = 'custodySystemSession';

export interface CustodySessionInfo {
  /** 是否已通过登录页登录（false = 演示直进） */
  loggedIn: boolean;
  label: string;
}

export function getCustodySessionInfo(): CustodySessionInfo {
  if (typeof window === 'undefined') return { loggedIn: false, label: '演示直进' };
  const loggedIn = sessionStorage.getItem(SESSION_KEY) === '1';
  return { loggedIn, label: loggedIn ? '托管运营专员' : '演示直进' };
}

/** 设置登录会话（登录页调用） */
export function setCustodyLogin() {
  sessionStorage.setItem(SESSION_KEY, '1');
}

/** 清除登录会话（退出登录） */
export function clearCustodyLogin() {
  sessionStorage.removeItem(SESSION_KEY);
}

/** 演示账户凭证（localStorage 存储可被修改密码覆盖；默认值与 SCF 同形态） */
const ACCOUNT_KEY = 'custodySystemAccount';

export interface CustodyAccount {
  username: string;
  password: string;
}

export const CUSTODY_DEFAULT_ACCOUNT: CustodyAccount = {
  username: 'custody@rwa-custody.io',
  password: 'Custody@2026',
};

export function getCustodyAccount(): CustodyAccount {
  if (typeof window === 'undefined') return CUSTODY_DEFAULT_ACCOUNT;
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    return raw ? { ...CUSTODY_DEFAULT_ACCOUNT, ...(JSON.parse(raw) as Partial<CustodyAccount>) } : CUSTODY_DEFAULT_ACCOUNT;
  } catch {
    return CUSTODY_DEFAULT_ACCOUNT;
  }
}

export function setCustodyAccount(account: CustodyAccount) {
  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
}
