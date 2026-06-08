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
  const [companyCertificateFileName, setCompanyCertificateFileName] = useState('营业执照_示例.pdf');
  const [authorizationLetterFileName, setAuthorizationLetterFileName] = useState('公司授权书_示例.pdf');
  const [authorizedSignerIdFileName, setAuthorizedSignerIdFileName] = useState('被授权人身份证_示例.pdf');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const redirect = useMemo(() => searchParams.get('redirect') || '/issuer/dashboard', [searchParams]);
  const email = user?.email || '';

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
    setSubmitting(true);
    saveEnterpriseOnboardingRecord({
      portal: 'issuer',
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
    submitIssuerKYB(email, {
      businessLicense: companyCertificateFileName.trim(),
      authorizedSigner: authorizationLetterFileName.trim(),
      directorIds: [authorizedSignerIdFileName.trim()],
    })
      .then(() => {
        setSubmitted(true);
        setTimeout(() => {
          router.push('/auth/issuer/login');
        }, 1200);
      })
      .finally(() => setSubmitting(false));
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

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
              <div>
                <p className="text-sm font-semibold text-indigo-950">上传样式演示</p>
                <p className="mt-1 text-xs text-indigo-700">
                  可直接切换查看未上传样式和已上传样式，方便后续交互和组件开发对照。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" className="bg-white" onClick={clearDemoMaterials}>
                  查看未上传样式
                </Button>
                <Button type="button" className="bg-indigo-600 hover:bg-indigo-700" onClick={fillDemoMaterials}>
                  查看已上传样式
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
                title="被授权人身份证"
                description="用于核验被授权操作人的身份信息，和公司授权书形成一组完整的企业准入材料。"
                hints={['身份证 / 护照', '正反面', '清晰可识别']}
                value={authorizedSignerIdFileName}
                onChange={setAuthorizedSignerIdFileName}
                placeholder="例如：被授权人身份证_正反面.pdf"
              />
            </div>

            <div className="rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/70 p-4 text-sm text-indigo-900">
              三份材料均为首次引导必填。你可以先用上方按钮切换演示态，也可以直接填写文件名或点击上传区选择文件，后续接入真实上传时可沿用当前结构补充拖拽上传、预览、替换和删除能力。
            </div>
            {submitted && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                已提交企业材料，请等待后台审核通过后再使用发行方后台。
              </div>
            )}
            <Button
              className="w-full h-11 bg-indigo-600 hover:bg-indigo-700"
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
