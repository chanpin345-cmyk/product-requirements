'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, Loader2, Shield, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/auth-context';
import { getDefaultAdminLoginForm, isDemoFormAutoFillEnabled } from '@/lib/demo-form-defaults';

export default function AdminLoginPage() {
  const router = useRouter();
  const { adminLogin } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState(() => (
    isDemoFormAutoFillEnabled() ? getDefaultAdminLoginForm() : { email: '', password: '' }
  ));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    
    try {
      const result = await adminLogin(formData.email, formData.password);
      if (!result.success) {
        setError(result.message || '登录失败，请检查邮箱和密码');
        return;
      }
      router.push('/admin');
    } catch {
      setError('登录失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-indigo-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md border-0 shadow-xl">
        <CardHeader className="space-y-1 text-center pb-2">
          <div className="mx-auto mb-2">
            <div className="h-12 w-12 bg-purple-100 rounded-xl flex items-center justify-center">
              <Shield className="h-6 w-6 text-purple-600" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold">管理员登录</CardTitle>
          <CardDescription>平台管理后台入口</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-2 text-red-700 text-sm">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className={cn(
              'rounded-lg border p-2 text-xs',
              'bg-purple-50 text-purple-700 border-purple-200'
            )}>
              演示模式已预填管理员账号，可直接点击登录
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">管理员邮箱</Label>
              <Input 
                id="email" 
                type="email" 
                placeholder="admin@rwa.com" 
                className="h-12" 
                value={formData.email} 
                onChange={(e) => setFormData({ ...formData, email: e.target.value })} 
                required 
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">密码</Label>
                <Link href="/auth/admin/forgot-password" className="text-sm text-purple-600 hover:underline">
                  忘记密码？
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input 
                  id="password" 
                  type={showPassword ? 'text' : 'password'} 
                  className="pl-10 pr-10 h-12" 
                  value={formData.password} 
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })} 
                  required 
                />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)} 
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            
            <Button 
              type="submit" 
              className="w-full h-12 bg-purple-600 hover:bg-purple-700"
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                '登录'
              )}
            </Button>
          </form>
          
          <div className="space-y-3 pt-2 text-center text-sm text-gray-500 border-t">
            <p>
              还没有管理员账户？
              <Link href="/auth/admin/register" className="ml-1 font-medium text-purple-600 hover:underline">
                立即注册
              </Link>
            </p>
            <Link href="/" className="inline-flex hover:text-gray-700">
              返回首页
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
