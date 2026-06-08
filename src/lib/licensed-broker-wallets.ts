'use client';

import { useEffect, useState } from 'react';
import type { LicensedWallet } from '@/app/intermediary/operations/_licensed-broker-shared';

export interface LicensedBrokerWalletPackage {
  assetId: string;
  wallets: LicensedWallet[];
  lastUpdatedAt: string;
  lastUpdatedBy: string;
}

const STORAGE_KEY = 'starrysea_licensed_broker_wallet_packages';
const EVENT_NAME = 'starrysea-licensed-broker-wallet-packages-changed';

function nowIso() {
  return new Date().toISOString();
}

function readPackages(): LicensedBrokerWalletPackage[] {
  if (typeof window === 'undefined') return [];
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as LicensedBrokerWalletPackage[];
  } catch {
    return [];
  }
}

function writePackages(packages: LicensedBrokerWalletPackage[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(packages));
}

function emitChange(assetId: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { assetId, updatedAt: nowIso() } }));
}

export function getStoredLicensedBrokerWalletPackages() {
  return readPackages();
}

export function getLicensedBrokerWalletPackage(assetId: string) {
  return readPackages().find((entry) => entry.assetId === assetId) || null;
}

export function upsertLicensedBrokerWalletPackage(
  assetId: string,
  wallets: LicensedWallet[],
  updatedBy: string,
) {
  const packages = readPackages();
  const next: LicensedBrokerWalletPackage = {
    assetId,
    wallets,
    lastUpdatedAt: nowIso(),
    lastUpdatedBy: updatedBy,
  };
  const index = packages.findIndex((entry) => entry.assetId === assetId);
  const merged = [...packages];
  if (index >= 0) merged[index] = next;
  else merged.push(next);
  writePackages(merged);
  emitChange(assetId);
  return next;
}

export function useLicensedBrokerWalletPackageSignal() {
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const onChange = () => setVersion((prev) => prev + 1);
    window.addEventListener(EVENT_NAME, onChange);
    window.addEventListener('storage', onChange);
    return () => {
      window.removeEventListener(EVENT_NAME, onChange);
      window.removeEventListener('storage', onChange);
    };
  }, []);

  return version;
}
