'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Upload,
  FileText,
  Download,
  Trash2,
  Plus,
  CheckCircle2,
  Clock,
  AlertCircle,
  File,
  Eye,
  Calendar,
  ChevronDown,
  ChevronUp,
  History,
  X,
  Loader2,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useI18n } from '@/i18n';

type ReportStatus = 'pending' | 'approved' | 'rejected';
type ReportType = 'annual_audit' | 'quarterly_report' | 'valuation_report' | 'compliance_report' | 'aml_audit' | 'smart_contract_audit' | 'other';

interface UploadedFile {
  id: string;
  type: ReportType;
  typeLabel: string;
  name: string;
  uploadDate: string;
  size: string;
  status: ReportStatus;
  version?: number;
  notes?: string;
}

interface ReportTypeConfig {
  value: ReportType;
  label: string;
  desc: string;
  icon: string;
}

const REPORT_TYPES: ReportTypeConfig[] = [
  { value: 'annual_audit', label: '年度审计报告', desc: '由第三方审计机构出具的年度财务报表审计', icon: '📊' },
  { value: 'quarterly_report', label: '季度报告', desc: '季度运营和财务状况报告', icon: '📈' },
  { value: 'valuation_report', label: '资产估值报告', desc: '底层资产的最新估值报告', icon: '💰' },
  { value: 'compliance_report', label: '合规审计报告', desc: '监管合规性审查报告', icon: '✅' },
  { value: 'aml_audit', label: '反洗钱审计', desc: 'AML/KYC 合规审计报告', icon: '🔒' },
  { value: 'smart_contract_audit', label: '智能合约审计', desc: '区块链智能合约安全审计', icon: '📝' },
  { value: 'other', label: '其他文件', desc: '其他补充文件（招募说明书、合同等）', icon: '📄' },
];

const MOCK_REPORTS: UploadedFile[] = [
  { id: 'r1', type: 'annual_audit', typeLabel: '年度审计报告', name: '2024年度财务审计报告.pdf', uploadDate: '2024-12-15', size: '2.4 MB', status: 'approved', version: 1 },
  { id: 'r1v2', type: 'annual_audit', typeLabel: '年度审计报告', name: '2023年度财务审计报告.pdf', uploadDate: '2023-12-10', size: '2.1 MB', status: 'approved', version: 2 },
  { id: 'r2', type: 'valuation_report', typeLabel: '资产估值报告', name: '2024Q4资产估值报告.pdf', uploadDate: '2024-10-15', size: '1.8 MB', status: 'approved', version: 1 },
  { id: 'r2v2', type: 'valuation_report', typeLabel: '资产估值报告', name: '2024Q3资产估值报告.pdf', uploadDate: '2024-07-12', size: '1.6 MB', status: 'approved', version: 2 },
  { id: 'r2v3', type: 'valuation_report', typeLabel: '资产估值报告', name: '2024Q2资产估值报告.pdf', uploadDate: '2024-04-08', size: '1.5 MB', status: 'approved', version: 3 },
  { id: 'r3', type: 'compliance_report', typeLabel: '合规审计报告', name: '2024年度合规审查报告.pdf', uploadDate: '2024-11-20', size: '3.1 MB', status: 'approved', version: 1 },
  { id: 'r4', type: 'quarterly_report', typeLabel: '季度报告', name: '2025Q1运营报告.pdf', uploadDate: '2025-01-15', size: '1.2 MB', status: 'pending', version: 1 },
  { id: 'r5', type: 'smart_contract_audit', typeLabel: '智能合约审计', name: '合约安全审计报告_v2.pdf', uploadDate: '2024-08-20', size: '4.2 MB', status: 'approved', version: 2 },
  { id: 'r5v1', type: 'smart_contract_audit', typeLabel: '智能合约审计', name: '合约安全审计报告_v1.pdf', uploadDate: '2024-06-15', size: '3.8 MB', status: 'approved', version: 1 },
];

export default function AssetReportsPage() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useParams();
  const [reports, setReports] = useState<UploadedFile[]>(MOCK_REPORTS);
  const [activeTab, setActiveTab] = useState<ReportType>('annual_audit');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadType, setUploadType] = useState<ReportType>('annual_audit');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [expandedHistory, setExpandedHistory] = useState<string | null>(null);

  // Group reports by type
  const reportsByType = REPORT_TYPES.map(type => ({
    ...type,
    reports: reports
      .filter(r => r.type === type.value)
      .sort((a, b) => new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime()),
    latestReport: reports
      .filter(r => r.type === type.value)
      .sort((a, b) => b.version! - a.version!)[0],
  }));

  const currentTypeReports = reportsByType.find(t => t.value === activeTab);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadFile(file);
    }
  };

  const handleUpload = async () => {
    if (!uploadFile) return;
    
    setUploading(true);
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const existingReports = reports.filter(r => r.type === uploadType);
    const maxVersion = existingReports.length > 0 
      ? Math.max(...existingReports.map(r => r.version || 1)) 
      : 0;
    
    const newReport: UploadedFile = {
      id: `r${Date.now()}`,
      type: uploadType,
      typeLabel: REPORT_TYPES.find(t => t.value === uploadType)?.label || '',
      name: uploadFile.name,
      uploadDate: new Date().toISOString().split('T')[0],
      size: `${(uploadFile.size / (1024 * 1024)).toFixed(1)} MB`,
      status: 'pending',
      version: maxVersion + 1,
    };
    
    setReports([newReport, ...reports]);
    setUploading(false);
    setShowUploadModal(false);
    setUploadFile(null);
  };

  const handleDelete = (reportId: string) => {
    setReports(reports.filter(r => r.id !== reportId));
  };

  const getStatusBadge = (status: ReportStatus) => {
    switch (status) {
      case 'approved':
        return <Badge className="bg-green-100 text-green-700"><CheckCircle2 className="h-3 w-3 mr-1" />已通过</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-700"><Clock className="h-3 w-3 mr-1" />审核中</Badge>;
      case 'rejected':
        return <Badge className="bg-red-100 text-red-700"><AlertCircle className="h-3 w-3 mr-1" />已拒绝</Badge>;
    }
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
            <h1 className="text-2xl font-bold">审计报告管理</h1>
            <p className="text-gray-500">Global USD Money Market Fund (MMF-Global-USD)</p>
          </div>
        </div>
        <Button className="gap-2" onClick={() => setShowUploadModal(true)}>
          <Upload className="h-4 w-4" />
          上传新报告
        </Button>
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="w-full max-w-lg mx-4">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>上传审计报告</CardTitle>
                <CardDescription>选择报告类型并上传文件</CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => { setShowUploadModal(false); setUploadFile(null); }}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>报告类型</Label>
                <div className="grid grid-cols-2 gap-2">
                  {REPORT_TYPES.map(type => (
                    <button
                      key={type.value}
                      onClick={() => setUploadType(type.value)}
                      className={cn(
                        'p-3 border rounded-lg text-left transition-colors',
                        uploadType === type.value 
                          ? 'border-indigo-500 bg-indigo-50' 
                          : 'border-gray-200 hover:border-indigo-300'
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span>{type.icon}</span>
                        <span className="text-sm font-medium">{type.label}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>上传文件</Label>
                <div 
                  className={cn(
                    'border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer',
                    uploadFile ? 'border-green-400 bg-green-50' : 'border-gray-300 hover:border-indigo-400'
                  )}
                  onClick={() => document.getElementById('file-upload')?.click()}
                >
                  <input
                    id="file-upload"
                    type="file"
                    className="hidden"
                    onChange={handleFileSelect}
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                  />
                  {uploadFile ? (
                    <div className="flex items-center justify-center gap-2 text-green-600">
                      <File className="h-5 w-5" />
                      <span className="font-medium">{uploadFile.name}</span>
                      <button 
                        onClick={(e) => { e.stopPropagation(); setUploadFile(null); }}
                        className="text-gray-400 hover:text-red-500"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <Upload className="mx-auto h-8 w-8 text-gray-400 mb-2" />
                      <p className="text-sm text-gray-500">点击选择文件或拖拽到此处</p>
                      <p className="text-xs text-gray-400 mt-1">支持 PDF、JPG、PNG、DOC、DOCX 格式</p>
                    </>
                  )}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1" onClick={() => { setShowUploadModal(false); setUploadFile(null); }}>
                  取消
                </Button>
                <Button className="flex-1" onClick={handleUpload} disabled={!uploadFile || uploading}>
                  {uploading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      上传中...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 mr-2" />
                      确认上传
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Report Types - Grid View */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {reportsByType.map(typeData => {
          const hasReports = typeData.reports.length > 0;
          const latestReport = typeData.latestReport;
          const hasApprovedReport = hasReports && latestReport?.status === 'approved';
          
          return (
            <Card 
              key={typeData.value} 
              className={cn(
                'border-0 shadow-lg overflow-hidden transition-all hover:shadow-xl cursor-pointer',
                activeTab === typeData.value ? 'ring-2 ring-indigo-500' : ''
              )}
              onClick={() => setActiveTab(typeData.value)}
            >
              {/* Card Header with gradient */}
              <div className={cn(
                'h-2',
                hasApprovedReport ? 'bg-gradient-to-r from-green-400 to-emerald-500' :
                hasReports ? 'bg-gradient-to-r from-amber-400 to-orange-500' :
                'bg-gradient-to-r from-gray-300 to-gray-400'
              )} />
              
              <CardContent className="p-5">
                {/* Type Icon and Label */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      'h-12 w-12 rounded-xl flex items-center justify-center text-2xl',
                      hasApprovedReport ? 'bg-green-100' :
                      hasReports ? 'bg-amber-100' :
                      'bg-gray-100'
                    )}>
                      {typeData.icon}
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{typeData.label}</h3>
                      <p className="text-xs text-gray-500 mt-0.5">{typeData.desc}</p>
                    </div>
                  </div>
                  
                  {/* Status Badge */}
                  {hasReports ? (
                    hasApprovedReport ? (
                      <Badge className="bg-green-100 text-green-700 border-green-200">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        已通过
                      </Badge>
                    ) : (
                      <Badge className="bg-amber-100 text-amber-700 border-amber-200">
                        <Clock className="h-3 w-3 mr-1" />
                        审核中
                      </Badge>
                    )
                  ) : (
                    <Badge variant="outline" className="text-gray-400">
                      待上传
                    </Badge>
                  )}
                </div>
                
                {/* Latest Report Preview */}
                {latestReport ? (
                  <div className="bg-gradient-to-br from-gray-50 to-white rounded-xl p-3 border border-gray-100">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        'h-10 w-10 rounded-lg flex items-center justify-center',
                        hasApprovedReport ? 'bg-green-100' : 'bg-amber-100'
                      )}>
                        <FileText className={cn('h-5 w-5', hasApprovedReport ? 'text-green-600' : 'text-amber-600')} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{latestReport.name}</p>
                        <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
                          <span>v{latestReport.version}</span>
                          <span>·</span>
                          <span>{latestReport.uploadDate}</span>
                        </div>
                      </div>
                    </div>
                    
                    {typeData.reports.length > 1 && (
                      <div className="mt-2 pt-2 border-t border-gray-100">
                        <p className="text-xs text-gray-400">
                          共 {typeData.reports.length} 个版本
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-gray-50 rounded-xl p-4 border-2 border-dashed border-gray-200 text-center">
                    <Upload className="h-6 w-6 mx-auto text-gray-300 mb-2" />
                    <p className="text-sm text-gray-400">点击上传第一份报告</p>
                  </div>
                )}
                
                {/* Action Button */}
                <Button 
                  className={cn(
                    'w-full mt-4 gap-2',
                    hasApprovedReport ? 'bg-green-600 hover:bg-green-700' :
                    hasReports ? 'bg-indigo-600 hover:bg-indigo-700' :
                    'bg-gray-900 hover:bg-gray-800'
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    setUploadType(typeData.value);
                    setShowUploadModal(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  {hasReports ? '上传新版本' : '上传报告'}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Selected Report Detail */}
      {(() => {
        const typeData = reportsByType.find(t => t.value === activeTab);
        if (!typeData) return null;
        
        return (
          <div className="space-y-6">
            {/* Detail Header */}
            <Card className="border-0 shadow-lg overflow-hidden">
              <div className={cn(
                'h-1',
                typeData.latestReport?.status === 'approved' ? 'bg-gradient-to-r from-green-400 to-emerald-500' :
                typeData.latestReport ? 'bg-gradient-to-r from-amber-400 to-orange-500' :
                'bg-gradient-to-r from-gray-300 to-gray-400'
              )} />
              <CardContent className="p-6">
                <div className="flex items-center justify-between flex-wrap gap-4">
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      'h-14 w-14 rounded-xl flex items-center justify-center text-3xl',
                      typeData.latestReport?.status === 'approved' ? 'bg-green-100' :
                      typeData.latestReport ? 'bg-amber-100' :
                      'bg-gray-100'
                    )}>
                      {typeData.icon}
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-gray-900">{typeData.label}</h2>
                      <p className="text-gray-500">{typeData.desc}</p>
                    </div>
                  </div>
                  <Button 
                    className="bg-indigo-600 hover:bg-indigo-700 gap-2"
                    onClick={() => {
                      setUploadType(typeData.value);
                      setShowUploadModal(true);
                    }}
                  >
                    <Upload className="h-4 w-4" />
                    上传新版本
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Latest Report */}
            {typeData.latestReport && (
              <Card className="border-2 border-indigo-200 shadow-lg overflow-hidden">
                <CardHeader className="bg-gradient-to-r from-indigo-50 to-purple-50 py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="h-6 w-6 text-indigo-600" />
                      <CardTitle className="text-lg">最新版本</CardTitle>
                      <Badge className="bg-indigo-600 text-white">v{typeData.latestReport.version}</Badge>
                    </div>
                    {getStatusBadge(typeData.latestReport.status)}
                  </div>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="flex items-center gap-6">
                    <div className="h-16 w-16 bg-gradient-to-br from-indigo-100 to-purple-100 rounded-2xl flex items-center justify-center shadow-sm">
                      <FileText className="h-8 w-8 text-indigo-600" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-lg text-gray-900">{typeData.latestReport.name}</p>
                      <div className="flex items-center gap-4 text-gray-500 mt-2">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="h-4 w-4" />
                          {typeData.latestReport.uploadDate}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <File className="h-4 w-4" />
                          {typeData.latestReport.size}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="icon" className="h-10 w-10">
                        <Eye className="h-5 w-5" />
                      </Button>
                      <Button variant="outline" size="icon" className="h-10 w-10">
                        <Download className="h-5 w-5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Version History */}
            {typeData.reports.length > 1 && (
              <Card className="border-0 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-slate-50 to-gray-50 py-4">
                  <button
                    onClick={() => setExpandedHistory(expandedHistory === typeData.value ? null : typeData.value)}
                    className="flex items-center justify-between w-full"
                  >
                    <div className="flex items-center gap-3">
                      <History className="h-5 w-5 text-gray-500" />
                      <CardTitle className="text-base">历史版本</CardTitle>
                      <Badge variant="outline">{typeData.reports.length - 1} 个</Badge>
                    </div>
                    {expandedHistory === typeData.value ? (
                      <ChevronUp className="h-5 w-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-gray-400" />
                    )}
                  </button>
                </CardHeader>
                
                {expandedHistory === typeData.value && (
                  <CardContent className="p-4">
                    <div className="grid gap-3">
                      {typeData.reports.slice(1).map((report) => (
                        <div 
                          key={report.id} 
                          className="flex items-center justify-between p-4 bg-gradient-to-r from-gray-50 to-white rounded-xl border border-gray-100 hover:border-gray-200 transition-colors"
                        >
                          <div className="flex items-center gap-4">
                            <div className="h-12 w-12 bg-gray-100 rounded-xl flex items-center justify-center">
                              <FileText className="h-6 w-6 text-gray-500" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-medium text-gray-900">{report.name}</p>
                                <Badge variant="outline" className="text-xs font-mono">v{report.version}</Badge>
                              </div>
                              <div className="flex items-center gap-3 text-sm text-gray-500 mt-1">
                                <span>{report.uploadDate}</span>
                                <span>·</span>
                                <span>{report.size}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            {getStatusBadge(report.status)}
                            <Button variant="ghost" size="icon" className="h-9 w-9 hover:bg-gray-100">
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-9 w-9 hover:bg-gray-100">
                              <Download className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                )}
              </Card>
            )}

            {/* Empty State */}
            {!typeData.latestReport && (
              <Card className="border-0 shadow-lg bg-gradient-to-br from-gray-50 to-white">
                <CardContent className="py-16 text-center">
                  <div className="w-20 h-20 bg-gray-100 rounded-2xl mx-auto mb-6 flex items-center justify-center">
                    <FileText className="h-10 w-10 text-gray-300" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">暂无报告</h3>
                  <p className="text-gray-500 mb-6 max-w-md mx-auto">
                    请上传您的第一份{typeData.label}，以便平台进行审核
                  </p>
                  <Button 
                    className="bg-indigo-600 hover:bg-indigo-700 gap-2 px-8"
                    onClick={() => {
                      setUploadType(typeData.value);
                      setShowUploadModal(true);
                    }}
                  >
                    <Upload className="h-5 w-5" />
                    上传报告
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        );
      })()}
    </div>
  );
}
