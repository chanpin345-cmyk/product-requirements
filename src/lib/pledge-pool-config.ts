'use client';

import { useEffect, useState } from 'react';

/**
 * 金融机构质押池配置层
 * SCF 后台（/scf/pledge-pool）可查看/配置/调整；发行方门户质押页实时读取。
 * 质押率不自动计算——由资方线下磋商人工审核定价，此处为池级默认参数。
 */

export interface PledgePoolConfig {
  /** 质押率（%·默认沿用线下磋商核定值） */
  pledgeRate: number;
  /** 年化利率（%） */
  annualRate: number;
  /** 质押期限（天·180 天届满未赎回 → 货权/数字凭证归金融机构） */
  termDays: number;
  /** 审批时限（T+N 天） */
  approvalSlaDays: number;
  /** USD 等值 单仓单放款上限（USD 等值 计价） */
  hkdapCap: number;
  /** 宽限期（天） */
  graceDays: number;
  /** 金融机构质押池 · 仓单数字化凭证接收地址（接收商户质押转入的 仓单数字化凭证托管） */
  rwaReceiveAddress: string;
  /** 金融机构质押池 · USD 等值接收地址（接收商户解质押还款的本息 USD 等值） */
  hkdapReceiveAddress: string;
  /** 金融机构质押池 · 逾期仓单（仓单数字化凭证）接收地址（到期未赎回处置后，被质押数字凭证归金融机构时转移至此） */
  overdueReceiveAddress: string;
  /** 配置更新说明 */
  lastUpdatedBy: string;
  lastUpdatedAt: string;
}

export interface PledgePoolConfigChangeLog {
  id: string;
  field: string;
  fieldLabel: string;
  fromValue: string;
  toValue: string;
  changedAt: string;
  changedBy: string;
  reason: string;
}

const CONFIG_KEY = 'starrysea_pledge_pool_config';
const CHANGELOG_KEY = 'starrysea_pledge_pool_changelog';
const CONFIG_EVENT = 'starrysea-pledge-pool-config-changed';

/* ============ 数字化凭证托管钱包系统（V8.0） ============ */

/** 数字化凭证托管钱包系统（文案全称）：三类托管地址的统一管理者，链上转账/销毁动作的唯一执行方 */
export const CUSTODY_SYSTEM_NAME = '数字化凭证托管钱包系统';
/** 托管系统落库/展示标识（transferSignerWallet 等执行方字段写入值） */
export const CUSTODY_SYSTEM_OPERATOR = 'RWA 托管系统';
/** 商家共用地址（A）：所有商家创建自己仓单的 仓单数字化凭证统一创建进入的共用托管地址（托管系统预置） */
export const MERCHANT_SHARED_ADDRESS = '0x9Wx4A7c2E8bD51F3a6C09e42B7d85A1c6F3b2E9d4';
/** 商家共用地址（A）读取入口 */
export function getMerchantSharedAddress(): string {
  return MERCHANT_SHARED_ADDRESS;
}
/** 质押池 仓单数字化凭证接收地址（B）——托管系统分配的预置演示值 */
export const POOL_RWA_RECEIVE_ADDRESS = '0x9B4dE7b1C6f2A8d3E5b0F7c9A2e4D6b8F1a3C5e7';
/** 逾期仓单（仓单数字化凭证）接收地址（C）——托管系统分配的预置演示值 */
export const POOL_OVERDUE_RECEIVE_ADDRESS = '0x9A4dE7b1C6f2A8d3E5b0F7c9A2e4D6b8F1a3C5e7';

/** 池配置数据版本（V8.0：B/C 地址改托管系统分配预置值，低于 2 的旧存档自动清除重建——防空串覆盖预置值） */
const CONFIG_VERSION = 2;
const CONFIG_VERSION_KEY = 'starrysea_pledge_pool_config_version';

const DEFAULT_CONFIG: PledgePoolConfig = {
  pledgeRate: 70,
  annualRate: 8.5,
  termDays: 90,
  approvalSlaDays: 1,
  hkdapCap: 500000,
  graceDays: 7,
  // B/C 地址由 数字化凭证托管钱包系统统一分配并管理（只读展示）；USD 等值 地址由财务管理员手输配置
  rwaReceiveAddress: POOL_RWA_RECEIVE_ADDRESS,
  hkdapReceiveAddress: '',
  overdueReceiveAddress: POOL_OVERDUE_RECEIVE_ADDRESS,
  lastUpdatedBy: '金融机构供应链金融部',
  lastUpdatedAt: '2026-08-20T10:00:00Z',
};

const FIELD_LABELS: Record<keyof Omit<PledgePoolConfig, 'lastUpdatedBy' | 'lastUpdatedAt'>, string> = {
  pledgeRate: '质押率',
  annualRate: '年化利率',
  termDays: '质押期限',
  approvalSlaDays: '审批时限',
  hkdapCap: 'USD 等值 放款上限',
  graceDays: '宽限期',
  rwaReceiveAddress: '仓单数字化凭证接收地址（质押池托管）',
  hkdapReceiveAddress: 'USD 等值接收地址（还款收款）',
  overdueReceiveAddress: '逾期仓单（仓单数字化凭证）接收地址',
};

function nowIso() {
  return new Date().toISOString();
}

export function getPledgePoolConfig(): PledgePoolConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG;
  // 配置版本迁移（V8.0）：低于 v2 的旧存档含空地址（V7.2 默认未配置），清除重建使 B/C 预置值生效
  const storedVersion = Number(localStorage.getItem(CONFIG_VERSION_KEY) || '0');
  if (storedVersion < CONFIG_VERSION) {
    localStorage.removeItem(CONFIG_KEY);
    localStorage.removeItem(CHANGELOG_KEY);
    localStorage.setItem(CONFIG_VERSION_KEY, String(CONFIG_VERSION));
    return DEFAULT_CONFIG;
  }
  const stored = localStorage.getItem(CONFIG_KEY);
  if (!stored) return DEFAULT_CONFIG;
  try {
    return { ...DEFAULT_CONFIG, ...(JSON.parse(stored) as Partial<PledgePoolConfig>) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function getFieldLabel(field: keyof typeof FIELD_LABELS): string {
  return FIELD_LABELS[field];
}

export function updatePledgePoolConfig(
  patch: Partial<Omit<PledgePoolConfig, 'lastUpdatedBy' | 'lastUpdatedAt'>>,
  operator = '金融机构供应链金融部',
  reason = '',
) {
  if (typeof window === 'undefined') return;
  const current = getPledgePoolConfig();
  const next: PledgePoolConfig = { ...current, ...patch, lastUpdatedBy: operator, lastUpdatedAt: nowIso() };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(next));

  // 变更留痕
  const logs = getPledgePoolChangeLogs();
  const changes: PledgePoolConfigChangeLog[] = (Object.keys(patch) as (keyof typeof FIELD_LABELS)[])
    .filter((field) => patch[field] !== undefined && current[field] !== patch[field])
    .map((field) => ({
      id: `ppc_${Date.now()}_${field}`,
      field,
      fieldLabel: FIELD_LABELS[field],
      fromValue: String(current[field]),
      toValue: String(patch[field]),
      changedAt: nowIso(),
      changedBy: operator,
      reason,
    }));
  if (changes.length > 0) {
    localStorage.setItem(CHANGELOG_KEY, JSON.stringify([...changes, ...logs].slice(0, 50)));
  }

  window.dispatchEvent(new CustomEvent(CONFIG_EVENT, { detail: { updatedAt: nowIso() } }));
  return next;
}

export function getPledgePoolChangeLogs(): PledgePoolConfigChangeLog[] {
  if (typeof window === 'undefined') return [];
  const stored = localStorage.getItem(CHANGELOG_KEY);
  if (!stored) return [];
  try {
    return JSON.parse(stored) as PledgePoolConfigChangeLog[];
  } catch {
    return [];
  }
}

export function resetPledgePoolConfig() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(CONFIG_KEY);
  localStorage.removeItem(CHANGELOG_KEY);
  window.dispatchEvent(new CustomEvent(CONFIG_EVENT, { detail: { updatedAt: nowIso() } }));
}

/** 配置变更信号 hook（发行方质押页 / SCF 后台实时联动） */
export function usePledgePoolConfigSignal() {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const handleSignal = () => setVersion((prev) => prev + 1);
    window.addEventListener(CONFIG_EVENT, handleSignal);
    window.addEventListener('storage', handleSignal);
    return () => {
      window.removeEventListener(CONFIG_EVENT, handleSignal);
      window.removeEventListener('storage', handleSignal);
    };
  }, []);
  return version;
}
