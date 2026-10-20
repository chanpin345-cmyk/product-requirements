'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Loader2, Wallet, ShieldCheck, History, KeyRound, Upload, FileDown, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  isValidPaymentPassword, requestWalletVerificationCode, validateWalletVerificationCode, getWalletMpcAddress, getMpcWalletAccount,
  activateWallet, recoverWallet, isValidPassphrase, buildPassphraseFile, parsePassphraseFile, markPassphraseFileDownloaded,
  DEMO_INITIAL_DEPOSIT, type WalletAccountKind,
} from '@/lib/mpc-wallet';

/**
 * 钱包激活向导（共享组件，商户/汇银双账户复用）：
 * 4 步——① 邮箱 → ② 邮箱验证码 → ③ 支付密码 + 钱包口令 → ④ 下载口令文件（强制）→ 成功态。
 * V9.18：新增钱包口令（字母+数字组合 ≥8 位；提示该口令用于钱包丢失后找回，需妥善保存；
 * 创建成功强制下载口令文件后方可进入钱包）。
 * 恢复模式：绑定邮箱自动展示（只读）→ 验证码（步骤 1）→ 支付密码 + 口令校验（步骤 2，
 * 手动输入或上传口令文件二选一，口令与原钱包不符整体失败）。
 */
export function WalletActivationPanel({ account, accountLabel, onActivated, boundEmail }: {
  account: WalletAccountKind;
  accountLabel: string;
  /** 激活成功回调（弹窗内嵌场景用于切回表单） */
  onActivated?: () => void;
  /** V9.12：登录态绑定邮箱——恢复流程默认展示（只读），无需用户输入 */
  boundEmail?: string;
}) {
  /** 钱包已激活但口令文件未下载（gate 刷新场景）：初始直接进入第 4 步补下载 */
  const resumeDownloadStep = Boolean(getMpcWalletAccount(account) && getMpcWalletAccount(account)?.passphraseFileDownloaded === false);
  const [step, setStep] = useState(resumeDownloadStep ? 4 : 1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [issuedCode, setIssuedCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  /** 钱包口令（V9.18）：字母+数字组合 ≥8 位 */
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** V9.18：口令文件已下载标记（第 4 步强制下载后才能「进入钱包」） */
  const [passphraseFileDownloaded, setPassphraseFileDownloaded] = useState(false);
  /** 恢复模式（V9.12）：已有钱包，换设备/清缓存后凭据恢复 */
  const [recoverMode, setRecoverMode] = useState(false);
  const [recoverStep, setRecoverStep] = useState(1);
  /** V9.18 修订：恢复成功自动放行标记——点亮「完成」后 1.6s 自动进入钱包主界面 */
  const [recoverDone, setRecoverDone] = useState(false);
  const [recoverPassword, setRecoverPassword] = useState('');
  const [recoverShowPw, setRecoverShowPw] = useState(false);
  /** V9.18：恢复口令校验方式——manual 手动输入 / file 上传口令文件（二选一） */
  const [recoverPassphraseMode, setRecoverPassphraseMode] = useState<'manual' | 'file'>('manual');
  /** 恢复口令（手动输入模式）；上传模式下由文件解析覆写 */
  const [recoverPassphrase, setRecoverPassphrase] = useState('');
  const [uploadedPassphrase, setUploadedPassphrase] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  /** 上传 input ref */
  const fileInputRef = useRef<HTMLInputElement>(null);

  /* ============ 恢复流程（两步 + 口令校验） ============ */

  /** 恢复步骤 1：验证码校验 */
  const handleRecoverStep1Next = () => {
    setError(null);
    const check = validateWalletVerificationCode(account, email.trim().toLowerCase(), code);
    if (!check.valid) {
      setError(check.message);
      return;
    }
    setRecoverStep(2);
  };

  /** 恢复口令文件上传解析 */
  const handlePassphraseFileUpload = async (file: File) => {
    setError(null);
    try {
      const content = await file.text();
      const parsed = parsePassphraseFile(content);
      if (!parsed) {
        setError('口令文件格式不正确，请上传创建钱包时下载的口令文件');
        return;
      }
      if (parsed.accountKind && parsed.accountKind !== account) {
        setError(`口令文件对应「${parsed.accountKind === 'merchant' ? '商户钱包' : '汇银管理员钱包'}」，与当前账户不符`);
        return;
      }
      setUploadedPassphrase(parsed.passphrase);
      setUploadedFileName(file.name);
      setRecoverPassphraseMode('file');
      setRecoverPassphrase(parsed.passphrase);
    } catch {
      setError('口令文件读取失败，请重试');
    }
  };

  /** 恢复步骤 2：支付密码 + 口令校验 → 恢复成功（按初始资产重建） */
  const handleRecover = async () => {
    setError(null);
    if (!isValidPaymentPassword(recoverPassword)) {
      setError('支付密码需为 6 位纯数字。');
      return;
    }
    // V9.18：口令校验——手动输入或上传文件二选一；上传模式取文件解析出的口令
    const passphraseValue = recoverPassphraseMode === 'file' ? (uploadedPassphrase || '') : recoverPassphrase.trim();
    if (!passphraseValue) {
      setError('请输入钱包口令，或上传创建钱包时下载的口令文件');
      return;
    }
    if (recoverPassphraseMode === 'manual' && !isValidPassphrase(passphraseValue)) {
      setError('钱包口令需为字母+数字组合且不少于 8 位。');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 500));
      // V9.18：口令比对在数据层与「口令保管库」（模拟服务端留存）核对——本地存档被清后仍可校验
      const result = recoverWallet(account, { email: email.trim().toLowerCase(), paymentPassword: recoverPassword, passphrase: passphraseValue });
      if (!result) {
        setError('恢复失败：支付密码或钱包口令不正确，请核对凭据（口令可上传口令文件自动填入）');
        return;
      }
      // V9.18 修订：恢复成功 → recoverStep=3 点亮「完成」→ 成功态 1.6s 后自动进入钱包主界面
      setRecoverStep(3);
      setRecoverDone(true);
    } finally {
      setSubmitting(false);
    }
  };

  /** V9.18 修订：恢复成功自动放行 effect——点亮「完成」展示成功卡 1.6s，随后解除 gate 并进入钱包主界面 */
  useEffect(() => {
    if (!recoverDone) return;
    const t = window.setTimeout(() => {
      // 恢复场景口令文件已持有（口令校验即凭据证明）——置下载标记解除 dashboard gate 后放行
      markPassphraseFileDownloaded(account);
      onActivated?.();
      setRecoverDone(false);
    }, 1600);
    return () => window.clearTimeout(t);
  }, [recoverDone, onActivated, account]);

  /* ============ 激活流程（三步校验 + 强制下载） ============ */

  const handleStep1Next = () => {
    setError(null);
    const normalized = email.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      setError('请输入有效的邮箱地址。');
      return;
    }
    setStep(2);
  };

  const handleSendCode = async () => {
    setError(null);
    const normalized = email.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      setError('请输入有效的邮箱地址。');
      return;
    }
    setSendingCode(true);
    try {
      await new Promise((r) => setTimeout(r, 400));
      const result = requestWalletVerificationCode(account, normalized);
      if (!result.success) {
        setError(result.message);
        return;
      }
      setIssuedCode(result.code || '');
      setCode(result.code || '');
    } finally {
      setSendingCode(false);
    }
  };

  const handleStep2Next = () => {
    setError(null);
    const check = validateWalletVerificationCode(account, email.trim().toLowerCase(), code);
    if (!check.valid) {
      setError(check.message);
      return;
    }
    setStep(3);
  };

  const handleActivate = async () => {
    setError(null);
    const normalized = email.trim().toLowerCase();
    const codeCheck = validateWalletVerificationCode(account, normalized, code);
    if (!codeCheck.valid) {
      setError(codeCheck.message);
      return;
    }
    if (!isValidPaymentPassword(password)) {
      setError('支付密码需为 6 位纯数字。');
      return;
    }
    if (password !== confirmPassword) {
      setError('两次输入的支付密码不一致，请重新确认。');
      return;
    }
    // V9.18：钱包口令校验（字母+数字组合 ≥8 位，两次一致）
    if (!isValidPassphrase(passphrase)) {
      setError('钱包口令需为字母+数字组合且不少于 8 位。');
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setError('两次输入的钱包口令不一致，请重新确认。');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 500));
      activateWallet(account, { email: normalized, paymentPassword: password, passphrase: passphrase.trim() });
      setStep(4);
      // V9.18：不立即放行——第 4 步强制下载口令文件后点「进入钱包」才回调 onActivated
    } finally {
      setSubmitting(false);
    }
  };

  /** 下载口令文件（JSON 演示明文；真实环境应为加密 keystore） */
  const downloadPassphraseFile = () => {
    const content = buildPassphraseFile(account, email.trim().toLowerCase() || boundEmail || '', passphrase.trim());
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wallet-passphrase-${account}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setPassphraseFileDownloaded(true);
    markPassphraseFileDownloaded(account);
  };

  const steps = ['邮箱', '邮箱验证码', '支付密码与口令', '下载口令文件'];

  return (
    <Card className="max-w-md mx-auto">
      <CardHeader className="text-center space-y-2">
        <div className="mx-auto mb-1 p-3 bg-emerald-100 rounded-full w-fit">
          <Wallet className="h-8 w-8 text-emerald-600" />
        </div>
        <CardTitle className="text-xl">{accountLabel} · {recoverMode ? '恢复' : '激活'}</CardTitle>
        <p className="text-sm text-gray-500">
          {recoverMode ? '凭据恢复已有钱包：验证码 → 支付密码与口令校验' : '四步完成钱包激活：邮箱 → 验证码 → 支付密码与口令 → 下载口令文件'}
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {recoverMode ? (
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <span className={`text-[11px] px-2 py-0.5 rounded-full ${recoverStep >= 1 ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-400'}`}>1. 验证码</span>
            <span className="text-gray-300 text-[10px]">→</span>
            <span className={`text-[11px] px-2 py-0.5 rounded-full ${recoverStep >= 2 ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-400'}`}>2. 支付密码与口令</span>
            <span className="text-gray-300 text-[10px]">→</span>
            <span className={`text-[11px] px-2 py-0.5 rounded-full ${recoverStep >= 3 ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-400'}`}>完成</span>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            {steps.map((s, i) => (
              <div key={s} className="flex items-center gap-1.5">
                <span className={`text-[11px] px-2 py-0.5 rounded-full ${step === i + 1 ? 'bg-emerald-600 text-white' : step > i + 1 ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-400'}`}>{i + 1}. {s}</span>
                {i < steps.length - 1 && <span className="text-gray-300 text-[10px]">→</span>}
              </div>
            ))}
          </div>
        )}
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">{error}</div>
        )}

        {/* ============ 恢复模式 ============ */}
        {recoverMode && recoverStep === 1 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wallet-email-recover">钱包绑定邮箱（MPC 系统登记 · 自动展示）</Label>
              <Input
                id="wallet-email-recover"
                type="email"
                value={email}
                readOnly={Boolean(boundEmail)}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="如 merchant@company.com"
                className={boundEmail ? 'bg-gray-50 text-gray-600' : ''}
              />
              {boundEmail && <p className="text-[11px] text-gray-400">恢复流程无需输入邮箱——系统已按登录账号自动关联</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wallet-code-recover">邮箱验证码</Label>
              <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
                <Input id="wallet-code-recover" value={code} onChange={(e) => setCode(e.target.value)} placeholder="输入6位验证码" className="font-mono" />
                <Button variant="outline" onClick={handleSendCode} disabled={sendingCode}>
                  {sendingCode ? <Loader2 className="h-4 w-4 animate-spin" /> : '发送验证码'}
                </Button>
              </div>
              {issuedCode && (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">验证码：<span className="font-mono font-semibold">{issuedCode}</span>（演示环境回显）</p>
              )}
            </div>
            <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleRecoverStep1Next}>下一步：校验支付密码与口令</Button>
            <button
              type="button"
              className="w-full text-xs text-gray-500 hover:text-gray-700 transition-colors py-1"
              onClick={() => { setRecoverMode(false); setRecoverStep(1); setError(null); setUploadedPassphrase(null); setUploadedFileName(null); setRecoverPassphraseMode('manual'); }}
            >
              ← 返回激活新钱包
            </button>
          </div>
        )}

        {recoverMode && recoverStep === 2 && !recoverDone && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>支付密码（恢复钱包凭据 · 6 位数字）</Label>
              <div className="relative">
                <Input type={recoverShowPw ? 'text' : 'password'} maxLength={6} inputMode="numeric" value={recoverPassword} onChange={(e) => setRecoverPassword(e.target.value.replace(/\D/g, ''))} className="font-mono tracking-widest" placeholder="6 位数字" />
                <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setRecoverShowPw((v) => !v)}>
                  {recoverShowPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {/* V9.18：钱包口令校验（手动输入 / 上传口令文件 二选一） */}
            <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <KeyRound className="h-3.5 w-3.5" /> 钱包口令校验（找回凭据）
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setRecoverPassphraseMode('manual')}
                  className={`px-2.5 py-1 rounded-full text-xs transition-colors ${recoverPassphraseMode === 'manual' ? 'bg-emerald-600 text-white font-medium' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  手动输入
                </button>
                <button
                  type="button"
                  onClick={() => setRecoverPassphraseMode('file')}
                  className={`px-2.5 py-1 rounded-full text-xs transition-colors ${recoverPassphraseMode === 'file' ? 'bg-emerald-600 text-white font-medium' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                >
                  上传口令文件
                </button>
              </div>
              {recoverPassphraseMode === 'manual' ? (
                <div className="space-y-1.5">
                  <Input
                    type={recoverShowPw ? 'text' : 'password'}
                    value={recoverPassphrase}
                    onChange={(e) => setRecoverPassphrase(e.target.value)}
                    className="font-mono"
                    placeholder="输入创建钱包时设置的钱包口令"
                  />
                  <p className="text-[11px] text-gray-400">口令为字母+数字组合（≥8 位）——与原钱包口令一致方可恢复</p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handlePassphraseFileUpload(f);
                      e.target.value = '';
                    }}
                  />
                  <Button variant="outline" className="w-full h-9 text-xs gap-1.5" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="h-3.5 w-3.5" /> {uploadedFileName ? `已上传：${uploadedFileName}` : '选择口令文件（.json）'}
                  </Button>
                  {uploadedPassphrase && (
                    <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                      口令已从文件解析并自动填入（文件口令 <span className="font-mono">{uploadedPassphrase.slice(0, 2)}••••</span>）
                    </p>
                  )}
                </div>
              )}
            </div>
            <p className="text-xs text-gray-400">校验通过后钱包在本设备恢复（MPC 系统重新分配地址，初始演示资产同步重建）。</p>
            <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleRecover} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
              恢复钱包
            </Button>
          </div>
        )}

        {/* ============ 激活模式 ============ */}
        {!recoverMode && step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wallet-email">邮箱地址</Label>
              <Input id="wallet-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="如 merchant@company.com" />
            </div>
            <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleStep1Next}>下一步：验证邮箱</Button>
            {/* V9.12：已有钱包恢复入口 */}
            <button
              type="button"
              className="w-full flex items-center justify-center gap-1.5 text-xs text-gray-500 hover:text-emerald-700 transition-colors py-1"
              onClick={() => { setRecoverMode(true); setRecoverStep(1); setError(null); setEmail(boundEmail || email); }}
            >
              <History className="h-3.5 w-3.5" /> 已有钱包，恢复
            </button>
          </div>
        )}

        {!recoverMode && step === 2 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wallet-code">邮箱验证码</Label>
              <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
                <Input id="wallet-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="输入6位验证码" className="font-mono" />
                <Button variant="outline" onClick={handleSendCode} disabled={sendingCode}>
                  {sendingCode ? <Loader2 className="h-4 w-4 animate-spin" /> : '发送验证码'}
                </Button>
              </div>
              {issuedCode && (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">验证码：<span className="font-mono font-semibold">{issuedCode}</span>（演示环境回显）</p>
              )}
            </div>
            <Button className="w-full bg-blue-600 hover:bg-blue-700" onClick={handleStep2Next}>下一步：设置支付密码与口令</Button>
          </div>
        )}

        {!recoverMode && step === 3 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>设置支付密码（6 位纯数字）</Label>
              <div className="relative">
                <Input type={showPassword ? 'text' : 'password'} maxLength={6} inputMode="numeric" value={password} onChange={(e) => setPassword(e.target.value.replace(/\D/g, ''))} placeholder="6 位数字" className="font-mono tracking-widest" />
                <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setShowPassword((v) => !v)}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>确认支付密码</Label>
              <Input type="password" maxLength={6} inputMode="numeric" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value.replace(/\D/g, ''))} placeholder="再次输入 6 位数字" className="font-mono tracking-widest" />
            </div>
            {/* V9.18：钱包口令（字母+数字组合；提示找回用途与妥善保存） */}
            <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <KeyRound className="h-3.5 w-3.5" /> 设置钱包口令（字母 + 数字组合，≥8 位）
              </div>
              <div className="space-y-1.5">
                <div className="relative">
                  <Input
                    type={showPassphrase ? 'text' : 'password'}
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    className="font-mono"
                    placeholder="如 star2026usdc"
                  />
                  <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setShowPassphrase((v) => !v)}>
                    {showPassphrase ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <Input
                  type="password"
                  value={confirmPassphrase}
                  onChange={(e) => setConfirmPassphrase(e.target.value)}
                  className="font-mono"
                  placeholder="再次输入钱包口令"
                />
              </div>
              <div className="flex items-start gap-1.5 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>该口令将用于钱包丢失后的找回功能（恢复流程需校验），请务必妥善保存；下一步将强制下载口令文件备份。</span>
              </div>
            </div>
            <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleActivate} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
              确认激活钱包
            </Button>
          </div>
        )}

        {/* V9.18 第 4 步：强制下载口令文件（未下载不能进入钱包） */}
        {!recoverMode && step === 4 && (
          <div className="text-center space-y-4 py-4">
            <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
            <div className="text-lg font-semibold text-gray-900">钱包激活成功</div>
            <p className="text-sm text-gray-500">钱包地址已生成，初始资产 USDC {DEMO_INITIAL_DEPOSIT.toLocaleString()} 已入账</p>
            <p className="text-xs text-gray-400 font-mono break-all px-2">{getWalletMpcAddress(account) || '—'}</p>
            <div className="rounded-lg border-2 border-amber-300 bg-amber-50 p-4 space-y-3 text-left">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-amber-800">
                <FileDown className="h-4 w-4" /> 请下载并妥善保存「钱包口令文件」
              </div>
              <p className="text-xs text-amber-700 leading-relaxed">
                口令文件包含你的钱包口令（用于钱包丢失后找回）。<b>必须下载后才能进入钱包</b>——请保存至安全位置，不要分享给他人。
              </p>
              <Button className="w-full bg-amber-600 hover:bg-amber-700 gap-1.5" onClick={downloadPassphraseFile}>
                <FileDown className="h-4 w-4" /> {passphraseFileDownloaded ? '重新下载口令文件' : '下载口令文件（.json）'}
              </Button>
            </div>
            <Button
              className="w-full bg-emerald-600 hover:bg-emerald-700"
              disabled={!passphraseFileDownloaded}
              onClick={() => { onActivated?.(); }}
            >
              {passphraseFileDownloaded ? '进入钱包' : '请先下载口令文件'}
            </Button>
          </div>
        )}

        {/* V9.18 修订：恢复成功态——仅渲染成功卡（隐藏表单），1.6s 后自动进入钱包主界面 */}
        {recoverMode && recoverDone && (
          <div className="text-center space-y-3 py-6">
            <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
            <div className="text-lg font-lg font-semibold text-gray-900">钱包恢复成功</div>
            <p className="text-sm text-gray-500">初始资产 USDC {DEMO_INITIAL_DEPOSIT.toLocaleString()} 已按恢复口径重建入账</p>
            <p className="text-xs text-gray-400 font-mono break-all px-2">{getWalletMpcAddress(account) || '—'}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
