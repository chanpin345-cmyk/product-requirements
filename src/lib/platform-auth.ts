'use client';

const INVESTOR_STORAGE_KEY = 'rwa_platform_investors';
const ISSUER_STORAGE_KEY = 'rwa_platform_issuers';
const INTERMEDIARIES_STORAGE_KEY = 'rwa_platform_intermediaries';
const ADMIN_REGISTRATION_STORAGE_KEY = 'rwa_platform_admin_registrations';
const ADMIN_USERS_STORAGE_KEY = 'rwa_platform_admin_users';
const PENDING_ISSUER_REGISTRATION_KEY = 'rwa_platform_pending_registration';
const REGISTRATION_VERIFICATION_STORAGE_KEY = 'rwa_platform_registration_verifications';
const REGISTRATION_VERIFICATION_EXPIRY_MS = 10 * 60 * 1000;

const SEEDED_INVESTOR_EMAILS = [
  'demo-investor@starrysea.com',
  'accredited-investor@starrysea.com',
  'institutional-investor@starrysea.com',
];

const SEEDED_ISSUER_EMAILS = [
  'issuer-approved@rwa-platform.com',
  'issuer-pending@rwa-platform.com',
];

const SEEDED_INTERMEDIARY_EMAILS = [
  'contact@hkvasp.com',
  'ops@hkvasp.com',
  'info@sgvaml.com',
  'partner@globallaw.com',
  'audit@kpmg.com',
  'secretary@victoriafund.hk',
  'security@securechain.io',
];

const SEEDED_ADMIN_EMAILS = ['superadmin@rwa.com', 'compliance@rwa.com'];

export const PLATFORM_PASSWORD_RULE_HINT = '密码需为 8-20 位，且同时包含大写字母、小写字母、数字和特殊字符。';

export type PlatformAccountSource = 'investor' | 'issuer' | 'intermediary' | 'admin';

interface PlatformEmailRecord {
  email: string;
  source: PlatformAccountSource;
}

interface AdminRegistrationRecord {
  name: string;
  email: string;
  department: string;
  role: string;
  createdAt: string;
}

interface AdminUserAccountRecord {
  id: string;
  email: string;
  name: string;
  role: 'admin';
  investorType: 'retail';
  kycStatus: 'none';
  password: string;
}

interface PendingIssuerRegistrationRecord {
  email?: string;
}

interface RegistrationVerificationRecord {
  source: PlatformAccountSource;
  email: string;
  code: string;
  expiresAt: string;
  issuedAt: string;
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function readStorageArray<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(key);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as T[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getPlatformEmailRecords(): PlatformEmailRecord[] {
  const investorRecords: PlatformEmailRecord[] = [
    ...SEEDED_INVESTOR_EMAILS.map((email) => ({ email, source: 'investor' as const })),
    ...readStorageArray<{ email?: string }>(INVESTOR_STORAGE_KEY)
      .map((item) => item.email)
      .filter(Boolean)
      .map((email) => ({ email: email as string, source: 'investor' as const })),
  ];

  const issuerRecords: PlatformEmailRecord[] = [
    ...SEEDED_ISSUER_EMAILS.map((email) => ({ email, source: 'issuer' as const })),
    ...readStorageArray<{ email?: string; contactEmail?: string }>(ISSUER_STORAGE_KEY)
      .flatMap((item) => [item.email, item.contactEmail])
      .filter(Boolean)
      .map((email) => ({ email: email as string, source: 'issuer' as const })),
    ...(() => {
      if (typeof window === 'undefined') return [] as PlatformEmailRecord[];
      const raw = localStorage.getItem(PENDING_ISSUER_REGISTRATION_KEY);
      if (!raw) return [] as PlatformEmailRecord[];
      try {
        const parsed = JSON.parse(raw) as PendingIssuerRegistrationRecord;
        return parsed?.email ? [{ email: parsed.email, source: 'issuer' as const }] : [];
      } catch {
        return [] as PlatformEmailRecord[];
      }
    })(),
  ];

  const intermediaryRecords: PlatformEmailRecord[] = [
    ...SEEDED_INTERMEDIARY_EMAILS.map((email) => ({ email, source: 'intermediary' as const })),
    ...readStorageArray<{ contactEmail?: string }>(INTERMEDIARIES_STORAGE_KEY)
      .map((item) => item.contactEmail)
      .filter(Boolean)
      .map((email) => ({ email: email as string, source: 'intermediary' as const })),
  ];

  const adminRecords: PlatformEmailRecord[] = [
    ...SEEDED_ADMIN_EMAILS.map((email) => ({ email, source: 'admin' as const })),
    ...readStorageArray<AdminRegistrationRecord>(ADMIN_REGISTRATION_STORAGE_KEY)
      .map((item) => item.email)
      .filter(Boolean)
      .map((email) => ({ email, source: 'admin' as const })),
    ...readStorageArray<AdminUserAccountRecord>(ADMIN_USERS_STORAGE_KEY)
      .map((item) => item.email)
      .filter(Boolean)
      .map((email) => ({ email, source: 'admin' as const })),
  ];

  return [...investorRecords, ...issuerRecords, ...intermediaryRecords, ...adminRecords];
}

export function getPlatformSourceLabel(source: PlatformAccountSource) {
  switch (source) {
    case 'investor':
      return '投资者账户';
    case 'issuer':
      return '发行方账户';
    case 'intermediary':
      return '中介机构账户';
    case 'admin':
      return '管理后台账户';
    default:
      return '平台账户';
  }
}

export function findPlatformEmailOwner(email: string): PlatformEmailRecord | null {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;
  const deduped = new Map<string, PlatformEmailRecord>();
  getPlatformEmailRecords().forEach((record) => {
    const key = normalizeEmail(record.email);
    if (!deduped.has(key)) {
      deduped.set(key, { ...record, email: key });
    }
  });
  return deduped.get(normalized) || null;
}

export function isPlatformEmailTaken(email: string) {
  return Boolean(findPlatformEmailOwner(email));
}

export function validatePlatformPassword(password: string) {
  if (password.length < 8 || password.length > 20) {
    return { valid: false, message: '密码长度需控制在 8-20 位之间。' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: '密码需包含至少 1 个大写字母。' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, message: '密码需包含至少 1 个小写字母。' };
  }
  if (!/\d/.test(password)) {
    return { valid: false, message: '密码需包含至少 1 个数字。' };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, message: '密码需包含至少 1 个特殊字符。' };
  }
  return { valid: true, message: '' };
}

export function getStoredAdminRegistrations(): AdminRegistrationRecord[] {
  return readStorageArray<AdminRegistrationRecord>(ADMIN_REGISTRATION_STORAGE_KEY);
}

export function saveAdminRegistration(record: AdminRegistrationRecord) {
  if (typeof window === 'undefined') return;
  const registrations = getStoredAdminRegistrations();
  const normalized = normalizeEmail(record.email);
  const next = registrations.filter((item) => normalizeEmail(item.email) !== normalized);
  next.push({ ...record, email: normalized });
  localStorage.setItem(ADMIN_REGISTRATION_STORAGE_KEY, JSON.stringify(next));
}

export function saveAdminUserAccount(record: Omit<AdminUserAccountRecord, 'id' | 'role' | 'investorType' | 'kycStatus'>) {
  if (typeof window === 'undefined') return;
  const admins = readStorageArray<AdminUserAccountRecord>(ADMIN_USERS_STORAGE_KEY);
  const normalized = normalizeEmail(record.email);
  const next = admins.filter((item) => normalizeEmail(item.email) !== normalized);
  next.push({
    id: `admin_${Date.now()}`,
    email: normalized,
    name: record.name,
    role: 'admin',
    investorType: 'retail',
    kycStatus: 'none',
    password: record.password,
  });
  localStorage.setItem(ADMIN_USERS_STORAGE_KEY, JSON.stringify(next));
}

function getRegistrationVerificationRecords() {
  return readStorageArray<RegistrationVerificationRecord>(REGISTRATION_VERIFICATION_STORAGE_KEY);
}

function saveRegistrationVerificationRecords(records: RegistrationVerificationRecord[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(REGISTRATION_VERIFICATION_STORAGE_KEY, JSON.stringify(records));
}

export function requestRegistrationVerificationCode(source: PlatformAccountSource, email: string) {
  const normalized = normalizeEmail(email);
  if (!normalized || !normalized.includes('@')) {
    return { success: false, message: '请输入有效的邮箱地址。', code: undefined };
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const records = getRegistrationVerificationRecords().filter(
    (record) => !(record.source === source && normalizeEmail(record.email) === normalized),
  );
  records.push({
    source,
    email: normalized,
    code,
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + REGISTRATION_VERIFICATION_EXPIRY_MS).toISOString(),
  });
  saveRegistrationVerificationRecords(records);

  return {
    success: true,
    message: `验证码已发送至 ${normalized}。演示环境已在页面显示验证码。`,
    code,
  };
}

export function validateRegistrationVerificationCode(source: PlatformAccountSource, email: string, code: string) {
  const normalized = normalizeEmail(email);
  const normalizedCode = code.trim();
  if (!normalizedCode) {
    return { valid: false, message: '请输入邮箱验证码。' };
  }

  const matched = getRegistrationVerificationRecords().find(
    (record) => record.source === source && normalizeEmail(record.email) === normalized && record.code === normalizedCode,
  );
  if (!matched) {
    return { valid: false, message: '邮箱验证码不正确，请重新输入或重新获取。' };
  }
  if (new Date(matched.expiresAt).getTime() < Date.now()) {
    return { valid: false, message: '邮箱验证码已过期，请重新获取。' };
  }
  return { valid: true, message: '' };
}
