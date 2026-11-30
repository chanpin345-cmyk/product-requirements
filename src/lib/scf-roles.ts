'use client';

import { useEffect, useState } from 'react';
import { checkAdminWhitelistEmail, WHITELIST_SEED_ENTRIES } from './admin-whitelist';
export { checkAdminWhitelistEmail };

/**
 * 金融机构 SCF 后台 · 角色权限（演示层，V9.57 四岗位双人复核）
 * 业务线：运营专员初审 → 业务主管复核生效；财务线：财务专员初审 → 财务管理岗确认。
 * 三环节（质押审批 / USDC 放款 / 确认回款）强制换人复核——初审与复核须不同岗位；
 * 演示直进（both）为超级身份：全权限并可代岗完成两道（留痕标注，豁免换人校验）。
 * 登录时写入 sessionStorage scfHuiyinRole；演示直进（未登录）默认 both，兼容既有演示链路。
 */

/** SCF_POSITIONS 须定义在 ScfPosition 之前（const 推导 key） */
export const SCF_POSITIONS = [
  { key: 'ops_specialist', label: '运营专员', line: 'business', desc: '质押初审 · 材料核验 · 解押核算' },
  { key: 'biz_supervisor', label: '业务主管', line: 'business', desc: '质押复核生效 · 到期处置' },
  { key: 'fin_specialist', label: '财务专员', line: 'finance', desc: '放款初审 · 回款初审' },
  { key: 'fin_manager', label: '财务管理岗', line: 'finance', desc: '放款确认 · 回款确认 · 销毁 · 钱包' },
] as const;

export type ScfPosition = (typeof SCF_POSITIONS)[number]['key'];
/** 'both' = 演示直进（超级身份：全权限 + 代岗豁免换人校验） */
export type ScfRole = ScfPosition | 'both';
export type ScfLine = 'business' | 'finance';

export const POSITION_LABELS: Record<ScfPosition, string> = Object.fromEntries(
  SCF_POSITIONS.map((p) => [p.key, p.label]),
) as Record<ScfPosition, string>;

export function positionLine(p: ScfPosition): ScfLine {
  return SCF_POSITIONS.find((x) => x.key === p)!.line;
}

/** 业务线岗位（both 不属于任一线） */
export function isBusinessLine(role: ScfRole): boolean {
  return role !== 'both' && positionLine(role) === 'business';
}

/** 财务线岗位（both 不属于任一线） */
export function isFinanceLine(role: ScfRole): boolean {
  return role !== 'both' && positionLine(role) === 'finance';
}

const SESSION_KEY = 'scfHuiyinSession';
const ROLE_KEY = 'scfHuiyinRole';

export interface ScfRoleInfo {
  /** 当前岗位；both = 演示直进（全权限 + 代岗） */
  role: ScfRole;
  /** 是否已通过登录页登录（false = 演示直进） */
  loggedIn: boolean;
  label: string;
}

/** 旧角色值归一（V5.4 两角色 → V9.57 四岗位，就近语义映射，读取时归一不回写） */
function normalizeLegacyRole(raw: string | null): ScfRole | null {
  if (raw === 'business') return 'ops_specialist';
  if (raw === 'finance') return 'fin_manager';
  if (raw && SCF_POSITIONS.some((p) => p.key === raw)) return raw as ScfRole;
  return null;
}

export function getScfRoleInfo(): ScfRoleInfo {
  if (typeof window === 'undefined') return { role: 'both', loggedIn: false, label: '演示直进' };
  const loggedIn = sessionStorage.getItem(SESSION_KEY) === '1';
  if (!loggedIn) return { role: 'both', loggedIn: false, label: '演示直进' };
  const role = normalizeLegacyRole(sessionStorage.getItem(ROLE_KEY)) ?? 'ops_specialist';
  return { role, loggedIn: true, label: role === 'both' ? '演示直进' : POSITION_LABELS[role] };
}

/** 设置登录岗位（登录页调用） */
export function setScfLoginRole(role: ScfPosition) {
  sessionStorage.setItem(SESSION_KEY, '1');
  sessionStorage.setItem(ROLE_KEY, role);
}

/** 清除登录会话（退出登录） */
export function clearScfLogin() {
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(ROLE_KEY);
}

/** 权限点（V9.57 环节 × 阶段） */
export type ScfPermission =
  // 质押审批（业务线双审）
  | 'pledge.first_approve'      // 质押初审：人工定价 + 合同上传 → 运营专员
  | 'pledge.second_approve'     // 质押复核：初审结果确认生效 → 业务主管
  | 'pledge.reject'             // 质押驳回：初审/复核两阶段均可 → 业务线两岗
  // USDC 放款（财务线双审）
  | 'pledge.first_release'      // 放款初审：入池凭证核验（不转账）→ 财务专员
  | 'pledge.second_release'     // 放款确认：凭据验证 + 真实转账 → 财务管理岗
  // 解质押
  | 'redemption.review'         // 解押核算初审：核定本息（V9.74 双审）→ 运营专员
  | 'redemption.second_review'  // 解押核算复核：初审结果确认生效（V9.74 双审）→ 业务主管
  | 'redemption.first_settle'   // 回款初审：到账核对（不释放）→ 财务专员
  | 'redemption.second_settle'  // 回款确认：释放数字凭证 + 通知保税仓解锁 → 财务管理岗
  // 单人环节
  | 'receipt.mature'            // 到期处置决策 → 业务主管
  | 'receipt.burn'              // 自行销毁（链上操作）→ 财务管理岗
  // 企业预授信（V9.58 · 业务线双审）
  | 'credit.first_approve'      // 授信初审：财务资料核验 + 核定授信额度 → 运营专员
  | 'credit.second_approve'     // 授信复核：确认/调整额度生效 → 业务主管
  | 'credit.reject'             // 授信驳回：初审/复核两阶段均可 → 业务线两岗
  // 资产与钱包管理
  | 'pool.wallet.edit'          // 质押池接收地址编辑 → 财务管理岗
  | 'wallet.manage';            // 金融机构管理员钱包创建/恢复（V9.55 语义延续）→ 财务管理岗

const PERMISSIONS: Record<ScfPosition, ScfPermission[]> = {
  ops_specialist: ['pledge.first_approve', 'pledge.reject', 'redemption.review', 'credit.first_approve', 'credit.reject'],
  biz_supervisor: ['pledge.second_approve', 'pledge.reject', 'redemption.second_review', 'receipt.mature', 'credit.second_approve', 'credit.reject'],
  fin_specialist: ['pledge.first_release', 'redemption.first_settle'],
  fin_manager: ['pledge.second_release', 'redemption.second_settle', 'receipt.burn', 'pool.wallet.edit', 'wallet.manage'],
};

/** 权限判断：both（演示直进）全放行 */
export function can(role: ScfRole, permission: ScfPermission): boolean {
  if (role === 'both') return true;
  return PERMISSIONS[role].includes(permission);
}

/** React hook：读取当前 SCF 岗位 + 权限判断（页面级操作按钮的显隐控制用） */
export function useScfPermission() {
  const [info, setInfo] = useState<ScfRoleInfo>({ role: 'both', loggedIn: false, label: '演示直进' });
  useEffect(() => {
    setInfo(getScfRoleInfo());
  }, []);
  return {
    role: info.role,
    loggedIn: info.loggedIn,
    label: info.label,
    can: (permission: ScfPermission) => can(info.role, permission),
  };
}

/* ============ 操作人身份与强制换人复核（V9.57） ============ */

/** SCF 操作人身份：position 参与强制换人校验；label 为审计留痕展示文本 */
export interface ScfOperatorIdentity {
  /** 'both' = 演示直进（代岗，豁免换人校验） */
  position: ScfRole;
  label: string;
}

/** 页面取当前操作人身份（所有 SCF 侧操作函数统一入参） */
export function getScfOperator(): ScfOperatorIdentity {
  const info = getScfRoleInfo();
  return { position: info.role, label: info.loggedIn ? info.label : '演示直进（代岗）' };
}

/**
 * 强制换人复核校验（数据层第二道函数门控；页面层按钮显隐同口径复用）：
 * 任一侧为 'both'（演示直进/代岗留痕）→ 豁免放行；
 * 仅当两侧为同一具体岗位 → 拒绝；历史记录缺岗位字段视为可复核（种子兼容）。
 */
export function canSecondApprove(
  firstPosition: ScfRole | undefined,
  operatorPosition: ScfRole | undefined,
): boolean {
  if (!firstPosition || !operatorPosition) return true;
  if (operatorPosition === 'both' || firstPosition === 'both') return true;
  return firstPosition !== operatorPosition;
}

/* ============ V9.113 白名单邀请注册（机构注册制——注册才有服务关系） ============ */

/**
 * 合作企业邮箱白名单：名单内邮箱可自助设密码注册（角色自选、两岗四角色配满）。
 * 演示白名单含金融机构后台四岗位与仓库后台（WMS）管理员样例；正式环境由金融机构合作企业名单维护。
 */
export const INVITE_WHITELIST_EMAILS: { email: string; org: 'huiyin' | 'wms'; note: string }[] = WHITELIST_SEED_ENTRIES.map((s) => ({ email: s.email, org: s.org, note: s.note }));

/** 邮箱是否在合作白名单内（V9.132 委托平台白名单表：active 放行，冻结/锁定拒绝；签名不变，注册页零改动） */
export function isWhitelistedEmail(email: string): { ok: boolean; org?: 'huiyin' | 'wms'; note?: string } {
  const r = checkAdminWhitelistEmail(email);
  return { ok: r.ok, org: r.org, note: r.ok ? r.note : undefined };
}
/** 白名单内邮箱可注册的角色范围：金融机构四岗位自选（两岗四角色配满）；仓库后台固定仓库管理员。
 * V9.134：白名单条目可限定 allowedRoles（后台录入时勾选）——传入时按其过滤，空/不传=机构默认全量。 */
export function whitelistedRolesFor(org: 'huiyin' | 'wms', allowedRoles?: string[]): { key: string; label: string; line?: string; desc?: string }[] {
  const all = org === 'wms'
    ? [{ key: 'warehouse_keeper', label: '仓库管理员', desc: '锁仓凭证 · 解锁仓凭证' }]
    : SCF_POSITIONS.map((p) => ({ key: p.key, label: p.label, line: p.line, desc: p.desc }));
  if (!allowedRoles || allowedRoles.length === 0) return all;
  const filtered = all.filter((r) => allowedRoles.includes(r.key));
  return filtered.length > 0 ? filtered : all;
}

/* 注册账户存档（localStorage `starrysea_org_accounts`）：邮箱+密码哈希模拟+机构+角色+注册协议签署留痕 */

const ORG_ACCOUNTS_KEY = 'starrysea_org_accounts';
const ORG_ACCOUNTS_EVENT = 'starrysea-org-accounts-changed';

export interface OrgAccount {
  email: string;
  /** 演示原型：明文存档（正式环境须哈希加盐） */
  password: string;
  org: 'huiyin' | 'wms';
  /** 注册所选角色（huiyin=SCF_POSITIONS key；wms=warehouse_keeper） */
  role: string;
  /** 注册协议签署（V9.113 嵌入本期：勾选式，不默认勾） */
  registerAgreementSignedAt?: string;
  registeredAt: string;
}

function readOrgAccounts(): OrgAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ORG_ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as OrgAccount[]) : [];
  } catch {
    return [];
  }
}

/** 该邮箱是否已被注册 */
export function isEmailRegistered(email: string): boolean {
  return readOrgAccounts().some((a) => a.email === email.trim().toLowerCase());
}

/** 按邮箱查注册账户（V9.134 修订三：白名单页展示注册状态与已注册角色；未注册返回 null） */
export function getOrgAccountByEmail(email: string): OrgAccount | null {
  return readOrgAccounts().find((a) => a.email === email.trim().toLowerCase()) ?? null;
}

/** 白名单注册：校验名单 → 设密码 → 选角色 → 注册协议签署（勾选式不默认勾）→ 落账户存档 */
export function registerOrgAccount(input: {
  email: string;
  password: string;
  org: 'huiyin' | 'wms';
  role: string;
  agreementSigned: boolean;
}): { ok: true; account: OrgAccount } | { ok: false; message: string } {
  const email = input.email.trim().toLowerCase();
  const whitelist = checkAdminWhitelistEmail(email);
  if (!whitelist.ok) return { ok: false, message: whitelist.message ?? '该邮箱不在合作企业白名单内，请联系平台管理员添加后重试' };
  if (isEmailRegistered(email)) return { ok: false, message: '该邮箱已注册，请直接登录或使用找回密码' };
  // V9.111 修订一：密码规则升级——8-20 位，同时包含大写字母、小写字母、数字和特殊字符
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,20}$/.test(input.password)) return { ok: false, message: '密码需为 8-20 位，且同时包含大写字母、小写字母、数字和特殊字符' };
  if (!input.agreementSigned) return { ok: false, message: '请阅读并勾选同意《机构注册服务协议》（勾选即视为电子签字）' };
  const roles = whitelistedRolesFor(input.org).map((r) => r.key);
  if (!roles.includes(input.role)) return { ok: false, message: '所选角色不在该机构可注册范围内' };
  const account: OrgAccount = {
    email,
    password: input.password,
    org: input.org,
    role: input.role,
    registerAgreementSignedAt: new Date().toISOString(),
    registeredAt: new Date().toISOString(),
  };
  localStorage.setItem(ORG_ACCOUNTS_KEY, JSON.stringify([...readOrgAccounts(), account]));
  window.dispatchEvent(new CustomEvent(ORG_ACCOUNTS_EVENT));
  return { ok: true, account };
}

/** 注册账户登录校验（与演示账户并存——登录页先查注册账户再回落演示账户） */
export function verifyOrgAccount(email: string, password: string): OrgAccount | null {
  const account = readOrgAccounts().find((a) => a.email === email.trim().toLowerCase() && a.password === password);
  return account ?? null;
}
