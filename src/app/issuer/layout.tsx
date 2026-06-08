'use client';

import { useDemoMode } from '@/contexts/demo-mode-context';
import { AppShell } from '@/components/layout/app-shell';

export default function IssuerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { demoModeEnabled, currentRole } = useDemoMode();
  
  // In demo mode with issuer role, show full layout
  const isDemoIssuer = demoModeEnabled && currentRole?.startsWith('issuer');
  
  return (
    <AppShell>
      {children}
    </AppShell>
  );
}
