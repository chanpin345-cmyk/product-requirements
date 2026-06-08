'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Upload,
  FileText,
  Trash2,
  Loader2,
  Plus,
  X,
  ChevronRight,
  Clock,
  Shield,
  Scale,
  BarChart3,
  Lock,
  AlertCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/auth-context';
import {
  IntermediaryType,
  IntermediaryDocument,
  DocumentType,
  INTERMEDIARY_TYPE_CONFIG,
  DOCUMENT_TYPE_CONFIG,
  registerIntermediary,
} from '@/lib/intermediary-utils';

export default function IntermediariesRegisterPage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Form data
  const [selectedType, setSelectedType] = useState<IntermediaryType | null>('accounting_firm');
  const [formData, setFormData] = useState({
    name: '普华永道会计师事务所',
    licenseNumber: 'CPA-2025-SH-0042',
    licenseExpiry: '2028-12-31',
    contactPerson: '王建国',
    contactEmail: 'wang.jianguo@pwc-demo.com',
    contactPhone: '+86 138 0000 1234',
    address: '上海市浦东新区世纪大道100号',
    description: '提供专业的资产审计、合规咨询及估值服务,服务超过200家持牌金融机构。',
  });
  const [documents, setDocuments] = useState<IntermediaryDocument[]>([]);

  // Validation
  const isStep1Valid = true;
  
  // Step 2 validation - depends on selected type
  const isStep2Valid = true; // Demo mode: no validation required
	
  const isStep3Valid = true; // Demo mode: no validation required

  const handleTypeSelect = (type: IntermediaryType) => {
    setSelectedType(type);
    // Initialize required documents
    const requiredDocs: IntermediaryDocument[] = INTERMEDIARY_TYPE_CONFIG[type].requiredDocuments.map((docType, index) => ({
      id: `doc_new_${index}`,
      type: docType,
      name: DOCUMENT_TYPE_CONFIG[docType].label,
      status: 'pending' as const,
    }));
    setDocuments(requiredDocs);
    setStep(2);
  };

  const handleFileUpload = (docId: string, file: File) => {
    setDocuments(prev => prev.map(d => {
      if (d.id === docId) {
        return {
          ...d,
          fileName: file.name,
          fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
          uploadDate: new Date().toISOString().split('T')[0],
          status: 'uploaded' as const,
        };
      }
      return d;
    }));
  };

  const handleRemoveFile = (docId: string) => {
    setDocuments(prev => prev.map(d => {
      if (d.id === docId) {
        return {
          ...d,
          fileName: undefined,
          fileSize: undefined,
          uploadDate: undefined,
          status: 'pending' as const,
        };
      }
      return d;
    }));
  };

  const handleSubmit = async () => {
    if (!user) return;
    
    setSubmitting(true);
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    registerIntermediary({
      ...formData,
      type: selectedType!,
      documents,
    });
    
    setSubmitted(true);
    setSubmitting(false);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-slate-50 to-white p-4">
        <Card className="max-w-md w-full border-0 shadow-lg">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Shield className="h-8 w-8 text-blue-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">请先登录</h2>
            <p className="text-gray-500 mb-6">您需要登录后才能注册中介机构</p>
            <Button asChild className="w-full bg-blue-600 hover:bg-blue-700">
              <Link href="/auth/issuer/login?redirect=/issuer/intermediaries/register">前往登录</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 步骤指示器
  const renderStepIndicator = () => (
    <div className="flex items-center justify-center gap-2 mb-6">
      {[1, 2, 3].map((s, i) => (
        <div key={s} className="flex items-center">
          <div className={cn(
            'h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium transition-all',
            step === s ? 'bg-blue-600 text-white' :
            step > s ? 'bg-green-500 text-white' : 'bg-gray-200 text-gray-500'
          )}>
            {step > s ? <CheckCircle2 className="h-4 w-4" /> : s}
          </div>
          {i < 2 && (
            <div className={cn(
              'w-12 h-0.5 mx-1',
              step > s ? 'bg-green-500' : 'bg-gray-200'
            )} />
          )}
        </div>
      ))}
    </div>
  );

  // 步骤标题
  const stepTitles = {
    1: '选择机构类型',
    2: '填写机构信息',
    3: '上传资质材料',
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white">
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <Card className="border-0 shadow-lg">
            <CardContent className="p-8 text-center">
              <div className="h-16 w-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Clock className="h-8 w-8 text-amber-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">提交成功</h2>
              <p className="text-gray-500 mb-6">
                您的中介机构注册申请已提交，审核团队将在 1-3 个工作日内完成审核。
              </p>
              <div className="bg-slate-50 rounded-xl p-5 mb-6 text-left space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-500">机构名称</span>
                  <span className="font-medium">{formData.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">机构类型</span>
                  <Badge className="bg-blue-100 text-blue-700">
                    {selectedType && INTERMEDIARY_TYPE_CONFIG[selectedType].label}
                  </Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">提交时间</span>
                  <span className="text-sm">{new Date().toLocaleString('zh-CN')}</span>
                </div>
              </div>
              <div className="space-y-3">
                <Button asChild className="w-full bg-blue-600 hover:bg-blue-700">
                  <Link href="/issuer/intermediaries">查看我的机构</Link>
                </Button>
                <Button asChild variant="outline" className="w-full">
                  <Link href="/issuer/dashboard">返回控制台</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="container mx-auto px-4 py-4">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/issuer/intermediaries">
              <ArrowLeft className="h-4 w-4 mr-2" />
              返回列表
            </Link>
          </Button>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6 max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">注册中介机构</h1>
          <p className="text-gray-500 mt-1">注册持牌券商、基金秘书、律所、会计审计机构或安全审计机构</p>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center justify-center gap-4">
          {[
            { num: 1, label: '选择类型' },
            { num: 2, label: '填写信息' },
            { num: 3, label: '上传资质' },
          ].map((s, i) => (
            <div key={s.num} className="flex items-center">
              <div className={cn(
                "w-10 h-10 rounded-full flex items-center justify-center font-medium",
                step >= s.num 
                  ? "bg-blue-600 text-white" 
                  : "bg-gray-200 text-gray-500"
              )}>
                {step > s.num ? <CheckCircle2 className="h-5 w-5" /> : s.num}
              </div>
              <span className={cn(
                "ml-2 text-sm font-medium",
                step >= s.num ? "text-gray-900" : "text-gray-400"
              )}>
                {s.label}
              </span>
              {i < 2 && (
                <div className={cn(
                  "w-16 h-0.5 mx-4",
                  step > s.num ? "bg-blue-600" : "bg-gray-200"
                )} />
              )}
            </div>
          ))}
        </div>

        {/* Step 1: Select Type */}
        {step === 1 && (
          <Card className="border-0 shadow-lg">
            <CardHeader>
              {renderStepIndicator()}
              <CardTitle className="text-lg flex items-center gap-2">
                <Building2 className="h-5 w-5 text-blue-600" />
                {stepTitles[step as keyof typeof stepTitles]}
              </CardTitle>
              <CardDescription>请选择您要注册的中介机构类型</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(Object.entries(INTERMEDIARY_TYPE_CONFIG) as [IntermediaryType, typeof INTERMEDIARY_TYPE_CONFIG[IntermediaryType]][]).map(([type, config]) => (
                <button
                  key={type}
                  onClick={() => handleTypeSelect(type)}
                  className="w-full p-6 rounded-xl border-2 border-gray-200 hover:border-blue-400 hover:bg-blue-50 transition-all text-left group relative"
                >
                  <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="h-6 w-6 rounded-full bg-blue-600 flex items-center justify-center">
                      <ChevronRight className="h-4 w-4 text-white" />
                    </div>
                  </div>
                  <div className="flex items-start gap-4">
                    <div className={cn(
                      "h-12 w-12 rounded-xl flex items-center justify-center text-2xl transition-colors",
                      "bg-gray-100 group-hover:bg-blue-100"
                    )}>
                      {config.icon}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900">{config.label}</h3>
                      <p className="text-sm text-gray-500 mt-1">{config.desc}</p>
                    </div>
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Step 2: Basic Info */}
        {step === 2 && selectedType && (
          <Card className="border-0 shadow-lg">
            <CardHeader>
              {renderStepIndicator()}
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-blue-600" />
                    {stepTitles[2]} - {INTERMEDIARY_TYPE_CONFIG[selectedType].label}
                  </CardTitle>
                  <CardDescription>
                    请根据您的机构类型填写相关信息
                  </CardDescription>
                </div>
                <Badge className="bg-blue-100 text-blue-700">
                  {INTERMEDIARY_TYPE_CONFIG[selectedType].icon} {INTERMEDIARY_TYPE_CONFIG[selectedType].label}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* 通用字段 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">机构名称 *</Label>
                  <Input
                    id="name"
                    placeholder="请输入机构全称"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contactPerson">联系人 *</Label>
                  <Input
                    id="contactPerson"
                    placeholder="请输入联系人姓名"
                    value={formData.contactPerson}
                    onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="contactEmail">联系邮箱 *</Label>
                  <Input
                    id="contactEmail"
                    type="email"
                    placeholder="请输入联系邮箱"
                    value={formData.contactEmail}
                    onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contactPhone">联系电话</Label>
                  <Input
                    id="contactPhone"
                    placeholder="请输入联系电话"
                    value={formData.contactPhone}
                    onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="address">注册地址 *</Label>
                <Input
                  id="address"
                  placeholder="请输入机构注册地址"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                />
              </div>

              {/* 持牌券商特有字段 */}
              {selectedType === 'licensed_entity' && (
                <div className="bg-purple-50 rounded-xl p-4 space-y-4">
                  <p className="font-medium text-purple-900 flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    牌照信息
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="licenseNumber">监管牌照号码 <span className="text-red-500">*</span></Label>
                      <Input
                        id="licenseNumber"
                        placeholder="请输入监管机构颁发的牌照号码"
                        value={formData.licenseNumber}
                        onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="licenseExpiry">牌照到期日</Label>
                      <Input
                        id="licenseExpiry"
                        type="date"
                        value={formData.licenseExpiry}
                        onChange={(e) => setFormData({ ...formData, licenseExpiry: e.target.value })}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-purple-700">
                    请确保提供的牌照信息真实有效，审核团队将通过官方渠道进行验证
                  </p>
                </div>
              )}

              {/* 律师事务所特有字段 */}
              {selectedType === 'law_firm' && (
                <div className="bg-amber-50 rounded-xl p-4 space-y-4">
                  <p className="font-medium text-amber-900 flex items-center gap-2">
                    <Scale className="h-4 w-4" />
                    专业资质信息
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="licenseNumber">律所执业证书编号</Label>
                      <Input
                        id="licenseNumber"
                        placeholder="请输入律所执业证书编号"
                        value={formData.licenseNumber}
                        onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-amber-700">
                    请上传司法行政机关颁发的律师事务所执业证书
                  </p>
                </div>
              )}

              {/* 会计审计机构特有字段 */}
              {selectedType === 'accounting_firm' && (
                <div className="bg-green-50 rounded-xl p-4 space-y-4">
                  <p className="font-medium text-green-900 flex items-center gap-2">
                    <BarChart3 className="h-4 w-4" />
                    专业资质信息
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="licenseNumber">注册会计师证书编号</Label>
                      <Input
                        id="licenseNumber"
                        placeholder="请输入主要负责人CPA证书编号"
                        value={formData.licenseNumber}
                        onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-green-700">
                    请上传财政部门颁发的会计师事务所执业证书
                  </p>
                </div>
              )}

              {/* 安全审计机构特有字段 */}
              {selectedType === 'security_audit_firm' && (
                <div className="bg-blue-50 rounded-xl p-4 space-y-4">
                  <p className="font-medium text-blue-900 flex items-center gap-2">
                    <Lock className="h-4 w-4" />
                    安全审计资质
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="licenseNumber">安全服务资质证书编号</Label>
                      <Input
                        id="licenseNumber"
                        placeholder="请输入安全服务资质证书编号"
                        value={formData.licenseNumber}
                        onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-blue-700">
                    请上传相关安全服务资质证书，如网络安全评估资质等
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="description">机构简介</Label>
                <Textarea
                  id="description"
                  placeholder="请输入机构简介，包括主要业务范围和服务特色"
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(1)} className="flex-1">
                  上一步
                </Button>
                <Button 
                  onClick={() => setStep(3)} 
                  disabled={!isStep2Valid}
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                >
                  下一步
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 3: Upload Documents */}
        {step === 3 && selectedType && (
          <Card className="border-0 shadow-lg">
            <CardHeader>
              {renderStepIndicator()}
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Upload className="h-5 w-5 text-blue-600" />
                    {stepTitles[3]} - {INTERMEDIARY_TYPE_CONFIG[selectedType].label}
                  </CardTitle>
                  <CardDescription>
                    请上传以下必需的资质材料，所有材料将经过审核
                  </CardDescription>
                </div>
                <Badge className="bg-blue-100 text-blue-700">
                  {INTERMEDIARY_TYPE_CONFIG[selectedType].icon} {INTERMEDIARY_TYPE_CONFIG[selectedType].label}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* 类型特定说明 */}
              {selectedType === 'licensed_entity' && (
                <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                  <p className="font-medium text-purple-900 flex items-center gap-2 mb-2">
                    <Shield className="h-4 w-4" />
                    持牌券商所需材料
                  </p>
                  <ul className="text-sm text-purple-700 space-y-1 list-disc list-inside">
                    <li>营业执照或等效注册证明</li>
                    <li>相关监管机构颁发的牌照（如VASP牌照）</li>
                    <li>合规证书或合规审计报告</li>
                  </ul>
                </div>
              )}
              
              {selectedType === 'law_firm' && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <p className="font-medium text-amber-900 flex items-center gap-2 mb-2">
                    <Scale className="h-4 w-4" />
                    律师事务所所需材料
                  </p>
                  <ul className="text-sm text-amber-700 space-y-1 list-disc list-inside">
                    <li>律师事务所执业许可证</li>
                    <li>专业资质证书（律师执业证等）</li>
                  </ul>
                </div>
              )}
              
              {selectedType === 'accounting_firm' && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <p className="font-medium text-green-900 flex items-center gap-2 mb-2">
                    <BarChart3 className="h-4 w-4" />
                    会计审计机构所需材料
                  </p>
                  <ul className="text-sm text-green-700 space-y-1 list-disc list-inside">
                    <li>会计师事务所执业许可证</li>
                    <li>注册会计师证书（CPA）</li>
                    <li>近期审计报告样本</li>
                  </ul>
                </div>
              )}
              
              {selectedType === 'security_audit_firm' && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="font-medium text-blue-900 flex items-center gap-2 mb-2">
                    <Lock className="h-4 w-4" />
                    安全审计机构所需材料
                  </p>
                  <ul className="text-sm text-blue-700 space-y-1 list-disc list-inside">
                    <li>安全服务资质证书</li>
                    <li>专业资质证书（如CISP、CISSP等）</li>
                    <li>过往安全审计项目案例</li>
                  </ul>
                </div>
              )}

              {/* 上传区域 */}
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className={cn(
                    "p-4 rounded-xl border-2",
                    doc.status === 'uploaded' 
                      ? "border-green-200 bg-green-50/50" 
                      : "border-gray-200 bg-white"
                  )}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <FileText className={cn(
                        "h-4 w-4",
                        doc.status === 'uploaded' ? "text-green-600" : "text-gray-400"
                      )} />
                      <span className="font-medium text-gray-900">{doc.name}</span>
                      <span className="text-red-500">*</span>
                    </div>
                    {doc.status === 'uploaded' ? (
                      <div className="flex items-center gap-2">
                        <Badge className="bg-green-100 text-green-700">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          已上传
                        </Badge>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleRemoveFile(doc.id)}
                          className="text-red-500 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <label className="cursor-pointer">
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleFileUpload(doc.id, file);
                          }}
                        />
                        <Button variant="outline" size="sm" asChild>
                          <span>上传文件</span>
                        </Button>
                      </label>
                    )}
                  </div>
                  
                  {doc.status === 'uploaded' && (
                    <div className="flex items-center gap-4 text-sm text-gray-500">
                      <span>{doc.fileName}</span>
                      <span>{doc.fileSize}</span>
                      <span>{doc.uploadDate}</span>
                    </div>
                  )}
                  
                  {doc.status !== 'uploaded' && (
                    <p className="text-sm text-gray-400">
                      {DOCUMENT_TYPE_CONFIG[doc.type].placeholder}
                    </p>
                  )}
                </div>
              ))}

              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5" />
                  <div className="text-sm text-amber-800">
                    <p className="font-medium">审核说明</p>
                    <ul className="list-disc list-inside mt-1 space-y-1">
                      <li>审核团队将在 1-3 个工作日内完成审核</li>
                      <li>如有疑问，请联系平台客服</li>
                      <li>审核通过后，您的机构将显示在合作机构列表中</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(2)} className="flex-1">
                  上一步
                </Button>
                <Button 
                  onClick={handleSubmit} 
                  disabled={!isStep3Valid || submitting}
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      提交中...
                    </>
                  ) : (
                    <>
                      提交审核
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
