'use client';

/**
 * 平台管理后台 · 用户管理拉黑数据层（V9.142）
 * 全平台用户（C 端商户 / B 端机构岗位）拉黑：账户保留、操作不了（登录被拒 + 已登录强制踢出）。
 * 与白名单的分工：白名单只拦「注册」；已注册用户的禁用（拉黑）在本层。
 * 存储：localStorage `rwa_admin_banned_users`（单 key { _v, bans }），事件 `rwa-admin-banned-users-changed`。
 */

import { useEffect, useState } from 'react';
import { getMpcWalletAccount } from './mpc-wallet';

const BANS_KEY = 'rwa_admin_banned_users';
const BANS_EVENT = 'rwa-admin-banned-users-changed';
const BANS_VERSION = 1;

export interface BannedUser {
  id: string;
  /** 用户标识（登录邮箱） */
  email: string;
  /** 显示名（钱包户名/账户名） */
  name: string;
  /** 用户端：商户钱包（C 端）/ 金融机构（B 端）/ Starrysea 平台 */
  kind: 'merchant' | 'huiyin' | 'starrysea';
  /** 拉黑原因 */
  reason: string;
  bannedAt: string;
  bannedBy: string;
}

export const BANNED_KIND_LABELS: Record<BannedUser['kind'], string> = {
  merchant: '商户（C 端）',
  huiyin: '金融机构（B 端）',
  starrysea: 'Starrysea 平台',
};

function readStore(): { _v: number; bans: BannedUser[] } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(BANS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { _v: number; bans: BannedUser[] };
    if (!parsed || parsed._v !== BANS_VERSION || !Array.isArray(parsed.bans)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStore(bans: BannedUser[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(BANS_KEY, JSON.stringify({ _v: BANS_VERSION, bans }));
  window.dispatchEvent(new CustomEvent(BANS_EVENT));
  // V9.142：拉黑/解除后广播强制踢出信号（各门户登录会话监听后清登录态）
  window.dispatchEvent(new CustomEvent('rwa-user-force-logout'));
}

/**
 * V9.142：被拉黑用户的登录态强制踢出——按 kind 清 sessionStorage 登录会话
 * （钱包登录 starrysea_mpc_wallet_login_{kind} / SCF 岗位 scfHuiyinSession / 仓库 wmsWarehouseSession）。
 */
export function forceLogoutBannedUser(kind: BannedUser['kind']): void {
  if (typeof window === 'undefined') return;
  if (kind === 'merchant') {
    window.sessionStorage.removeItem('starrysea_mpc_wallet_login_merchant');
  } else if (kind === 'huiyin') {
    window.sessionStorage.removeItem('starrysea_mpc_wallet_login_huiyin');
    window.sessionStorage.removeItem('scfHuiyinSession');
    window.sessionStorage.removeItem('scfHuiyinRole');
  } else if (kind === 'starrysea') {
    window.sessionStorage.removeItem('starrysea_mpc_wallet_login_starrysea');
    window.sessionStorage.removeItem('starryseaWalletConsoleSession');
  }
  window.dispatchEvent(new CustomEvent('rwa-user-force-logout'));
}

export function getBannedUsers(): BannedUser[] {
  const store = readStore();
  return store ? store.bans.slice().sort((a, b) => (b.bannedAt ?? '').localeCompare(a.bannedAt ?? '')) : [];
}

export function isUserBanned(email: string): BannedUser | null {
  const normalized = email.trim().toLowerCase();
  return getBannedUsers().find((b) => b.email === normalized) ?? null;
}

/** 拉黑用户（账户保留、操作不了；已登录强制踢出） */
export function banUser(input: { email: string; kind: BannedUser['kind']; name: string; reason: string; bannedBy?: string }): { ok: true; ban: BannedUser } | { ok: false; message: string } {
  const email = input.email.trim().toLowerCase();
  if (!email) return { ok: false, message: '请填写用户邮箱' };
  if (isUserBanned(email)) return { ok: false, message: '该用户已在黑名单中' };
  const ban: BannedUser = {
    id: `ban_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    email,
    kind: input.kind,
    name: input.name.trim() || email,
    reason: input.reason.trim() || '（未填写原因）',
    bannedAt: new Date().toISOString(),
    bannedBy: input.bannedBy?.trim() || 'admin',
  };
  writeStore([ban, ...getBannedUsers()]);
  forceLogoutBannedUser(input.kind);
  return { ok: true, ban };
}

/** 解除拉黑（账户恢复可登录可操作） */
export function unbanUser(id: string): boolean {
  const bans = getBannedUsers();
  const next = bans.filter((b) => b.id !== id);
  if (next.length === bans.length) return false;
  writeStore(next);
  return true;
}

/** 平台可拉黑的用户清单（从 MPC 钱包账户聚合——已激活钱包的持有者） */
export interface PlatformUserRow {
  email: string;
  name: string;
  kind: BannedUser['kind'];
  /** MPC 地址（未激活为 null） */
  address: string | null;
  banned: boolean;
  banReason?: string;
}

export function getPlatformUsers(): PlatformUserRow[] {
  const kinds: BannedUser['kind'][] = ['merchant', 'huiyin', 'starrysea'];
  const rows: PlatformUserRow[] = [];
  for (const kind of kinds) {
    const account = getMpcWalletAccount(kind);
    if (!account) continue;
    const ban = isUserBanned(account.email);
    rows.push({
      email: account.email,
      name: kind === 'merchant' ? '南通仓商户（无锡德汇贸易有限公司）' : kind === 'huiyin' ? '汇银金融机构' : 'Starrysea 平台',
      kind,
      address: account.mpcAddress,
      banned: Boolean(ban),
      banReason: ban?.reason,
    });
  }
  return rows;
}

/** 跨页联动信号 */
export function useBannedUsersSignal(): number {
  const [signal, setSignal] = useState(0);
  useEffect(() => {
    const bump = () => setSignal((s) => s + 1);
    window.addEventListener(BANS_EVENT, bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener(BANS_EVENT, bump);
      window.removeEventListener('storage', bump);
    };
  }, []);
  return signal;
}
