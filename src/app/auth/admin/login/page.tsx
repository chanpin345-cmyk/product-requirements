'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Shield, Eye, EyeOff, LogIn, AlertCircle } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { PLATFORM_PASSWORD_RULE_HINT } from '@/lib/platform-auth';

export default function AdminLoginPage() {
  const router = useRouter();
  const { adminLogin } = useAuth();
  const [email, setEmail] = useState('superadmin@rwa.com');
  const [password, setPassword] = useState('Admin@2026');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminLogin(email.trim(), password);
      if (!result.success) {
        setError(result.message || '登录失败，请检查邮箱和密码');
        return;
      }
      router.push('/admin');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 p-3 bg-blue-100 rounded-full w-fit">
            <Shield className="h-8 w-8 text-blue-600" />
          </div>
          <CardTitle className="text-2xl">管理后台登录</CardTitle>
          <p className="text-sm text-gray-500 mt-1">RWA Tokenization Platform - Admin Portal</p>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">邮箱</label>
              <Input
                type="email"
                value={email}
                onChange={e => { setEmail(e.target.value); if (error) setError(null); }}
                placeholder="admin@rwa-platform.com"
              />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">密码</label>
                <Link href="/auth/admin/forgot-password" className="text-sm text-blue-600 hover:underline">
                  忘记密码？
                </Link>
              </div>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => { setPassword(e.target.value); if (error) setError(null); }}
                  placeholder="输入密码"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1 text-xs text-gray-500">{PLATFORM_PASSWORD_RULE_HINT}</p>
            </div>
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2 text-red-700 text-sm">
                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                {error}
              </div>
            )}
            <Button className="w-full" onClick={handleLogin} disabled={loading}>
              <LogIn className="h-4 w-4 mr-2" />{loading ? '登录中...' : '登录'}
            </Button>
            <div className="text-center">
              <p className="text-sm text-gray-500">
                还没有账户？{' '}
                <Link href="/auth/admin/register" className="text-blue-600 hover:underline">注册申请</Link>
              </p>
            </div>
            <div className="border-t pt-3">
              <p className="text-xs text-gray-400 text-center mb-2">演示账号（点击自动填充）</p>
              <div className="grid grid-cols-2 gap-2">
                <Button size="sm" variant="outline" onClick={() => { setEmail('superadmin@rwa.com'); setPassword('Admin@2026'); setError(null); }} className="text-xs">
                  超级管理员
                </Button>
                <Button size="sm" variant="outline" onClick={() => { setEmail('compliance@rwa.com'); setPassword('Admin@2026'); setError(null); }} className="text-xs">
                  合规经理
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
