'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CreditCard } from 'lucide-react';
import { PledgeExtraMaterialsUploadList } from '@/components/warehouse/mint-materials';
import {
  getLatestCreditApplication, getActiveCredit, submitCreditApplication, useWarehouseCreditSignal,
  CREDIT_STATUS_LABELS, isCreditInReview,
  type WarehouseCreditApplication, type CreditApplicationStatus,
} from '@/lib/warehouse-credit-application';
import { getRemainingCredit } from '@/lib/warehouse-tokenization';
import type { PledgeExtraMaterialFile } from '@/lib/warehouse-tokenization';
import {
  Building2, CheckCircle2, FileText, Loader2, ShieldCheck, Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  getWarehouseIssuerProfile, saveWarehouseIssuerProfile,
  requestIssuerEmailCode, validateIssuerEmailCode,
  type WarehouseIssuerEnterpriseProfile,
} from '@/lib/warehouse-issuer-profile';

/**
 * 仓单代币化 · 发行方企业信息完善弹窗（三个仓单页共用）
 * 联合登录后首次操作前需完善：企业名称 / 企业证照编码 / 企业证照上传 / 联系邮箱（V9.20，需邮箱验证码验证）。
 * 已完善时打开可查看/更新。
 */
export function WarehouseIssuerProfileDialog({
  open,
  onOpenChange,
  /** true=拦截弹窗（必须完善后才能关闭继续操作）；false=主动查看/更新 */
  mandatory = false,
  /** V9.59：打开时自动展开授信重申表单（「调整授信」入口用——直接聚焦授信申请而非让用户再找） */
  initialCreditFocus = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mandatory?: boolean;
  initialCreditFocus?: boolean;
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
  // V9.58 企业预授信：授信状态、申请表单
  const creditSignal = useWarehouseCreditSignal();
  const [financeMaterial, setFinanceMaterial] = useState<PledgeExtraMaterialFile | null>(null);
  const [extraMaterials, setExtraMaterials] = useState<PledgeExtraMaterialFile[]>([]);
  const [expectedAmount, setExpectedAmount] = useState('');
  const [reapplyOpen, setReapplyOpen] = useState(false);  /** mandatory 模式下：本次会话是否已提交成功（提交成功后才允许关闭弹窗） */
  const [hasSavedThisSession, setHasSavedThisSession] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 打开时回填已保存的企业信息与授信申请
  useEffect(() => {
    if (!open || !mounted) return;
    const p = getWarehouseIssuerProfile();
    setSavedProfile(p);
    // V9.58：授信回填——驳回/重申时预填上一轮资料
    void creditSignal;
    const latest = getLatestCreditApplication();
    if (latest && (latest.status === 'rejected' || latest.status === 'approved')) {
      setFinanceMaterial(latest.financeMaterial ? { ...latest.financeMaterial } : null);
      setExtraMaterials((latest.extraMaterials ?? []).map((f) => ({ ...f })));
      setExpectedAmount(latest.expectedAmount ? String(latest.expectedAmount) : '');
    }
    // V9.59：「调整授信」入口直达授信重申表单
    setReapplyOpen(initialCreditFocus);
    setCompanyName(p?.companyName || '');
    setCompanyCode(p?.companyCode || '');
    setCertFileName(p?.certificate?.fileName || '');
    setCertFileSize(p?.certificate?.size);
    setContactEmail(p?.contactEmail || '');
  }, [open, mounted, initialCreditFocus]);

  /** 旧数据兼容：已保存但缺证照时仍要求补传 */
  const prevIncomplete = Boolean(savedProfile && !(savedProfile.certificate?.fileName?.trim()));

  const handlePickFile = () => {
    // 演示：模拟选择证照文件（真实环境走 input[type=file]）
    setCertFileName('营业执照_正本.pdf');
    setCertFileSize(2_411_520);
  };

  const handleSubmit = async () => {
    if (!companyName.trim()) {
      toast.error('请录入企业名称');
      return;
    }
    if (!companyCode.trim()) {
      toast.error('请录入企业证照编码');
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
    // V9.58 授信提交判定：未申请 / 驳回重提 / 已授信重申 → 保存 KYB 时同步提交授信申请
    const creditLatest = getLatestCreditApplication();
    const needCreditSubmit = !creditLatest
      || (creditLatest.status === 'rejected')
      || (creditLatest.status === 'approved' && reapplyOpen);
    const parsedExpected = Number(expectedAmount);
    if (needCreditSubmit && !financeMaterial) {
      toast.error('请上传企业财务资料（授信申请必传）');
      return;
    }
    if (needCreditSubmit && expectedAmount.trim() && (!Number.isFinite(parsedExpected) || parsedExpected <= 0)) {
      toast.error('期望授信额度需为大于 0 的数字');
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
      // V9.58：同步提交授信申请
      let creditSubmitted = false;
      if (needCreditSubmit && financeMaterial) {
        const submitted = submitCreditApplication({
          financeMaterial,
          extraMaterials,
          expectedAmount: expectedAmount.trim() ? parsedExpected : undefined,
        });
        creditSubmitted = Boolean(submitted);
      }
      setHasSavedThisSession(true);
      toast.success(creditSubmitted ? '企业信息已完善 · 授信申请已提交，待汇银业务专员初审' : '企业信息已完善，可以发起铸币申请 / 质押 / 解质押 / 销毁', {
        description: creditSubmitted
          ? `${companyName.trim()} · 授信申请第 ${getLatestCreditApplication()?.round ?? 1} 轮 · 财务资料已随申请归档`
          : `${companyName.trim()} · 企业证照编码 ${companyCode.trim()} · 联系邮箱 ${normalizedEmail} 已验证归档`,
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

          {/* 企业证照编码 */}
          <div className="space-y-1.5">
            <Label htmlFor="wh-issuer-code">
              企业证照编码 <span className="text-red-500">*</span>
            </Label>
            <Input
              id="wh-issuer-code"
              value={companyCode}
              onChange={(e) => setCompanyCode(e.target.value)}
              placeholder="请录入企业证照编码"
              className="h-10"
            />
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
              placeholder="如 finance@company.com"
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
                      {certFileSize ? `${(certFileSize / 1024 / 1024).toFixed(1)} MB · ` : ''}已上传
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

          {/* V9.58 企业预授信（KYB 弹窗集成 · 四态） */}
          {(() => {
            void creditSignal;
            const creditLatest: WarehouseCreditApplication | null = getLatestCreditApplication();
            const activeCredit = getActiveCredit();
            const inReview = creditLatest ? isCreditInReview(creditLatest) : false;
            const rem = getRemainingCredit();
            const showForm = !creditLatest || creditLatest.status === 'rejected' || (creditLatest.status === 'approved' && reapplyOpen);
            return (
              <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-medium text-gray-800 flex items-center gap-1.5">
                    <CreditCard className="h-4 w-4 text-blue-600" /> 企业预授信申请
                  </div>
                  {creditLatest && (
                    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                      creditLatest.status === 'approved' ? 'bg-emerald-100 text-emerald-700'
                      : creditLatest.status === 'rejected' ? 'bg-red-100 text-red-700'
                      : 'bg-blue-100 text-blue-700'
                    }`}>{CREDIT_STATUS_LABELS[creditLatest.status as CreditApplicationStatus]}</span>
                  )}
                </div>

                {/* 态一：审批中——只读进度卡，不渲染申请表单 */}
                {creditLatest && inReview && (
                  <div className="space-y-1.5 text-xs text-gray-600">
                    <div>第 {creditLatest.round} 轮申请审批中 · 财务资料与补充资料已随申请归档（本轮保存仅更新企业信息）</div>
                    {creditLatest.status === 'pending_second' && creditLatest.firstReviewedBy && (
                      <div>初审：{creditLatest.firstReviewedBy} 核定授信额度 {creditLatest.creditLimit?.toLocaleString('zh-CN')} USDC · {creditLatest.firstReviewedAt ? new Date(creditLatest.firstReviewedAt).toLocaleString('zh-CN') : ''}</div>
                    )}
                  </div>
                )}

                {/* 态二：已授信——额度卡 + 折叠重申 */}
                {activeCredit && !reapplyOpen && (
                  <div className="rounded-md border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs space-y-1">
                    <div className="flex justify-between"><span className="text-gray-500">生效授信额度</span><span className="font-semibold text-emerald-800">{activeCredit.finalLimit?.toLocaleString('zh-CN')} USDC</span></div>
                    <div className="flex justify-between"><span className="text-gray-500">在途占用 / 剩余</span><span className="text-gray-800">{rem.occupied.toLocaleString('zh-CN')} / {rem.remaining.toLocaleString('zh-CN')} USDC</span></div>
                    <button type="button" className="text-blue-600 hover:underline" onClick={() => setReapplyOpen(true)}>调整授信额度（重新申请）→</button>
                  </div>
                )}

                {/* 态三：驳回——红卡理由 */}
                {creditLatest && creditLatest.status === 'rejected' && (
                  <div className="rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-700 space-y-0.5">
                    <div>第 {creditLatest.round} 轮被驳回（{creditLatest.rejectedStage === 'second' ? '复核阶段' : '初审阶段'}）· {creditLatest.rejectedBy}</div>
                    <div>驳回意见：{creditLatest.rejectReason}</div>
                    <div className="text-red-600">请按驳回意见修改资料后重新提交（下方表单已预填上一轮内容）。</div>
                  </div>
                )}

                {/* 申请表单（未申请 / 驳回重提 / 已授信重申） */}
                {showForm && (
                  <div className="space-y-2.5">
                    <div className="space-y-1.5">
                      <Label className="text-xs">
                        企业财务资料 <span className="text-red-500">*</span>
                        <span className="text-[11px] font-normal text-gray-400 ml-1">审计报告 / 财报 / 纳税证明等，单份必传</span>
                      </Label>
                      {financeMaterial ? (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2">
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-gray-800 truncate">{financeMaterial.name}</div>
                            <div className="text-[11px] text-gray-500">{financeMaterial.size ? `${(financeMaterial.size / 1024 / 1024).toFixed(1)} MB` : '—'} · 已上传</div>
                          </div>
                          <label className="inline-flex items-center h-7 px-2.5 rounded-md text-xs cursor-pointer border border-gray-200 text-gray-600 hover:bg-gray-50">
                            重新上传
                            <input
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg,.webp"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                if (f.size > 200 * 1024 * 1024) { toast.error('单文件不能超过 200MB'); return; }
                                if (f.size > 2 * 1024 * 1024) {
                                  setFinanceMaterial({ id: `fin_${Date.now()}`, name: f.name, size: f.size, uploadedAt: new Date().toISOString(), uploadedBy: '无锡仓商户' });
                                } else {
                                  const reader = new FileReader();
                                  reader.onload = () => setFinanceMaterial({ id: `fin_${Date.now()}`, name: f.name, size: f.size, dataUrl: typeof reader.result === 'string' ? reader.result : undefined, uploadedAt: new Date().toISOString(), uploadedBy: '无锡仓商户' });
                                  reader.readAsDataURL(f);
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-blue-300 bg-white px-3 py-4 cursor-pointer hover:bg-blue-50/50 transition-colors">
                          <CreditCard className="h-5 w-5 text-blue-400" />
                          <span className="text-xs text-gray-600">点击上传企业财务资料（必传）</span>
                          <span className="text-[11px] text-gray-400">支持 PDF / 图片，单文件不超过 200MB</span>
                          <input
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,.webp"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              if (f.size > 200 * 1024 * 1024) { toast.error('单文件不能超过 200MB'); return; }
                              if (f.size > 2 * 1024 * 1024) {
                                setFinanceMaterial({ id: `fin_${Date.now()}`, name: f.name, size: f.size, uploadedAt: new Date().toISOString(), uploadedBy: '无锡仓商户' });
                              } else {
                                const reader = new FileReader();
                                reader.onload = () => setFinanceMaterial({ id: `fin_${Date.now()}`, name: f.name, size: f.size, dataUrl: typeof reader.result === 'string' ? reader.result : undefined, uploadedAt: new Date().toISOString(), uploadedBy: '无锡仓商户' });
                                reader.readAsDataURL(f);
                              }
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">其他补充资料 <span className="text-[11px] font-normal text-gray-400">选传 · 可多份</span></Label>
                      <PledgeExtraMaterialsUploadList files={extraMaterials} onChange={setExtraMaterials} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">期望授信额度（USDC）<span className="text-[11px] font-normal text-gray-400">选填 · 汇银核定结果以此为准外另行评定</span></Label>
                      <Input type="number" value={expectedAmount} onChange={(e) => setExpectedAmount(e.target.value)} placeholder="如 2000000" className="h-9 text-sm" />
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* 已完善标识 */}
          {savedProfile && !prevIncomplete && (
            <div className="flex items-center gap-2 rounded-lg bg-gray-50 border border-gray-200 px-3 py-2 text-xs text-gray-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              完善于 {new Date(savedProfile.completedAt).toLocaleString('zh-CN')}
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
