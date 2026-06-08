'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth, INVESTOR_TYPE_CONFIG } from '@/contexts/auth-context';
import { Loader2, AlertTriangle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface KYCProtectedRouteProps {
  children: React.ReactNode;
  requiredInvestorType?: 'retail' | 'accredited' | 'institutional';
  redirectTo?: string;
}

/**
 * KYCProtectedRoute - 检查用户KYC/KYB认证状态的保护组件
 * 
 * 功能：
 * 1. 检查用户是否已登录
 * 2. 检查用户的KYC/KYB认证状态
 * 3. 检查用户的投资者类型是否符合要求
 * 4. 未登录用户重定向到登录页
 * 5. 未认证或认证不通过用户重定向到认证页面
 */
export function KYCProtectedRoute({ 
  children, 
  requiredInvestorType = 'retail',
  redirectTo = '/auth/investor/login' 
}: KYCProtectedRouteProps) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const router = useRouter();

  const requiredConfig = INVESTOR_TYPE_CONFIG[requiredInvestorType];

  // 检查认证状态
  const getAuthStatus = () => {
    if (!user) return 'not_logged_in';
    
    // 检查KYC状态
    const kycStatuses = user.kycStatus;
    if (kycStatuses === 'rejected') return 'rejected';
    
    // 检查是否需要升级投资者类型
    const typeHierarchy: Record<string, number> = { retail: 0, accredited: 1, institutional: 2 };
    const userLevel = typeHierarchy[user.investorType] ?? 0;
    const requiredLevel = typeHierarchy[requiredInvestorType] ?? 0;
    
    if (userLevel < requiredLevel) return 'type_insufficient';
    
    // 检查KYC/KYB是否达到当前业务要求。
    // 认购等投资动作要求合格投资者时，基础 KYC 不能替代资产认证。
    const verifiedByRequirement: Record<string, string[]> = {
      retail: ['basic_verified', 'accredited_verified', 'kyb_verified'],
      accredited: ['accredited_verified', 'kyb_verified'],
      institutional: ['kyb_verified'],
    };
    if (!verifiedByRequirement[requiredInvestorType].includes(kycStatuses)) return 'kyc_pending';
    
    return 'approved';
  };

  const authStatus = user ? getAuthStatus() : 'not_logged_in';

  useEffect(() => {
    if (isLoading) return;

    // 未登录，跳转到登录页
    if (!isAuthenticated) {
      sessionStorage.setItem('redirectAfterLogin', window.location.pathname);
      router.push(redirectTo);
      return;
    }

    // 根据认证状态重定向
    switch (authStatus) {
      case 'not_logged_in':
        sessionStorage.setItem('redirectAfterLogin', window.location.pathname);
        router.push(redirectTo);
        break;
      case 'rejected':
        router.push('/auth/investor/kyc?status=rejected');
        break;
      case 'kyc_pending':
        router.push('/auth/investor/kyc?status=pending');
        break;
      case 'type_insufficient':
        router.push('/auth/investor/upgrade');
        break;
    }
  }, [isAuthenticated, isLoading, authStatus, redirectTo, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto" />
          <p className="mt-4 text-gray-500">加载中...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // 等待重定向
  }

  // 显示认证状态提示
  if (authStatus !== 'approved') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="h-8 w-8 text-amber-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">
              {authStatus === 'rejected' && '认证申请被拒绝'}
              {authStatus === 'kyc_pending' && '身份认证待审核'}
              {authStatus === 'type_insufficient' && '投资者类型不足'}
            </h2>
            <p className="text-gray-500 mb-6">
              {authStatus === 'rejected' && '您的身份认证申请已被拒绝，请重新提交认证材料。'}
              {authStatus === 'kyc_pending' && '您需要完成身份认证才能进行投资操作。'}
              {authStatus === 'type_insufficient' && `此投资产品需要${requiredConfig?.label}身份，您当前的身份无法访问。`}
            </p>
            <Button 
              onClick={() => {
                if (authStatus === 'rejected' || authStatus === 'kyc_pending') {
                  router.push('/auth/investor/kyc');
                } else if (authStatus === 'type_insufficient') {
                  router.push('/auth/investor/upgrade');
                }
              }}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              {authStatus === 'rejected' && '重新提交认证'}
              {authStatus === 'kyc_pending' && '查看认证进度'}
              {authStatus === 'type_insufficient' && '升级投资者类型'}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
