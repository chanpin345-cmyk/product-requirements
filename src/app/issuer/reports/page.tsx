'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { DocumentPreviewDialog } from '@/components/common/document-preview-dialog';
import {
  Upload,
  FileText,
  Download,
  Trash2,
  Eye,
  Search,
  RotateCcw,
  X,
  FolderOpen,
  CheckCircle2,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { SHARED_RWA_ASSETS } from '@/lib/rwa-demo-shared';
import { DemoUploadCard, type DemoUploadPayload } from '@/components/common/demo-upload-card';
import { toast } from 'sonner';

type DocType = 'audit_report' | 'valuation_report' | 'operation_report' | 'compliance_cert' | 'other';
type DocStatus = 'draft' | 'submitted' | 'under_review' | 'final';

interface Document {
  id: string;
  name: string;
  type: DocType;
  project: string;
  ticker: string;
  status: DocStatus;
  version: string;
  updatedAt: string;
  size: string;
}

function buildInitialDocuments(): Document[] {
  return SHARED_RWA_ASSETS.slice(0, 4).flatMap((asset, assetIndex) => {
    const docs: Document[] = [];
    const statuses: DocStatus[] = ['final', 'under_review', 'submitted', 'draft'];
    const types: DocType[] = ['audit_report', 'valuation_report', 'operation_report', 'compliance_cert'];
    const labels = ['年度审计报告', '资产估值报告', '季度运营报告', '合规认证报告'];
    labels.forEach((label, idx) => {
      docs.push({
        id: `issuer_doc_${assetIndex}_${idx}`,
        name: `${asset.name}_${label}.pdf`,
        type: types[idx],
        project: asset.name,
        ticker: asset.ticker,
        status: statuses[idx],
        version: `v${idx + 1}.0`,
        updatedAt: '2026-05-2' + ((idx + assetIndex) % 9),
        size: `${(1.2 + idx * 0.7).toFixed(1)} MB`,
      });
    });
    return docs;
  });
}

const typeLabel = (t: DocType) => {
  switch (t) {
    case 'audit_report': return '审计报告';
    case 'valuation_report': return '估值报告';
    case 'operation_report': return '运营报告';
    case 'compliance_cert': return '合规认证';
    default: return '其他资料';
  }
};

const statusLabel = (s: DocStatus) => {
  switch (s) {
    case 'draft': return '草稿待提交';
    case 'submitted': return '已提交';
    case 'under_review': return '审核中';
    case 'final': return '已归档';
    default: return s;
  }
};

const statusColor = (s: DocStatus) => {
  switch (s) {
    case 'draft': return 'bg-gray-100 text-gray-700';
    case 'submitted': return 'bg-blue-100 text-blue-700';
    case 'under_review': return 'bg-amber-100 text-amber-700';
    case 'final': return 'bg-emerald-100 text-emerald-700';
    default: return 'bg-gray-100 text-gray-700';
  }
};

export default function IssuerReportsPage() {
  const [documents, setDocuments] = useState<Document[]>(buildInitialDocuments);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DocStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | DocType>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [showPreviewDialog, setShowPreviewDialog] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [uploadDraft, setUploadDraft] = useState({ project: '', type: '' as DocType });

  const projectOptions = useMemo(() => {
    const map = new Map<string, string>();
    documents.forEach((doc) => {
      if (!map.has(doc.project)) {
        map.set(doc.project, doc.ticker);
      }
    });
    return [...map.entries()].map(([project, ticker]) => ({ project, ticker }));
  }, [documents]);

  const visibleDocuments = useMemo(() => {
    return documents
      .filter((doc) => projectFilter === 'all' || doc.project === projectFilter)
      .filter((doc) => statusFilter === 'all' || doc.status === statusFilter)
      .filter((doc) => typeFilter === 'all' || doc.type === typeFilter)
      .filter((doc) => {
        if (!search) return true;
        const keyword = search.toLowerCase();
        return (
          doc.name.toLowerCase().includes(keyword) ||
          doc.project.toLowerCase().includes(keyword) ||
          typeLabel(doc.type).toLowerCase().includes(keyword)
        );
      });
  }, [documents, projectFilter, statusFilter, typeFilter, search]);

  const hasFilter = search || statusFilter !== 'all' || typeFilter !== 'all' || projectFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setTypeFilter('all');
    setProjectFilter('all');
  };

  const handleDelete = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    toast.success('草稿文件已删除');
  };

  const handleDownload = (doc: Document) => {
    const blob = new Blob([`Document: ${doc.name}\nType: ${typeLabel(doc.type)}\nVersion: ${doc.version}`], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.name}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('文件下载已开始', { description: doc.name });
  };

  const handleUploadSubmit = (payload: DemoUploadPayload) => {
    if (!uploadDraft.project) {
      toast.error('请先选择关联项目');
      return;
    }
    const newDoc: Document = {
      id: String(Date.now()),
      name: payload.fileName,
      type: uploadDraft.type || 'other',
      project: uploadDraft.project,
      ticker: projectOptions.find((p) => p.project === uploadDraft.project)?.ticker || '',
      status: 'submitted',
      version: payload.versionNote ? 'v1.1' : 'v1.0',
      updatedAt: new Date().toLocaleDateString('zh-CN'),
      size: `${payload.sizeMb.toFixed(1)} MB`,
    };
    setDocuments((prev) => [newDoc, ...prev]);
    setShowUploadDialog(false);
    setUploadDraft({ project: '', type: '' as DocType });
    toast.success('文件已上传并提交', {
      description: `${newDoc.project} / ${newDoc.name} 已新增一份待审核资料。`,
    });
  };

  const stats = useMemo(() => ({
    total: documents.length,
    pending: documents.filter((d) => d.status === 'draft' || d.status === 'submitted').length,
    reviewing: documents.filter((d) => d.status === 'under_review').length,
    final: documents.filter((d) => d.status === 'final').length,
  }), [documents]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">资料中心</h1>
          <p className="mt-1 text-gray-500">统一管理已发行资产的审计报告、估值报告、运营报告等交付资料，聚焦&ldquo;上传 - 审核 - 归档&rdquo;全流程。</p>
        </div>
        <Button onClick={() => setShowUploadDialog(true)} className="gap-1.5">
          <Upload className="h-4 w-4" />
          上传资料
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
              <FolderOpen className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">资料总数</p>
              <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100">
              <Clock className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">待审核</p>
              <p className="text-2xl font-bold text-gray-900">{stats.pending}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100">
              <AlertCircle className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">审核中</p>
              <p className="text-2xl font-bold text-gray-900">{stats.reviewing}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-sm text-gray-500">已归档</p>
              <p className="text-2xl font-bold text-gray-900">{stats.final}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="搜索资料名称、项目或类型..."
                className="pl-10"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                className="h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary/50"
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
              >
                <option value="all">全部项目</option>
                {projectOptions.map((opt) => (
                  <option key={opt.project} value={opt.project}>{opt.project}</option>
                ))}
              </select>
              <select
                className="h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary/50"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | DocType)}
              >
                <option value="all">全部类型</option>
                <option value="audit_report">审计报告</option>
                <option value="valuation_report">估值报告</option>
                <option value="operation_report">运营报告</option>
                <option value="compliance_cert">合规认证</option>
                <option value="other">其他资料</option>
              </select>
              <select
                className="h-9 rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary/50"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | DocStatus)}
              >
                <option value="all">全部状态</option>
                <option value="draft">草稿待提交</option>
                <option value="submitted">已提交</option>
                <option value="under_review">审核中</option>
                <option value="final">已归档</option>
              </select>
              {hasFilter && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-gray-500 hover:text-gray-700"
                  onClick={resetFilters}
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1" />
                  重置
                </Button>
              )}
            </div>
          </div>
          {hasFilter && (
            <div className="mt-3 flex items-center gap-2 text-xs text-gray-500">
              <span>已筛选出 {visibleDocuments.length} 条记录</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* File List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">资料列表</CardTitle>
          <CardDescription>共 {visibleDocuments.length} 份资料</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {visibleDocuments.map((doc) => (
              <div key={doc.id} className="rounded-lg border p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <FileText className="mt-0.5 h-5 w-5 text-gray-400" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium">{doc.name}</p>
                        <Badge variant="outline" className="text-xs">{typeLabel(doc.type)}</Badge>
                        <Badge className={statusColor(doc.status)}>{statusLabel(doc.status)}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-gray-500">
                        {doc.project} | <span className="font-mono">{doc.ticker}</span> | {doc.version} | {doc.size} | 更新: {doc.updatedAt}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => { setSelectedDoc(doc); setShowPreviewDialog(true); }}
                      className="gap-1"
                    >
                      <Eye className="h-3 w-3" />预览
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDownload(doc)}
                      className="gap-1"
                    >
                      <Download className="h-3 w-3" />下载
                    </Button>
                    {doc.status === 'draft' && (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(doc.id)}
                          className="text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {visibleDocuments.length === 0 && (
              <div className="rounded-lg border border-dashed py-12 text-center text-sm text-gray-500">
                <FileText className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>当前筛选条件下暂无资料。</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={resetFilters}>
                  重置筛选并查看全部
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Upload Dialog */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>上传资料</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3">
              <div>
                <p className="mb-2 text-xs font-medium text-gray-700">关联 RWA 项目</p>
                <select
                  className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary/50"
                  value={uploadDraft.project}
                  onChange={(e) => setUploadDraft((prev) => ({ ...prev, project: e.target.value }))}
                >
                  <option value="">请选择关联项目</option>
                  {projectOptions.map((opt) => (
                    <option key={opt.project} value={opt.project}>{opt.project}</option>
                  ))}
                </select>
              </div>
              <div>
                <p className="mb-2 text-xs font-medium text-gray-700">资料类型</p>
                <select
                  className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary/50"
                  value={uploadDraft.type}
                  onChange={(e) => setUploadDraft((prev) => ({ ...prev, type: e.target.value as DocType }))}
                >
                  <option value="">请选择资料类型</option>
                  <option value="audit_report">审计报告</option>
                  <option value="valuation_report">估值报告</option>
                  <option value="operation_report">运营报告</option>
                  <option value="compliance_cert">合规认证</option>
                  <option value="other">其他资料</option>
                </select>
              </div>
            </div>
            <DemoUploadCard
              title="上传交付资料"
              description="支持 PDF、Word、Excel 等格式，单文件不超过 50MB。"
              acceptLabel="PDF / DOCX / XLSX"
              maxSizeMb={50}
              defaultFileName={
                uploadDraft.project
                  ? `${uploadDraft.project}_${typeLabel(uploadDraft.type) || '资料'}.pdf`
                  : '项目交付资料.pdf'
              }
              versionNote="本次提交将进入持牌券商审核与管理后台审核流。"
              buttonLabel="上传并提交"
              onSubmit={handleUploadSubmit}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUploadDialog(false)}>取消</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <DocumentPreviewDialog
        open={showPreviewDialog}
        onOpenChange={setShowPreviewDialog}
        document={selectedDoc ? {
          id: selectedDoc.id,
          name: selectedDoc.name,
          typeLabel: typeLabel(selectedDoc.type),
          source: selectedDoc.project,
          updatedAt: selectedDoc.updatedAt,
          statusLabel: statusLabel(selectedDoc.status),
          summary: '这里展示该文件的正文内容、批注与平台审核上下文，方便发行方对照管理。',
          previewUrl: '/documents/sample-asset-document.pdf',
        } : null}
        description="发行方可在此查看文件详情与审核状态。"
        showDownload={true}
        onDownload={() => {
          if (!selectedDoc) return;
          handleDownload(selectedDoc);
        }}
      />
    </div>
  );
}
