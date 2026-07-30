'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Layers, Upload, ArrowRight, Building2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EnterpriseMaterialUploadCard } from '@/components/common/enterprise-material-upload-card';
import { useAuth } from '@/contexts/auth-context';
import { saveEnterpriseOnboardingRecord } from '@/lib/enterprise-onboarding';
import { submitIssuerKYB } from '@/contexts/auth-context';

export default function IssuerOnboardingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const [docType, setDocType] = useState<'domestic_business_license' | 'overseas_cr_certificate'>(
    'domestic_business_license',
  );
  const [companyName, setCompanyName] = useState('Asia Pacific Treasury');
  const [companyAddress, setCompanyAddress] = useState('1 Raffles Place, #28-61 Singapore');
  const [contactName, setContactName] = useState(user?.name || '');
  const [contactPhone, setContactPhone] = useState('+65 6123 4567');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [registrationNumber, setRegistrationNumber] = useState('REG-MMFA-PACU');
  const [jurisdiction, setJurisdiction] = useState('新加坡 (Singapore)');

  const JURISDICTION_OPTIONS = [
    { value: '香港特别行政区', label: '香港特别行政区' },
    { value: '新加坡 (Singapore)', label: '新加坡 (Singapore)' },
    { value: '美国 (United States)', label: '美国 (United States)' },
    { value: '开曼群岛 (Cayman Islands)', label: '开曼群岛 (Cayman Islands)' },
    { value: '英属维尔京群岛 (BVI)', label: '英属维尔京群岛 (BVI)' },
    { value: '百慕大 (Bermuda)', label: '百慕大 (Bermuda)' },
    { value: '卢森堡 (Luxembourg)', label: '卢森堡 (Luxembourg)' },
    { value: '爱尔兰 (Ireland)', label: '爱尔兰 (Ireland)' },
    { value: '日本 (Japan)', label: '日本 (Japan)' },
    { value: '韩国 (South Korea)', label: '韩国 (South Korea)' },
    { value: '澳大利亚 (Australia)', label: '澳大利亚 (Australia)' },
    { value: '英国 (United Kingdom)', label: '英国 (United Kingdom)' },
    { value: '德国 (Germany)', label: '德国 (Germany)' },
    { value: '法国 (France)', label: '法国 (France)' },
    { value: '瑞士 (Switzerland)', label: '瑞士 (Switzerland)' },
    { value: '其他', label: '其他' },
  ];
  const [registrationDate, setRegistrationDate] = useState('2026-02-10');
  const [website, setWebsite] = useState('https://asia-pacific-treasury.example.com');
  const [companyCertificateFileName, setCompanyCertificateFileName] = useState('营业执照_示例.pdf');
  const [authorizationLetterFileName, setAuthorizationLetterFileName] = useState('公司授权书_示例.pdf');
  const [authorizedSignerIdFrontFileName, setAuthorizedSignerIdFrontFileName] = useState('被授权人身份证正面照_示例.jpg');
  const [authorizedSignerIdBackFileName, setAuthorizedSignerIdBackFileName] = useState('被授权人身份证反面照_示例.jpg');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const redirect = useMemo(() => searchParams.get('redirect') || '/issuer/assets', [searchParams]);
  const email = user?.email || '';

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
    if (
      !email ||
      !companyName.trim() ||
      !companyAddress.trim() ||
      !contactName.trim() ||
      !contactPhone.trim() ||
      !contactEmail.trim() ||
      !companyCertificateFileName.trim() ||
      !authorizationLetterFileName.trim() ||
      !authorizedSignerIdFrontFileName.trim() ||
      !authorizedSignerIdBackFileName.trim()
    ) {
      return;
    }
    setSubmitting(true);
    saveEnterpriseOnboardingRecord({
      portal: 'issuer',
      email,
      docType,
      profile: {
        companyName: companyName.trim(),
        companyAddress: companyAddress.trim(),
        contactName: contactName.trim(),
        contactPhone: contactPhone.trim(),
        contactEmail: contactEmail.trim(),
        jurisdiction: jurisdiction.trim(),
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
    submitIssuerKYB(email, {
      businessLicense: companyCertificateFileName.trim(),
      authorizedSigner: authorizationLetterFileName.trim(),
      directorIds: [authorizedSignerIdFrontFileName.trim(), authorizedSignerIdBackFileName.trim()],
      authorizedSignerIdFront: authorizedSignerIdFrontFileName.trim(),
      authorizedSignerIdBack: authorizedSignerIdBackFileName.trim(),
    }, {
      companyName: companyName.trim(),
      registrationNumber: registrationNumber.trim(),
      jurisdiction: jurisdiction.trim(),
      registrationDate: registrationDate.trim(),
      address: companyAddress.trim(),
      website: website.trim() || undefined,
      contactName: contactName.trim(),
      contactPhone: contactPhone.trim(),
      contactEmail: contactEmail.trim(),
    })
      .then(() => {
        setSubmitted(true);
        setTimeout(() => {
          router.push('/auth/issuer/login');
        }, 1200);
      })
      .finally(() => setSubmitting(false));
  };

  const handleKYBSubmit = () => {
    submitIssuerKYB(email, {
      businessLicense: companyCertificateFileName.trim(),
      authorizedSigner: authorizationLetterFileName.trim(),
      directorIds: [authorizedSignerIdFrontFileName.trim(), authorizedSignerIdBackFileName.trim()],
      authorizedSignerIdFront: authorizedSignerIdFrontFileName.trim(),
      authorizedSignerIdBack: authorizedSignerIdBackFileName.trim(),
    }, {
      companyName: companyName.trim(),
      registrationNumber: registrationNumber.trim(),
      jurisdiction: jurisdiction.trim(),
      registrationDate: registrationDate.trim(),
      address: companyAddress.trim(),
      website: website.trim() || undefined,
      contactName: contactName.trim(),
      contactPhone: contactPhone.trim(),
      contactEmail: contactEmail.trim(),
    });
    handleSubmit();
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-indigo-50">
      <header className="p-4">
        <Link href="/" className="inline-flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <span className="font-bold text-lg text-gray-900">Starrysea</span>
        </Link>
      </header>
      <main className="flex items-center justify-center px-4 py-10">
        <Card className="w-full max-w-3xl border-0 shadow-xl">
          <CardHeader className="space-y-2 text-center">
            <div className="mx-auto h-12 w-12 rounded-xl bg-indigo-100 flex items-center justify-center">
              <Building2 className="h-6 w-6 text-indigo-600" />
            </div>
            <CardTitle className="text-2xl font-bold">上传企业证照</CardTitle>
            <CardDescription>当前账户处于待生效状态，提交证照后将进入管理员审核。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>登录邮箱</Label>
                <Input value={email} readOnly className="bg-white" />
              </div>
              <div className="space-y-2">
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
                <Label>企业名称 <span className="text-red-500">*</span></Label>
                <Input value={companyName} onChange={(event) => setCompanyName(event.target.value)} placeholder="请输入企业名称" />
              </div>
              <div className="space-y-2">
                <Label>注册编号 <span className="text-red-500">*</span></Label>
                <Input value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value)} placeholder="请输入注册编号" />
              </div>
              <div className="space-y-2">
                <Label>注册管辖区 <span className="text-red-500">*</span></Label>
                <Select value={jurisdiction} onValueChange={setJurisdiction}>
                  <SelectTrigger className="bg-white h-12">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {JURISDICTION_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>注册日期 <span className="text-red-500">*</span></Label>
                <Input type="date" value={registrationDate} onChange={(event) => setRegistrationDate(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>注册地址 <span className="text-red-500">*</span></Label>
                <Input value={companyAddress} onChange={(event) => setCompanyAddress(event.target.value)} placeholder="请输入企业注册地址" />
              </div>
              <div className="space-y-2">
                <Label>公司官网</Label>
                <Input type="url" value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://" />
              </div>
              <div className="space-y-2">
                <Label>联系人</Label>
                <Input value={contactName} onChange={(event) => setContactName(event.target.value)} placeholder="请输入联系人姓名" />
              </div>
              <div className="space-y-2">
                <Label>联系人手机号</Label>
                <Input value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} placeholder="请输入联系人手机号" />
              </div>
              <div className="space-y-2">
                <Label>联系邮箱 <span className="text-red-500">*</span></Label>
                <Input type="email" value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} placeholder="请输入联系邮箱（用于平台/中介机构联系）" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
              <div>
                <p className="text-sm font-semibold text-indigo-950">材料上传</p>
                <p className="mt-1 text-xs text-indigo-700">
                  请按企业类型补齐发行方入驻所需材料，文件名会作为提交审核的材料记录。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" className="bg-white" onClick={clearDemoMaterials}>
                  清空材料
                </Button>
                <Button type="button" className="bg-indigo-600 hover:bg-indigo-700" onClick={fillDemoMaterials}>
                  填充材料名称
                </Button>
              </div>
            </div>

            <div className="grid gap-4">
              <EnterpriseMaterialUploadCard
                title={docType === 'domestic_business_license' ? '营业执照 / 企业证照' : 'CR / 注册证书'}
                description="用于确认发行主体的注册身份与基础工商信息，是企业账户生效的基础材料。"
                hints={docType === 'domestic_business_license' ? ['境内企业', '营业执照', 'PDF / JPG'] : ['境外企业', 'CR / 注册证书', 'PDF / JPG']}
                value={companyCertificateFileName}
                onChange={setCompanyCertificateFileName}
                placeholder="例如：Starrysea发行主体营业执照.pdf"
              />
              <EnterpriseMaterialUploadCard
                title="公司授权书"
                description="用于证明当前操作人已获得公司授权，可代表企业在平台内推进RWA项目相关流程。"
                hints={['公司抬头', '授权范围', '盖章版本']}
                value={authorizationLetterFileName}
                onChange={setAuthorizationLetterFileName}
                placeholder="例如：平台业务授权书_2026.pdf"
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

            <div className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/70 p-4 text-sm text-indigo-900">
              企业基础信息和四份材料均为首次引导必填。可直接填写文件名或点击上传区选择文件；接入上传服务后，可继续支持拖拽上传、预览、替换和删除能力。
            </div>
            {submitted && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                当前用户状态为“审核中”。请耐心等待审核，审核将在 3 个工作日内完成。
              </div>
            )}
            <Button
              className="w-full h-11 bg-indigo-600 hover:bg-indigo-700"
              onClick={handleKYBSubmit}
              disabled={
                !email ||
                !companyName.trim() ||
                !registrationNumber.trim() ||
                !jurisdiction.trim() ||
                !registrationDate.trim() ||
                !companyAddress.trim() ||
                !contactEmail.trim() ||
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
