'use client';

/**
 * 平台管理后台 · 入驻白名单数据层（V9.132）
 * 运营机构 / 保税仓（中介机构预留枚举）入驻白名单表——机构提供邮箱 → 后台维护（增/删/冻结/锁定）。
 * 白名单表驱动注册白名单：/auth/scf/register 与 /auth/wms/register 的邮箱校验源头（scf-roles.isWhitelistedEmail 委托本层）。
 *
 * 存储：localStorage `rwa_admin_whitelist`（单 key 存 { _v, entries }），事件 `rwa-admin-whitelist-changed` 跨页广播。
 * 迁移语义：key 缺失/损坏时播种种子（fresh demo 不破）；显式删空尊重管理员操作不回种；演示重置（warehouse-demo-reset）清 key 后重读即再迁移。
 */

const WHITELIST_KEY = 'rwa_admin_whitelist';
const WHITELIST_EVENT = 'rwa-admin-whitelist-changed';
const WHITELIST_VERSION = 1;

export type WhitelistOrgType = 'operation_org' | 'bonded_warehouse' | 'intermediary';
export type WhitelistStatus = 'active' | 'frozen' | 'locked';

export interface WhitelistEntry {
  id: string;
  /** 归一小写存储（trim().toLowerCase()） */
  email: string;
  orgType: WhitelistOrgType;
  /** 大 B 归属标注（如「汇银金融」「南通保税仓」），缺省取机构类型标签 */
  belongLabel: string;
  note: string;
  status: WhitelistStatus;
  /** 该邮箱可注册的机构角色 key 列表（SCF_POSITIONS key / warehouse_keeper；空=不限制，按机构类型默认范围） */
  allowedRoles?: string[];
  /** 冻结/锁定原因（操作时填写，展示与审计用） */
  statusReason?: string;
  /** 冻结到期时间（ISO，方案 2：冻结可限时自动恢复；锁定无期限） */
  frozenUntil?: string;
  addedAt: string;
  addedBy: string;
  updatedAt: string;
}

export const WHITELIST_ORG_TYPE_LABELS: Record<WhitelistOrgType, string> = {
  operation_org: '运营机构',
  bonded_warehouse: '保税仓',
  intermediary: '中介机构',
};

export const WHITELIST_STATUS_LABELS: Record<WhitelistStatus, string> = {
  active: '正常',
  frozen: '已冻结',
  locked: '已锁定',
};

/** 旧白名单 org key 兼容映射（注册页/注册账户体系使用 'huiyin' | 'wms'） */
export function legacyOrgOf(orgType: WhitelistOrgType): 'huiyin' | 'wms' | undefined {
  if (orgType === 'operation_org') return 'huiyin';
  if (orgType === 'bonded_warehouse') return 'wms';
  return undefined;
}

/** 种子（= 原 scf-roles INVITE_WHITELIST_EMAILS 5 条，扩展 orgType/belongLabel；保证演示回归不破） */
export const WHITELIST_SEED_ENTRIES: {
  email: string;
  org: 'huiyin' | 'wms';
  note: string;
  orgType: 'operation_org' | 'bonded_warehouse';
  belongLabel: string;
  allowedRoles?: string[];
}[] = [
  { email: 'ops-new@huiyin-warehouse.com', org: 'huiyin', note: '金融机构业务线（可注册运营专员/业务主管）', orgType: 'operation_org', belongLabel: '汇银金融', allowedRoles: ['ops_specialist', 'biz_supervisor'] },
  { email: 'fin-new@huiyin-warehouse.com', org: 'huiyin', note: '金融机构财务线（可注册财务专员/财务管理岗）', orgType: 'operation_org', belongLabel: '汇银金融', allowedRoles: ['fin_specialist', 'fin_manager'] },
  { email: 'supervisor-new@huiyin-warehouse.com', org: 'huiyin', note: '金融机构业务线（可注册运营专员/业务主管）', orgType: 'operation_org', belongLabel: '汇银金融', allowedRoles: ['ops_specialist', 'biz_supervisor'] },
  { email: 'manager-new@huiyin-warehouse.com', org: 'huiyin', note: '金融机构财务线（可注册财务专员/财务管理岗）', orgType: 'operation_org', belongLabel: '汇银金融', allowedRoles: ['fin_specialist', 'fin_manager'] },
  { email: 'keeper-new@wuxi-warehouse.com', org: 'wms', note: '南通保税仓（仓库管理员）', orgType: 'bonded_warehouse', belongLabel: '南通保税仓', allowedRoles: ['warehouse_keeper'] },
];

interface WhitelistStore {
  _v: number;
  entries: WhitelistEntry[];
}

function seedToEntry(seed: (typeof WHITELIST_SEED_ENTRIES)[number], index: number): WhitelistEntry {
  const now = new Date().toISOString();
  return {
    id: `wl_seed_${index + 1}`,
    email: seed.email.trim().toLowerCase(),
    orgType: seed.orgType,
    belongLabel: seed.belongLabel,
    note: seed.note,
    status: 'active',
    allowedRoles: seed.allowedRoles,
    addedAt: now,
    addedBy: 'system',
    updatedAt: now,
  };
}

function readStore(): WhitelistStore | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WHITELIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WhitelistStore;
    if (!parsed || parsed._v !== WHITELIST_VERSION || !Array.isArray(parsed.entries)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStore(entries: WhitelistEntry[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(WHITELIST_KEY, JSON.stringify({ _v: WHITELIST_VERSION, entries }));
  window.dispatchEvent(new CustomEvent(WHITELIST_EVENT));
}

/** 惰性迁移：key 缺失/损坏 → 播种种子；显式存档（含删空的）原样返回不回种 */
export function ensureAdminWhitelist(): WhitelistEntry[] {
  const store = readStore();
  if (store) return store.entries;
  const entries = WHITELIST_SEED_ENTRIES.map(seedToEntry);
  writeStore(entries);
  return entries;
}

export function getAdminWhitelist(): WhitelistEntry[] {
  return ensureAdminWhitelist();
}

/** 跨页联动信号（仿 useWarehouseCreditSignal：事件 + storage 双监听） */
export function useAdminWhitelistSignal(): number {
  const { useEffect, useState } = require('react') as typeof import('react');
  const [signal, setSignal] = useState(0);
  useEffect(() => {
    const bump = () => setSignal((s) => s + 1);
    window.addEventListener(WHITELIST_EVENT, bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener(WHITELIST_EVENT, bump);
      window.removeEventListener('storage', bump);
    };
  }, []);
  return signal;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 新增白名单（机构提供邮箱 → 后台录入） */
export function addWhitelistEntry(input: {
  email: string;
  orgType: WhitelistOrgType;
  belongLabel?: string;
  note?: string;
  /** 可注册角色范围（空/不传=不限制，按机构类型默认范围） */
  allowedRoles?: string[];
}): { ok: true; entry: WhitelistEntry } | { ok: false; message: string } {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, message: '邮箱格式不正确' };
  const entries = ensureAdminWhitelist();
  if (entries.some((e) => e.email === email)) return { ok: false, message: '该邮箱已在白名单中' };
  const now = new Date().toISOString();
  const entry: WhitelistEntry = {
    id: `wl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    email,
    orgType: input.orgType,
    belongLabel: input.belongLabel?.trim() || WHITELIST_ORG_TYPE_LABELS[input.orgType],
    note: input.note?.trim() || '',
    status: 'active',
    allowedRoles: input.allowedRoles && input.allowedRoles.length > 0 ? input.allowedRoles : undefined,
    addedAt: now,
    addedBy: 'admin',
    updatedAt: now,
  };
  writeStore([entry, ...entries]);
  return { ok: true, entry };
}

/** 删除白名单条目（删除后该邮箱无法注册；显式删空不回种） */
export function removeWhitelistEntry(id: string): boolean {
  const entries = ensureAdminWhitelist();
  const next = entries.filter((e) => e.id !== id);
  if (next.length === entries.length) return false;
  writeStore(next);
  return true;
}

/**
 * 状态流转（V9.133 方案 2：冻结限时/锁定无期限）：
 * - 冻结：可带 frozenUntil（ISO，到期自动恢复语义由 isEffectivelyActive 判定）；不带则不限期
 * - 锁定：无期限，须管理员手动恢复正常
 * - 恢复正常：清 statusReason 与 frozenUntil
 */
export function setWhitelistStatus(id: string, status: WhitelistStatus, options?: { reason?: string; frozenUntil?: string }): WhitelistEntry | null {
  const entries = ensureAdminWhitelist();
  const target = entries.find((e) => e.id === id);
  if (!target) return null;
  const updated: WhitelistEntry = {
    ...target,
    status,
    statusReason: status === 'active' ? undefined : options?.reason?.trim() || undefined,
    frozenUntil: status === 'frozen' ? options?.frozenUntil?.trim() || undefined : undefined,
    updatedAt: new Date().toISOString(),
  };
  writeStore(entries.map((e) => (e.id === id ? updated : e)));
  return updated;
}

/**
 * 冻结有效期判定（方案 2）：frozen 且 frozenUntil 已过期 → 到期自动恢复语义。
 * 纯读判定不写库（展示层与校验层统一走此口径；写库恢复由管理员操作或下次校验时惰性落库）。
 */
export function isEffectivelyActive(entry: WhitelistEntry, nowMs = Date.now()): boolean {
  if (entry.status === 'active') return true;
  if (entry.status !== 'frozen') return false;
  if (!entry.frozenUntil) return false;
  const until = new Date(entry.frozenUntil).getTime();
  return Number.isFinite(until) && until <= nowMs;
}

/** 编辑备注 / 大 B 归属标注 */
export function updateWhitelistEntry(id: string, patch: { note?: string; belongLabel?: string; allowedRoles?: string[] | null }): WhitelistEntry | null {
  const entries = ensureAdminWhitelist();
  const target = entries.find((e) => e.id === id);
  if (!target) return null;
  const updated: WhitelistEntry = {
    ...target,
    note: patch.note?.trim() ?? target.note,
    belongLabel: patch.belongLabel?.trim() || target.belongLabel,
    allowedRoles: patch.allowedRoles !== undefined ? (patch.allowedRoles && patch.allowedRoles.length > 0 ? patch.allowedRoles : undefined) : target.allowedRoles,
    updatedAt: new Date().toISOString(),
  };
  writeStore(entries.map((e) => (e.id === id ? updated : e)));
  return updated;
}

export interface WhitelistCheckResult {
  ok: boolean;
  /** 兼容旧返回：operation_org→'huiyin'、bonded_warehouse→'wms'（intermediary 不给） */
  org?: 'huiyin' | 'wms';
  orgType?: WhitelistOrgType;
  note?: string;
  /** 该邮箱可注册的角色范围（未设置=undefined，按机构类型默认范围） */
  allowedRoles?: string[];
  /** !ok 时的拒绝原因（冻结 / 锁定 / 不在名单） */
  message?: string;
}

/** 注册白名单校验入口（scf-roles.isWhitelistedEmail 委托目标） */
export function checkAdminWhitelistEmail(email: string): WhitelistCheckResult {
  const normalized = email.trim().toLowerCase();
  const entries = ensureAdminWhitelist();
  const hit = entries.find((e) => e.email === normalized);
  if (!hit) return { ok: false, message: '该邮箱不在合作企业白名单内，请联系平台管理员添加后重试' };
  const org = legacyOrgOf(hit.orgType);
  const base: WhitelistCheckResult = { ok: false, org, orgType: hit.orgType, note: hit.note, allowedRoles: hit.allowedRoles };
  if (hit.status === 'frozen') {
    // 方案 2：冻结限时——到期自动恢复（放行）
    if (isEffectivelyActive(hit, Date.now())) {
      return { ok: true, org, orgType: hit.orgType, note: hit.note, allowedRoles: hit.allowedRoles };
    }
    const untilText = hit.frozenUntil ? `，${new Date(hit.frozenUntil).toLocaleString('zh-CN')} 自动恢复` : '';
    return { ...base, message: `该邮箱白名单已被冻结${hit.statusReason ? `（${hit.statusReason}）` : ''}${untilText}，注册被拒绝——请联系平台管理员解冻` };
  }
  if (hit.status === 'locked') {
    return { ...base, message: `该邮箱白名单已被锁定${hit.statusReason ? `（${hit.statusReason}）` : ''}，注册被拒绝——请联系平台管理员处理` };
  }
  return { ok: true, org, orgType: hit.orgType, note: hit.note, allowedRoles: hit.allowedRoles };
}
