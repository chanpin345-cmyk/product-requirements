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
  admin: '管理员',
};

export default function IntermediaryOnboardingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { switchRole } = useDemoMode();
  const [docType, setDocType] = useState<'domestic_business_license' | 'overseas_cr_certificate'>(
    'domestic_business_license',
  );
  const [companyCertificateFileName, setCompanyCertificateFileName] = useState('营业执照_示例.pdf');
  const [authorizationLetterFileName, setAuthorizationLetterFileName] = useState('公司授权书_示例.pdf');
  const [authorizedSignerIdFileName, setAuthorizedSignerIdFileName] = useState('被授权人身份证_示例.pdf');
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
    setAuthorizedSignerIdFileName('被授权人身份证_示例.pdf');
  };

  const clearDemoMaterials = () => {
    setCompanyCertificateFileName('');
    setAuthorizationLetterFileName('');
    setAuthorizedSignerIdFileName('');
  };

  const handleSubmit = () => {
    if (!email || !companyCertificateFileName.trim() || !authorizationLetterFileName.trim() || !authorizedSignerIdFileName.trim()) return;
    if (!getIntermediaryCredentialByEmail(email)) return;
    setSubmitting(true);
    saveEnterpriseOnboardingRecord({
      portal: 'intermediary',
      email,
      docType,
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
          type: 'authorized_signer_id',
          label: '被授权人身份证',
          fileName: authorizedSignerIdFileName.trim(),
        },
      ],
    });
    upsertIntermediaryEnterpriseDocument({
      email,
      fileName: companyCertificateFileName.trim(),
      domestic: docType === 'domestic_business_license',
      authorizationLetterFileName: authorizationLetterFileName.trim(),
      authorizedSignerIdFileName: authorizedSignerIdFileName.trim(),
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

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-100 bg-amber-50/70 p-4">
              <div>
                <p className="text-sm font-semibold text-amber-950">上传样式演示</p>
                <p className="mt-1 text-xs text-amber-700">
                  可直接切换查看未上传样式和已上传样式，方便机构侧后续接入真实上传能力时对照。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" className="bg-white" onClick={clearDemoMaterials}>
                  查看未上传样式
                </Button>
                <Button type="button" className="bg-amber-600 hover:bg-amber-700" onClick={fillDemoMaterials}>
                  查看已上传样式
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
                title="被授权人身份证"
                description="用于核验具体操作人的身份信息，和授权书共同组成完整的机构入驻及审核材料。"
                hints={['身份证 / 护照', '正反面', '清晰可识别']}
                value={authorizedSignerIdFileName}
                onChange={setAuthorizedSignerIdFileName}
                placeholder="例如：被授权人身份证明.pdf"
              />
            </div>

            <div className="rounded-2xl border border-dashed border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
              演示环境下可直接用上方按钮切换状态，也可手动填写文件名或点击上传区选择文件。后续接真实上传能力时，可以在当前卡片基础上继续接入拖拽上传、文件预览、替换和审核回显。
            </div>
            {submitted && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                已提交企业材料，请等待后台审核通过后再登录。
              </div>
            )}
            <Button
              className="w-full h-11 bg-amber-600 hover:bg-amber-700"
              onClick={handleSubmit}
              disabled={!email || !companyCertificateFileName.trim() || !authorizationLetterFileName.trim() || !authorizedSignerIdFileName.trim() || submitting || submitted}
            >
              <Upload className="h-4 w-4 mr-2" />
              {submitted ? '已提交，等待审核' : submitting ? '提交中...' : '提交企业材料并等待审核'}
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
