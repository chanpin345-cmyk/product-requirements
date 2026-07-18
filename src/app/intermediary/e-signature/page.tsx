'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DataPagination } from '@/components/common/data-pagination';
import { PenTool, FileText, Upload, Eye, Download, Clock, CheckCircle, AlertTriangle, Archive } from 'lucide-react';
import {
  INTERMEDIARY_SIGNATURE_UPLOAD_ACCEPTED_FORMATS,
  INTERMEDIARY_UPLOAD_MAX_SIZE_MB,
} from '@/lib/intermediary-upload-rules';
import { DemoUploadCard, type DemoUploadPayload } from '@/components/common/demo-upload-card';
import { getStatusClassName, getStatusLabel } from '@/lib/status-dictionary';
import { toast } from 'sonner';

interface Document {
  id: string;
  name: string;
  type: 'legal_opinion' | 'audit_report' | 'compliance_certificate' | 'due_diligence' | 'contract_development';
  projectName: string;
  status: 'draft' | 'review' | 'signed' | 'archived';
  version: string;
  createdAt: string;
  updatedAt: string;
  size: string;
}

const MOCK_DOCS: Document[] = [
  { id: 'd1', name: '华信绿色能源基金法律意见书', type: 'legal_opinion', projectName: '绿色能源基础设施基金', status: 'signed', version: 'v2.1', createdAt: '2026-01-10', updatedAt: '2026-03-15', size: '2.4 MB' },
  { id: 'd2', name: '亚太债券基金合规审计报告', type: 'audit_report', projectName: '亚太投资级债券基金', status: 'review', version: 'v1.3', createdAt: '2026-02-05', updatedAt: '2026-04-20', size: '5.1 MB' },
  { id: 'd3', name: '科技创新股权尽调报告', type: 'due_diligence', projectName: '科技创新股权基金', status: 'draft', version: 'v1.0', createdAt: '2026-03-20', updatedAt: '2026-05-01', size: '3.8 MB' },
  { id: 'd4', name: '货币市场基金合规证书', type: 'compliance_certificate', projectName: '全球美元货币市场基金', status: 'archived', version: 'v3.0', createdAt: '2025-06-15', updatedAt: '2025-12-01', size: '1.2 MB' },
  { id: 'd5', name: '标普500指数ETF法律意见书', type: 'legal_opinion', projectName: '标普500指数ETF', status: 'draft', version: 'v1.0', createdAt: '2026-04-01', updatedAt: '2026-05-10', size: '2.8 MB' },
  { id: 'd6', name: '绿色能源基金年度审计报告', type: 'audit_report', projectName: '绿色能源基础设施基金', status: 'signed', version: 'v1.0', createdAt: '2026-01-20', updatedAt: '2026-02-28', size: '6.3 MB' },
  { id: 'd7', name: '亚太投资级债券基金代币合约合作协议', type: 'contract_development', projectName: '亚太投资级债券基金', status: 'signed', version: 'v2.1', createdAt: '2026-04-10', updatedAt: '2026-06-03', size: '2.0 MB' },
  { id: 'd8', name: '全球美元货币市场基金资金池合约部署确认书', type: 'contract_development', projectName: '全球美元货币市场基金', status: 'review', version: 'v1.3', createdAt: '2026-03-15', updatedAt: '2026-05-25', size: '1.6 MB' },
  { id: 'd9', name: '科技创新股权基金治理合约授权文件', type: 'contract_development', projectName: '科技创新股权基金', status: 'archived', version: 'v1.0', createdAt: '2026-05-10', updatedAt: '2026-05-15', size: '1.8 MB' },
  { id: 'd10', name: '标普500指数ETF预言机合约服务说明', type: 'contract_development', projectName: '标普500指数ETF', status: 'draft', version: 'v0.9', createdAt: '2026-06-01', updatedAt: '2026-06-05', size: '1.5 MB' },
];

const typeLabels: Record<string, string> = { legal_opinion: '法律意见书', audit_report: '审计报告', compliance_certificate: '合规证书', due_diligence: '尽调报告', contract_development: '合约开发文件' };

export default function ESignaturePage() {
  const PAGE_SIZE = 5;
  const [docs, setDocs] = useState(MOCK_DOCS);
  const [showUpload, setShowUpload] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const paginatedDocs = useMemo(
    () => docs.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [currentPage, docs]
  );

  const updateDocStatus = (doc: Document, status: Document['status']) => {
    setDocs(prev => prev.map(item => item.id === doc.id ? { ...item, status, updatedAt: new Date().toLocaleDateString('zh-CN') } : item));
    const statusLabel = getStatusLabel('file', status);
    toast.success(`文档已更新为${statusLabel}`, {
      description: `${doc.name} 已进入${statusLabel}状态。`,
    });
  };

  const handleUpload = (payload: DemoUploadPayload) => {
    const nextDoc: Document = {
      id: `uploaded_${Date.now()}`,
      name: payload.fileName,
      type: 'legal_opinion',
      projectName: '绿色能源基础设施基金',
      status: 'draft',
      version: payload.versionNote ? 'v1.1' : 'v1.0',
      createdAt: new Date().toLocaleDateString('zh-CN'),
      updatedAt: new Date().toLocaleDateString('zh-CN'),
      size: `${payload.sizeMb.toFixed(1)} MB`,
    };
    setDocs(prev => [nextDoc, ...prev]);
    setShowUpload(false);
    toast.success('文档上传成功', {
      description: `已生成新的电子签章草稿，文件大小 ${payload.sizeMb.toFixed(1)} MB。`,
    });
  };

  const handleDownload = (doc: Document) => {
    toast.success('文档下载已开始', {
      description: `${doc.name} 正在准备下载。`,
    });
  };

  const handlePreview = (doc: Document) => {
    toast.success('已打开预览', {
      description: `${doc.name} 的预览已展示。`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><PenTool className="h-6 w-6 text-primary" />电子签章集成</h1>
          <p className="text-muted-foreground mt-1">法律文件在线签署、自动归档</p>
        </div>
        <Button className="gap-1" onClick={() => setShowUpload(true)}><Upload className="h-4 w-4" />上传文件</Button>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><FileText className="h-5 w-5 text-primary" /><div><p className="text-xs text-muted-foreground">总文档</p><p className="font-bold">{docs.length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Clock className="h-5 w-5 text-amber-500" /><div><p className="text-xs text-muted-foreground">待审核</p><p className="font-bold">{docs.filter(d => d.status === 'review').length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-green-500" /><div><p className="text-xs text-muted-foreground">已签署</p><p className="font-bold">{docs.filter(d => d.status === 'signed').length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Archive className="h-5 w-5 text-blue-500" /><div><p className="text-xs text-muted-foreground">已归档</p><p className="font-bold">{docs.filter(d => d.status === 'archived').length}</p></div></div></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">文档列表</CardTitle></CardHeader>
        <CardContent>
          <table className="w-full">
            <thead><tr className="border-b">
              <th className="text-left py-3 text-sm font-medium text-muted-foreground">文档名称</th>
              <th className="text-left py-3 text-sm font-medium text-muted-foreground">类型</th>
              <th className="text-left py-3 text-sm font-medium text-muted-foreground">关联项目</th>
              <th className="text-center py-3 text-sm font-medium text-muted-foreground">版本</th>
              <th className="text-center py-3 text-sm font-medium text-muted-foreground">状态</th>
              <th className="text-right py-3 text-sm font-medium text-muted-foreground">操作</th>
            </tr></thead>
            <tbody>
              {paginatedDocs.map(d => (
                <tr key={d.id} className="border-b hover:bg-muted/50">
                  <td className="py-3"><div><p className="text-sm font-medium">{d.name}</p><p className="text-xs text-muted-foreground">{d.size} · {d.updatedAt}</p></div></td>
                  <td className="py-3"><Badge variant="outline" className="text-xs">{typeLabels[d.type]}</Badge></td>
                  <td className="py-3 text-sm">{d.projectName}</td>
                  <td className="py-3 text-center text-sm">{d.version}</td>
                  <td className="py-3 text-center"><Badge className={`${getStatusClassName('file', d.status)} text-xs`}>{getStatusLabel('file', d.status)}</Badge></td>
                  <td className="py-3 text-right flex gap-1 justify-end">
                    <Button size="sm" variant="outline" onClick={() => { setSelectedDoc(d); setShowDetail(true); }}><Eye className="h-3 w-3" /></Button>
                    {d.status === 'draft' && <Button size="sm" variant="outline" onClick={() => updateDocStatus(d, 'review')}>提交审核</Button>}
                    {d.status === 'review' && <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => updateDocStatus(d, 'signed')}>签署</Button>}
                    {d.status === 'signed' && <Button size="sm" variant="outline" onClick={() => updateDocStatus(d, 'archived')}>归档</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <DataPagination
            currentPage={currentPage}
            pageSize={PAGE_SIZE}
            totalItems={docs.length}
            onPageChange={setCurrentPage}
          />
        </CardContent>
      </Card>

      <Dialog open={showUpload} onOpenChange={setShowUpload}>
        <DialogContent>
          <DialogHeader><DialogTitle>上传文档</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div><label className="text-sm font-medium">文档类型</label><select className="w-full mt-1 p-2 border rounded-md text-sm"><option>法律意见书</option><option>审计报告</option><option>合规证书</option><option>尽调报告</option></select></div>
            <div><label className="text-sm font-medium">关联项目</label><select className="w-full mt-1 p-2 border rounded-md text-sm"><option>绿色能源基础设施基金</option><option>亚太投资级债券基金</option></select></div>
            <DemoUploadCard
              title="上传待签署文件"
              description="电子签章入口复用中介后台 200MB 单文件限制，上传后生成待处理草稿。"
              acceptLabel={INTERMEDIARY_SIGNATURE_UPLOAD_ACCEPTED_FORMATS}
              maxSizeMb={INTERMEDIARY_UPLOAD_MAX_SIZE_MB}
              defaultFileName="项目法律意见书_签章版.pdf"
              versionNote="用于电子签章流转，签署后自动归档。"
              buttonLabel="上传并生成草稿"
              onSubmit={handleUpload}
            />
            <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setShowUpload(false)}>取消</Button></div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{selectedDoc?.name}</DialogTitle></DialogHeader>
          {selectedDoc && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-muted-foreground">类型:</span> {typeLabels[selectedDoc.type]}</div>
                <div><span className="text-muted-foreground">版本:</span> {selectedDoc.version}</div>
                <div><span className="text-muted-foreground">关联项目:</span> {selectedDoc.projectName}</div>
                <div><span className="text-muted-foreground">大小:</span> {selectedDoc.size}</div>
                <div><span className="text-muted-foreground">创建时间:</span> {selectedDoc.createdAt}</div>
                <div><span className="text-muted-foreground">更新时间:</span> {selectedDoc.updatedAt}</div>
              </div>
              <div className="flex gap-2 pt-2">
                <Button variant="outline" className="gap-1" onClick={() => handleDownload(selectedDoc)}><Download className="h-3 w-3" />下载</Button>
                <Button variant="outline" className="gap-1" onClick={() => handlePreview(selectedDoc)}><Eye className="h-3 w-3" />预览</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
