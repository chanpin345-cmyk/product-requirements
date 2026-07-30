'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
  PLATFORM_PASSWORD_RULE_HINT,
  findPlatformEmailOwner,
  getPlatformSourceLabel,
  requestRegistrationVerificationCode,
  validatePlatformPassword,
  validateRegistrationVerificationCode,
  type PlatformAccountSource,
} from '@/lib/platform-auth';

interface EmailCodeRegisterFormProps {
  source: PlatformAccountSource;
  title: string;
  description: string;
  defaultEmail: string;
  defaultPassword: string;
  accentClassName: string;
  loginHref: string;
  submitLabel: string;
  successTitle: string;
  successDescription: string;
  onRegister: (data: { email: string; password: string }) => Promise<void> | void;
  additionalFields?: ReactNode;
  additionalFieldsPlacement?: 'beforeEmail' | 'afterEmail';
  className?: string;
}

export function EmailCodeRegisterForm({
  source,
  title,
  description,
  defaultEmail,
  defaultPassword,
  accentClassName,
  loginHref,
  submitLabel,
  successTitle,
  successDescription,
  onRegister,
  additionalFields,
  additionalFieldsPlacement = 'afterEmail',
  className,
}: EmailCodeRegisterFormProps) {
  const [email, setEmail] = useState(defaultEmail);
  const [code, setCode] = useState('');
  const [issuedCode, setIssuedCode] = useState('');
  const [password, setPassword] = useState(defaultPassword);
  const [confirmPassword, setConfirmPassword] = useState(defaultPassword);
  const [agreed, setAgreed] = useState(false);
  const [showAgreement, setShowAgreement] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const normalizedEmail = email.trim().toLowerCase();

  const clearFeedback = () => {
    setError(null);
    setMessage(null);
  };

  const handleSendCode = async () => {
    clearFeedback();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setError('请输入有效的邮箱地址。');
      return;
    }

    const existing = findPlatformEmailOwner(normalizedEmail);
    if (existing) {
      setError(`该邮箱已被${getPlatformSourceLabel(existing.source)}使用，请更换邮箱。`);
      return;
    }

    setSendingCode(true);
    try {
      const result = requestRegistrationVerificationCode(source, normalizedEmail);
      if (!result.success) {
        setError(result.message);
        return;
      }
      setIssuedCode(result.code || '');
      setCode(result.code || '');
      setMessage(result.message);
    } finally {
      setSendingCode(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    clearFeedback();

    const existing = findPlatformEmailOwner(normalizedEmail);
    if (existing) {
      setError(`该邮箱已被${getPlatformSourceLabel(existing.source)}使用，请更换邮箱。`);
      return;
    }

    const codeCheck = validateRegistrationVerificationCode(source, normalizedEmail, code);
    if (!codeCheck.valid) {
      setError(codeCheck.message);
      return;
    }

    const passwordCheck = validatePlatformPassword(password);
    if (!passwordCheck.valid) {
      setError(passwordCheck.message);
      return;
    }

    if (password !== confirmPassword) {
      setError('两次输入的密码不一致，请重新确认。');
      return;
    }

    if (!agreed) {
      setError('请先勾选并同意平台服务协议与隐私条款。');
      return;
    }

    setSubmitting(true);
    try {
      await onRegister({ email: normalizedEmail, password });
      setSuccess(true);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : '注册失败，请稍后重试。');
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <Card className={cn('border-0 shadow-xl', className)}>
        <CardContent className="space-y-5 pt-8 text-center">
          <div className={cn('mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-white', accentClassName)}>
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-gray-900">{successTitle}</h2>
            <p className="text-sm leading-6 text-gray-500">{successDescription}</p>
          </div>
          <Button asChild className={cn('h-11 w-full text-white', accentClassName)}>
            <Link href={loginHref}>去登录</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn('border-0 shadow-xl', className)}>
      <CardHeader className="space-y-2 text-center">
        <div className={cn('mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white', accentClassName)}>
          <Mail className="h-6 w-6" />
        </div>
        <CardTitle className="text-2xl font-bold">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          {additionalFieldsPlacement === 'beforeEmail' && additionalFields}

          <div className="space-y-2">
            <Label htmlFor={`${source}-email`}>邮箱</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id={`${source}-email`}
                type="email"
                className="h-12 pl-10"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setIssuedCode('');
                  setCode('');
                  clearFeedback();
                }}
              />
            </div>
          </div>

          {additionalFieldsPlacement === 'afterEmail' && additionalFields}

          <div className="space-y-2">
            <Label htmlFor={`${source}-code`}>邮箱验证码</Label>
            <div className="grid grid-cols-[minmax(0,1fr)_112px] gap-2">
              <Input
                id={`${source}-code`}
                className="h-12"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value);
                  clearFeedback();
                }}
                placeholder="6 位验证码"
              />
              <Button type="button" variant="outline" className="h-12" onClick={handleSendCode} disabled={sendingCode}>
                {sendingCode ? <Loader2 className="h-4 w-4 animate-spin" /> : '发送验证码'}
              </Button>
            </div>
            {issuedCode && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                验证码：<span className="font-mono font-semibold">{issuedCode}</span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${source}-password`}>密码</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id={`${source}-password`}
                type={showPassword ? 'text' : 'password'}
                className="h-12 pl-10 pr-10"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  clearFeedback();
                }}
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-gray-500">{PLATFORM_PASSWORD_RULE_HINT}</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${source}-confirm-password`}>确认密码</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id={`${source}-confirm-password`}
                type={showPassword ? 'text' : 'password'}
                className="h-12 pl-10"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  clearFeedback();
                }}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
            <Checkbox checked={agreed} onCheckedChange={(checked) => setAgreed(Boolean(checked))} className="mt-0.5" />
            <span>
              我已阅读并同意{' '}
              <button
                type="button"
                onClick={(event) => {
                  event.preventDefault();
                  setShowAgreement(true);
                }}
                className="font-medium text-blue-600 underline-offset-2 hover:underline"
              >
                Starrysea 平台服务协议
              </button>
              、隐私政策与电子签署授权条款。
            </span>
          </label>

          <Dialog open={showAgreement} onOpenChange={setShowAgreement}>
            <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Starrysea 平台服务协议</DialogTitle>
                <DialogDescription>
                  本协议构成您与 Starrysea 平台之间就使用本平台服务所订立的具有法律约束力的合同。
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm leading-6 text-slate-700">
                <div className="space-y-2">
                  <h3 className="text-base font-semibold text-slate-900">一、定义</h3>
                  <p>
                    1.1 「本平台」指 Starrysea 平台，是由运营方搭建并运营的面向真实世界资产（RWA）发行、认购与管理服务的数字化平台。
                  </p>
                  <p>
                    1.2 「用户」指通过本平台注册并使用相关服务的个人或机构，包括但不限于发行方、中介机构与投资者。
                  </p>
                  <p>
                    1.3 「服务」指本平台提供的账户注册、身份认证（KYC/KYB）、资产发行、认购交易、信息披露及与之相关的技术、合规与运营支持。
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-semibold text-slate-900">二、用户注册与账户</h3>
                  <p>
                    2.1 用户应提供真实、准确、完整的注册信息，包括有效邮箱、企业资质证明及联系人信息；信息变更时应及时更新。
                  </p>
                  <p>
                    2.2 用户应妥善保管账户凭证，因账户泄露造成的损失由用户自行承担；平台发现或疑似账户被盗用时有权采取临时冻结等措施。
                  </p>
                  <p>
                    2.3 注册仅创建登录账户；企业证照、机构资料、KYC/KYB 及权限配置将在登录后继续完成。
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-semibold text-slate-900">三、身份认证与合规</h3>
                  <p>
                    3.1 用户应根据自身角色完成相应的 KYC/KYB 认证，并配合提供身份、企业资质、持股结构、资产证明等材料。
                  </p>
                  <p>
                    3.2 平台有权对用户提交材料进行审核，并通过、退回或拒绝申请；审核结果以平台记录为准。
                  </p>
                  <p>
                    3.3 用户承诺其行为符合所在地及交易相关司法管辖区的法律法规，不得利用本平台从事任何违法违规活动。
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-semibold text-slate-900">四、资产发行与认购</h3>
                  <p>
                    4.1 发行方应保证资产真实、合法、可溯源，并对披露信息的真实性、准确性、完整性承担责任。
                  </p>
                  <p>
                    4.2 投资者应在充分了解风险并完成合格投资者认证后自主决策，投资风险由投资者自行承担。
                  </p>
                  <p>
                    4.3 RWA 代币化产品存在底层资产估值波动、流动性不足、发行方违约、监管政策变化等风险，过往业绩不代表未来表现。
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-semibold text-slate-900">五、费用与结算</h3>
                  <p>
                    5.1 平台对发行、认购及管理服务收取相应费用，具体费率以平台公示为准。
                  </p>
                  <p>
                    5.2 用户应按约定支付相关费用；逾期支付可能影响服务使用，平台有权暂停或终止相关账户。
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-semibold text-slate-900">六、隐私与数据</h3>
                  <p>
                    6.1 平台依据隐私政策收集、存储、处理和共享用户信息，用户授权平台在合规范围内使用相关信息。
                  </p>
                  <p>
                    6.2 平台采取合理安全措施保护用户数据，但因不可抗力或第三方原因导致的信息泄露，平台在合理范围内免责。
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-semibold text-slate-900">七、电子签署授权</h3>
                  <p>
                    7.1 用户同意使用电子签署方式签署本协议及与本平台交易相关的文件，电子签名与手写签名具有同等法律效力。
                  </p>
                  <p>
                    7.2 用户同意平台以电子方式向其送达各类通知、确认与文件，视为有效送达。
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-semibold text-slate-900">八、责任与免责</h3>
                  <p>
                    8.1 因用户违反本协议或法律法规造成的损失，由用户承担全部责任。
                  </p>
                  <p>
                    8.2 在法律允许的范围内，平台对间接、附带或衍生损失不承担责任。
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-semibold text-slate-900">九、协议变更与终止</h3>
                  <p>
                    9.1 平台有权根据法律法规与业务发展修订本协议，修订内容在平台公示后生效；用户不同意修订可停止使用服务。
                  </p>
                  <p>
                    9.2 用户可申请注销账户；平台发现用户严重违约时有权单方终止服务并追究责任。
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-semibold text-slate-900">十、法律适用与争议解决</h3>
                  <p>
                    10.1 本协议适用平台运营主体注册地的法律法规。
                  </p>
                  <p>
                    10.2 因本协议产生的争议，双方应友好协商解决；协商不成的，提交平台运营地有管辖权的法院诉讼解决。
                  </p>
                </div>
              </div>
              <div className="mt-6 flex justify-end">
                <Button onClick={() => setShowAgreement(false)}>我已阅读</Button>
              </div>
            </DialogContent>
          </Dialog>

          {message && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-700">
              {message}
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <Button type="submit" className={cn('h-12 w-full text-white', accentClassName)} disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                注册中...
              </>
            ) : (
              <>
                {submitLabel}
                <ArrowRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
            <p>注册只创建登录账户；企业证照、机构资料、KYC/KYB 和权限配置会在登录后继续完成。</p>
          </div>
        </div>

        <p className="text-center text-sm text-gray-500">
          已有账户？
          <Link href={loginHref} className="ml-1 font-medium text-gray-900 hover:underline">
            去登录
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
