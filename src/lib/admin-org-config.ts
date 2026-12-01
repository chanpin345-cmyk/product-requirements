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

/** 单环境端点与密钥配置（联合部署清单 1.1 / 1.3 / 第 3 项） */
export interface OrgEnvConfig {
  /** 1.1 仓库登录跳转 URL（仓库方提供） */
  warehouseLoginUrl: string;
  /** 1.3 仓库登录成功后跳转 Starrysea 的回调页面（Starrysea 提供） */
  callbackPageUrl: string;
  /** 第 3 项 访问密钥 */
  apiKey: string;
  appKey: string;
  appSecret: string;
}

export const EMPTY_ENV_CONFIG: OrgEnvConfig = {
  warehouseLoginUrl: '',
  callbackPageUrl: '',
  apiKey: '',
  appKey: '',
  appSecret: '',
};

export interface AdminOrgConfig {
  id: string;
  name: string;
  orgType: AdminOrgType;
  /** 四环境端点与密钥 */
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
    { id: 'org_seed_huiyin', name: '汇银金融', orgType: 'non_bank_fi', envs: emptyEnvs(), note: '非银金融机构 · SCF 门户合作方', createdAt: now, createdBy: 'system', updatedAt: now },
    { id: 'org_seed_warehouse', name: '金融机构南通仓', orgType: 'warehouse', envs: emptyEnvs(), note: '保税仓 · WMS 门户合作方', createdAt: now, createdBy: 'system', updatedAt: now },
  ];
  writeStore(seeds);
  return seeds;
}

export function getAdminOrgConfigById(id: string): AdminOrgConfig | null {
  return getAdminOrgConfigs().find((o) => o.id === id) ?? null;
}

/** 机构名是否已存在（同名不同 id 视为重复） */
export function isOrgNameTaken(name: string, excludeId?: string): boolean {
  const normalized = name.trim();
  return getAdminOrgConfigs().some((o) => o.name === normalized && o.id !== excludeId);
}

/** 新增机构（可同步给该机构建白名单条目） */
export function addAdminOrgConfig(input: {
  name: string;
  orgType: AdminOrgType;
  note?: string;
  /** 同步添加白名单条目（邮箱逗号/换行分隔；每条录入白名单表，allowedRoles 不限定） */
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
