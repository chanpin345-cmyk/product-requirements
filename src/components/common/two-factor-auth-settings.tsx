'use client';

import { useState, useCallback, useMemo } from 'react';
import { Fingerprint, Copy, AlertTriangle, CheckCircle2, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Alert,
  AlertDescription,
} from '@/components/ui/alert';
import { cn } from '@/lib/utils';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { useAuth } from '@/contexts/auth-context';
import {
  verifyIntermediaryTwoFactorEnable,
  disableIntermediaryTwoFactor,
} from '@/lib/intermediary-auth';
import { getStoredIntermediaries } from '@/lib/intermediary-utils';

interface TwoFactorAuthSettingsProps {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  email?: string;
  className?: string;
}

type PortalType = 'investor' | 'issuer' | 'admin' | 'intermediary';

function detectPortalType(email?: string): PortalType {
  if (!email) return 'investor';
  const normalized = email.trim().toLowerCase();
  const isIntermediary = getStoredIntermediaries().some(
    (item) => item.contactEmail.trim().toLowerCase() === normalized,
  );
  if (isIntermediary) return 'intermediary';
  if (normalized.includes('admin')) return 'admin';
  if (normalized.includes('issuer')) return 'issuer';
  return 'investor';
}

export function TwoFactorAuthSettings({ enabled, onEnabledChange, email, className }: TwoFactorAuthSettingsProps) {
  const { demoModeEnabled } = useDemoMode();
  const { verifyTwoFactorEnable, disableTwoFactor } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [twoFAKey, setTwoFAKey] = useState('');
  const [twoFACode, setTwoFACode] = useState('');
  const [twoFAError, setTwoFAError] = useState('');
  const [twoFAStep, setTwoFAStep] = useState<'setup' | 'verify'>('setup');
  const [verifying, setVerifying] = useState(false);

  const qrPattern = useMemo(() => {
    const size = 25;
    const pattern: boolean[][] = [];
    let seed = 0;
    for (let i = 0; i < twoFAKey.length; i++) {
      seed += twoFAKey.charCodeAt(i) * (i + 1);
    }
    for (let i = 0; i < size; i++) {
      pattern[i] = [];
      for (let j = 0; j < size; j++) {
        const isFinder = 
          (i < 7 && j < 7) || 
          (i < 7 && j >= size - 7) || 
          (i >= size - 7 && j < 7);
        const isAlign = i >= size - 9 && i <= size - 3 && j >= size - 9 && j <= size - 3;
        if (isFinder) {
          const fi = i < 7 ? i : i - (size - 7);
          const fj = j < 7 ? j : j - (size - 7);
          const isBorder = fi === 0 || fi === 6 || fj === 0 || fj === 6;
          const isCenter = fi >= 2 && fi <= 4 && fj >= 2 && fj <= 4;
          pattern[i][j] = isBorder || isCenter;
        } else if (isAlign) {
          const ai = i - (size - 9);
          const aj = j - (size - 9);
          const isBorder = ai === 0 || ai === 6 || aj === 0 || aj === 6;
          const isCenter = ai === 2 || ai === 3 || ai === 4 || aj === 2 || aj === 3 || aj === 4;
          pattern[i][j] = isBorder || (ai >= 2 && ai <= 4 && aj >= 2 && aj <= 4);
        } else if (i === 6 || j === 6) {
          const pos = i === 6 ? j : i;
          if (pos > 7 && pos < size - 8) {
            pattern[i][j] = pos % 2 === 0;
          } else {
            pattern[i][j] = false;
          }
        } else {
          const hash = Math.sin(seed + i * 37 + j * 23) * 10000;
          pattern[i][j] = (hash - Math.floor(hash)) > 0.45;
        }
      }
    }
    return pattern;
  }, [twoFAKey]);

  const handleOpenModal = useCallback(() => {
    if (!enabled) {
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
      let key = '';
      for (let i = 0; i < 32; i++) {
        key += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      setTwoFAKey(key);
      setTwoFAStep('setup');
      setTwoFACode('');
      setTwoFAError('');
    } else {
      setTwoFACode('');
      setTwoFAError('');
    }
    setShowModal(true);
  }, [enabled, email, demoModeEnabled]);

  const handleEnable = useCallback(async () => {
    setTwoFAError('');
    if (!twoFACode || twoFACode.length !== 6) {
      setTwoFAError('请输入6位验证码');
      return;
    }
    setVerifying(true);
    try {
      const portalType = detectPortalType(email);
      let result: { success: boolean; message: string };

      if (portalType === 'intermediary') {
        result = await verifyIntermediaryTwoFactorEnable(email || '', twoFAKey, twoFACode);
      } else {
        result = await verifyTwoFactorEnable(email || '', twoFAKey, twoFACode);
      }

      if (result.success) {
        onEnabledChange(true);
        setShowModal(false);
      } else {
        setTwoFAError(result.message);
      }
    } catch {
      setTwoFAError('启用2FA失败，请重试');
    } finally {
      setVerifying(false);
    }
  }, [twoFACode, twoFAKey, email, onEnabledChange, verifyTwoFactorEnable]);

  const handleDisable = useCallback(async () => {
    setTwoFAError('');
    if (!twoFACode || twoFACode.length !== 6) {
      setTwoFAError('请输入6位验证码');
      return;
    }
    setVerifying(true);
    try {
      const portalType = detectPortalType(email);
      let result: { success: boolean; message: string };

      if (portalType === 'intermediary') {
        result = await disableIntermediaryTwoFactor(email || '', twoFACode);
      } else {
        result = await disableTwoFactor(email || '', twoFACode);
      }

      if (result.success) {
        onEnabledChange(false);
        setShowModal(false);
      } else {
        setTwoFAError(result.message);
      }
    } catch {
      setTwoFAError('禁用2FA失败，请重试');
    } finally {
      setVerifying(false);
    }
  }, [twoFACode, email, onEnabledChange, disableTwoFactor]);

  return (
    <>
      <div className={cn("flex items-center justify-between p-4 rounded-xl bg-slate-50", className)}>
        <div className="flex items-center gap-4">
          <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", enabled ? "bg-green-100" : "bg-gray-100")}>
            <Fingerprint className={cn("h-6 w-6", enabled ? "text-green-600" : "text-gray-400")} />
          </div>
          <div>
            <p className="font-medium">身份验证器应用</p>
            <p className="text-sm text-gray-500">{enabled ? '已启用' : '使用身份验证器获取验证码'}</p>
          </div>
        </div>
        <Button variant={enabled ? "destructive" : "outline"} onClick={handleOpenModal}>
          {enabled ? '禁用' : '启用'}
        </Button>
      </div>

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{enabled ? '禁用双因素认证' : '启用双因素认证'}</DialogTitle>
            <DialogDescription>
              {enabled ? '确定要禁用吗？账户将面临更大安全风险。' : '请按照以下步骤设置身份验证器。'}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            {enabled ? (
              <div className="space-y-4">
                <Alert className="bg-red-50 border-red-200">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  <AlertDescription className="text-red-800">禁用后账户更容易受到未授权访问。</AlertDescription>
                </Alert>
                <div className="space-y-2">
                  <Label>请输入身份验证器验证码以确认禁用</Label>
                  <Input
                    type="text"
                    placeholder="输入6位验证码"
                    value={twoFACode}
                    onChange={(e) => { setTwoFACode(e.target.value); setTwoFAError(''); }}
                    maxLength={6}
                    className="font-mono text-center text-lg tracking-widest"
                  />
                  {twoFAError && <p className="text-sm text-red-600">{twoFAError}</p>}
                </div>
              </div>
            ) : (
              twoFAStep === 'setup' ? (
                <div className="space-y-4">
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <CheckCircle2 className="h-5 w-5 text-blue-600" />
                      <h4 className="font-semibold text-blue-900">身份验证器绑定指引</h4>
                    </div>
                    
                    <ol className="space-y-3 text-sm">
                      <li className="flex items-start gap-2">
                        <span className="w-5 h-5 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-bold shrink-0">1</span>
                        <span className="text-gray-700">下载身份验证器应用（如 Google Authenticator、Microsoft Authenticator、Authy）</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="w-5 h-5 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-bold shrink-0">2</span>
                        <span className="text-gray-700">打开应用，点击「添加账户」→「扫描二维码」</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="w-5 h-5 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-bold shrink-0">3</span>
                        <span className="text-gray-700">扫描下方二维码，或手动输入密钥添加账户</span>
                      </li>
                    </ol>
                  </div>
                  
                  <div className="flex flex-col items-center gap-3">
                    <div className="bg-white border border-gray-200 rounded-lg p-2">
                      <svg viewBox="0 0 200 200" className="w-40 h-40">
                        <rect width="200" height="200" fill="white" />
                        {qrPattern.map((row, i) =>
                          row.map((cell, j) =>
                            cell ? (
                              <rect
                                key={`${i}-${j}`}
                                x={j * (200 / 25) + 8}
                                y={i * (200 / 25) + 8}
                                width={200 / 25 - 0.5}
                                height={200 / 25 - 0.5}
                                fill="#111827"
                                rx="0.5"
                              />
                            ) : null
                          )
                        )}
                      </svg>
                    </div>
                    
                    <div className="w-full bg-gray-50 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-xs font-medium text-gray-600">手动输入密钥</p>
                        <Button variant="ghost" size="sm" onClick={() => navigator.clipboard.writeText(twoFAKey)} className="h-6 text-xs">
                          <Copy className="h-3 w-3 mr-1" />复制
                        </Button>
                      </div>
                      <code className="font-mono text-xs px-2 py-1.5 bg-white border border-gray-200 rounded-lg block text-center truncate">
                        {twoFAKey}
                      </code>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Shield className="h-5 w-5 text-green-600" />
                      <h4 className="font-semibold text-green-900">验证身份验证器</h4>
                    </div>
                    <p className="text-sm text-green-800">
                      请打开身份验证器应用，输入当前显示的6位验证码完成验证。
                    </p>
                    {demoModeEnabled && (
                      <div className="mt-2 pt-2 border-t border-green-200">
                        <p className="text-sm">
                          <span className="font-medium text-green-900">演示模式：</span>
                          <code className="bg-green-200 text-green-900 px-2 py-0.5 rounded font-bold">123456</code>
                        </p>
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">验证码</Label>
                    <Input
                      type="text"
                      placeholder="输入6位验证码"
                      value={twoFACode}
                      onChange={(e) => { setTwoFACode(e.target.value); setTwoFAError(''); }}
                      maxLength={6}
                      className="font-mono text-center text-lg tracking-widest py-4"
                    />
                    {twoFAError && <p className="text-sm text-red-600">{twoFAError}</p>}
                  </div>
                </div>
              )
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModal(false)}>取消</Button>
            {enabled ? (
              <Button variant="destructive" onClick={handleDisable} disabled={verifying}>
                {verifying ? '验证中...' : '禁用'}
              </Button>
            ) : twoFAStep === 'setup' ? (
              <Button className="bg-blue-600 hover:bg-blue-700" onClick={() => setTwoFAStep('verify')}>下一步</Button>
            ) : (
              <Button className="bg-blue-600 hover:bg-blue-700" onClick={handleEnable} disabled={verifying}>
                {verifying ? '验证中...' : '启用'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
