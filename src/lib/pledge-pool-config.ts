'use client';

import { useEffect, useState } from 'react';

/**
 * 汇银质押池配置层
 * SCF 后台（/scf/pledge-pool）可查看/配置/调整；发行方门户质押页实时读取。
 * 质押率不自动计算——由资方线下磋商人工审核定价，此处为池级默认参数。
 */

export interface PledgePoolConfig {
  /** 质押率（%·默认沿用线下磋商核定值） */
  pledgeRate: number;
  /** 年化利率（%） */
  annualRate: number;
  /** 质押期限（天·180 天届满未赎回 → 货权/代币归汇银） */
  termDays: number;
  /** 审批时限（T+N 天） */
  approvalSlaDays: number;
  /** HKDAP 单仓单放款上限（HKDAP 计价） */
  hkdapCap: number;
  /** 宽限期（天） */
  graceDays: number;
  /** 汇银质押池 · RWA 代币接收地址（接收商户质押转入的 RWA 代币托管） */
  rwaReceiveAddress: string;
  /** 汇银质押池 · HKDAP 接收地址（接收商户解质押还款的本息 HKDAP） */
  hkdapReceiveAddress: string;
  /** 汇银质押池 · 逾期仓单（RWA 代币）接收地址（到期未赎回处置后，被质押代币归汇银时转移至此） */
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

const DEFAULT_CONFIG: PledgePoolConfig = {
  pledgeRate: 70,
  annualRate: 8.5,
  termDays: 180,
  approvalSlaDays: 1,
  hkdapCap: 500000,
  graceDays: 7,
  rwaReceiveAddress: '0x7b6A5fE2C8d93A1b40E6f2D7a95c1B83e0F4a6D9',
  hkdapReceiveAddress: '0x3E8fC9aB4D6E2f1A0B5c7D8e9F0a1B2C3d4E5f6A',
  overdueReceiveAddress: '0x9A4dE7b1C6f2A8d3E5b0F7c9A2e4D6b8F1a3C5e7',
  lastUpdatedBy: '汇银供应链金融部',
  lastUpdatedAt: '2026-08-20T10:00:00Z',
};

const FIELD_LABELS: Record<keyof Omit<PledgePoolConfig, 'lastUpdatedBy' | 'lastUpdatedAt'>, string> = {
  pledgeRate: '质押率',
  annualRate: '年化利率',
  termDays: '质押期限',
  approvalSlaDays: '审批时限',
  hkdapCap: 'HKDAP 放款上限',
  graceDays: '宽限期',
  rwaReceiveAddress: 'RWA 代币接收地址（质押池托管）',
  hkdapReceiveAddress: 'HKDAP 接收地址（还款收款）',
  overdueReceiveAddress: '逾期仓单（RWA 代币）接收地址',
};

function nowIso() {
  return new Date().toISOString();
}

export function getPledgePoolConfig(): PledgePoolConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG;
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
  operator = '汇银供应链金融部',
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
