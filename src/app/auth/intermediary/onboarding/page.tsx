'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Layers, Upload, ArrowRight, BriefcaseBusiness } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EnterpriseMaterialUploadCard } from '@/components/common/enterprise-material-upload-card';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { saveEnterpriseOnboardingRecord } from '@/lib/enterprise-onboarding';
import { getIntermediaryCredentialByEmail } from '@/lib/intermediary-auth';
import type { DemoRole } from '@/contexts/demo-mode-context';
import { getIntermediaryByEmail, INTERMEDIARY_TYPE_CONFIG, upsertIntermediaryEnterpriseDocument } from '@/lib/intermediary-utils';

const INTERMEDIARY_ROLE_LABEL_MAP: Record<DemoRole, string> = {
  investor_retail: '普通投资者',
  investor_accredited: '合格投资者',
  investor_institutional: '机构投资者',
  issuer_project: '发行方',
  issuer_intermediary: '持牌券商',
  intermediary_law: '律师事务所',
  intermediary_accounting: '会计师事务所',
  intermediary_security: '技术审计机构',
  intermediary_secretary: '基金秘书',
  intermediary_licensed: '持牌券商',
  intermediary_contract_tech: '合约技术服务机构',
  admin: '管理员',
};

export default function IntermediaryOnboardingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { switchRole } = useDemoMode();
  const [docType, setDocType] = useState<'domestic_business_license' | 'overseas_cr_certificate'>(
    'domestic_business_license',
  );
  const [companyName, setCompanyName] = useState('星海合作机构有限公司');
  const [companyAddress, setCompanyAddress] = useState('香港湾仔港湾道 18 号 12 楼');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('+852 6234 5678');
  const [contactEmail, setContactEmail] = useState('');
  const [companyCertificateFileName, setCompanyCertificateFileName] = useState('营业执照_示例.pdf');
  const [authorizationLetterFileName, setAuthorizationLetterFileName] = useState('公司授权书_示例.pdf');
  const [authorizedSignerIdFrontFileName, setAuthorizedSignerIdFrontFileName] = useState('被授权人身份证正面照_示例.jpg');
  const [authorizedSignerIdBackFileName, setAuthorizedSignerIdBackFileName] = useState('被授权人身份证反面照_示例.jpg');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const email = useMemo(() => searchParams.get('email') || '', [searchParams]);
  const redirect = useMemo(() => searchParams.get('redirect') || '/intermediary/workbench', [searchParams]);
  const roleParam = useMemo(() => searchParams.get('role') as DemoRole | null, [searchParams]);
  const role: DemoRole =
    roleParam && roleParam in INTERMEDIARY_ROLE_LABEL_MAP ? roleParam : 'intermediary_licensed';
  const registeredIntermediary = useMemo(() => (email ? getIntermediaryByEmail(email) : null), [email]);
  const roleLabel = registeredIntermediary
    ? INTERMEDIARY_TYPE_CONFIG[registeredIntermediary.type].label
    : INTERMEDIARY_ROLE_LABEL_MAP[role];

  const fillDemoMaterials = () => {
    setCompanyCertificateFileName(docType === 'domestic_business_license' ? '营业执照_示例.pdf' : 'CR_注册证书_示例.pdf');
    setAuthorizationLetterFileName('公司授权书_示例.pdf');
    setAuthorizedSignerIdFrontFileName('被授权人身份证正面照_示例.jpg');
    setAuthorizedSignerIdBackFileName('被授权人身份证反面照_示例.jpg');
  };

  const clearDemoMaterials = () => {
    setCompanyCertificateFileName('');
    setAuthorizationLetterFileName('');
    setAuthorizedSignerIdFrontFileName('');
    setAuthorizedSignerIdBackFileName('');
  };

  const handleSubmit = () => {
    const nextCompanyName = companyName.trim() || registeredIntermediary?.name || '';
    const nextCompanyAddress = companyAddress.trim() || registeredIntermediary?.address || '';
    const nextContactName = contactName.trim() || registeredIntermediary?.contactPerson || '';
    const nextContactPhone = contactPhone.trim() || registeredIntermediary?.contactPhone || '';
    const nextContactEmail = contactEmail.trim() || registeredIntermediary?.contactEmail || '';
    if (
      !email ||
      !nextCompanyName ||
      !nextCompanyAddress ||
      !nextContactName ||
      !nextContactPhone ||
      !nextContactEmail ||
      !companyCertificateFileName.trim() ||
      !authorizationLetterFileName.trim() ||
      !authorizedSignerIdFrontFileName.trim() ||
      !authorizedSignerIdBackFileName.trim()
    ) {
      return;
    }
    if (!getIntermediaryCredentialByEmail(email)) return;
    setSubmitting(true);
    saveEnterpriseOnboardingRecord({
      portal: 'intermediary',
      email,
      docType,
      profile: {
        companyName: nextCompanyName,
        companyAddress: nextCompanyAddress,
        contactName: nextContactName,
        contactPhone: nextContactPhone,
        contactEmail: nextContactEmail,
      },
      materials: [
        {
          type: 'company_certificate',
          label: docType === 'domestic_business_license' ? '营业执照 / 企业证照' : 'CR / 注册证书',
          fileName: companyCertificateFileName.trim(),
        },
        {
          type: 'authorization_letter',
          label: '公司授权书',
          fileName: authorizationLetterFileName.trim(),
        },
        {
          type: 'authorized_signer_id_front',
          label: '被授权人身份证正面照',
          fileName: authorizedSignerIdFrontFileName.trim(),
        },
        {
          type: 'authorized_signer_id_back',
          label: '被授权人身份证反面照',
          fileName: authorizedSignerIdBackFileName.trim(),
        },
      ],
    });
    upsertIntermediaryEnterpriseDocument({
      email,
      fileName: companyCertificateFileName.trim(),
      domestic: docType === 'domestic_business_license',
      profile: {
        companyName: nextCompanyName,
        address: nextCompanyAddress,
        contactPerson: nextContactName,
        contactPhone: nextContactPhone,
        contactEmail: nextContactEmail,
      },
      authorizationLetterFileName: authorizationLetterFileName.trim(),
      authorizedSignerIdFrontFileName: authorizedSignerIdFrontFileName.trim(),
      authorizedSignerIdBackFileName: authorizedSignerIdBackFileName.trim(),
    });
    switchRole(role);
    setSubmitted(true);
    setTimeout(() => {
      router.push('/auth/intermediary/login');
    }, 1200);
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-amber-50">
      <header className="p-4">
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-amber-600 to-amber-700 flex items-center justify-center">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <span className="font-bold text-lg text-gray-900">Starrysea</span>
        </Link>
      </header>
      <main className="flex items-center justify-center px-4 py-10">
        <Card className="w-full max-w-3xl border-0 shadow-xl">
          <CardHeader className="space-y-2 text-center">
            <div className="mx-auto h-12 w-12 rounded-xl bg-amber-100 flex items-center justify-center">
              <BriefcaseBusiness className="h-6 w-6 text-amber-700" />
            </div>
            <CardTitle className="text-2xl font-bold">上传企业证照</CardTitle>
            <CardDescription>当前账户处于待生效状态，提交证照后将进入管理员审核。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-3">
              <div className="space-y-2 md:col-span-1">
                <Label>登录邮箱</Label>
                <Input value={email} readOnly className="bg-white" />
              </div>
              <div className="space-y-2 md:col-span-1">
                <Label>当前机构角色</Label>
                <Input value={roleLabel} readOnly className="bg-white" />
              </div>
              <div className="space-y-2 md:col-span-1">
                <Label>证照类型</Label>
                <Select value={docType} onValueChange={(value) => setDocType(value as 'domestic_business_license' | 'overseas_cr_certificate')}>
                  <SelectTrigger className="bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="domestic_business_license">境内：营业执照</SelectItem>
                    <SelectItem value="overseas_cr_certificate">境外：CR / 注册证书</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>企业名称</Label>
                <Input
                  value={companyName}
                  onChange={(event) => setCompanyName(event.target.value)}
                  placeholder={registeredIntermediary?.name || '请输入企业名称'}
                />
              </div>
              <div className="space-y-2">
                <Label>联系人</Label>
                <Input
                  value={contactName}
                  onChange={(event) => setContactName(event.target.value)}
                  placeholder={registeredIntermediary?.contactPerson || '请输入联系人姓名'}
                />
              </div>
              <div className="space-y-2">
                <Label>企业地址</Label>
                <Input
                  value={companyAddress}
                  onChange={(event) => setCompanyAddress(event.target.value)}
                  placeholder={registeredIntermediary?.address || '请输入企业注册地址或经营地址'}
                />
              </div>
              <div className="space-y-2">
                <Label>联系人手机号</Label>
                <Input
                  value={contactPhone}
                  onChange={(event) => setContactPhone(event.target.value)}
                  placeholder={registeredIntermediary?.contactPhone || '请输入联系人手机号'}
                />
              </div>
              <div className="space-y-2">
                <Label>联系邮箱 *</Label>
                <Input
                  type="email"
                  value={contactEmail}
                  onChange={(event) => setContactEmail(event.target.value)}
                  placeholder={registeredIntermediary?.contactEmail || '请输入联系邮箱（用于发行方/平台联系）'}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-100 bg-amber-50/70 p-4">
              <div>
                <p className="text-sm font-semibold text-amber-950">材料上传</p>
                <p className="mt-1 text-xs text-amber-700">
                  企业基础信息和四份材料均为首次引导必填，可清空后重新填写，也可快速补齐材料名称。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" className="bg-white" onClick={clearDemoMaterials}>
                  清空材料
                </Button>
                <Button type="button" className="bg-amber-600 hover:bg-amber-700" onClick={fillDemoMaterials}>
                  填充材料名称
                </Button>
              </div>
            </div>

            <div className="grid gap-4">
              <EnterpriseMaterialUploadCard
                title={docType === 'domestic_business_license' ? '营业执照 / 企业证照' : 'CR / 注册证书'}
                description="用于确认机构主体身份，是机构账户从待生效状态转为可参与RWA协作流程的基础材料。"
                hints={docType === 'domestic_business_license' ? ['境内机构', '营业执照', 'PDF / JPG'] : ['境外机构', 'CR / 注册证书', 'PDF / JPG']}
                value={companyCertificateFileName}
                onChange={setCompanyCertificateFileName}
                placeholder="例如：机构营业执照_示例.pdf"
              />
              <EnterpriseMaterialUploadCard
                title="公司授权书"
                description="用于证明当前账号对应的操作人已获授权，可代表机构接收任务、提交材料与推进项目协作。"
                hints={['授权主体', '授权范围', '盖章版本']}
                value={authorizationLetterFileName}
                onChange={setAuthorizationLetterFileName}
                placeholder="例如：RWA平台操作授权书.pdf"
              />
              <EnterpriseMaterialUploadCard
                title="被授权人身份证正面照"
                description="用于核验被授权操作人的身份信息正面，需与公司授权书中的被授权人保持一致。"
                hints={['身份证正面', '清晰可识别', 'JPG / PNG / PDF']}
                value={authorizedSignerIdFrontFileName}
                onChange={setAuthorizedSignerIdFrontFileName}
                placeholder="例如：被授权人身份证正面照.jpg"
              />
              <EnterpriseMaterialUploadCard
                title="被授权人身份证反面照"
                description="用于核验被授权操作人的身份证反面信息，需与正面照配套提交。"
                hints={['身份证反面', '有效期清晰', 'JPG / PNG / PDF']}
                value={authorizedSignerIdBackFileName}
                onChange={setAuthorizedSignerIdBackFileName}
                placeholder="例如：被授权人身份证反面照.jpg"
              />
            </div>

            <div className="rounded-2xl border border-dashed border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
              企业基础信息和四份材料均为首次引导必填。可手动填写文件名或点击上传区选择文件；接入上传服务后，可继续支持拖拽上传、文件预览、替换和审核回显。
            </div>
            {submitted && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                当前用户状态为“审核中”。请耐心等待审核，审核将在 3 个工作日内完成。
              </div>
            )}
            <Button
              className="w-full h-11 bg-amber-600 hover:bg-amber-700"
              onClick={handleSubmit}
              disabled={
                !email ||
                !(companyName.trim() || registeredIntermediary?.name) ||
                !(companyAddress.trim() || registeredIntermediary?.address) ||
                !(contactName.trim() || registeredIntermediary?.contactPerson) ||
                !(contactPhone.trim() || registeredIntermediary?.contactPhone) ||
                !companyCertificateFileName.trim() ||
                !authorizationLetterFileName.trim() ||
                !authorizedSignerIdFrontFileName.trim() ||
                !authorizedSignerIdBackFileName.trim() ||
                submitting ||
                submitted
              }
            >
              <Upload className="h-4 w-4 mr-2" />
              {submitted ? '已提交，审核中' : submitting ? '提交中...' : '提交企业材料并进入审核中'}
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
