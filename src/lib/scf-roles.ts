'use client';

import { useEffect, useState } from 'react';

/**
 * 汇银 SCF 后台 · 角色权限（演示层）
 * 两种内部角色：业务管理员（审批/核算/参数）与财务管理员（放款/回款/链上凭证/销毁）——审批与放款分离的内控口径。
 * 登录时写入 sessionStorage scfHuiyinRole；演示直进（未登录）默认 both 全权限，兼容既有演示链路。
 */

export type ScfRole = 'business' | 'finance' | 'both';

const SESSION_KEY = 'scfHuiyinSession';
const ROLE_KEY = 'scfHuiyinRole';

export interface ScfRoleInfo {
  /** 当前角色：business=业务管理员 / finance=财务管理员 / both=演示直进（全权限） */
  role: ScfRole;
  /** 是否已通过登录页登录（false = 演示直进） */
  loggedIn: boolean;
  label: string;
}

export function getScfRoleInfo(): ScfRoleInfo {
  if (typeof window === 'undefined') return { role: 'both', loggedIn: false, label: '演示直进' };
  const loggedIn = sessionStorage.getItem(SESSION_KEY) === '1';
  if (!loggedIn) return { role: 'both', loggedIn: false, label: '演示直进' };
  const role = (sessionStorage.getItem(ROLE_KEY) as ScfRole | null) || 'business';
  return {
    role,
    loggedIn: true,
    label: role === 'finance' ? '财务管理员' : '业务管理员',
  };
}

/** 设置登录角色（登录页调用） */
export function setScfLoginRole(role: Exclude<ScfRole, 'both'>) {
  sessionStorage.setItem(SESSION_KEY, '1');
  sessionStorage.setItem(ROLE_KEY, role);
}

/** 清除登录会话（退出登录） */
export function clearScfLogin() {
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(ROLE_KEY);
}

/** 权限判断：can(权限点) —— 演示直进（both）全放行 */
export type ScfPermission =
  | 'pledge.approve'      // 质押审批（核定金额/合同/驳回）→ 业务
  | 'pledge.release'      // HKDAP 放款（托管转账/流水号登记）→ 财务
  | 'redemption.review'   // 解押核算审核（核定本息/最晚还款日/驳回）→ 业务
  | 'redemption.confirm'  // 确认回款（核对到账→释放代币）→ 财务
  | 'poolConfig.edit'     // 质押池参数调整（含放款上限）→ 业务（利率/质押率/期限）/ 财务（放款上限）
  | 'receipt.mature'      // 到期处置决策（货权归汇银/解押释放）→ 业务
  | 'receipt.burn';       // 自行销毁（链上操作）→ 财务

const PERMISSIONS: Record<Exclude<ScfRole, 'both'>, ScfPermission[]> = {
  business: ['pledge.approve', 'redemption.review', 'poolConfig.edit', 'receipt.mature'],
  finance: ['pledge.release', 'redemption.confirm', 'receipt.burn'],
};

export function can(role: ScfRole, permission: ScfPermission): boolean {
  if (role === 'both') return true;
  return PERMISSIONS[role].includes(permission);
}

/** 质押池配置单项权限：放款上限归财务，其余参数归业务 */
export function canEditPoolField(role: ScfRole, fieldKey: string): boolean {
  if (role === 'both') return true;
  if (fieldKey === 'hkdapCap') return role === 'finance';
  return role === 'business';
}
/** React hook：读取当前 SCF 角色 + 权限判断（页面级操作按钮的显隐控制用） */
export function useScfPermission() {
  const [info, setInfo] = useState<ScfRoleInfo>({ role: 'both', loggedIn: false, label: '演示直进' });
  useEffect(() => {
    setInfo(getScfRoleInfo());
  }, []);
  return {
    role: info.role,
    loggedIn: info.loggedIn,
    label: info.label,
    /** 权限点判断（演示直进全放行） */
    can: (permission: ScfPermission) => can(info.role, permission),
    /** 质押池单项字段权限（放款上限归财务，其余归业务） */
    canEditPoolField: (fieldKey: string) => canEditPoolField(info.role, fieldKey),
  };
}
