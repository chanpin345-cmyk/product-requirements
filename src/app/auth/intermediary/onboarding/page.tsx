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
import { saveEnterpriseOnboardingRecord, type EnterpriseOnboardingMaterial } from '@/lib/enterprise-onboarding';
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
  scf_huiyin: '金融机构供应链金融后台',
  custody_system: 'RWA 代币托管钱包系统',
  wallet_console: 'Starrysea 钱包后台',
  wms_warehouse: '金融机构无锡仓 · 保税仓管理系统',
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
  const [jurisdiction, setJurisdiction] = useState('香港特别行政区');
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
    { value: '中国内地', label: '中国内地' },
    { value: '其他', label: '其他' },
  ];
  const [companyCertificateFileName, setCompanyCertificateFileName] = useState('营业执照_示例.pdf');
  const [authorizationLetterFileName, setAuthorizationLetterFileName] = useState('公司授权书_示例.pdf');
  const [authorizedSignerIdFrontFileName, setAuthorizedSignerIdFrontFileName] = useState('被授权人身份证正面照_示例.jpg');
  const [authorizedSignerIdBackFileName, setAuthorizedSignerIdBackFileName] = useState('被授权人身份证反面照_示例.jpg');
  const [vaspLicenseFileName, setVaspLicenseFileName] = useState('');
  const [otherLicenseFileName, setOtherLicenseFileName] = useState('');
  const [lawyerCredentialFileName, setLawyerCredentialFileName] = useState('');
  const [cpaCredentialFileName, setCpaCredentialFileName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const email = useMemo(() => searchParams?.get('email') || '', [searchParams]);
  const roleParam = useMemo(() => (searchParams?.get('role') as DemoRole | null) ?? null, [searchParams]);
  const role: DemoRole =
    roleParam && roleParam in INTERMEDIARY_ROLE_LABEL_MAP ? roleParam : 'intermediary_licensed';
  const registeredIntermediary = useMemo(() => (email ? getIntermediaryByEmail(email) : null), [email]);
  const roleLabel = registeredIntermediary
    ? INTERMEDIARY_TYPE_CONFIG[registeredIntermediary.type].label
    : INTERMEDIARY_ROLE_LABEL_MAP[role];

  const intermediaryType = registeredIntermediary?.type
    || (role === 'intermediary_law' ? 'law_firm'
      : role === 'intermediary_accounting' ? 'accounting_firm'
      : 'licensed_entity');
  const isLicensedBroker = intermediaryType === 'licensed_entity';
  const isLawFirm = intermediaryType === 'law_firm';
  const isAccountingFirm = intermediaryType === 'accounting_firm';

  const fillDemoMaterials = () => {
    setCompanyCertificateFileName(docType === 'domestic_business_license' ? '营业执照_示例.pdf' : 'CR_注册证书_示例.pdf');
    setAuthorizationLetterFileName('公司授权书_示例.pdf');
    setAuthorizedSignerIdFrontFileName('被授权人身份证正面照_示例.jpg');
    setAuthorizedSignerIdBackFileName('被授权人身份证反面照_示例.jpg');
    if (isLicensedBroker) {
      setVaspLicenseFileName('VASP虚拟资产服务商牌照_示例.pdf');
      setOtherLicenseFileName('');
    }
    if (isLawFirm) {
      setLawyerCredentialFileName('经办律师执业证_示例.pdf');
    }
    if (isAccountingFirm) {
      setCpaCredentialFileName('注册会计师执业证书_示例.pdf');
    }
  };

  const clearDemoMaterials = () => {
    setCompanyCertificateFileName('');
    setAuthorizationLetterFileName('');
    setAuthorizedSignerIdFrontFileName('');
    setAuthorizedSignerIdBackFileName('');
    setVaspLicenseFileName('');
    setOtherLicenseFileName('');
    setLawyerCredentialFileName('');
    setCpaCredentialFileName('');
  };

  const handleSubmit = () => {
    const nextCompanyName = companyName.trim() || registeredIntermediary?.name || '';
    const nextCompanyAddress = companyAddress.trim() || registeredIntermediary?.address || '';
    const nextContactName = contactName.trim() || registeredIntermediary?.contactPerson || '';
    const nextContactPhone = contactPhone.trim() || registeredIntermediary?.contactPhone || '';
    const nextContactEmail = contactEmail.trim() || registeredIntermediary?.contactEmail || '';
    const nextJurisdiction = jurisdiction.trim() || registeredIntermediary?.jurisdiction || '';
    if (
      !email ||
      !nextCompanyName ||
      !nextCompanyAddress ||
      !nextContactName ||
      !nextContactPhone ||
      !nextContactEmail ||
      !nextJurisdiction ||
      !companyCertificateFileName.trim() ||
      !authorizationLetterFileName.trim() ||
      !authorizedSignerIdFrontFileName.trim() ||
      !authorizedSignerIdBackFileName.trim() ||
      (isLicensedBroker && !vaspLicenseFileName.trim()) ||
      (isLawFirm && !lawyerCredentialFileName.trim()) ||
      (isAccountingFirm && !cpaCredentialFileName.trim())
    ) {
      return;
    }
    if (!getIntermediaryCredentialByEmail(email)) return;
    setSubmitting(true);
    const extraMaterials: EnterpriseOnboardingMaterial[] = [];
    if (isLicensedBroker) {
      extraMaterials.push({ type: 'vasp_license', label: 'VASP 虚拟资产服务商牌照', fileName: vaspLicenseFileName.trim() });
      if (otherLicenseFileName.trim()) {
        extraMaterials.push({ type: 'other_license', label: '其他牌照', fileName: otherLicenseFileName.trim() });
      }
    }
    if (isLawFirm && lawyerCredentialFileName.trim()) {
      extraMaterials.push({ type: 'lawyer_credential', label: '经办律师执业证件', fileName: lawyerCredentialFileName.trim() });
    }
    if (isAccountingFirm && cpaCredentialFileName.trim()) {
      extraMaterials.push({ type: 'cpa_credential', label: '注册会计师执业证书', fileName: cpaCredentialFileName.trim() });
    }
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
        jurisdiction: nextJurisdiction,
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
        ...extraMaterials,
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
        jurisdiction: nextJurisdiction,
      },
      authorizationLetterFileName: authorizationLetterFileName.trim(),
      authorizedSignerIdFrontFileName: authorizedSignerIdFrontFileName.trim(),
      authorizedSignerIdBackFileName: authorizedSignerIdBackFileName.trim(),
      vaspLicenseFileName: isLicensedBroker ? vaspLicenseFileName.trim() : undefined,
      otherLicenseFileName: isLicensedBroker && otherLicenseFileName.trim() ? otherLicenseFileName.trim() : undefined,
      lawyerCredentialFileName: isLawFirm ? lawyerCredentialFileName.trim() : undefined,
      cpaCredentialFileName: isAccountingFirm ? cpaCredentialFileName.trim() : undefined,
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
              <div className="space-y-2">
                <Label>企业属地 *</Label>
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
              {isLicensedBroker && (
                <EnterpriseMaterialUploadCard
                  title="VASP 虚拟资产服务商牌照"
                  description="持牌券商必须提交 VASP（Virtual Asset Service Provider）牌照照片，用于核实虚拟资产服务资质。"
                  hints={['VASP 牌照', '必备资质', 'PDF / JPG / PNG']}
                  value={vaspLicenseFileName}
                  onChange={setVaspLicenseFileName}
                  placeholder="例如：VASP虚拟资产服务商牌照.pdf"
                />
              )}
              {isLicensedBroker && (
                <EnterpriseMaterialUploadCard
                  title="其他牌照（可选）"
                  description="如持有证券牌照、信托牌照等其他金融牌照，可在此上传，用于补充资质材料。"
                  hints={['可选材料', '证券/信托牌照', 'PDF / JPG / PNG']}
                  value={otherLicenseFileName}
                  onChange={setOtherLicenseFileName}
                  placeholder="例如：证券业务牌照.pdf"
                />
              )}
              {isLawFirm && (
                <EnterpriseMaterialUploadCard
                  title="经办律师执业证件"
                  description="律师事务所需提交经办律师的执业证件，用于核实经办律师的专业资质。"
                  hints={['律师执业证', '必备资质', 'PDF / JPG / PNG']}
                  value={lawyerCredentialFileName}
                  onChange={setLawyerCredentialFileName}
                  placeholder="例如：经办律师执业证.pdf"
                />
              )}
              {isAccountingFirm && (
                <EnterpriseMaterialUploadCard
                  title="注册会计师执业证书"
                  description="会计师事务所需提交注册会计师（CPA）执业证书，用于核实审计资质。"
                  hints={['CPA 执业证书', '必备资质', 'PDF / JPG / PNG']}
                  value={cpaCredentialFileName}
                  onChange={setCpaCredentialFileName}
                  placeholder="例如：注册会计师执业证书.pdf"
                />
              )}
            </div>

            <div className="rounded-2xl border border-dashed border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
              企业基础信息和四份基础材料均为首次引导必填。{isLicensedBroker && '持牌券商另需提交 VASP 牌照（必填），其他牌照可选；'}{isLawFirm && '律所另需提交经办律师执业证件；'}{isAccountingFirm && '会计师事务所另需提交注册会计师执业证书；'}可手动填写文件名或点击上传区选择文件；接入上传服务后，可继续支持拖拽上传、文件预览、替换和审核回显。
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
                !(contactEmail.trim() || registeredIntermediary?.contactEmail) ||
                !(jurisdiction.trim() || registeredIntermediary?.jurisdiction) ||
                !companyCertificateFileName.trim() ||
                !authorizationLetterFileName.trim() ||
                !authorizedSignerIdFrontFileName.trim() ||
                !authorizedSignerIdBackFileName.trim() ||
                (isLicensedBroker && !vaspLicenseFileName.trim()) ||
                (isLawFirm && !lawyerCredentialFileName.trim()) ||
                (isAccountingFirm && !cpaCredentialFileName.trim()) ||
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
