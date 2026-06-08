'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { useAuth } from '@/contexts/auth-context';
import { useDemoMode } from '@/contexts/demo-mode-context';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { isLoading, isAdmin } = useAuth();
  const { currentRole } = useDemoMode();
  const isLoginPage = pathname === '/admin/login';
  
  // Allow access in demo mode (admin role) or if user is admin
  const hasAccess = currentRole === 'admin' || isAdmin;
  
  // Redirect to login if not admin (except on login page)
  useEffect(() => {
    if (!isLoading && !hasAccess && !isLoginPage) {
      router.push('/admin/login');
    }
  }, [isLoading, hasAccess, router, isLoginPage]);
  
  // Show loading while checking auth (except on login page)
  if (isLoading || (!hasAccess && !isLoginPage)) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">加载中...</p>
        </div>
      </div>
    );
  }
  
  // Allow login page without admin check
  if (isLoginPage) {
    return <>{children}</>;
  }
  
  return (
    <AppShell>
      {children}
    </AppShell>
  );
}
