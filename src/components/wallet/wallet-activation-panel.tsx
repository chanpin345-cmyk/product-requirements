'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Copy, Eye, EyeOff, Loader2, Wallet, ShieldCheck, History, KeyRound, Smartphone, Upload, FileDown, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
  requestWalletVerificationCode, validateWalletVerificationCode, getWalletMpcAddress, getMpcWalletAccount,
  activateWallet, recoverWallet, isValidPassphrase, buildPassphraseFile, parsePassphraseFile, markPassphraseFileDownloaded,
  verifyRecoveryPassphrase, createWalletTwoFaSecret, isValidTwoFaCode, verifyRecoveryTwoFaCode, verifyWalletTwoFaCode,
  generateRecoveryCodes, buildRecoveryCodesFile,
  DEMO_INITIAL_DEPOSIT, DEMO_STABLECOIN_BALANCE, WALLET_PROVISIONING_MS, WALLET_ACCOUNT_LABELS, type WalletAccountKind,
} from '@/lib/mpc-wallet';
import { DEMO_TOTP_CODE, verifyTOTP } from '@/lib/totp';
import { TotpQrCode } from '@/components/wallet/totp-qr-code';
import { PlatformFeeAgreementCheckbox } from '@/components/common/platform-fee-agreement';
import { MerchantWalletAgreementsCheckbox } from '@/components/common/merchant-wallet-agreements';
import { signFeeAgreement, hasFeeAgreement } from '@/lib/platform-fees';

/**
 * 钱包激活向导（共享组件，商户/金融机构/平台三账户复用）：
 * 3 步（V9.39）——① 邮箱 + 邮箱验证码 → ② 绑定身份验证器（扫码/手输密钥 + 动态码验证）+ 钱包口令 → ③ 口令文件下载（强制）→ 成功态。
 * V9.46：第 2 步「确认激活钱包」校验全部通过后弹出「保存你的恢复码」弹窗（MFA 设备丢失时的唯一兜底，
 * 支持复制 / 下载 .txt）——用户点「我已保存恢复码」后才进入创建加载态并落库，弹窗不可跳过。
 * V9.39：第 2 步原「设置支付密码」替换为「绑定身份验证器」——生成 Base32 密钥，展示伪 QR + 手输密钥 +
 * 推荐验证器工具（按平台列示可用 App 名称，不区分优先次序），输入验证器当前动态码校验通过方可激活。
 * V9.18：钱包口令（字母+数字组合 ≥8 位；提示该口令用于钱包丢失后找回，需妥善保存；
 * 创建成功强制下载口令文件后方可进入钱包）。
 * V9.23：提交后先进入「钱包创建中 / 钱包恢复中」加载态（约 15s），完成才落库并进入下一步。
 * 恢复模式（V9.39）：绑定邮箱自动展示（只读）→ 验证码（步骤 1）→ 身份验证器验证码 + 口令校验（步骤 2，
 * 口令手动输入或上传口令文件二选一）。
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
  const [step, setStep] = useState(resumeDownloadStep ? 3 : 1);
  // V9.110 演示预填：邮箱/验证码/口令按演示样例预填，方便快速演示（可修改）
  const [email, setEmail] = useState(account === 'huiyin' ? 'huiyin-fi@starrysea.io' : 'wuxi-merchant@huiyin-warehouse.com');
  const [code, setCode] = useState('');
  const [issuedCode, setIssuedCode] = useState('');
  /** V9.39：身份验证器绑定——创建时生成的 Base32 密钥 + 用户输入的验证器动态码 */
  const [totpSecret, setTotpSecret] = useState('');
  const [otpauthUrl, setOtpauthUrl] = useState('');
  const [totpCode, setTotpCode] = useState('');
  /** 钱包口令（V9.18）：字母+数字组合 ≥8 位 */
  const [passphrase, setPassphrase] = useState('a1111111');
  const [confirmPassphrase, setConfirmPassphrase] = useState('a1111111');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // V9.112 平台付费协议：勾选=签字（法律效力 · 严禁默认勾选）——签署留痕随激活落库；已签署（换绑/恢复场景）自动回显
  const [feeAgreementSigned, setFeeAgreementSigned] = useState(false);
  // V9.151 商户端双协议：《商户端用户注册与服务协议》+《平台钱包使用协议》——均须勾选才能创建钱包
  const [merchantRegAgreed, setMerchantRegAgreed] = useState(false);
  const [merchantWalletAgreed, setMerchantWalletAgreed] = useState(false);
  /** V9.23：创建 / 恢复进行中加载态（'create' | 'recover' | null） */
  const [provisioning, setProvisioning] = useState<'create' | 'recover' | null>(null);
  const [provisionProgress, setProvisionProgress] = useState(0);
  const provisioningTimerRef = useRef<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** V9.18：口令文件已下载标记（第 4 步强制下载后才能「进入钱包」） */
  const [passphraseFileDownloaded, setPassphraseFileDownloaded] = useState(false);
  /** V9.46：恢复码弹窗——点「确认激活钱包」校验通过后弹出，用户复制/下载并确认已保存后才正式开始创建 */
  const [recoveryDialogOpen, setRecoveryDialogOpen] = useState(false);
  const [pendingRecoveryCodes, setPendingRecoveryCodes] = useState('');
  /** 恢复模式（V9.12）：已有钱包，换设备/清缓存后凭据恢复 */
  const [recoverMode, setRecoverMode] = useState(false);
  const [recoverStep, setRecoverStep] = useState(1);
  /** V9.18 修订：恢复成功自动放行标记——点亮「完成」后 1.6s 自动进入钱包主界面 */
  const [recoverDone, setRecoverDone] = useState(false);
  /** V9.39：恢复流程身份验证器验证码 */
  const [recoverTwoFaCode, setRecoverTwoFaCode] = useState('');
  const [recoverShowPassphrase, setRecoverShowPassphrase] = useState(false);
  /** V9.18：恢复口令校验方式——manual 手动输入 / file 上传口令文件（二选一） */
  const [recoverPassphraseMode, setRecoverPassphraseMode] = useState<'manual' | 'file'>('manual');
  /** 恢复口令（手动输入模式）；上传模式下由文件解析覆写 */
  const [recoverPassphrase, setRecoverPassphrase] = useState('');
  const [uploadedPassphrase, setUploadedPassphrase] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  /** 上传 input ref */
  const fileInputRef = useRef<HTMLInputElement>(null);

  /* ============ 创建 / 恢复进行中加载态（V9.23） ============ */

  /** 卸载时清理进度定时器 */
  useEffect(() => () => {
    if (provisioningTimerRef.current !== null) window.clearInterval(provisioningTimerRef.current);
  }, []);

  /**
   * V9.23：模拟 MPC 密钥分片生成 + 链上开户耗时（WALLET_PROVISIONING_MS，约 15s）。
   * 期间展示「钱包创建中 / 钱包恢复中」与分段进度，结束后由调用方落库再进入下一步。
   */
  const runProvisioning = (mode: 'create' | 'recover') =>
    new Promise<void>((resolve) => {
      setProvisioning(mode);
      setProvisionProgress(0);
      const startedAt = Date.now();
      provisioningTimerRef.current = window.setInterval(() => {
        const pct = Math.min(100, Math.round(((Date.now() - startedAt) / WALLET_PROVISIONING_MS) * 100));
        setProvisionProgress(pct);
        if (pct >= 100) {
          if (provisioningTimerRef.current !== null) window.clearInterval(provisioningTimerRef.current);
          provisioningTimerRef.current = null;
          resolve();
        }
      }, 120);
    });

  /** 加载态分段提示（按进度递进） */
  const provisioningSteps = provisioning === 'recover'
    ? ['正在核验找回凭据…', '正在恢复钱包密钥分片…', '正在恢复原 MPC 地址…', '正在同步初始资产与联系人…']
    : ['正在生成 MPC 密钥分片…', '正在派生钱包地址…', '正在链上开户并写入初始资产…', '正在同步凭据与默认联系人…'];
  const provisioningPhase = provisioningSteps[Math.min(provisioningSteps.length - 1, Math.floor(provisionProgress / 25))];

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
        setError(`口令文件对应「${WALLET_ACCOUNT_LABELS[parsed.accountKind as WalletAccountKind] || parsed.accountKind}」，与当前账户不符`);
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

  /** 恢复步骤 2：身份验证器验证码 + 口令校验 → 恢复成功（按初始资产重建） */
  const handleRecover = async () => {
    setError(null);
    if (!isValidTwoFaCode(recoverTwoFaCode)) {
      setError('身份验证器验证码需为 6 位数字。');
      return;
    }
    // V9.39：身份验证器预校验——按保管库登记密钥校验动态码（本地存档被清仍可校验；后门码 123456 同口径）
    if (!verifyRecoveryTwoFaCode(account, recoverTwoFaCode)) {
      setError('身份验证器验证码不正确——请打开验证器 App 输入当前动态码，或输入 ' + DEMO_TOTP_CODE + '（演示环境）');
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
    // V9.23：口令预校验——先快速失败，再进入「钱包恢复中」耗时，避免用户等满加载时长才发现口令错误
    if (!verifyRecoveryPassphrase(account, passphraseValue)) {
      setError('恢复失败：钱包口令与原钱包不一致，请核对凭据（口令可上传口令文件自动填入）');
      return;
    }
    setSubmitting(true);
    try {
      await runProvisioning('recover');
      // V9.39：身份验证器与口令均在数据层与保管库（模拟服务端留存）核对——本地存档被清后仍可校验
      const result = recoverWallet(account, { email: email.trim().toLowerCase(), totpCode: recoverTwoFaCode.trim(), passphrase: passphraseValue });
      if (!result) {
        setError('恢复失败：身份验证器验证码或钱包口令不正确，请核对凭据（口令可上传口令文件自动填入）');
        return;
      }
      // V9.18 修订：恢复成功 → recoverStep=3 点亮「完成」→ 成功态 1.6s 后自动进入钱包主界面
      setRecoverStep(3);
      setRecoverDone(true);
    } finally {
      setProvisioning(null);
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

  /* ============ 激活流程（V9.19 两步校验 + 强制下载：邮箱与验证码同屏） ============ */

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

  /** V9.110 演示预填：发送验证码并自动回填输入框（与回显文案一致，直接下一步即可） */
  const handleDemoSendAndFill = async () => {
    await handleSendCode();
    // handleSendCode 内已把 result.code 同时写入 issuedCode 与 code——无需额外处理
  };

  const handleStep2Next = () => {
    setError(null);
    const check = validateWalletVerificationCode(account, email.trim().toLowerCase(), code);
    if (!check.valid) {
      setError(check.message);
      return;
    }
    // V9.39：进入绑定身份验证器步骤时生成密钥（重复进入不重新生成，避免已扫码密钥失效）
    if (!totpSecret) {
      const created = createWalletTwoFaSecret(email.trim().toLowerCase());
      setTotpSecret(created.secret);
      setOtpauthUrl(created.otpauthUrl);
    }
    setStep(2);
  };

  const handleActivate = async () => {
    setError(null);
    const normalized = email.trim().toLowerCase();
    const codeCheck = validateWalletVerificationCode(account, normalized, code);
    if (!codeCheck.valid) {
      setError(codeCheck.message);
      return;
    }
    // V9.39：身份验证器验证码校验——格式 + 与本次生成的 secret 计算比对（演示后门 123456 同口径）
    if (!isValidTwoFaCode(totpCode)) {
      setError('身份验证器验证码需为 6 位数字。');
      return;
    }
    // 本地即时校验（钱包尚未创建，不走 verifyWalletTwoFaCode；后门码 123456 由 verifyTOTP 内部同口径放行）
    if (!verifyTOTP(totpSecret, totpCode)) {
      setError('身份验证器验证码不正确——请打开验证器 App 输入当前显示的动态码（演示环境可输入 123456）');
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
    // V9.46：校验全部通过 → 生成恢复码并弹出恢复码弹窗（MFA 设备丢失时的唯一兜底）；
    // 用户复制/下载并点「我已保存恢复码」后才正式开始创建钱包
    setPendingRecoveryCodes(generateRecoveryCodes());
    setRecoveryDialogOpen(true);
  };

  /** V9.46：恢复码弹窗「我已保存恢复码」→ 走创建加载态并激活落库 */
  const confirmRecoveryAndActivate = async () => {
    if (!pendingRecoveryCodes) return;
    setRecoveryDialogOpen(false);
    setSubmitting(true);
    try {
      await runProvisioning('create');
      // V9.112 付费协议签署留痕（勾选=签字；未勾选已被按钮禁用拦截，此处兜底）
      if (!feeAgreementSigned && !hasFeeAgreement('merchant')) {
        setError('请先阅读并勾选同意《平台付费服务协议》（勾选即视为电子签字）');
        return;
      }
      // V9.151 商户端双协议兜底：两份文件须同时勾选
      if (!merchantRegAgreed || !merchantWalletAgreed) {
        setError('请先阅读并勾选同意《商户端用户注册与服务协议》与《平台钱包使用协议》（勾选即视为电子签字）');
        return;
      }
      signFeeAgreement({ party: 'merchant', signedBy: email.trim().toLowerCase(), source: 'wallet_activation' });
      activateWallet(account, {
        email: email.trim().toLowerCase(),
        totpSecret,
        passphrase: passphrase.trim(),
        recoveryCodes: pendingRecoveryCodes,
      });
      setStep(3);
      // V9.18：不立即放行——第 4 步强制下载口令文件后点「进入钱包」才回调 onActivated
    } finally {
      setProvisioning(null);
      setSubmitting(false);
    }
  };

  /** V9.46：复制 / 下载恢复码 */
  const copyRecoveryCodes = async () => {
    try {
      await navigator.clipboard.writeText(pendingRecoveryCodes);
      toast.success('恢复码已复制');
    } catch {
      toast.warning('复制失败，请手动选择复制');
    }
  };

  const downloadRecoveryCodes = () => {
    const content = buildRecoveryCodesFile(account, email.trim().toLowerCase(), pendingRecoveryCodes);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wallet-recovery-codes-${account}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('恢复码文件已下载');
  };

  /** 下载口令文件（V9.22：TXT 文本格式，演示明文；真实环境应为加密 keystore） */
  const downloadPassphraseFile = () => {
    // 口令与邮箱以已激活的钱包存档为准——刷新后回到本步时表单状态为空，
    // 若只取表单值会导出「口令为空」的文件，导致该文件无法用于找回
    const stored = getMpcWalletAccount(account);
    const content = buildPassphraseFile(
      account,
      email.trim().toLowerCase() || stored?.email || boundEmail || '',
      passphrase.trim() || stored?.passphrase || '',
    );
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wallet-passphrase-${account}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setPassphraseFileDownloaded(true);
    markPassphraseFileDownloaded(account);
  };

  const steps = ['邮箱与验证码', '绑定身份验证器与口令', '下载口令文件'];

  // V9.23：创建 / 恢复进行中——整卡替换为加载态（约 15s），完成后再进入下一步
  if (provisioning) {
    const isRecover = provisioning === 'recover';
    return (
      <Card className="max-w-md mx-auto">
        <CardContent className="py-12 space-y-6 text-center">
          <div className="mx-auto p-3 bg-emerald-100 rounded-full w-fit">
            <Loader2 className="h-8 w-8 text-emerald-600 animate-spin" />
          </div>
          <div className="space-y-1.5">
            <div className="text-lg font-semibold text-gray-900">{isRecover ? '钱包恢复中' : '钱包创建中'}</div>
            <p className="text-sm text-gray-500">
              {isRecover
                ? '正在按找回凭据重建你的 MPC 钱包，请勿关闭页面'
                : '正在为你创建 MPC 钱包，请勿关闭页面'}
            </p>
          </div>
          <div className="space-y-2">
            <div className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all duration-150" style={{ width: `${provisionProgress}%` }} />
            </div>
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>{provisioningPhase}</span>
              <span className="font-mono">{provisionProgress}%</span>
            </div>
          </div>
          <p className="text-[11px] text-gray-400">
            预计约 {Math.round(WALLET_PROVISIONING_MS / 1000)} 秒
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-md mx-auto">
      <CardHeader className="text-center space-y-2">
        <div className="mx-auto mb-1 p-3 bg-emerald-100 rounded-full w-fit">
          <Wallet className="h-8 w-8 text-emerald-600" />
        </div>
        <CardTitle className="text-xl">{accountLabel} · {recoverMode ? '恢复' : '激活'}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {recoverMode ? (
          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <span className={`text-[11px] px-2 py-0.5 rounded-full ${recoverStep >= 1 ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-400'}`}>1. 验证码</span>
            <span className="text-gray-300 text-[10px]">→</span>
            <span className={`text-[11px] px-2 py-0.5 rounded-full ${recoverStep >= 2 ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-400'}`}>2. 身份验证器验证码与口令</span>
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
              <Label htmlFor="wallet-email-recover">钱包绑定邮箱</Label>
              <Input
                id="wallet-email-recover"
                type="email"
                value={email}
                readOnly={Boolean(boundEmail)}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="如 merchant@company.com"
                className={boundEmail ? 'bg-gray-50 text-gray-600' : ''}
              />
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
            <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleRecoverStep1Next}>下一步：校验身份验证器验证码与口令</Button>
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
              <Label>身份验证器验证码</Label>
              <Input type="text" maxLength={6} inputMode="numeric" value={recoverTwoFaCode} onChange={(e) => setRecoverTwoFaCode(e.target.value.replace(/\D/g, ''))} className="font-mono tracking-widest" placeholder="验证器 6 位动态码" />
              <p className="text-[11px] text-gray-400">打开创建钱包时绑定的验证器 App 获取当前动态码（演示环境可输入 {DEMO_TOTP_CODE}）</p>
            </div>
            {/* V9.18：钱包口令校验（手动输入 / 上传口令文件 二选一） */}
            <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <KeyRound className="h-3.5 w-3.5" /> 钱包口令校验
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
                  <div className="relative">
                    <Input
                      type={recoverShowPassphrase ? 'text' : 'password'}
                      value={recoverPassphrase}
                      onChange={(e) => setRecoverPassphrase(e.target.value)}
                      className="font-mono pr-10"
                      placeholder="输入创建钱包时设置的钱包口令"
                    />
                    <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setRecoverShowPassphrase((v) => !v)}>
                      {recoverShowPassphrase ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,text/plain,.json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handlePassphraseFileUpload(f);
                      e.target.value = '';
                    }}
                  />
                  <Button variant="outline" className="w-full h-9 text-xs gap-1.5" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="h-3.5 w-3.5" /> {uploadedFileName ? `已上传：${uploadedFileName}` : '选择口令文件（.txt）'}
                  </Button>
                  {uploadedPassphrase && (
                    <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                      口令已从文件解析并自动填入（文件口令 <span className="font-mono">{uploadedPassphrase.slice(0, 2)}••••</span>）
                    </p>
                  )}
                </div>
              )}
            </div>
            <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleRecover} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
              恢复钱包
            </Button>
          </div>
        )}

        {/* ============ 激活模式（V9.19：邮箱与验证码合并同屏） ============ */}
        {!recoverMode && step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wallet-email">邮箱地址</Label>
              <Input id="wallet-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="如 merchant@company.com" />
            </div>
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
            <Button className="w-full bg-blue-600 hover:bg-blue-700" onClick={handleStep2Next}>下一步：绑定身份验证器与设置口令</Button>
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
            {/* V9.39：绑定身份验证器（TOTP）——替代原「设置支付密码」 */}
            <div className="space-y-3 rounded-lg border border-sky-200 bg-sky-50/50 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-900">
                <Smartphone className="h-3.5 w-3.5" /> 绑定身份验证器
              </div>
              <p className="text-[11px] text-gray-600 leading-relaxed">
                用验证器 App 扫描下方二维码或手动输入密钥，然后填入 App 显示的 6 位动态码完成绑定。
              </p>
              <div className="flex items-start gap-3">
                <div className="bg-white border border-gray-200 rounded-lg p-2 shrink-0">
                  <TotpQrCode value={totpSecret} />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <div className="text-[11px] text-gray-500 mb-1">手动输入密钥</div>
                    <div className="flex items-center gap-1.5">
                      <code className="flex-1 min-w-0 text-[11px] font-mono bg-white border border-sky-200 rounded px-2 py-1.5 break-all text-gray-800">{totpSecret || '—'}</code>
                      <Button
                        type="button" variant="outline" size="sm" className="h-7 px-2 shrink-0"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(totpSecret);
                            toast.success('密钥已复制');
                          } catch {
                            toast.warning('复制失败，请手动选择复制');
                          }
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
              {/* 推荐验证器工具（文案版） */}
              <div className="space-y-1">
                <div className="text-[11px] text-gray-500">推荐验证器工具</div>
                <ul className="space-y-1 rounded-md border border-gray-200 bg-white p-2.5 text-[11px] leading-relaxed text-gray-700">
                  <li><span className="font-medium text-gray-900">iOS</span>：iCloud 钥匙串「密码」App（系统内置）、Microsoft Authenticator</li>
                  <li><span className="font-medium text-gray-900">国行 Android</span>：Microsoft Authenticator、腾讯身份验证器</li>
                  <li><span className="font-medium text-gray-900">鸿蒙 NEXT</span>：华为出境易app、腾讯身份验证器（微信小程序版）</li>
                </ul>
              </div>
              <div className="space-y-1.5">
                <Label>身份验证器验证码</Label>
                <Input
                  type="text" maxLength={6} inputMode="numeric" value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  className="font-mono tracking-widest" placeholder="验证器 6 位动态码"
                />
                <p className="text-[11px] text-gray-400">打开验证器 App 获取当前动态码（演示环境可输入 {DEMO_TOTP_CODE}）</p>
                {/* V9.110 演示预填：一键填入演示后门码，直接激活 */}
                {!totpCode && (
                  <button type="button" className="text-[11px] text-emerald-700 hover:underline" onClick={() => setTotpCode(DEMO_TOTP_CODE)}>
                    演示填充：填入 {DEMO_TOTP_CODE}
                  </button>
                )}
              </div>
            </div>
            {/* V9.18：钱包口令（字母+数字组合；提示找回用途与妥善保存） */}
            <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <KeyRound className="h-3.5 w-3.5" /> 设置钱包口令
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
              {/* V9.112 平台付费协议：勾选=签字（法律效力 · 严禁默认勾选）——未勾选不能激活 */}
              <PlatformFeeAgreementCheckbox
                party="merchant"
                checked={feeAgreementSigned}
                onSigned={(v) => setFeeAgreementSigned(v)}
              />
              {/* V9.151 商户端双协议：勾选=签字（法律效力 · 严禁默认勾选）——两份均须勾选才能创建钱包 */}
              <MerchantWalletAgreementsCheckbox
                regChecked={merchantRegAgreed}
                walletChecked={merchantWalletAgreed}
                onChange={(next) => { setMerchantRegAgreed(next.reg); setMerchantWalletAgreed(next.wallet); if (error) setError(null); }}
              />
            </div>
            <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={handleActivate} disabled={submitting || !feeAgreementSigned || !merchantRegAgreed || !merchantWalletAgreed} title={!feeAgreementSigned || !merchantRegAgreed || !merchantWalletAgreed ? '请先阅读并勾选同意《平台付费服务协议》《商户端用户注册与服务协议》与《平台钱包使用协议》' : undefined}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
              确认激活钱包
            </Button>
          </div>
        )}

        {/* V9.18 第 3 步（V9.19 重编号）：强制下载口令文件（未下载不能进入钱包） */}
        {!recoverMode && step === 3 && (
          <div className="text-center space-y-4 py-4">
            <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
            <div className="text-lg font-semibold text-gray-900">钱包激活成功</div>
            <p className="text-sm text-gray-500">钱包地址已生成，初始资产 USDC {DEMO_INITIAL_DEPOSIT.toLocaleString()} · HKDAP {DEMO_STABLECOIN_BALANCE.toLocaleString()} · USDT {DEMO_STABLECOIN_BALANCE.toLocaleString()} 已入账</p>
            <p className="text-xs text-gray-400 font-mono break-all px-2">{getWalletMpcAddress(account) || '—'}</p>
            <div className="rounded-lg border-2 border-amber-300 bg-amber-50 p-4 space-y-3 text-left">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-amber-800">
                <FileDown className="h-4 w-4" /> 请下载并妥善保存「钱包口令文件」
              </div>
              <p className="text-xs text-amber-700 leading-relaxed">
                口令文件包含你的钱包口令（用于钱包丢失后找回）。<b>必须下载后才能进入钱包</b>——请保存至安全位置，不要分享给他人。
              </p>
              <Button className="w-full bg-amber-600 hover:bg-amber-700 gap-1.5" onClick={downloadPassphraseFile}>
                <FileDown className="h-4 w-4" /> {passphraseFileDownloaded ? '重新下载口令文件' : '下载口令文件（.txt）'}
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
            <div className="text-lg font-semibold text-gray-900">钱包恢复成功</div>
            <p className="text-sm text-gray-500">钱包已恢复，原地址与初始资产已恢复入账</p>
            <p className="text-xs text-gray-400 font-mono break-all px-2">{getWalletMpcAddress(account) || '—'}</p>
          </div>
        )}
      </CardContent>

      {/* V9.46：恢复码弹窗——MFA 设备丢失时的唯一兜底；仅「我已保存恢复码」可关闭并正式开始创建（不可 ESC / 遮罩跳过） */}
      <Dialog open={recoveryDialogOpen} onOpenChange={() => { /* 强制经「我已保存恢复码」确认，不提供跳过 */ }}>
        <DialogContent className="sm:max-w-lg max-h-[88vh] overflow-y-auto" showCloseButton={false}>
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-gray-900 flex items-center gap-1.5">
                <KeyRound className="h-4 w-4 text-amber-600" /> 保存你的恢复码
              </h2>
              <p className="text-xs text-gray-500 leading-relaxed">
                恢复码是 <span className="font-medium text-gray-700">MFA 设备丢失时的唯一兜底</span>
                ——手机丢失、验证器 App 卸载或换机后，仅凭恢复码可找回钱包。
                请立即复制或下载保存至安全位置，<span className="font-medium text-gray-700">Starrysea 不保留任何副本、无法为你重发</span>。
              </p>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <div className="flex items-start justify-between gap-2 mb-2">
                <span className="text-[11px] font-medium text-amber-800">恢复码</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-xs bg-white" onClick={copyRecoveryCodes}>
                    <Copy className="h-3.5 w-3.5 mr-1" /> 复制
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-xs bg-white" onClick={downloadRecoveryCodes}>
                    <FileDown className="h-3.5 w-3.5 mr-1" /> 下载
                  </Button>
                </div>
              </div>
              <p className="font-mono text-[12px] leading-relaxed text-gray-900 break-all select-all">{pendingRecoveryCodes}</p>
            </div>

            <div className="rounded-lg border border-gray-200 bg-gray-50 p-2.5 text-[11px] text-gray-600 flex items-start gap-2">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-red-500" />
              <span>恢复码仅展示这一次；任何掌握恢复码的人都可在设备丢失场景下尝试恢复你的钱包，请勿截图分享或发送给任何人。</span>
            </div>

            <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={confirmRecoveryAndActivate}>
              <CheckCircle2 className="h-4 w-4 mr-1" /> 我已保存恢复码
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
