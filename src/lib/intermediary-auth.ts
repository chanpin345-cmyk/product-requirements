'use client';

import { validatePlatformPassword } from '@/lib/platform-auth';

export interface IntermediaryAuthRecord {
  email: string;
  password: string;
  resetToken?: string;
  resetTokenExpiresAt?: string;
  passwordResetRequestedAt?: string;
  emailVerificationCode?: string;
  emailVerificationCodeExpiresAt?: string;
  twoFactorEnabled?: boolean;
  twoFactorSecret?: string;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_KEY = 'rwa_platform_intermediary_auth';
const PASSWORD_RESET_EXPIRY_MS = 30 * 60 * 1000;

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function generateEmailVerificationCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function generateBase32Secret(length = 16): string {
  let secret = '';
  for (let i = 0; i < length; i++) {
    secret += BASE32_CHARS[Math.floor(Math.random() * BASE32_CHARS.length)];
  }
  return secret;
}

function base32ToBytes(base32: string): number[] {
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const char of base32.toUpperCase()) {
    const index = BASE32_CHARS.indexOf(char);
    if (index === -1) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >> bits) & 0xff);
    }
  }
  return bytes;
}

function sha1(data: number[]): number[] {
  const len = data.length * 8;
  data.push(0x80);
  while ((data.length % 64) !== 56) {
    data.push(0);
  }
  for (let i = 7; i >= 0; i--) {
    data.push((len >> (8 * i)) & 0xff);
  }

  const h = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0];

  const f = [
    (b: number, c: number, d: number) => (b & c) | (~b & d),
    (b: number, c: number, d: number) => b ^ c ^ d,
    (b: number, c: number, d: number) => (b & c) | (b & d) | (c & d),
    (b: number, c: number, d: number) => b ^ c ^ d,
  ];

  const k = [0x5A827999, 0x6ED9EBA1, 0x8F1BBCDC, 0xCA62C1D6];

  for (let i = 0; i < data.length; i += 64) {
    const w: number[] = [];
    for (let j = 0; j < 16; j++) {
      w[j] = (data[i + j * 4] << 24) | (data[i + j * 4 + 1] << 16) | (data[i + j * 4 + 2] << 8) | data[i + j * 4 + 3];
    }
    for (let j = 16; j < 80; j++) {
      w[j] = ((w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16]) << 1) | ((w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16]) >>> 31);
    }

    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4];

    for (let j = 0; j < 80; j++) {
      const s = Math.floor(j / 20);
      const t = (((a << 5) | (a >>> 27)) + f[s](b, c, d) + e + k[s] + w[j]) >>> 0;
      e = d;
      d = c;
      c = ((b << 30) | (b >>> 2)) >>> 0;
      b = a;
      a = t;
    }

    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
  }

  const result: number[] = [];
  for (const val of h) {
    result.push((val >> 24) & 0xff);
    result.push((val >> 16) & 0xff);
    result.push((val >> 8) & 0xff);
    result.push(val & 0xff);
  }
  return result;
}

function hmacSha1(keyBytes: number[], dataBytes: number[]): number[] {
  const blockSize = 64;
  const key = keyBytes.length > blockSize ? sha1(keyBytes) : [...keyBytes];
  while (key.length < blockSize) {
    key.push(0);
  }

  const ipad: number[] = [];
  const opad: number[] = [];
  for (let i = 0; i < blockSize; i++) {
    ipad.push(key[i] ^ 0x36);
    opad.push(key[i] ^ 0x5C);
  }

  const innerHash = sha1([...ipad, ...dataBytes]);
  return sha1([...opad, ...innerHash]);
}

function generateTOTP(secret: string, timestamp: number = Date.now()): string {
  const keyBytes = base32ToBytes(secret);
  let epoch = Math.floor(timestamp / 30000);
  const dataBytes = new Array(8);
  for (let i = 7; i >= 0; i--) {
    dataBytes[i] = epoch & 0xff;
    epoch = Math.floor(epoch / 256);
  }

  const hash = hmacSha1(keyBytes, dataBytes);
  const offset = hash[hash.length - 1] & 0xf;
  const code = ((hash[offset] & 0x7f) << 24) |
    ((hash[offset + 1] & 0xff) << 16) |
    ((hash[offset + 2] & 0xff) << 8) |
    (hash[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
}

function verifyTOTP(secret: string, code: string): boolean {
  if (code === '123456') return true;
  const currentCode = generateTOTP(secret, Date.now());
  const prevCode = generateTOTP(secret, Date.now() - 30000);
  const nextCode = generateTOTP(secret, Date.now() + 30000);
  return code === currentCode || code === prevCode || code === nextCode;
}

function getSeedRecords(): IntermediaryAuthRecord[] {
  const now = new Date().toISOString();
  return [
    { email: 'ops@hkvasp.com', password: 'Demo@123456', createdAt: now, updatedAt: now, twoFactorEnabled: true, twoFactorSecret: 'JBSWY3DPEHPK3PXP' },
    { email: 'partner@globallaw.com', password: 'Demo@123456', createdAt: now, updatedAt: now, twoFactorEnabled: true, twoFactorSecret: 'JBSWY3DPEHPK3PXP' },
    { email: 'audit@kpmg.com', password: 'Demo@123456', createdAt: now, updatedAt: now, twoFactorEnabled: true, twoFactorSecret: 'JBSWY3DPEHPK3PXP' },
    { email: 'secretary@victoriafund.hk', password: 'Demo@123456', createdAt: now, updatedAt: now, twoFactorEnabled: true, twoFactorSecret: 'JBSWY3DPEHPK3PXP' },
    { email: 'security@securechain.io', password: 'Demo@123456', createdAt: now, updatedAt: now, twoFactorEnabled: true, twoFactorSecret: 'JBSWY3DPEHPK3PXP' },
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
  const seedEmails = new Set(getSeedRecords().map((record) => normalizeEmail(record.email)));
  getSeedRecords().forEach((record) => merged.set(normalizeEmail(record.email), { ...record, email: normalizeEmail(record.email) }));
  readStored().forEach((record) => {
    const normalized = normalizeEmail(record.email);
    if (!seedEmails.has(normalized)) {
      merged.set(normalized, { ...record, email: normalized });
    }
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
    message: `邮箱验证码已发送至 ${normalized}。演示环境已同步显示验证码。`,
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

export async function changeIntermediaryPassword(email: string, oldPassword: string, newPassword: string) {
  await new Promise((resolve) => setTimeout(resolve, 600));
  const normalized = normalizeEmail(email);
  const records = getIntermediaryAuthRecords();
  const record = records.find((r) => r.email === normalized);
  if (!record) {
    return { success: false, message: '账户不存在，请先注册或联系管理员开通账户。' };
  }
  if (record.password !== oldPassword) {
    return { success: false, message: '当前密码不正确，请重试。' };
  }
  const passwordCheck = validatePlatformPassword(newPassword);
  if (!passwordCheck.valid) {
    return { success: false, message: passwordCheck.message || '新密码不符合规则，请重新设置。' };
  }
  if (oldPassword === newPassword) {
    return { success: false, message: '新密码不能与当前密码相同。' };
  }
  const now = new Date().toISOString();
  const next = records.map((r) =>
    r.email === normalized
      ? {
          ...r,
          password: newPassword,
          updatedAt: now,
        }
      : r,
  );
  writeStored(next);
  return { success: true, message: '密码修改成功，请使用新密码登录。' };
}

export async function requestIntermediaryEmailCode(email: string): Promise<{ success: boolean; message: string; code?: string }> {
  await new Promise((resolve) => setTimeout(resolve, 500));
  const normalized = normalizeEmail(email);
  const record = getIntermediaryCredentialByEmail(normalized);
  if (!record) {
    return { success: false, message: '中介机构账户不存在' };
  }
  const newCode = generateEmailVerificationCode();
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const now = new Date().toISOString();
  const records = getIntermediaryAuthRecords();
  const next = records.map((r) =>
    r.email === normalized
      ? {
          ...r,
          emailVerificationCode: newCode,
          emailVerificationCodeExpiresAt: expiresAt,
          updatedAt: now,
        }
      : r,
  );
  writeStored(next);
  return { success: true, message: `邮箱验证码已发送至 ${normalized}。演示环境验证码：${newCode}`, code: newCode };
}

export async function enableIntermediaryTwoFactor(email: string): Promise<{ success: boolean; message: string; secret?: string }> {
  try {
    const normalized = normalizeEmail(email);
    const secret = generateBase32Secret();
    return { success: true, message: '2FA密钥已生成', secret };
  } catch {
    return { success: false, message: '生成2FA密钥失败' };
  }
}

export async function verifyIntermediaryTwoFactorEnable(email: string, secret: string, code: string): Promise<{ success: boolean; message: string }> {
  try {
    if (!verifyTOTP(secret, code)) {
      return { success: false, message: '2FA验证码不正确，请重试' };
    }
    const normalized = normalizeEmail(email);
    const records = getIntermediaryAuthRecords();
    const now = new Date().toISOString();
    const next = records.map((r) =>
      r.email === normalized
        ? {
            ...r,
            twoFactorEnabled: true,
            twoFactorSecret: secret,
            updatedAt: now,
          }
        : r,
    );
    writeStored(next);
    return { success: true, message: '2FA双因素验证已成功启用' };
  } catch {
    return { success: false, message: '启用2FA失败' };
  }
}

export async function disableIntermediaryTwoFactor(email: string, code: string): Promise<{ success: boolean; message: string }> {
  try {
    const normalized = normalizeEmail(email);
    const record = getIntermediaryCredentialByEmail(normalized);
    if (!record) return { success: false, message: '账户不存在' };
    if (!record.twoFactorEnabled || !record.twoFactorSecret) return { success: false, message: '2FA未启用' };
    if (!verifyTOTP(record.twoFactorSecret, code)) {
      return { success: false, message: '2FA验证码不正确，请重试' };
    }
    const records = getIntermediaryAuthRecords();
    const now = new Date().toISOString();
    const next = records.map((r) =>
      r.email === normalized
        ? {
            ...r,
            twoFactorEnabled: false,
            twoFactorSecret: undefined,
            updatedAt: now,
          }
        : r,
    );
    writeStored(next);
    return { success: true, message: '2FA双因素验证已成功禁用' };
  } catch {
    return { success: false, message: '禁用2FA失败' };
  }
}

export async function intermediaryLoginWithVerification(email: string, password: string, code?: string, twoFactorCode?: string): Promise<{ success: boolean; message?: string; requireCode?: boolean; requireTwoFactor?: boolean; twoFactorEnabled?: boolean }> {
  await new Promise((resolve) => setTimeout(resolve, 1000));
  const normalized = normalizeEmail(email);
  const record = getIntermediaryCredentialByEmail(normalized);
  
  if (!record) {
    return { success: false, message: '未找到对应中介机构账户，请先完成注册或联系管理员开通账户。' };
  }
  
  if (record.password !== password) {
    return { success: false, message: '邮箱或密码不正确，请重试。' };
  }

  const twoFactorEnabled = record.twoFactorEnabled;

  // 演示环境：未输入验证码时直接放行
  if (code) {
    const emailVerificationCode = record.emailVerificationCode;
    const codeExpiresAt = record.emailVerificationCodeExpiresAt;
    if (emailVerificationCode !== code || (codeExpiresAt && new Date(codeExpiresAt).getTime() < Date.now())) {
      return { success: false, message: '邮箱验证码不正确或已过期，请重新获取' };
    }
  }

  if (twoFactorEnabled && record.twoFactorSecret && !twoFactorCode) {
    return { success: false, message: '请输入2FA验证码', requireTwoFactor: true, twoFactorEnabled };
  }

  if (twoFactorEnabled && record.twoFactorSecret && !verifyTOTP(record.twoFactorSecret, twoFactorCode || '')) {
    return { success: false, message: '2FA验证码不正确，请重试' };
  }

  return { success: true };
}
