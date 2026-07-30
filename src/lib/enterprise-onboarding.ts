'use client';

export type EnterprisePortal = 'issuer' | 'intermediary';
export type EnterpriseDocType = 'domestic_business_license' | 'overseas_cr_certificate';
export type EnterpriseMaterialType =
  | 'company_certificate'
  | 'authorization_letter'
  | 'authorized_signer_id_front'
  | 'authorized_signer_id_back'
  | 'vasp_license'
  | 'other_license'
  | 'lawyer_credential'
  | 'cpa_credential';

export interface EnterpriseProfileInfo {
  companyName: string;
  companyAddress: string;
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  jurisdiction?: string;
}

export interface EnterpriseOnboardingMaterial {
  type: EnterpriseMaterialType;
  label: string;
  fileName: string;
}

export interface EnterpriseOnboardingRecord {
  portal: EnterprisePortal;
  email: string;
  docType: EnterpriseDocType;
  profile: EnterpriseProfileInfo;
  materials: EnterpriseOnboardingMaterial[];
  uploadedAt: string;
}

const STORAGE_KEY = 'rwa_platform_enterprise_onboarding_records';

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function readRecords(): EnterpriseOnboardingRecord[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as EnterpriseOnboardingRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRecords(records: EnterpriseOnboardingRecord[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

export function getEnterpriseOnboardingRecord(portal: EnterprisePortal, email: string) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) return null;
  return readRecords().find((record) => record.portal === portal && normalizeEmail(record.email) === normalizedEmail) || null;
}

export function hasCompletedEnterpriseOnboarding(portal: EnterprisePortal, email: string) {
  const record = getEnterpriseOnboardingRecord(portal, email);
  return Boolean(record && record.materials.length >= 4);
}

export function saveEnterpriseOnboardingRecord(input: Omit<EnterpriseOnboardingRecord, 'uploadedAt'>) {
  const normalizedEmail = normalizeEmail(input.email);
  if (!normalizedEmail) return;
  const record: EnterpriseOnboardingRecord = {
    ...input,
    email: normalizedEmail,
    uploadedAt: new Date().toISOString(),
  };
  const records = readRecords();
  const next = records.filter(
    (item) => !(item.portal === record.portal && normalizeEmail(item.email) === normalizedEmail),
  );
  next.push(record);
  writeRecords(next);
}

export function getEnterpriseOnboardingCleanupStatus(record: EnterpriseOnboardingRecord | null, registeredAt?: string) {
  if (record && record.materials.length >= 4) {
    return {
      status: 'submitted' as const,
      label: '审核中',
      description: '企业材料已提交，请耐心等待审核，审核将在 3 个工作日内完成。',
    };
  }

  if (!registeredAt) {
    return {
      status: 'missing' as const,
      label: '待提交材料',
      description: '已完成快速注册，尚未补齐企业材料。',
    };
  }

  const registeredAtMs = new Date(registeredAt).getTime();
  if (Number.isNaN(registeredAtMs)) {
    return {
      status: 'missing' as const,
      label: '待提交材料',
      description: '已完成快速注册，尚未补齐企业材料。',
    };
  }

  const diffDays = Math.floor((Date.now() - registeredAtMs) / (1000 * 60 * 60 * 24));
  if (diffDays >= 10) {
    return {
      status: 'invalid' as const,
      label: '超期可清理',
      description: '超过 7-10 天未提交材料且无线下对接，可视为无效用户清理。',
    };
  }

  if (diffDays >= 7) {
    return {
      status: 'expiring' as const,
      label: '临近清理',
      description: '已接近 7-10 天未提交阈值，请尽快补齐材料或转线下跟进。',
    };
  }

  return {
    status: 'missing' as const,
    label: '待提交材料',
    description: '已完成快速注册，等待首次登录补齐企业材料。',
  };
}
