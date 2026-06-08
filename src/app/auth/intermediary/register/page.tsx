'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Building2, FileCheck2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  PLATFORM_PASSWORD_RULE_HINT,
  findPlatformEmailOwner,
  getPlatformSourceLabel,
  validatePlatformPassword,
} from '@/lib/platform-auth';
import {
  INTERMEDIARY_TYPE_CONFIG,
  registerIntermediary,
  type IntermediaryType,
} from '@/lib/intermediary-utils';
import { upsertIntermediaryCredential } from '@/lib/intermediary-auth';

export default function IntermediaryRegisterPage() {
  const router = useRouter();
  const [selectedType, setSelectedType] = useState<IntermediaryType>('licensed_entity');
  const [companyName, setCompanyName] = useState('维港基金秘书服务有限公司');
  const [contactPerson, setContactPerson] = useState('周秘书');
  const [contactEmail, setContactEmail] = useState('secretary@victoriafund.hk');
  const [password, setPassword] = useState('Demo@123456');
  const [confirmPassword, setConfirmPassword] = useState('Demo@123456');
  const [companyCode, setCompanyCode] = useState('FS-HK-2024-021');
  const [address, setAddress] = useState('香港中环德辅道中88号');
  const roleConfig = INTERMEDIARY_TYPE_CONFIG[selectedType];

  const handleSubmit = () => {
    const normalizedEmail = contactEmail.trim().toLowerCase();
    const existing = findPlatformEmailOwner(normalizedEmail);
    if (existing) {
      toast.error(`该邮箱已被${getPlatformSourceLabel(existing.source)}使用，请更换邮箱`);
      return;
    }

    const passwordCheck = validatePlatformPassword(password);
    if (!passwordCheck.valid) {
      toast.error(passwordCheck.message);
      return;
    }

    if (password !== confirmPassword) {
      toast.error('两次输入的密码不一致，请重新确认');
      return;
    }

    registerIntermediary({
      name: companyName,
      type: selectedType,
      licenseNumber: companyCode,
      contactPerson,
      contactEmail: normalizedEmail,
      address,
      description: roleConfig.desc,
      documents: [],
      registeredBy: normalizedEmail,
    });

    // Demo credentials store for login + password reset
    upsertIntermediaryCredential(normalizedEmail, password);
    toast.success('中介机构注册成功', {
      description: '请登录后先上传企业证照，即可参与平台 RWA 业务流程。',
    });
    router.push('/auth/intermediary/login');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white px-4 py-12">
      <div className="mx-auto max-w-5xl">
        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <Card className="border-0 shadow-xl">
            <CardHeader className="space-y-3">
              <Badge variant="outline" className="w-fit border-amber-200 bg-amber-50 text-amber-700">中介机构合作入驻</Badge>
              <CardTitle className="text-2xl">注册成为合作服务机构</CardTitle>
              <CardDescription>支持持牌券商、律师事务所、基金秘书、会计审计机构、评级机构、评估机构的准入注册。</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <Label>机构名称</Label>
                <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>机构类型</Label>
                <Select
                  value={selectedType}
                  onValueChange={(value) => {
                    const nextType = value as IntermediaryType;
                    setSelectedType(nextType);
                    setCompanyCode(
                      nextType === 'licensed_entity' ? 'VASP-2024-001'
                        : nextType === 'law_firm' ? 'LAW-2024-089'
                        : nextType === 'fund_secretary' ? 'FS-HK-2024-021'
                        : nextType === 'accounting_firm' ? 'CPA-2024-120'
                        : nextType === 'rating_agency' ? 'RATE-2024-009'
                        : 'VAL-2024-118',
                    );
                  }}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="licensed_entity">持牌券商</SelectItem>
                    <SelectItem value="law_firm">律师事务所</SelectItem>
                    <SelectItem value="fund_secretary">基金秘书</SelectItem>
                    <SelectItem value="accounting_firm">会计师事务所</SelectItem>
                    <SelectItem value="rating_agency">评级机构</SelectItem>
                    <SelectItem value="valuation_agency">评估机构</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>联系人</Label>
                <Input value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>登录邮箱</Label>
                <Input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>登录密码</Label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <p className="text-xs text-gray-500">{PLATFORM_PASSWORD_RULE_HINT}</p>
              </div>
              <div className="space-y-2">
                <Label>确认密码</Label>
                <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>企业注册编号</Label>
                <Input value={companyCode} onChange={(e) => setCompanyCode(e.target.value)} />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>注册地址</Label>
                <Input value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>

              <div className="md:col-span-2 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
                演示说明：注册仅需邮箱、密码和企业基本信息。登录后请先上传企业证照（境内营业执照 / 境外CR证书）即可开展 RWA 业务。
              </div>

              <div className="md:col-span-2 flex gap-3">
                <Button onClick={handleSubmit} className="bg-amber-600 hover:bg-amber-700">
                  <FileCheck2 className="mr-2 h-4 w-4" />
                  完成注册
                </Button>
                <Button asChild variant="outline">
                  <Link href="/">
                    <Building2 className="mr-2 h-4 w-4" />
                    返回官网
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-xl">
            <CardHeader>
              <CardTitle className="text-lg">基金秘书角色说明</CardTitle>
              <CardDescription>当前预填示例默认为“基金秘书”，便于直接演示香港基金秘书的后台能力。</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-gray-600">
              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="font-medium text-gray-900">法定秘书与年审</p>
                <p className="mt-2">涵盖周年申报、商业登记续期、董事/股东/注册地址变更、SCR 管理和官方函件接收。</p>
              </div>
              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="font-medium text-gray-900">基金治理与会议事务</p>
                <p className="mt-2">支持董事会、股东会、投决会的议程安排、会议纪要、决议归档和事项跟进。</p>
              </div>
              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="font-medium text-gray-900">基金运营支持</p>
                <p className="mt-2">对其参与的 RWA 项目以只读方式查看全量资料、投资者摘要，并维护 NAV、年化收益和披露日历。</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
