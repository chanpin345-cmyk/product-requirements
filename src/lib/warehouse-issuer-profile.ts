'use client';

import { useEffect, useState } from 'react';

/**
 * 仓单代币化 · 发行方企业信息数据层
 * 用户经汇银无锡仓第三方联合登录后，需先完善企业信息才能发起铸币申请 / 质押 / 解质押 / 销毁：
 * ① 企业名称 ② 企业编码（统一社会信用代码） ③ 企业证照上传 ④ 联系邮箱（V9.20，需邮箱验证码验证）。
 * 仿 pledge-pool-config 模式：localStorage 持久化 + 自定义事件跨页面广播。
 */

export interface WarehouseIssuerEnterpriseProfile {
  /** 企业名称 */
  companyName: string;
  /** 企业编码（统一社会信用代码，18 位） */
  companyCode: string;
  /** 企业证照（模拟上传：文件名 + 大小） */
  certificate: {
    fileName: string;
    size?: number;
    uploadedAt: string;
  };
  /** 联系邮箱（V9.20：企业信息第四项，需邮箱验证码验证后归档） */
  contactEmail: string;
  /** 提交完善的时间 */
  completedAt: string;
}

const STORAGE_KEY = 'starrysea_warehouse_issuer_profile';
const EVENT = 'starrysea-warehouse-issuer-profile-changed';

/** 统一社会信用代码格式：18 位（数字 + 大写字母，不含 I/O/Z/S/V） */
const USCC_REGEX = /^[0-9A-HJ-NPQRTUWXY]{18}$/;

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

/** 是否已完成企业信息完善（四项齐全——V9.20 起含联系邮箱） */
export function hasWarehouseIssuerProfile(): boolean {
  const p = getWarehouseIssuerProfile();
  return Boolean(p && p.companyName.trim() && p.companyCode.trim() && p.certificate?.fileName?.trim() && p.contactEmail?.trim());
}

/** 保存企业信息（四项校验通过后调用） */
export function saveWarehouseIssuerProfile(input: Omit<WarehouseIssuerEnterpriseProfile, 'completedAt'>): WarehouseIssuerEnterpriseProfile {
  const record: WarehouseIssuerEnterpriseProfile = {
    ...input,
    contactEmail: input.contactEmail.trim().toLowerCase(),
    certificate: { ...input.certificate, uploadedAt: new Date().toISOString() },
    completedAt: new Date().toISOString(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { updatedAt: record.completedAt } }));
  return record;
}

/** 清除企业信息（演示重置用） */
export function resetWarehouseIssuerProfile() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { updatedAt: new Date().toISOString() } }));
}

/** 统一社会信用代码格式校验（18 位 + 校验位规则简化版） */
export function isValidCompanyCode(code: string): boolean {
  return USCC_REGEX.test(code.trim().toUpperCase());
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
