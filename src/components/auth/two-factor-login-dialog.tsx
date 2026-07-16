'use client';

import { useState, useEffect, useRef } from 'react';
import {
  Shield,
  AlertCircle,
  Loader2,
  HelpCircle,
  KeySquare,
  MailCheck,
  Headphones,
  CheckCircle2,
  ArrowLeft,
  Mail,
  UploadCloud,
  FileText,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { createTicket, type SupportTicket, type VerificationMaterial } from '@/lib/support-tickets';
import type { InvestorType } from '@/types';

interface TwoFactorLoginDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerify: (code: string) => Promise<{ success: boolean; message?: string }>;
  onSuccess: () => void;
  email?: string;
  accentColor?: 'blue' | 'indigo' | 'amber' | 'slate';
  portal?: 'investor' | 'issuer' | 'intermediary' | 'admin' | 'unknown';
  investorType?: InvestorType;
}

const accentColorMap = {
  blue: {
    bg: 'bg-blue-100',
    text: 'text-blue-600',
    button: 'bg-blue-600 hover:bg-blue-700',
    link: 'text-blue-600 hover:underline',
  },
  indigo: {
    bg: 'bg-indigo-100',
    text: 'text-indigo-600',
    button: 'bg-indigo-600 hover:bg-indigo-700',
    link: 'text-indigo-600 hover:underline',
  },
  amber: {
    bg: 'bg-amber-100',
    text: 'text-amber-600',
    button: 'bg-amber-600 hover:bg-amber-700',
    link: 'text-amber-600 hover:underline',
  },
  slate: {
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    button: 'bg-slate-700 hover:bg-slate-800',
    link: 'text-slate-600 hover:underline',
  },
};

type RecoveryMode = 'menu' | 'backup-code' | 'email-reset' | 'contact-support';

const DEMO_BACKUP_CODE = 'STARRY-2026';
const DEMO_RESET_CODE = '888888';

export function TwoFactorLoginDialog({
  open,
  onOpenChange,
  onVerify,
  onSuccess,
  email,
  accentColor = 'blue',
  portal = 'unknown',
  investorType,
}: TwoFactorLoginDialogProps) {
  const { demoModeEnabled } = useDemoMode();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState<RecoveryMode>('menu');
  const inputRef = useRef<HTMLInputElement>(null);
  const colors = accentColorMap[accentColor];

  useEffect(() => {
    if (open) {
      setCode('');
      setError(null);
      setShowRecovery(false);
      setRecoveryMode('menu');
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || code.length !== 6) {
      setError('请输入6位验证码');
      return;
    }
    setError(null);
    setVerifying(true);
    try {
      const result = await onVerify(code);
      if (result.success) {
        onSuccess();
      } else {
        setError(result.message || '验证码错误，请重新输入');
      }
    } catch {
      setError('验证失败，请稍后重试');
    } finally {
      setVerifying(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setCode(value);
    if (error) setError(null);
  };

  const enterRecovery = (mode: RecoveryMode) => {
    setRecoveryMode(mode);
    setError(null);
  };

  const backToRecoveryMenu = () => {
    setRecoveryMode('menu');
    setError(null);
  };

  const backToVerify = () => {
    setShowRecovery(false);
    setRecoveryMode('menu');
    setError(null);
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const renderRecoveryMenu = () => (
    <div className="py-4 space-y-4">
      <Alert className="bg-amber-50 border-amber-200">
        <HelpCircle className="h-4 w-4 text-amber-600" />
        <AlertDescription className="text-amber-800 text-sm">
          如果您丢失了身份验证器设备或无法获取验证码，可以通过以下方式恢复账户访问。
        </AlertDescription>
      </Alert>

      <div className="space-y-3">
        <button
          type="button"
          onClick={() => enterRecovery('backup-code')}
          className="w-full text-left border rounded-lg p-4 hover:bg-gray-50 transition-colors group"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 group-hover:bg-slate-200 transition-colors flex-shrink-0">
              <KeySquare className="h-5 w-5 text-slate-600" />
            </div>
            <div className="flex-1">
              <h4 className="font-medium text-sm mb-1">使用备份码恢复</h4>
              <p className="text-xs text-gray-500">
                使用启用2FA时生成的备份码进行恢复，每个备份码只能使用一次。
              </p>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => enterRecovery('email-reset')}
          className="w-full text-left border rounded-lg p-4 hover:bg-gray-50 transition-colors group"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 group-hover:bg-slate-200 transition-colors flex-shrink-0">
              <MailCheck className="h-5 w-5 text-slate-600" />
            </div>
            <div className="flex-1">
              <h4 className="font-medium text-sm mb-1">邮箱验证重置</h4>
              <p className="text-xs text-gray-500">
                通过注册邮箱接收重置链接，验证后可临时关闭2FA并重新绑定。
              </p>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => enterRecovery('contact-support')}
          className="w-full text-left border rounded-lg p-4 hover:bg-gray-50 transition-colors group"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 group-hover:bg-slate-200 transition-colors flex-shrink-0">
              <Headphones className="h-5 w-5 text-slate-600" />
            </div>
            <div className="flex-1">
              <h4 className="font-medium text-sm mb-1">联系客服</h4>
              <p className="text-xs text-gray-500">
                如以上方式均无法恢复，请联系平台客服进行人工核验。
              </p>
            </div>
          </div>
        </button>
      </div>

      <DialogFooter>
        <Button variant="outline" className="w-full" onClick={backToVerify}>
          返回验证
        </Button>
      </DialogFooter>
    </div>
  );

  const renderBackupCodeFlow = () => (
    <BackupCodeFlow
      email={email}
      demoModeEnabled={demoModeEnabled}
      onSuccess={onSuccess}
      onBack={backToRecoveryMenu}
      colors={colors}
    />
  );

  const renderEmailResetFlow = () => (
    <EmailResetFlow
      email={email}
      demoModeEnabled={demoModeEnabled}
      onSuccess={onSuccess}
      onBack={backToRecoveryMenu}
      colors={colors}
    />
  );

  const renderContactSupportFlow = () => (
    <ContactSupportFlow
      email={email}
      portal={portal}
      investorType={investorType}
      onBack={backToRecoveryMenu}
      onClose={() => onOpenChange(false)}
      colors={colors}
    />
  );

  const recoveryTitleMap: Record<RecoveryMode, string> = {
    'menu': '无法获取2FA验证码',
    'backup-code': '备份码恢复',
    'email-reset': '邮箱验证重置',
    'contact-support': '联系客服',
  };

  const recoveryDescMap: Record<RecoveryMode, string> = {
    'menu': '请选择恢复方式重新获取账户访问权限',
    'backup-code': '请输入启用2FA时生成的8位备份码',
    'email-reset': '通过注册邮箱验证后临时关闭2FA',
    'contact-support': '联系平台客服进行人工核验',
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-center">
          <div className={cn('mx-auto mb-4 w-14 h-14 rounded-2xl flex items-center justify-center', colors.bg)}>
            <Shield className={cn('w-7 h-7', colors.text)} />
          </div>
          <DialogTitle className="text-xl">
            {showRecovery ? recoveryTitleMap[recoveryMode] : '双因素认证'}
          </DialogTitle>
          <DialogDescription>
            {showRecovery ? recoveryDescMap[recoveryMode] : '请输入身份验证器应用中的6位验证码'}
          </DialogDescription>
        </DialogHeader>

        {showRecovery ? (
          recoveryMode === 'menu' ? renderRecoveryMenu()
          : recoveryMode === 'backup-code' ? renderBackupCodeFlow()
          : recoveryMode === 'email-reset' ? renderEmailResetFlow()
          : renderContactSupportFlow()
        ) : (
          <form onSubmit={handleSubmit} className="py-4 space-y-5">
            {email && (
              <div className="text-center">
                <p className="text-sm text-gray-500">
                  正在验证账户：<span className="font-medium text-gray-700">{email}</span>
                </p>
              </div>
            )}

            <div className="space-y-3">
              <Label htmlFor="twoFactorCode" className="text-sm font-medium text-center block">
                验证码
              </Label>
              <div className="relative">
                <Input
                  ref={inputRef}
                  id="twoFactorCode"
                  type="text"
                  placeholder="000000"
                  value={code}
                  onChange={handleInputChange}
                  maxLength={6}
                  className="font-mono text-center text-2xl tracking-[0.5em] h-14"
                  disabled={verifying}
                  autoComplete="one-time-code"
                  inputMode="numeric"
                />
              </div>
              <p className="text-xs text-gray-500 text-center">
                请使用身份验证器应用（如 Google Authenticator）获取验证码
              </p>
            </div>

            {demoModeEnabled && (
              <Alert className="bg-green-50 border-green-200">
                <AlertDescription className="text-green-800 text-sm text-center">
                  <span className="font-medium">演示模式：</span>
                  <code className="bg-green-200 text-green-900 px-2 py-0.5 rounded font-bold ml-1">123456</code>
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-red-700">{error}</p>
              </div>
            )}

            <Button
              type="submit"
              className={cn('w-full h-12', colors.button)}
              disabled={verifying || code.length !== 6}
            >
              {verifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  验证中...
                </>
              ) : (
                '确认登录'
              )}
            </Button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => setShowRecovery(true)}
                className={cn('text-sm', colors.link)}
              >
                无法获取2FA验证码？
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface FlowProps {
  email?: string;
  demoModeEnabled: boolean;
  onSuccess: () => void;
  onBack: () => void;
  colors: { bg: string; text: string; button: string; link: string };
}

function BackupCodeFlow({ email, demoModeEnabled, onSuccess, onBack, colors }: FlowProps) {
  const [backupCode, setBackupCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!backupCode || backupCode.length < 6) {
      setError('请输入完整的备份码');
      return;
    }
    setError(null);
    setVerifying(true);
    await new Promise((r) => setTimeout(r, 800));
    if (backupCode.toUpperCase() === DEMO_BACKUP_CODE) {
      setSuccess(true);
      setTimeout(() => onSuccess(), 1200);
    } else {
      setError('备份码无效或已被使用，请重新输入');
    }
    setVerifying(false);
  };

  if (success) {
    return <SuccessView message="备份码验证通过，正在为您登录..." />;
  }

  return (
    <form onSubmit={handleVerify} className="py-4 space-y-5">
      <div className="flex items-start gap-3 rounded-lg bg-slate-50 border p-3">
        <KeySquare className="h-5 w-5 text-slate-500 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-gray-600 leading-relaxed">
          <p className="font-medium text-gray-700 mb-1">备份码使用说明</p>
          <p>启用2FA时系统生成了10个一次性备份码，每个备份码仅可使用一次，使用后立即失效。</p>
        </div>
      </div>

      {email && (
        <p className="text-sm text-gray-500 text-center">
          账户：<span className="font-medium text-gray-700">{email}</span>
        </p>
      )}

      <div className="space-y-2">
        <Label htmlFor="backupCode" className="text-sm font-medium">备份码</Label>
        <Input
          id="backupCode"
          type="text"
          placeholder="请输入备份码"
          value={backupCode}
          onChange={(e) => {
            setBackupCode(e.target.value);
            if (error) setError(null);
          }}
          className="font-mono text-lg tracking-wider h-12"
          disabled={verifying}
          autoComplete="off"
        />
      </div>

      {demoModeEnabled && (
        <Alert className="bg-green-50 border-green-200">
          <AlertDescription className="text-green-800 text-sm">
            <span className="font-medium">演示模式：</span>
            备份码为
            <code className="bg-green-200 text-green-900 px-2 py-0.5 rounded font-bold ml-1">{DEMO_BACKUP_CODE}</code>
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <Button
        type="submit"
        className={cn('w-full h-12', colors.button)}
        disabled={verifying || !backupCode}
      >
        {verifying ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
            验证中...
          </>
        ) : (
          '验证并登录'
        )}
      </Button>

      <BackButton onClick={onBack} />
    </form>
  );
}

function EmailResetFlow({ email, demoModeEnabled, onSuccess, onBack, colors }: FlowProps) {
  const [step, setStep] = useState<'send' | 'verify'>('send');
  const [resetCode, setResetCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [success, setSuccess] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  useEffect(() => {
    if (step === 'verify') {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [step]);

  const handleSend = async () => {
    if (countdown > 0 || sending) return;
    setSending(true);
    await new Promise((r) => setTimeout(r, 1000));
    setStep('verify');
    setCountdown(60);
    setSending(false);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetCode || resetCode.length !== 6) {
      setError('请输入6位验证码');
      return;
    }
    setError(null);
    setVerifying(true);
    await new Promise((r) => setTimeout(r, 800));
    if (resetCode === DEMO_RESET_CODE) {
      setSuccess(true);
      setTimeout(() => onSuccess(), 1400);
    } else {
      setError('验证码错误，请重新输入');
    }
    setVerifying(false);
  };

  if (success) {
    return <SuccessView message="2FA已临时关闭，正在为您登录..." />;
  }

  if (step === 'send') {
    return (
      <div className="py-4 space-y-5">
        <div className="flex items-start gap-3 rounded-lg bg-blue-50 border border-blue-200 p-3">
          <MailCheck className="h-5 w-5 text-blue-500 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-gray-600 leading-relaxed">
            <p className="font-medium text-blue-800 mb-1">邮箱验证重置流程</p>
            <p>系统将向您的注册邮箱发送一封包含6位验证码的重置邮件，验证通过后2FA将被临时关闭，您可登录后重新绑定身份验证器。</p>
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-sm font-medium">接收邮箱</Label>
          <div className="flex items-center gap-2 rounded-lg border p-3 bg-gray-50">
            <Mail className="h-4 w-4 text-gray-400 flex-shrink-0" />
            <span className="text-sm text-gray-700">{email || '未获取到邮箱'}</span>
          </div>
        </div>

        <Button
          type="button"
          className={cn('w-full h-12', colors.button)}
          onClick={handleSend}
          disabled={sending || countdown > 0}
        >
          {sending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              发送中...
            </>
          ) : countdown > 0 ? (
            `重新发送(${countdown}s)`
          ) : (
            <>
              <Mail className="h-4 w-4 mr-2" />
              发送重置邮件
            </>
          )}
        </Button>

        <p className="text-xs text-gray-400 text-center">
          请确保您能访问该注册邮箱，邮件可能在垃圾邮件文件夹中
        </p>

        <BackButton onClick={onBack} />
      </div>
    );
  }

  return (
    <form onSubmit={handleVerify} className="py-4 space-y-5">
      <div className="flex items-start gap-3 rounded-lg bg-green-50 border border-green-200 p-3">
        <CheckCircle2 className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-gray-600">
          <p className="font-medium text-green-800">重置邮件已发送</p>
          <p className="mt-0.5">验证码已发送至 <span className="font-medium text-gray-700">{email}</span>，请查收邮件并输入6位验证码。</p>
        </div>
      </div>

      <div className="space-y-3">
        <Label htmlFor="resetCode" className="text-sm font-medium text-center block">邮箱验证码</Label>
        <Input
          ref={inputRef}
          id="resetCode"
          type="text"
          placeholder="000000"
          value={resetCode}
          onChange={(e) => {
            setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6));
            if (error) setError(null);
          }}
          maxLength={6}
          className="font-mono text-center text-2xl tracking-[0.5em] h-14"
          disabled={verifying}
          inputMode="numeric"
        />
      </div>

      {demoModeEnabled && (
        <Alert className="bg-green-50 border-green-200">
          <AlertDescription className="text-green-800 text-sm text-center">
            <span className="font-medium">演示模式：</span>
            验证码为
            <code className="bg-green-200 text-green-900 px-2 py-0.5 rounded font-bold ml-1">{DEMO_RESET_CODE}</code>
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <Button
        type="submit"
        className={cn('w-full h-12', colors.button)}
        disabled={verifying || resetCode.length !== 6}
      >
        {verifying ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
            验证中...
          </>
        ) : (
          '验证并临时关闭2FA'
        )}
      </Button>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={handleSend}
          disabled={countdown > 0}
          className={cn('text-sm', countdown > 0 ? 'text-gray-400 cursor-not-allowed' : colors.link)}
        >
          {countdown > 0 ? `重新发送(${countdown}s)` : '重新发送邮件'}
        </button>
        <button
          type="button"
          onClick={() => setStep('send')}
          className="text-sm text-gray-500 hover:underline"
        >
          返回上一步
        </button>
      </div>
    </form>
  );
}

interface ContactSupportProps {
  email?: string;
  portal: 'investor' | 'issuer' | 'intermediary' | 'admin' | 'unknown';
  investorType?: InvestorType;
  onBack: () => void;
  onClose: () => void;
  colors: { bg: string; text: string; button: string; link: string };
}

interface UploadedFile {
  fileName: string;
  fileSize: number;
  fileType: string;
  dataUrl?: string;
}

function MaterialUploadField({
  label,
  hint,
  accept,
  file,
  onFileChange,
}: {
  label: string;
  hint: string;
  accept: string;
  file: UploadedFile | null;
  onFileChange: (file: UploadedFile | null) => void;
}) {
  const inputId = `upload-${label.replace(/\s/g, '')}`;
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      const reader = new FileReader();
      reader.onload = () => {
        onFileChange({
          fileName: selected.name,
          fileSize: selected.size,
          fileType: selected.type || 'unknown',
          dataUrl: reader.result as string,
        });
      };
      reader.readAsDataURL(selected);
    }
  };

  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium flex items-center gap-1">
        {label}
        <span className="text-red-500">*</span>
      </Label>
      {file ? (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-2.5">
          <FileText className="h-4 w-4 text-green-600 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{file.fileName}</p>
            <p className="text-xs text-gray-400">{(file.fileSize / 1024).toFixed(1)} KB</p>
          </div>
          <button
            type="button"
            onClick={() => onFileChange(null)}
            className="text-gray-400 hover:text-red-500 transition-colors flex-shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className="flex flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-gray-200 p-4 cursor-pointer hover:border-gray-300 hover:bg-gray-50 transition-colors"
        >
          <UploadCloud className="h-6 w-6 text-gray-400" />
          <p className="text-xs text-gray-500">点击上传文件</p>
          <p className="text-xs text-gray-400">{hint}</p>
          <input
            id={inputId}
            type="file"
            className="hidden"
            accept={accept}
            onChange={handleFileSelect}
          />
        </label>
      )}
    </div>
  );
}

function ContactSupportFlow({ email, portal, investorType, onBack, onClose, colors }: ContactSupportProps) {
  const [description, setDescription] = useState('');
  const [contact, setContact] = useState(email || '');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isInstitutional = investorType === 'institutional' || portal === 'issuer' || portal === 'intermediary';

  const [primaryUploaded, setPrimaryUploaded] = useState<UploadedFile | null>(null);
  const [secondaryUploaded, setSecondaryUploaded] = useState<UploadedFile | null>(null);

  const primaryLabel = isInstitutional ? '企业营业执照' : '个人身份证/证件';
  const secondaryLabel = isInstitutional ? '法人身份证' : '手持证件照';
  const errorPrompt = isInstitutional
    ? '请上传企业营业执照和法人身份证'
    : '请上传个人身份证/证件和手持证件照';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    if (!primaryUploaded || !secondaryUploaded) {
      setError(errorPrompt);
      return;
    }
    setError(null);
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 1000));

    const materials: VerificationMaterial[] = [
      {
        id: `mat-${Date.now()}-1`,
        type: isInstitutional ? 'business_license' : 'id_document',
        typeLabel: primaryLabel,
        attachment: {
          id: `att-${Date.now()}-1`,
          fileName: primaryUploaded.fileName,
          fileSize: primaryUploaded.fileSize,
          fileType: primaryUploaded.fileType,
          uploadedAt: new Date().toISOString(),
          dataUrl: primaryUploaded.dataUrl,
        },
      },
      {
        id: `mat-${Date.now()}-2`,
        type: 'id_document',
        typeLabel: secondaryLabel,
        attachment: {
          id: `att-${Date.now()}-2`,
          fileName: secondaryUploaded.fileName,
          fileSize: secondaryUploaded.fileSize,
          fileType: secondaryUploaded.fileType,
          uploadedAt: new Date().toISOString(),
          dataUrl: secondaryUploaded.dataUrl,
        },
      },
    ];

    const created = createTicket({
      category: '2fa_recovery',
      subject: '2FA验证码无法获取 - 需要人工核验',
      description: description.trim(),
      contact: contact || email || '',
      email: email,
      portal,
      priority: 'high',
      materials,
    });
    setTicket(created);
    setSubmitted(true);
    setSubmitting(false);
  };

  if (submitted) {
    return (
      <div className="py-6 space-y-4">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8 text-green-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">工单已提交</h3>
            <p className="text-sm text-gray-500 mt-1">客服将在 3 个工作日内完成审核</p>
          </div>
        </div>

        <div className="rounded-lg border bg-gray-50 p-4 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">工单编号</span>
            <span className="font-mono font-medium text-gray-900">{ticket?.ticketNo || '-'}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">联系方式</span>
            <span className="font-medium text-gray-900">{contact || email || '-'}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">处理状态</span>
            <span className="text-amber-600 font-medium">待受理</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">预计审核</span>
            <span className="font-medium text-gray-900">3 个工作日内</span>
          </div>
        </div>

        <div className="rounded-lg bg-blue-50 border border-blue-200 p-3">
          <p className="text-xs text-blue-800 leading-relaxed">
            客服将核验您上传的证明材料，核验通过后将为您关闭2FA验证。届时您可重新登录并在账户设置中重新绑定身份验证器。请记下工单编号以备查询。
          </p>
        </div>

        <Button className={cn('w-full', colors.button)} onClick={onClose}>
          关闭
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="py-4 space-y-4">
      <div className="flex items-start gap-3 rounded-lg bg-amber-50 border border-amber-200 p-3">
        <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-gray-600 leading-relaxed">
          <p className="font-medium text-amber-800 mb-1">身份核验材料</p>
          <p>为保障账户安全，请上传以下证明材料。客服核验通过后将为您关闭2FA验证，预计3个工作日内完成审核。</p>
        </div>
      </div>

      <div className="space-y-3">
        <MaterialUploadField
          label={primaryLabel}
          hint="支持 JPG、PNG、PDF，不超过10MB"
          accept=".jpg,.jpeg,.png,.pdf"
          file={primaryUploaded}
          onFileChange={setPrimaryUploaded}
        />
        <MaterialUploadField
          label={secondaryLabel}
          hint="支持 JPG、PNG、PDF，不超过10MB"
          accept=".jpg,.jpeg,.png,.pdf"
          file={secondaryUploaded}
          onFileChange={setSecondaryUploaded}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="contact" className="text-sm font-medium">联系方式</Label>
        <Input
          id="contact"
          type="text"
          placeholder="邮箱或手机号"
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          className="h-11"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description" className="text-sm font-medium">问题描述</Label>
        <Textarea
          id="description"
          placeholder="请简要描述您遇到的问题，例如：更换手机后无法获取2FA验证码..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className="resize-none"
        />
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      <Button
        type="submit"
        className={cn('w-full h-12', colors.button)}
        disabled={submitting || !description.trim()}
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
            提交中...
          </>
        ) : (
          '提交工单'
        )}
      </Button>

      <BackButton onClick={onBack} />
    </form>
  );
}

function SuccessView({ message }: { message: string }) {
  return (
    <div className="py-8 flex flex-col items-center text-center space-y-4">
      <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
        <CheckCircle2 className="w-8 h-8 text-green-600" />
      </div>
      <p className="text-base font-medium text-gray-900">{message}</p>
      <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
    </div>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center justify-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
    >
      <ArrowLeft className="h-4 w-4" />
      返回恢复方式
    </button>
  );
}
