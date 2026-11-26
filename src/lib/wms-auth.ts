'use client';

/**
 * 金融机构南通仓 · 保税仓管理系统（WMS）· 登录会话（演示层，V9.29）
 * 单一保税仓管理员角色：质押锁仓指令接收与锁仓凭证上传 / 解押释放指令接收与解锁仓凭证上传。
 * 演示直进（未登录）兼容既有演示链路（镜像 custody-auth.ts 模式）。
 */

const SESSION_KEY = 'wmsWarehouseSession';

export interface WmsSessionInfo {
  /** 是否已通过登录页登录（false = 演示直进） */
  loggedIn: boolean;
  label: string;
}

export function getWmsSessionInfo(): WmsSessionInfo {
  if (typeof window === 'undefined') return { loggedIn: false, label: '演示直进' };
  const loggedIn = sessionStorage.getItem(SESSION_KEY) === '1';
  return { loggedIn, label: loggedIn ? '保税仓管理员' : '演示直进' };
}

/** 设置登录会话（登录页调用） */
export function setWmsLogin() {
  sessionStorage.setItem(SESSION_KEY, '1');
}

/** 清除登录会话（退出登录） */
export function clearWmsLogin() {
  sessionStorage.removeItem(SESSION_KEY);
}

/** 演示账户凭证（localStorage 存储可被修改密码覆盖；默认值与托管/SCF 同形态） */
const ACCOUNT_KEY = 'wmsWarehouseAccount';

export interface WmsAccount {
  username: string;
  password: string;
}

export const WMS_DEFAULT_ACCOUNT: WmsAccount = {
  username: 'wms@huiyin-warehouse.com',
  password: 'Wms@2026',
};

export function getWmsAccount(): WmsAccount {
  if (typeof window === 'undefined') return WMS_DEFAULT_ACCOUNT;
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    return raw ? { ...WMS_DEFAULT_ACCOUNT, ...(JSON.parse(raw) as Partial<WmsAccount>) } : WMS_DEFAULT_ACCOUNT;
  } catch {
    return WMS_DEFAULT_ACCOUNT;
  }
}

export function setWmsAccount(account: WmsAccount) {
  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
}
