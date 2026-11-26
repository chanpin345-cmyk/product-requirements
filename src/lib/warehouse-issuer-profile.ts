'use client';

import { useEffect, useState } from 'react';

/**
 * 仓单凭证数字化 · 发行方企业信息数据层
 * 用户经金融机构南通仓第三方联合登录后，需先完善企业信息才能发起数字凭证创建申请 / 质押 / 解质押 / 销毁：
 * ① 企业名称 ② 企业证照编码 ③ 企业证照上传 ④ 联系邮箱（V9.20，需邮箱验证码验证）。
 * V9.75：扩展「客户信息及资料清单」双主体——香港公司 + 内地公司基本信息（名称/注册资本/
 * 注册地址/成立时间）与股东和主要管理层明细表（董事/股东 × 姓名/证件号/持股/联系方式/住址/实控人）。
 * 仿 pledge-pool-config 模式：localStorage 持久化 + 自定义事件跨页面广播。
 */

/** V9.75 双主体公司基本信息 */
export interface IssuerCompanyEntityInfo {
  /** 公司名称 */
  companyName: string;
  /** 注册资本 */
  registeredCapital: string;
  /** 注册地址 */
  registeredAddress: string;
  /** 成立时间（YYYY-MM-DD） */
  foundedAt: string;
}

/** 管理层行分组：香港/内地公司 × 董事/股东 */
export type IssuerShareholderGroup = 'hk_director' | 'hk_shareholder' | 'mainland_director' | 'mainland_shareholder';

/** V9.75 股东和主要管理层明细表行 */
export interface IssuerShareholderRow {
  id: string;
  group: IssuerShareholderGroup;
  /** 姓名 / 名称 */
  name: string;
  /** 身份证号码 / 统一社会信用代码 */
  idNumber: string;
  /** 所持股份比例 %（选填） */
  shareholdingPercent: string;
  /** 联系电话 / 邮箱 */
  contact: string;
  /** 住址 */
  address: string;
  /** 是否实控人 */
  isController: boolean;
}

/** 分组标签（展示/弹窗共用） */
export const ISSUER_SHAREHOLDER_GROUP_LABELS: Record<IssuerShareholderGroup, string> = {
  hk_director: '香港公司董事',
  hk_shareholder: '香港公司股东',
  mainland_director: '内地公司董事',
  mainland_shareholder: '内地公司股东',
};

/** KYB 存档结构版本（V9.75 引入 _v=2：双主体 + 管理层清单；旧存档视为未完善需重新提交） */
const KYB_PROFILE_VERSION = 2;

export interface WarehouseIssuerEnterpriseProfile {
  /** 企业名称 */
  companyName: string;
  /** 企业证照编码 */
  companyCode: string;
  /** 企业证照（模拟上传：文件名 + 大小） */
  certificate: {
    fileName: string;
    size?: number;
    uploadedAt: string;
  };
  /** 联系邮箱（V9.20：企业信息第四项，需邮箱验证码验证后归档） */
  contactEmail: string;
  /** V9.75 结构版本（缺省 = 旧存档） */
  _v?: number;
  /** 香港公司基本信息（V9.75） */
  hkCompany?: IssuerCompanyEntityInfo;
  /** 内地公司基本信息（V9.75） */
  mainlandCompany?: IssuerCompanyEntityInfo;
  /** 股东和主要管理层明细（V9.75，空行已在保存时过滤） */
  managementRows?: IssuerShareholderRow[];
  /** 提交完善的时间 */
  completedAt: string;
}

/** 管理层行是否已填写有效（姓名 + 证件号齐全） */
function isValidShareholderRow(r: IssuerShareholderRow): boolean {
  return Boolean(r.name.trim() && r.idNumber.trim());
}

const STORAGE_KEY = 'starrysea_warehouse_issuer_profile';
const EVENT = 'starrysea-warehouse-issuer-profile-changed';

/** 读取当前企业信息（未完善返回 null） */
export function getWarehouseIssuerProfile(): WarehouseIssuerEnterpriseProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WarehouseIssuerEnterpriseProfile;
    return parsed && typeof parsed.companyName === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

/** 是否已完成企业信息完善（V9.75 修订二：KYB 弹窗下线——存档由授信申请自动生成，判据 = _v=2 + 双公司名齐） */
export function hasWarehouseIssuerProfile(): boolean {
  const p = getWarehouseIssuerProfile();
  if (!p) return false;
  if (p._v !== KYB_PROFILE_VERSION) return false;
  return Boolean(p.hkCompany?.companyName.trim() && p.mainlandCompany?.companyName.trim());
}

/** 客户信息及资料清单（V9.75 修订二：随授信申请提交并归档） */
export interface IssuerCustomerSheet {
  hkCompany: IssuerCompanyEntityInfo;
  mainlandCompany: IssuerCompanyEntityInfo;
  managementRows: IssuerShareholderRow[];
}

/**
 * 授信申请提交时自动生成/更新企业信息存档（V9.75 修订二）：
 * companyName 取内地公司名；证照编码/邮箱等旧字段沿用已存值（KYB 弹窗已下线，不再单独录入）。
 */
export function ensureIssuerProfileFromSheet(sheet: IssuerCustomerSheet): WarehouseIssuerEnterpriseProfile {
  const existing = getWarehouseIssuerProfile();
  const record: WarehouseIssuerEnterpriseProfile = {
    companyName: sheet.mainlandCompany.companyName.trim(),
    companyCode: existing?.companyCode ?? '',
    certificate: existing?.certificate ?? { fileName: '客户信息及资料清单（随授信申请归档）', uploadedAt: new Date().toISOString() },
    contactEmail: existing?.contactEmail ?? '',
    _v: KYB_PROFILE_VERSION,
    hkCompany: sheet.hkCompany,
    mainlandCompany: sheet.mainlandCompany,
    managementRows: sheet.managementRows.filter(isValidShareholderRow),
    completedAt: new Date().toISOString(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { updatedAt: record.completedAt } }));
  return record;
}

/** 保存企业信息（V9.75 修订二：入参 = 客户信息及资料清单；companyName 自动取内地公司名，旧字段沿用已存值） */
export function saveWarehouseIssuerProfile(input: IssuerCustomerSheet): WarehouseIssuerEnterpriseProfile {
  return ensureIssuerProfileFromSheet(input);
}

/** 清除企业信息（演示重置用） */
export function resetWarehouseIssuerProfile() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { updatedAt: new Date().toISOString() } }));
}

/** 跨页面信号 hook：企业信息变化时触发重渲染 */
export function useWarehouseIssuerProfileSignal(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const handle = () => setVersion((v) => v + 1);
    window.addEventListener(EVENT, handle);
    window.addEventListener('storage', handle);
    return () => {
      window.removeEventListener(EVENT, handle);
      window.removeEventListener('storage', handle);
    };
  }, []);
  return version;
}


// ── 企业联系邮箱验证码（V9.20：独立于钱包/平台验证码体系，演示环境回显） ──

interface IssuerEmailVerificationRecord {
  email: string;
  code: string;
  issuedAt: string;
  expiresAt: string;
}

const ISSUER_VERIFICATION_KEY = 'starrysea_warehouse_issuer_email_verifications';
const ISSUER_VERIFICATION_EXPIRY_MS = 10 * 60 * 1000;

function readIssuerVerifications(): IssuerEmailVerificationRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(ISSUER_VERIFICATION_KEY) || '[]') as IssuerEmailVerificationRecord[];
  } catch {
    return [];
  }
}

/** 发送企业联系邮箱验证码（演示环境回显） */
export function requestIssuerEmailCode(email: string): { success: boolean; message: string; code?: string } {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !normalized.includes('@')) {
    return { success: false, message: '请输入有效的联系邮箱', code: undefined };
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const records = readIssuerVerifications().filter((r) => r.email !== normalized);
  records.push({
    email: normalized,
    code,
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + ISSUER_VERIFICATION_EXPIRY_MS).toISOString(),
  });
  localStorage.setItem(ISSUER_VERIFICATION_KEY, JSON.stringify(records));
  return { success: true, message: `验证码已发送至 ${normalized}（演示环境页面回显）`, code };
}

/** 校验企业联系邮箱验证码 */
export function validateIssuerEmailCode(email: string, code: string): { valid: boolean; message: string } {
  const normalized = email.trim().toLowerCase();
  const normalizedCode = code.trim();
  if (!normalizedCode) {
    return { valid: false, message: '请输入邮箱验证码' };
  }
  const matched = readIssuerVerifications().find((r) => r.email === normalized && r.code === normalizedCode);
  if (!matched) {
    return { valid: false, message: '邮箱验证码不正确，请重新输入或重新获取' };
  }
  if (new Date(matched.expiresAt).getTime() < Date.now()) {
    return { valid: false, message: '邮箱验证码已过期，请重新获取' };
  }
  return { valid: true, message: '' };
}
