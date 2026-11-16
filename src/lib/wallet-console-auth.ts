'use client';

/**
 * Starrysea 钱包后台 · 登录会话（演示层，V9.23）
 * 单一角色（钱包后台运营员），无注册入口——账号由平台内部开通。
 * 演示直进（未登录）兼容：/wallet 页面本身无登录门槛，本页仅做演示身份登录，不强制路由守卫。
 */

const SESSION_KEY = 'starryseaWalletConsoleSession';

export interface WalletConsoleSessionInfo {
  /** 是否已通过登录页登录（false = 演示直进） */
  loggedIn: boolean;
  label: string;
}

export function getWalletConsoleSessionInfo(): WalletConsoleSessionInfo {
  if (typeof window === 'undefined') return { loggedIn: false, label: '演示直进' };
  const loggedIn = sessionStorage.getItem(SESSION_KEY) === '1';
  return { loggedIn, label: loggedIn ? '钱包后台运营员' : '演示直进' };
}

/** 设置登录会话（登录页调用） */
export function setWalletConsoleLogin() {
  sessionStorage.setItem(SESSION_KEY, '1');
}

/** 清除登录会话（退出登录） */
export function clearWalletConsoleLogin() {
  sessionStorage.removeItem(SESSION_KEY);
}

/** 演示账户凭证（localStorage 存储，与托管 / 金融机构后台同形态） */
const ACCOUNT_KEY = 'starryseaWalletConsoleAccount';

export interface WalletConsoleAccount {
  username: string;
  password: string;
}

export const WALLET_CONSOLE_DEFAULT_ACCOUNT: WalletConsoleAccount = {
  username: 'wallet@starrysea.io',
  password: 'Wallet@2026',
};

export function getWalletConsoleAccount(): WalletConsoleAccount {
  if (typeof window === 'undefined') return WALLET_CONSOLE_DEFAULT_ACCOUNT;
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    return raw
      ? { ...WALLET_CONSOLE_DEFAULT_ACCOUNT, ...(JSON.parse(raw) as Partial<WalletConsoleAccount>) }
      : WALLET_CONSOLE_DEFAULT_ACCOUNT;
  } catch {
    return WALLET_CONSOLE_DEFAULT_ACCOUNT;
  }
}

export function setWalletConsoleAccount(account: WalletConsoleAccount) {
  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
}
