'use client';

import { getIntermediaryByEmail, type Intermediary, type IntermediaryType } from '@/lib/intermediary-utils';
import type { DemoRole } from '@/contexts/demo-mode-context';

const STORAGE_KEY = 'rwa_platform_current_intermediary_session';
const DEMO_ROLE_KEY = 'rwa_demo_role';

const DEMO_INTERMEDIARY_EMAILS = [
  'contact@hkvasp.com',
  'ops@hkvasp.com',
  'info@sgvaml.com',
  'partner@globallaw.com',
  'audit@kpmg.com',
  'secretary@victoriafund.hk',
  'security@securechain.io',
  'tech@chaincontract.io',
];

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export interface IntermediarySession {
  email: string;
}

function getDemoIntermediaryEmailByRole(role: DemoRole | null): string | null {
  switch (role) {
    case 'intermediary_contract_tech':
      return 'tech@chaincontract.io';
      return 'tech@chaincontract.io';
    default:
      return null;
  }
}

export function saveCurrentIntermediarySession(email: string) {
  if (typeof window === 'undefined') return;
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ email: normalizedEmail } satisfies IntermediarySession));
}

export function getCurrentIntermediarySession(): IntermediarySession | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as IntermediarySession;
      if (parsed?.email) {
        return { email: normalizeEmail(parsed.email) };
      }
    } catch {
      // fall through to demo-role fallback
    }
  }

  const currentRole = (localStorage.getItem(DEMO_ROLE_KEY) as DemoRole | null) || null;
  const fallbackEmail = getDemoIntermediaryEmailByRole(currentRole);
  return fallbackEmail ? { email: normalizeEmail(fallbackEmail) } : null;
}

export function clearCurrentIntermediarySession() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
}

export function getCurrentIntermediaryRecord(): Intermediary | null {
  const session = getCurrentIntermediarySession();
  return session?.email ? getIntermediaryByEmail(session.email) : null;
}

export function isDemoIntermediaryEmail(email: string) {
  return DEMO_INTERMEDIARY_EMAILS.includes(normalizeEmail(email));
}

export function isCustomRegisteredIntermediary(email: string) {
  return Boolean(email) && !isDemoIntermediaryEmail(email);
}

export function mapIntermediaryTypeToDemoRole(type: IntermediaryType): DemoRole {
  // 纯仓单项目：仅合约技术服务机构有演示身份，其余类型统一回落
  if (type === 'contract_tech_firm') return 'intermediary_contract_tech';
  return 'intermediary_contract_tech';
}
