'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Upload,
  FileText,
  Download,
  Plus,
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
  Loader2,
  File,
  Trash2,
  Eye,
  Send,
  History,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type LiquidationStatus = 'none' | 'pending' | 'approved' | 'rejected';

interface LiquidationRequest {
  id: string;
  submittedAt: string;
  reason: string;
  status: LiquidationStatus;
  reviewedAt?: string;
  reviewedBy?: string;
  feedback?: string;
}

const REQUIRED_DOCS = [
  { id: 'final_audit', label: '最终审计报告', desc: '产品终止前的最终财务审计报告' },
  { id: 'asset_valuation', label: '资产清算估值报告', desc: '所有底层资产的最终估值报告' },
  { id: 'investor_list', label: '投资者份额确认函', desc: '所有投资者的最终份额确认' },
  { id: 'redemption_plan', label: '赎回执行计划', desc: '投资者赎回资金分配计划' },
];

const OPTIONAL_DOCS = [
  { id: 'tax_clearance', label: '税务清算证明', desc: '完税证明或免税批复' },
  { id: 'regulatory_filing', label: '监管报备文件', desc: '向监管机构的终止报备' },
  { id: 'legal_opinion', label: '法律意见书', desc: '终止合规性的法律意见' },
  { id: 'other', label: '其他补充文件', desc: '其他需要提交的文件' },
];

// File upload component
function FileUploadZone({ onUpload, accept, label }: { onUpload: (file: File) => void; accept: string; label?: string }) {
  const [dragging, setDragging] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUpload(file);
  };

  return (
    <div
      className={cn(
        'border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer',
        dragging ? 'border-indigo-400 bg-indigo-50' : 'border-gray-300 hover:border-indigo-400'
      )}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onUpload(file);
      }}
      onClick={() => document.getElementById(`upload-${label || 'file'}`)?.click()}
    >
      <input
        id={`upload-${label || 'file'}`}
        type="file"
        className="hidden"
        onChange={handleFileChange}
        accept={accept}
      />
      <Upload className="mx-auto h-8 w-8 text-gray-400 mb-2" />
      <p className="text-sm text-gray-500">{label || '点击上传文件'}</p>
      <p className="text-xs text-gray-400 mt-1">支持 PDF、JPG、PNG 格式</p>
    </div>
  );
}

export default function AssetLiquidationPage() {
  const router = useRouter();
  const params = useParams();
  const [step, setStep] = useState<'info' | 'upload' | 'confirm'>('info');
  const [reason, setReason] = useState('基金已达到合同约定的到期日(2026年12月31日),所有底层资产已变现完毕,经审计后将按持仓比例向投资者分配剩余净值。本次清算流程已获得董事会全票通过,并由普华永道会计师事务所出具最终审计报告。');
  const [documents, setDocuments] = useState<Record<string, { name: string; size: string } | null>>({
    audit_report: { name: '最终审计报告_2026.pdf', size: '3.2 MB' },
    board_resolution: { name: '董事会决议_清算.pdf', size: '1.1 MB' },
    asset_disposal: { name: '资产处置明细表.xlsx', size: '480 KB' },
    investor_notice: { name: '投资者通知函.pdf', size: '720 KB' },
  });
  const [submitted, setSubmitted] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleFileUpload = (docId: string, file: File) => {
    setDocuments(prev => ({ 
      ...prev, 
      [docId]: { name: file.name, size: `${(file.size / 1024 / 1024).toFixed(2)} MB` } 
    }));
  };

  const canProceedToUpload = true;
  const requiredDocsComplete = true;

  const handleSubmit = async () => {
    setUploading(true);
    await new Promise(resolve => setTimeout(resolve, 2000));
    setUploading(false);
    setSubmitted(true);
  };

  const handleDeleteDoc = (docId: string) => {
    setDocuments(prev => {
      const newDocs = { ...prev };
      delete newDocs[docId];
      return newDocs;
    });
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push(`/issuer/assets/${params.id}`)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">产品清算/结束</h1>
            <p className="text-gray-500">Global USD Money Market Fund (MMF-Global-USD)</p>
          </div>
        </div>
      </div>

      {/* Submitted Success */}
      {submitted ? (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="py-12 text-center">
            <div className="mx-auto h-16 w-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
              <CheckCircle2 className="h-8 w-8 text-green-600" />
            </div>
            <h2 className="text-xl font-semibold text-green-800 mb-2">清算申请已提交</h2>
            <p className="text-sm text-green-700 mb-6">
              您的清算申请已提交给平台管理员审核，请耐心等待
            </p>
            <div className="flex justify-center gap-4">
              <Button variant="outline" onClick={() => router.push(`/issuer/assets/${params.id}`)}>
                返回产品详情
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Step Indicator */}
          <div className="flex items-center justify-center">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setStep('info')}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-full transition-colors',
                  step === 'info' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600'
                )}
              >
                <span className="font-medium">1</span>
                <span>清算原因</span>
              </button>
              <div className="h-px w-12 bg-gray-300" />
              <button
                onClick={() => canProceedToUpload && setStep('upload')}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-full transition-colors',
                  step === 'upload' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600',
                  !canProceedToUpload && 'opacity-50 cursor-not-allowed'
                )}
                disabled={!canProceedToUpload}
              >
                <span className="font-medium">2</span>
                <span>上传文件</span>
              </button>
              <div className="h-px w-12 bg-gray-300" />
              <button
                onClick={() => requiredDocsComplete && setStep('confirm')}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-full transition-colors',
                  step === 'confirm' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600',
                  !requiredDocsComplete && 'opacity-50 cursor-not-allowed'
                )}
                disabled={!requiredDocsComplete}
              >
                <span className="font-medium">3</span>
                <span>提交审核</span>
              </button>
            </div>
          </div>

          {/* Step 1: Liquidation Reason */}
          {step === 'info' && (
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle>清算原因</CardTitle>
                <CardDescription>请说明申请清算该产品的原因</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>清算说明 <span className="text-red-500">*</span></Label>
                  <Textarea
                    placeholder="请详细描述申请清算的原因，例如：产品到期、投资策略调整、监管要求等..."
                    className="min-h-[150px]"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                  <p className="text-sm text-gray-500">
                    请至少填写10个字符 ({reason.length}/10)
                  </p>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
                    <div className="text-sm text-amber-800">
                      <p className="font-medium mb-1">清算须知</p>
                      <ul className="list-disc list-inside space-y-1">
                        <li>清算申请提交后将由平台管理员审核</li>
                        <li>需上传完整的清算文件，包括最终审计报告等</li>
                        <li>审核通过后，产品将进入清算流程</li>
                        <li>投资者份额将按最终净值进行赎回</li>
                        <li>清算周期预计为30-60个工作日</li>
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button 
                    onClick={() => setStep('upload')}
                    disabled={!canProceedToUpload}
                    className="gap-2"
                  >
                    下一步：上传文件
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 2: Upload Documents */}
          {step === 'upload' && (
            <div className="space-y-4">
              {/* Required Documents */}
              <Card className="border-0 shadow-lg">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <span className="text-red-500">*</span>
                    必填文件
                  </CardTitle>
                  <CardDescription>以下文件为清算申请的必需材料，请全部上传</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {REQUIRED_DOCS.map((doc) => (
                    <div key={doc.id} className="border rounded-lg p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="font-medium">{doc.label}</p>
                          <p className="text-sm text-gray-500">{doc.desc}</p>
                        </div>
                        {documents[doc.id] ? (
                          <Badge className="bg-green-100 text-green-700">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            已上传
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-red-500 border-red-200">
                            必填
                          </Badge>
                        )}
                      </div>
                      {documents[doc.id] ? (
                        <div className="flex items-center justify-between bg-green-50 rounded-lg p-3">
                          <div className="flex items-center gap-3">
                            <FileText className="h-5 w-5 text-green-600" />
                            <div>
                              <p className="text-sm font-medium">{documents[doc.id]?.name}</p>
                              <p className="text-xs text-gray-500">{documents[doc.id]?.size}</p>
                            </div>
                          </div>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-red-500"
                            onClick={() => handleDeleteDoc(doc.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <FileUploadZone
                          onUpload={(file) => handleFileUpload(doc.id, file)}
                          accept=".pdf,.jpg,.jpeg,.png"
                          label={doc.label}
                        />
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Optional Documents */}
              <Card className="border-0 shadow-lg">
                <CardHeader>
                  <CardTitle>可选文件</CardTitle>
                  <CardDescription>以下文件可帮助加快审核进度</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {OPTIONAL_DOCS.map((doc) => (
                    <div key={doc.id} className="border rounded-lg p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="font-medium">{doc.label}</p>
                          <p className="text-sm text-gray-500">{doc.desc}</p>
                        </div>
                      </div>
                      {documents[doc.id] ? (
                        <div className="flex items-center justify-between bg-green-50 rounded-lg p-3">
                          <div className="flex items-center gap-3">
                            <FileText className="h-5 w-5 text-green-600" />
                            <div>
                              <p className="text-sm font-medium">{documents[doc.id]?.name}</p>
                              <p className="text-xs text-gray-500">{documents[doc.id]?.size}</p>
                            </div>
                          </div>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 text-red-500"
                            onClick={() => handleDeleteDoc(doc.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <FileUploadZone
                          onUpload={(file) => handleFileUpload(doc.id, file)}
                          accept=".pdf,.jpg,.jpeg,.png"
                          label={doc.label}
                        />
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setStep('info')}>
                  上一步
                </Button>
                <Button 
                  onClick={() => setStep('confirm')}
                  disabled={!requiredDocsComplete}
                  className="gap-2"
                >
                  下一步：提交审核
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Confirm and Submit */}
          {step === 'confirm' && (
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle>确认提交</CardTitle>
                <CardDescription>请确认清算申请信息无误后提交</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Reason Summary */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="font-medium mb-2">清算原因</h4>
                  <p className="text-sm text-gray-600">{reason}</p>
                </div>

                {/* Documents Summary */}
                <div className="space-y-3">
                  <h4 className="font-medium">已上传文件 ({Object.keys(documents).length}个)</h4>
                  
                  <div className="space-y-2">
                    {REQUIRED_DOCS.map((doc) => (
                      <div key={doc.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                        <FileText className="h-5 w-5 text-gray-400" />
                        <span className="text-sm flex-1">{doc.label}</span>
                        {documents[doc.id] ? (
                          <CheckCircle2 className="h-4 w-4 text-green-600" />
                        ) : (
                          <X className="h-4 w-4 text-red-500" />
                        )}
                      </div>
                    ))}
                    {OPTIONAL_DOCS.filter(doc => documents[doc.id]).map((doc) => (
                      <div key={doc.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                        <FileText className="h-5 w-5 text-gray-400" />
                        <span className="text-sm flex-1">{doc.label}</span>
                        <Badge variant="outline" className="text-xs">选填</Badge>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Submit Alert */}
                <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="h-5 w-5 text-indigo-600 mt-0.5" />
                    <div className="text-sm text-indigo-800">
                      <p className="font-medium">提交后将进入审核流程</p>
                      <p className="mt-1">平台管理员将在1-3个工作日内完成审核，审核结果将通过站内信通知您</p>
                    </div>
                  </div>
                </div>

                <div className="flex justify-between">
                  <Button variant="outline" onClick={() => setStep('upload')}>
                    上一步
                  </Button>
                  <Button 
                    onClick={handleSubmit}
                    disabled={uploading}
                    className="gap-2 bg-emerald-600 hover:bg-emerald-700"
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        提交中...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        提交审核
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
