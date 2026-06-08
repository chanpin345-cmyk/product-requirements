'use client';

import { validatePlatformPassword } from '@/lib/platform-auth';

export interface IntermediaryAuthRecord {
  email: string;
  password: string;
  resetToken?: string;
  resetTokenExpiresAt?: string;
  passwordResetRequestedAt?: string;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = 'rwa_platform_intermediary_auth';
const PASSWORD_RESET_EXPIRY_MS = 30 * 60 * 1000;

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function getSeedRecords(): IntermediaryAuthRecord[] {
  const now = new Date().toISOString();
  return [
    { email: 'ops@hkvasp.com', password: 'Demo@123456', createdAt: now, updatedAt: now },
    { email: 'partner@globallaw.com', password: 'Demo@123456', createdAt: now, updatedAt: now },
    { email: 'audit@kpmg.com', password: 'Demo@123456', createdAt: now, updatedAt: now },
    { email: 'secretary@victoriafund.hk', password: 'Demo@123456', createdAt: now, updatedAt: now },
    { email: 'security@securechain.io', password: 'Demo@123456', createdAt: now, updatedAt: now },
  ];
}

function readStored(): IntermediaryAuthRecord[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as IntermediaryAuthRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStored(records: IntermediaryAuthRecord[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

export function getIntermediaryAuthRecords(): IntermediaryAuthRecord[] {
  const merged = new Map<string, IntermediaryAuthRecord>();
  getSeedRecords().forEach((record) => merged.set(normalizeEmail(record.email), { ...record, email: normalizeEmail(record.email) }));
  readStored().forEach((record) => {
    merged.set(normalizeEmail(record.email), { ...record, email: normalizeEmail(record.email) });
  });
  const next = Array.from(merged.values());
  writeStored(next);
  return next;
}

export function getIntermediaryCredentialByEmail(email: string): IntermediaryAuthRecord | null {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;
  return getIntermediaryAuthRecords().find((record) => record.email === normalized) || null;
}

export function upsertIntermediaryCredential(email: string, password: string) {
  const normalized = normalizeEmail(email);
  if (!normalized) return;
  const now = new Date().toISOString();
  const records = getIntermediaryAuthRecords();
  const existingIndex = records.findIndex((record) => record.email === normalized);
  const next: IntermediaryAuthRecord = {
    ...(existingIndex >= 0 ? records[existingIndex] : { createdAt: now }),
    email: normalized,
    password,
    updatedAt: now,
  } as IntermediaryAuthRecord;
  const updated = existingIndex >= 0 ? records.map((r, i) => (i === existingIndex ? next : r)) : [...records, next];
  writeStored(updated);
}

export async function requestIntermediaryPasswordReset(email: string) {
  await new Promise((resolve) => setTimeout(resolve, 600));
  const normalized = normalizeEmail(email);
  const record = getIntermediaryCredentialByEmail(normalized);
  if (!record) {
    return { success: false, message: '未找到对应中介机构账户，请检查邮箱或先完成注册。', emailExists: false as const };
  }
  const token = String(Math.floor(100000 + Math.random() * 900000));
  const now = new Date().toISOString();
  upsertIntermediaryCredential(normalized, record.password);
  const records = getIntermediaryAuthRecords();
  const next = records.map((r) =>
    r.email === normalized
      ? {
          ...r,
          resetToken: token,
          resetTokenExpiresAt: new Date(Date.now() + PASSWORD_RESET_EXPIRY_MS).toISOString(),
          passwordResetRequestedAt: now,
          updatedAt: now,
        }
      : r,
  );
  writeStored(next);
  return {
    success: true,
    message: `重置链接已发送至 ${normalized}。演示环境已同步生成验证码。`,
    token,
    emailExists: true as const,
  };
}

export function validateIntermediaryResetToken(token: string) {
  if (!token) return { valid: false, message: '缺少重置验证码，请重新发起找回密码。' };
  const matched = getIntermediaryAuthRecords().find((r) => r.resetToken === token);
  if (!matched) return { valid: false, message: '验证码不存在或已失效，请重新发起找回密码。' };
  if (!matched.resetTokenExpiresAt || new Date(matched.resetTokenExpiresAt).getTime() < Date.now()) {
    return { valid: false, message: '验证码已过期，请重新发起找回密码。' };
  }
  return { valid: true, email: matched.email };
}

export async function resetIntermediaryPassword(token: string, nextPassword: string) {
  await new Promise((resolve) => setTimeout(resolve, 600));
  const passwordCheck = validatePlatformPassword(nextPassword);
  if (!passwordCheck.valid) {
    return { success: false, message: passwordCheck.message || '新密码不符合规则，请重新设置。' };
  }
  const validation = validateIntermediaryResetToken(token);
  if (!validation.valid || !validation.email) {
    return { success: false, message: validation.message || '验证码无效，请重新申请。' };
  }
  const normalized = normalizeEmail(validation.email);
  const records = getIntermediaryAuthRecords();
  const now = new Date().toISOString();
  const next = records.map((r) =>
    r.email === normalized
      ? {
          ...r,
          password: nextPassword,
          resetToken: undefined,
          resetTokenExpiresAt: undefined,
          passwordResetRequestedAt: undefined,
          updatedAt: now,
        }
      : r,
  );
  writeStored(next);
  return { success: true, message: '新密码已设置成功，请使用新密码重新登录。' };
}

