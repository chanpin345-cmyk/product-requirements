'use client';

import { useState, useEffect } from 'react';
import { INTERMEDIARY_TYPE_CONFIG, type IntermediaryType } from '@/lib/intermediary-utils';
// Note: IntermediaryType keys are licensed_entity, law_firm, accounting_firm, security_audit_firm
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Shield,
  Scale,
  Calculator,
  FileCheck,
  Save,
  Edit3,
  Building2,
  Mail,
  Phone,
  Globe,
  MapPin,
  Upload,
  File,
  Trash2,
  CheckCircle2,
  Clock,
  XCircle,
  ClipboardList,
  Star,
  LineChart,
  Cog,
} from 'lucide-react';

// Mock intermediary profile data
const MOCK_PROFILES: Record<IntermediaryType, {
  name: string;
  type: IntermediaryType;
  licenseNumber: string;
  licenseExpiry: string;
  regulator: string;
  contactPerson: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  description: string;
  status: 'active' | 'pending' | 'rejected';
  documents: { id: string; name: string; type: string; size: number; uploadedAt: string }[];
}> = {
  licensed_entity: {
    name: '华信虚拟资产服务有限公司',
    type: 'licensed_entity',
    licenseNumber: 'VATP-2024-00156',
    licenseExpiry: '2026-12-31',
    regulator: '香港证券及期货事务监察委员会 (SFC)',
    contactPerson: '张伟明',
    email: 'contact@huaxin-vasp.hk',
    phone: '+852 2345 6789',
    website: 'https://www.huaxin-vasp.hk',
    address: '香港中环金融街8号国际金融中心42楼',
    description: '持牌虚拟资产服务商，专注于合规数字资产托管和交易服务',
    status: 'active',
    documents: [
      { id: 'doc1', name: '虚拟资产服务提供商牌照.pdf', type: 'license', size: 2048000, uploadedAt: '2024-06-15' },
      { id: 'doc2', name: '公司注册证书.pdf', type: 'registration', size: 1024000, uploadedAt: '2024-06-15' },
      { id: 'doc3', name: '合规手册.pdf', type: 'compliance', size: 5120000, uploadedAt: '2024-07-01' },
    ],
  },
  law_firm: {
    name: '德恒律师事务所',
    type: 'law_firm',
    licenseNumber: 'LF-2024-00342',
    licenseExpiry: '2025-06-30',
    regulator: '中国司法部',
    contactPerson: '李律师',
    email: 'rwa@dehenglaw.com',
    phone: '+86 10 5878 8888',
    website: 'https://www.dehenglaw.com',
    address: '北京市朝阳区建国门外大街2号银泰中心C座42层',
    description: '专注于数字资产和区块链法律服务的综合性律师事务所',
    status: 'active',
    documents: [
      { id: 'doc1', name: '律师事务所执业许可证.pdf', type: 'license', size: 1536000, uploadedAt: '2024-05-20' },
      { id: 'doc2', name: '法律意见书模板.pdf', type: 'template', size: 768000, uploadedAt: '2024-05-20' },
    ],
  },
  accounting_firm: {
    name: '安永华明会计师事务所',
    type: 'accounting_firm',
    licenseNumber: 'CPA-2024-00089',
    licenseExpiry: '2025-12-31',
    regulator: '中国注册会计师协会',
    contactPerson: '王审计师',
    email: 'rwa-audit@ey.com',
    phone: '+86 21 2228 8888',
    website: 'https://www.ey.com',
    address: '上海市浦东新区陆家嘴环路1000号恒生银行大厦22楼',
    description: '全球四大会计师事务所之一，提供数字资产审计和鉴证服务',
    status: 'active',
    documents: [
      { id: 'doc1', name: '会计师事务所执业证书.pdf', type: 'license', size: 1280000, uploadedAt: '2024-04-10' },
      { id: 'doc2', name: 'CPA资质证书.pdf', type: 'qualification', size: 896000, uploadedAt: '2024-04-10' },
    ],
  },
  security_audit_firm: {
    name: '慢雾科技',
    type: 'security_audit_firm',
    licenseNumber: 'SEC-AUD-2024-00012',
    licenseExpiry: '2025-09-30',
    regulator: '国家互联网应急中心',
    contactPerson: '陈安全',
    email: 'audit@slowmist.com',
    phone: '+86 755 2678 9999',
    website: 'https://www.slowmist.com',
    address: '深圳市南山区科技园南区数字技术产业园B座8楼',
    description: '专注区块链安全的审计机构，已审计超过1000个智能合约',
    status: 'active',
    documents: [
      { id: 'doc1', name: '安全审计资质证书.pdf', type: 'qualification', size: 640000, uploadedAt: '2024-03-15' },
      { id: 'doc2', name: '审计案例清单.pdf', type: 'portfolio', size: 3072000, uploadedAt: '2024-03-15' },
    ],
  },
  fund_secretary: {
    name: '维港基金秘书服务有限公司',
    type: 'fund_secretary',
    licenseNumber: 'FS-HK-2024-021',
    licenseExpiry: '2027-03-31',
    regulator: '香港公司注册处 / 香港证监会协作要求',
    contactPerson: '周秘书',
    email: 'secretary@victoriafund.hk',
    phone: '+852 2899 6618',
    website: 'https://www.victoriafund.hk',
    address: '香港中环德辅道中88号',
    description: '提供香港基金秘书、法定申报、董事会治理、NAV与年化收益维护服务',
    status: 'active',
    documents: [
      { id: 'doc1', name: '基金秘书执业资质.pdf', type: 'qualification', size: 820000, uploadedAt: '2024-04-18' },
      { id: 'doc2', name: 'SFC合规协作说明.pdf', type: 'compliance', size: 560000, uploadedAt: '2024-04-18' },
    ],
  },
  rating_agency: {
    name: '中诚信国际评级有限公司',
    type: 'rating_agency',
    licenseNumber: 'RATE-2024-009',
    licenseExpiry: '2026-10-31',
    regulator: '中国人民银行 / 国家发改委备案',
    contactPerson: '赵评级',
    email: 'rating@ccxi.com',
    phone: '+86 10 6642 8888',
    website: 'https://www.ccxi.com',
    address: '北京市西城区金融大街甲9号',
    description: '提供 RWA 项目底层资产与主体信用评级服务',
    status: 'active',
    documents: [
      { id: 'doc1', name: '评级业务资质.pdf', type: 'qualification', size: 900000, uploadedAt: '2024-05-10' },
    ],
  },
  valuation_agency: {
    name: '中联资产评估集团',
    type: 'valuation_agency',
    licenseNumber: 'VAL-2024-118',
    licenseExpiry: '2026-12-31',
    regulator: '财政部 / 资产评估协会',
    contactPerson: '何评估',
    email: 'valuation@zlassets.com',
    phone: '+86 21 6228 7788',
    website: 'https://www.zlassets.com',
    address: '上海市黄浦区延安东路222号',
    description: '提供底层资产估值、估值方法论和估值更新服务',
    status: 'active',
    documents: [
      { id: 'doc1', name: '资产评估资质证书.pdf', type: 'qualification', size: 960000, uploadedAt: '2024-05-20' },
    ],
  },
  contract_tech_firm: {
    name: '链合约技术服务有限公司',
    type: 'contract_tech_firm',
    licenseNumber: 'TECH-2025-007',
    licenseExpiry: '2027-08-31',
    regulator: '深圳市科技创新委员会 / 工信部备案',
    contactPerson: '孙工',
    email: 'tech@chaincontract.io',
    phone: '+86 755 8800 6688',
    website: 'https://www.chaincontract.io',
    address: '深圳市南山区科技园南区数字技术产业园A座12楼',
    description: '专注智能合约开发、部署、升级维护和技术方案设计的技术服务机构',
    status: 'active',
    documents: [
      { id: 'doc1', name: '公司注册证书.pdf', type: 'registration', size: 1843200, uploadedAt: '2025-03-12' },
      { id: 'doc2', name: '专业技术资质证书.pdf', type: 'qualification', size: 1228800, uploadedAt: '2025-03-12' },
      { id: 'doc3', name: '合规与安全规范证书.pdf', type: 'compliance', size: 921600, uploadedAt: '2025-03-12' },
    ],
  },
};

const STATUS_CONFIG = {
  active: { label: '已认证', color: 'bg-green-100 text-green-700', icon: CheckCircle2 },
  pending: { label: '审核中', color: 'bg-amber-100 text-amber-700', icon: Clock },
  rejected: { label: '已拒绝', color: 'bg-red-100 text-red-700', icon: XCircle },
};

const TYPE_ICON_MAP: Record<IntermediaryType, React.ComponentType<{ className?: string }>> = {
  licensed_entity: Shield,
  law_firm: Scale,
  accounting_firm: Calculator,
  security_audit_firm: FileCheck,
  fund_secretary: ClipboardList,
  rating_agency: Star,
  valuation_agency: LineChart,
  contract_tech_firm: Cog,
};

export default function IntermediaryProfilePage() {
  const [editing, setEditing] = useState(false);
  const [selectedType, setSelectedType] = useState<IntermediaryType>('licensed_entity');
  const [profile, setProfile] = useState(MOCK_PROFILES.licensed_entity);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const data = MOCK_PROFILES[selectedType];
    setProfile(data);
    setEditing(false);
    setSaved(false);
  }, [selectedType]);

  const IconComponent = TYPE_ICON_MAP[selectedType];
  const statusConfig = STATUS_CONFIG[profile.status];

  const handleSave = () => {
    setEditing(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const updateField = (field: string, value: string) => {
    setProfile(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">我的资料</h1>
          <p className="text-muted-foreground mt-1">查看和编辑您的中介机构信息</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge className={statusConfig.color}>
            <statusConfig.icon className="h-3 w-3 mr-1" />
            {statusConfig.label}
          </Badge>
          {editing ? (
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => { setEditing(false); setProfile(MOCK_PROFILES[selectedType]); }}>
                取消
              </Button>
              <Button onClick={handleSave}>
                <Save className="h-4 w-4 mr-1" />
                保存修改
              </Button>
            </div>
          ) : (
            <Button onClick={() => setEditing(true)}>
              <Edit3 className="h-4 w-4 mr-1" />
              编辑资料
            </Button>
          )}
        </div>
      </div>

      {/* Save Success Toast */}
      {saved && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center gap-2 text-green-700">
          <CheckCircle2 className="h-4 w-4" />
          <span className="text-sm">资料已保存成功，修改将在审核通过后生效</span>
        </div>
      )}

      {/* Type Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">机构类型</CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={selectedType} onValueChange={(v) => setSelectedType(v as IntermediaryType)} disabled={editing}>
            <SelectTrigger className="w-full max-w-md">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(INTERMEDIARY_TYPE_CONFIG).map(([key, config]) => (
                <SelectItem key={key} value={key}>
                  {config.icon} {config.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Basic Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <IconComponent className="h-5 w-5" />
            基本信息
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>机构名称</Label>
              {editing ? (
                <Input value={profile.name} onChange={(e) => updateField('name', e.target.value)} />
              ) : (
                <p className="text-sm font-medium p-2 bg-muted/50 rounded-md">{profile.name}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>执照/证书编号</Label>
              {editing ? (
                <Input value={profile.licenseNumber} onChange={(e) => updateField('licenseNumber', e.target.value)} />
              ) : (
                <p className="text-sm font-medium p-2 bg-muted/50 rounded-md font-mono">{profile.licenseNumber}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>到期日</Label>
              {editing ? (
                <Input type="date" value={profile.licenseExpiry} onChange={(e) => updateField('licenseExpiry', e.target.value)} />
              ) : (
                <p className="text-sm font-medium p-2 bg-muted/50 rounded-md">{profile.licenseExpiry}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>监管机构</Label>
              {editing ? (
                <Input value={profile.regulator} onChange={(e) => updateField('regulator', e.target.value)} />
              ) : (
                <p className="text-sm font-medium p-2 bg-muted/50 rounded-md">{profile.regulator}</p>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label>机构简介</Label>
            {editing ? (
              <Textarea value={profile.description} onChange={(e) => updateField('description', e.target.value)} rows={3} />
            ) : (
              <p className="text-sm p-2 bg-muted/50 rounded-md">{profile.description}</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Contact Info */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Phone className="h-5 w-5" />
            联系方式
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-1"><Building2 className="h-3 w-3" /> 联系人</Label>
              {editing ? (
                <Input value={profile.contactPerson} onChange={(e) => updateField('contactPerson', e.target.value)} />
              ) : (
                <p className="text-sm font-medium p-2 bg-muted/50 rounded-md">{profile.contactPerson}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1"><Mail className="h-3 w-3" /> 电子邮箱</Label>
              {editing ? (
                <Input type="email" value={profile.email} onChange={(e) => updateField('email', e.target.value)} />
              ) : (
                <p className="text-sm font-medium p-2 bg-muted/50 rounded-md">{profile.email}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1"><Phone className="h-3 w-3" /> 电话</Label>
              {editing ? (
                <Input value={profile.phone} onChange={(e) => updateField('phone', e.target.value)} />
              ) : (
                <p className="text-sm font-medium p-2 bg-muted/50 rounded-md">{profile.phone}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1"><Globe className="h-3 w-3" /> 网站</Label>
              {editing ? (
                <Input value={profile.website} onChange={(e) => updateField('website', e.target.value)} />
              ) : (
                <p className="text-sm font-medium p-2 bg-muted/50 rounded-md text-primary">{profile.website}</p>
              )}
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="flex items-center gap-1"><MapPin className="h-3 w-3" /> 地址</Label>
              {editing ? (
                <Input value={profile.address} onChange={(e) => updateField('address', e.target.value)} />
              ) : (
                <p className="text-sm font-medium p-2 bg-muted/50 rounded-md">{profile.address}</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Documents */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <File className="h-5 w-5" />
            资质文件
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {profile.documents.map((doc) => (
            <div key={doc.id} className="flex items-center justify-between bg-muted/50 border border-border rounded-xl p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <File className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-sm">{doc.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(doc.size / 1024 / 1024).toFixed(2)} MB · 上传于 {doc.uploadedAt}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm">查看</Button>
                {editing && (
                  <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-600">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          ))}
          {editing && (
            <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-border rounded-xl cursor-pointer hover:border-primary/40 hover:bg-primary/5 transition-colors">
              <Upload className="h-6 w-6 text-muted-foreground mb-1" />
              <p className="text-sm text-muted-foreground">点击上传新的资质文件</p>
              <p className="text-xs text-muted-foreground/70 mt-0.5">PDF、Word、图片格式，不超过 50MB</p>
              <input type="file" className="hidden" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" />
            </label>
          )}
        </CardContent>
      </Card>

      {/* Note */}
      <div className="bg-muted/30 border border-border rounded-lg p-4 text-sm text-muted-foreground">
        <p className="font-medium mb-1">修改须知</p>
        <ul className="list-disc list-inside space-y-1 text-xs">
          <li>修改资料后需经平台管理后台审核通过方可生效</li>
          <li>执照/证书编号变更需重新上传相应资质文件</li>
          <li>机构名称变更需提供相关变更证明文件</li>
          <li>审核通常在1-3个工作日内完成</li>
        </ul>
      </div>
    </div>
  );
}
