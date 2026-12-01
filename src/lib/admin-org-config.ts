'use client';

/**
 * 平台管理后台 · 机构配置数据层（V9.140，汇银联合部署清单）
 * 机构分两类：非银金融机构（orgKey 'huiyin'→SCF 门户）与仓库（orgKey 'wms'→WMS 门户）；
 * 配置好机构后可给该机构添加白名单注册表（联动 admin-whitelist，orgType 映射），
 * 并可配置联合部署清单中的端点与密钥——按 dev/test/staging/prod 四环境各一组：
 *   1.1 仓库登录跳转 URL（仓库登录页 web URL，提供方：仓库）
 *   1.3 仓库登录成功后跳转 Starrysea 的回调页面（提供方：Starrysea）
 *   第 3 项 访问密钥（api_key / app_key / app_secret，双方约定）
 *
 * 存储：localStorage `rwa_admin_org_configs`（单 key { _v, orgs }），事件 `rwa-admin-org-configs-changed`。
 */

import { useEffect, useState } from 'react';
import { addWhitelistEntry } from './admin-whitelist';

const ORG_CONFIGS_KEY = 'rwa_admin_org_configs';
const ORG_CONFIGS_EVENT = 'rwa-admin-org-configs-changed';
const ORG_CONFIGS_VERSION = 1;

export type AdminOrgType = 'non_bank_fi' | 'warehouse';
export type DeployEnv = 'dev' | 'test' | 'staging' | 'prod';

export const ADMIN_ORG_TYPE_LABELS: Record<AdminOrgType, string> = {
  non_bank_fi: '非银金融机构',
  warehouse: '仓库',
};

export const DEPLOY_ENV_LABELS: Record<DeployEnv, string> = {
  dev: '开发环境 (dev)',
  test: '测试环境 (test)',
  staging: '预生产环境 (staging)',
  prod: '生产环境 (prod)',
};

/** 机构类型 → 白名单 orgType 映射（机构下建白名单条目用） */
export function orgTypeToWhitelistOrgType(t: AdminOrgType): 'operation_org' | 'bonded_warehouse' {
  return t === 'non_bank_fi' ? 'operation_org' : 'bonded_warehouse';
}

/** 机构类型 → 白名单旧 org key（注册账户体系） */
export function orgTypeToLegacyOrgKey(t: AdminOrgType): 'huiyin' | 'wms' {
  return t === 'non_bank_fi' ? 'huiyin' : 'wms';
}

/** 单环境角色端点配置（清单 1.1 / 1.3——各角色自配；密钥为机构对共用，见 OrgPairSecrets） */
export interface OrgEnvConfig {
  /** 1.1 仓库登录跳转 URL（仓库方提供；仅仓库角色配置——非银机构角色无此项） */
  warehouseLoginUrl?: string;
  /** 1.3 仓库登录成功后跳转 Starrysea 的回调页面（Starrysea 提供） */
  callbackPageUrl: string;
}

export const EMPTY_ENV_CONFIG: OrgEnvConfig = {
  warehouseLoginUrl: '',
  callbackPageUrl: '',
};

/** 第 3 项 访问密钥（机构对共用——配一次，两个角色共享；按四环境配置） */
export interface OrgPairSecrets {
  apiKey: string;
  appKey: string;
  appSecret: string;
}

export const EMPTY_SECRETS: OrgPairSecrets = { apiKey: '', appKey: '', appSecret: '' };

export interface AdminOrgConfig {
  id: string;
  name: string;
  orgType: AdminOrgType;
  /** 配对机构 id（同一合作主体的另一角色；单建机构为 undefined） */
  pairedOrgId?: string;
  /** 四环境角色端点（1.1/1.3 各自配置） */
  envs: Record<DeployEnv, OrgEnvConfig>;
  /** 备注 */
  note: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export const DEPLOY_ENVS: DeployEnv[] = ['dev', 'test', 'staging', 'prod'];

function emptyEnvs(): Record<DeployEnv, OrgEnvConfig> {
  return { dev: { ...EMPTY_ENV_CONFIG }, test: { ...EMPTY_ENV_CONFIG }, staging: { ...EMPTY_ENV_CONFIG }, prod: { ...EMPTY_ENV_CONFIG } };
}

interface OrgStore {
  _v: number;
  orgs: AdminOrgConfig[];
}

function readStore(): OrgStore | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ORG_CONFIGS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OrgStore;
    if (!parsed || parsed._v !== ORG_CONFIGS_VERSION || !Array.isArray(parsed.orgs)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStore(orgs: AdminOrgConfig[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ORG_CONFIGS_KEY, JSON.stringify({ _v: ORG_CONFIGS_VERSION, orgs }));
  window.dispatchEvent(new CustomEvent(ORG_CONFIGS_EVENT));
}

/** 机构配置列表（key 缺失/损坏时播种默认两家：汇银金融（非银）/ 南通仓（仓库）） */
export function getAdminOrgConfigs(): AdminOrgConfig[] {
  const store = readStore();
  if (store) return store.orgs;
  const now = new Date().toISOString();
  const seeds: AdminOrgConfig[] = [
    { id: 'org_seed_huiyin', name: '汇银金融', orgType: 'non_bank_fi', pairedOrgId: 'org_seed_warehouse', envs: emptyEnvs(), note: '非银金融机构 · SCF 门户合作方（与金融机构南通仓配对）', createdAt: now, createdBy: 'system', updatedAt: now },
    { id: 'org_seed_warehouse', name: '金融机构南通仓', orgType: 'warehouse', pairedOrgId: 'org_seed_huiyin', envs: emptyEnvs(), note: '保税仓 · WMS 门户合作方（与汇银金融配对）', createdAt: now, createdBy: 'system', updatedAt: now },
  ];
  writeStore(seeds);
  return seeds;
}

/** 访问密钥共用存储 key（清单第 3 项——机构对共用，配一次两个角色共享） */
const SECRETS_KEY = 'rwa_admin_org_secrets';

function readSecrets(): Record<DeployEnv, OrgPairSecrets> {
  if (typeof window === 'undefined') return { dev: { ...EMPTY_SECRETS }, test: { ...EMPTY_SECRETS }, staging: { ...EMPTY_SECRETS }, prod: { ...EMPTY_SECRETS } };
  try {
    const raw = window.localStorage.getItem(SECRETS_KEY);
    if (!raw) return { dev: { ...EMPTY_SECRETS }, test: { ...EMPTY_SECRETS }, staging: { ...EMPTY_SECRETS }, prod: { ...EMPTY_SECRETS } };
    const parsed = JSON.parse(raw) as Record<DeployEnv, OrgPairSecrets>;
    return { dev: parsed.dev ?? { ...EMPTY_SECRETS }, test: parsed.test ?? { ...EMPTY_SECRETS }, staging: parsed.staging ?? { ...EMPTY_SECRETS }, prod: parsed.prod ?? { ...EMPTY_SECRETS } };
  } catch {
    return { dev: { ...EMPTY_SECRETS }, test: { ...EMPTY_SECRETS }, staging: { ...EMPTY_SECRETS }, prod: { ...EMPTY_SECRETS } };
  }
}

export function getOrgPairSecrets(): Record<DeployEnv, OrgPairSecrets> {
  return readSecrets();
}

/** 保存访问密钥（共用——两角色共享；落库 + 广播） */
export function saveOrgPairSecrets(env: DeployEnv, secrets: OrgPairSecrets): void {
  if (typeof window === 'undefined') return;
  const all = readSecrets();
  all[env] = { ...secrets };
  window.localStorage.setItem(SECRETS_KEY, JSON.stringify(all));
  window.dispatchEvent(new CustomEvent(ORG_CONFIGS_EVENT));
}

export function getAdminOrgConfigById(id: string): AdminOrgConfig | null {
  return getAdminOrgConfigs().find((o) => o.id === id) ?? null;
}

/** 机构名是否已存在（同名不同 id 视为重复） */
export function isOrgNameTaken(name: string, excludeId?: string): boolean {
  const normalized = name.trim();
  return getAdminOrgConfigs().some((o) => o.name === normalized && o.id !== excludeId);
}

/**
 * 新增机构（V9.148 配对创建）：一次创建非银金融机构 + 保税仓两个角色（同一合作主体、互为 pairedOrgId）；
 * 可分别为两个角色同步建白名单条目。访问密钥为机构对共用（saveOrgPairSecrets 单独配置）。
 */
export function addAdminOrgConfigPair(input: {
  /** 主体名（自动派生：{主体名}（非银金融机构）与 {主体名}（保税仓）？——不，直接用主体名作为两卡的机构归属） */
  name: string;
  /** 非银金融机构角色显示名（默认 {name}） */
  fiName?: string;
  /** 保税仓角色显示名（默认 {name} 保税仓） */
  warehouseName?: string;
  note?: string;
  /** 非银金融机构角色的白名单邮箱（批量） */
  fiWhitelistEmails?: string;
  /** 保税仓角色的白名单邮箱（批量） */
  warehouseWhitelistEmails?: string;
}): { ok: true; fi: AdminOrgConfig; warehouse: AdminOrgConfig; whitelistAdded: number } | { ok: false; message: string } {
  const baseName = input.name.trim();
  if (!baseName) return { ok: false, message: '请填写机构名称' };
  if (isOrgNameTaken(baseName)) return { ok: false, message: '该机构名称已存在' };
  const fiName = (input.fiName?.trim() || baseName);
  const warehouseName = (input.warehouseName?.trim() || `${baseName}（保税仓）`);
  if (fiName !== baseName && isOrgNameTaken(fiName)) return { ok: false, message: `机构名称「${fiName}」已存在` };
  if (isOrgNameTaken(warehouseName)) return { ok: false, message: `机构名称「${warehouseName}」已存在` };
  const now = new Date().toISOString();
  const fiId = `org_${Date.now()}_fi`;
  const whId = `org_${Date.now()}_wh`;

  const addWl = (emails: string | undefined, orgType: 'operation_org' | 'bonded_warehouse', belongLabel: string): number => {
    let added = 0;
    for (const email of (emails ?? '').split(/[,，\n;；]/).map((s) => s.trim()).filter(Boolean)) {
      const r = addWhitelistEntry({ email, orgType, belongLabel, note: `${ADMIN_ORG_TYPE_LABELS[orgType === 'operation_org' ? 'non_bank_fi' : 'warehouse']}白名单（机构配置添加）` });
      if (r.ok) added += 1;
    }
    return added;
  };
  let whitelistAdded = 0;
  whitelistAdded += addWl(input.fiWhitelistEmails, 'operation_org', fiName);
  whitelistAdded += addWl(input.warehouseWhitelistEmails, 'bonded_warehouse', warehouseName);

  const fi: AdminOrgConfig = {
    id: fiId, name: fiName, orgType: 'non_bank_fi', pairedOrgId: whId,
    envs: emptyEnvs(), note: input.note?.trim() || '', createdAt: now, createdBy: 'admin', updatedAt: now,
  };
  const warehouse: AdminOrgConfig = {
    id: whId, name: warehouseName, orgType: 'warehouse', pairedOrgId: fiId,
    envs: emptyEnvs(), note: input.note?.trim() || '', createdAt: now, createdBy: 'admin', updatedAt: now,
  };
  writeStore([fi, warehouse, ...getAdminOrgConfigs()]);
  return { ok: true, fi, warehouse, whitelistAdded };
}

/** 删除机构对（成对删除；白名单条目不受影响） */
export function removeAdminOrgConfigPair(orgId: string): { removed: [string, string] | null } {
  const orgs = getAdminOrgConfigs();
  const target = orgs.find((o) => o.id === orgId);
  if (!target) return { removed: null };
  const ids = [target.id, target.pairedOrgId].filter(Boolean) as string[];
  const next = orgs.filter((o) => !ids.includes(o.id));
  writeStore(next);
  return { removed: [target.id, target.pairedOrgId ?? ''] };
}

/** 旧单机构新增接口（保留兼容——不再被页面使用） */
export function addAdminOrgConfig(input: {
  name: string;
  orgType: AdminOrgType;
  note?: string;
  whitelistEmails?: string;
}): { ok: true; org: AdminOrgConfig; whitelistAdded: number } | { ok: false; message: string } {
  const name = input.name.trim();
  if (!name) return { ok: false, message: '请填写机构名称' };
  if (isOrgNameTaken(name)) return { ok: false, message: '该机构名称已存在' };

  // 先建白名单条目（联动 admin-whitelist；失败不阻断机构创建，但报告数量）
  let whitelistAdded = 0;
  const emails = (input.whitelistEmails ?? '')
    .split(/[,，\n;；]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (emails.length > 0) {
    for (const email of emails) {
      const result = addWhitelistEntry({
        email,
        orgType: orgTypeToWhitelistOrgType(input.orgType),
        belongLabel: name,
        note: `${ADMIN_ORG_TYPE_LABELS[input.orgType]}白名单（机构配置添加）`,
      });
      if (result.ok) whitelistAdded += 1;
    }
  }

  const now = new Date().toISOString();
  const org: AdminOrgConfig = {
    id: `org_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    orgType: input.orgType,
    envs: emptyEnvs(),
    note: input.note?.trim() || '',
    createdAt: now,
    createdBy: 'admin',
    updatedAt: now,
  };
  writeStore([org, ...getAdminOrgConfigs()]);
  return { ok: true, org, whitelistAdded };
}

/** 保存机构的环境端点与密钥配置（整组覆盖） */
export function saveAdminOrgEnvConfig(id: string, env: DeployEnv, config: OrgEnvConfig): AdminOrgConfig | null {
  const orgs = getAdminOrgConfigs();
  const target = orgs.find((o) => o.id === id);
  if (!target) return null;
  const updated: AdminOrgConfig = {
    ...target,
    envs: { ...target.envs, [env]: { ...config } },
    updatedAt: new Date().toISOString(),
  };
  writeStore(orgs.map((o) => (o.id === id ? updated : o)));
  return updated;
}

/** 删除机构（白名单条目不受影响——白名单独立维护） */
export function removeAdminOrgConfig(id: string): boolean {
  const orgs = getAdminOrgConfigs();
  const next = orgs.filter((o) => o.id !== id);
  if (next.length === orgs.length) return false;
  writeStore(next);
  return true;
}

/** 跨页联动信号 */
export function useAdminOrgConfigsSignal(): number {
  const [signal, setSignal] = useState(0);
  useEffect(() => {
    const bump = () => setSignal((s) => s + 1);
    window.addEventListener(ORG_CONFIGS_EVENT, bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener(ORG_CONFIGS_EVENT, bump);
      window.removeEventListener('storage', bump);
    };
  }, []);
  return signal;
}

/** 给既有机构追加白名单邮箱（机构详情内操作） */
export function addWhitelistEmailsForOrg(orgId: string, emailsRaw: string): { added: number; skipped: number } | null {
  const org = getAdminOrgConfigById(orgId);
  if (!org) return null;
  let added = 0;
  let skipped = 0;
  const emails = emailsRaw.split(/[,，\n;；]/).map((s) => s.trim()).filter(Boolean);
  for (const email of emails) {
    const result = addWhitelistEntry({
      email,
      orgType: orgTypeToWhitelistOrgType(org.orgType),
      belongLabel: org.name,
      note: `${ADMIN_ORG_TYPE_LABELS[org.orgType]}白名单（机构配置添加）`,
    });
    if (result.ok) added += 1;
    else skipped += 1;
  }
  return { added, skipped };
}
