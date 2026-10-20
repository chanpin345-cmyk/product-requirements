'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Building2, CheckCircle2, FileText, Loader2, ShieldCheck, Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getWarehouseIssuerProfile, isValidCompanyCode, saveWarehouseIssuerProfile,
  requestIssuerEmailCode, validateIssuerEmailCode,
  type WarehouseIssuerEnterpriseProfile,
} from '@/lib/warehouse-issuer-profile';

/**
 * 仓单代币化 · 发行方企业信息完善弹窗（三个仓单页共用）
 * 联合登录后首次操作前需完善：企业名称 / 企业编码（统一社会信用代码）/ 企业证照上传 / 联系邮箱（V9.20，需邮箱验证码验证）。
 * 已完善时打开可查看/更新。
 */
export function WarehouseIssuerProfileDialog({
  open,
  onOpenChange,
  /** true=拦截弹窗（必须完善后才能关闭继续操作）；false=主动查看/更新 */
  mandatory = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mandatory?: boolean;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [companyCode, setCompanyCode] = useState('');
  const [certFileName, setCertFileName] = useState('');
  const [certFileSize, setCertFileSize] = useState<number | undefined>(undefined);
  /** V9.20：联系邮箱 + 验证码 */
  const [contactEmail, setContactEmail] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [issuedEmailCode, setIssuedEmailCode] = useState('');
  const [sendingEmailCode, setSendingEmailCode] = useState(false);
  const [savedProfile, setSavedProfile] = useState<WarehouseIssuerEnterpriseProfile | null>(null);
  /** mandatory 模式下：本次会话是否已提交成功（提交成功后才允许关闭弹窗） */
  const [hasSavedThisSession, setHasSavedThisSession] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 打开时回填已保存的企业信息
  useEffect(() => {
    if (!open || !mounted) return;
    const p = getWarehouseIssuerProfile();
    setSavedProfile(p);
    setCompanyName(p?.companyName || '');
    setCompanyCode(p?.companyCode || '');
    setCertFileName(p?.certificate?.fileName || '');
    setCertFileSize(p?.certificate?.size);
    setContactEmail(p?.contactEmail || '');
  }, [open, mounted]);

  const codeValid = isValidCompanyCode(companyCode);
  const codeTouched = companyCode.trim().length > 0;
  /** 旧数据兼容：已保存但缺证照时仍要求补传 */
  const prevIncomplete = Boolean(savedProfile && !(savedProfile.certificate?.fileName?.trim()));

  const handlePickFile = () => {
    // 演示：模拟选择证照文件（真实环境走 input[type=file]）
    setCertFileName('营业执照_统一社会信用代码_正本.pdf');
    setCertFileSize(2_411_520);
  };

  const handleSubmit = async () => {
    if (!companyName.trim()) {
      toast.error('请录入企业名称');
      return;
    }
    if (!companyCode.trim()) {
      toast.error('请录入企业编码（统一社会信用代码）');
      return;
    }
    if (!codeValid) {
      toast.error('企业编码格式不正确，应为 18 位统一社会信用代码（数字 + 大写字母）');
      return;
    }
    if (!certFileName.trim()) {
      toast.error('请上传企业证照');
      return;
    }
    // V9.20：联系邮箱 + 验证码校验
    const normalizedEmail = contactEmail.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      toast.error('请录入有效的联系邮箱');
      return;
    }
    const codeCheck = validateIssuerEmailCode(normalizedEmail, emailCode);
    if (!codeCheck.valid) {
      toast.error(codeCheck.message);
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((r) => setTimeout(r, 700));
      saveWarehouseIssuerProfile({
        companyName: companyName.trim(),
        companyCode: companyCode.trim().toUpperCase(),
        certificate: { fileName: certFileName.trim(), size: certFileSize, uploadedAt: new Date().toISOString() },
        contactEmail: normalizedEmail,
      });
      setHasSavedThisSession(true);
      toast.success('企业信息已完善，可以发起铸币申请 / 质押 / 解质押 / 销毁', {
        description: `${companyName.trim()} · 统一社会信用代码 ${companyCode.trim().toUpperCase()} · 联系邮箱 ${normalizedEmail} 已验证归档`,
      });
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (mandatory && !hasSavedThisSession) return; onOpenChange(next); }}>
      <DialogContent className="sm:max-w-lg" onPointerDownOutside={(e) => { if (mandatory) e.preventDefault(); }} onEscapeKeyDown={(e) => { if (mandatory) e.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-emerald-600" />
            {savedProfile && !prevIncomplete ? '企业信息（已完善 · 可更新）' : '完善企业信息'}
          </DialogTitle>
          <DialogDescription>
            {savedProfile && !prevIncomplete
              ? '更新企业名称 / 企业编码 / 企业证照 / 联系邮箱后，操作记录将按新信息归档'
              : '联合登录后首次发起铸币 / 质押 / 解质押 / 销毁前，请先完善以下四项企业信息（一次性，后续自动放行）'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* 企业名称 */}
          <div className="space-y-1.5">
            <Label htmlFor="wh-issuer-name">
              企业名称 <span className="text-red-500">*</span>
            </Label>
            <Input
              id="wh-issuer-name"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="请录入营业执照上的企业全称"
              className="h-10"
            />
          </div>

          {/* 企业编码 */}
          <div className="space-y-1.5">
            <Label htmlFor="wh-issuer-code">
              企业编码（统一社会信用代码） <span className="text-red-500">*</span>
            </Label>
            <Input
              id="wh-issuer-code"
              value={companyCode}
              onChange={(e) => setCompanyCode(e.target.value.toUpperCase())}
              placeholder="18 位统一社会信用代码"
              maxLength={18}
              className={`h-10 font-mono ${codeTouched && !codeValid ? 'border-red-300 focus-visible:ring-red-200' : ''}`}
            />
            <p className={`text-xs ${codeTouched && !codeValid ? 'text-red-600' : 'text-gray-400'}`}>
              {codeTouched && !codeValid
                ? '格式不正确：应为 18 位（数字 + 大写字母，不含 I/O/Z/S/V）'
                : '18 位数字 + 大写字母，与营业执照一致'}
            </p>
          </div>

          {/* V9.20：联系邮箱 + 验证码 */}
          <div className="space-y-1.5">
            <Label htmlFor="wh-issuer-email">
              联系邮箱 <span className="text-red-500">*</span>
            </Label>
            <Input
              id="wh-issuer-email"
              type="email"
              value={contactEmail}
              onChange={(e) => { setContactEmail(e.target.value); setIssuedEmailCode(''); }}
              placeholder="如 finance@company.com（用于业务通知与找回）"
              className="h-10"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wh-issuer-email-code">
              邮箱验证码 <span className="text-red-500">*</span>
            </Label>
            <div className="grid grid-cols-[minmax(0,1fr)_120px] gap-2">
              <Input
                id="wh-issuer-email-code"
                value={emailCode}
                onChange={(e) => setEmailCode(e.target.value)}
                placeholder="输入 6 位验证码"
                maxLength={6}
                className="h-10 font-mono"
              />
              <Button
                type="button"
                variant="outline"
                className="h-10"
                disabled={sendingEmailCode}
                onClick={async () => {
                  const normalized = contactEmail.trim().toLowerCase();
                  if (!normalized || !normalized.includes('@')) {
                    toast.error('请先录入有效的联系邮箱');
                    return;
                  }
                  setSendingEmailCode(true);
                  try {
                    await new Promise((r) => setTimeout(r, 400));
                    const result = requestIssuerEmailCode(normalized);
                    if (!result.success) {
                      toast.error(result.message);
                      return;
                    }
                    setIssuedEmailCode(result.code || '');
                    setEmailCode(result.code || '');
                  } finally {
                    setSendingEmailCode(false);
                  }
                }}
              >
                {sendingEmailCode ? <Loader2 className="h-4 w-4 animate-spin" /> : '发送验证码'}
              </Button>
            </div>
            {issuedEmailCode && (
              <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                验证码：<span className="font-mono font-semibold">{issuedEmailCode}</span>（演示环境回显，10 分钟内有效）
              </p>
            )}
          </div>

          {/* 企业证照 */}
          <div className="space-y-1.5">
            <Label>
              企业证照上传 <span className="text-red-500">*</span>
            </Label>
            {certFileName ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm text-gray-800 truncate">{certFileName}</div>
                    <div className="text-[11px] text-gray-400">
                      {certFileSize ? `${(certFileSize / 1024 / 1024).toFixed(1)} MB · ` : ''}已上传（单文件 ≤ 200MB）
                    </div>
                  </div>
                </div>
                <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={handlePickFile}>
                  <Upload className="h-3.5 w-3.5 mr-1" /> 重新上传
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handlePickFile}
                className="w-full rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center transition-colors hover:border-emerald-400 hover:bg-emerald-50/50"
              >
                <Upload className="mx-auto h-6 w-6 text-gray-400" />
                <div className="mt-2 text-sm text-gray-600">点击上传营业执照 / 企业证照</div>
                <div className="mt-1 text-[11px] text-gray-400">支持 PDF / 图片，单文件不能超过 200MB</div>
              </button>
            )}
          </div>

          {/* 已完善标识 */}
          {savedProfile && !prevIncomplete && (
            <div className="flex items-center gap-2 rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 text-xs text-gray-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              完善于 {new Date(savedProfile.completedAt).toLocaleString('zh-CN')} · 更新后将按新信息归档
            </div>
          )}
        </div>

        <DialogFooter>
          {!mandatory && (
            <Button variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
          )}
          <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={handleSubmit} disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <ShieldCheck className="h-4 w-4 mr-1" />}
            {savedProfile && !prevIncomplete ? '保存更新' : '确认完善并归档'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
